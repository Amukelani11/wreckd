#!/usr/bin/env node

const BOT_USER_AGENT = 'Wreckd-Bot/1.0';
const REQUEST_TIMEOUT_MS = 15000;

const TARGETS = [
    {
        name: 'GoBid',
        baseUrl: 'https://gobid.co.za',
        paths: ['/vehicles'],
    },
    {
        name: 'Auction Operation',
        baseUrl: 'https://auctionoperation.co.za',
        paths: ['/vehicles'],
    },
    {
        name: 'Tirhani',
        baseUrl: 'https://tirhani.co.za',
        paths: ['/vehicles'],
    },
    {
        name: 'MFC Auctions',
        baseUrl: 'https://www.mfcauctions.co.za',
        paths: ['/simulcast-runlist', '/simulcast-calendar'],
    },
    {
        name: 'WesBank Auctions',
        baseUrl: 'https://auctions.wesbank.co.za',
        paths: ['/auctions'],
    },
    {
        name: 'Auction Nation',
        baseUrl: 'https://auctionnation.co.za',
        paths: ['/Listings/Timed'],
    },
    {
        name: 'Aucor',
        baseUrl: 'https://aucor.com',
        paths: ['/auctions/category/vehicles-63'],
    },
];

function stripComment(line) {
    const hashIndex = line.indexOf('#');
    return (hashIndex === -1 ? line : line.slice(0, hashIndex)).trim();
}

function normalizePath(path) {
    if (!path) return '/';
    return path.startsWith('/') ? path : `/${path}`;
}

function parseRobots(content) {
    const groups = [];
    let currentGroup = { agents: [], directives: [] };

    for (const rawLine of content.split(/\r?\n/)) {
        const line = stripComment(rawLine);
        if (!line) continue;

        const separatorIndex = line.indexOf(':');
        if (separatorIndex === -1) continue;

        const field = line.slice(0, separatorIndex).trim().toLowerCase();
        const value = line.slice(separatorIndex + 1).trim();

        if (field === 'user-agent') {
            if (currentGroup.directives.length > 0) {
                groups.push(currentGroup);
                currentGroup = { agents: [], directives: [] };
            }

            currentGroup.agents.push(value.toLowerCase());
            continue;
        }

        if (currentGroup.agents.length === 0) {
            continue;
        }

        if (field === 'allow' || field === 'disallow') {
            currentGroup.directives.push({
                type: field,
                value,
            });
            continue;
        }

        if (field === 'crawl-delay') {
            const crawlDelay = Number.parseFloat(value);
            currentGroup.directives.push({
                type: field,
                value,
                numericValue: Number.isFinite(crawlDelay) ? crawlDelay : null,
            });
        }
    }

    if (currentGroup.agents.length > 0) {
        groups.push(currentGroup);
    }

    return groups;
}

function agentMatches(ruleAgent, targetAgent) {
    if (!ruleAgent) return false;
    return targetAgent.toLowerCase().startsWith(ruleAgent.toLowerCase());
}

function getApplicableGroupInfo(groups, preferredAgent) {
    const exactMatches = groups.filter((group) =>
        group.agents.some((agent) => agent !== '*' && agentMatches(agent, preferredAgent))
    );

    if (exactMatches.length > 0) {
        return {
            matchedBy: preferredAgent,
            matchedAgents: [...new Set(exactMatches.flatMap((group) => group.agents))],
            directives: exactMatches.flatMap((group) => group.directives),
        };
    }

    const wildcardMatches = groups.filter((group) => group.agents.includes('*'));

    if (wildcardMatches.length > 0) {
        return {
            matchedBy: '*',
            matchedAgents: ['*'],
            directives: wildcardMatches.flatMap((group) => group.directives),
        };
    }

    return {
        matchedBy: 'none',
        matchedAgents: [],
        directives: [],
    };
}

function escapeRegex(value) {
    return value.replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
}

function ruleToRegex(rulePath) {
    const isEndAnchored = rulePath.endsWith('$');
    const ruleBody = isEndAnchored ? rulePath.slice(0, -1) : rulePath;
    const pattern = escapeRegex(ruleBody).replace(/\\\*/g, '.*');
    return new RegExp(`^${pattern}${isEndAnchored ? '$' : ''}`);
}

function pathMatches(rulePath, candidatePath) {
    if (!rulePath) {
        return false;
    }

    return ruleToRegex(rulePath).test(candidatePath);
}

function evaluatePath(path, directives) {
    const normalizedPath = normalizePath(path);
    const relevantRules = directives
        .filter((directive) => directive.type === 'allow' || directive.type === 'disallow')
        .filter((directive) => directive.value !== '')
        .filter((directive) => pathMatches(directive.value, normalizedPath));

    if (relevantRules.length === 0) {
        return {
            path: normalizedPath,
            allowed: true,
            matchType: 'no-match',
            matchedRule: null,
            reason: 'No matching Allow/Disallow rule found.',
        };
    }

    relevantRules.sort((left, right) => {
        if (right.value.length !== left.value.length) {
            return right.value.length - left.value.length;
        }

        if (left.type === right.type) {
            return 0;
        }

        return left.type === 'allow' ? -1 : 1;
    });

    const winningRule = relevantRules[0];

    return {
        path: normalizedPath,
        allowed: winningRule.type === 'allow',
        matchType: winningRule.type,
        matchedRule: winningRule.value,
        reason:
            winningRule.type === 'allow'
                ? `Allowed by the most specific matching rule (${winningRule.value}).`
                : `Disallowed by the most specific matching rule (${winningRule.value}).`,
    };
}

