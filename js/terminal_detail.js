/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   THE SINGULARITY DECK — Slide-Over Entity Inspector Drawer
   Exclusive owner: cmd-inspector
   Attaches Terminal.Detail = { init, open, close, isOpen, refresh, getCurrent }
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */

(function () {
    'use strict';

    if (typeof Terminal === 'undefined') return;

    const REGION_NAMES = {
        us: 'United States',
        cn: 'China',
        eu: 'European Union',
        uk: 'United Kingdom',
        in: 'India',
        ae: 'United Arab Emirates',
        jp: 'Japan',
        kr: 'South Korea',
        ca: 'Canada',
        fr: 'France',
        de: 'Germany',
        il: 'Israel',
    };

    const SOURCE_COLORS = {
        power_solar: '#ffd84a',
        power_wind: '#4ff0ff',
        power_nuclear: '#4ade80',
        power_coal: '#ff4a5e',
        power_hydro: '#60a5fa',
        power_smr: '#a78bfa',
        power_fusion: '#ff4fd8',
    };

    const KIND_LABELS = {
        lab: 'AI LAB',
        model: 'MODEL',
        country: 'POLICY DESK',
        source: 'POWER SOURCE',
        dc: 'COMPUTE FACILITY',
        space: 'SPACE ORG',
        company: 'ORGANIZATION',
        case: 'AI COURT DOCKET',
        commodity: 'COMMODITY',
    };

    const CROWN_SVG =
        '<svg class="tm-crown-svg" width="12" height="10" viewBox="0 0 12 10" fill="currentColor" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0"><path d="M1 8h10v1H1V8zm0-1V2l3 3 2-4 2 4 3-3v5H1z"/></svg>';

    function extractTagStr(v) {
        if (v == null) return '';
        if (typeof v === 'string') return v.trim();
        if (typeof v === 'number' || typeof v === 'boolean') return String(v);
        if (Array.isArray(v)) {
            return v
                .map((x) => extractTagStr(x))
                .filter(Boolean)
                .join(' · ');
        }
        if (typeof v === 'object') {
            const pick = v.type || v.label || v.name || v.arch || v.style || v.value || '';
            return typeof pick === 'string' || typeof pick === 'number' ? String(pick).trim() : '';
        }
        return '';
    }

    function esc(s) {
        if (Terminal && typeof Terminal.esc === 'function') return Terminal.esc(s);
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function safeCol(c, fb) {
        if (Terminal && typeof Terminal.safeCol === 'function') return Terminal.safeCol(c, fb);
        return /^#[0-9a-fA-F]{3,8}$/.test(String(c || '')) ? c : fb || '#4ff0ff';
    }

    function safeUrl(u) {
        if (Terminal && typeof Terminal.safeUrl === 'function') return Terminal.safeUrl(u);
        const s = String(u || '').trim();
        return /^https?:\/\//i.test(s) ? s : '';
    }

    function tipAttr(html) {
        return esc(String(html || '').replace(/"/g, '&quot;'));
    }

    function isNum(v) {
        return typeof v === 'number' && isFinite(v);
    }

    function fmtMw(mw) {
        if (!isNum(mw)) return '—';
        if (Terminal.fmt && typeof Terminal.fmt.mw === 'function') return Terminal.fmt.mw(mw);
        return mw >= 1000 ? (mw / 1000).toFixed(2) + ' GW' : Math.round(mw) + ' MW';
    }

    function fmtValuationM(valMillions) {
        if (!isNum(valMillions) || valMillions <= 0) return '—';
        if (valMillions >= 1000000) return '$' + (valMillions / 1000000).toFixed(2).replace(/\.00$/, '') + 'T';
        if (valMillions >= 1000) return '$' + (valMillions / 1000).toFixed(1).replace(/\.0$/, '') + 'B';
        return '$' + Math.round(valMillions) + 'M';
    }

    function fmtCtx(n) {
        if (!isNum(n) || n <= 0) return '—';
        if (Terminal.fmt && typeof Terminal.fmt.ctx === 'function') return Terminal.fmt.ctx(n);
        if (n >= 1000000) return (n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1) + 'M';
        if (n >= 1000) return Math.round(n / 1000) + 'K';
        return String(n);
    }

    function fmtCost(v) {
        if (!isNum(v)) return '—';
        if (v === 0) return '$0';
        if (Terminal.fmt && typeof Terminal.fmt.cost === 'function') return Terminal.fmt.cost(v);
        return '$' + (v < 1 ? v.toFixed(2) : v < 10 ? v.toFixed(2).replace(/0$/, '') : v.toFixed(1).replace(/\.0$/, ''));
    }

    function fmtAge(dateStr) {
        if (!dateStr) return '';
        const t = Date.parse(dateStr);
        if (isNaN(t)) return '';
        const days = Math.max(0, Math.floor((Date.now() - t) / 86400000));
        if (days < 30) return days + 'd ago';
        const mo = Math.round(days / 30.44);
        if (mo < 12) return mo + 'mo ago';
        return (days / 365.25).toFixed(1) + 'y ago';
    }

    function fmtCountdown(netIso) {
        if (!netIso) return 'TBD';
        const diff = Date.parse(netIso) - Date.now();
        if (isNaN(diff)) return 'TBD';
        if (diff <= 0) return 'LAUNCHED';
        if (Terminal.fmt && typeof Terminal.fmt.countdown === 'function') return Terminal.fmt.countdown(diff);
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        const pad = (x) => String(x).padStart(2, '0');
        return d > 0 ? 'T-' + d + 'd ' + pad(h) + ':' + pad(m) + ':' + pad(s) : 'T-' + pad(h) + ':' + pad(m) + ':' + pad(s);
    }

    function ledBar(pct, color, segments) {
        const clamped = Math.max(0, Math.min(100, isNum(pct) ? pct : 0));
        const segs = segments || 12;
        if (Terminal.Charts && typeof Terminal.Charts.ledBar === 'function') {
            return Terminal.Charts.ledBar(clamped, color, segs);
        }
        const col = safeCol(color, '#4ff0ff');
        const lit = Math.round((clamped / 100) * segs);
        let out = '<span class="tm-led-bar" aria-hidden="true">';
        for (let i = 0; i < segs; i++) {
            out +=
                '<span class="tm-led-seg' +
                (i < lit ? ' on' : '') +
                '"' +
                (i < lit ? ' style="--tm-led-col:' + col + ';background:' + col + '"' : '') +
                '></span>';
        }
        return out + '</span>';
    }

    function stamp(label, isLive) {
        if (Terminal.Charts && typeof Terminal.Charts.stamp === 'function') {
            return Terminal.Charts.stamp(label, !!isLive);
        }
        return (
            '<span class="tm-stamp' +
            (isLive ? ' is-live' : '') +
            '">' +
            (isLive ? '<span class="tm-led on"></span>' : '') +
            esc(label) +
            '</span>'
        );
    }

    function radarChart(pillars, opts) {
        if (!Array.isArray(pillars) || pillars.length < 3) return '';
        if (Terminal.Charts && typeof Terminal.Charts.radar === 'function') {
            return Terminal.Charts.radar(pillars, opts || {});
        }
        return '';
    }

    function barsChart(items, opts) {
        if (!Array.isArray(items) || !items.length) return '';
        if (Terminal.Charts && typeof Terminal.Charts.bars === 'function') {
            return Terminal.Charts.bars(items, opts || {});
        }
        return (
            '<div class="tm-hbar-list" style="padding:0">' +
            items
                .map((it) => {
                    const col = safeCol(it.color, '#4ff0ff');
                    return (
                        '<div class="tm-hbar-row"' +
                        (it.tip ? ' data-tip="' + tipAttr(it.tip) + '"' : '') +
                        '>' +
                        '  <div class="tm-hbar-top">' +
                        '    <span class="tm-hbar-lbl">' +
                        esc(it.label) +
                        (it.sub ? '<span class="tm-hbar-sub">' + esc(it.sub) + '</span>' : '') +
                        '</span>' +
                        '    <span class="tm-hbar-val">' +
                        esc(it.valueStr || '') +
                        '</span>' +
                        '  </div>' +
                        '  <div class="tm-hbar-track"><div class="tm-hbar-fill" style="width:' +
                        Math.max(2, Math.min(100, it.pct || 0)) +
                        '%;--bar-col:' +
                        col +
                        ';background:' +
                        col +
                        '"></div></div>' +
                        '</div>'
                    );
                })
                .join('') +
            '</div>'
        );
    }

    function sec(title, inner, rightHtml, accent) {
        const col = accent ? safeCol(accent, '#4ff0ff') : '';
        return (
            '<section class="tm-sec"' +
            (col ? ' style="border-top:2px solid ' + col + '"' : '') +
            '>' +
            '  <div class="tm-sec-head">' +
            '    <span>' +
            esc(title) +
            '</span>' +
            (rightHtml ? '<div style="display:flex;align-items:center;gap:6px">' + rightHtml + '</div>' : '') +
            '  </div>' +
            '  <div class="tm-sec-body">' +
            inner +
            '  </div>' +
            '</section>'
        );
    }

    function callout(kicker, text, color) {
        const col = safeCol(color, '#4ff0ff');
        return (
            '<div style="padding:9px 11px;background:rgba(18,16,34,0.85);border:1px solid var(--tm-bd);border-left:3px solid ' +
            col +
            ';margin-top:8px">' +
            '  <div style="font-size:8.5px;font-weight:700;letter-spacing:0.12em;color:' +
            col +
            ';margin-bottom:4px;text-transform:uppercase">' +
            esc(kicker) +
            '</div>' +
            '  <div style="font-size:11px;line-height:1.5;color:var(--tm-ink-1)">' +
            esc(text) +
            '</div>' +
            '</div>'
        );
    }

    function factsList(facts, color) {
        if (!Array.isArray(facts) || !facts.length) return '';
        const col = safeCol(color, '#4ff0ff');
        return (
            '<ul style="list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:5px">' +
            facts
                .map(
                    (f) =>
                        '<li style="display:flex;gap:8px;font-size:10.5px;line-height:1.45;color:var(--tm-ink-1)">' +
                        '<span style="color:' +
                        col +
                        ';flex-shrink:0">▸</span><span>' +
                        esc(f) +
                        '</span></li>'
                )
                .join('') +
            '</ul>'
        );
    }

    function findWireMentions(terms, limit) {
        const list = (Array.isArray(terms) ? terms : [terms])
            .map((t) => String(t || '').toLowerCase().trim())
            .filter((t) => t.length >= 2);
        if (!list.length) return [];
        const max = limit || 6;
        const out = [];
        const seen = new Set();

        const tryPush = (title, url, source, meta, color) => {
            if (!title) return;
            const low = String(title).toLowerCase();
            if (seen.has(low)) return;
            if (!list.some((t) => low.includes(t))) return;
            seen.add(low);
            out.push({
                title: String(title),
                url: safeUrl(url),
                source: source || 'WIRE',
                meta: meta || '',
                color: color || '#4ff0ff',
            });
        };

        try {
            if (Terminal.Data && typeof Terminal.Data.getSignalWire === 'function') {
                const wire = Terminal.Data.getSignalWire({ filter: 'ALL', limit: 80 });
                if (Array.isArray(wire)) {
                    for (let i = 0; i < wire.length; i++) {
                        const w = wire[i];
                        if (w) tryPush(w.title, w.url, w.source || w.kind, w.meta, w.color);
                    }
                }
            }
        } catch (e) {}

        try {
            if (typeof API !== 'undefined' && Array.isArray(API.liveNews)) {
                for (let i = 0; i < API.liveNews.length; i++) {
                    const n = API.liveNews[i];
                    if (n) tryPush(n.headline || n.title, n.url, n.source || 'NEWS', '', '#4ff0ff');
                }
            }
            if (typeof API !== 'undefined' && Array.isArray(API.regulationNews)) {
                for (let i = 0; i < API.regulationNews.length; i++) {
                    const n = API.regulationNews[i];
                    if (n) tryPush(n.headline || n.title, n.url, 'POLICY', '', '#a78bfa');
                }
            }
            if (typeof HNBlimps !== 'undefined' && Array.isArray(HNBlimps._stories)) {
                for (let i = 0; i < HNBlimps._stories.length; i++) {
                    const s = HNBlimps._stories[i];
                    if (s) tryPush(s.title, s.url, 'HN', s.score ? s.score + ' pts' : '', '#ffd84a');
                }
            }
        } catch (e) {}

        return out.slice(0, max);
    }

    function renderWireBlock(mentions, emptyText) {
        if (!mentions || !mentions.length) {
            return '<div class="tm-empty">' + esc(emptyText || 'No recent wire mentions') + '</div>';
        }
        return (
            '<div class="tm-feed">' +
            mentions
                .map((n) => {
                    const col = safeCol(n.color, '#4ff0ff');
                    const titleHtml = n.url
                        ? '<a class="tm-feed-title" href="' +
                          esc(n.url) +
                          '" target="_blank" rel="noopener noreferrer">' +
                          esc(n.title) +
                          ' ↗</a>'
                        : '<span class="tm-feed-title">' + esc(n.title) + '</span>';
                    return (
                        '<div class="tm-feed-row" style="--rail:' +
                        col +
                        '">' +
                        '  <div class="tm-feed-main">' +
                        '    <div class="tm-feed-top">' +
                        '      <span class="tm-badge" style="border-color:' +
                        col +
                        ';color:' +
                        col +
                        '">' +
                        esc(String(n.source || 'WIRE').toUpperCase().slice(0, 12)) +
                        '</span>' +
                        (n.meta ? '<span class="tm-feed-meta">' + esc(n.meta) + '</span>' : '') +
                        '    </div>' +
                        '    ' +
                        titleHtml +
                        '  </div>' +
                        '</div>'
                    );
                })
                .join('') +
            '</div>'
        );
    }

    function resolveLabIdByName(text) {
        if (!text || typeof LABS === 'undefined' || !LABS) return null;
        const low = String(text).toLowerCase().trim();
        if (LABS[low]) return low;
        const keys = Object.keys(LABS);
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const nm = String((LABS[k] && LABS[k].name) || '').toLowerCase();
            if (nm === low || (nm.length >= 4 && (low.includes(nm) || nm.includes(low)))) return k;
        }
        if (low.includes('openai')) return LABS.openai ? 'openai' : null;
        if (low.includes('anthropic')) return LABS.anthropic ? 'anthropic' : null;
        if (low.includes('deepmind') || low.includes('google')) return LABS.google ? 'google' : null;
        if (low.includes('deepseek')) return LABS.deepseek ? 'deepseek' : null;
        if (low.includes('stability')) return LABS.stability ? 'stability' : null;
        if (low.includes('microsoft')) return LABS.microsoft ? 'microsoft' : null;
        if (low.includes('meta')) return LABS.meta ? 'meta' : null;
        if (low.includes('xai') || low.includes('grok')) return LABS.xai ? 'xai' : null;
        if (low.includes('nvidia')) return LABS.nvidia ? 'nvidia' : null;
        if (low.includes('mistral')) return LABS.mistral ? 'mistral' : null;
        if (low.includes('amazon') || low.includes('aws')) return LABS.amazon ? 'amazon' : null;
        return null;
    }

    function getEntitySafe(kind, id) {
        try {
            if (Terminal.Data && typeof Terminal.Data.getEntity === 'function') {
                const res = Terminal.Data.getEntity(kind, id);
                if (res) return res;
            }
        } catch (e) {}
        return null;
    }

    function hasEmbassy(regionCode) {
        const code = String(regionCode || '').toLowerCase();
        if (!code || typeof EmbassyRow === 'undefined' || !Array.isArray(EmbassyRow.BLDS)) return false;
        return EmbassyRow.BLDS.some((b) => b && String(b.country || '').toLowerCase() === code);
    }

    function getModelScores(modelObj, id, entityScores) {
        if (typeof Bench !== 'undefined' && typeof Bench.scoresFor === 'function') {
            return Bench.scoresFor(modelObj || id);
        }
        if (entityScores && typeof entityScores === 'object') return entityScores;
        return (typeof BM !== 'undefined' && BM && BM[id]) || {};
    }

    function isBenchLive(modelObj, modelId, benchId, entityLiveMap) {
        if (entityLiveMap && typeof entityLiveMap === 'object' && benchId in entityLiveMap) {
            return !!entityLiveMap[benchId];
        }
        if (typeof Bench !== 'undefined' && typeof Bench.isLive === 'function') {
            return Bench.isLive(modelObj || { id: modelId }, benchId);
        }
        return false;
    }

    function getModernHardRadarPillars(scores, modelColor) {
        if (typeof Bench === 'undefined' || !Array.isArray(Bench.CATALOG)) return [];
        // STRICT RULE: NEVER use 2023 archive (MMLU/HumanEval/MATH/ARC/MGSM) for radar
        const hardSpecs = Bench.CATALOG.filter(
            (s) => s.hard && s.scale !== 'elo' && s.group !== 'archive' && isNum(scores[s.id])
        );
        let chosen = hardSpecs;
        if (chosen.length < 3) {
            const modernKnowledge = Bench.CATALOG.filter(
                (s) => s.group === 'knowledge' && s.scale !== 'elo' && isNum(scores[s.id])
            );
            chosen = hardSpecs.concat(modernKnowledge);
        }
        chosen = chosen.slice(0, 6);
        if (chosen.length < 3) return [];
        return chosen.map((s) => ({
            label: s.short || s.id,
            value: Math.round(Math.max(0, Math.min(100, scores[s.id]))),
            color: s.color || modelColor || '#4ff0ff',
            detail: s.label + ': ' + Bench.fmt(s, scores[s.id]),
        }));
    }

    function computeLineage(modelId, labId) {
        const parents = [];
        const children = [];
        const siblings = [];
        try {
            if (typeof FAMILIES === 'undefined' || !FAMILIES) return { parents, children, siblings };
            const edges = FAMILIES[labId] || [];
            if (!Array.isArray(edges)) return { parents, children, siblings };
            for (let i = 0; i < edges.length; i++) {
                const edge = edges[i];
                if (!edge) continue;
                const ch = Array.isArray(edge.children) ? edge.children : Array.isArray(edge.ch) ? edge.ch : [];
                if (edge.id === modelId) {
                    for (let j = 0; j < ch.length; j++) children.push(ch[j]);
                }
                if (ch.indexOf(modelId) >= 0) {
                    parents.push(edge.id);
                    for (let j = 0; j < ch.length; j++) {
                        if (ch[j] !== modelId && siblings.indexOf(ch[j]) < 0) siblings.push(ch[j]);
                    }
                }
            }
        } catch (e) {}
        return { parents, children, siblings };
    }

    function lookupModelName(modelId) {
        if (typeof G !== 'undefined' && Array.isArray(G.models)) {
            const m = G.models.find((x) => x && x.id === modelId);
            if (m) return m.name || m.id;
        }
        return modelId;
    }

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // ENTITY RENDERERS
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    function renderLab(id, entity, state) {
        const rawLab = typeof LABS !== 'undefined' && LABS ? LABS[id] : null;
        if (!entity && !rawLab) return null;

        const name = (entity && (entity.name || entity.title)) || (rawLab && rawLab.name) || id;
        const color = safeCol((entity && entity.color) || (rawLab && rawLab.color), '#4ff0ff');
        const region = String((entity && entity.region) || (rawLab && rawLab.region) || '').toLowerCase();
        const regionUpper = region ? region.toUpperCase() : '—';
        const regionFull = REGION_NAMES[region] || regionUpper;
        const ticker = (entity && entity.ticker) || (rawLab && rawLab.ticker) || '';
        const desc = (entity && entity.desc) || (rawLab && rawLab.desc) || '';

        const hq = typeof G !== 'undefined' && G.bldById ? G.bldById['bld_' + id] : null;
        const isApex = entity && typeof entity.isApex === 'boolean' ? entity.isApex : !!(hq && hq.isTopLab);

        // Live stock quote
        let stock = entity && entity.stock ? entity.stock : null;
        if (!stock && ticker && typeof API !== 'undefined' && API.stockPrices && API.stockPrices[ticker]) {
            const sq = API.stockPrices[ticker];
            stock = {
                price: sq.c != null ? sq.c : sq.price,
                pct: sq.dp != null ? sq.dp : sq.pct,
            };
        }

        // Valuation / funding (VCRow.FUNDING values are in $M)
        const rawFund = typeof VCRow !== 'undefined' && VCRow.FUNDING ? VCRow.FUNDING[id] : null;
        const valuationStr =
            (entity && entity.valuationStr) ||
            (entity && isNum(entity.valuation) ? fmtValuationM(entity.valuation) : null) ||
            (rawFund && isNum(rawFund.valuation) ? fmtValuationM(rawFund.valuation) : '—');
        const totalRaisedStr =
            (entity && entity.totalRaisedStr) ||
            (rawFund && isNum(rawFund.total) ? fmtValuationM(rawFund.total) : '');
        const fundingRounds = (entity && entity.rounds) || (rawFund && rawFund.rounds) || '';

        // Model roster
        let models = [];
        if (entity && Array.isArray(entity.models) && entity.models.length) {
            models = entity.models.map((m) => ({
                id: m.id,
                name: m.name || m.id,
                phase: m.phase || '—',
                rel: m.rel || m.released || '',
                os: !!m.os,
                cityScore: isNum(m.cityScore) ? m.cityScore : isNum(m.frontierScore) ? m.frontierScore : null,
                elo: isNum(m.elo) ? m.elo : null,
                costIn: isNum(m.costIn) ? m.costIn : null,
                costOut: isNum(m.costOut) ? m.costOut : null,
                ctx: isNum(m.ctx) ? m.ctx : null,
            }));
        } else if (typeof G !== 'undefined' && Array.isArray(G.models)) {
            models = G.models
                .filter((m) => m && m.lab === id)
                .map((m) => {
                    const scores = getModelScores(m, m.id);
                    const cs = typeof Bench !== 'undefined' && Bench.cityScore ? Bench.cityScore(m) : null;
                    const cost = typeof COSTS !== 'undefined' && COSTS ? COSTS[m.id] : null;
                    const ctxVal = typeof CTX !== 'undefined' && CTX ? CTX[m.id] : m.ctx;
                    return {
                        id: m.id,
                        name: m.name || m.id,
                        phase: m.phase || '—',
                        rel: m.rel || m.released || '',
                        os: !!m.os,
                        cityScore: isNum(cs) && cs > 0 ? Math.round(cs * 10) / 10 : null,
                        elo: isNum(scores.ELO) ? Math.round(scores.ELO) : null,
                        costIn: cost && isNum(cost.input) ? cost.input : null,
                        costOut: cost && isNum(cost.output) ? cost.output : null,
                        ctx: isNum(ctxVal) ? ctxVal : null,
                    };
                });
        }

        // Synced flagship: prefer entity.flagship, else best by cityScore then live/stored ELO
        const sortedForFlag = models
            .slice()
            .sort((a, b) => (b.cityScore || -1) - (a.cityScore || -1) || (b.elo || -1) - (a.elo || -1));
        const flagship = (entity && entity.flagship) || (sortedForFlag.length ? sortedForFlag[0] : null);

        let topElo = entity && isNum(entity.topElo) ? entity.topElo : null;
        if (topElo == null) {
            for (let i = 0; i < models.length; i++) {
                if (isNum(models[i].elo) && (topElo == null || models[i].elo > topElo)) topElo = models[i].elo;
            }
        }
        let avgFrontier = entity && isNum(entity.avgScore) ? entity.avgScore : null;
        if (avgFrontier == null) {
            const scored = models.filter((m) => isNum(m.cityScore) && m.cityScore > 0);
            if (scored.length) {
                avgFrontier = Math.round((scored.reduce((s, m) => s + m.cityScore, 0) / scored.length) * 10) / 10;
            }
        }

        // Datacenter fleet
        let dcs = (entity && (entity.datacenters || entity.dcs || entity.facilities)) || [];
        if ((!Array.isArray(dcs) || !dcs.length) && typeof DC_FACILITIES !== 'undefined' && Array.isArray(DC_FACILITIES)) {
            dcs = DC_FACILITIES.filter((d) => d && String(d.operator || '').toLowerCase() === id);
        }
        let totalMw = entity && isNum(entity.mw) ? entity.mw : entity && isNum(entity.totalMw) ? entity.totalMw : 0;
        if (!totalMw && dcs.length) {
            totalMw = dcs.reduce(
                (sum, d) => sum + (isNum(d.powerMw) ? d.powerMw : isNum(d.power_mw) ? d.power_mw : isNum(d.mw) ? d.mw : 0),
                0
            );
        }

        // Modern hard-bench profile for synced flagship (prefer entity.radarPillars/benchProfile from Data)
        const flagId = flagship && flagship.id;
        const flagScores = flagId ? getModelScores(null, flagId) : {};
        const radarPillars =
            entity && Array.isArray(entity.radarPillars) && entity.radarPillars.length >= 3
                ? entity.radarPillars
                : flagId
                  ? getModernHardRadarPillars(flagScores, color)
                  : [];
        const hardBars = [];
        if (entity && Array.isArray(entity.benchProfile) && entity.benchProfile.length) {
            entity.benchProfile.forEach((b) => {
                if (!b || !isNum(b.value)) return;
                hardBars.push({
                    label: b.label || b.key,
                    sub: b.modelName || b.fullLabel || '',
                    valueStr: b.value + '%',
                    pct: b.value,
                    color: b.color || color,
                    tip: (b.fullLabel || b.label) + ': ' + b.value + '%' + (b.modelName ? ' (' + b.modelName + ')' : ''),
                });
            });
        } else if (typeof Bench !== 'undefined' && Array.isArray(Bench.CATALOG)) {
            Bench.CATALOG.forEach((s) => {
                if (s.hard && s.scale !== 'elo' && isNum(flagScores[s.id])) {
                    hardBars.push({
                        label: s.short || s.id,
                        sub: s.label,
                        valueStr: Bench.fmt(s, flagScores[s.id]),
                        pct: flagScores[s.id],
                        color: s.color || color,
                        tip: s.label + ': ' + Bench.fmt(s, flagScores[s.id]) + ' — ' + (s.desc || ''),
                    });
                }
            });
        }

        // Sort & filter model roster
        const sortBy = state.labSortBy || 'frontier';
        const sortDir = state.labSortDir || 'desc';
        const filterText = (state.labFilter || '').toLowerCase().trim();
        const filteredModels = filterText
            ? models.filter(
                  (m) =>
                      m.name.toLowerCase().includes(filterText) ||
                      m.id.toLowerCase().includes(filterText) ||
                      m.phase.toLowerCase().includes(filterText)
              )
            : models;

        const dirMul = sortDir === 'asc' ? 1 : -1;
        const sortedRoster = filteredModels.slice().sort((a, b) => {
            if (sortBy === 'name') return a.name.localeCompare(b.name) * dirMul;
            if (sortBy === 'phase') return a.phase.localeCompare(b.phase) * dirMul;
            if (sortBy === 'elo') return ((a.elo || -1) - (b.elo || -1)) * dirMul;
            if (sortBy === 'cost') {
                const ca = isNum(a.costIn) ? a.costIn : sortDir === 'asc' ? 1e9 : -1;
                const cb = isNum(b.costIn) ? b.costIn : sortDir === 'asc' ? 1e9 : -1;
                return (ca - cb) * dirMul;
            }
            return ((a.cityScore || -1) - (b.cityScore || -1)) * dirMul || ((a.elo || -1) - (b.elo || -1)) * dirMul;
        });

        const sortArrow = (col) => (sortBy === col ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '');

        // Subtitle badges + overview
        const stockHtml = ticker
            ? '<span class="tm-ticker-tag">' +
              esc(ticker) +
              (stock && isNum(stock.price)
                  ? ' $' +
                    stock.price.toFixed(2) +
                    (isNum(stock.pct)
                        ? ' <span class="' +
                          (stock.pct >= 0 ? 'tm-up' : 'tm-down') +
                          '">' +
                          (stock.pct >= 0 ? '+' : '') +
                          stock.pct.toFixed(2) +
                          '%</span>'
                        : '')
                  : '') +
              '</span>'
            : '';

        const regionPillHtml = hasEmbassy(region)
            ? '<span class="tm-region-pill tm-clickable" data-entity-kind="country" data-entity-id="' +
              esc(region) +
              '" data-tip="' +
              tipAttr('Open ' + regionFull + ' Policy Desk →') +
              '">' +
              esc(regionUpper) +
              '</span>'
            : '<span class="tm-region-pill">' + esc(regionUpper) + '</span>';

        const metaRow =
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
            regionPillHtml +
            (isApex ? '<span class="tm-badge tm-badge-gold">' + CROWN_SVG + ' APEX LAB</span>' : '') +
            stockHtml +
            '</div>' +
            (desc ? '<p style="margin:0 0 10px;font-size:11px;line-height:1.5;color:var(--tm-ink-2)">' + esc(desc) + '</p>' : '') +
            '<div class="tm-kv-grid">' +
            '  <div class="tm-kv"><span>VALUATION</span><b style="color:var(--tm-gold)">' +
            esc(valuationStr) +
            '</b></div>' +
            '  <div class="tm-kv"><span>TOP ELO</span><b style="color:var(--tm-cyan)">' +
            (topElo != null ? Math.round(topElo) : '—') +
            '</b></div>' +
            '  <div class="tm-kv"><span>AVG FRONTIER</span><b>' +
            (avgFrontier != null ? avgFrontier.toFixed(1) : '—') +
            '</b></div>' +
            '  <div class="tm-kv"><span>COMPUTE</span><b>' +
            (totalMw > 0 ? esc(fmtMw(totalMw)) : '—') +
            '</b></div>' +
            '  <div class="tm-kv"><span>MODELS</span><b>' +
            models.length +
            '</b></div>' +
            (totalRaisedStr ? '<div class="tm-kv"><span>TOTAL RAISED</span><b>' + esc(totalRaisedStr) + '</b></div>' : '') +
            '</div>' +
            (fundingRounds ? callout('CAPITAL & FUNDING HISTORY', fundingRounds, '#ffd84a') : '');

        const flagshipHtml = flagship
            ? '<div class="tm-card tm-clickable" data-entity-kind="model" data-entity-id="' +
              esc(flagship.id) +
              '" data-entity-label="' +
              esc(flagship.name || flagship.id) +
              '" style="--card-accent:' +
              color +
              '">' +
              '  <div class="tm-card-head">' +
              '    <div>' +
              '      <div style="font-size:8.5px;color:var(--tm-ink-3);letter-spacing:0.12em">CLICK TO INSPECT MODEL</div>' +
              '      <div class="tm-card-title" style="font-size:13px;color:' +
              color +
              '">' +
              esc(flagship.name || flagship.id) +
              ' &rsaquo;</div>' +
              '    </div>' +
              '    <div style="display:flex;gap:14px;align-items:baseline">' +
              '      <div style="text-align:right"><div style="font-size:8px;color:var(--tm-ink-3)">FRONTIER</div><b class="tm-num" style="color:var(--tm-magenta);font-size:13px">' +
              (isNum(flagship.cityScore) && flagship.cityScore > 0 ? flagship.cityScore.toFixed(1) : '—') +
              '</b></div>' +
              '      <div style="text-align:right"><div style="font-size:8px;color:var(--tm-ink-3)">ARENA ELO</div><b class="tm-num" style="color:var(--tm-cyan);font-size:13px">' +
              (isNum(flagship.elo) ? Math.round(flagship.elo) : '—') +
              '</b></div>' +
              '    </div>' +
              '  </div>' +
              '</div>'
            : '<div class="tm-empty">No scored flagship model tracked yet</div>';

        const benchProfileInner =
            radarPillars.length >= 3 || hardBars.length
                ? '<div style="display:grid;grid-template-columns:' +
                  (radarPillars.length >= 3 ? 'minmax(180px,220px) minmax(0,1fr)' : '1fr') +
                  ';gap:12px;align-items:center">' +
                  (radarPillars.length >= 3
                      ? '<div class="tm-radar-wrap">' + radarChart(radarPillars, { size: 210, color: color }) + '</div>'
                      : '') +
                  '<div>' +
                  (hardBars.length
                      ? barsChart(hardBars.slice(0, 8))
                      : '<div class="tm-empty">No modern hard-bench scores published yet</div>') +
                  '</div>' +
                  '</div>'
                : '<div class="tm-empty">No modern hard-bench profile published for this flagship yet</div>';

        const dcHtml = dcs.length
            ? '<div class="tm-card-list tm-card-stack" style="padding:0">' +
              dcs
                  .map((d) => {
                      const mw = isNum(d.powerMw) ? d.powerMw : isNum(d.power_mw) ? d.power_mw : isNum(d.mw) ? d.mw : 0;
                      const st = String(d.status || 'operational').toUpperCase();
                      const stCol = st === 'OPERATIONAL' ? '#4ade80' : '#ffd84a';
                      return (
                          '<div class="tm-card tm-clickable" data-entity-kind="dc" data-entity-id="' +
                          esc(d.id) +
                          '" data-entity-label="' +
                          esc(d.name || d.id) +
                          '" style="--card-accent:' +
                          color +
                          '">' +
                          '  <div class="tm-card-head">' +
                          '    <span class="tm-card-title">' +
                          esc(d.name || d.id) +
                          '</span>' +
                          '    <div style="display:flex;align-items:center;gap:6px">' +
                          '      <span class="tm-num" style="color:var(--tm-cyan);font-weight:700">' +
                          esc(fmtMw(mw)) +
                          '</span>' +
                          '      <span class="tm-badge" style="border-color:' +
                          stCol +
                          ';color:' +
                          stCol +
                          '">' +
                          esc(st) +
                          '</span>' +
                          '    </div>' +
                          '  </div>' +
                          '  <div class="tm-card-sub">' +
                          esc([d.location, d.gpus].filter(Boolean).join(' · ')) +
                          '</div>' +
                          '</div>'
                      );
                  })
                  .join('') +
              '</div>'
            : '<div class="tm-empty">No dedicated datacenter facilities tracked</div>';

        const filterInputHtml =
            models.length > 6
                ? '<input type="text" class="tm-input" style="max-width:170px;padding:3px 7px;font-size:10px" data-detail-lab-filter value="' +
                  esc(state.labFilter || '') +
                  '" placeholder="Filter ' +
                  models.length +
                  ' models..." />'
                : '';

        const rosterRows = sortedRoster.length
            ? sortedRoster
                  .map((m, i) => {
                      const pct = isNum(m.cityScore) ? Math.max(0, Math.min(100, m.cityScore)) : 0;
                      return (
                          '<tr class="tm-clickable" data-entity-kind="model" data-entity-id="' +
                          esc(m.id) +
                          '" data-entity-label="' +
                          esc(m.name) +
                          '">' +
                          '  <td class="tm-num">' +
                          (i + 1) +
                          '</td>' +
                          '  <td><b>' +
                          esc(m.name) +
                          '</b>' +
                          (m.os ? ' <span class="tm-badge tm-badge-emerald">OS</span>' : '') +
                          '</td>' +
                          '  <td><span style="color:var(--tm-ink-2)">' +
                          esc(m.phase) +
                          '</span></td>' +
                          '  <td class="tm-num">' +
                          (isNum(m.cityScore) ? m.cityScore.toFixed(1) : '—') +
                          '</td>' +
                          '  <td style="width:74px">' +
                          (pct > 0 ? ledBar(pct, color, 8) : '<span style="color:var(--tm-ink-3)">—</span>') +
                          '</td>' +
                          '  <td class="tm-num" style="color:var(--tm-cyan)">' +
                          (isNum(m.elo) ? Math.round(m.elo) : '—') +
                          '</td>' +
                          '  <td class="tm-num">' +
                          (isNum(m.costIn) ? esc(fmtCost(m.costIn)) : '—') +
                          '</td>' +
                          '</tr>'
                      );
                  })
                  .join('')
            : '<tr><td colspan="7"><div class="tm-empty">No matching models</div></td></tr>';

        const rosterTableHtml =
            '<div style="max-height:360px;overflow-y:auto">' +
            '<table class="tm-table"><thead><tr>' +
            '  <th class="tm-num">#</th>' +
            '  <th class="tm-clickable" data-lab-sort="name">MODEL' +
            sortArrow('name') +
            '</th>' +
            '  <th class="tm-clickable" data-lab-sort="phase">PHASE' +
            sortArrow('phase') +
            '</th>' +
            '  <th class="tm-num tm-clickable" data-lab-sort="frontier">IDX' +
            sortArrow('frontier') +
            '</th>' +
            '  <th>SIGNAL</th>' +
            '  <th class="tm-num tm-clickable" data-lab-sort="elo">ELO' +
            sortArrow('elo') +
            '</th>' +
            '  <th class="tm-num tm-clickable" data-lab-sort="cost">IN $/1M' +
            sortArrow('cost') +
            '</th>' +
            '</tr></thead><tbody>' +
            rosterRows +
            '</tbody></table></div>';

        const wireHtml = renderWireBlock(findWireMentions([name, id], 5), 'No recent headlines for ' + name);

        const bodyHtml =
            metaRow +
            sec('SYNCED FLAGSHIP MODEL', flagshipHtml, '', color) +
            sec(
                'MODERN HARD-BENCH PROFILE',
                benchProfileInner,
                flagship ? stamp('HARD BENCHES · ' + (flagship.name || flagship.id), false) : '',
                color
            ) +
            sec(
                'COMPUTE & DATACENTER FLEET',
                dcHtml,
                totalMw > 0 ? '<span class="tm-badge tm-badge-cyan">' + esc(fmtMw(totalMw)) + '</span>' : '',
                '#4ff0ff'
            ) +
            sec('MODEL ROSTER (' + sortedRoster.length + '/' + models.length + ')', rosterTableHtml, filterInputHtml, color) +
            sec('SIGNAL WIRE MENTIONS', wireHtml, '', '#ffd84a');

        return {
            label: name,
            color: color,
            crown: isApex,
            sig: [
                'lab',
                id,
                models.length,
                topElo,
                stock && stock.price,
                state.labSortBy,
                state.labSortDir,
                state.labFilter,
            ].join('|'),
            html: bodyHtml,
        };
    }

    function renderModel(id, entity, state) {
        const rawM =
            typeof G !== 'undefined' && Array.isArray(G.models) ? G.models.find((x) => x && x.id === id) : null;
        if (!entity && !rawM) return null;

        const name = (entity && (entity.name || entity.title)) || (rawM && rawM.name) || id;
        const labId = (entity && (entity.labId || entity.lab)) || (rawM && rawM.lab) || '';
        const labObj = typeof LABS !== 'undefined' && LABS && labId ? LABS[labId] : null;
        const labName = (entity && entity.labName) || (labObj && labObj.name) || labId || 'Independent';
        const color = safeCol((entity && (entity.labColor || entity.color)) || (labObj && labObj.color), '#4ff0ff');

        const phase = (entity && entity.phase) || (rawM && rawM.phase) || '—';
        const rel = (entity && (entity.rel || entity.released)) || (rawM && (rawM.rel || rawM.released)) || '';
        const age = fmtAge(rel);
        const isOpen = entity && typeof entity.os === 'boolean' ? entity.os : !!(rawM && rawM.os);
        const desc = (entity && entity.desc) || (rawM && rawM.desc) || '';
        const arch = extractTagStr(entity && entity.arch) || extractTagStr(rawM && rawM.arch);
        const per = extractTagStr(entity && entity.per) || extractTagStr(rawM && rawM.per);
        const tal = extractTagStr(entity && entity.tal) || extractTagStr(rawM && rawM.tal);
        const params = extractTagStr(entity && entity.params) || extractTagStr(rawM && rawM.params);

        const scores = getModelScores(rawM, id, entity && entity.scores);
        let liveMap = (entity && (entity.liveMap || entity.liveKeys)) || null;
        if (!liveMap && entity && Array.isArray(entity.groups)) {
            liveMap = {};
            for (let g = 0; g < entity.groups.length; g++) {
                const grp = entity.groups[g];
                if (!grp || !Array.isArray(grp.items)) continue;
                for (let j = 0; j < grp.items.length; j++) {
                    const it = grp.items[j];
                    if (it && it.key) liveMap[it.key] = !!it.isLive;
                }
            }
        }
        const elo = isNum(entity && entity.elo) ? entity.elo : isNum(scores.ELO) ? scores.ELO : null;
        const eloCode = isNum(entity && entity.eloCode) ? entity.eloCode : isNum(scores.ELO_CODE) ? scores.ELO_CODE : null;
        const eloLive =
            entity && typeof entity.eloLive === 'boolean' ? entity.eloLive : isBenchLive(rawM, id, 'ELO', liveMap);
        const eloCodeLive =
            entity && typeof entity.eloCodeLive === 'boolean'
                ? entity.eloCodeLive
                : isBenchLive(rawM, id, 'ELO_CODE', liveMap);
        const cityScore =
            isNum(entity && entity.cityScore) && entity.cityScore > 0
                ? entity.cityScore
                : typeof Bench !== 'undefined' && Bench.cityScore
                  ? Bench.cityScore(rawM || id)
                  : null;

        // Pricing (COSTS[id]) & Context (CTX[id])
        const rawCost = typeof COSTS !== 'undefined' && COSTS ? COSTS[id] : null;
        const costIn =
            isNum(entity && entity.costIn)
                ? entity.costIn
                : entity && entity.costs && isNum(entity.costs.input)
                  ? entity.costs.input
                  : rawCost && isNum(rawCost.input)
                    ? rawCost.input
                    : rawM && isNum(rawM.cost_input)
                      ? rawM.cost_input
                      : null;
        const costOut =
            isNum(entity && entity.costOut)
                ? entity.costOut
                : entity && entity.costs && isNum(entity.costs.output)
                  ? entity.costs.output
                  : rawCost && isNum(rawCost.output)
                    ? rawCost.output
                    : rawM && isNum(rawM.cost_out)
                      ? rawM.cost_out
                      : null;
        const ctxVal =
            isNum(entity && entity.ctx)
                ? entity.ctx
                : typeof CTX !== 'undefined' && CTX && isNum(CTX[id])
                  ? CTX[id]
                  : rawM && isNum(rawM.ctx)
                    ? rawM.ctx
                    : null;

        // Legal / Detention / Court / Underground / COTD badges
        const warnings = [];
        const flags = (entity && entity.flags) || {};
        try {
            if (flags.isCotd) {
                warnings.push({
                    tone: '#ffd84a',
                    badge: '★ CITIZEN OF THE DAY',
                    text: 'Featured frontier spotlight across Singularity City today',
                });
            }
            const detained =
                !!flags.isJailed ||
                (entity && entity.detained) ||
                (rawM && rawM._jailed) ||
                (typeof JailData !== 'undefined' && Array.isArray(JailData._jailedIds) && JailData._jailedIds.indexOf(id) >= 0);
            if (detained) {
                const jRule =
                    (entity && entity.jailRule) ||
                    (rawM && rawM._jailRule) ||
                    (typeof JailData !== 'undefined' && typeof JailData._allRules === 'function'
                        ? JailData._allRules().find((r) => {
                              try {
                                  return r && typeof r.test === 'function' && rawM && r.test(rawM);
                              } catch (e) {
                                  return false;
                              }
                          })
                        : null);
                const jLabel = flags.jailLabel || (jRule && jRule.label) || 'Restricted';
                const jAuth = flags.jailAuthority || (jRule && jRule.authority) || '';
                const jReason = flags.jailReason || (jRule && jRule.reason) || '';
                warnings.push({
                    tone: '#ff4a5e',
                    badge: 'DETAINED',
                    text:
                        jLabel +
                        (jAuth ? ' · ' + jAuth : '') +
                        (jRule && jRule.until ? ' (until ' + jRule.until + ')' : '') +
                        (jReason ? ' — ' + jReason : ''),
                });
            }
            const summoned =
                !!flags.isSummoned ||
                (entity && entity.summoned) ||
                (typeof CourtData !== 'undefined' &&
                    Array.isArray(CourtData._summonedModels) &&
                    CourtData._summonedModels.indexOf(id) >= 0);
            if (summoned) {
                const theme =
                    flags.hearingTheme ||
                    (typeof CourtData !== 'undefined' && CourtData._hearingTheme) ||
                    '';
                warnings.push({
                    tone: '#ffd84a',
                    badge: 'COURT SUMMONS',
                    text: 'Summoned before AI Senate Hearing' + (theme ? ' — ' + theme : ''),
                });
            }
            if (typeof CourtData !== 'undefined' && Array.isArray(CourtData.DOCKET)) {
                const labLow = labName.toLowerCase();
                const nameLow = name.toLowerCase();
                for (let i = 0; i < CourtData.DOCKET.length; i++) {
                    const dk = CourtData.DOCKET[i];
                    if (!dk || !dk.case) continue;
                    const cl = (dk.case + ' ' + (dk.note || '')).toLowerCase();
                    if (
                        (nameLow.length >= 4 && cl.includes(nameLow)) ||
                        (labId && labId.length >= 3 && cl.includes(labId.toLowerCase())) ||
                        (labLow.length >= 4 && cl.includes(labLow))
                    ) {
                        warnings.push({
                            tone: safeCol(dk.color, '#ffd84a'),
                            badge: 'DOCKET',
                            text: dk.case + ' (' + (dk.status || 'active') + ')',
                            entity: { kind: 'case', id: 'case_' + i },
                        });
                        break;
                    }
                }
            }
            const underground =
                !!flags.isUnderground ||
                (entity && entity.underground) ||
                (typeof BlackMarket !== 'undefined' &&
                    Array.isArray(BlackMarket._underground) &&
                    BlackMarket._underground.some((u) => (typeof u === 'string' ? u === id : u && u.id === id)));
            if (underground) {
                warnings.push({
                    tone: '#ff4fd8',
                    badge: 'UNDERGROUND',
                    text: 'Tracked in Black Market Underground — uncensored / abliterated / derivative weights',
                });
            }
        } catch (e) {}

        const warningsHtml = warnings.length
            ? '<div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px">' +
              warnings
                  .map((w) => {
                      const col = safeCol(w.tone, '#ff4a5e');
                      return (
                          '<div class="' +
                          (w.entity ? 'tm-clickable' : '') +
                          '"' +
                          (w.entity
                              ? ' data-entity-kind="' + esc(w.entity.kind) + '" data-entity-id="' + esc(w.entity.id) + '"'
                              : '') +
                          ' style="display:flex;align-items:center;gap:8px;padding:7px 10px;background:rgba(255,74,94,0.08);border:1px solid ' +
                          col +
                          ';border-left:3px solid ' +
                          col +
                          ';font-size:10.5px;color:var(--tm-ink-0)">' +
                          '  <span class="tm-badge" style="border-color:' +
                          col +
                          ';color:' +
                          col +
                          '">' +
                          esc(w.badge) +
                          '</span>' +
                          '  <span>' +
                          esc(w.text) +
                          (w.entity ? ' &rsaquo;' : '') +
                          '</span>' +
                          '</div>'
                      );
                  })
                  .join('') +
              '</div>'
            : '';

        // Top tags + Lab jump button
        const tags = [
            { text: isOpen ? 'OPEN WEIGHTS' : 'CLOSED WEIGHTS', color: isOpen ? '#4ade80' : '#9b92bd' },
        ];
        if (phase && phase !== '—') tags.push({ text: String(phase).toUpperCase(), color: '#4ff0ff' });
        if (rel) tags.push({ text: rel + (age ? ' · ' + age : ''), color: '#cfc8e8' });
        if (params) tags.push({ text: String(params), color: '#ffd84a' });
        if (arch) tags.push({ text: String(arch), color: '#a78bfa' });
        if (per) tags.push({ text: String(per), color: '#ff4fd8' });
        if (tal) tags.push({ text: String(tal), color: '#4ade80' });

        const metaRow =
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
            (labId
                ? '<button type="button" class="tm-btn tm-btn-sm tm-clickable" data-entity-kind="lab" data-entity-id="' +
                  esc(labId) +
                  '" data-entity-label="' +
                  esc(labName) +
                  '" style="border-color:' +
                  color +
                  ';color:' +
                  color +
                  '">' +
                  esc(labName) +
                  ' &rsaquo;</button>'
                : '') +
            tags
                .map(
                    (t) =>
                        '<span class="tm-badge" style="border-color:' +
                        safeCol(t.color, '#4ff0ff') +
                        ';color:' +
                        safeCol(t.color, '#4ff0ff') +
                        '">' +
                        esc(t.text) +
                        '</span>'
                )
                .join('') +
            '</div>' +
            (desc ? '<p style="margin:0 0 10px;font-size:11px;line-height:1.5;color:var(--tm-ink-2)">' + esc(desc) + '</p>' : '') +
            warningsHtml +
            '<div class="tm-kv-grid">' +
            '  <div class="tm-kv"><span>FRONTIER IDX</span><b style="color:var(--tm-magenta)">' +
            (isNum(cityScore) && cityScore > 0 ? cityScore.toFixed(1) : '—') +
            '</b></div>' +
            '  <div class="tm-kv"><span>ARENA TEXT</span><b style="color:var(--tm-cyan);display:flex;align-items:center;gap:5px;flex-wrap:wrap">' +
            (elo != null ? Math.round(elo) : '—') +
            (elo != null ? stamp(eloLive ? 'LIVE' : 'STORED', eloLive) : '') +
            '</b></div>' +
            '  <div class="tm-kv"><span>ARENA CODE</span><b style="color:var(--tm-gold);display:flex;align-items:center;gap:5px;flex-wrap:wrap">' +
            (eloCode != null ? Math.round(eloCode) : '—') +
            (eloCode != null ? stamp(eloCodeLive ? 'LIVE' : 'STORED', eloCodeLive) : '') +
            '</b></div>' +
            '  <div class="tm-kv"><span>PRICE IN / OUT</span><b>' +
            esc(fmtCost(costIn)) +
            ' / ' +
            esc(fmtCost(costOut)) +
            ' <span style="font-size:9px;color:var(--tm-ink-3)">/1M</span></b></div>' +
            '  <div class="tm-kv"><span>CONTEXT</span><b>' +
            esc(fmtCtx(ctxVal)) +
            (isNum(ctxVal) && ctxVal > 0 ? ' tok' : '') +
            '</b></div>' +
            '</div>';

        // Modern hard-bench polar radar (NEVER 2023 MMLU archive!)
        const radarPillars =
            entity && Array.isArray(entity.radarPillars) && entity.radarPillars.length >= 3
                ? entity.radarPillars
                : getModernHardRadarPillars(scores, color);
        const radarInner =
            radarPillars.length >= 3
                ? '<div class="tm-radar-wrap">' + radarChart(radarPillars, { size: 240, color: color }) + '</div>'
                : '<div class="tm-empty">Modern hard-bench radar requires ≥3 published non-archive scores (2023 MMLU archive excluded).</div>';

        // Full 28-exam breakdown grouped by board
        const catalog = typeof Bench !== 'undefined' && Array.isArray(Bench.CATALOG) ? Bench.CATALOG : [];
        const totalExams = catalog.length || 28;
        const scoredCount = catalog.filter((s) => isNum(scores[s.id])).length;
        const activeBoard = state.benchGroup || 'ALL';
        const showUnscored = !!state.showUnscored;

        const boardTabs = [
            { id: 'ALL', label: 'ALL' },
            { id: 'LIVE', label: 'LIVE' },
            { id: 'agents', label: 'AGENTS' },
            { id: 'reasoning', label: 'REASONING' },
            { id: 'arena', label: 'ARENA' },
            { id: 'knowledge', label: 'KNOWLEDGE' },
            { id: 'archive', label: 'ARCHIVE' },
        ];

        const groupOrder = ['agents', 'reasoning', 'arena', 'knowledge', 'archive'];
        const groupTitles = {
            agents: 'AGENTS & CODING',
            reasoning: 'REASONING',
            arena: 'ARENA BLIND VOTES',
            knowledge: 'KNOWLEDGE & MULTIMODAL',
            archive: 'ARCHIVE (2023–24 SATURATED)',
        };

        const renderExamRow = (spec) => {
            const v = scores[spec.id];
            const hasVal = isNum(v);
            const live = hasVal && isBenchLive(rawM, id, spec.id, liveMap);
            const pct =
                hasVal && typeof Bench !== 'undefined' && Bench.barPct
                    ? Bench.barPct(spec, v)
                    : hasVal
                      ? Math.max(0, Math.min(100, v))
                      : 0;
            const tone =
                hasVal && typeof Bench !== 'undefined' && Bench.tone
                    ? Bench.tone(spec, v)
                    : safeCol(spec.color, '#4ff0ff');
            const valStr =
                hasVal && typeof Bench !== 'undefined' && Bench.fmt
                    ? Bench.fmt(spec, v)
                    : hasVal
                      ? spec.scale === 'elo'
                          ? String(Math.round(v))
                          : v.toFixed(1) + '%'
                      : '—';
            const provHtml = !hasVal
                ? '<span style="font-size:8.5px;color:var(--tm-ink-3)">UNSCORED</span>'
                : spec.group === 'archive'
                  ? stamp('ARCHIVE', false)
                  : stamp(live ? 'LIVE' : 'STORED', live);

            return (
                '<div style="display:grid;grid-template-columns:minmax(130px,1.35fr) minmax(90px,1fr) 58px;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--tm-bd-soft);opacity:' +
                (hasVal ? '1' : '0.52') +
                '" data-tip="' +
                tipAttr('<b>' + (spec.label || spec.id) + '</b><br/>' + (spec.desc || '')) +
                '">' +
                '  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0">' +
                '    <span style="font-size:10.5px;color:var(--tm-ink-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
                esc(spec.label || spec.short || spec.id) +
                '</span>' +
                '    ' +
                provHtml +
                '  </div>' +
                '  <div>' +
                (hasVal ? ledBar(pct, tone, 12) : ledBar(0, '#2e2850', 12)) +
                '  </div>' +
                '  <div class="tm-num" style="font-weight:700;font-size:11px;color:' +
                (hasVal ? safeCol(tone, '#f6f3ff') : 'var(--tm-ink-3)') +
                '">' +
                esc(valStr) +
                '</div>' +
                '</div>'
            );
        };

        let benchGroupsHtml = '';
        if (activeBoard === 'LIVE') {
            const liveCols =
                (typeof Bench !== 'undefined' && Bench.BOARDS && Bench.BOARDS.live && Bench.BOARDS.live.cols) || [
                    'GPQA',
                    'SWE',
                    'SWE_PRO',
                    'HLE',
                    'ARCAGI',
                    'AIME',
                    'TB',
                    'ELO',
                ];
            const specs = liveCols
                .map((cid) => catalog.find((s) => s.id === cid))
                .filter((s) => s && (showUnscored || isNum(scores[s.id])));
            benchGroupsHtml = specs.length
                ? '<div style="margin-top:8px">' +
                  '<div style="font-size:8.5px;font-weight:700;letter-spacing:0.12em;color:var(--tm-cyan);padding:4px 0;border-bottom:1px solid var(--tm-bd)">FRONTIER LIVE BOARD</div>' +
                  specs.map(renderExamRow).join('') +
                  '</div>'
                : '<div class="tm-empty">No scores on the Frontier Live board yet. Click "SHOW ALL ' +
                  totalExams +
                  '" to inspect every exam.</div>';
        } else {
            const targetGroups = activeBoard === 'ALL' ? groupOrder : [activeBoard];
            const blocks = [];
            for (let g = 0; g < targetGroups.length; g++) {
                const gk = targetGroups[g];
                const allInGroup = catalog.filter((s) => s.group === gk);
                const specs = allInGroup.filter((s) => showUnscored || isNum(scores[s.id]));
                if (!specs.length) continue;
                blocks.push(
                    '<div style="margin-top:10px">' +
                        '<div style="font-size:8.5px;font-weight:700;letter-spacing:0.12em;color:var(--tm-gold);padding:4px 0;border-bottom:1px solid var(--tm-bd)">' +
                        esc(groupTitles[gk] || gk.toUpperCase()) +
                        ' <span style="color:var(--tm-ink-3)">(' +
                        allInGroup.filter((s) => isNum(scores[s.id])).length +
                        '/' +
                        allInGroup.length +
                        ')</span></div>' +
                        specs.map(renderExamRow).join('') +
                        '</div>'
                );
            }
            benchGroupsHtml = blocks.length
                ? blocks.join('')
                : '<div class="tm-empty">No published scores in this board yet. Click "SHOW ALL ' +
                  totalExams +
                  '" to inspect all exams.</div>';
        }

        const benchToolsHtml =
            '<button type="button" class="tm-btn tm-btn-sm' +
            (showUnscored ? ' tm-btn-primary' : '') +
            '" data-detail-toggle-unscored>' +
            (showUnscored ? 'SCORED ONLY' : 'SHOW ALL ' + totalExams) +
            '</button>';

        const benchTabsHtml =
            '<div class="tm-chips" style="margin-bottom:4px">' +
            boardTabs
                .map(
                    (tb) =>
                        '<button type="button" class="tm-chip' +
                        (activeBoard === tb.id ? ' active' : '') +
                        '" data-detail-bgroup="' +
                        tb.id +
                        '">' +
                        esc(tb.label) +
                        '</button>'
                )
                .join('') +
            '</div>';

        // Lineage (supports both { id, name } objects from Data and bare ID strings)
        const lineage = (entity && entity.lineage) || computeLineage(id, labId);
        const renderLinChip = (node) => {
            if (!node) return '';
            const nid = typeof node === 'string' ? node : node.id;
            if (!nid) return '';
            const nLabel = typeof node === 'string' ? lookupModelName(nid) : node.name || lookupModelName(nid);
            return (
                '<button type="button" class="tm-chip tm-clickable" data-entity-kind="model" data-entity-id="' +
                esc(nid) +
                '" data-entity-label="' +
                esc(nLabel) +
                '">' +
                esc(nLabel) +
                ' &rsaquo;</button>'
            );
        };
        const linItems = [];
        if (lineage.parents && lineage.parents.length) {
            linItems.push(
                '<div style="margin-bottom:8px"><div style="font-size:8.5px;color:var(--tm-ink-3);letter-spacing:0.11em;margin-bottom:4px">PREDECESSOR</div><div class="tm-chips">' +
                    lineage.parents.map(renderLinChip).join('') +
                    '</div></div>'
            );
        }
        if (lineage.children && lineage.children.length) {
            linItems.push(
                '<div style="margin-bottom:8px"><div style="font-size:8.5px;color:var(--tm-ink-3);letter-spacing:0.11em;margin-bottom:4px">DESCENDANTS</div><div class="tm-chips">' +
                    lineage.children.map(renderLinChip).join('') +
                    '</div></div>'
            );
        }
        if (lineage.siblings && lineage.siblings.length) {
            linItems.push(
                '<div><div style="font-size:8.5px;color:var(--tm-ink-3);letter-spacing:0.11em;margin-bottom:4px">FAMILY SIBLINGS</div><div class="tm-chips">' +
                    lineage.siblings.slice(0, 8).map(renderLinChip).join('') +
                    '</div></div>'
            );
        }

        const wireHtml = renderWireBlock(findWireMentions([name, id], 5), 'No recent wire mentions for ' + name);

        const bodyHtml =
            metaRow +
            sec('MODERN HARD-BENCH RADAR', radarInner, stamp('NON-ARCHIVE FRONTIER AXES', false), color) +
            sec(
                totalExams + '-EXAM BENCHMARK BREAKDOWN (' + scoredCount + '/' + totalExams + ')',
                benchTabsHtml + benchGroupsHtml,
                benchToolsHtml,
                '#ff4fd8'
            ) +
            (linItems.length ? sec('MODEL LINEAGE', linItems.join(''), '', '#a78bfa') : '') +
            sec('SIGNAL WIRE MENTIONS', wireHtml, '', '#ffd84a');

        return {
            label: name,
            color: color,
            sig: [
                'model',
                id,
                elo,
                eloCode,
                cityScore,
                scoredCount,
                activeBoard,
                showUnscored ? 1 : 0,
                Terminal.isCompared && Terminal.isCompared(id) ? 1 : 0,
            ].join('|'),
            html: bodyHtml,
        };
    }

    function renderCountry(id, entity) {
        const code = String(id || '').toLowerCase();
        const rawEmb =
            typeof EmbassyRow !== 'undefined' && Array.isArray(EmbassyRow.BLDS)
                ? EmbassyRow.BLDS.find((b) => b && String(b.country || '').toLowerCase() === code)
                : null;
        if (!entity && !rawEmb && !REGION_NAMES[code]) return null;

        const countryName = (entity && entity.countryName) || REGION_NAMES[code] || code.toUpperCase();
        const deskName = (entity && (entity.name || entity.title)) || (rawEmb && rawEmb.name) || countryName + ' Desk';
        const emoji = (entity && entity.emoji) || (rawEmb && rawEmb.emoji) || '';
        const color = safeCol(
            (entity && entity.color) ||
                (rawEmb && typeof rawEmb.accent === 'number'
                    ? '#' + rawEmb.accent.toString(16).padStart(6, '0')
                    : null),
            '#60a5fa'
        );

        const regulator = (entity && entity.regulator) || (rawEmb && rawEmb.regulator) || '—';
        const framework = (entity && entity.framework) || (rawEmb && rawEmb.framework) || '—';
        const stance = (entity && entity.stance) || (rawEmb && rawEmb.stance) || '';
        const milestone = (entity && entity.milestone) || (rawEmb && rawEmb.milestone) || '';
        const desc = (entity && entity.desc) || (rawEmb && rawEmb.desc) || '';

        // Geo-scoped JailData rules
        const isoUpper = code === 'uk' ? 'GB' : code.toUpperCase();
        let jailRules = (entity && (entity.jailRules || entity.rules)) || [];
        if ((!Array.isArray(jailRules) || !jailRules.length) && typeof JailData !== 'undefined' && typeof JailData._allRules === 'function') {
            const allR = JailData._allRules();
            const euSet = new Set(Array.isArray(JailData._EU) ? JailData._EU : []);
            jailRules = allR.filter((r) => {
                if (!r) return false;
                if (r.scope === 'global') return true;
                const cs = r.scope && Array.isArray(r.scope.countries) ? r.scope.countries : [];
                if (code === 'eu') return cs.some((c) => euSet.has(c) || c === 'EU');
                return cs.indexOf(isoUpper) >= 0 || cs.indexOf(code.toUpperCase()) >= 0;
            });
        }

        // Resident labs roster
        let residentLabs = (entity && (entity.residentLabs || entity.labsList)) || [];
        if ((!Array.isArray(residentLabs) || !residentLabs.length) && typeof LABS !== 'undefined' && LABS) {
            residentLabs =
                Terminal.Data && typeof Terminal.Data.getLabs === 'function'
                    ? Terminal.Data.getLabs({ region: code.toUpperCase() })
                    : Object.keys(LABS)
                          .filter((k) => String((LABS[k] && LABS[k].region) || '').toLowerCase() === code)
                          .map((k) => ({ id: k, name: LABS[k].name || k, color: LABS[k].color || '#4ff0ff' }));
        }
        const curatedLabNames = (rawEmb && Array.isArray(rawEmb.labs) ? rawEmb.labs : []) || [];

        const metaRow =
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
            (emoji ? '<span style="font-size:15px">' + esc(emoji) + '</span>' : '') +
            '<span class="tm-region-pill">' +
            esc(code.toUpperCase()) +
            '</span>' +
            '<span class="tm-badge">' +
            esc(deskName) +
            '</span>' +
            '</div>' +
            (desc ? '<p style="margin:0 0 10px;font-size:11px;line-height:1.5;color:var(--tm-ink-2)">' + esc(desc) + '</p>' : '') +
            '<div class="tm-kv-grid">' +
            '  <div class="tm-kv"><span>LEAD REGULATOR</span><b>' +
            esc(regulator) +
            '</b></div>' +
            '  <div class="tm-kv"><span>POLICY FRAMEWORK</span><b>' +
            esc(framework) +
            '</b></div>' +
            '  <div class="tm-kv"><span>RESIDENT LABS</span><b style="color:var(--tm-cyan)">' +
            residentLabs.length +
            '</b></div>' +
            '  <div class="tm-kv"><span>DETENTION RULES</span><b style="color:' +
            (jailRules.length ? 'var(--tm-coral)' : 'var(--tm-emerald)') +
            '">' +
            jailRules.length +
            '</b></div>' +
            '</div>';

        const policyInner =
            (stance
                ? '<div style="font-size:11px;line-height:1.5;color:var(--tm-ink-1)">' + esc(stance) + '</div>'
                : '') +
            (milestone ? callout('LATEST POLICY MILESTONE', milestone, color) : '');

        const jailInner = jailRules.length
            ? '<div class="tm-card-list tm-card-stack" style="padding:0">' +
              jailRules
                  .map((r) => {
                      const expired = r.until && Date.parse(r.until) < Date.now();
                      const stCol = expired ? '#9b92bd' : '#ff4a5e';
                      const srcHref = safeUrl(r.source);
                      return (
                          '<div class="tm-card" style="--card-accent:' +
                          stCol +
                          '">' +
                          '  <div class="tm-card-head">' +
                          '    <span class="tm-card-title">' +
                          esc(r.label || r.id || 'Restriction') +
                          '</span>' +
                          '    <span class="tm-badge" style="border-color:' +
                          stCol +
                          ';color:' +
                          stCol +
                          '">' +
                          (expired ? 'EXPIRED' : 'ACTIVE') +
                          (r.until ? ' · ' + esc(r.until) : '') +
                          '</span>' +
                          '  </div>' +
                          (r.authority ? '<div class="tm-card-sub">Authority: ' + esc(r.authority) + '</div>' : '') +
                          (r.reason ? '<div class="tm-card-sub" style="color:var(--tm-ink-1)">' + esc(r.reason) + '</div>' : '') +
                          (srcHref
                              ? '<div class="tm-card-foot"><a class="tm-feed-link" href="' +
                                esc(srcHref) +
                                '" target="_blank" rel="noopener noreferrer">Official source ↗</a></div>'
                              : '') +
                          '</div>'
                      );
                  })
                  .join('') +
              '</div>'
            : '<div class="tm-empty">No active geo-scoped model detention rules in this jurisdiction</div>';

        const labsInner = residentLabs.length
            ? '<div style="max-height:320px;overflow-y:auto"><table class="tm-table"><thead><tr>' +
              '<th>LAB</th><th>FLAGSHIP</th><th class="tm-num">MODELS</th><th class="tm-num">TOP ELO</th>' +
              '</tr></thead><tbody>' +
              residentLabs
                  .map((l) => {
                      const lc = safeCol(l.color, '#4ff0ff');
                      const flagName = l.flagship ? l.flagship.name || l.flagship.id : '—';
                      return (
                          '<tr class="tm-clickable" data-entity-kind="lab" data-entity-id="' +
                          esc(l.id) +
                          '" data-entity-label="' +
                          esc(l.name || l.id) +
                          '">' +
                          '  <td><span class="tm-swatch" style="background:' +
                          lc +
                          '"></span> <b>' +
                          esc(l.name || l.id) +
                          '</b></td>' +
                          '  <td><span style="color:var(--tm-ink-2)">' +
                          esc(flagName) +
                          '</span></td>' +
                          '  <td class="tm-num">' +
                          (isNum(l.modelCount) ? l.modelCount : '—') +
                          '</td>' +
                          '  <td class="tm-num" style="color:var(--tm-cyan)">' +
                          (isNum(l.topElo) ? Math.round(l.topElo) : '—') +
                          '</td>' +
                          '</tr>'
                      );
                  })
                  .join('') +
              '</tbody></table></div>'
            : curatedLabNames.length
              ? '<div class="tm-chips">' +
                curatedLabNames
                    .map((ln) => {
                        const resolved = resolveLabIdByName(ln);
                        return resolved
                            ? '<button type="button" class="tm-chip tm-clickable" data-entity-kind="lab" data-entity-id="' +
                              esc(resolved) +
                              '">' +
                              esc(ln) +
                              ' &rsaquo;</button>'
                            : '<span class="tm-chip">' + esc(ln) + '</span>';
                    })
                    .join('') +
                '</div>'
              : '<div class="tm-empty">No resident labs tracked for this region</div>';

        const wireHtml = renderWireBlock(
            findWireMentions([countryName, deskName, regulator.split('·')[0]], 5),
            'No recent policy wire items for ' + countryName
        );

        const bodyHtml =
            metaRow +
            (policyInner ? sec('POLICY FRAMEWORK & MILESTONES', policyInner, stamp('EMBASSY DESK', false), color) : '') +
            sec('GEO-SCOPED DETENTION RULES', jailInner, '', '#ff4a5e') +
            sec('RESIDENT AI LABS (' + residentLabs.length + ')', labsInner, '', '#4ff0ff') +
            sec('POLICY WIRE MENTIONS', wireHtml, '', '#ffd84a');

        return {
            label: countryName,
            color: color,
            sig: ['country', code, residentLabs.length, jailRules.length].join('|'),
            html: bodyHtml,
        };
    }

    function renderSource(id, entity) {
        const rawSrc =
            typeof PowerZone !== 'undefined' && Array.isArray(PowerZone.SOURCES)
                ? PowerZone.SOURCES.find((s) => s && (s.id === id || s.name === id))
                : null;
        if (!entity && !rawSrc) return null;

        const srcId = (rawSrc && rawSrc.id) || (entity && entity.id) || id;
        const name = (entity && (entity.name || entity.title)) || (rawSrc && rawSrc.name) || srcId;
        const color = safeCol((entity && entity.color) || SOURCE_COLORS[srcId], '#ffd84a');
        const type = String((entity && entity.type) || (rawSrc && rawSrc.type) || 'power').toUpperCase();
        const ratedMw = isNum(entity && entity.ratedMw)
            ? entity.ratedMw
            : isNum(entity && entity.capacityMw)
              ? entity.capacityMw
              : isNum(rawSrc && rawSrc.mw)
                ? rawSrc.mw
                : isNum(entity && entity.mw)
                  ? entity.mw
                  : 0;
        const liveMw =
            typeof PowerZone !== 'undefined' && typeof PowerZone.getOutput === 'function'
                ? PowerZone.getOutput(srcId)
                : isNum(entity && entity.liveMw)
                  ? entity.liveMw
                  : isNum(entity && entity.outputMw)
                    ? entity.outputMw
                    : ratedMw;
        const totalCityMw =
            typeof PowerZone !== 'undefined' && typeof PowerZone.getTotalSupply === 'function'
                ? PowerZone.getTotalSupply()
                : isNum(entity && entity.totalCityMw)
                  ? entity.totalCityMw
                  : Math.max(liveMw, 1);

        const utilPct = ratedMw > 0 ? Math.min(100, Math.round((liveMw / ratedMw) * 100)) : 0;
        const sharePct = totalCityMw > 0 ? Math.round((liveMw / totalCityMw) * 1000) / 10 : 0;
        const costMWh = isNum(entity && entity.costMWh)
            ? entity.costMWh
            : isNum(rawSrc && rawSrc.costMWh)
              ? rawSrc.costMWh
              : null;

        const isConstruction = (rawSrc && rawSrc.status === 'construction') || (entity && entity.status === 'construction');
        const statusText = isConstruction
            ? 'CONSTRUCTION'
            : liveMw > 0
              ? 'ONLINE'
              : srcId === 'power_solar'
                ? 'NIGHT / ZERO SOLAR'
                : 'STANDBY';
        const statusCol = isConstruction ? '#ffd84a' : liveMw > 0 ? '#4ade80' : '#9b92bd';

        const operator = (entity && entity.operator) || (rawSrc && rawSrc.operator) || '—';
        const offtaker = (entity && entity.offtaker) || (rawSrc && rawSrc.offtaker) || '—';
        const online = (entity && entity.online) || (rawSrc && rawSrc.online) || statusText;
        const milestone = (entity && entity.milestone) || (rawSrc && rawSrc.milestone) || '';
        const desc = (entity && entity.desc) || (rawSrc && rawSrc.desc) || '';
        const facts = (entity && Array.isArray(entity.facts) && entity.facts) || (rawSrc && Array.isArray(rawSrc.facts) && rawSrc.facts) || [];

        const metaRow =
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
            '  <span class="tm-badge" style="border-color:' +
            color +
            ';color:' +
            color +
            '">' +
            esc(type) +
            '</span>' +
            '  <span class="tm-badge" style="border-color:' +
            statusCol +
            ';color:' +
            statusCol +
            '">' +
            esc(statusText) +
            '</span>' +
            '</div>' +
            (desc ? '<p style="margin:0 0 10px;font-size:11px;line-height:1.5;color:var(--tm-ink-2)">' + esc(desc) + '</p>' : '') +
            '<div class="tm-kv-grid">' +
            '  <div class="tm-kv"><span>LIVE OUTPUT</span><b style="color:' +
            color +
            '">' +
            esc(fmtMw(liveMw)) +
            '</b></div>' +
            '  <div class="tm-kv"><span>RATED CAPACITY</span><b>' +
            esc(fmtMw(ratedMw)) +
            '</b></div>' +
            '  <div class="tm-kv"><span>UTILIZATION</span><b>' +
            utilPct +
            '%</b></div>' +
            '  <div class="tm-kv"><span>CITY GRID SHARE</span><b style="color:var(--tm-cyan)">' +
            sharePct.toFixed(1) +
            '%</b></div>' +
            '  <div class="tm-kv"><span>LCOE COST</span><b>' +
            (costMWh != null ? '$' + Math.round(costMWh) + ' / MWh' : '—') +
            '</b></div>' +
            '</div>';

        const telemetryInner =
            '<div style="margin-bottom:10px">' +
            '  <div style="display:flex;justify-content:space-between;font-size:10px;margin-bottom:4px;color:var(--tm-ink-2)">' +
            '    <span>LIVE UTILIZATION (' +
            esc(fmtMw(liveMw)) +
            ' / ' +
            esc(fmtMw(ratedMw)) +
            ')</span>' +
            '    <b class="tm-num" style="color:' +
            color +
            '">' +
            utilPct +
            '%</b>' +
            '  </div>' +
            '  ' +
            ledBar(utilPct, color, 20) +
            '</div>' +
            '<div>' +
            '  <div style="display:flex;justify-content:space-between;font-size:10px;margin-bottom:4px;color:var(--tm-ink-2)">' +
            '    <span>SHARE OF CITY GRID (' +
            esc(fmtMw(totalCityMw)) +
            ' LIVE)</span>' +
            '    <b class="tm-num" style="color:var(--tm-cyan)">' +
            sharePct.toFixed(1) +
            '%</b>' +
            '  </div>' +
            '  ' +
            ledBar(sharePct, '#4ff0ff', 20) +
            '</div>';

        const ppaInner =
            '<div class="tm-kv-grid">' +
            '  <div class="tm-kv"><span>OPERATOR</span><b>' +
            esc(operator) +
            '</b></div>' +
            '  <div class="tm-kv"><span>OFFTAKER / PPA</span><b>' +
            esc(offtaker) +
            '</b></div>' +
            '  <div class="tm-kv"><span>ONLINE TIMELINE</span><b>' +
            esc(online) +
            '</b></div>' +
            '</div>' +
            (milestone ? callout('2026 ENERGY MILESTONE', milestone, color) : '') +
            factsList(facts, color);

        const siblings =
            typeof PowerZone !== 'undefined' && Array.isArray(PowerZone.SOURCES)
                ? '<div class="tm-chips">' +
                  PowerZone.SOURCES.map((s) => {
                      const sc = safeCol(SOURCE_COLORS[s.id], '#ffd84a');
                      const isCur = s.id === srcId;
                      return (
                          '<button type="button" class="tm-chip' +
                          (isCur ? ' active' : ' tm-clickable') +
                          '" data-entity-kind="source" data-entity-id="' +
                          esc(s.id) +
                          '" data-entity-label="' +
                          esc(s.name || s.id) +
                          '" style="border-color:' +
                          sc +
                          '">' +
                          esc(s.name || s.id) +
                          '</button>'
                      );
                  }).join('') +
                  '</div>'
                : '';

        const bodyHtml =
            metaRow +
            sec('LIVE GENERATION TELEMETRY', telemetryInner, stamp('GRID · LIVE', liveMw > 0), color) +
            sec('PPA & FACILITY DOSSIER', ppaInner, '', color) +
            (siblings ? sec('CITY POWER FLEET', siblings, '', '#4ff0ff') : '');

        return {
            label: name,
            color: color,
            sig: ['source', srcId, Math.round(liveMw), Math.round(totalCityMw)].join('|'),
            html: bodyHtml,
        };
    }

    function renderDc(id, entity) {
        const rawDc =
            typeof DC_FACILITIES !== 'undefined' && Array.isArray(DC_FACILITIES)
                ? DC_FACILITIES.find((d) => d && d.id === id)
                : null;
        if (!entity && !rawDc) return null;

        const name = (entity && (entity.name || entity.title)) || (rawDc && rawDc.name) || id;
        const operator = String((entity && (entity.operator || entity.labId)) || (rawDc && rawDc.operator) || '').toLowerCase();
        const labObj = typeof LABS !== 'undefined' && LABS && operator ? LABS[operator] : null;
        const operatorName = (labObj && labObj.name) || (entity && entity.operatorName) || (rawDc && rawDc.operator) || '—';
        const color = safeCol((entity && entity.color) || (rawDc && rawDc.color) || (labObj && labObj.color), '#4ff0ff');

        const mw = isNum(entity && entity.powerMw)
            ? entity.powerMw
            : isNum(entity && entity.power_mw)
              ? entity.power_mw
              : isNum(entity && entity.mw)
                ? entity.mw
                : isNum(rawDc && rawDc.power_mw)
                  ? rawDc.power_mw
                  : 0;
        const typeRaw = String((entity && entity.type) || (rawDc && rawDc.type) || 'datacenter').toLowerCase();
        const typeLabel = typeRaw.includes('fab') ? 'FAB' : 'DC';
        const status = String((entity && entity.status) || (rawDc && rawDc.status) || 'operational').toUpperCase();
        const statusCol = status === 'OPERATIONAL' ? '#4ade80' : status === 'CONSTRUCTION' ? '#ffd84a' : '#a78bfa';

        const location = (entity && entity.location) || (rawDc && rawDc.location) || '—';
        const gpus =
            (entity && (entity.gpus || entity.process || entity.hardware)) ||
            (rawDc && (rawDc.gpus || rawDc.process || rawDc.chips || rawDc.node)) ||
            '—';
        const cooling = (entity && entity.cooling) || (rawDc && rawDc.cooling) || '—';
        const desc = (entity && entity.desc) || (rawDc && rawDc.desc) || '';

        const allDcs = typeof DC_FACILITIES !== 'undefined' && Array.isArray(DC_FACILITIES) ? DC_FACILITIES : [];
        const totalFleetMw = allDcs.reduce((s, d) => s + (isNum(d && d.power_mw) ? d.power_mw : 0), 0);
        const fleetPct = totalFleetMw > 0 ? Math.round((mw / totalFleetMw) * 1000) / 10 : 0;
        const siblings = allDcs.filter((d) => d && d.id !== id && String(d.operator || '').toLowerCase() === operator);

        const metaRow =
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
            '  <span class="tm-badge" style="border-color:' +
            color +
            ';color:' +
            color +
            '">' +
            esc(typeLabel) +
            '</span>' +
            '  <span class="tm-badge" style="border-color:' +
            statusCol +
            ';color:' +
            statusCol +
            '">' +
            esc(status) +
            '</span>' +
            (labObj
                ? '<button type="button" class="tm-btn tm-btn-sm tm-clickable" data-entity-kind="lab" data-entity-id="' +
                  esc(operator) +
                  '" style="border-color:' +
                  safeCol(labObj.color, '#4ff0ff') +
                  ';color:' +
                  safeCol(labObj.color, '#4ff0ff') +
                  '">' +
                  esc(operatorName) +
                  ' &rsaquo;</button>'
                : '') +
            '</div>' +
            (desc ? '<p style="margin:0 0 10px;font-size:11px;line-height:1.5;color:var(--tm-ink-2)">' + esc(desc) + '</p>' : '') +
            '<div class="tm-kv-grid">' +
            '  <div class="tm-kv"><span>POWER CAPACITY</span><b style="color:var(--tm-gold)">' +
            esc(fmtMw(mw)) +
            '</b></div>' +
            '  <div class="tm-kv"><span>OWNER / OPERATOR</span>' +
            (labObj
                ? '<b class="tm-clickable" data-entity-kind="lab" data-entity-id="' +
                  esc(operator) +
                  '" style="color:' +
                  safeCol(labObj.color, '#4ff0ff') +
                  '">' +
                  esc(operatorName) +
                  ' &rsaquo;</b>'
                : '<b>' + esc(operatorName) + '</b>') +
            '</div>' +
            '  <div class="tm-kv"><span>LOCATION</span><b>' +
            esc(location) +
            '</b></div>' +
            '  <div class="tm-kv"><span>COMPUTE / HARDWARE</span><b style="color:var(--tm-cyan)">' +
            esc(gpus) +
            '</b></div>' +
            '  <div class="tm-kv"><span>COOLING</span><b>' +
            esc(cooling) +
            '</b></div>' +
            '</div>';

        const shareInner =
            '<div style="display:flex;justify-content:space-between;font-size:10px;margin-bottom:5px;color:var(--tm-ink-2)">' +
            '  <span>SHARE OF TRACKED AI COMPUTE FLEET (' +
            esc(fmtMw(totalFleetMw)) +
            ')</span>' +
            '  <b class="tm-num" style="color:' +
            color +
            '">' +
            fleetPct.toFixed(1) +
            '%</b>' +
            '</div>' +
            ledBar(Math.min(100, fleetPct * 4), color, 18);

        const sibHtml = siblings.length
            ? '<div class="tm-card-list tm-card-stack" style="padding:0">' +
              siblings
                  .map(
                      (d) =>
                          '<div class="tm-card tm-clickable" data-entity-kind="dc" data-entity-id="' +
                          esc(d.id) +
                          '" style="--card-accent:' +
                          color +
                          '">' +
                          '  <div class="tm-card-head">' +
                          '    <span class="tm-card-title">' +
                          esc(d.name) +
                          '</span>' +
                          '    <span class="tm-num" style="color:var(--tm-cyan);font-weight:700">' +
                          esc(fmtMw(d.power_mw)) +
                          '</span>' +
                          '  </div>' +
                          '  <div class="tm-card-sub">' +
                          esc([d.location, d.gpus].filter(Boolean).join(' · ')) +
                          '</div>' +
                          '</div>'
                  )
                  .join('') +
              '</div>'
            : '';

        const bodyHtml =
            metaRow +
            sec('CAPACITY FOOTPRINT', shareInner, '', color) +
            (sibHtml ? sec('OTHER ' + operatorName.toUpperCase() + ' FACILITIES', sibHtml, '', '#4ff0ff') : '');

        return {
            label: name,
            color: color,
            sig: ['dc', id, mw, status].join('|'),
            html: bodyHtml,
        };
    }

    function renderSpace(id, entity) {
        const rawOrg = typeof SPACE_ORGS !== 'undefined' && SPACE_ORGS ? SPACE_ORGS[id] : null;
        if (!entity && !rawOrg) return null;

        const name = (entity && (entity.name || entity.title)) || (rawOrg && rawOrg.name) || id;
        const color = safeCol((entity && entity.color) || (rawOrg && rawOrg.color), '#ff4fd8');
        const ceo = (entity && entity.ceo) || (rawOrg && rawOrg.ceo) || '—';
        const hq = (entity && entity.hq) || (rawOrg && rawOrg.hq) || '—';
        const founded = (entity && entity.founded) || (rawOrg && rawOrg.founded) || '—';
        const region = String((entity && entity.region) || (rawOrg && rawOrg.region) || '').toUpperCase();
        const vehicle = (entity && entity.vehicle) || (rawOrg && rawOrg.vehicle) || '—';
        const program = (entity && entity.program) || (rawOrg && rawOrg.program) || '—';
        const milestone = (entity && entity.milestone) || (rawOrg && rawOrg.milestone) || '';
        const desc = (entity && entity.desc) || (rawOrg && rawOrg.desc) || '';
        const facts = (entity && Array.isArray(entity.facts) && entity.facts) || (rawOrg && Array.isArray(rawOrg.facts) && rawOrg.facts) || [];

        let launches = (entity && Array.isArray(entity.launches) && entity.launches) || [];
        if (!launches.length && typeof SpaceData !== 'undefined' && Array.isArray(SpaceData.launches)) {
            launches = SpaceData.launches.filter((l) => {
                if (!l) return false;
                if (typeof SpaceData.getOrgForProvider === 'function' && l.provider) {
                    if (SpaceData.getOrgForProvider(l.provider) === id) return true;
                }
                const txt = ((l.provider || '') + ' ' + (l.name || '')).toLowerCase();
                return txt.includes(id.replace(/_/g, ' ')) || txt.includes(name.split('•')[0].trim().toLowerCase());
            });
        }

        const linkedLab = id === 'spacex' && typeof LABS !== 'undefined' && LABS.xai ? 'xai' : null;

        const metaRow =
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
            (region ? '<span class="tm-region-pill">' + esc(region) + '</span>' : '') +
            '<span class="tm-badge tm-badge-magenta">ORBITAL</span>' +
            (linkedLab
                ? '<button type="button" class="tm-btn tm-btn-sm tm-clickable" data-entity-kind="lab" data-entity-id="xai">xAI LAB &rsaquo;</button>'
                : '') +
            '</div>' +
            (desc ? '<p style="margin:0 0 10px;font-size:11px;line-height:1.5;color:var(--tm-ink-2)">' + esc(desc) + '</p>' : '') +
            '<div class="tm-kv-grid">' +
            '  <div class="tm-kv"><span>CEO / LEAD</span><b>' +
            esc(ceo) +
            '</b></div>' +
            '  <div class="tm-kv"><span>HEADQUARTERS</span><b>' +
            esc(hq) +
            '</b></div>' +
            '  <div class="tm-kv"><span>FLAGSHIP VEHICLE</span><b style="color:var(--tm-cyan)">' +
            esc(vehicle) +
            '</b></div>' +
            '  <div class="tm-kv"><span>FOUNDED</span><b>' +
            esc(founded) +
            '</b></div>' +
            '</div>';

        const progInner =
            '<div style="font-size:11.5px;font-weight:700;color:var(--tm-ink-0);line-height:1.45">' +
            esc(program) +
            '</div>' +
            (milestone ? callout('LATEST LAUNCH MILESTONE', milestone, color) : '') +
            factsList(facts, color);

        const launchesInner = launches.length
            ? '<div class="tm-card-list tm-card-stack" style="padding:0">' +
              launches
                  .slice(0, 8)
                  .map((l) => {
                      const net = l.net || l.window_start || '';
                      const cd = fmtCountdown(net);
                      const statusAbbrev =
                          (l.status && (l.status.abbrev || l.status.name)) ||
                          (typeof l.status === 'string' ? l.status : 'SCHEDULED');
                      const stCol = /go|success/i.test(statusAbbrev) ? '#4ade80' : '#ffd84a';
                      return (
                          '<div class="tm-card" style="--card-accent:' +
                          stCol +
                          '">' +
                          '  <div class="tm-card-head">' +
                          '    <span class="tm-card-title">' +
                          esc(l.name || l.mission || 'Upcoming Launch') +
                          '</span>' +
                          '    <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">' +
                          '      <span class="tm-num" style="color:var(--tm-magenta);font-weight:700" data-live-net="' +
                          esc(net) +
                          '">' +
                          esc(cd) +
                          '</span>' +
                          '      <span class="tm-badge" style="border-color:' +
                          stCol +
                          ';color:' +
                          stCol +
                          '">' +
                          esc(statusAbbrev) +
                          '</span>' +
                          '    </div>' +
                          '  </div>' +
                          '  <div class="tm-card-sub">' +
                          esc([l.rocket || l.vehicle, l.pad || l.location].filter(Boolean).join(' · ')) +
                          '</div>' +
                          '</div>'
                      );
                  })
                  .join('') +
              '</div>'
            : '<div class="tm-empty">No upcoming Launch Library 2 launches matched for ' + esc(name) + '</div>';

        const bodyHtml =
            metaRow +
            sec('ORBITAL COMPUTE & PROGRAM', progInner, '', color) +
            sec(
                'LIVE LAUNCH MANIFEST (' + launches.length + ')',
                launchesInner,
                stamp('LL2 · LIVE', launches.length > 0),
                '#ff4fd8'
            );

        return {
            label: name,
            color: color,
            sig: ['space', id, launches.length].join('|'),
            html: bodyHtml,
        };
    }

    function lookupRawCompany(id) {
        const rawId = String(id || '');
        const clean = rawId.replace(/^(robotics|longevity|agent|agents|vc|alignment)[:_-]/i, '');
        const low = clean.toLowerCase();

        const matchDict = (dict, sector) => {
            if (!dict || typeof dict !== 'object') return null;
            if (dict[rawId]) return { sector, key: rawId, data: dict[rawId] };
            if (dict[clean]) return { sector, key: clean, data: dict[clean] };
            const keys = Object.keys(dict);
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                const v = dict[k];
                const nm = String((v && (v.name || v.firm)) || '').toLowerCase();
                if (k.toLowerCase() === low || nm === low) return { sector, key: k, data: v };
            }
            return null;
        };

        if (typeof ROBOTICS_COMPANIES !== 'undefined') {
            const hit = matchDict(ROBOTICS_COMPANIES, 'robotics');
            if (hit) return hit;
        }
        if (typeof LONGEVITY_COMPANIES !== 'undefined') {
            const hit = matchDict(LONGEVITY_COMPANIES, 'longevity');
            if (hit) return hit;
        }
        if (typeof AGENT_FRAMEWORKS !== 'undefined') {
            const hit = matchDict(AGENT_FRAMEWORKS, 'agent');
            if (hit) return hit;
        }
        if (typeof VCRow !== 'undefined' && VCRow.FIRMS) {
            const hit = matchDict(VCRow.FIRMS, 'vc');
            if (hit) {
                const bld =
                    Array.isArray(VCRow.BLDS) && VCRow.BLDS.find((b) => b && b.id === hit.key);
                if (bld) {
                    hit.data = Object.assign({ color: bld.color, emoji: bld.emoji, desc: bld.desc }, hit.data);
                }
                return hit;
            }
        }
        if (typeof AlignmentForest !== 'undefined' && Array.isArray(AlignmentForest.BLDS)) {
            const al = AlignmentForest.BLDS.find(
                (a) =>
                    a &&
                    (a.id === rawId ||
                        a.id === clean ||
                        String(a.id || '').toLowerCase() === low ||
                        String(a.name || '').toLowerCase() === low)
            );
            if (al) {
                return {
                    sector: 'alignment',
                    key: al.id,
                    data: {
                        name: al.name,
                        ceo: al.lead,
                        color: typeof al.shield === 'number' ? '#' + al.shield.toString(16).padStart(6, '0') : al.shield || '#4ade80',
                        hq: al.location || '',
                        founded: al.founded || '',
                        product: al.focus || '',
                        program: al.focus || '',
                        milestone: al.milestone || '',
                        papers: Array.isArray(al.papers) ? al.papers : [],
                        desc: al.desc || '',
                    },
                };
            }
        }
        return null;
    }

    function renderCompany(id, entity) {
        const found = lookupRawCompany(id);
        const raw = found ? found.data : null;
        if (!entity && !raw) return null;

        const sector = String(
            (entity && (entity.sector || entity.category)) ||
                (found && found.sector) ||
                (entity && entity.robot
                    ? 'robotics'
                    : entity && entity.drug
                      ? 'longevity'
                      : entity && entity.aum
                        ? 'vc'
                        : entity && Array.isArray(entity.papers) && entity.papers.length
                          ? 'alignment'
                          : 'agent')
        ).toLowerCase();

        const sectorLabels = {
            robotics: { badge: 'ROBOTICS', color: '#4ff0ff', primaryK: 'FLAGSHIP HUMANOID' },
            longevity: { badge: 'LONGEVITY / BIO', color: '#4ade80', primaryK: 'LEAD CLINICAL PIPELINE' },
            agent: { badge: 'AGENT STACK', color: '#a78bfa', primaryK: 'FLAGSHIP PRODUCT' },
            agents: { badge: 'AGENT STACK', color: '#a78bfa', primaryK: 'FLAGSHIP PRODUCT' },
            vc: { badge: 'VENTURE CAPITAL', color: '#ffd84a', primaryK: 'ASSETS UNDER MANAGEMENT' },
            alignment: { badge: 'AI ALIGNMENT & SAFETY', color: '#4ade80', primaryK: 'RESEARCH FOCUS' },
        };
        const sm = sectorLabels[sector] || { badge: 'ORGANIZATION', color: '#ffd84a', primaryK: 'FLAGSHIP' };

        const name = (entity && (entity.name || entity.title || entity.firm)) || (raw && (raw.name || raw.firm)) || id;
        const color = safeCol((entity && entity.color) || (raw && raw.color), sm.color);
        const leader = (entity && (entity.ceo || entity.partner)) || (raw && (raw.ceo || raw.partner)) || '—';
        const hq = (entity && entity.hq) || (raw && raw.hq) || '';
        const founded = (entity && entity.founded) || (raw && raw.founded) || '—';
        const primaryVal =
            sector === 'vc'
                ? (entity && (entity.aum || entity.subtitle)) || (raw && raw.aum) || '—'
                : (entity && (entity.robot || entity.drug || entity.product || entity.flagship || entity.aum)) ||
                  (raw && (raw.robot || raw.drug || raw.product || raw.aum)) ||
                  '—';
        const program = (entity && entity.program) || (raw && raw.program) || '';
        const recentDeal = (entity && entity.recentDeal) || (raw && raw.recentDeal) || '';
        const milestone = (entity && entity.milestone) || (raw && raw.milestone) || '';
        const desc = (entity && entity.desc) || (raw && raw.desc) || '';
        const papers =
            (entity && Array.isArray(entity.papers) && entity.papers) ||
            (raw && Array.isArray(raw.papers) && raw.papers) ||
            [];
        const facts =
            papers.length && sector === 'alignment'
                ? []
                : (entity && Array.isArray(entity.facts) && entity.facts) ||
                  (raw && Array.isArray(raw.facts) && raw.facts) ||
                  [];
        const portfolio =
            (entity && Array.isArray(entity.portfolio) && entity.portfolio) ||
            (raw && Array.isArray(raw.portfolio) && raw.portfolio) ||
            [];

        const relatedLabId = resolveLabIdByName(leader) || resolveLabIdByName(name);

        const metaRow =
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
            '  <span class="tm-badge" style="border-color:' +
            color +
            ';color:' +
            color +
            '">' +
            esc(sm.badge) +
            '</span>' +
            (relatedLabId
                ? '<button type="button" class="tm-btn tm-btn-sm tm-clickable" data-entity-kind="lab" data-entity-id="' +
                  esc(relatedLabId) +
                  '">RELATED LAB &rsaquo;</button>'
                : '') +
            '</div>' +
            (desc ? '<p style="margin:0 0 10px;font-size:11px;line-height:1.5;color:var(--tm-ink-2)">' + esc(desc) + '</p>' : '') +
            '<div class="tm-kv-grid">' +
            '  <div class="tm-kv"><span>' +
            esc(sm.primaryK) +
            '</span><b style="color:' +
            color +
            '">' +
            esc(primaryVal) +
            '</b></div>' +
            '  <div class="tm-kv"><span>' +
            (sector === 'vc' ? 'PARTNERS' : 'CEO / CREATOR') +
            '</span><b>' +
            esc(leader) +
            '</b></div>' +
            (hq ? '<div class="tm-kv"><span>HEADQUARTERS</span><b>' + esc(hq) + '</b></div>' : '') +
            '  <div class="tm-kv"><span>FOUNDED</span><b>' +
            esc(founded) +
            '</b></div>' +
            '</div>';

        const detailBlocks = [];
        if (program) {
            detailBlocks.push(
                '<div style="font-size:11.5px;font-weight:700;color:var(--tm-ink-0);line-height:1.45">' +
                    esc(program) +
                    '</div>'
            );
        }
        if (recentDeal) {
            detailBlocks.push(callout('LANDMARK RECENT DEAL', recentDeal, '#ffd84a'));
        }
        if (milestone) {
            detailBlocks.push(callout('2026 MILESTONE', milestone, color));
        }
        if (facts.length) {
            detailBlocks.push(factsList(facts, color));
        }

        const portHtml = portfolio.length
            ? '<div class="tm-chips">' +
              portfolio
                  .map((p) => {
                      const lid = resolveLabIdByName(p);
                      return lid
                          ? '<button type="button" class="tm-chip tm-clickable" data-entity-kind="lab" data-entity-id="' +
                            esc(lid) +
                            '">' +
                            esc(p) +
                            ' &rsaquo;</button>'
                          : '<span class="tm-chip">' + esc(p) + '</span>';
                  })
                  .join('') +
              '</div>'
            : '';

        const papersHtml = papers.length ? factsList(papers, '#4ade80') : '';
        const wireHtml = renderWireBlock(findWireMentions([name, primaryVal], 4), 'No recent wire mentions for ' + name);

        const bodyHtml =
            metaRow +
            (detailBlocks.length ? sec('PIPELINE & MILESTONES', detailBlocks.join(''), '', color) : '') +
            (papersHtml ? sec('KEY ALIGNMENT PAPERS (' + papers.length + ')', papersHtml, stamp('CURATED', false), '#4ade80') : '') +
            (portHtml ? sec('KEY PORTFOLIO', portHtml, '', '#ffd84a') : '') +
            sec('SIGNAL WIRE MENTIONS', wireHtml, '', '#4ff0ff');

        return {
            label: name,
            color: color,
            sig: ['company', id, sector].join('|'),
            html: bodyHtml,
        };
    }

    function lookupRawCase(id) {
        if (typeof CourtData === 'undefined' || !Array.isArray(CourtData.DOCKET)) return null;
        const asIdx = parseInt(String(id).replace(/^case[_:-]?/i, ''), 10);
        if (!isNaN(asIdx) && CourtData.DOCKET[asIdx]) return { idx: asIdx, data: CourtData.DOCKET[asIdx] };
        const low = String(id || '').toLowerCase();
        for (let i = 0; i < CourtData.DOCKET.length; i++) {
            const c = CourtData.DOCKET[i];
            if (!c) continue;
            const slug = String(c.case || '')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '_')
                .replace(/^_|_$/g, '');
            if (slug === low || String(c.case || '').toLowerCase() === low || String(c.case || '').toLowerCase().includes(low)) {
                return { idx: i, data: c };
            }
        }
        return null;
    }

    function renderCase(id, entity) {
        const found = lookupRawCase(id);
        const raw = found ? found.data : null;
        if (!entity && !raw) return null;

        const title = (entity && (entity.case || entity.title || entity.name)) || (raw && raw.case) || id;
        const status = (entity && entity.status) || (raw && raw.status) || 'ACTIVE';
        const color = safeCol((entity && entity.color) || (raw && raw.color), '#ff4a5e');
        const note = (entity && (entity.note || entity.summary || entity.desc)) || (raw && raw.note) || '';

        const lowTitle = title.toLowerCase();
        const jurisdiction =
            (entity && (entity.jurisdiction || entity.court)) ||
            (lowTitle.includes('eu ')
                ? 'European Union'
                : lowTitle.includes('california') || lowTitle.includes('sb 53')
                  ? 'State of California (USA)'
                  : lowTitle.includes('getty')
                    ? 'UK Court of Appeal & N.D. Cal.'
                    : lowTitle.includes('dhs')
                      ? 'U.S. Dept. of Homeland Security'
                      : 'U.S. Federal Courts');

        const caseType =
            (entity && entity.caseType) ||
            (lowTitle.includes(' v. ')
                ? 'LITIGATION'
                : lowTitle.includes('act') || lowTitle.includes('sb ')
                  ? 'STATUTE / REGULATION'
                  : 'EXECUTIVE / AGENCY ORDER');

        // Auto-match related labs from title + note
        const relatedLabs = [];
        const seenLabs = new Set();
        const fullText = (title + ' ' + note).toLowerCase();
        if (typeof LABS !== 'undefined' && LABS) {
            const keys = Object.keys(LABS);
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                const nm = String((LABS[k] && LABS[k].name) || '').toLowerCase();
                if ((k.length >= 3 && fullText.includes(k)) || (nm.length >= 4 && fullText.includes(nm))) {
                    if (!seenLabs.has(k)) {
                        seenLabs.add(k);
                        relatedLabs.push({ id: k, name: LABS[k].name || k, color: LABS[k].color || '#4ff0ff' });
                    }
                }
            }
        }

        const summonedRaw =
            (entity && Array.isArray(entity.summonedModels) && entity.summonedModels) ||
            (entity && Array.isArray(entity.summoned) && entity.summoned) ||
            (typeof CourtData !== 'undefined' && Array.isArray(CourtData._summonedModels) ? CourtData._summonedModels : []);
        const hearingTheme =
            (entity && entity.hearingTheme) ||
            (typeof CourtData !== 'undefined' && CourtData._hearingTheme) ||
            '';

        const metaRow =
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
            '  <span class="tm-badge" style="border-color:' +
            color +
            ';color:' +
            color +
            '">' +
            esc(String(status).toUpperCase()) +
            '</span>' +
            '  <span class="tm-badge">' +
            esc(caseType) +
            '</span>' +
            '</div>' +
            '<div class="tm-kv-grid">' +
            '  <div class="tm-kv"><span>JURISDICTION / COURT</span><b>' +
            esc(jurisdiction) +
            '</b></div>' +
            '  <div class="tm-kv"><span>PROCEDURAL STATUS</span><b style="color:' +
            color +
            '">' +
            esc(status) +
            '</b></div>' +
            '  <div class="tm-kv"><span>CLASSIFICATION</span><b>' +
            esc(caseType) +
            '</b></div>' +
            '</div>';

        const stakesInner =
            callout('DOCKET RECORD & STAKES', note || 'No additional docket notes recorded.', color) +
            (relatedLabs.length
                ? '<div style="margin-top:10px"><div style="font-size:8.5px;color:var(--tm-ink-3);letter-spacing:0.11em;margin-bottom:5px">NAMED / AFFECTED AI LABS</div><div class="tm-chips">' +
                  relatedLabs
                      .map(
                          (l) =>
                              '<button type="button" class="tm-chip tm-clickable" data-entity-kind="lab" data-entity-id="' +
                              esc(l.id) +
                              '" style="border-color:' +
                              safeCol(l.color, '#4ff0ff') +
                              '">' +
                              esc(l.name) +
                              ' &rsaquo;</button>'
                      )
                      .join('') +
                  '</div></div>'
                : '');

        const summonedInner =
            (hearingTheme ? callout('ACTIVE SENATE HEARING', hearingTheme, '#ffd84a') : '') +
            '<div style="margin-top:8px">' +
            (summonedRaw.length
                ? '<div class="tm-chips">' +
                  summonedRaw
                      .map((item) => {
                          const mid = typeof item === 'string' ? item : item && item.id;
                          if (!mid) return '';
                          const mName = typeof item === 'string' ? lookupModelName(mid) : item.name || lookupModelName(mid);
                          return (
                              '<button type="button" class="tm-chip tm-clickable" data-entity-kind="model" data-entity-id="' +
                              esc(mid) +
                              '" data-entity-label="' +
                              esc(mName) +
                              '">' +
                              esc(mName) +
                              ' &rsaquo;</button>'
                          );
                      })
                      .join('') +
                  '</div>'
                : '<div class="tm-empty">No models currently summoned to the Hearing Chamber</div>') +
            '</div>';

        const allDocket = typeof CourtData !== 'undefined' && Array.isArray(CourtData.DOCKET) ? CourtData.DOCKET : [];
        const docketList = allDocket.length
            ? '<div class="tm-card-list tm-card-stack" style="padding:0">' +
              allDocket
                  .map((c, idx) => {
                      const isCur = found && found.idx === idx;
                      const cc = safeCol(c.color, '#ffd84a');
                      return (
                          '<div class="tm-card' +
                          (isCur ? '' : ' tm-clickable') +
                          '" data-entity-kind="case" data-entity-id="case_' +
                          idx +
                          '" data-entity-label="' +
                          esc(c.case) +
                          '" style="--card-accent:' +
                          cc +
                          (isCur ? ';background:var(--tm-surface);border-color:var(--tm-bd-hi)' : '') +
                          '">' +
                          '  <div class="tm-card-head">' +
                          '    <span class="tm-card-title">' +
                          esc(c.case) +
                          '</span>' +
                          '    <span class="tm-badge" style="border-color:' +
                          cc +
                          ';color:' +
                          cc +
                          '">' +
                          esc(c.status) +
                          '</span>' +
                          '  </div>' +
                          '</div>'
                      );
                  })
                  .join('') +
              '</div>'
            : '';

        const bodyHtml =
            metaRow +
            sec('STAKES & PARTIES', stakesInner, '', color) +
            sec('COURTROOM SUMMONS', summonedInner, '', '#ffd84a') +
            (docketList ? sec('2026 AI COURT DOCKET', docketList, '', '#4ff0ff') : '');

        return {
            label: title,
            color: color,
            sig: ['case', id, summonedRaw.length, hearingTheme].join('|'),
            html: bodyHtml,
        };
    }

    function renderCommodity(id, entity) {
        const rawC =
            typeof PortZone !== 'undefined' && Array.isArray(PortZone.COMMODITIES)
                ? PortZone.COMMODITIES.find((c) => c && c.id === id)
                : null;
        const liveP = typeof PortZone !== 'undefined' && PortZone.prices ? PortZone.prices[id] : null;
        if (!entity && !rawC) return null;

        const name = (entity && (entity.name || entity.title)) || (rawC && rawC.name) || id;
        const unit = (entity && entity.unit) || (rawC && rawC.unit) || 'unit';
        const cat = String((entity && entity.category) || (rawC && rawC.category) || 'supply').toUpperCase();
        const desc = (entity && entity.desc) || (rawC && rawC.desc) || '';
        const price =
            isNum(entity && entity.price)
                ? entity.price
                : liveP && isNum(liveP.price)
                  ? liveP.price
                  : null;
        const pct =
            isNum(entity && entity.changePct)
                ? entity.changePct
                : liveP && isNum(liveP.change_pct)
                  ? liveP.change_pct
                  : null;
        const status = (entity && entity.status) || (liveP && liveP.supply_status) || 'TRACKED';
        const color = pct != null && pct < 0 ? '#ff4a5e' : '#4ade80';

        const priceStr =
            price == null
                ? '—'
                : price >= 1000000
                  ? '$' + (price / 1000000).toFixed(2) + 'M'
                  : price >= 1000
                    ? '$' + Math.round(price).toLocaleString()
                    : '$' + price.toFixed(price < 10 ? 2 : 0);

        const bodyHtml =
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
            '  <span class="tm-badge" style="border-color:' +
            color +
            ';color:' +
            color +
            '">' +
            esc(String(status).toUpperCase()) +
            '</span>' +
            '  <span class="tm-badge">' +
            esc(cat) +
            '</span>' +
            '</div>' +
            (desc ? '<p style="margin:0 0 10px;font-size:11px;line-height:1.5;color:var(--tm-ink-2)">' + esc(desc) + '</p>' : '') +
            '<div class="tm-kv-grid">' +
            '  <div class="tm-kv"><span>SPOT PRICE</span><b style="color:var(--tm-gold)">' +
            esc(priceStr) +
            ' <span style="font-size:9px;color:var(--tm-ink-3)">/' +
            esc(unit) +
            '</span></b></div>' +
            '  <div class="tm-kv"><span>CHANGE</span><b class="' +
            (pct == null ? 'tm-flat' : pct >= 0 ? 'tm-up' : 'tm-down') +
            '">' +
            (pct == null ? '—' : (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%') +
            '</b></div>' +
            '  <div class="tm-kv"><span>CATEGORY</span><b>' +
            esc(cat) +
            '</b></div>' +
            '</div>' +
            '<div style="margin-top:12px"><button type="button" class="tm-btn tm-btn-sm tm-btn-primary" data-view="markets">OPEN [3] MARKETS EXCHANGE &rsaquo;</button></div>';

        return {
            label: name,
            color: color,
            sig: ['commodity', id, price, pct].join('|'),
            html: bodyHtml,
        };
    }

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // DRAWER CONTROLLER
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    Terminal.Detail = {
        _open: false,
        _expanded: false,
        _stack: [],
        _state: {},
        _lastSig: '',
        _els: {},

        init() {
            this._ensureMounted();
        },

        _getShell() {
            return document.getElementById('terminal-shell') || document;
        },

        _ensureMounted() {
            const root = this._getShell();
            const backdrop = root.querySelector('.tm-drawer-backdrop');
            const drawer = root.querySelector('.tm-drawer');
            this._els.backdrop = backdrop;
            this._els.drawer = drawer;

            if (backdrop && !backdrop.dataset.tmDetailBound) {
                backdrop.dataset.tmDetailBound = '1';
                backdrop.addEventListener('click', (e) => {
                    if (e.target === backdrop) this.close();
                });
            }

            if (drawer && !drawer.dataset.tmDetailBound) {
                drawer.dataset.tmDetailBound = '1';
                drawer.addEventListener('click', (e) => {
                    if (e.target.closest('[data-detail-close]')) {
                        this.close();
                        return;
                    }
                    if (e.target.closest('[data-detail-expand]')) {
                        this._expanded = !this._expanded;
                        drawer.classList.toggle('expanded', this._expanded);
                        this._syncHeadButtons();
                        return;
                    }
                    if (e.target.closest('[data-detail-watch]')) {
                        const cur = this.getCurrent();
                        if (cur && typeof Terminal.toggleWatch === 'function') {
                            Terminal.toggleWatch(cur);
                            this._syncHeadButtons();
                        }
                        return;
                    }
                    if (e.target.closest('[data-detail-compare]')) {
                        const cur = this.getCurrent();
                        if (cur && cur.kind === 'model' && typeof Terminal.toggleCompare === 'function') {
                            Terminal.toggleCompare(cur.id);
                            this._syncHeadButtons();
                        }
                        return;
                    }
                    const crumb = e.target.closest('[data-crumb-idx]');
                    if (crumb) {
                        const idx = parseInt(crumb.getAttribute('data-crumb-idx'), 10);
                        if (!isNaN(idx) && idx >= 0 && idx < this._stack.length - 1) {
                            this._stack = this._stack.slice(0, idx + 1);
                            this._resetViewState();
                            this._lastSig = '';
                            this._renderCurrent(true);
                        }
                        return;
                    }
                    if (e.target.closest('[data-detail-back]')) {
                        if (this._stack.length > 1) {
                            this._stack.pop();
                            this._resetViewState();
                            this._lastSig = '';
                            this._renderCurrent(true);
                        }
                        return;
                    }
                    const labSort = e.target.closest('[data-lab-sort]');
                    if (labSort) {
                        const col = labSort.getAttribute('data-lab-sort');
                        if (this._state.labSortBy === col) {
                            this._state.labSortDir = this._state.labSortDir === 'desc' ? 'asc' : 'desc';
                        } else {
                            this._state.labSortBy = col;
                            this._state.labSortDir = col === 'name' || col === 'cost' ? 'asc' : 'desc';
                        }
                        this._lastSig = '';
                        this._renderCurrent(false);
                        return;
                    }
                    const bGroup = e.target.closest('[data-detail-bgroup]');
                    if (bGroup) {
                        this._state.benchGroup = bGroup.getAttribute('data-detail-bgroup') || 'ALL';
                        this._lastSig = '';
                        this._renderCurrent(false);
                        return;
                    }
                    if (e.target.closest('[data-detail-toggle-unscored]')) {
                        this._state.showUnscored = !this._state.showUnscored;
                        this._lastSig = '';
                        this._renderCurrent(false);
                        return;
                    }
                });

                drawer.addEventListener('input', (e) => {
                    const inp = e.target.closest('[data-detail-lab-filter]');
                    if (inp) {
                        this._state.labFilter = inp.value;
                        const selStart = inp.selectionStart;
                        this._lastSig = '';
                        this._renderCurrent(false);
                        const restored = drawer.querySelector('[data-detail-lab-filter]');
                        if (restored) {
                            try {
                                restored.focus();
                                if (selStart != null) restored.setSelectionRange(selStart, selStart);
                            } catch (err) {}
                        }
                    }
                });
            }
        },

        _resetViewState() {
            this._state = {
                labSortBy: 'frontier',
                labSortDir: 'desc',
                labFilter: '',
                benchGroup: 'ALL',
                showUnscored: false,
            };
        },

        open(kindOrObj, id) {
            this._ensureMounted();
            const ref =
                typeof kindOrObj === 'object' && kindOrObj
                    ? {
                          kind: String(kindOrObj.kind || '').toLowerCase(),
                          id: String(kindOrObj.id || ''),
                          label: kindOrObj.label || '',
                      }
                    : { kind: String(kindOrObj || '').toLowerCase(), id: String(id || ''), label: '' };

            if (!ref.kind || !ref.id) return;

            if (!this._open) {
                this._stack = [ref];
                this._resetViewState();
            } else {
                const top = this._stack[this._stack.length - 1];
                if (top && top.kind === ref.kind && top.id === ref.id) {
                    this.refresh();
                    return;
                }
                const existingIdx = this._stack.findIndex((s) => s.kind === ref.kind && s.id === ref.id);
                if (existingIdx >= 0) {
                    this._stack = this._stack.slice(0, existingIdx + 1);
                } else {
                    this._stack.push(ref);
                    if (this._stack.length > 8) this._stack.shift();
                }
                this._resetViewState();
            }

            this._open = true;
            this._lastSig = '';
            this._renderCurrent(true);

            if (this._els.backdrop) {
                this._els.backdrop.classList.add('open');
                this._els.backdrop.setAttribute('aria-hidden', 'false');
            }
            if (this._els.drawer) {
                this._els.drawer.classList.add('open');
                this._els.drawer.classList.toggle('expanded', this._expanded);
                this._els.drawer.setAttribute('aria-hidden', 'false');
            }
        },

        close() {
            this._open = false;
            this._stack = [];
            this._lastSig = '';
            if (this._els.backdrop) {
                this._els.backdrop.classList.remove('open');
                this._els.backdrop.setAttribute('aria-hidden', 'true');
            }
            if (this._els.drawer) {
                this._els.drawer.classList.remove('open', 'expanded');
                this._els.drawer.setAttribute('aria-hidden', 'true');
            }
        },

        isOpen() {
            return !!this._open;
        },

        getCurrent() {
            if (!this._open || !this._stack.length) return null;
            const cur = this._stack[this._stack.length - 1];
            return { kind: cur.kind, id: cur.id, label: cur.label || cur.id, color: cur.color };
        },

        refresh() {
            if (!this._open || !this._stack.length) return;
            const cur = this._stack[this._stack.length - 1];
            if (cur.kind === 'space' && this._els.drawer) {
                const nodes = this._els.drawer.querySelectorAll('[data-live-net]');
                for (let i = 0; i < nodes.length; i++) {
                    const net = nodes[i].getAttribute('data-live-net');
                    const txt = fmtCountdown(net);
                    if (nodes[i].textContent !== txt) nodes[i].textContent = txt;
                }
            }
            this._syncHeadButtons();
            this._renderCurrent(false);
        },

        _buildResult(cur) {
            const entity = getEntitySafe(cur.kind, cur.id);
            try {
                switch (cur.kind) {
                    case 'lab':
                        return renderLab(cur.id, entity, this._state);
                    case 'model':
                        return renderModel(cur.id, entity, this._state);
                    case 'country':
                        return renderCountry(cur.id, entity);
                    case 'source':
                        return renderSource(cur.id, entity);
                    case 'dc':
                        return renderDc(cur.id, entity);
                    case 'space':
                        return renderSpace(cur.id, entity);
                    case 'company':
                        return renderCompany(cur.id, entity);
                    case 'case':
                        return renderCase(cur.id, entity);
                    case 'commodity':
                        return renderCommodity(cur.id, entity);
                    default:
                        return null;
                }
            } catch (err) {
                console.warn('[Terminal.Detail] render error:', cur.kind, cur.id, err);
                return null;
            }
        },

        _renderCurrent(scrollToTop) {
            const drawer = this._els.drawer;
            if (!drawer || !this._stack.length) return;
            const cur = this._stack[this._stack.length - 1];
            const res = this._buildResult(cur);

            if (!res) {
                const fallbackHtml =
                    '<div class="tm-empty">No detailed profile found for <b>' +
                    esc(cur.kind.toUpperCase() + ': ' + cur.id) +
                    '</b>.</div>';
                this._paintShell(cur, cur.label || cur.id, '#4ff0ff', false, fallbackHtml, scrollToTop);
                return;
            }

            cur.label = res.label || cur.label || cur.id;
            cur.color = res.color || cur.color || '#4ff0ff';

            const watched = typeof Terminal.isWatched === 'function' && Terminal.isWatched(cur.kind, cur.id);
            const compared = cur.kind === 'model' && typeof Terminal.isCompared === 'function' && Terminal.isCompared(cur.id);
            const fullSig = res.sig + '|w:' + (watched ? 1 : 0) + '|c:' + (compared ? 1 : 0) + '|st:' + this._stack.length;

            if (!scrollToTop && fullSig === this._lastSig) return;
            this._lastSig = fullSig;

            this._paintShell(cur, cur.label, cur.color, !!res.crown, res.html, scrollToTop);
        },

        _paintShell(cur, title, color, crown, bodyHtml, scrollToTop) {
            const drawer = this._els.drawer;
            if (!drawer) return;

            const prevBody = drawer.querySelector('.tm-drawer-body');
            const prevScroll = prevBody && !scrollToTop ? prevBody.scrollTop : 0;

            const watched = typeof Terminal.isWatched === 'function' && Terminal.isWatched(cur.kind, cur.id);
            const compared =
                cur.kind === 'model' && typeof Terminal.isCompared === 'function' && Terminal.isCompared(cur.id);

            const col = safeCol(color, '#4ff0ff');
            const kindTag = KIND_LABELS[cur.kind] || cur.kind.toUpperCase();

            const crumbsHtml = this._stack
                .map((item, idx) => {
                    const isLast = idx === this._stack.length - 1;
                    const cLabel = item.label || item.id;
                    const sep = idx > 0 ? '<span aria-hidden="true">›</span>' : '';
                    if (isLast) {
                        return sep + '<span class="tm-crumb current">' + esc(cLabel) + '</span>';
                    }
                    return (
                        sep +
                        '<button type="button" class="tm-crumb" data-crumb-idx="' +
                        idx +
                        '">' +
                        esc(cLabel) +
                        '</button>'
                    );
                })
                .join('');

            drawer.innerHTML =
                '<div class="tm-drawer-head">' +
                '  <div class="tm-drawer-toprow">' +
                '    <nav class="tm-breadcrumbs" aria-label="Inspector history">' +
                (this._stack.length > 1
                    ? '<button type="button" class="tm-btn tm-btn-sm tm-btn-icon" data-detail-back title="Back">←</button>'
                    : '') +
                '      <span class="tm-badge" style="border-color:' +
                col +
                ';color:' +
                col +
                '">' +
                esc(kindTag) +
                '</span>' +
                crumbsHtml +
                '    </nav>' +
                '    <button type="button" class="tm-btn tm-btn-sm tm-btn-icon" data-detail-close title="Close (Esc)">✕</button>' +
                '  </div>' +
                '  <div class="tm-drawer-title-row">' +
                '    <h2 class="tm-drawer-title">' +
                '      <span class="tm-swatch" style="background:' +
                col +
                ';width:10px;height:10px"></span>' +
                '      <span>' +
                esc(title) +
                '</span>' +
                (crown ? '<span class="tm-crown" title="Apex Lab">' + CROWN_SVG + '</span>' : '') +
                '    </h2>' +
                '    <div class="tm-drawer-actions">' +
                '      <button type="button" class="tm-btn tm-btn-sm' +
                (watched ? ' tm-btn-gold' : '') +
                '" data-detail-watch title="Watchlist shortcut: W">' +
                (watched ? '★ WATCHING' : '★ WATCH') +
                '</button>' +
                (cur.kind === 'model'
                    ? '<button type="button" class="tm-btn tm-btn-sm' +
                      (compared ? ' tm-btn-primary' : '') +
                      '" data-detail-compare title="Compare in [2] FRONTIER">' +
                      (compared ? '✓ COMPARING' : '+ COMPARE') +
                      '</button>'
                    : '') +
                '      <button type="button" class="tm-btn tm-btn-sm" data-detail-expand title="Toggle expanded width">' +
                (this._expanded ? '⤡ COMPACT' : '⤢ EXPAND') +
                '</button>' +
                '    </div>' +
                '  </div>' +
                '</div>' +
                '<div class="tm-drawer-body">' +
                bodyHtml +
                '</div>';

            const newBody = drawer.querySelector('.tm-drawer-body');
            if (newBody) {
                newBody.scrollTop = scrollToTop ? 0 : prevScroll;
            }
        },

        _syncHeadButtons() {
            const drawer = this._els.drawer;
            if (!drawer || !this._stack.length) return;
            const cur = this._stack[this._stack.length - 1];

            const watchBtn = drawer.querySelector('[data-detail-watch]');
            if (watchBtn) {
                const watched = typeof Terminal.isWatched === 'function' && Terminal.isWatched(cur.kind, cur.id);
                watchBtn.classList.toggle('tm-btn-gold', watched);
                watchBtn.textContent = watched ? '★ WATCHING' : '★ WATCH';
            }

            const cmpBtn = drawer.querySelector('[data-detail-compare]');
            if (cmpBtn && cur.kind === 'model') {
                const compared = typeof Terminal.isCompared === 'function' && Terminal.isCompared(cur.id);
                cmpBtn.classList.toggle('tm-btn-primary', compared);
                cmpBtn.textContent = compared ? '✓ COMPARING' : '+ COMPARE';
            }

            const expBtn = drawer.querySelector('[data-detail-expand]');
            if (expBtn) {
                expBtn.textContent = this._expanded ? '⤡ COMPACT' : '⤢ EXPAND';
            }
        },
    };
})();
