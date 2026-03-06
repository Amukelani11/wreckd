const {
    USER_AGENT,
    boolFromVisibleSelector,
    ensurePublicPage,
    extractKeyValueRows,
    fetchHtml,
    inferProvince,
    limitPhotoUrls,
    loadHtml,
    normalizeWhitespace,
    parseAuctionDateFromText,
    parseVehicleTitle,
    sleep,
    toAbsoluteUrl,
    unique,
} = require('./scraper-helpers');

let puppeteerPromise = null;

async function getPuppeteer() {
    if (!puppeteerPromise) {
        puppeteerPromise = import('puppeteer').then((module) => module.default || module);
    }

    return puppeteerPromise;
}

function getPuppeteerLaunchOptions() {
    const isCiLikeEnvironment = process.env.NODE_ENV === 'production' || process.env.CI;

    if (!isCiLikeEnvironment) {
        return {
            headless: 'new',
        };
    }

    return {
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
        ],
    };
}

function makeRunContext(source, logger = null, options = {}) {
    let requestCount = 0;
    let lastRequestAt = 0;
    let browser = null;
    const maxLots = Number.isFinite(options.maxLots) && options.maxLots > 0 ? options.maxLots : null;

    async function waitForTurn() {
        const now = Date.now();
        const elapsed = now - lastRequestAt;
        const waitMs = requestCount === 0 ? 0 : Math.max(0, source.crawlDelayMs - elapsed);
        if (waitMs > 0) {
            await sleep(waitMs);
        }
        lastRequestAt = Date.now();
        requestCount += 1;
    }

    return {
        source,
        logger,
        maxLots,
        stats: {
            requestCount: 0,
            browserRequestCount: 0,
        },
        async fetchHtml(url, options = {}) {
            ensurePublicPage(url);
            await waitForTurn();
            const response = await fetchHtml(url, options);
            this.stats.requestCount += 1;
            return response;
        },
        async loadHtml(url, options = {}) {
            ensurePublicPage(url);
            await waitForTurn();
            const response = await loadHtml(url, options);
            this.stats.requestCount += 1;
            return response;
        },
        async renderHtml(url, options = {}) {
            ensurePublicPage(url);
            await waitForTurn();

            const puppeteer = await getPuppeteer();
            browser =
                browser ||
                (await puppeteer.launch(getPuppeteerLaunchOptions()));

            const page = await browser.newPage();
            await page.setUserAgent(USER_AGENT);
            await page.goto(url, {
                waitUntil: options.waitUntil || 'networkidle2',
                timeout: options.timeoutMs || 120000,
            });

            if (typeof options.afterLoad === 'function') {
                await options.afterLoad(page);
            }

            if (options.extraWaitMs) {
                await sleep(options.extraWaitMs);
            }

            const html = await page.content();
            const currentUrl = page.url();
            await page.close();

            this.stats.requestCount += 1;
            this.stats.browserRequestCount += 1;

            return {
                url: currentUrl,
                html,
            };
        },
        async close() {
            if (browser) {
                await browser.close();
                browser = null;
            }
        },
    };
}

function parseLotIdFromUrl(url) {
    return url.match(/(\d+)(?:\/)?$/)?.[1] || null;
}

function buildLotRecord(base, overrides) {
    return {
        lot_id: overrides.lot_id,
        source_id: base.id,
        source_url: overrides.source_url,
        make: overrides.make ?? null,
        model: overrides.model ?? null,
        year: overrides.year ?? null,
        mileage: overrides.mileage ?? null,
        transmission: overrides.transmission ?? null,
        fuel_type: overrides.fuel_type ?? null,
        drive_type: overrides.drive_type ?? null,
        vehicle_code: overrides.vehicle_code ?? null,
        has_keys: overrides.has_keys ?? null,
        starts: overrides.starts ?? null,
        has_battery: overrides.has_battery ?? null,
        auction_house_name: base.auctionHouseName,
        auction_type: overrides.auction_type ?? null,
        auction_date: overrides.auction_date ?? null,
        auction_start_time: overrides.auction_start_time ?? null,
        auction_close_time: overrides.auction_close_time ?? null,
        auction_event_name: overrides.auction_event_name ?? null,
        auction_location: overrides.auction_location ?? null,
        province: overrides.province ?? null,
        lot_number: overrides.lot_number ?? null,
        photo_urls: limitPhotoUrls(overrides.photo_urls || []),
        scraped_at: new Date().toISOString(),
        is_active: overrides.auction_date
            ? overrides.auction_date >= new Date().toISOString().slice(0, 10)
            : true,
    };
}

