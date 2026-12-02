// Shared arXiv cs.AI / cs.LG / cs.CL paper fetcher & parser.
//
// Background: https://export.arxiv.org/api/query returns HTTP 403 Forbidden
// from arXiv's Google/Fastly edge (both directly and via Netlify proxy).
// arXiv's official Atom feed (https://rss.arxiv.org/atom/cs.AI+cs.LG+cs.CL)
// returns HTTP 200 with real category tags, authors, IDs, dates and abstracts.
//
// Two design constraints handled here:
//   1. The combined daily Atom feed is ~2.2 MB (~1,000 entries). We stream-cap
//      reads (default 512 KB ≈ ~240 complete entries) so live fetches stay fast.
//   2. arXiv does not publish announcements on Saturdays/Sundays (<skipDays>),
//      so rss.arxiv.org returns 0 entries on weekends/holidays. When empty or
//      unreachable, we fall back to Hugging Face Daily Papers (real arXiv IDs,
//      authors, titles, abstracts, updated 365 days/year).

import { decodeEntities } from './rss-parse.mjs';

export const ARXIV_ATOM_URL = 'https://rss.arxiv.org/atom/cs.AI+cs.LG+cs.CL';
export const HF_DAILY_PAPERS_URL = 'https://huggingface.co/api/daily_papers?limit=40';

const UA = 'SingularityCity/1.0 (+https://singularitycity.net)';
const TARGET_CATS = ['cs.AI', 'cs.LG', 'cs.CL'];

function plain(raw) {
    if (!raw) return '';
    return decodeEntities(String(raw).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();
}

function innerTag(block, tag) {
    const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}\\s*>`, 'i');
    const m = block.match(re);
    return m ? m[1] : '';
}

function formatAuthors(list) {
    const clean = list
        .map((a) => String(a || '').replace(/\s+/g, ' ').trim())
        .filter(Boolean);
    if (!clean.length) return '';
    if (clean.length <= 5) return clean.join(', ');
    return clean.slice(0, 5).join(', ') + ' et al.';
}

export function inferArxivCategory(title, summary = '') {
    const hay = `${title || ''} ${summary || ''}`.toLowerCase();
    if (
        /\b(language models?|llms?|tokens?|prompts?|prompting|translations?|dialogues?|nlp|speech|chat|rag|instructions?|decoding|summarization|multilingual)\b/.test(
            hay
        )
    ) {
        return 'cs.CL';
    }
    if (
        /\b(gradients?|training|diffusion|reinforcement|optimization|neural|scaling|transformers?|quantization|representations?|loss|generalization|rlhf|pretrain(?:ing)?|fine-tun(?:ing|ed)?|distillation)\b/.test(
            hay
        )
    ) {
        return 'cs.LG';
    }
    return 'cs.AI';
}

function extractArxivId(linkHref, rawId) {
    for (const candidate of [linkHref, rawId]) {
        if (!candidate) continue;
        const s = String(candidate).trim();
        const absMatch = s.match(/arxiv\.org\/abs\/([^\s?#]+)/i);
        if (absMatch) return absMatch[1].replace(/v\d+$/i, '');
        const oaiMatch = s.match(/oai:arXiv\.org:([^\s]+)/i);
        if (oaiMatch) return oaiMatch[1].replace(/v\d+$/i, '');
        if (/^\d{4}\.\d{4,5}(?:v\d+)?$/i.test(s)) return s.replace(/v\d+$/i, '');
    }
    return '';
}

function cleanAbstract(raw) {
    const text = plain(raw);
    return text.replace(/^arXiv:\S+\s+Announce\s+Type:\s+\S+\s+Abstract:\s*/i, '').trim();
}

async function readCappedUtf8(res, maxBytes) {
    if (!res.body || typeof res.body.getReader !== 'function') {
        const txt = await res.text();
        return txt.length > maxBytes ? txt.slice(0, maxBytes) : txt;
    }
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        total += value.length;
        if (total >= maxBytes) {
            reader.cancel().catch(() => {});
            break;
        }
    }
    const capped = Math.min(total, maxBytes);
    const bytes = new Uint8Array(capped);
    let offset = 0;
    for (const chunk of chunks) {
        const n = Math.min(chunk.length, capped - offset);
        bytes.set(chunk.subarray(0, n), offset);
        offset += n;
        if (offset >= capped) break;
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export function parseArxivAtom(xml, { includeSummary = false } = {}) {
    if (!xml || typeof xml !== 'string') return [];
    const entryRe = /<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi;
    const seen = new Set();
    const papers = [];
    let m;

    while ((m = entryRe.exec(xml)) !== null) {
        const block = m[1];
        const title = plain(innerTag(block, 'title'));
        if (!title) continue;

        const linkMatch = block.match(/<link\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/i);
        const linkHref = linkMatch ? decodeEntities(linkMatch[1]) : '';
        const rawId = plain(innerTag(block, 'id'));
        const id = extractArxivId(linkHref, rawId);
        if (!id || seen.has(id)) continue;
        seen.add(id);

        const publishedRaw = plain(innerTag(block, 'published') || innerTag(block, 'updated'));
        const published = publishedRaw ? publishedRaw.slice(0, 10) : '';

        const catMatches = [...block.matchAll(/<category\b[^>]*\bterm\s*=\s*["']([^"']+)["']/gi)].map((cm) =>
            decodeEntities(cm[1]).trim()
        );
        const uniqueCats = [...new Set(catMatches.filter(Boolean))];
        const summary = cleanAbstract(innerTag(block, 'summary'));
        const primaryCat =
            uniqueCats.find((c) => TARGET_CATS.includes(c)) ||
            uniqueCats[0] ||
            inferArxivCategory(title, summary);

        // rss.arxiv.org uses <dc:creator>A, B, C</dc:creator>; classic Atom uses <author><name>.
        let authorList = [];
        const dcCreator = plain(innerTag(block, 'dc:creator'));
        if (dcCreator) {
            authorList = dcCreator.split(/\s*,\s*/);
        } else {
            authorList = [...block.matchAll(/<author\b[^>]*>[\s\S]*?<name[^>]*>([\s\S]*?)<\/name>[\s\S]*?<\/author>/gi)].map(
                (am) => plain(am[1])
            );
        }

        const announceType = plain(innerTag(block, 'arxiv:announce_type')).toLowerCase() || 'new';

        const paper = {
            id,
            title,
            published,
            authors: formatAuthors(authorList),
            category: primaryCat,
            categories: uniqueCats.length ? uniqueCats : [primaryCat],
            url: `https://arxiv.org/abs/${id}`,
            announceType,
        };
        if (publishedRaw) paper.publishedIso = publishedRaw;
        if (includeSummary && summary) paper.summary = summary;
        papers.push(paper);
    }

    return papers;
}

