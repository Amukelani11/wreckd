const { createClient } = require('@supabase/supabase-js');

const DEFAULT_SUPABASE_URL = 'https://zftuiajlanpjjlstajnh.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpmdHVpYWpsYW5wampsc3Rham5oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI3MDY0MzEsImV4cCI6MjA4ODI4MjQzMX0.kK-sEO7t9z0sZhWNGErQnEyTehtcK6IAnF5qc9yX0F8';

const AUCTION_LOTS_TABLE = 'auction_lots';
const SCRAPE_LOGS_TABLE = 'scrape_logs';
const BATCH_SIZE = 100;

function getSupabaseConfig() {
    return {
        url: process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL,
        key:
            process.env.SUPABASE_SERVICE_ROLE_KEY ||
            process.env.SUPABASE_ANON_KEY ||
            DEFAULT_SUPABASE_ANON_KEY,
        usingServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    };
}

function createSupabase() {
    const config = getSupabaseConfig();

    return {
        config,
        client: createClient(config.url, config.key, {
            auth: {
                autoRefreshToken: false,
                persistSession: false,
            },
        }),
    };
}

function todayIsoDate() {
    return new Date().toISOString().slice(0, 10);
}

function chunk(items, size = BATCH_SIZE) {
    const chunks = [];
    for (let index = 0; index < items.length; index += size) {
        chunks.push(items.slice(index, index + size));
    }
    return chunks;
}

function sanitizeLotForStorage(lot) {
    const photoUrls = Array.isArray(lot.photo_urls) ? lot.photo_urls.slice(0, 10) : [];

    return {
        lot_id: lot.lot_id,
        source_id: lot.source_id,
        source_url: lot.source_url,
        make: lot.make ?? null,
        model: lot.model ?? null,
        year: lot.year ?? null,
        mileage: lot.mileage ?? null,
        transmission: lot.transmission ?? null,
        fuel_type: lot.fuel_type ?? null,
        drive_type: lot.drive_type ?? null,
        vehicle_code: lot.vehicle_code ?? null,
        has_keys: lot.has_keys ?? null,
        starts: lot.starts ?? null,
        has_battery: lot.has_battery ?? null,
        auction_house_name: lot.auction_house_name,
        auction_type: lot.auction_type ?? null,
        auction_date: lot.auction_date ?? null,
        auction_start_time: lot.auction_start_time ?? null,
        auction_close_time: lot.auction_close_time ?? null,
        auction_event_name: lot.auction_event_name ?? null,
        auction_location: lot.auction_location ?? null,
        province: lot.province ?? null,
        lot_number: lot.lot_number ?? null,
        photo_urls: photoUrls,
        scraped_at: lot.scraped_at ?? new Date().toISOString(),
        is_active: typeof lot.is_active === 'boolean' ? lot.is_active : true,
    };
}

async function bestEffortInsertLog(client, payload) {
    const { data, error } = await client
        .from(SCRAPE_LOGS_TABLE)
        .insert(payload)
        .select('id')
        .single();

    if (error) {
        console.warn(`[scrape_logs] insert skipped: ${error.message}`);
        return null;
    }

    return data.id;
}

async function bestEffortUpdateLog(client, id, payload) {
    if (!id) {
        return;
    }

    const { error } = await client.from(SCRAPE_LOGS_TABLE).update(payload).eq('id', id);

    if (error) {
        console.warn(`[scrape_logs] update skipped: ${error.message}`);
    }
}

async function logScrapeStart(client, run) {
    return bestEffortInsertLog(client, {
        source_id: run.sourceId,
        status: 'running',
        started_at: run.startedAt,
        crawl_delay_ms: run.crawlDelayMs,
        metadata: run.metadata ?? {},
    });
}

async function logScrapeFinish(client, logId, run) {
    return bestEffortUpdateLog(client, logId, {
        status: run.status,
        finished_at: run.finishedAt,
        discovered_count: run.discoveredCount,
        scraped_count: run.scrapedCount,
        inserted_count: run.insertedCount,
        updated_count: run.updatedCount,
        error_count: run.errorCount,
        message: run.message ?? null,
        metadata: run.metadata ?? {},
    });
}

async function fetchExistingLotIds(client, sourceId, lotIds) {
    if (!lotIds.length) {
        return new Set();
    }

    const { data, error } = await client
        .from(AUCTION_LOTS_TABLE)
        .select('lot_id')
        .eq('source_id', sourceId)
        .in('lot_id', lotIds);

    if (error) {
        throw error;
    }

    return new Set((data || []).map((row) => row.lot_id));
}

async function upsertAuctionLots(client, lots) {
    const sanitizedLots = lots.map(sanitizeLotForStorage);
    let insertedCount = 0;
    let updatedCount = 0;
    const savedLots = [];

    for (const batch of chunk(sanitizedLots)) {
        const sourceId = batch[0]?.source_id;
        const lotIds = batch.map((lot) => lot.lot_id);
        const existingLotIds = await fetchExistingLotIds(client, sourceId, lotIds);

        const { error } = await client.from(AUCTION_LOTS_TABLE).upsert(batch, {
            onConflict: 'lot_id,source_id',
        });

        if (error) {
            throw error;
        }

        for (const lotId of lotIds) {
            if (existingLotIds.has(lotId)) {
                updatedCount += 1;
                savedLots.push({ lot_id: lotId, status: 'updated' });
            } else {
                insertedCount += 1;
                savedLots.push({ lot_id: lotId, status: 'inserted' });
            }
        }
    }

    return {
        insertedCount,
        updatedCount,
        savedLots,
    };
}

async function expireOldLots(client) {
    const { data, error } = await client
        .from(AUCTION_LOTS_TABLE)
        .update({ is_active: false })
        .lt('auction_date', todayIsoDate())
        .eq('is_active', true)
        .select('id');

    if (error) {
        throw error;
    }

    return data?.length || 0;
}

module.exports = {
    AUCTION_LOTS_TABLE,
    SCRAPE_LOGS_TABLE,
    createSupabase,
    expireOldLots,
    logScrapeFinish,
    logScrapeStart,
    sanitizeLotForStorage,
    todayIsoDate,
    upsertAuctionLots,
};