function getCrawlDelay(directives) {
    const crawlDelayDirective = directives.find((directive) => directive.type === 'crawl-delay');
    return crawlDelayDirective ? crawlDelayDirective.numericValue : null;
}

async function fetchRobots(baseUrl) {
    const robotsUrl = new URL('/robots.txt', baseUrl).toString();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(robotsUrl, {
            method: 'GET',
            headers: {
                'User-Agent': BOT_USER_AGENT,
                Accept: 'text/plain, text/*;q=0.9, */*;q=0.1',
            },
            redirect: 'follow',
            signal: controller.signal,
        });

        if (response.status === 404 || response.status === 410) {
            return {
                robotsUrl,
                status: 'missing',
                httpStatus: response.status,
                content: null,
            };
        }

        if (!response.ok) {
            return {
                robotsUrl,
                status: 'error',
                httpStatus: response.status,
                error: `HTTP ${response.status} ${response.statusText}`.trim(),
            };
        }

        return {
            robotsUrl,
            status: 'ok',
            httpStatus: response.status,
            content: await response.text(),
        };
    } catch (error) {
        return {
            robotsUrl,
            status: 'error',
            httpStatus: null,
            error: error instanceof Error ? error.message : String(error),
        };
    } finally {
        clearTimeout(timeout);
    }
}

async function checkSite(target) {
    const fetchResult = await fetchRobots(target.baseUrl);

    if (fetchResult.status === 'missing') {
        return {
            site: target.name,
            baseUrl: target.baseUrl,
            robotsUrl: fetchResult.robotsUrl,
            robotsStatus: 'missing',
            httpStatus: fetchResult.httpStatus,
            matchedBy: 'none',
            crawlDelay: null,
            assumption:
                'No robots.txt was found, so there is no published robots restriction for these paths.',
            paths: target.paths.map((path) => ({
                path,
                allowed: true,
                matchType: 'no-robots',
                matchedRule: null,
                reason: 'robots.txt not found.',
            })),
        };
    }

    if (fetchResult.status === 'error') {
        return {
            site: target.name,
            baseUrl: target.baseUrl,
            robotsUrl: fetchResult.robotsUrl,
            robotsStatus: 'error',
            httpStatus: fetchResult.httpStatus,
            matchedBy: 'unknown',
            crawlDelay: null,
            error: fetchResult.error,
            paths: target.paths.map((path) => ({
                path,
                allowed: null,
                matchType: 'error',
                matchedRule: null,
                reason: 'Could not determine robots policy because robots.txt could not be fetched.',
            })),
        };
    }

    const groups = parseRobots(fetchResult.content);
    const applicableGroupInfo = getApplicableGroupInfo(groups, BOT_USER_AGENT);
    const crawlDelay = getCrawlDelay(applicableGroupInfo.directives);

    return {
        site: target.name,
        baseUrl: target.baseUrl,
        robotsUrl: fetchResult.robotsUrl,
        robotsStatus: 'ok',
        httpStatus: fetchResult.httpStatus,
        matchedBy: applicableGroupInfo.matchedBy,
        matchedAgents: applicableGroupInfo.matchedAgents,
        crawlDelay,
        paths: target.paths.map((path) => evaluatePath(path, applicableGroupInfo.directives)),
    };
}

function formatAllowedStatus(allowed) {
    if (allowed === true) return 'ALLOWED';
    if (allowed === false) return 'DISALLOWED';
    return 'UNKNOWN';
}

function printHumanSummary(results) {
    console.log(`Robots.txt check for ${BOT_USER_AGENT}\n`);

    for (const result of results) {
        console.log(`${result.site}`);
        console.log(`  Base URL: ${result.baseUrl}`);
        console.log(`  robots.txt: ${result.robotsUrl}`);
        console.log(`  robots status: ${result.robotsStatus}${result.httpStatus ? ` (${result.httpStatus})` : ''}`);
        console.log(`  matched user-agent: ${result.matchedBy}`);
        console.log(`  crawl-delay: ${result.crawlDelay ?? 'none'}`);

        if (result.assumption) {
            console.log(`  note: ${result.assumption}`);
        }

        if (result.error) {
            console.log(`  error: ${result.error}`);
        }

        for (const pathResult of result.paths) {
            console.log(
                `  - ${pathResult.path}: ${formatAllowedStatus(pathResult.allowed)}${pathResult.matchedRule ? ` (${pathResult.matchType} ${pathResult.matchedRule})` : ''}`
            );
        }

        console.log('');
    }
}

async function main() {
    const results = [];

    for (const target of TARGETS) {
        results.push(await checkSite(target));
    }

    printHumanSummary(results);

    console.log('JSON summary:');
    console.log(JSON.stringify(results, null, 2));
}

if (require.main === module) {
    main().catch((error) => {
        console.error('Failed to check robots.txt files.');
        console.error(error instanceof Error ? error.stack : error);
        process.exitCode = 1;
    });
}

module.exports = {
    TARGETS,
    parseRobots,
    evaluatePath,
    getApplicableGroupInfo,
    checkSite,
};
