#!/usr/bin/env node

const { createSupabase, expireOldLots, logScrapeFinish, logScrapeStart, upsertAuctionLots } = require('./db');
const { createEdgeWriter } = require('./scraper-edge-writer');
const { createLogger } = require('./scraper-logger');
const { getSources, makeRunContext } = require('./sources');

function parseArgs(argv) {
    return argv.reduce(
        (state, arg) => {
            if (arg.startsWith('--source=')) {
                state.sources = arg
                    .slice('--source='.length)
                    .split(',')
                    .map((value) => value.trim())
                    .filter(Boolean);
            }

            if (arg === '--dry-run') {
                state.dryRun = true;
            }

            if (arg.startsWith('--max-lots=')) {
                const value = Number.parseInt(arg.slice('--max-lots='.length), 10);
                if (Number.isFinite(value) && value > 0) {
                    state.maxLots = value;
                }
            }

            return state;
        },
        {
            sources: [],
            dryRun: process.env.SCRAPER_DRY_RUN === '1',
            maxLots: null,
        }
    );
}

function formatLotLabel(lot) {
    const vehicleLabel = [lot.year, lot.make, lot.model].filter(Boolean).join(' ').trim();
    return vehicleLabel || 'Vehicle lot';
}

function printSourceHeader(source, dryRun, logger, maxLots) {
    console.log('');
    logger.divider();
    logger.header(source.name.toUpperCase());
    logger.info(`Crawl delay: ${source.crawlDelayMs}ms`);
    logger.info(`Mode: ${dryRun ? 'dry-run' : 'write-through'}`);
    if (Number.isFinite(maxLots) && maxLots > 0) {
        logger.info(`Lot cap: ${maxLots}`);
    }
}

async function runSource(source, db, dryRun, logger, edgeWriter, maxLots) {
    const ctx = makeRunContext(source, logger, {
        maxLots,
    });
    const startedAt = new Date().toISOString();
    const shouldWriteViaEdge = !dryRun && edgeWriter?.isConfigured;
    const logId = shouldWriteViaEdge
        ? null
        : await logScrapeStart(db.client, {
              sourceId: source.id,
              startedAt,
              crawlDelayMs: source.crawlDelayMs,
              metadata: {
                  source_name: source.name,
                  dry_run: dryRun,
              },
          });

    try {
        const result = await source.scraper(source, ctx);
        const dedupedLots = Array.from(
            new Map(result.lots.map((lot) => [`${lot.source_id}:${lot.lot_id}`, lot])).values()
        );
        const finishedAt = new Date().toISOString();

        let insertedCount = 0;
        let updatedCount = 0;
        let expiredCount = 0;

        if (!dryRun && dedupedLots.length > 0) {
            if (shouldWriteViaEdge) {
                const edgeResult = await edgeWriter.writeRun({
                    source,
                    startedAt,
                    finishedAt,
                    result,
                    dedupedLots,
                    ctx,
                });

                insertedCount = edgeResult.insertedCount || 0;
                updatedCount = edgeResult.updatedCount || 0;
                expiredCount = edgeResult.expiredCount || 0;
            } else {
                const upsertResult = await upsertAuctionLots(db.client, dedupedLots);
                insertedCount = upsertResult.insertedCount;
                updatedCount = upsertResult.updatedCount;

                const savedStatusMap = new Map(
                    upsertResult.savedLots.map((savedLot) => [savedLot.lot_id, savedLot.status])
                );

                for (const lot of dedupedLots) {
                    const status = savedStatusMap.get(lot.lot_id);
                    const actionLabel = status === 'updated' ? 'updated' : 'saved';
                    logger.success(`Lot #${lot.lot_id} - ${formatLotLabel(lot)} - ${actionLabel}`);
                }
            }
        } else if (dryRun) {
            for (const lot of dedupedLots) {
                const timingLabel =
                    lot.auction_close_time || lot.auction_start_time || lot.auction_date || 'no-time';
                logger.info(
                    `Lot #${lot.lot_id} - ${formatLotLabel(lot)} - ${lot.auction_type || 'unknown'} - ${timingLabel} - ${lot.source_url}`
                );
            }
        }

        if (!shouldWriteViaEdge) {
            await logScrapeFinish(db.client, logId, {
                status: result.errors.length > 0 ? 'completed_with_errors' : 'completed',
                finishedAt,
                discoveredCount: result.discoveredCount,
                scrapedCount: dedupedLots.length,
                insertedCount,
                updatedCount,
                errorCount: result.errors.length,
                message: result.errors[0]?.message || null,
                metadata: {
                    request_count: ctx.stats.requestCount,
                    browser_request_count: ctx.stats.browserRequestCount,
                    errors: result.errors.slice(0, 20),
                },
            });
        }

        const skippedCount = result.errors.length;
        logger.raw(
            `${source.name} complete - ${logger.color.green(
                `${dedupedLots.length} saved`
            )}, ${logger.color.yellow(`${skippedCount} skipped`)}`
        );
        logger.divider();

        return {
            sourceId: source.id,
            discoveredCount: result.discoveredCount,
            scrapedCount: dedupedLots.length,
            insertedCount,
            updatedCount,
            errorCount: result.errors.length,
            errors: result.errors,
            expiredCount,
        };
    } catch (error) {
        const finishedAt = new Date().toISOString();

        if (!shouldWriteViaEdge) {
            await logScrapeFinish(db.client, logId, {
                status: 'failed',
                finishedAt,
                discoveredCount: 0,
                scrapedCount: 0,
                insertedCount: 0,
                updatedCount: 0,
                errorCount: 1,
                message: error.message,
                metadata: {
                    request_count: ctx.stats.requestCount,
                    browser_request_count: ctx.stats.browserRequestCount,
                },
            });
        }

        logger.error(`${source.name} failed - ${error.message}`);
        logger.divider();

        return {
            sourceId: source.id,
            discoveredCount: 0,
            scrapedCount: 0,
            insertedCount: 0,
            updatedCount: 0,
            errorCount: 1,
            errors: [{ message: error.message }],
            expiredCount: 0,
        };
    } finally {
        await ctx.close();
    }
}

