// Same-origin arXiv cs.AI / cs.LG / cs.CL paper stream (/api/arxiv).
//
// export.arxiv.org/api/query returns HTTP 403 Forbidden from arXiv's edge
// (both directly and through Netlify's proxy redirect). This function reads
// arXiv's official Atom feed (rss.arxiv.org/atom/cs.AI+cs.LG+cs.CL) with a
// Hugging Face Daily Papers fallback for weekends/holidays/outages, caches
// the trimmed list at the edge and in-memory, and returns a compact ~10 KB
// JSON payload (or compact Atom XML when legacy cached clients hit /api/arxiv/query).

import { fetchArxivPaperList, toAtomXml } from './_shared/arxiv-papers.mjs';

const CACHE_TTL = 30 * 60 * 1000; // 30 minutes
const MAX_LIMIT = 50;

let cache = { ts: 0, source: '', papers: [] };
let inflight = null;

const JSON_HEADERS = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'public, max-age=600, s-maxage=1800',
    'netlify-cdn-cache-control': 'public, s-maxage=1800, stale-while-revalidate=7200',
    'netlify-vary': 'query=format|limit',
};

const XML_HEADERS = {
    'content-type': 'application/atom+xml; charset=utf-8',
    'cache-control': 'public, max-age=600, s-maxage=1800',
    'netlify-cdn-cache-control': 'public, s-maxage=1800, stale-while-revalidate=7200',
    'netlify-vary': 'query=format|limit',
};

async function refreshCache() {
    if (!inflight) {
        inflight = fetchArxivPaperList({ limit: MAX_LIMIT, maxBytes: 512 * 1024, balance: true })
            .then(({ source, papers }) => {
                cache = { ts: Date.now(), source, papers };
                return cache;
            })
            .finally(() => {
                inflight = null;
            });
    }
    return inflight;
}

function respond(data, { limit, wantXml, stale = false }) {
    const papers = data.papers.slice(0, limit);
    const extra = stale
        ? { 'cache-control': 'public, max-age=120', 'x-arxiv-stale': '1' }
        : {};
    if (wantXml) {
        return new Response(toAtomXml(papers, data.source), {
            headers: { ...XML_HEADERS, ...extra },
        });
    }
    return new Response(
        JSON.stringify({
            status: 'ok',
            source: data.source,
            cachedAt: data.ts,
            stale,
            count: papers.length,
            papers,
        }),
        { headers: { ...JSON_HEADERS, ...extra } }
    );
}

export default async (req) => {
    const url = new URL(req.url);
    const rawLimit = Number(url.searchParams.get('limit') || url.searchParams.get('max_results') || 30);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.round(rawLimit), 1), MAX_LIMIT) : 30;
    const wantXml =
        url.searchParams.get('format') === 'xml' ||
        url.pathname.endsWith('/query') ||
        url.searchParams.has('search_query');

    const fresh = cache.ts > 0 && Date.now() - cache.ts < CACHE_TTL && cache.papers.length > 0;
    if (fresh) {
        return respond(cache, { limit, wantXml });
    }

    try {
        const updated = await refreshCache();
        return respond(updated, { limit, wantXml });
    } catch (err) {
        if (cache.papers.length > 0) {
            return respond(cache, { limit, wantXml, stale: true });
        }
        const message = String((err && err.message) || err);
        if (wantXml) {
            return new Response(`arXiv feed unavailable: ${message}`, {
                status: 502,
                headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
            });
        }
        return new Response(
            JSON.stringify({ status: 'error', message, papers: [] }),
            {
                status: 502,
                headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
            }
        );
    }
};