export function selectBalancedPapers(papers, limit = 30) {
    if (!Array.isArray(papers) || !papers.length) return [];
    const cap = Math.max(1, Number(limit) || 30);

    // Prefer fresh announcements ('new') over cross-lists or replacements.
    const ordered = [
        ...papers.filter((p) => p.announceType === 'new'),
        ...papers.filter((p) => p.announceType !== 'new'),
    ];

    const buckets = new Map(TARGET_CATS.map((c) => [c, []]));
    const overflow = [];
    for (const p of ordered) {
        if (buckets.has(p.category)) {
            buckets.get(p.category).push(p);
        } else {
            overflow.push(p);
        }
    }

    const picked = [];
    const used = new Set();
    let progressed = true;
    while (picked.length < cap && progressed) {
        progressed = false;
        for (const cat of TARGET_CATS) {
            const q = buckets.get(cat);
            while (q.length && used.has(q[0].id)) q.shift();
            if (q.length && picked.length < cap) {
                const item = q.shift();
                used.add(item.id);
                picked.push(item);
                progressed = true;
            }
        }
    }

    for (const item of overflow) {
        if (picked.length >= cap) break;
        if (!used.has(item.id)) {
            used.add(item.id);
            picked.push(item);
        }
    }

    return picked;
}

export async function fetchHfDailyPapers({ limit = 30, includeSummary = false } = {}) {
    const cap = Math.min(Math.max(1, Number(limit) || 30), 50);
    const res = await fetch(`https://huggingface.co/api/daily_papers?limit=${Math.max(cap, 30)}`, {
        headers: {
            'user-agent': UA,
            accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error('HF Daily Papers HTTP ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('HF Daily Papers invalid payload');

    const seen = new Set();
    const papers = [];
    for (const item of data) {
        const p = (item && item.paper) || {};
        const id = extractArxivId('', p.id);
        if (!id || seen.has(id)) continue;
        const title = String(item.title || p.title || '')
            .replace(/\s+/g, ' ')
            .trim();
        if (!title) continue;
        seen.add(id);

        const publishedRaw = String(item.publishedAt || p.publishedAt || '').trim();
        const published = publishedRaw ? publishedRaw.slice(0, 10) : '';
        const summary = String(p.summary || item.summary || '')
            .replace(/\s+/g, ' ')
            .trim();
        const keywords = Array.isArray(p.ai_keywords) ? p.ai_keywords.join(' ') : '';
        const category = inferArxivCategory(title, `${summary} ${keywords}`);
        const authorNames = Array.isArray(p.authors)
            ? p.authors.filter((a) => a && !a.hidden && a.name).map((a) => a.name)
            : [];

        const paper = {
            id,
            title,
            published,
            authors: formatAuthors(authorNames),
            category,
            categories: [category],
            url: `https://arxiv.org/abs/${id}`,
        };
        if (publishedRaw) paper.publishedIso = publishedRaw;
        if (includeSummary && summary) paper.summary = summary;
        papers.push(paper);
        if (papers.length >= cap) break;
    }

    return papers;
}

function stripInternalFields(paper, includeSummary) {
    const out = {
        id: paper.id,
        title: paper.title,
        published: paper.published,
        authors: paper.authors || '',
        category: paper.category,
        categories: paper.categories || [paper.category],
        url: paper.url,
    };
    if (includeSummary) {
        if (paper.summary) out.summary = paper.summary;
        if (paper.publishedIso) out.publishedIso = paper.publishedIso;
    }
    return out;
}

export async function fetchArxivPaperList({
    limit = 30,
    maxBytes = 512 * 1024,
    includeSummary = false,
    balance = true,
} = {}) {
    const errors = [];

    // 1. Primary: Official arXiv combined Atom feed (cs.AI + cs.LG + cs.CL).
    try {
        const res = await fetch(ARXIV_ATOM_URL, {
            headers: {
                'user-agent': UA,
                accept: 'application/atom+xml, application/xml;q=0.9, */*;q=0.5',
            },
            signal: AbortSignal.timeout(9000),
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const xml = await readCappedUtf8(res, maxBytes);
        const parsed = parseArxivAtom(xml, { includeSummary });
        if (parsed.length > 0) {
            const chosen = balance ? selectBalancedPapers(parsed, limit) : parsed.slice(0, limit);
            return {
                source: 'arxiv-atom',
                papers: chosen.map((p) => stripInternalFields(p, includeSummary)),
            };
        }
        // Empty feed is normal on Saturdays, Sundays and arXiv holidays (<skipDays>).
        errors.push('arxiv-atom: empty feed (weekend/holiday)');
    } catch (e) {
        errors.push('arxiv-atom: ' + String((e && e.message) || e));
    }

    // 2. Fallback: Hugging Face Daily Papers (real arXiv IDs, active 365 days/year).
    try {
        const hfPapers = await fetchHfDailyPapers({ limit, includeSummary });
        if (hfPapers.length > 0) {
            return {
                source: 'hf-daily-papers',
                papers: hfPapers.map((p) => stripInternalFields(p, includeSummary)),
            };
        }
        errors.push('hf-daily-papers: empty payload');
    } catch (e) {
        errors.push('hf-daily-papers: ' + String((e && e.message) || e));
    }

    throw new Error(errors.join('; '));
}

function xmlEsc(s) {
    return String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

// Compact Atom 1.0 serializer for legacy cached clients still calling /api/arxiv/query.
export function toAtomXml(papers, source = 'arxiv-atom') {
    const updated = new Date().toISOString();
    const entries = (papers || [])
        .map((p) => {
            const pub = p.published ? `${p.published}T00:00:00Z` : updated;
            const authorsXml = p.authors
                ? p.authors
                      .replace(/\s+et al\.$/i, '')
                      .split(/\s*,\s*/)
                      .filter(Boolean)
                      .map((name) => `<author><name>${xmlEsc(name)}</name></author>`)
                      .join('')
                : '';
            const catsXml = (Array.isArray(p.categories) && p.categories.length ? p.categories : [p.category])
                .filter(Boolean)
                .map((c) => `<category term="${xmlEsc(c)}"/>`)
                .join('');
            return (
                `<entry>` +
                `<id>https://arxiv.org/abs/${xmlEsc(p.id)}</id>` +
                `<title>${xmlEsc(p.title)}</title>` +
                `<published>${xmlEsc(pub)}</published>` +
                `<link href="https://arxiv.org/abs/${xmlEsc(p.id)}" rel="alternate" type="text/html"/>` +
                authorsXml +
                catsXml +
                `</entry>`
            );
        })
        .join('\n');

    return (
        `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<feed xmlns="http://www.w3.org/2005/Atom">\n` +
        `<title>Singularity City arXiv cs.AI / cs.LG / cs.CL (${xmlEsc(source)})</title>\n` +
        `<updated>${xmlEsc(updated)}</updated>\n` +
        entries +
        `\n</feed>`
    );
}