async function main() {
    const logger = createLogger();
    const runStartedAt = new Date().toISOString();
    const args = parseArgs(process.argv.slice(2));
    const sourceArg = args.sources[0] || null;
    const isDryRun = args.dryRun;
    const sources = getSources(args.sources);

    if (!sources.length) {
        throw new Error('No matching sources were selected.');
    }

    const db = createSupabase();
    const edgeWriter = createEdgeWriter();
    const usingServiceRole = db.config.usingServiceRole;
    const canWrite = usingServiceRole || edgeWriter.isConfigured;
    const dryRun = isDryRun || !canWrite;

    logger.header('Starting Wreckd auction scraper');
    logger.info(`Sources to scrape: ${sources.length}`);
    if (sourceArg) {
        logger.info(`Requested source: ${sourceArg}`);
    }
    if (dryRun) {
        logger.info('Dry run enabled.');
    }

    if (!usingServiceRole && !isDryRun) {
        if (edgeWriter.isConfigured) {
            logger.info('Using Edge Function writer for database writes.');
        } else {
            logger.warn(
                'SUPABASE_SERVICE_ROLE_KEY is not set. Running in dry-run mode to avoid failed writes.'
            );
        }
    }

    const results = [];

    for (const source of sources) {
        printSourceHeader(source, dryRun, logger, args.maxLots);
        results.push(await runSource(source, db, dryRun, logger, edgeWriter, args.maxLots));
    }

    let expiredCount = results.reduce((total, result) => total + (result.expiredCount || 0), 0);
    if (!dryRun && !edgeWriter.isConfigured) {
        expiredCount = await expireOldLots(db.client);
    }

    const totals = results.reduce(
        (summary, result) => {
            summary.discovered += result.discoveredCount;
            summary.scraped += result.scrapedCount;
            summary.inserted += result.insertedCount;
            summary.updated += result.updatedCount;
            summary.errors += result.errorCount;
            return summary;
        },
        {
            discovered: 0,
            scraped: 0,
            inserted: 0,
            updated: 0,
            errors: 0,
        }
    );

    const runFinishedAt = new Date().toISOString();
    console.log('');
    logger.divider();
    logger.header('SCRAPE COMPLETE');
    logger.raw(`Total sources scraped: ${results.length}`);
    logger.raw(`Total lots scraped: ${logger.color.green(String(totals.scraped))}`);
    logger.raw(`Total inserted: ${logger.color.green(String(totals.inserted))}`);
    logger.raw(`Total updated: ${logger.color.green(String(totals.updated))}`);
    logger.raw(`Total errors: ${logger.color.red(String(totals.errors))}`);
    logger.raw(`Duration: ${logger.color.cyan(logger.formatDuration(runStartedAt, runFinishedAt))}`);
    if (!dryRun) {
        logger.raw(`Expired old lots: ${logger.color.cyan(String(expiredCount))}`);
    }
    logger.divider();

    const failedSources = results.filter(
        (result) => result.scrapedCount === 0 && result.insertedCount === 0 && result.updatedCount === 0 && result.errorCount > 0
    );

    if (failedSources.length === results.length) {
        throw new Error(
            `All selected sources failed: ${failedSources.map((result) => result.sourceId).join(', ')}`
        );
    }
}

if (require.main === module) {
    main().catch((error) => {
        console.error(error.stack || error.message);
        process.exitCode = 1;
    });
}