const MONTH_NUMBERS = {
    jan: '01',
    january: '01',
    feb: '02',
    february: '02',
    mar: '03',
    march: '03',
    apr: '04',
    april: '04',
    may: '05',
    jun: '06',
    june: '06',
    jul: '07',
    july: '07',
    aug: '08',
    august: '08',
    sep: '09',
    sept: '09',
    september: '09',
    oct: '10',
    october: '10',
    nov: '11',
    november: '11',
    dec: '12',
    december: '12',
};

function stripHtml(value) {
    return normalizeWhitespace(
        String(value || '')
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/gi, ' ')
            .replace(/&ndash;|&#8211;|&#x2013;|–|—/gi, '-')
            .replace(/&mdash;|&#8212;|&#x2014;/gi, '-')
            .replace(/&bull;|&#8226;/gi, ' ')
            .replace(/&amp;/gi, '&')
    );
}

function parseLocalDateTimeText(value, fallbackTime = '00:00') {
    const normalized = normalizeWhitespace(
        String(value || '')
            .replace(/&nbsp;/gi, ' ')
            .replace(/&ndash;|&#8211;|&#x2013;|–|—/gi, ' ')
            .replace(/,/g, ' ')
            .replace(/\|/g, ' ')
            .replace(/@/g, ' ')
            .replace(/\bfrom\b/gi, ' ')
            .replace(/(\d)(st|nd|rd|th)\b/gi, '$1')
    );

    if (!normalized) {
        return null;
    }

    let day;
    let monthName;
    let year;
    const timeMatch = normalized.match(/(\d{1,2})(?::|h)(\d{2})/i);
    let timeHours = timeMatch?.[1] || fallbackTime.split(':')[0];
    let timeMinutes = timeMatch?.[2] || fallbackTime.split(':')[1];

    let match = normalized.match(
        /(?:monday|mon|tuesday|tue|wednesday|wed|thursday|thu|friday|fri|saturday|sat|sunday|sun)?\s*(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})/i
    );

    if (match) {
        [, day, monthName, year] = match;
    } else {
        match = normalized.match(
            /(?:monday|mon|tuesday|tue|wednesday|wed|thursday|thu|friday|fri|saturday|sat|sunday|sun)?\s*([A-Za-z]{3,9})\s+(\d{1,2})\s+(\d{4})/i
        );
        if (!match) {
            return null;
        }

        [, monthName, day, year] = match;
    }

    const month = MONTH_NUMBERS[String(monthName || '').toLowerCase()];
    if (!month) {
        return null;
    }

    const paddedDay = String(day).padStart(2, '0');
    const paddedHours = String(timeHours || '00').padStart(2, '0');
    const paddedMinutes = String(timeMinutes || '00').padStart(2, '0');
    return `${year}-${month}-${paddedDay}T${paddedHours}:${paddedMinutes}:00+02:00`;
}

function dateOnlyFromDateTime(value) {
    return value ? value.slice(0, 10) : null;
}

function parseJsonResponse(response) {
    try {
        return JSON.parse(response.html);
    } catch (error) {
        throw new Error(`Could not parse JSON response from ${response.url}: ${error.message}`);
    }
}

function isVehicleEventTitle(title) {
    return /vehicle|vehicles|truck|trucks|trailer|trailers|fleet|salvage|repossessed|yellow metal/i.test(
        title || ''
    );
}

function isInformationalTirhaniLot(item) {
    return /information lot|open to view more/i.test(item?.name || item?.name_with_prefix || '');
}

function extractAucorAuctionLocation(title) {
    const normalizedTitle = normalizeWhitespace(title);
    const titleMatch = normalizedTitle.match(/vehicle auction\s*[–-]\s*([^()]+?)(?:\(|$)/i);
    return titleMatch ? normalizeWhitespace(titleMatch[1]) : null;
}

function guessWesBankLotUrl(houseId, stockItem) {
    if (stockItem?.listing_url) {
        return stockItem.listing_url;
    }

    return `https://www.wesbank.co.za/auctions/catalogues/house/${houseId}`;
}

async function scrapeAuctionNation(source, ctx) {
    ctx.logger?.info(`Fetching timed lots from ${source.timedUrl}`);
    const timedPage = await ctx.loadHtml(source.timedUrl);
    const timedLotUrls = unique(
        timedPage.$('a[href^="/Listings/Timed/"]')
            .map((_, element) => toAbsoluteUrl(source.baseUrl, timedPage.$(element).attr('href')))
            .get()
            .filter((url) => /\/Listings\/Timed\/\d+$/i.test(url))
    );

    ctx.logger?.info(`Fetching live lots from ${source.liveUrl}`);
    const liveShell = await ctx.loadHtml(source.liveUrl);
    const liveLandingUrls = unique(
        liveShell.$('a[href*="/Auctions/Live/"]')
            .map((_, element) => toAbsoluteUrl(source.baseUrl, liveShell.$(element).attr('href')))
            .get()
    );
    const liveLotUrls = liveLandingUrls.filter(
        (url) => /\/Auctions\/Live\/.+/i.test(url) && !/\/Auctions\/Live\/?$/i.test(url)
    );
    ctx.logger?.info(`Found ${timedLotUrls.length} timed lots and ${liveLotUrls.length} live lot links`);

    const lots = [];
    const errors = [];

    async function scrapeLot(lotUrl, auctionType) {
        const { $, html } = await ctx.loadHtml(lotUrl);
        const title =
            normalizeWhitespace($('.vehicle-header').first().text()) ||
            normalizeWhitespace($('title').text().replace(/^Auction Nation -/i, ''));
        const parsedVehicle = parseVehicleTitle(title);
        const bodyText = normalizeWhitespace($('body').text());
        const detailMap = extractKeyValueRows($, ['table.vehicle.details tr', 'table.vehicle-properties tr']);
        const locationHeading = normalizeWhitespace(
            $('h1')
                .filter((_, element) => $(element).text().includes('Location -'))
                .first()
                .text()
        );
        const auctionLocation = normalizeWhitespace(locationHeading.replace(/^Location\s*-\s*/i, '')) || null;
        const closeTime = parseLocalDateTimeText(
            bodyText.match(/Closing(?:\s+From)?\s*:?\s*([^|]+)/i)?.[1] ||
                bodyText.match(/Auction Date\s*:?\s*([^|]+)/i)?.[1] ||
                ''
        );
        const stockNumber =
            detailMap['stock number'] || bodyText.match(/Stock Number\s*:?\s*([A-Z0-9-]+)/i)?.[1] || null;
        const photoUrls = limitPhotoUrls([
            ...$('img[src]')
                .map((_, element) => $(element).attr('src'))
                .get()
                .filter((url) => /cloudfront\.net/i.test(url || ''))
                .map((url) => toAbsoluteUrl(lotUrl, url)),
            ...Array.from(html.matchAll(/https:\/\/[^"' ]+cloudfront\.net[^"' ]+/gi)).map((match) => match[0]),
        ]);

        lots.push(
            buildLotRecord(source, {
                lot_id: parseLotIdFromUrl(lotUrl),
                source_url: lotUrl,
                make: parsedVehicle.make,
                model: parsedVehicle.model,
                year: parsedVehicle.year,
                mileage: parseInt(detailMap['mileage']?.replace(/[^\d]/g, ''), 10) || null,
                transmission: detailMap['transmission']?.toLowerCase() || parsedVehicle.transmission || null,
                fuel_type: detailMap['fuel'] || detailMap['fuel type'] || null,
                drive_type: detailMap['drive type'] || null,
                vehicle_code: detailMap['code']?.match(/CODE\s*\d/i)?.[0] || null,
                has_keys: boolFromVisibleSelector($, '#rowKeys'),
                starts: boolFromVisibleSelector($, '#rowStarts'),
                has_battery: boolFromVisibleSelector($, '#rowBattery'),
                auction_type: auctionType,
                auction_date:
                    dateOnlyFromDateTime(closeTime) ||
                    parseAuctionDateFromText(bodyText, ['closing', 'auction date']) ||
                    null,
                auction_start_time: null,
                auction_close_time: auctionType === 'timed' ? closeTime : null,
                auction_event_name: null,
                auction_location: auctionLocation,
                province: inferProvince(auctionLocation),
                lot_number: stockNumber,
                photo_urls: photoUrls,
            })
        );
    }

    for (const lotUrl of timedLotUrls) {
        try {
            await scrapeLot(lotUrl, 'timed');
        } catch (error) {
            errors.push({ url: lotUrl, message: error.message });
            ctx.logger?.error(`Lot #${parseLotIdFromUrl(lotUrl) || 'unknown'} - failed to parse - skipped`);
        }
    }

    for (const lotUrl of liveLotUrls) {
        try {
            await scrapeLot(lotUrl, 'live');
        } catch (error) {
            errors.push({ url: lotUrl, message: error.message });
            ctx.logger?.error(`Lot #${parseLotIdFromUrl(lotUrl) || 'unknown'} - failed to parse - skipped`);
        }
    }

    return {
        discoveredCount: timedLotUrls.length + liveLotUrls.length,
        lots,
        errors,
    };
}

async function scrapeAucor(source, ctx) {
    ctx.logger?.info(`Fetching category page ${source.entryUrl}`);
    const { $ } = await ctx.loadHtml(source.entryUrl);
    const auctionUrls = unique(
        $('a[href^="/auction/"]')
            .map((_, element) => toAbsoluteUrl(source.baseUrl, $(element).attr('href')))
            .get()
    );
    ctx.logger?.info(`Found ${auctionUrls.length} auction pages`);

    const lots = [];
    const errors = [];

    for (const auctionUrl of auctionUrls) {
        try {
            const auctionPage = await ctx.loadHtml(auctionUrl);
            const auctionTitle =
                normalizeWhitespace(auctionPage.$('#page-title').first().text()) ||
                normalizeWhitespace(auctionPage.$('title').text().replace(/\|\s*Aucor$/i, ''));
            const auctionStartTime = parseLocalDateTimeText(
                normalizeWhitespace(auctionPage.$('.field-name-field-auction-date').first().text())
            );
            const auctionLocation = extractAucorAuctionLocation(auctionTitle);

            const assetUrls = unique(
                auctionPage.$('a[href^="/asset/"]')
                    .map((_, element) => toAbsoluteUrl(source.baseUrl, auctionPage.$(element).attr('href')))
                    .get()
                    .filter((url) => !/start-|protect-yourself/i.test(url))
            );

            for (const assetUrl of assetUrls) {
                if (ctx.maxLots && lots.length >= ctx.maxLots) {
                    ctx.logger?.warn(`Reached lot cap of ${ctx.maxLots}; stopping Aucor early.`);
                    return {
                        discoveredCount: auctionUrls.length,
                        lots,
                        errors,
                    };
                }

                try {
                    const assetPage = await ctx.loadHtml(assetUrl);
                    const assetTitle =
                        normalizeWhitespace(assetPage.$('#page-title').first().text()) ||
                        normalizeWhitespace(assetPage.$('title').text().replace(/\|\s*Aucor$/i, ''));
                    const parsedVehicle = parseVehicleTitle(assetTitle);
                    const photoUrls = limitPhotoUrls(
                        assetPage.$('.field-name-field-asset-images a[href], .field-name-field-asset-images img[data-lazy]')
                            .map((_, element) =>
                                toAbsoluteUrl(
                                    assetUrl,
                                    assetPage.$(element).attr('href') || assetPage.$(element).attr('data-lazy')
                                )
                            )
                            .get()
                    );
                    const lotNumber =
                        normalizeWhitespace(assetPage.$('.lot-no').first().text()).match(/Lot:\s*([A-Za-z0-9-]+)/i)?.[1] ||
                        assetTitle.match(/^Lot\s+([A-Za-z0-9-]+)/i)?.[1] ||
                        null;

                    lots.push(
                        buildLotRecord(source, {
                            lot_id: assetUrl.match(/\/asset\/(\d+)/i)?.[1] || lotNumber || assetUrl,
                            source_url: assetUrl,
                            make: parsedVehicle.make,
                            model: parsedVehicle.model,
                            year: parsedVehicle.year,
                            transmission: parsedVehicle.transmission,
                            auction_type: 'live',
                            auction_date: dateOnlyFromDateTime(auctionStartTime),
                            auction_start_time: auctionStartTime,
                            auction_close_time: null,
                            auction_event_name: auctionTitle || null,
                            auction_location: auctionLocation,
                            province: inferProvince(auctionLocation),
                            lot_number: lotNumber,
                            photo_urls: photoUrls,
                        })
                    );
                } catch (error) {
                    errors.push({ url: assetUrl, message: error.message });
                }
            }
        } catch (error) {
            errors.push({ url: auctionUrl, message: error.message });
        }
    }

    return {
        discoveredCount: auctionUrls.length,
        lots,
        errors,
    };
}

function parseTirhaniEventContext($, pageUrl) {
    const eventTitle =
        $('meta[name="twitter:title"]').attr('content') ||
        $('title').text() ||
        normalizeWhitespace($('h1').first().text());
    const eventDescription =
        $('meta[property="og:description"]').attr('content') ||
        $('meta[name="description"]').attr('content') ||
        '';
    const bidUrl = $('a[href*="bid.tirhani.co.za/ui/auctions/"]').first().attr('href');
    const viewingVenueMatch = eventDescription.match(/Viewing Venue\s+([^@]+?)Auction Open/i);
    const auctionLocation = viewingVenueMatch ? normalizeWhitespace(viewingVenueMatch[1]) : 'Boksburg';
    const auctionOpenTime = parseLocalDateTimeText(
        eventDescription.match(/Auction Open\s+(.+?)(?=Auction Close)/i)?.[1] || ''
    );
    const auctionCloseTime = parseLocalDateTimeText(
        eventDescription.match(/Auction Close\s+(.+?)(?=(?:\+\+Cascade|Payments Due By|Dispatch Start Date))/i)?.[1] || ''
    );

    return {
        eventTitle: normalizeWhitespace(eventTitle),
        eventDescription: normalizeWhitespace(eventDescription),
        eventUrl: pageUrl,
        bidUrl,
        auctionDate:
            dateOnlyFromDateTime(auctionCloseTime) ||
            parseAuctionDateFromText(eventDescription, ['auction close']) ||
            null,
        auctionOpenTime,
        auctionCloseTime,
        auctionLocation,
        province: inferProvince(auctionLocation),
    };
}

async function scrapeTirhani(source, ctx) {
    ctx.logger?.info(`Fetching auction list from ${source.discoveryUrl}`);
    const { $ } = await ctx.loadHtml(source.discoveryUrl);
    const eventUrls = unique(
        $('a[href*="/auctions/detail/bw"]')
            .map((_, element) => toAbsoluteUrl(source.baseUrl, $(element).attr('href')))
            .get()
    );
    ctx.logger?.info(`Found ${eventUrls.length} Tirhani event pages`);

    const lots = [];
    const errors = [];

    for (const eventUrl of eventUrls) {
        try {
            const eventPage = await ctx.loadHtml(eventUrl);
            const eventContext = parseTirhaniEventContext(eventPage.$, eventUrl);
            if (!eventContext.bidUrl || !isVehicleEventTitle(eventContext.eventTitle)) {
                continue;
            }

            const auctionId = eventContext.bidUrl.match(/\/ui\/auctions\/(\d+)/i)?.[1];
            if (!auctionId) {
                continue;
            }

            ctx.logger?.info(`Rendering Tirhani auction ${eventContext.bidUrl}`);
            await ctx.renderHtml(eventContext.bidUrl, { extraWaitMs: 4000 });

            const apiResponse = await ctx.fetchHtml(
                `https://bid.tirhani.co.za/api/auctions/${auctionId}/items?per_page=500`,
                {
                    headers: {
                        Accept: 'application/json, text/plain, */*',
                    },
                }
            );
            const apiPayload = parseJsonResponse(apiResponse);
            const items = Array.isArray(apiPayload.items) ? apiPayload.items : [];

            for (const item of items) {
                if (isInformationalTirhaniLot(item)) {
                    continue;
                }

                if (ctx.maxLots && lots.length >= ctx.maxLots) {
                    return {
                        discoveredCount: eventUrls.length,
                        lots,
                        errors,
                    };
                }

                const lotUrl = `${eventContext.bidUrl}/${item.id}`;
                const detailText = stripHtml(item.description || item.name_with_prefix || item.name || '');
                const parsedVehicle = parseVehicleTitle(item.name || item.name_with_prefix || detailText);
                const photoUrls = limitPhotoUrls([
                    item.photo_url,
                    item.thumbnail,
                    ...(Array.isArray(item.images) ? item.images : []),
                ]);

                lots.push(
                    buildLotRecord(source, {
                        lot_id: String(item.id),
                        source_url: lotUrl,
                        make: parsedVehicle.make,
                        model: parsedVehicle.model,
                        year: parsedVehicle.year,
                        mileage:
                            parseInt(
                                detailText.match(/MILEAGE:\s*([\d,]+)/i)?.[1]?.replace(/[^\d]/g, ''),
                                10
                            ) || null,
                        transmission: parsedVehicle.transmission,
                        fuel_type: null,
                        drive_type: null,
                        vehicle_code: null,
                        has_keys: /NO KEY/i.test(detailText) ? 'no' : /KEY/i.test(detailText) ? 'yes' : null,
                        starts: /NON[- ]RUNNER/i.test(detailText) ? 'no' : /RUNNER/i.test(detailText) ? 'yes' : null,
                        has_battery: null,
                        auction_type: 'timed',
                        auction_date: eventContext.auctionDate,
                        auction_start_time: eventContext.auctionOpenTime,
                        auction_close_time: eventContext.auctionCloseTime,
                        auction_event_name: eventContext.eventTitle || null,
                        auction_location: eventContext.auctionLocation,
                        province: eventContext.province,
                        lot_number:
                            item.lot_identifier || (item.sequence != null ? String(item.sequence) : null),
                        photo_urls: photoUrls,
                    })
                );
            }
        } catch (error) {
            errors.push({ url: eventUrl, message: error.message });
        }
    }

    return {
        discoveredCount: eventUrls.length,
        lots,
        errors,
    };
}

async function scrapeWesBank(source, ctx) {
    ctx.logger?.info(`Rendering WesBank catalogue index ${source.entryUrl}`);
    await ctx.renderHtml(source.entryUrl, {
        extraWaitMs: 2500,
    });
    const listResponse = await ctx.fetchHtml(source.apiListUrl, {
        headers: {
            Accept: 'application/json, text/plain, */*',
        },
    });
    const houses = parseJsonResponse(listResponse).filter((house) => /wesbank/i.test(house.location_name || ''));
    const lots = [];
    const errors = [];

    for (const house of houses) {
        const houseUrl = `${source.houseUrlPrefix}${house.id}`;

        try {
            await ctx.renderHtml(houseUrl, {
                extraWaitMs: 3000,
            });
            const detailResponse = await ctx.fetchHtml(`${source.apiListUrl}/${house.id}`, {
                headers: {
                    Accept: 'application/json, text/plain, */*',
                },
            });
            const detail = parseJsonResponse(detailResponse);
            const auctionStartTime = detail.date_of_auction ? new Date(detail.date_of_auction).toISOString() : null;

            for (const stockItem of detail.stock || []) {
                if (ctx.maxLots && lots.length >= ctx.maxLots) {
                    return {
                        discoveredCount: houses.length,
                        lots,
                        errors,
                    };
                }

                const parsedVehicle = parseVehicleTitle(stockItem.description || '');
                lots.push(
                    buildLotRecord(source, {
                        lot_id: String(
                            stockItem.seq_num ||
                                `${house.id}-${stockItem.storage_seq_num || stockItem.reg_num || stockItem.description}`
                        ),
                        source_url: guessWesBankLotUrl(house.id, stockItem),
                        make: parsedVehicle.make,
                        model: parsedVehicle.model,
                        year: stockItem.model_year || parsedVehicle.year,
                        mileage: stockItem.odometer_reading || null,
                        transmission: parsedVehicle.transmission,
                        fuel_type: null,
                        drive_type: null,
                        vehicle_code: null,
                        has_keys: null,
                        starts: null,
                        has_battery: null,
                        auction_type: 'live',
                        auction_date: dateOnlyFromDateTime(auctionStartTime),
                        auction_start_time: auctionStartTime,
                        auction_close_time: null,
                        auction_event_name: detail.location_name || house.location_name || null,
                        auction_location: detail.location_name || house.location_name || null,
                        province: inferProvince(
                            detail.location_address || detail.location_name || house.location_name
                        ),
                        lot_number: stockItem.lot_num ? String(stockItem.lot_num) : null,
                        photo_urls: limitPhotoUrls(stockItem.images || []),
                    })
                );
            }
        } catch (error) {
            errors.push({ url: houseUrl, message: error.message });
        }
    }

    return {
        discoveredCount: houses.length,
        lots,
        errors,
    };
}

const SOURCES = [
    {
        id: 'auctionnation',
        name: 'Auction Nation',
        baseUrl: 'https://auctionnation.co.za',
        timedUrl: 'https://auctionnation.co.za/Listings/Timed',
        liveUrl: 'https://auctionnation.co.za/Auctions',
        auctionHouseName: 'Auction Nation',
        crawlDelayMs: 3000,
        scraper: scrapeAuctionNation,
    },
    {
        id: 'aucor',
        name: 'Aucor',
        baseUrl: 'https://aucor.com',
        entryUrl: 'https://aucor.com/auctions/category/vehicles-63',
        auctionHouseName: 'Aucor',
        crawlDelayMs: 10000,
        scraper: scrapeAucor,
    },
    {
        id: 'tirhani',
        name: 'Tirhani',
        baseUrl: 'https://www.tirhani.co.za',
        discoveryUrl: 'https://www.tirhani.co.za/auctions',
        auctionHouseName: 'Tirhani Auctioneers',
        crawlDelayMs: 10000,
        scraper: scrapeTirhani,
    },
    {
        id: 'wesbank',
        name: 'WesBank',
        baseUrl: 'https://www.wesbank.co.za',
        entryUrl: 'https://www.wesbank.co.za/auctions/catalogues',
        apiListUrl: 'https://www.wesbank.co.za/auctions/api/auction/house',
        houseUrlPrefix: 'https://www.wesbank.co.za/auctions/catalogues/house/',
        auctionHouseName: 'WesBank',
        crawlDelayMs: 4000,
        scraper: scrapeWesBank,
    },
];

function getSources(selectedIds = []) {
    if (!selectedIds.length) {
        return SOURCES;
    }

    const wanted = new Set(selectedIds);
    return SOURCES.filter((source) => wanted.has(source.id));
}

module.exports = {
    SOURCES,
    getSources,
    makeRunContext,
};
