const cheerio = require('cheerio');

const USER_AGENT = 'Wreckd-Bot/1.0 (+https://wreckd.co.za/bot)';
const DEFAULT_TIMEOUT_MS = 30000;

const PROVINCE_RULES = [
    { province: 'Gauteng', patterns: ['johannesburg', 'joburg', 'jhb', 'gauteng', 'boksburg', 'pretoria', 'sandton'] },
    { province: 'Western Cape', patterns: ['western cape', 'cape town', 'stellenbosch'] },
    { province: 'KwaZulu-Natal', patterns: ['kwazulu', 'kzn', 'durban', 'pietermaritzburg'] },
    { province: 'Eastern Cape', patterns: ['eastern cape', 'east london', 'gqeberha', 'port elizabeth', 'pe'] },
    { province: 'Free State', patterns: ['free state', 'bloemfontein'] },
    { province: 'Limpopo', patterns: ['limpopo', 'polokwane'] },
    { province: 'Mpumalanga', patterns: ['mpumalanga', 'nelspruit', 'mbombela'] },
    { province: 'North West', patterns: ['north west', 'rustenburg'] },
    { province: 'Northern Cape', patterns: ['northern cape', 'kimberley'] },
];

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeWhitespace(value) {
    return (value || '').replace(/\s+/g, ' ').trim();
}

function unique(values) {
    return [...new Set(values.filter(Boolean))];
}

function toAbsoluteUrl(baseUrl, href) {
    if (!href) {
        return null;
    }

    try {
        return new URL(href, baseUrl).toString();
    } catch {
        return null;
    }
}

async function fetchHtml(url, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs || DEFAULT_TIMEOUT_MS);

    try {
        const response = await fetch(url, {
            headers: {
                'User-Agent': USER_AGENT,
                Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                ...(options.headers || {}),
            },
            redirect: 'follow',
            signal: controller.signal,
        });

        if (!response.ok) {
            throw new Error(`Request failed with ${response.status} ${response.statusText}`.trim());
        }

        return {
            url: response.url,
            html: await response.text(),
        };
    } finally {
        clearTimeout(timeout);
    }
}

async function loadHtml(url, options = {}) {
    const result = await fetchHtml(url, options);

    return {
        ...result,
        $: cheerio.load(result.html),
    };
}

function limitPhotoUrls(urls, max = 10) {
    return unique(urls).slice(0, max);
}

function inferProvince(location) {
    const normalizedLocation = normalizeWhitespace(location).toLowerCase();
    if (!normalizedLocation) {
        return null;
    }

    const match = PROVINCE_RULES.find(({ patterns }) =>
        patterns.some((pattern) => normalizedLocation.includes(pattern))
    );

    return match ? match.province : null;
}

function parseDateToIso(value) {
    if (!value) {
        return null;
    }

    const normalized = normalizeWhitespace(value)
        .replace(/\bfrom\b/gi, '')
        .replace(/(\d)(st|nd|rd|th)\b/gi, '$1')
        .trim();
    const parsed = new Date(normalized);

    if (Number.isNaN(parsed.getTime())) {
        return null;
    }

    return parsed.toISOString().slice(0, 10);
}

function extractFirstDate(text) {
    const normalized = normalizeWhitespace(text);
    if (!normalized) {
        return null;
    }

    const patterns = [
        /\b\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\b/,
        /\b[A-Za-z]{3,9}\s+\d{1,2},\s+\d{4}\b/,
        /\b\d{4}-\d{2}-\d{2}\b/,
    ];

    for (const pattern of patterns) {
        const match = normalized.match(pattern);
        if (!match) {
            continue;
        }

        const parsed = parseDateToIso(match[0]);
        if (parsed) {
            return parsed;
        }
    }

    return null;
}

function parseAuctionDateFromText(text, labelHints = []) {
    const normalized = normalizeWhitespace(text);
    if (!normalized) {
        return null;
    }

    for (const hint of labelHints) {
        const regex = new RegExp(`${hint}\\s*:?\\s*([^|]+)`, 'i');
        const match = normalized.match(regex);
        if (!match) {
            continue;
        }

        const parsed = extractFirstDate(match[1]);
        if (parsed) {
            return parsed;
        }
    }

    return extractFirstDate(normalized);
}

function parseVehicleTitle(rawTitle) {
    const title = normalizeWhitespace(rawTitle)
        .replace(/^Lot\s+[A-Za-z0-9-]+\s*-\s*/i, '')
        .replace(/\s+\|\s+.*$/, '')
        .replace(/\s{2,}/g, ' ')
        .trim();

    if (!title) {
        return {
            title: null,
            year: null,
            make: null,
            model: null,
            transmission: null,
        };
    }

    const yearMatch = title.match(/\b(19|20)\d{2}\b/);
    const year = yearMatch ? Number.parseInt(yearMatch[0], 10) : null;
    const withoutYear = normalizeWhitespace(title.replace(/\b(19|20)\d{2}\b/, ''));
    const parts = withoutYear.split(' ').filter(Boolean);
    const make = parts[0] || null;
    const model = parts.slice(1).join(' ') || null;

    let transmission = null;
    if (/\bA\/T\b|\bAUTO(MATIC)?\b/i.test(title)) {
        transmission = 'automatic';
    } else if (/\bM\/T\b|\bMANUAL\b/i.test(title)) {
        transmission = 'manual';
    }

    return {
        title,
        year,
        make,
        model,
        transmission,
    };
}

function extractKeyValueRows($, selectors) {
    const map = {};

    selectors.forEach((selector) => {
        $(selector).each((_, row) => {
            const label = normalizeWhitespace(
                $(row).find('th, dt, .field-label').first().text().replace(/:$/, '')
            ).toLowerCase();
            const value = normalizeWhitespace(
                $(row).find('td, dd, .field-item, .field-items').first().text()
            );

            if (label && value) {
                map[label] = value;
            }
        });
    });

    return map;
}

function boolFromVisibleSelector($, selector) {
    const node = $(selector).first();
    if (!node.length) {
        return null;
    }

    return node.hasClass('hide') ? null : 'yes';
}

function ensurePublicPage(url) {
    if (/\/account\/login|\/login|\/signin|\/register-to-bid/i.test(url)) {
        throw new Error(`Refusing to scrape non-public page: ${url}`);
    }
}

module.exports = {
    USER_AGENT,
    boolFromVisibleSelector,
    ensurePublicPage,
    extractFirstDate,
    extractKeyValueRows,
    fetchHtml,
    inferProvince,
    limitPhotoUrls,
    loadHtml,
    normalizeWhitespace,
    parseAuctionDateFromText,
    parseDateToIso,
    parseVehicleTitle,
    sleep,
    toAbsoluteUrl,
    unique,
};
