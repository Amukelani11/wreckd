function createEdgeWriter() {
    const functionUrl = process.env.SCRAPER_FUNCTION_URL;
    const sharedSecret = process.env.WRECKD_SCRAPER_SECRET;

    if (!functionUrl || !sharedSecret) {
        return {
            isConfigured: false,
        };
    }

    return {
        isConfigured: true,
        async writeRun({ source, startedAt, finishedAt, result, dedupedLots, ctx }) {
            const response = await fetch(functionUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-wreckd-scraper-secret': sharedSecret,
                },
                body: JSON.stringify({
                    sourceId: source.id,
                    sourceName: source.name,
                    crawlDelayMs: source.crawlDelayMs,
                    startedAt,
                    finishedAt,
                    discoveredCount: result.discoveredCount,
                    errorCount: result.errors.length,
                    errors: result.errors,
                    lots: dedupedLots,
                    metadata: {
                        request_count: ctx.stats.requestCount,
                        browser_request_count: ctx.stats.browserRequestCount,
                    },
                }),
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(payload.error || `Edge writer failed with status ${response.status}`);
            }

            return payload;
        },
    };
}

module.exports = {
    createEdgeWriter,
};
