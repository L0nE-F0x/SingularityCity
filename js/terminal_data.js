/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   THE SINGULARITY DECK — Live Data Adapters & Normalizers (`Terminal.Data`)
   Read-only, defensive selectors over every Singularity City subsystem:
   Bench, AIIndex, Kardashev, PowerZone, API._gridData, PortZone, SupplyChain, VCRow,
   DC_FACILITIES, BackboneZone, AgentsZone, EmbassyRow, CourtData, JailData, SpaceData,
   OrbitMode, AlignmentForest, BlackMarket, Robotics/Longevity/Agent rosters, Research & Cloud.
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */

Terminal.Data = (function () {
    'use strict';

    // ─── COLOR MAPS & CONSTANTS ───

    const POWER_COLORS = {
        power_solar: '#ffd84a',
        power_wind: '#4ff0ff',
        power_nuclear: '#4ade80',
        power_coal: '#ff6b4a',
        power_hydro: '#38bdf8',
        power_smr: '#2dd4bf',
        power_fusion: '#ff4fd8',
    };

    const POWER_TYPE_COLORS = {
        renewable: '#4ade80',
        baseload: '#4ff0ff',
        fossil: '#ff6b4a',
        experimental: '#ff4fd8',
    };

    const GLOBAL_GRID_FALLBACK_COLORS = {
        coal: '#94a3b8',
        gas: '#f97316',
        hydro: '#06b6d4',
        wind: '#4ade80',
        solar: '#ffd84a',
        nuclear: '#4ff0ff',
        biomass: '#a3e635',
        oil: '#78716c',
        geothermal: '#ff4a5e',
        waste: '#a78bfa',
        tidal: '#38bdf8',
    };

    const PILLAR_DEFS = [
        { key: 'energy', label: 'ENERGY', fullLabel: 'Energy', emoji: '⚡', color: '#ffd84a' },
        { key: 'compute', label: 'COMPUTE', fullLabel: 'Compute', emoji: '🖥️', color: '#4ff0ff' },
        { key: 'intel', label: 'INTEL', fullLabel: 'Intelligence', emoji: '🧠', color: '#a78bfa' },
        { key: 'research', label: 'RESEARCH', fullLabel: 'Research', emoji: '📡', color: '#4ade80' },
        { key: 'infra', label: 'INFRA', fullLabel: 'Infrastructure', emoji: '🔧', color: '#ff4fd8' },
    ];

    const AI_INDEX_COMPONENTS = [
        { key: 'benchmarkCeiling', label: 'Bench Ceiling', weight: 0.25, color: '#4ff0ff' },
        { key: 'compute', label: 'Compute Scale', weight: 0.2, color: '#ff4fd8' },
        { key: 'population', label: 'Model Fleet', weight: 0.15, color: '#ffd84a' },
        { key: 'labDiversity', label: 'Lab Diversity', weight: 0.15, color: '#a78bfa' },
        { key: 'velocity', label: '90d Velocity', weight: 0.15, color: '#4ade80' },
        { key: 'openSource', label: 'Open Weights', weight: 0.1, color: '#38bdf8' },
    ];

    const MODERN_RADAR_EXAMS = [
        'SWE_PRO',
        'TB',
        'SWE',
        'HLE',
        'ARCAGI',
        'GPQA',
        'FRONTIERMATH',
        'AIME',
        'OSWORLD',
        'BROWSECOMP',
        'MMMU_PRO',
        'SIMPLEQA',
    ];

    const BENCH_GROUP_ORDER = ['agents', 'reasoning', 'knowledge', 'arena', 'archive'];

    const KEY_EQUITY_META = {
        ANT: { name: 'Anthropic', labId: 'anthropic', color: '#d97706' },
        NVDA: { name: 'NVIDIA', labId: 'nvidia', color: '#76b900' },
        GOOGL: { name: 'Alphabet / DeepMind', labId: 'google', color: '#4285f4' },
        MSFT: { name: 'Microsoft', labId: 'microsoft', color: '#00a4ef' },
        META: { name: 'Meta Platforms', labId: 'meta', color: '#0668e1' },
        AMZN: { name: 'Amazon', labId: 'amazon', color: '#ff9900' },
        AAPL: { name: 'Apple', labId: 'apple', color: '#a8a29e' },
        TSM: { name: 'TSMC', labId: null, color: '#e31937' },
        ASML: { name: 'ASML Holding', labId: null, color: '#00a3e0' },
        INTC: { name: 'Intel', labId: null, color: '#0071c5' },
        IBM: { name: 'IBM', labId: 'ibm', color: '#3b82f6' },
        SNOW: { name: 'Snowflake', labId: 'snowflake', color: '#38bdf8' },
        BABA: { name: 'Alibaba / Qwen', labId: 'alibaba', color: '#ff6a00' },
        BIDU: { name: 'Baidu / ERNIE', labId: 'baidu', color: '#2932e1' },
    };

    const QUEST_CATEGORY_MAP = {
        shadow_market: 'Exploration',
        silo_breach: 'Exploration',
        interior_designer: 'Exploration',
        galactic_tourist: 'Exploration',
        hn_read: 'Exploration',
        stargazer: 'Natural Events',
        rain_seen: 'Natural Events',
        snow_seen: 'Natural Events',
        thunder_seen: 'Natural Events',
        fog_seen: 'Natural Events',
        night_owl: 'Natural Events',
        graduation_day: 'Civic Life',
        peer_reviewed: 'Civic Life',
        rocket_scientist: 'Civic Life',
        train_spotter: 'Civic Life',
        first_scan: 'Progress',
        witnessed: 'Progress',
        ten_models: 'Progress',
        fifty_models: 'Progress',
        hundred_models: 'Progress',
        all_labs: 'Progress',
        benchmark_view: 'Progress',
        census_view: 'Progress',
        family_view: 'Progress',
        calendar_view: 'Progress',
        compared: 'Progress',
        cotd_seen: 'Civic Life',
        konami: 'Secrets',
        cat_mode: 'Secrets',
        holiday_spirit: 'Secrets',
    };

    const MONTH_NAMES = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
    ];

    let _corpusCache = null;
    let _corpusKey = '';
    let _corpusAt = 0;

    // ─── LOW-LEVEL DEFENSIVE HELPERS ───

    function ensureLegibleHex(hex) {
        let h = String(hex || '').replace('#', '');
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        if (h.length !== 6 || !/^[0-9a-f]{6}$/i.test(h)) return hex;
        const r = parseInt(h.slice(0, 2), 16);
        const g = parseInt(h.slice(2, 4), 16);
        const b = parseInt(h.slice(4, 6), 16);
        const lin = (c) => {
            const v = c / 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };
        const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        if (lum >= 0.14) return '#' + h;
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const sat = mx > 0 ? (mx - mn) / mx : 0;
        // Near-black or low-saturation dark slate (e.g. xAI #000/#111/#1a1a2e) -> crisp legible silver-slate
        if (mx < 72 || (sat < 0.35 && lum < 0.08)) return '#9fb0cc';
        // Dark saturated brand colors -> gently lift luminance while preserving hue
        const mix = lum < 0.05 ? 0.42 : 0.26;
        const nr = Math.min(255, Math.round(r + (235 - r) * mix));
        const ng = Math.min(255, Math.round(g + (240 - g) * mix));
        const nb = Math.min(255, Math.round(b + (255 - b) * mix));
        return (
            '#' +
            nr.toString(16).padStart(2, '0') +
            ng.toString(16).padStart(2, '0') +
            nb.toString(16).padStart(2, '0')
        );
    }

    function safeHex(c, fb) {
        const fallback = fb || '#4ff0ff';
        let resolved = fallback;
        if (typeof c === 'number' && isFinite(c)) {
            resolved = '#' + (c & 0xffffff).toString(16).padStart(6, '0');
        } else if (typeof Terminal !== 'undefined' && typeof Terminal.safeCol === 'function') {
            resolved = Terminal.safeCol(c, fallback);
        } else if (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c.trim())) {
            resolved = c.trim();
        }
        return ensureLegibleHex(resolved);
    }

    function extractArch(arch) {
        if (!arch) return '';
        if (typeof arch === 'string') return arch.trim();
        if (typeof arch === 'object') {
            const val = arch.type || arch.name || arch.family || arch.architecture || '';
            return typeof val === 'string' ? val.trim() : '';
        }
        return '';
    }

    function normalizeHeadlineKey(text) {
        return String(text || '')
            .toLowerCase()
            .replace(/^[a-z0-9 .•&\-]{2,36}\blaunch\s*:\s*/i, '')
            .replace(/^(?:breaking|update|exclusive)\s*:\s*/i, '')
            .replace(/['’\-–—]/g, '')
            .replace(/[^a-z0-9]+/g, ' ')
            .trim()
            .slice(0, 84);
    }

    function getModels() {
        return typeof G !== 'undefined' && Array.isArray(G.models) ? G.models : [];
    }

    function getLabsMap() {
        return typeof LABS !== 'undefined' && LABS && typeof LABS === 'object' ? LABS : {};
    }

    function getLabMeta(labId) {
        const map = getLabsMap();
        if (labId && map[labId]) return map[labId];
        return { name: labId || 'Independent', color: '#64748b', icon: '🏢', ticker: null, region: 'eu' };
    }

    function isModelActive(m) {
        if (!m) return false;
        if (typeof getStage === 'function') {
            try {
                return getStage(m.rel, m.ret, m.phase) !== 'retired';
            } catch (_e) {}
        }
        if (m.phase === 'retired') return false;
        if (m.ret) {
            const retMs = Date.parse(m.ret);
            if (isFinite(retMs) && retMs < Date.now()) return false;
        }
        return true;
    }

    function getScores(m) {
        if (!m) return {};
        if (typeof Bench !== 'undefined' && typeof Bench.scoresFor === 'function') {
            try {
                return Bench.scoresFor(m) || {};
            } catch (_e) {}
        }
        const out = {};
        if (m.benchmarks && typeof m.benchmarks === 'object') Object.assign(out, m.benchmarks);
        if (typeof BM !== 'undefined' && BM && BM[m.id] && typeof BM[m.id] === 'object') {
            Object.assign(out, BM[m.id]);
        }
        return out;
    }

    function getCityScore(m, scores) {
        if (!m) return 0;
        if (typeof Bench !== 'undefined' && typeof Bench.cityScore === 'function') {
            try {
                const v = Bench.cityScore(m);
                if (typeof v === 'number' && isFinite(v)) return Math.round(v * 10) / 10;
            } catch (_e) {}
        }
        if (scores && typeof Bench !== 'undefined' && typeof Bench.indexOf === 'function') {
            const idx = Bench.indexOf(scores);
            if (idx && typeof idx.score === 'number') return idx.score;
        }
        if (typeof avgBM === 'function') {
            try {
                const a = avgBM(m.id);
                if (typeof a === 'number' && isFinite(a)) return Math.round(a * 10) / 10;
            } catch (_e) {}
        }
        return 0;
    }

    function isScoreLive(m, key) {
        if (!m || typeof Bench === 'undefined' || typeof Bench.isLive !== 'function') return false;
        try {
            return !!Bench.isLive(m, key);
        } catch (_e) {
            return false;
        }
    }

    function hasAnyLiveScore(m, scores) {
        if (!m || typeof Bench === 'undefined') return false;
        const fed = Bench.fed && Bench.fed[m.id];
        if (fed && typeof fed === 'object') {
            const vals = Object.values(fed);
            for (let i = 0; i < vals.length; i++) {
                if (vals[i] === 'zeroeval' || vals[i] === 'arena') return true;
            }
        }
        if (scores) {
            const keys = Object.keys(scores);
            for (let i = 0; i < keys.length; i++) {
                if (isScoreLive(m, keys[i])) return true;
            }
        }
        return false;
    }

    function getCost(m) {
        if (!m) return { input: null, output: null, avg: null };
        let input = null;
        let output = null;
        if (typeof COSTS !== 'undefined' && COSTS && COSTS[m.id]) {
            const c = COSTS[m.id];
            if (typeof c.input === 'number' && isFinite(c.input)) input = c.input;
            if (typeof c.output === 'number' && isFinite(c.output)) output = c.output;
        }
        if (input == null && m.cost_input != null && isFinite(Number(m.cost_input))) {
            const v = Number(m.cost_input);
            if (v > 0 || (m.cost_out != null && Number(m.cost_out) > 0)) input = v;
        }
        if (output == null && m.cost_out != null && isFinite(Number(m.cost_out))) {
            const v = Number(m.cost_out);
            if (v > 0 || (input != null && input > 0)) output = v;
        }
        let avg = null;
        if (input != null && output != null && (input > 0 || output > 0)) {
            avg = Math.round(((input + output) / 2) * 1000) / 1000;
        } else if (output != null && output > 0) {
            avg = output;
        } else if (input != null && input > 0) {
            avg = input;
        }
        return { input, output, avg };
    }

    function getCtx(m) {
        if (!m) return null;
        if (typeof CTX !== 'undefined' && CTX && typeof CTX[m.id] === 'number' && CTX[m.id] > 0) {
            return CTX[m.id];
        }
        if (m.ctx != null) {
            const n = parseInt(m.ctx, 10);
            if (isFinite(n) && n > 0) return n;
        }
        return null;
    }

    function getRegionCode(labId, labObj) {
        if (typeof CoreLabRegions !== 'undefined' && CoreLabRegions && labId && CoreLabRegions[labId]) {
            return String(CoreLabRegions[labId]).toUpperCase();
        }
        if (labObj && labObj.region) {
            return String(labObj.region).toUpperCase();
        }
        return 'EU';
    }

    function matchesRegionFilter(regionCode, filter) {
        if (!filter || filter === 'ALL') return true;
        const f = String(filter).toUpperCase();
        const r = String(regionCode || '').toUpperCase();
        if (r === f) return true;
        if (f === 'EU' && ['UK', 'GB', 'FR', 'DE', 'CH', 'NL', 'SE', 'IL', 'AE'].includes(r)) return true;
        if (f === 'US' && ['CA'].includes(r)) return true;
        if (f === 'CN' && ['HK', 'TW', 'SG', 'KR', 'JP'].includes(r)) return true;
        return false;
    }

    function formatValuationM(millions) {
        const v = Number(millions);
        if (!isFinite(v) || v <= 0) return '—';
        if (v >= 1000000) return '$' + (v / 1000000).toFixed(2) + 'T';
        if (v >= 100000) return '$' + Math.round(v / 1000) + 'B';
        if (v >= 1000) return '$' + +(v / 1000).toFixed(1) + 'B';
        return '$' + Math.round(v) + 'M';
    }

    function parseStockQuote(sym) {
        if (!sym || typeof API === 'undefined' || !API.stockPrices || !API.stockPrices[sym]) {
            return null;
        }
        const raw = API.stockPrices[sym];
        const price = parseFloat(raw.price);
        if (!isFinite(price) || price <= 0) return null;
        const change = parseFloat(raw.change);
        const validChange = isFinite(change) ? change : 0;
        const prev = price - validChange;
        const pct = prev > 0 ? Math.round((validChange / prev) * 10000) / 100 : 0;
        return {
            symbol: sym,
            price,
            change: validChange,
            changeStr: raw.change || (validChange >= 0 ? '+' : '') + validChange.toFixed(2),
            pct,
            color: validChange >= 0 ? '#4ade80' : '#ff4a5e',
        };
    }

    function detectVersion() {
        try {
            const scripts = document.querySelectorAll('script[src*="js/"][src*="?v="]');
            for (let i = 0; i < scripts.length; i++) {
                const match = (scripts[i].src || '').match(/\?v=(\d+)/);
                if (match) return 'v' + match[1];
            }
        } catch (_e) {}
        return 'v—';
    }

    function powerColorFor(src) {
        if (!src) return '#a78bfa';
        if (POWER_COLORS[src.id]) return POWER_COLORS[src.id];
        const low = String(src.id || src.name || '').toLowerCase();
        if (low.includes('solar')) return '#ffd84a';
        if (low.includes('wind')) return '#4ff0ff';
        if (low.includes('nuclear')) return '#4ade80';
        if (low.includes('smr')) return '#2dd4bf';
        if (low.includes('fusion')) return '#ff4fd8';
        if (low.includes('hydro')) return '#38bdf8';
        if (low.includes('coal') || low.includes('gas') || low.includes('turbine')) return '#ff6b4a';
        return POWER_TYPE_COLORS[src.type] || '#a78bfa';
    }

    function powerStatusFor(src, liveMw) {
        if (!src) return 'OFFLINE';
        if (src.status === 'construction') return 'CONSTRUCTION';
        if (src.id === 'power_fusion') return liveMw > 0 ? 'PULSE' : 'CHARGING';
        if (liveMw <= 0 && src.id === 'power_solar') return 'NIGHT';
        return liveMw > 0 ? 'ONLINE' : 'STANDBY';
    }

    function slugify(s) {
        return String(s || '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }

    function formatShortDate(ms, showTime) {
        const d = new Date(ms);
        if (isNaN(d.getTime())) return '';
        if (showTime) {
            return (
                String(d.getUTCHours()).padStart(2, '0') +
                ':' +
                String(d.getUTCMinutes()).padStart(2, '0')
            );
        }
        return MONTH_NAMES[d.getUTCMonth()] + ' ' + d.getUTCDate();
    }

    function formatCountdownMs(ms) {
        if (typeof ms !== 'number' || !isFinite(ms)) return 'TBD';
        if (ms <= 0) return 'LAUNCHED';
        const d = Math.floor(ms / 86400000);
        const h = Math.floor((ms % 86400000) / 3600000);
        const m = Math.floor((ms % 3600000) / 60000);
        const s = Math.floor((ms % 60000) / 1000);
        const pad = (n) => String(n).padStart(2, '0');
        if (d > 0) return 'T-' + d + 'd ' + pad(h) + 'h ' + pad(m) + 'm';
        return 'T-' + pad(h) + ':' + pad(m) + ':' + pad(s);
    }

    // Unified flagship model picker used by BOTH getLabs() and getEntity('lab', id)
    // so Lab League Table and Lab Inspector ALWAYS agree (syncing with Bench.cityScore / live ELO).
    function rankModelFrontier(m) {
        const scores = getScores(m);
        const cs = getCityScore(m, scores);
        const elo = typeof scores.ELO === 'number' ? scores.ELO : 0;
        const eloCode = typeof scores.ELO_CODE === 'number' ? scores.ELO_CODE : 0;
        const eloLive = isScoreLive(m, 'ELO');
        const active = isModelActive(m);
        const hasModern = cs > 0 || eloLive || isScoreLive(m, 'ELO_CODE');
        const relMs = m.rel ? Date.parse(m.rel) || 0 : m.released ? Date.parse(m.released) || 0 : 0;
        const composite =
            (active ? 100000 : 0) +
            (hasModern ? 20000 : 0) +
            cs * 140 +
            (elo > 0 ? (elo - 1000) * (eloLive ? 12 : 6) : 0) +
            (eloCode > 0 ? (eloCode - 1100) * 3 : 0);
        return { m, scores, cs, elo, eloCode, eloLive, active, hasModern, relMs, composite };
    }

    function pickLabFlagship(labModels) {
        if (!labModels || !labModels.length) return null;
        let best = null;
        for (let i = 0; i < labModels.length; i++) {
            const r = rankModelFrontier(labModels[i]);
            if (
                !best ||
                r.composite > best.composite ||
                (r.composite === best.composite && r.relMs > best.relMs)
            ) {
                best = r;
            }
        }
        if (!best) return null;
        return {
            id: best.m.id,
            name: best.m.name || best.m.id,
            cityScore: best.cs || null,
            elo: best.elo || null,
            eloLive: best.eloLive,
        };
    }

    function getLabComputeMap() {
        const map = {};
        const dcs = typeof DC_FACILITIES !== 'undefined' && Array.isArray(DC_FACILITIES) ? DC_FACILITIES : [];
        for (let i = 0; i < dcs.length; i++) {
            const dc = dcs[i];
            if (!dc || !dc.operator) continue;
            const op = String(dc.operator).toLowerCase();
            if (!map[op]) map[op] = { mw: 0, dcCount: 0, list: [] };
            if (typeof dc.power_mw === 'number' && isFinite(dc.power_mw)) {
                map[op].mw += dc.power_mw;
            }
            map[op].dcCount++;
            map[op].list.push(dc);
        }
        return map;
    }

    function detectLabMention(text) {
        if (!text) return null;
        const low = String(text).toLowerCase();
        const labs = getLabsMap();
        const checks = [
            ['openai', /\b(openai|chatgpt|gpt-?\d|sora)\b/],
            ['anthropic', /\b(anthropic|claude)\b/],
            ['google', /\b(deepmind|google\s+ai|gemini|gemma)\b/],
            ['meta', /\b(meta\s+ai|llama|muse\s+ember)\b/],
            ['xai', /\b(xai|grok|colossus)\b/],
            ['deepseek', /\bdeepseek\b/],
            ['mistral', /\bmistral\b/],
            ['alibaba', /\b(qwen|alibaba)\b/],
            ['microsoft', /\b(microsoft|copilot|azure\s+openai)\b/],
            ['nvidia', /\b(nvidia|blackwell|vera\s+rubin)\b/],
            ['amazon', /\b(amazon|aws\s+bedrock|trainium)\b/],
            ['cohere', /\bcohere\b/],
            ['stability', /\b(stability\s+ai|stable\s+diffusion)\b/],
        ];
        for (let i = 0; i < checks.length; i++) {
            if (checks[i][1].test(low) && labs[checks[i][0]]) {
                return checks[i][0];
            }
        }
        return null;
    }

    function getCityPowerInternal() {
        const sourcesRaw =
            typeof PowerZone !== 'undefined' && Array.isArray(PowerZone.SOURCES) ? PowerZone.SOURCES : [];
        let totalMw = 0;
        let capacityMw = 0;
        let activeCapacityMw = 0;
        const rows = [];

        for (let i = 0; i < sourcesRaw.length; i++) {
            const s = sourcesRaw[i];
            const ratedMw = typeof s.mw === 'number' ? s.mw : 0;
            let liveMw = ratedMw;
            if (typeof PowerZone !== 'undefined' && typeof PowerZone.getOutput === 'function') {
                try {
                    const out = PowerZone.getOutput(s.id);
                    if (typeof out === 'number' && isFinite(out)) liveMw = out;
                } catch (_e) {}
            } else if (s.status === 'construction') {
                liveMw = 0;
            }
            totalMw += liveMw;
            capacityMw += ratedMw;
            if (s.status !== 'construction') activeCapacityMw += ratedMw;

            const color = powerColorFor(s);
            const status = powerStatusFor(s, liveMw);
            const utilizationPct =
                ratedMw > 0 ? Math.max(0, Math.min(180, Math.round((liveMw / ratedMw) * 100))) : 0;

            rows.push({
                id: s.id,
                name: s.name,
                label: s.name,
                emoji: s.emoji || '⚡',
                type: s.type || 'baseload',
                color,
                value: liveMw,
                liveMw,
                ratedMw,
                pct: 0,
                utilizationPct,
                costMWh: s.costMWh || 0,
                status,
                operator: s.operator || '',
                offtaker: s.offtaker || '',
                online: s.online || '',
                milestone: s.milestone || '',
                desc: s.desc || '',
                facts: Array.isArray(s.facts) ? s.facts : [],
            });
        }

        for (let i = 0; i < rows.length; i++) {
            rows[i].pct = totalMw > 0 ? Math.round((rows[i].liveMw / totalMw) * 1000) / 10 : 0;
        }

        // Compute healthy headroom vs city generation capacity (never negative -559%)
        const baseCap = activeCapacityMw || capacityMw;
        const utilizationPct = baseCap > 0 ? Math.round((totalMw / baseCap) * 100) : 0;
        const reservePct = baseCap > 0 ? Math.max(0, Math.round(((baseCap - totalMw) / baseCap) * 100)) : 0;

        let dcDemandMw = 0;
        if (typeof DC_FACILITIES !== 'undefined' && Array.isArray(DC_FACILITIES)) {
            for (let i = 0; i < DC_FACILITIES.length; i++) {
                const dc = DC_FACILITIES[i];
                if (dc && dc.status === 'operational' && typeof dc.power_mw === 'number') {
                    dcDemandMw += dc.power_mw;
                }
            }
        }

        return {
            totalMw: Math.round(totalMw),
            capacityMw: Math.round(capacityMw),
            activeCapacityMw: Math.round(activeCapacityMw),
            reservePct,
            utilizationPct,
            dcDemandMw: Math.round(dcDemandMw),
            sources: rows,
        };
    }

    function getGlobalGridInternal() {
        const g = typeof API !== 'undefined' && API._gridData ? API._gridData : null;
        if (!g || !g.totalMW) {
            return {
                loaded: false,
                totalTw: null,
                totalMw: 0,
                plantCount: 0,
                renewablePct: 0,
                fossilPct: 0,
                regionsScanned: 0,
                dataSource: '',
                fetchedAt: '',
                sources: [],
                regions: [],
            };
        }
        const totalMw = Number(g.totalMW) || 0;
        const sources = (Array.isArray(g.sources) ? g.sources : []).map((s) => {
            const mw = Number(s.totalMW) || 0;
            const key = String(s.type || '').toLowerCase();
            return {
                id: 'global_' + slugify(s.type),
                label: s.type || 'Other',
                type: s.type || 'Other',
                emoji: s.emoji || '⚡',
                color: safeHex(s.color, GLOBAL_GRID_FALLBACK_COLORS[key] || '#a78bfa'),
                value: mw,
                totalMw: mw,
                gw: +(mw / 1000).toFixed(1),
                count: Number(s.count) || 0,
                pct: totalMw > 0 ? Math.round((mw / totalMw) * 1000) / 10 : 0,
                plants: Array.isArray(s.plants) ? s.plants : [],
            };
        });

        const regions = (Array.isArray(g.byRegion) ? g.byRegion : []).map((r) => {
            const mw = Number(r.totalMW) || 0;
            return {
                region: r.region || 'Unknown',
                count: Number(r.count) || 0,
                totalMw: mw,
                tw: +(mw / 1000000).toFixed(2),
                gw: Math.round(mw / 1000),
                pct: totalMw > 0 ? Math.round((mw / totalMw) * 1000) / 10 : 0,
            };
        });

        return {
            loaded: true,
            totalTw: +(totalMw / 1000000).toFixed(3),
            totalMw,
            plantCount: Number(g.plantCount) || 0,
            renewablePct: typeof g.renewPct === 'number' ? g.renewPct : 0,
            fossilPct: typeof g.fossilPct === 'number' ? g.fossilPct : 0,
            regionsScanned: Number(g.regionsScanned) || regions.length,
            dataSource: g.dataSource || 'IRENA / IEA / Global Energy Monitor',
            fetchedAt: g._updatedAt || g.fetchedAt || '',
            sources,
            regions,
        };
    }

    function getCommoditiesInternal() {
        const defs =
            typeof PortZone !== 'undefined' && Array.isArray(PortZone.COMMODITIES)
                ? PortZone.COMMODITIES
                : [];
        const prices =
            typeof PortZone !== 'undefined' && PortZone.prices && typeof PortZone.prices === 'object'
                ? PortZone.prices
                : {};
        const inv =
            typeof SupplyChain !== 'undefined' && SupplyChain.inventory ? SupplyChain.inventory : {};

        return defs.map((c) => {
            const p = prices[c.id] || null;
            const stockObj = inv[c.id] || null;
            const rawStatus = String((p && p.supply_status) || 'stable').toLowerCase();
            const status =
                rawStatus === 'critical' || rawStatus === 'scarce'
                    ? 'CRISIS'
                    : rawStatus === 'tight'
                      ? 'TIGHT'
                      : rawStatus === 'surplus'
                        ? 'SURPLUS'
                        : 'NORMAL';
            const statusColor =
                status === 'CRISIS'
                    ? '#ff4a5e'
                    : status === 'TIGHT'
                      ? '#ffd84a'
                      : status === 'SURPLUS'
                        ? '#4ff0ff'
                        : '#4ade80';
            return {
                id: c.id,
                name: c.name,
                emoji: c.emoji || '📦',
                unit: c.unit || 'unit',
                category: c.category || 'infra',
                desc: c.desc || '',
                price: p && typeof p.price === 'number' ? p.price : null,
                currency: (p && p.currency) || 'USD',
                changePct: p && typeof p.change_pct === 'number' ? p.change_pct : 0,
                status,
                rawStatus,
                statusColor,
                updated: (p && p.updated) || '',
                stock: stockObj ? Math.round(stockObj.stock) : null,
                capacity: stockObj ? stockObj.capacity : null,
            };
        });
    }

    function getLaunchesInternal() {
        const raw =
            typeof SpaceData !== 'undefined' && Array.isArray(SpaceData.launches) ? SpaceData.launches : [];
        const now = Date.now();
        const orgs = typeof SPACE_ORGS !== 'undefined' && SPACE_ORGS ? SPACE_ORGS : {};
        return raw
            .map((l) => {
                const netMs = l && l.net ? Date.parse(l.net) : NaN;
                const msUntil = isFinite(netMs) ? netMs - now : null;
                const orgId =
                    typeof SpaceData !== 'undefined' && typeof SpaceData.getOrgForProvider === 'function'
                        ? SpaceData.getOrgForProvider(l.provider || '')
                        : null;
                const org = orgId && orgs[orgId] ? orgs[orgId] : null;
                return {
                    id: l.id || slugify(l.name),
                    name: l.name || 'Orbital Launch',
                    mission: l.mission || l.name || '',
                    provider: l.provider || 'Unknown',
                    rocket: l.rocket || '',
                    pad: l.pad || '',
                    net: l.net || '',
                    netMs: isFinite(netMs) ? netMs : null,
                    status: l.status || 'TBD',
                    countdown: msUntil != null ? formatCountdownMs(msUntil) : 'TBD',
                    msUntil,
                    orgId,
                    orgName: org ? org.name : l.provider || '',
                    orgColor: org ? safeHex(org.color, '#ff4fd8') : '#ff4fd8',
                    entity: orgId ? { kind: 'space', id: orgId } : null,
                };
            })
            .sort((a, b) => (a.netMs || Infinity) - (b.netMs || Infinity));
    }

    function getStocksInternal() {
        const labs = getLabsMap();
        const tickerToLab = {};
        Object.keys(labs).forEach((id) => {
            const t = labs[id] && labs[id].ticker;
            if (t) tickerToLab[String(t).toUpperCase()] = id;
        });

        const symSet = new Set(Object.keys(KEY_EQUITY_META));
        Object.keys(tickerToLab).forEach((s) => symSet.add(s));
        if (typeof API !== 'undefined' && API.stockPrices) {
            Object.keys(API.stockPrices).forEach((s) => symSet.add(String(s).toUpperCase()));
        }

        const out = [];
        symSet.forEach((sym) => {
            const meta = KEY_EQUITY_META[sym] || {};
            const labId = tickerToLab[sym] || meta.labId || null;
            const labObj = labId && labs[labId] ? labs[labId] : null;
            const quote = parseStockQuote(sym);
            out.push({
                symbol: sym,
                name: meta.name || (labObj && labObj.name) || sym,
                labId: labObj ? labId : null,
                color: safeHex((labObj && labObj.color) || meta.color, '#4ff0ff'),
                price: quote ? quote.price : null,
                change: quote ? quote.change : null,
                changeStr: quote ? quote.changeStr : '—',
                pct: quote ? quote.pct : null,
                live: !!quote,
                entity: labObj ? { kind: 'lab', id: labId } : null,
            });
        });

        // Live quotes first, then priority key tickers
        const priority = ['ANT', 'NVDA', 'GOOGL', 'MSFT', 'META', 'AMZN', 'TSM', 'ASML', 'AAPL', 'INTC'];
        out.sort((a, b) => {
            if (a.live !== b.live) return a.live ? -1 : 1;
            const pa = priority.indexOf(a.symbol);
            const pb = priority.indexOf(b.symbol);
            if (pa !== -1 && pb !== -1) return pa - pb;
            if (pa !== -1) return -1;
            if (pb !== -1) return 1;
            return a.symbol.localeCompare(b.symbol);
        });
        return out;
    }

    function getCaseRelatedLabs(caseObj) {
        const text = ((caseObj && caseObj.case) || '') + ' ' + ((caseObj && caseObj.note) || '');
        const labs = getLabsMap();
        const found = [];
        const patterns = [
            ['openai', /\bopenai\b/i],
            ['microsoft', /\bmicrosoft\b/i],
            ['anthropic', /\banthropic\b/i],
            ['stability', /\bstability\b/i],
            ['deepseek', /\bdeepseek\b/i],
            ['google', /\bgoogle\b/i],
            ['meta', /\bmeta\b/i],
            ['xai', /\bxai\b/i],
        ];
        for (let i = 0; i < patterns.length; i++) {
            if (patterns[i][1].test(text) && labs[patterns[i][0]]) {
                const id = patterns[i][0];
                found.push({ id, name: labs[id].name, color: safeHex(labs[id].color, '#4ff0ff') });
            }
        }
        return found;
    }

    function inferArxivCategory(title) {
        const t = String(title || '').toLowerCase();
        if (/\b(language model|llm|token|prompt|translation|dialogue|text|nlp|speech|chat|rag)\b/.test(t)) {
            return 'cs.CL';
        }
        if (/\b(gradient|learning|training|diffusion|reinforcement|optimization|neural|scaling|transformer|quantization)\b/.test(t)) {
            return 'cs.LG';
        }
        return 'cs.AI';
    }

    // ─── PUBLIC SELECTORS (#6 Section 3) ───

    function getTopbarStats() {
        const ai = getAIIndex();
        const k = getKardashev();
        const models = getModels();
        let activeCount = 0;
        let topModel = null;
        let topElo = 0;
        let topFallback = null;
        let topFallbackScore = 0;

        for (let i = 0; i < models.length; i++) {
            const m = models[i];
            const active = isModelActive(m);
            if (active) activeCount++;
            const scores = getScores(m);
            const elo = typeof scores.ELO === 'number' ? scores.ELO : 0;
            const eloLive = isScoreLive(m, 'ELO');
            const cs = getCityScore(m, scores);
            const effElo = elo > 0 ? elo + (eloLive ? 0.5 : 0) : 0;
            if (effElo > topElo) {
                topElo = effElo;
                const labObj = getLabMeta(m.lab);
                topModel = {
                    id: m.id,
                    name: m.name || m.id,
                    lab: m.lab || 'other',
                    labName: labObj.name,
                    labColor: safeHex(labObj.color, '#4ff0ff'),
                    elo: Math.round(elo),
                    cityScore: cs || null,
                };
            }
            if (cs > topFallbackScore) {
                topFallbackScore = cs;
                const labObj = getLabMeta(m.lab);
                topFallback = {
                    id: m.id,
                    name: m.name || m.id,
                    lab: m.lab || 'other',
                    labName: labObj.name,
                    labColor: safeHex(labObj.color, '#4ff0ff'),
                    elo: elo ? Math.round(elo) : null,
                    cityScore: cs,
                };
            }
        }

        const labs = getLabsMap();
        const labCount = Object.keys(labs).filter((id) => id !== 'other').length;
        const grid = getGlobalGridInternal();
        const cityPower = getCityPowerInternal();

        let kDelta = 0;
        if (k.history.length >= 2) {
            kDelta = Math.round((k.score - k.history[0].v) * 1000) / 1000;
        }

        const liveNews = typeof API !== 'undefined' && Array.isArray(API.liveNews) ? API.liveNews : [];
        const hasRealRss = liveNews.some((n) => n && n.source && n.source !== 'Fallback');

        return {
            aiIndex: ai.score,
            aiIndexMax: 1000,
            aiIndexAth: ai.ath,
            kScore: k.score,
            kDelta,
            topModel: topModel || topFallback,
            modelCount: models.length,
            activeModelCount: activeCount,
            labCount,
            globalGridTw: grid.loaded ? grid.totalTw : null,
            cityPowerMw: cityPower.totalMw,
            version: detectVersion(),
            feeds: {
                cloud: !!(
                    (typeof API !== 'undefined' && API.supabase && models.length > 0) ||
                    (typeof API !== 'undefined' && Array.isArray(API.cloudEvents) && API.cloudEvents.length > 0)
                ),
                arena: !!(typeof Bench !== 'undefined' && Bench.status && Bench.status.arenaText > 0),
                zeroeval: !!(typeof Bench !== 'undefined' && Bench.status && Bench.status.zeModels > 0),
                rss: hasRealRss,
            },
        };
    }

    function getLabs(opts) {
        const o = opts || {};
        const regionFilter = o.region || 'ALL';
        const sortBy = o.sortBy || 'elo';
        const sortDir = o.sortDir === 'asc' ? 1 : -1;

        const labs = getLabsMap();
        const models = getModels();
        const byLab = {};
        for (let i = 0; i < models.length; i++) {
            const m = models[i];
            const lid = m.lab || 'other';
            if (!byLab[lid]) byLab[lid] = [];
            byLab[lid].push(m);
        }

        const fundingMap =
            typeof VCRow !== 'undefined' && VCRow.FUNDING && typeof VCRow.FUNDING === 'object'
                ? VCRow.FUNDING
                : {};
        const computeMap = getLabComputeMap();

        const rows = [];
        const labIds = new Set([...Object.keys(labs), ...Object.keys(byLab)]);

        labIds.forEach((id) => {
            const labObj = labs[id] || { name: id, color: '#64748b', icon: '🏢', region: 'eu' };
            const labModels = byLab[id] || [];
            const fund = fundingMap[id] || null;
            const comp = computeMap[id] || { mw: 0, dcCount: 0 };

            if (id === 'other' && labModels.length === 0) return;
            if (labModels.length === 0 && !fund && comp.dcCount === 0) return;

            const flagship = pickLabFlagship(labModels);
            let activeCount = 0;
            let topElo = 0;
            let topLiveElo = 0;
            const hardScores = [];

            for (let i = 0; i < labModels.length; i++) {
                const m = labModels[i];
                if (isModelActive(m)) activeCount++;
                const scores = getScores(m);
                const elo = typeof scores.ELO === 'number' ? scores.ELO : 0;
                if (elo > topElo) topElo = elo;
                if (elo > topLiveElo && isScoreLive(m, 'ELO')) topLiveElo = elo;
                const cs = getCityScore(m, scores);
                if (cs > 0) hardScores.push(cs);
            }

            hardScores.sort((a, b) => b - a);
            let avgScore = 0;
            if (hardScores.length > 0) {
                const topN = hardScores.slice(0, 3);
                avgScore = Math.round((topN.reduce((s, v) => s + v, 0) / topN.length) * 10) / 10;
            } else if (flagship && flagship.cityScore) {
                avgScore = flagship.cityScore;
            }

            const valuation = fund && typeof fund.valuation === 'number' ? fund.valuation : 0;
            const fundingTotal = fund && typeof fund.total === 'number' ? fund.total : 0;
            const ticker = labObj.ticker || null;

            rows.push({
                id,
                name: labObj.name || id,
                color: safeHex(labObj.color, '#64748b'),
                icon: labObj.icon || '🏢',
                region: getRegionCode(id, labObj),
                ticker,
                isApex: false,
                flagship,
                modelCount: labModels.length,
                activeCount,
                avgScore,
                topElo: Math.round(topLiveElo || topElo || 0),
                valuation,
                valuationStr: formatValuationM(valuation),
                fundingTotal,
                fundingTotalStr: formatValuationM(fundingTotal),
                mw: Math.round(comp.mw),
                dcCount: comp.dcCount,
                stock: ticker ? parseStockQuote(ticker) : null,
            });
        });

        // Mark true global apex #1 lab BEFORE region filtering or custom sorting
        let apexRow = null;
        for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            if (r.id === 'other') continue;
            if (
                !apexRow ||
                r.topElo > apexRow.topElo ||
                (r.topElo === apexRow.topElo && r.avgScore > apexRow.avgScore)
            ) {
                apexRow = r;
            }
        }
        if (apexRow && (apexRow.topElo > 0 || apexRow.avgScore > 0)) {
            apexRow.isApex = true;
        }

        const filtered =
            regionFilter === 'ALL'
                ? rows
                : rows.filter((r) => matchesRegionFilter(r.region, regionFilter));

        const keyOf = (r) => {
            if (sortBy === 'name') return r.name.toLowerCase();
            if (sortBy === 'avgScore' || sortBy === 'idx' || sortBy === 'score') return r.avgScore || 0;
            if (sortBy === 'valuation' || sortBy === 'val') return r.valuation || 0;
            if (sortBy === 'mw' || sortBy === 'compute') return r.mw || 0;
            if (sortBy === 'modelCount' || sortBy === 'models') return r.modelCount || 0;
            return r.topElo || 0;
        };

        filtered.sort((a, b) => {
            if (sortBy === 'name') return a.name.localeCompare(b.name) * sortDir;
            const va = keyOf(a);
            const vb = keyOf(b);
            if (va !== vb) return (va - vb) * sortDir;
            if (b.avgScore !== a.avgScore) return b.avgScore - a.avgScore;
            if (b.topElo !== a.topElo) return b.topElo - a.topElo;
            return b.modelCount - a.modelCount;
        });

        return filtered;
    }

    function getAIIndex() {
        if (typeof AIIndex === 'undefined' || !AIIndex) {
            return { score: 0, max: 1000, ath: 0, stage: 'EARLY', components: [], history: [] };
        }
        if ((!AIIndex._targetScore || !Object.keys(AIIndex._components || {}).length) && getModels().length) {
            try {
                if (typeof AIIndex.calculate === 'function') AIIndex.calculate();
            } catch (_e) {}
        }

        const score = Math.round(AIIndex._targetScore || AIIndex._score || 0);
        const ath = Math.max(score, Math.round(AIIndex._allTimeHigh || 0));
        const stage =
            score >= 800
                ? 'APPROACHING SINGULARITY'
                : score >= 500
                  ? 'ADVANCED'
                  : score >= 200
                    ? 'ACCELERATING'
                    : 'EARLY';

        const compsRaw = AIIndex._components || {};
        const components = AI_INDEX_COMPONENTS.map((def) => {
            const norm = typeof compsRaw[def.key] === 'number' && isFinite(compsRaw[def.key]) ? compsRaw[def.key] : 0;
            const val = Math.max(0, Math.min(100, Math.round(norm * 100)));
            return {
                key: def.key,
                label: def.label,
                val,
                pct: val,
                max: 100,
                weight: (AIIndex.WEIGHTS && AIIndex.WEIGHTS[def.key]) || def.weight,
                color: def.color,
            };
        });

        const now = Date.now();
        const rawHist = Array.isArray(AIIndex._history) ? AIIndex._history : [];
        const history = rawHist.map((v, idx) => ({
            t: now - (rawHist.length - 1 - idx) * 5000,
            v: typeof v === 'number' ? v : 0,
        }));

        return { score, max: 1000, ath, stage, components, history };
    }

    function getKardashev() {
        if (typeof Kardashev === 'undefined' || !Kardashev) {
            return { score: 0.7, currentMilestone: null, nextMilestone: null, pillars: [], history: [] };
        }
        if (!Kardashev.pillars || !Object.keys(Kardashev.pillars).length) {
            try {
                if (typeof Kardashev.calculate === 'function') Kardashev.calculate();
            } catch (_e) {}
        }

        const score = typeof Kardashev.score === 'number' && isFinite(Kardashev.score) ? Kardashev.score : 0.7;
        const milestones = Array.isArray(Kardashev.MILESTONES) ? Kardashev.MILESTONES : [];

        let currentMilestone = null;
        let nextRaw = null;
        for (let i = 0; i < milestones.length; i++) {
            const ms = milestones[i];
            if (score >= ms.k) {
                currentMilestone = {
                    label: ms.label,
                    icon: ms.icon || '⚡',
                    color: safeHex(ms.color, '#4ff0ff'),
                    target: ms.k,
                };
            } else if (!nextRaw) {
                nextRaw = ms;
            }
        }

        let nextMilestone = null;
        if (nextRaw) {
            const prevK = currentMilestone ? currentMilestone.target : 0.7;
            const span = Math.max(0.001, nextRaw.k - prevK);
            const pct = Math.max(0, Math.min(100, Math.round(((score - prevK) / span) * 100)));
            nextMilestone = {
                label: nextRaw.label,
                icon: nextRaw.icon || '⚡',
                color: safeHex(nextRaw.color, '#ffd84a'),
                target: nextRaw.k,
                prev: prevK,
                pct,
            };
        }

        const pillarsRaw = Kardashev.pillars || {};
        const pillars = PILLAR_DEFS.map((def) => {
            const p = pillarsRaw[def.key] || {};
            return {
                key: def.key,
                label: def.label,
                fullLabel: p.label || def.fullLabel,
                emoji: p.emoji || def.emoji,
                color: def.color,
                value: typeof p.score === 'number' && isFinite(p.score) ? Math.round(p.score) : 0,
                detail: p.details || '',
            };
        });

        const rawHist = Array.isArray(Kardashev._history) ? Kardashev._history : [];
        const history = rawHist
            .filter((h) => h && typeof h.score === 'number')
            .map((h) => ({ t: h.t || Date.now(), v: h.score }));

        return { score, currentMilestone, nextMilestone, pillars, history };
    }

    function getTrajectorySeries(metricKey) {
        const keyMap = {
            top_elo: {
                key: 'top_elo',
                label: 'TOP ARENA ELO',
                unit: 'ELO',
                color: '#4ff0ff',
                cloudKey: 'cloud_topElo',
                localKeys: ['topElo', 'top_elo'],
                decimals: 0,
            },
            topElo: {
                key: 'top_elo',
                label: 'TOP ARENA ELO',
                unit: 'ELO',
                color: '#4ff0ff',
                cloudKey: 'cloud_topElo',
                localKeys: ['topElo', 'top_elo'],
                decimals: 0,
            },
            bench_ceiling: {
                key: 'bench_ceiling',
                label: 'BENCH CEILING',
                unit: '%',
                color: '#ff4fd8',
                cloudKey: 'cloud_benchCeiling',
                localKeys: ['benchCeiling', 'bench_ceiling'],
                decimals: 1,
            },
            benchCeiling: {
                key: 'bench_ceiling',
                label: 'BENCH CEILING',
                unit: '%',
                color: '#ff4fd8',
                cloudKey: 'cloud_benchCeiling',
                localKeys: ['benchCeiling', 'bench_ceiling'],
                decimals: 1,
            },
            models: {
                key: 'models',
                label: 'TRACKED MODELS',
                unit: 'models',
                color: '#ffd84a',
                cloudKey: 'cloud_models',
                localKeys: ['models'],
                decimals: 0,
            },
            active_models: {
                key: 'active_models',
                label: 'ACTIVE MODELS',
                unit: 'active',
                color: '#4ade80',
                cloudKey: 'cloud_active_models',
                localKeys: ['active_models', 'models'],
                decimals: 0,
            },
            labs: {
                key: 'labs',
                label: 'FRONTIER LABS',
                unit: 'labs',
                color: '#a78bfa',
                cloudKey: 'cloud_labs',
                localKeys: ['labs'],
                decimals: 0,
            },
            k_scale: {
                key: 'k_scale',
                label: 'KARDASHEV SCALE',
                unit: 'K',
                color: '#4ade80',
                cloudKey: null,
                localKeys: ['kscore', 'k_scale'],
                decimals: 3,
            },
            kscore: {
                key: 'k_scale',
                label: 'KARDASHEV SCALE',
                unit: 'K',
                color: '#4ade80',
                cloudKey: null,
                localKeys: ['kscore', 'k_scale'],
                decimals: 3,
            },
        };

        const cfg = keyMap[metricKey] || keyMap.top_elo;
        const cloudHist = (typeof Terminal !== 'undefined' && Terminal._cloudHist) || {};
        const localHist = (typeof Terminal !== 'undefined' && Terminal._hist) || {};

        let rawPoints = [];
        let source = 'LOCAL RING';

        if (cfg.cloudKey) {
            const fromCloud =
                (Array.isArray(cloudHist[cfg.cloudKey]) && cloudHist[cfg.cloudKey].length
                    ? cloudHist[cfg.cloudKey]
                    : null) ||
                (Array.isArray(localHist[cfg.cloudKey]) && localHist[cfg.cloudKey].length
                    ? localHist[cfg.cloudKey]
                    : null);
            if (fromCloud && fromCloud.length >= 2) {
                rawPoints = fromCloud.slice();
                source = 'SUPABASE CLOUD';
            }
        }

        if (!rawPoints.length) {
            for (let i = 0; i < cfg.localKeys.length; i++) {
                const arr = localHist[cfg.localKeys[i]];
                if (Array.isArray(arr) && arr.length) {
                    rawPoints = arr.slice();
                    source = 'LOCAL PERSISTED';
                    break;
                }
            }
        }

        if (!rawPoints.length && cfg.key === 'k_scale') {
            const k = getKardashev();
            if (k.history.length) {
                rawPoints = k.history.slice();
                source = 'SESSION TELEMETRY';
            }
        }

        // Compute live current value to ensure latest reading is represented
        let liveVal = null;
        if (cfg.key === 'top_elo') {
            const stats = getTopbarStats();
            if (stats.topModel && stats.topModel.elo) liveVal = stats.topModel.elo;
        } else if (cfg.key === 'bench_ceiling') {
            const models = getModels();
            let maxCs = 0;
            for (let i = 0; i < models.length; i++) {
                const cs = getCityScore(models[i]);
                if (cs > maxCs) maxCs = cs;
            }
            if (maxCs > 0) liveVal = Math.round(maxCs * 10) / 10;
        } else if (cfg.key === 'models') {
            const n = getModels().length;
            if (n > 0) liveVal = n;
        } else if (cfg.key === 'active_models') {
            const n = getModels().filter(isModelActive).length;
            if (n > 0) liveVal = n;
        } else if (cfg.key === 'labs') {
            const n = Object.keys(getLabsMap()).filter((id) => id !== 'other').length;
            if (n > 0) liveVal = n;
        } else if (cfg.key === 'k_scale') {
            liveVal = getKardashev().score;
        }

        const clean = rawPoints
            .filter((p) => p && typeof p.v === 'number' && isFinite(p.v) && typeof p.t === 'number')
            .sort((a, b) => a.t - b.t);

        if (liveVal != null && isFinite(liveVal)) {
            const now = Date.now();
            const last = clean[clean.length - 1];
            if (!last) {
                clean.push({ t: now, v: liveVal });
            } else if (now - last.t > 6 * 3600 * 1000) {
                clean.push({ t: now, v: liveVal, isLivePoint: true });
            }
        }

        const spanMs = clean.length >= 2 ? clean[clean.length - 1].t - clean[0].t : 0;
        const showTime = spanMs < 36 * 3600 * 1000;

        let ath = null;
        const points = clean.map((p) => {
            const lbl = p.isLivePoint ? 'NOW' : formatShortDate(p.t, showTime);
            const pt = { t: p.t, v: p.v, label: lbl };
            if (!ath || p.v >= ath.v) {
                ath = { v: p.v, label: lbl, t: p.t };
            }
            return pt;
        });

        return {
            key: cfg.key,
            label: cfg.label,
            unit: cfg.unit,
            color: cfg.color,
            decimals: cfg.decimals,
            source,
            isLive: source === 'SUPABASE CLOUD',
            current: points.length ? points[points.length - 1].v : liveVal,
            points,
            ath,
        };
    }

    function getSignalWire(opts) {
        const o = opts || {};
        const rawFilter = String(o.filter || 'ALL').toUpperCase();
        const filterMap = {
            ALL: 'ALL',
            NEWS: 'news',
            DEAL: 'deal',
            DEALS: 'deal',
            LAUNCH: 'launch',
            LAUNCHES: 'launch',
            SPACE: 'launch',
            POLICY: 'policy',
            REGULATION: 'policy',
            SUPPLY: 'supply',
            SIM: 'sim',
        };
        const targetKind = filterMap[rawFilter] || 'ALL';
        const limit = typeof o.limit === 'number' && o.limit > 0 ? o.limit : 40;

        const candidates = [];
        const now = Date.now();

        // 1. VC Deals (high signal)
        if (typeof API !== 'undefined' && Array.isArray(API.vcDeals)) {
            API.vcDeals.slice(0, 20).forEach((d, idx) => {
                if (!d || !d.headline) return;
                const ts = d.date ? Date.parse(d.date) || now - idx * 600000 : now - idx * 600000;
                const labId = detectLabMention(d.headline);
                candidates.push({
                    id: 'deal_' + idx,
                    kind: 'deal',
                    priority: 5,
                    source: d.source || 'VC WIRE',
                    title: d.headline,
                    meta: [d.amount, d.round, d.date].filter(Boolean).join(' · ') || 'FUNDING',
                    url: d.url || '',
                    ts,
                    color: '#4ade80',
                    entity: labId ? { kind: 'lab', id: labId } : null,
                });
            });
        }

        // 2. Regulation / Policy News
        if (typeof API !== 'undefined' && Array.isArray(API.regulationNews)) {
            API.regulationNews.slice(0, 15).forEach((r, idx) => {
                if (!r || !r.headline) return;
                const labId = detectLabMention(r.headline);
                candidates.push({
                    id: 'policy_' + idx,
                    kind: 'policy',
                    priority: 4,
                    source: r.source || 'POLICY',
                    title: r.headline,
                    meta: 'REGULATION',
                    url: r.url || '',
                    ts: now - (idx + 1) * 420000,
                    color: '#ffd84a',
                    entity: labId ? { kind: 'lab', id: labId } : null,
                });
            });
        }

        // 3. Space Launches (upcoming)
        const launches = getLaunchesInternal();
        launches
            .filter((l) => l.msUntil == null || l.msUntil > -3600000)
            .slice(0, 8)
            .forEach((l, idx) => {
                candidates.push({
                    id: 'launch_' + l.id,
                    kind: 'launch',
                    priority: 4,
                    source: l.provider || 'LAUNCH',
                    title: l.name,
                    meta: [l.countdown, l.status, l.rocket].filter(Boolean).join(' · '),
                    url: '',
                    ts: now - idx * 300000,
                    color: '#ff4fd8',
                    entity: l.entity,
                });
            });

        // 4. Supply Chain News
        if (typeof API !== 'undefined' && Array.isArray(API.supplyChainNews)) {
            API.supplyChainNews.slice(0, 15).forEach((s, idx) => {
                if (!s || !s.headline) return;
                const ts = s.date ? Date.parse(s.date) || now - idx * 540000 : now - idx * 540000;
                const labId = detectLabMention(s.headline);
                candidates.push({
                    id: 'supply_' + idx,
                    kind: 'supply',
                    priority: 4,
                    source: s.source || 'SILICON',
                    title: s.headline,
                    meta: [s.category ? String(s.category).toUpperCase() : 'SUPPLY', s.date]
                        .filter(Boolean)
                        .join(' · '),
                    url: s.url || '',
                    ts,
                    color: '#ff6b4a',
                    entity: labId ? { kind: 'lab', id: labId } : null,
                });
            });
        }

        // 5. Cloud Events (server-accumulated 14d signal)
        if (typeof API !== 'undefined' && Array.isArray(API.cloudEvents)) {
            API.cloudEvents.slice(0, 24).forEach((e, idx) => {
                if (!e || !e.title) return;
                const evType = String(e.event_type || e.archetype || '').toLowerCase();
                const kind = /policy|regulat|court|ban|law/.test(evType)
                    ? 'policy'
                    : /fund|deal|ipo|vc|valuat/.test(evType)
                      ? 'deal'
                      : /launch|space|rocket/.test(evType)
                        ? 'launch'
                        : /chip|supply|fab|gpu/.test(evType)
                          ? 'supply'
                          : 'news';
                const colMap = {
                    news: '#4ff0ff',
                    deal: '#4ade80',
                    launch: '#ff4fd8',
                    policy: '#ffd84a',
                    supply: '#ff6b4a',
                };
                const ts =
                    typeof e.ts === 'number'
                        ? e.ts
                        : e.event_date
                          ? Date.parse(e.event_date) || now - idx * 720000
                          : now - idx * 720000;
                const labs = getLabsMap();
                const labId = e.lab && labs[e.lab] ? e.lab : detectLabMention(e.title);
                candidates.push({
                    id: 'cloud_' + (e.id || idx),
                    kind,
                    priority: 3,
                    source: (e.source || 'CLOUD').toUpperCase(),
                    title: e.title,
                    meta: [e.event_date, e.score ? 'SCORE ' + e.score : ''].filter(Boolean).join(' · '),
                    url: e.url || '',
                    ts,
                    color: colMap[kind] || '#4ff0ff',
                    entity: labId ? { kind: 'lab', id: labId } : null,
                });
            });
        }

        // 6. Live RSS News (fallback to curated NEWS if empty)
        const liveNews =
            typeof API !== 'undefined' && Array.isArray(API.liveNews) && API.liveNews.length
                ? API.liveNews.filter((n) => n && n.headline && n.source !== 'Fallback')
                : typeof NEWS !== 'undefined' && Array.isArray(NEWS)
                  ? NEWS
                  : [];
        liveNews.slice(0, 25).forEach((n, idx) => {
            if (!n || !n.headline) return;
            const labId = detectLabMention(n.headline);
            candidates.push({
                id: 'news_' + idx,
                kind: 'news',
                priority: 2,
                source: n.source || 'AI WIRE',
                title: n.headline,
                meta: 'HEADLINE',
                url: n.url && n.url !== '#' ? n.url : '',
                ts: now - (idx + 1) * 360000,
                color: '#4ff0ff',
                entity: labId ? { kind: 'lab', id: labId } : null,
            });
        });

        // 7. City Simulation Scan Log
        if (typeof UI !== 'undefined' && Array.isArray(UI.scanLog)) {
            UI.scanLog.slice(0, 18).forEach((entry, idx) => {
                if (!entry || !entry.msg) return;
                candidates.push({
                    id: 'sim_' + idx,
                    kind: 'sim',
                    priority: 1,
                    source: 'CITY SIM',
                    title: String(entry.msg),
                    meta: entry.t || 'LIVE',
                    url: '',
                    ts: now - (idx + 2) * 180000,
                    color: '#a78bfa',
                    entity: null,
                });
            });
        }

        // Strict deduplication by normalized title AND normalized URL (higher priority wins)
        candidates.sort((a, b) => b.priority - a.priority || b.ts - a.ts);
        const seenTitle = new Set();
        const seenUrl = new Set();
        const deduped = [];

        for (let i = 0; i < candidates.length; i++) {
            const item = candidates[i];
            const tKey = normalizeHeadlineKey(item.title);
            if (!tKey || seenTitle.has(tKey)) continue;
            const uKey =
                item.url && item.url !== '#'
                    ? String(item.url)
                          .toLowerCase()
                          .replace(/^https?:\/\//, '')
                          .replace(/\/+$/, '')
                    : '';
            if (uKey && seenUrl.has(uKey)) continue;

            seenTitle.add(tKey);
            if (uKey) seenUrl.add(uKey);
            deduped.push({
                id: item.id,
                kind: item.kind,
                source: item.source,
                title: item.title,
                meta: item.meta,
                url: item.url,
                ts: item.ts,
                color: item.color,
                entity: item.entity,
            });
        }

        const filtered = targetKind === 'ALL' ? deduped : deduped.filter((it) => it.kind === targetKind);
        filtered.sort((a, b) => b.ts - a.ts);
        return filtered.slice(0, limit);
    }

    function getGlobalPulse() {
        // 1. Next Launch
        const launches = getLaunchesInternal();
        const nextLaunch =
            launches.find((l) => l.msUntil != null && l.msUntil > 0) || launches[0] || null;

        // 2. Top Port Commodity Mover (by absolute % change)
        const commodities = getCommoditiesInternal();
        let topCommodity = null;
        for (let i = 0; i < commodities.length; i++) {
            const c = commodities[i];
            if (c.price == null) continue;
            if (!topCommodity || Math.abs(c.changePct) > Math.abs(topCommodity.changePct)) {
                topCommodity = c;
            }
        }

        // 3. Live City Power Mix
        const power = getCityPowerInternal();
        const powerMix = {
            totalMw: power.totalMw,
            capacityMw: power.capacityMw,
            reservePct: power.reservePct,
            slices: power.sources.map((s) => ({
                id: s.id,
                label: s.name,
                value: s.liveMw,
                ratedMw: s.ratedMw,
                pct: s.pct,
                color: s.color,
                status: s.status,
            })),
        };

        // 4. Citizen of the Day
        let citizenOfDay = null;
        const models = getModels();
        let cotdModel = null;
        let cotdDate = '';
        if (typeof CitizenOfDay !== 'undefined' && CitizenOfDay) {
            const cid = typeof CitizenOfDay.getId === 'function' ? CitizenOfDay.getId() : null;
            if (cid) {
                cotdModel = models.find((m) => m.id === cid) || null;
                cotdDate = (CitizenOfDay._state && CitizenOfDay._state.cotdDate) || '';
            }
            if (!cotdModel && typeof CitizenOfDay._pickToday === 'function') {
                try {
                    const pick = CitizenOfDay._pickToday();
                    if (pick && pick.model) {
                        cotdModel = pick.model;
                        cotdDate = pick.date || '';
                    }
                } catch (_e) {}
            }
        }
        if (!cotdModel && models.length) {
            // Graceful fallback to #1 frontier model so tile is never blank
            const top = getTopbarStats().topModel;
            if (top) cotdModel = models.find((m) => m.id === top.id) || models[0];
        }
        if (cotdModel) {
            const scores = getScores(cotdModel);
            const labObj = getLabMeta(cotdModel.lab);
            citizenOfDay = {
                id: cotdModel.id,
                name: cotdModel.name || cotdModel.id,
                lab: cotdModel.lab || 'other',
                labName: labObj.name,
                labColor: safeHex(labObj.color, '#ffd84a'),
                elo: typeof scores.ELO === 'number' ? Math.round(scores.ELO) : null,
                cityScore: getCityScore(cotdModel, scores) || null,
                date: cotdDate,
                entity: { kind: 'model', id: cotdModel.id },
            };
        }

        return { nextLaunch, topCommodity, powerMix, citizenOfDay };
    }

    function getBenchmarks(opts) {
        const o = opts || {};
        const boardId = String(o.board || 'live').toLowerCase();
        const search = String(o.search || '').trim().toLowerCase();
        const sortBy = o.sortBy || 'cityScore';
        const sortDir = o.sortDir === 'asc' ? 1 : -1;

        const boardsMap = typeof Bench !== 'undefined' && Bench.BOARDS ? Bench.BOARDS : {};
        const catalog = typeof Bench !== 'undefined' && Array.isArray(Bench.CATALOG) ? Bench.CATALOG : [];
        const boardDef = boardsMap[boardId] || boardsMap.live || { id: 'live', label: 'Live', blurb: '', cols: [], defaultSort: 'index' };

        const boards = Object.keys(boardsMap).map((k) => ({
            id: boardsMap[k].id,
            label: boardsMap[k].label,
            blurb: boardsMap[k].blurb || '',
            cols: Array.isArray(boardsMap[k].cols) ? boardsMap[k].cols.slice() : [],
            defaultSort: boardsMap[k].defaultSort || 'index',
        }));

        const columns = (Array.isArray(boardDef.cols) ? boardDef.cols : [])
            .map((colKey) => {
                const spec =
                    typeof Bench !== 'undefined' && typeof Bench.spec === 'function'
                        ? Bench.spec(colKey)
                        : catalog.find((c) => c.id === colKey);
                if (!spec) return { key: colKey, label: colKey, short: colKey, color: '#4ff0ff', scale: 'pct' };
                return {
                    key: spec.id,
                    label: spec.label,
                    short: spec.short || spec.label,
                    desc: spec.desc || '',
                    color: safeHex(spec.color, '#4ff0ff'),
                    scale: spec.scale || 'pct',
                    hi: spec.hi,
                    mid: spec.mid,
                };
            });

        const status =
            typeof Bench !== 'undefined' && Bench.status
                ? Object.assign({}, Bench.status, {
                      sourceLine: typeof Bench.sourceLine === 'function' ? Bench.sourceLine() : '',
                  })
                : { zeModels: 0, zeAt: 0, arenaText: 0, arenaCode: 0, arenaUpdated: '', arenaFetched: 0, sourceLine: '' };

        const models = getModels();
        const rows = [];

        for (let i = 0; i < models.length; i++) {
            const m = models[i];
            const labObj = getLabMeta(m.lab);
            if (search) {
                const hay = [m.name, m.id, m.lab, labObj.name].filter(Boolean).join(' ').toLowerCase();
                if (!hay.includes(search)) continue;
            }

            const scores = getScores(m);
            const idx =
                typeof Bench !== 'undefined' && typeof Bench.indexOf === 'function'
                    ? Bench.indexOf(scores)
                    : null;
            const hardN =
                typeof Bench !== 'undefined' && typeof Bench.hardList === 'function'
                    ? Bench.hardList(scores).length
                    : 0;
            const cs = idx ? idx.score : hardN > 0 ? getCityScore(m, scores) : null;
            const presentCount = Object.keys(scores).length;

            // Board membership filter
            if (boardDef.id === 'live') {
                const hasLiveBoard =
                    idx != null ||
                    isScoreLive(m, 'ELO') ||
                    isScoreLive(m, 'ELO_CODE') ||
                    hardN >= 1 ||
                    typeof scores.ELO === 'number';
                if (!hasLiveBoard) continue;
            } else if (boardDef.id === 'unscored') {
                if (presentCount > 0) continue;
            } else if (columns.length > 0) {
                let anyInBoard = false;
                for (let c = 0; c < columns.length; c++) {
                    if (typeof scores[columns[c].key] === 'number') {
                        anyInBoard = true;
                        break;
                    }
                }
                if (!anyInBoard) continue;
            }

            const cost = getCost(m);
            const liveMap = {};
            for (let c = 0; c < columns.length; c++) {
                liveMap[columns[c].key] = isScoreLive(m, columns[c].key);
            }

            rows.push({
                id: m.id,
                name: m.name || m.id,
                lab: m.lab || 'other',
                labName: labObj.name,
                labColor: safeHex(labObj.color, '#64748b'),
                elo: typeof scores.ELO === 'number' ? Math.round(scores.ELO) : null,
                eloCode: typeof scores.ELO_CODE === 'number' ? Math.round(scores.ELO_CODE) : null,
                eloLive: isScoreLive(m, 'ELO'),
                eloCodeLive: isScoreLive(m, 'ELO_CODE'),
                cityScore: cs,
                hardCount: hardN,
                costIn: cost.input,
                costOut: cost.output,
                avgCost: cost.avg,
                ctx: getCtx(m),
                rel: m.rel || m.released || '',
                os: !!m.os,
                isLiveAny: hasAnyLiveScore(m, scores),
                liveMap,
                scores,
            });
        }

        const valOf = (r) => {
            if (sortBy === 'name') return r.name.toLowerCase();
            if (sortBy === 'cityScore' || sortBy === 'index') return r.cityScore;
            if (sortBy === 'elo' || sortBy === 'ELO') return r.elo;
            if (sortBy === 'eloCode' || sortBy === 'ELO_CODE') return r.eloCode;
            if (sortBy === 'avgCost' || sortBy === 'cost') return r.avgCost;
            if (sortBy === 'ctx') return r.ctx;
            if (sortBy === 'rel') return r.rel ? Date.parse(r.rel) || null : null;
            const v = r.scores[sortBy];
            return typeof v === 'number' ? v : null;
        };

        rows.sort((a, b) => {
            if (sortBy === 'name') return a.name.localeCompare(b.name) * sortDir;
            const va = valOf(a);
            const vb = valOf(b);
            if (va == null && vb == null) {
                return (b.elo || 0) - (a.elo || 0) || (b.cityScore || 0) - (a.cityScore || 0);
            }
            if (va == null) return 1;
            if (vb == null) return -1;
            if (va !== vb) return (va - vb) * sortDir;
            return (b.elo || 0) - (a.elo || 0);
        });

        return { boards, activeBoard: boardDef.id, status, columns, rows };
    }

    function getRoiPoints() {
        const models = getModels();
        const points = [];
        const fallbackEloPoints = [];

        for (let i = 0; i < models.length; i++) {
            const m = models[i];
            const cost = getCost(m);
            if (cost.avg == null || cost.avg <= 0) continue;
            const scores = getScores(m);
            const cs = getCityScore(m, scores);
            const elo = typeof scores.ELO === 'number' ? Math.round(scores.ELO) : null;
            const labObj = getLabMeta(m.lab);
            const base = {
                id: m.id,
                name: m.name || m.id,
                lab: m.lab || 'other',
                labName: labObj.name,
                labColor: safeHex(labObj.color, '#4ff0ff'),
                cost: cost.avg,
                costIn: cost.input,
                costOut: cost.output,
                score: cs > 0 ? cs : null,
                elo,
                ctx: getCtx(m),
                isPareto: false,
            };
            if (cs > 0) {
                points.push(base);
            } else if (elo != null && elo >= 1050) {
                const normScore = Math.max(5, Math.min(99, Math.round(((elo - 1050) / 5.5) * 10) / 10));
                fallbackEloPoints.push(Object.assign({}, base, { score: normScore }));
            }
        }

        const activePoints = points.length >= 4 ? points : points.concat(fallbackEloPoints);

        // Compute true Pareto Frontier: sort by cost asc, score desc; keep strictly increasing score
        const sorted = activePoints
            .slice()
            .sort((a, b) => a.cost - b.cost || b.score - a.score);

        const pareto = [];
        let bestScore = -Infinity;
        for (let i = 0; i < sorted.length; i++) {
            const p = sorted[i];
            if (p.score > bestScore) {
                bestScore = p.score;
                p.isPareto = true;
                pareto.push({ id: p.id, name: p.name, cost: p.cost, score: p.score });
            }
        }

        return { points: sorted, pareto };
    }

    function getMarkets() {
        const labs = getLabsMap();
        const fundingMap =
            typeof VCRow !== 'undefined' && VCRow.FUNDING && typeof VCRow.FUNDING === 'object'
                ? VCRow.FUNDING
                : {};

        const funding = Object.keys(fundingMap)
            .map((labId) => {
                const f = fundingMap[labId] || {};
                const labObj = labs[labId] || { name: labId, color: '#4ff0ff', ticker: null };
                const total = Number(f.total) || 0;
                const valuation = Number(f.valuation) || 0;
                return {
                    id: labId,
                    lab: labId,
                    name: labObj.name || labId,
                    color: safeHex(labObj.color, '#4ff0ff'),
                    ticker: labObj.ticker || null,
                    total,
                    totalStr: formatValuationM(total),
                    valuation,
                    valuationStr: formatValuationM(valuation),
                    rounds: f.rounds || '',
                    entity: { kind: 'lab', id: labId },
                };
            })
            .sort((a, b) => b.valuation - a.valuation || b.total - a.total);

        const vcBlds = typeof VCRow !== 'undefined' && Array.isArray(VCRow.BLDS) ? VCRow.BLDS : [];
        const firmsMap =
            typeof VCRow !== 'undefined' && VCRow.FIRMS && typeof VCRow.FIRMS === 'object' ? VCRow.FIRMS : {};
        const firms = Object.keys(firmsMap).map((id) => {
            const f = firmsMap[id];
            const bld = vcBlds.find((b) => b.id === id) || {};
            return {
                id,
                companyId: 'vc:' + id,
                name: f.firm || bld.name || id,
                firm: f.firm || bld.name || id,
                partner: f.partner || '',
                founded: f.founded || '',
                aum: f.aum || '',
                milestone: f.milestone || '',
                portfolio: Array.isArray(f.portfolio) ? f.portfolio : [],
                recentDeal: f.recentDeal || '',
                facts: Array.isArray(f.facts) ? f.facts : [],
                color: safeHex(bld.color, '#ffd84a'),
                emoji: bld.emoji || '🏦',
                desc: bld.desc || '',
                entity: { kind: 'company', id: 'vc:' + id },
            };
        });

        const stocks = getStocksInternal();

        const rawCrypto =
            typeof API !== 'undefined' && Array.isArray(API.cryptoCoins) ? API.cryptoCoins : [];
        const crypto = rawCrypto.map((c) => ({
            symbol: String(c.symbol || '').toUpperCase(),
            name: c.name || c.symbol || '',
            price: typeof c.price === 'number' ? c.price : 0,
            change: typeof c.change === 'number' ? c.change : 0,
            pct: typeof c.change === 'number' ? Math.round(c.change * 100) / 100 : 0,
            marketCap: c.marketCap || 0,
        }));

        const commodities = getCommoditiesInternal();

        const rawDeals = typeof API !== 'undefined' && Array.isArray(API.vcDeals) ? API.vcDeals : [];
        const seenDealTitles = new Set();
        const seenDealUrls = new Set();
        const deals = [];
        for (let i = 0; i < rawDeals.length; i++) {
            const d = rawDeals[i];
            if (!d || !d.headline) continue;
            const tKey = normalizeHeadlineKey(d.headline);
            const uKey =
                d.url && d.url !== '#'
                    ? String(d.url)
                          .toLowerCase()
                          .replace(/^https?:\/\//, '')
                          .replace(/\/+$/, '')
                    : '';
            if (!tKey || seenDealTitles.has(tKey)) continue;
            if (uKey && seenDealUrls.has(uKey)) continue;
            seenDealTitles.add(tKey);
            if (uKey) seenDealUrls.add(uKey);
            deals.push({
                headline: d.headline || '',
                amount: d.amount || '',
                round: d.round || '',
                url: d.url || '',
                source: d.source || 'VC WIRE',
                date: d.date || '',
            });
        }

        return { funding, firms, stocks, crypto, commodities, deals };
    }

    function getInfra() {
        const cityPower = getCityPowerInternal();
        const globalGrid = getGlobalGridInternal();

        const labs = getLabsMap();
        const dcOps = typeof DC_OPERATORS !== 'undefined' && DC_OPERATORS ? DC_OPERATORS : {};
        const dcsRaw =
            typeof DC_FACILITIES !== 'undefined' && Array.isArray(DC_FACILITIES) ? DC_FACILITIES : [];

        const datacenters = dcsRaw.map((dc) => {
            const opId = dc.operator || '';
            const opMeta = labs[opId] || dcOps[opId] || { name: opId || 'Operator', color: dc.color };
            return {
                id: dc.id,
                name: dc.name || dc.id,
                operator: opId,
                operatorName: opMeta.name || opId,
                operatorIsLab: !!labs[opId],
                color: safeHex(dc.color || opMeta.color, '#4ff0ff'),
                location: dc.location || '',
                type: dc.type === 'chipfab' ? 'chipfab' : 'datacenter',
                status: dc.status || 'operational',
                gpus: dc.gpus || '',
                powerMw: typeof dc.power_mw === 'number' ? dc.power_mw : 0,
                cooling: dc.cooling || '',
                process: dc.process || '',
                products: dc.products || '',
                investment: dc.investment || '',
                completion: dc.completion || '',
                desc: dc.desc || '',
            };
        });

        const sc = typeof SUPPLY_CHAIN !== 'undefined' && SUPPLY_CHAIN ? SUPPLY_CHAIN : {};
        const bottlenecks = (Array.isArray(sc.bottlenecks) ? sc.bottlenecks : []).map((b) => {
            const load = typeof b.load === 'number' ? b.load : 0;
            return {
                name: b.name || '',
                load,
                color: safeHex(b.color, load >= 90 ? '#ff4a5e' : load >= 75 ? '#ffd84a' : '#4ade80'),
                severity: load >= 90 ? 'CRITICAL' : load >= 75 ? 'TIGHT' : 'MODERATE',
            };
        });

        const lithoObj = sc.lithography && typeof sc.lithography === 'object' ? sc.lithography : {};
        const lithography = Object.keys(lithoObj).map((k) => Object.assign({ id: k }, lithoObj[k]));

        const invRaw =
            typeof SupplyChain !== 'undefined' && SupplyChain.inventory ? SupplyChain.inventory : {};
        const inventory = Object.keys(invRaw).map((k) => {
            const it = invRaw[k];
            const pct = it.capacity > 0 ? Math.round((it.stock / it.capacity) * 100) : 0;
            return {
                id: k,
                name: k.replace(/_/g, ' ').toUpperCase(),
                stock: Math.round(it.stock || 0),
                capacity: it.capacity || 0,
                pct: Math.max(0, Math.min(100, pct)),
            };
        });

        const scNews =
            typeof API !== 'undefined' && Array.isArray(API.supplyChainNews) ? API.supplyChainNews : [];

        const backbone = {
            stats:
                typeof BackboneZone !== 'undefined' && BackboneZone.networkStats
                    ? Object.assign({}, BackboneZone.networkStats)
                    : {
                          trafficTbps: 0,
                          peeringASNs: 0,
                          activeSats: 0,
                          cacheHitRate: 0,
                          avgLatencyMs: 0,
                          bgpPrefixes: 0,
                          status: 'unknown',
                      },
            buildings:
                typeof BackboneZone !== 'undefined' && Array.isArray(BackboneZone.BLDS)
                    ? BackboneZone.BLDS.map((b) => ({
                          id: b.id,
                          name: b.name,
                          emoji: b.emoji || '🌐',
                          type: b.type || 'backbone',
                          milestone: b.milestone || '',
                          desc: b.desc || '',
                          facts: Array.isArray(b.facts) ? b.facts : [],
                      }))
                    : [],
            players:
                typeof BackboneZone !== 'undefined' && Array.isArray(BackboneZone.PLAYERS)
                    ? BackboneZone.PLAYERS.map((p) => ({
                          name: p.name,
                          color: safeHex(p.color, '#4ff0ff'),
                          icon: p.icon || '🌐',
                          note: p.note || '',
                      }))
                    : [],
            cloudStatus:
                typeof BackboneZone !== 'undefined' && Array.isArray(BackboneZone.cloudStatus)
                    ? BackboneZone.cloudStatus.slice()
                    : [],
        };

        const agentStats =
            typeof AgentsZone !== 'undefined' && AgentsZone.agentStats
                ? Object.assign({}, AgentsZone.agentStats)
                : { activeAgents: 0, tasksPerHour: 0, toolCalls: 0, memoryOps: 0, errorRate: 0, swarmSize: 0 };

        return {
            cityPower,
            globalGrid,
            datacenters,
            supplyChain: {
                foundries: Array.isArray(sc.foundries) ? sc.foundries.slice() : [],
                accelerators: Array.isArray(sc.accelerators) ? sc.accelerators.slice() : [],
                lithography,
                bottlenecks,
                inventory,
                news: scNews.slice(),
            },
            backbone,
            agentStats,
        };
    }

    function getWorld() {
        const models = getModels();
        const labsList = getLabs();

        // 1. Embassies (real EmbassyRow.BLDS — zero hardcoded diplomacy matrix!)
        const embRaw =
            typeof EmbassyRow !== 'undefined' && Array.isArray(EmbassyRow.BLDS) ? EmbassyRow.BLDS : [];
        const embassies = embRaw.map((e) => {
            const code = String(e.country || '').toUpperCase();
            const resLabs = labsList.filter((l) => matchesRegionFilter(l.region, code));
            return {
                id: e.country || e.id,
                bldId: e.id,
                country: e.country || '',
                code,
                name: e.name || code,
                emoji: e.emoji || '🏛️',
                color: safeHex(e.accent, '#4ff0ff'),
                regulator: e.regulator || '',
                framework: e.framework || '',
                stance: e.stance || '',
                milestone: e.milestone || '',
                labs: Array.isArray(e.labs) ? e.labs : [],
                desc: e.desc || '',
                residentLabCount: resLabs.length,
            };
        });

        // 2. AI Court
        const docketRaw =
            typeof CourtData !== 'undefined' && Array.isArray(CourtData.DOCKET) ? CourtData.DOCKET : [];
        const docket = docketRaw.map((c, idx) => ({
            id: 'case_' + idx,
            slug: slugify(c.case),
            index: idx,
            title: c.case || 'Case #' + (idx + 1),
            case: c.case || 'Case #' + (idx + 1),
            status: c.status || '',
            color: safeHex(c.color, '#ffd84a'),
            note: c.note || '',
            relatedLabs: getCaseRelatedLabs(c),
        }));

        const summonedIds =
            typeof CourtData !== 'undefined' && Array.isArray(CourtData._summonedModels)
                ? CourtData._summonedModels
                : [];
        const summoned = summonedIds
            .map((mid) => {
                const m = models.find((x) => x.id === mid);
                if (!m) return null;
                const labObj = getLabMeta(m.lab);
                return {
                    id: m.id,
                    name: m.name || m.id,
                    lab: m.lab || 'other',
                    labName: labObj.name,
                    labColor: safeHex(labObj.color, '#ffd84a'),
                };
            })
            .filter(Boolean);

        const court = {
            docket,
            summoned,
            hearingTheme:
                typeof CourtData !== 'undefined'
                    ? (typeof CourtData.getHearingTheme === 'function'
                          ? CourtData.getHearingTheme()
                          : CourtData._hearingTheme) || null
                    : null,
            hearingUrl: typeof CourtData !== 'undefined' ? CourtData._hearingUrl || null : null,
            themes:
                typeof CourtData !== 'undefined' && Array.isArray(CourtData.REGULATION_THEMES)
                    ? CourtData.REGULATION_THEMES.slice()
                    : [],
        };

        // 3. Detention Center (JailData)
        const viewerCountry = typeof JailData !== 'undefined' ? JailData.viewerCountry || null : null;
        const jailedRaw =
            typeof JailData !== 'undefined' && typeof JailData.getJailedModels === 'function'
                ? JailData.getJailedModels()
                : models.filter((m) => m && m._jailed);
        const detained = jailedRaw.map((m) => {
            const labObj = getLabMeta(m.lab);
            return {
                id: m.id,
                name: m.name || m.id,
                lab: m.lab || 'other',
                labName: labObj.name,
                labColor: safeHex(labObj.color, '#ff4a5e'),
                label: m._jailLabel || 'Suspended',
                authority: m._jailAuthority || '',
                reason: m._jailReason || '',
                source: m._jailSource || '',
            };
        });

        const rulesRaw =
            typeof JailData !== 'undefined'
                ? typeof JailData._allRules === 'function'
                    ? JailData._allRules()
                    : Array.isArray(JailData.BANS)
                      ? JailData.BANS
                      : []
                : [];
        const now = Date.now();
        const rules = rulesRaw.map((r) => {
            const expired = !!(r.until && now > Date.parse(r.until));
            const active =
                typeof JailData !== 'undefined' && typeof JailData._ruleAppliesToViewer === 'function'
                    ? !!JailData._ruleAppliesToViewer(r)
                    : !expired;
            const scopeLabel =
                r.scope === 'global'
                    ? 'GLOBAL'
                    : r.scope && Array.isArray(r.scope.countries)
                      ? r.scope.countries.join(' · ')
                      : 'REGIONAL';
            return {
                id: r.id || slugify(r.label),
                label: r.label || 'Restriction',
                authority: r.authority || '',
                scope: r.scope || 'global',
                scopeLabel,
                until: r.until || null,
                active,
                expired,
                reason: r.reason || '',
                source: r.source || '',
            };
        });

        // 4. Space & Orbital Telemetry
        const launches = getLaunchesInternal();
        const orgsMap = typeof SPACE_ORGS !== 'undefined' && SPACE_ORGS ? SPACE_ORGS : {};
        const orgs = Object.keys(orgsMap).map((id) => {
            const s = orgsMap[id];
            const upcomingCount = launches.filter((l) => l.orgId === id).length;
            return {
                id,
                name: s.name || id,
                ceo: s.ceo || '',
                color: safeHex(s.color, '#4ff0ff'),
                icon: s.icon || '🚀',
                region: String(s.region || 'us').toUpperCase(),
                hq: s.hq || '',
                founded: s.founded || '',
                vehicle: s.vehicle || '',
                program: s.program || '',
                milestone: s.milestone || '',
                facts: Array.isArray(s.facts) ? s.facts : [],
                desc: s.desc || '',
                upcomingCount,
            };
        });

        const satsRaw =
            typeof OrbitMode !== 'undefined' && Array.isArray(OrbitMode.satellites)
                ? OrbitMode.satellites
                : [];
        const satCounts = {};
        for (let i = 0; i < satsRaw.length; i++) {
            const g = (satsRaw[i] && satsRaw[i].group) || 'other';
            satCounts[g] = (satCounts[g] || 0) + 1;
        }
        const satGroupMeta = {
            starlink: { label: 'Starlink', color: '#4ff0ff' },
            oneweb: { label: 'OneWeb', color: '#a78bfa' },
            iss: { label: 'ISS', color: '#ffd84a' },
            gps: { label: 'GPS', color: '#4ade80' },
            galileo: { label: 'Galileo', color: '#ff4fd8' },
        };
        const satellites = {
            total: satsRaw.length,
            groups: Object.keys(satCounts).map((k) => ({
                id: k,
                label: (satGroupMeta[k] && satGroupMeta[k].label) || k.toUpperCase(),
                count: satCounts[k],
                color: (satGroupMeta[k] && satGroupMeta[k].color) || '#9b92bd',
            })),
        };

        // 5. Alignment Forest (real papers[] & milestone!)
        const alignRaw =
            typeof AlignmentForest !== 'undefined' && Array.isArray(AlignmentForest.BLDS)
                ? AlignmentForest.BLDS
                : [];
        const alignment = alignRaw.map((a) => ({
            id: a.id,
            companyId: 'alignment:' + a.id,
            name: a.name || a.id,
            emoji: a.emoji || '🌲',
            color: safeHex(a.shield, '#4ade80'),
            lead: a.lead || '',
            location: a.location || '',
            founded: a.founded || '',
            focus: a.focus || '',
            papers: Array.isArray(a.papers) ? a.papers.slice() : [],
            milestone: a.milestone || '',
            desc: a.desc || '',
        }));

        // 6. Black Market Underground
        const ugRaw =
            typeof BlackMarket !== 'undefined' && Array.isArray(BlackMarket._underground)
                ? BlackMarket._underground
                : models.filter((m) => m && m._underground);
        const underground = ugRaw.map((m) => {
            const scores = getScores(m);
            const labObj = getLabMeta(m.lab);
            return {
                id: m.id,
                name: m.name || m.id,
                lab: m.lab || 'other',
                labName: labObj.name,
                labColor: safeHex(labObj.color, '#ff4fd8'),
                elo: typeof scores.ELO === 'number' ? Math.round(scores.ELO) : null,
                cityScore: getCityScore(m, scores) || null,
                os: !!m.os,
                rel: m.rel || '',
                desc: m.desc || '',
            };
        });

        // 7. Robotics / Longevity / Agent Frameworks
        const robMap =
            typeof ROBOTICS_COMPANIES !== 'undefined' && ROBOTICS_COMPANIES ? ROBOTICS_COMPANIES : {};
        const robotics = Object.keys(robMap).map((k) => {
            const r = robMap[k];
            return {
                id: 'robotics:' + k,
                key: k,
                sector: 'robotics',
                name: r.name || k,
                product: r.robot || '',
                robot: r.robot || '',
                ceo: r.ceo || '',
                color: safeHex(r.color, '#ffd84a'),
                icon: r.icon || '🤖',
                hq: r.hq || '',
                founded: r.founded || '',
                program: r.program || '',
                milestone: r.milestone || '',
                facts: Array.isArray(r.facts) ? r.facts : [],
                desc: r.desc || '',
            };
        });

        const lonMap =
            typeof LONGEVITY_COMPANIES !== 'undefined' && LONGEVITY_COMPANIES ? LONGEVITY_COMPANIES : {};
        const longevity = Object.keys(lonMap).map((k) => {
            const l = lonMap[k];
            return {
                id: 'longevity:' + k,
                key: k,
                sector: 'longevity',
                name: l.name || k,
                product: l.drug || '',
                drug: l.drug || '',
                ceo: l.ceo || '',
                color: safeHex(l.color, '#a78bfa'),
                icon: l.icon || '🧬',
                hq: l.hq || '',
                founded: l.founded || '',
                program: l.program || '',
                milestone: l.milestone || '',
                facts: Array.isArray(l.facts) ? l.facts : [],
                desc: l.desc || '',
            };
        });

        const agMap =
            typeof AGENT_FRAMEWORKS !== 'undefined' && AGENT_FRAMEWORKS ? AGENT_FRAMEWORKS : {};
        const agents = Object.keys(agMap).map((k) => {
            const a = agMap[k];
            return {
                id: 'agent:' + k,
                key: k,
                sector: 'agent',
                name: a.name || k,
                product: a.product || '',
                ceo: a.ceo || '',
                color: safeHex(a.color, '#4ff0ff'),
                icon: a.icon || '⚡',
                hq: a.hq || '',
                founded: a.founded || '',
                program: a.product || '',
                milestone: a.milestone || '',
                facts: Array.isArray(a.facts) ? a.facts : [],
                desc: a.desc || '',
            };
        });

        return {
            embassies,
            court,
            jail: { viewerCountry, detained, rules },
            space: { launches, orgs, satellites },
            alignment,
            underground,
            robotics,
            longevity,
            agents,
        };
    }

    function getResearch() {
        // 1. arXiv Papers
        const rawArxiv =
            typeof API !== 'undefined' && Array.isArray(API.arxivPapers) ? API.arxivPapers : [];
        const arxiv = rawArxiv.map((p) => {
            const id = p.id || '';
            return {
                id,
                title: p.title || '',
                published: p.published || '',
                category: p.category || inferArxivCategory(p.title),
                authors: p.authors || '',
                url: p.url || (id ? 'https://arxiv.org/abs/' + id : ''),
            };
        });
        const arxivMeta = {
            status:
                typeof API !== 'undefined' && API.arxivStatus
                    ? API.arxivStatus
                    : arxiv.length > 0
                      ? 'live'
                      : 'idle',
            source: typeof API !== 'undefined' && API.arxivSource ? API.arxivSource : '',
            error: typeof API !== 'undefined' && API.arxivError ? API.arxivError : '',
            fetchedAt: typeof API !== 'undefined' && API.arxivFetchedAt ? API.arxivFetchedAt : 0,
        };

        // 2. Conferences
        const now = new Date();
        const curMonth = now.getMonth() + 1;
        const curDay = now.getDate();
        const activeConf =
            typeof ConferenceData !== 'undefined' && typeof ConferenceData.getActiveConference === 'function'
                ? ConferenceData.getActiveConference()
                : null;
        const confRaw =
            typeof ConferenceData !== 'undefined' && Array.isArray(ConferenceData.CONFERENCES)
                ? ConferenceData.CONFERENCES
                : [];
        const conferences = confRaw.map((c) => {
            const isActive = !!(activeConf && activeConf.id === c.id);
            const isUpcoming = c.month > curMonth || (c.month === curMonth && c.startDay > curDay);
            return {
                id: c.id,
                name: c.name,
                month: c.month,
                startDay: c.startDay,
                endDay: c.endDay,
                dateRange: MONTH_NAMES[(c.month - 1 + 12) % 12] + ' ' + c.startDay + '–' + c.endDay,
                color: safeHex(c.hex || c.color, '#ff4fd8'),
                theme: c.theme || '',
                isActive,
                isUpcoming,
            };
        });

        // 3. AI Events Calendar
        const evRaw = typeof AI_EVENTS !== 'undefined' && Array.isArray(AI_EVENTS) ? AI_EVENTS : [];
        const events = evRaw
            .filter((e) => e && e.name)
            .map((e) => ({
                name: e.name,
                date: e.date || '',
                desc: e.desc || '',
                type: e.type || 'event',
            }))
            .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));

        // 4. 14-Day Cloud Events (fallback to local sc_news_events_v1)
        const labs = getLabsMap();
        let rawCloud =
            typeof API !== 'undefined' && Array.isArray(API.cloudEvents) ? API.cloudEvents : [];
        if (!rawCloud.length) {
            try {
                const localRaw = localStorage.getItem('sc_news_events_v1');
                if (localRaw) {
                    const parsed = JSON.parse(localRaw);
                    if (Array.isArray(parsed)) rawCloud = parsed;
                }
            } catch (_e) {}
        }
        const cloudEvents = rawCloud.slice(0, 80).map((e, idx) => {
            const labObj = e.lab && labs[e.lab] ? labs[e.lab] : null;
            return {
                id: e.id || 'ce_' + idx,
                date: e.event_date || e.date || '',
                ts: typeof e.ts === 'number' ? e.ts : Date.parse(e.event_date || e.date || '') || 0,
                type: e.event_type || e.type || e.archetype || 'event',
                archetype: e.archetype || '',
                emoji: e.emoji || '📡',
                lab: labObj ? e.lab : null,
                labName: labObj ? labObj.name : '',
                labColor: labObj ? safeHex(labObj.color, '#ffd84a') : '#ffd84a',
                title: e.title || '',
                url: e.url || '',
                score: e.score || 0,
                source: e.source || 'cloud',
            };
        });

        // 5. Real Founders
        const rawFounders =
            typeof REAL_FOUNDERS !== 'undefined' && Array.isArray(REAL_FOUNDERS) ? REAL_FOUNDERS : [];
        const founders = rawFounders.map((f) => {
            const labObj = f.lab && labs[f.lab] ? labs[f.lab] : null;
            return {
                name: f.name || '',
                role: f.role || 'Founder',
                lab: labObj ? f.lab : null,
                labName: labObj ? labObj.name : f.lab || '',
                labColor: safeHex((labObj && labObj.color) || f.color, '#4ade80'),
                fact: f.fact || '',
                color: safeHex(f.color || (labObj && labObj.color), '#4ade80'),
            };
        });

        // 6. Quests & Achievements (derived from ACHIEVEMENTS + G.achievements, no-undef safe)
        const achDefs = typeof ACHIEVEMENTS !== 'undefined' && ACHIEVEMENTS ? ACHIEVEMENTS : {};
        const unlockedMap =
            typeof G !== 'undefined' && G.achievements && typeof G.achievements === 'object'
                ? G.achievements
                : {};
        const achItems = Object.keys(achDefs).map((id) => {
            const a = achDefs[id];
            const ts = unlockedMap[id] || 0;
            return {
                id,
                name: a.name || id,
                title: a.name || id,
                desc: a.desc || '',
                icon: a.icon || '🏆',
                cat: QUEST_CATEGORY_MAP[id] || 'Progress',
                unlocked: !!ts,
                done: !!ts,
                unlockedAt: ts || 0,
                doneAt: ts || 0,
            };
        });
        const unlockedCount = achItems.filter((a) => a.unlocked).length;
        const achTotal = achItems.length;

        const visitors = {
            unique: typeof VisitorTracker !== 'undefined' ? VisitorTracker.uniqueVisitors || 0 : 0,
            total: typeof VisitorTracker !== 'undefined' ? VisitorTracker.totalVisits || 0 : 0,
        };

        return {
            arxiv,
            arxivMeta,
            conferences,
            events,
            cloudEvents,
            founders,
            quests: achItems,
            achievements: {
                unlocked: unlockedCount,
                total: achTotal,
                pct: achTotal > 0 ? Math.round((unlockedCount / achTotal) * 100) : 0,
                items: achItems,
            },
            visitors,
        };
    }

    function getSearchCorpus() {
        const models = getModels();
        const labs = getLabsMap();
        const launchesCount =
            typeof SpaceData !== 'undefined' && Array.isArray(SpaceData.launches)
                ? SpaceData.launches.length
                : 0;
        const cacheKey = models.length + '|' + Object.keys(labs).length + '|' + launchesCount;
        const now = Date.now();
        if (_corpusCache && _corpusKey === cacheKey && now - _corpusAt < 2500) {
            return _corpusCache;
        }

        const out = [];

        // 1. ALL Models (pre-sorted by frontier rank so top models appear first — ZERO 80-model cap!)
        const rankedModels = models.map((m) => rankModelFrontier(m));
        rankedModels.sort((a, b) => b.composite - a.composite || b.relMs - a.relMs);
        for (let i = 0; i < rankedModels.length; i++) {
            const r = rankedModels[i];
            const m = r.m;
            const labObj = getLabMeta(m.lab);
            const parts = [labObj.name];
            if (r.elo) parts.push('ELO ' + Math.round(r.elo));
            if (r.cs) parts.push('IDX ' + r.cs);
            if (m.rel) parts.push(String(m.rel).slice(0, 7));
            const archStr = extractArch(m.arch);
            out.push({
                kind: 'model',
                category: 'MODELS',
                id: m.id,
                title: m.name || m.id,
                subtitle: parts.join(' · '),
                badge: m.os ? 'OS MODEL' : 'MODEL',
                color: safeHex(labObj.color, '#4ff0ff'),
                elo: r.elo ? Math.round(r.elo) : 0,
                cityScore: r.cs || 0,
                eloLive: !!r.eloLive,
                active: !!r.active,
                rankBoost: Math.round(r.composite),
                frontierRank: i,
                keywords: [m.id, m.name, m.lab, labObj.name, archStr, m.tal, m.os ? 'open weights' : '']
                    .filter(Boolean)
                    .join(' '),
            });
        }

        // 2. ALL Labs
        const labRows = getLabs({ region: 'ALL', sortBy: 'elo', sortDir: 'desc' });
        for (let i = 0; i < labRows.length; i++) {
            const l = labRows[i];
            const parts = [l.region, l.modelCount + ' models'];
            if (l.topElo) parts.push('ELO ' + l.topElo);
            if (l.valuationStr !== '—') parts.push(l.valuationStr);
            out.push({
                kind: 'lab',
                category: 'LABS',
                id: l.id,
                title: l.name,
                subtitle: parts.join(' · '),
                badge: l.ticker || 'LAB',
                color: l.color,
                keywords: [l.id, l.name, l.ticker, l.region, l.flagship && l.flagship.name]
                    .filter(Boolean)
                    .join(' '),
            });
        }

        // 3. Power Sources (opens 'source' entity inspector!)
        const cityPower = getCityPowerInternal();
        cityPower.sources.forEach((s) => {
            out.push({
                kind: 'source',
                category: 'INFRA',
                id: s.id,
                title: s.name,
                subtitle: s.liveMw + ' / ' + s.ratedMw + ' MW · ' + s.status + ' · ' + s.operator,
                badge: 'POWER',
                color: s.color,
                keywords: [s.id, s.name, s.type, s.operator, s.offtaker, 'power grid energy']
                    .filter(Boolean)
                    .join(' '),
            });
        });

        // 4. Datacenters & Chip Fabs
        const dcs = typeof DC_FACILITIES !== 'undefined' && Array.isArray(DC_FACILITIES) ? DC_FACILITIES : [];
        dcs.forEach((dc) => {
            out.push({
                kind: 'dc',
                category: 'INFRA',
                id: dc.id,
                title: dc.name,
                subtitle: [dc.location, dc.power_mw ? dc.power_mw + ' MW' : dc.process, dc.status]
                    .filter(Boolean)
                    .join(' · '),
                badge: dc.type === 'chipfab' ? 'FAB' : 'DC',
                color: safeHex(dc.color, '#4ff0ff'),
                keywords: [dc.id, dc.name, dc.operator, dc.location, dc.gpus, dc.process, dc.type]
                    .filter(Boolean)
                    .join(' '),
            });
        });

        // 5. Port Commodities
        const commodities = getCommoditiesInternal();
        commodities.forEach((c) => {
            out.push({
                kind: 'commodity',
                category: 'INFRA',
                id: c.id,
                title: c.name,
                subtitle: [
                    c.price != null ? '$' + c.price.toLocaleString() + '/' + c.unit : c.category,
                    c.status,
                ]
                    .filter(Boolean)
                    .join(' · '),
                badge: 'PORT',
                color: c.statusColor,
                keywords: [c.id, c.name, c.category, c.unit, 'port commodity supply chain']
                    .filter(Boolean)
                    .join(' '),
                action: () => {
                    if (typeof Terminal !== 'undefined' && Terminal.switchView) Terminal.switchView('markets');
                },
            });
        });

        // 6. Countries / Embassies
        const embRaw =
            typeof EmbassyRow !== 'undefined' && Array.isArray(EmbassyRow.BLDS) ? EmbassyRow.BLDS : [];
        embRaw.forEach((e) => {
            out.push({
                kind: 'country',
                category: 'WORLD',
                id: e.country || e.id,
                title: (e.emoji ? e.emoji + ' ' : '') + e.name,
                subtitle: e.regulator || e.framework || 'AI Policy Desk',
                badge: String(e.country || 'GOV').toUpperCase(),
                color: safeHex(e.accent, '#4ff0ff'),
                keywords: [e.id, e.country, e.name, e.regulator, e.framework, 'embassy policy regulation']
                    .filter(Boolean)
                    .join(' '),
            });
        });

        // 7. Space Orgs
        const spaceOrgs = typeof SPACE_ORGS !== 'undefined' && SPACE_ORGS ? SPACE_ORGS : {};
        Object.keys(spaceOrgs).forEach((id) => {
            const s = spaceOrgs[id];
            out.push({
                kind: 'space',
                category: 'WORLD',
                id,
                title: s.name || id,
                subtitle: [s.vehicle, s.hq, s.ceo].filter(Boolean).join(' · '),
                badge: 'SPACE',
                color: safeHex(s.color, '#ff4fd8'),
                keywords: [id, s.name, s.ceo, s.vehicle, s.program, s.hq, 'space rocket launch orbit']
                    .filter(Boolean)
                    .join(' '),
            });
        });

        // 8. Court Cases
        const docketRaw =
            typeof CourtData !== 'undefined' && Array.isArray(CourtData.DOCKET) ? CourtData.DOCKET : [];
        docketRaw.forEach((c, idx) => {
            out.push({
                kind: 'case',
                category: 'WORLD',
                id: 'case_' + idx,
                title: c.case,
                subtitle: c.status || 'AI Court Docket',
                badge: 'COURT',
                color: safeHex(c.color, '#ffd84a'),
                keywords: [c.case, c.status, c.note, 'court lawsuit regulation docket']
                    .filter(Boolean)
                    .join(' '),
            });
        });

        // 9. Robotics, Longevity, Agent Frameworks, VC Firms, Alignment Orgs
        const robMap =
            typeof ROBOTICS_COMPANIES !== 'undefined' && ROBOTICS_COMPANIES ? ROBOTICS_COMPANIES : {};
        Object.keys(robMap).forEach((k) => {
            const r = robMap[k];
            out.push({
                kind: 'company',
                category: 'WORLD',
                id: 'robotics:' + k,
                title: r.name,
                subtitle: [r.robot, r.ceo, r.hq].filter(Boolean).join(' · '),
                badge: 'ROBOTICS',
                color: safeHex(r.color, '#ffd84a'),
                keywords: [k, r.name, r.robot, r.ceo, r.hq, 'robotics humanoid physical ai']
                    .filter(Boolean)
                    .join(' '),
            });
        });

        const lonMap =
            typeof LONGEVITY_COMPANIES !== 'undefined' && LONGEVITY_COMPANIES ? LONGEVITY_COMPANIES : {};
        Object.keys(lonMap).forEach((k) => {
            const l = lonMap[k];
            out.push({
                kind: 'company',
                category: 'WORLD',
                id: 'longevity:' + k,
                title: l.name,
                subtitle: [l.drug, l.ceo, l.hq].filter(Boolean).join(' · '),
                badge: 'BIO',
                color: safeHex(l.color, '#a78bfa'),
                keywords: [k, l.name, l.drug, l.ceo, l.hq, 'longevity biotech drug discovery']
                    .filter(Boolean)
                    .join(' '),
            });
        });

        const agMap =
            typeof AGENT_FRAMEWORKS !== 'undefined' && AGENT_FRAMEWORKS ? AGENT_FRAMEWORKS : {};
        Object.keys(agMap).forEach((k) => {
            const a = agMap[k];
            out.push({
                kind: 'company',
                category: 'WORLD',
                id: 'agent:' + k,
                title: a.name,
                subtitle: [a.product, a.ceo, a.hq].filter(Boolean).join(' · '),
                badge: 'AGENT',
                color: safeHex(a.color, '#4ff0ff'),
                keywords: [k, a.name, a.product, a.ceo, a.hq, 'agent framework sdk']
                    .filter(Boolean)
                    .join(' '),
            });
        });

        const vcFirms =
            typeof VCRow !== 'undefined' && VCRow.FIRMS && typeof VCRow.FIRMS === 'object' ? VCRow.FIRMS : {};
        Object.keys(vcFirms).forEach((k) => {
            const f = vcFirms[k];
            out.push({
                kind: 'company',
                category: 'WORLD',
                id: 'vc:' + k,
                title: f.firm,
                subtitle: [f.aum, f.partner].filter(Boolean).join(' · '),
                badge: 'VC',
                color: '#ffd84a',
                keywords: [k, f.firm, f.partner, f.aum, (f.portfolio || []).join(' '), 'vc venture capital']
                    .filter(Boolean)
                    .join(' '),
            });
        });

        const alignRaw =
            typeof AlignmentForest !== 'undefined' && Array.isArray(AlignmentForest.BLDS)
                ? AlignmentForest.BLDS
                : [];
        alignRaw.forEach((a) => {
            out.push({
                kind: 'company',
                category: 'WORLD',
                id: 'alignment:' + a.id,
                title: a.name,
                subtitle: [a.focus, a.lead].filter(Boolean).join(' · '),
                badge: 'SAFETY',
                color: safeHex(a.shield, '#4ade80'),
                keywords: [a.id, a.name, a.lead, a.focus, (a.papers || []).join(' '), 'alignment safety']
                    .filter(Boolean)
                    .join(' '),
            });
        });

        // 10. Terminal Workspace & Action Commands
        const cmds = [
            {
                id: 'ws_command',
                title: 'COMMAND',
                subtitle: 'Switch to [1] Command Deck workspace',
                badge: 'VIEW [1]',
                color: '#4ff0ff',
                keywords: 'command deck home overview labs index kardashev 1',
                action: () => Terminal.switchView('command'),
            },
            {
                id: 'ws_frontier',
                title: 'FRONTIER',
                subtitle: 'Switch to [2] Frontier 28-Exam Benchmark Observatory & Price War',
                badge: 'VIEW [2]',
                color: '#ff4fd8',
                keywords: 'frontier benchmarks exams roi scatter compare 2',
                action: () => Terminal.switchView('frontier'),
            },
            {
                id: 'ws_markets',
                title: 'MARKETS',
                subtitle: 'Switch to [3] Markets, VC Valuations, Stocks, Crypto & Port Exchange',
                badge: 'VIEW [3]',
                color: '#4ade80',
                keywords: 'markets vc funding stocks crypto commodities port 3',
                action: () => Terminal.switchView('markets'),
            },
            {
                id: 'ws_infra',
                title: 'INFRA',
                subtitle: 'Switch to [4] Power Grid, Datacenters, Silicon Supply & Backbone',
                badge: 'VIEW [4]',
                color: '#ffd84a',
                keywords: 'infra power grid datacenter fab supply chain backbone 4',
                action: () => Terminal.switchView('infra'),
            },
            {
                id: 'ws_world',
                title: 'WORLD',
                subtitle: 'Switch to [5] Embassies, AI Court, Detention, Space, Alignment & Bio',
                badge: 'VIEW [5]',
                color: '#a78bfa',
                keywords: 'world embassy court jail space alignment robotics longevity agents 5',
                action: () => Terminal.switchView('world'),
            },
            {
                id: 'ws_research',
                title: 'RESEARCH',
                subtitle: 'Switch to [6] arXiv Papers, Conferences, Cloud Log, Founders & Quests',
                badge: 'VIEW [6]',
                color: '#38bdf8',
                keywords: 'research arxiv papers conferences founders quests 6',
                action: () => Terminal.switchView('research'),
            },
            {
                id: 'cmd_city',
                title: 'CITY',
                subtitle: 'Return to 2D Pixel Art Singularity City [D]',
                badge: 'ACTION',
                color: '#4ade80',
                keywords: 'city exit close 2d pixel view d',
                action: () => Terminal.close(),
            },
            {
                id: 'cmd_help',
                title: 'HELP',
                subtitle: 'Open Keyboard Shortcuts & Deck Guide [?]',
                badge: 'ACTION',
                color: '#ffd84a',
                keywords: 'help shortcuts keys guide ?',
                action: () => Terminal.openHelp && Terminal.openHelp(),
            },
        ];
        cmds.forEach((c) => out.push(Object.assign({ kind: 'cmd', category: 'CMDS' }, c)));

        _corpusCache = out;
        _corpusKey = cacheKey;
        _corpusAt = now;
        return out;
    }

    function getEntity(kind, id) {
        if (!kind || id == null) return null;
        const k = String(kind).toLowerCase();
        const sid = String(id);

        if (k === 'lab') return resolveLabEntity(sid);
        if (k === 'model') return resolveModelEntity(sid);
        if (k === 'country') return resolveCountryEntity(sid);
        if (k === 'source') return resolveSourceEntity(sid);
        if (k === 'dc') return resolveDcEntity(sid);
        if (k === 'space') return resolveSpaceEntity(sid);
        if (k === 'company') return resolveCompanyEntity(sid);
        if (k === 'case') return resolveCaseEntity(sid);
        if (k === 'commodity') {
            const c = getCommoditiesInternal().find((x) => x.id === sid);
            return c ? Object.assign({ kind: 'commodity' }, c) : null;
        }
        return null;
    }

    function resolveLabEntity(id) {
        const labs = getLabsMap();
        const labObj = labs[id];
        const models = getModels().filter((m) => m.lab === id);
        if (!labObj && !models.length) return null;

        const meta = labObj || { name: id, color: '#64748b', icon: '🏢', ticker: null, region: 'eu', desc: '' };
        const fundingMap = typeof VCRow !== 'undefined' && VCRow.FUNDING ? VCRow.FUNDING : {};
        const fund = fundingMap[id] || null;
        const comp = getLabComputeMap()[id] || { mw: 0, dcCount: 0, list: [] };
        const allLabs = getLabs();
        const labRow = allLabs.find((r) => r.id === id) || null;
        const flagship = pickLabFlagship(models);

        const ranked = models.map((m) => rankModelFrontier(m));
        ranked.sort((a, b) => b.composite - a.composite || b.relMs - a.relMs);

        // Compute best modern hard-bench peaks across this lab's models
        const benchPeaks = {};
        const catalog = typeof Bench !== 'undefined' && Array.isArray(Bench.CATALOG) ? Bench.CATALOG : [];
        ranked.forEach((r) => {
            MODERN_RADAR_EXAMS.forEach((ek) => {
                const v = r.scores[ek];
                if (typeof v === 'number' && (benchPeaks[ek] == null || v > benchPeaks[ek].value)) {
                    const spec =
                        typeof Bench !== 'undefined' && Bench.spec
                            ? Bench.spec(ek)
                            : catalog.find((c) => c.id === ek);
                    benchPeaks[ek] = {
                        key: ek,
                        label: (spec && spec.short) || ek,
                        fullLabel: (spec && spec.label) || ek,
                        value: v,
                        color: safeHex(spec && spec.color, '#4ff0ff'),
                        modelId: r.m.id,
                        modelName: r.m.name || r.m.id,
                    };
                }
            });
        });

        const benchProfile = MODERN_RADAR_EXAMS.map((ek) => benchPeaks[ek]).filter(Boolean);
        const radarPillars = benchProfile.slice(0, 6).map((b) => ({
            label: b.label,
            value: Math.round(b.value),
            color: b.color,
            detail: b.fullLabel + ': ' + b.value + '% (' + b.modelName + ')',
        }));

        const founders = (
            typeof REAL_FOUNDERS !== 'undefined' && Array.isArray(REAL_FOUNDERS) ? REAL_FOUNDERS : []
        ).filter((f) => f && f.lab === id);

        const clusters =
            typeof COMPUTE_DATA !== 'undefined' && COMPUTE_DATA && Array.isArray(COMPUTE_DATA.clusters)
                ? COMPUTE_DATA.clusters.filter((c) => c && c.lab === id)
                : [];

        const modelRows = ranked.map((r) => {
            const cost = getCost(r.m);
            return {
                id: r.m.id,
                name: r.m.name || r.m.id,
                elo: r.elo ? Math.round(r.elo) : null,
                eloCode: r.eloCode ? Math.round(r.eloCode) : null,
                eloLive: r.eloLive,
                cityScore: r.cs || null,
                costIn: cost.input,
                costOut: cost.output,
                avgCost: cost.avg,
                ctx: getCtx(r.m),
                rel: r.m.rel || r.m.released || '',
                phase: r.m.phase || (r.active ? 'released' : 'retired'),
                active: r.active,
                os: !!r.m.os,
                isLiveAny: hasAnyLiveScore(r.m, r.scores),
            };
        });

        const datacenters = comp.list.map((dc) => ({
            id: dc.id,
            name: dc.name,
            location: dc.location || '',
            type: dc.type || 'datacenter',
            status: dc.status || 'operational',
            powerMw: dc.power_mw || 0,
            gpus: dc.gpus || '',
            color: safeHex(dc.color, meta.color),
        }));

        const valuation = fund && typeof fund.valuation === 'number' ? fund.valuation : 0;
        const fundingTotal = fund && typeof fund.total === 'number' ? fund.total : 0;

        return {
            kind: 'lab',
            id,
            name: meta.name || id,
            color: safeHex(meta.color, '#4ff0ff'),
            icon: meta.icon || '🏢',
            region: getRegionCode(id, meta),
            ticker: meta.ticker || null,
            desc: meta.desc || '',
            isApex: !!(labRow && labRow.isApex),
            stock: meta.ticker ? parseStockQuote(meta.ticker) : null,
            valuation,
            valuationStr: formatValuationM(valuation),
            fundingTotal,
            fundingTotalStr: formatValuationM(fundingTotal),
            rounds: (fund && fund.rounds) || '',
            flagship,
            avgScore: labRow ? labRow.avgScore : flagship ? flagship.cityScore || 0 : 0,
            topElo: labRow ? labRow.topElo : flagship ? flagship.elo || 0 : 0,
            modelCount: models.length,
            activeCount: modelRows.filter((m) => m.active).length,
            mw: Math.round(comp.mw),
            dcCount: comp.dcCount,
            datacenters,
            clusters,
            founders,
            benchProfile,
            radarPillars,
            models: modelRows,
        };
    }

    function resolveModelEntity(id) {
        const models = getModels();
        const m = models.find((x) => x.id === id);
        if (!m) return null;

        const labObj = getLabMeta(m.lab);
        const scores = getScores(m);
        const cost = getCost(m);
        const ctx = getCtx(m);
        const idx =
            typeof Bench !== 'undefined' && typeof Bench.indexOf === 'function' ? Bench.indexOf(scores) : null;
        const hardList =
            typeof Bench !== 'undefined' && typeof Bench.hardList === 'function'
                ? Bench.hardList(scores)
                : [];
        const cityScore = idx ? idx.score : hardList.length ? getCityScore(m, scores) : null;

        // Build full 28-exam breakdown grouped by Bench.GROUPS
        const catalog = typeof Bench !== 'undefined' && Array.isArray(Bench.CATALOG) ? Bench.CATALOG : [];
        const groupLabels = (typeof Bench !== 'undefined' && Bench.GROUPS) || {
            agents: 'Agents & Coding',
            reasoning: 'Reasoning',
            knowledge: 'Knowledge & Multimodal',
            arena: 'Arena',
            archive: 'Archive Suites',
        };

        const groupBuckets = {};
        let totalScored = 0;
        catalog.forEach((spec) => {
            const v = scores[spec.id];
            if (typeof v !== 'number' || !isFinite(v)) return;
            totalScored++;
            const gid = spec.group || 'other';
            if (!groupBuckets[gid]) groupBuckets[gid] = [];
            const live = isScoreLive(m, spec.id);
            const fedSrc =
                typeof Bench !== 'undefined' && Bench.fed && Bench.fed[m.id] ? Bench.fed[m.id][spec.id] : '';
            const fmtVal =
                typeof Bench !== 'undefined' && typeof Bench.fmt === 'function'
                    ? Bench.fmt(spec, v)
                    : spec.scale === 'elo'
                      ? String(Math.round(v))
                      : v + '%';
            const barPct =
                typeof Bench !== 'undefined' && typeof Bench.barPct === 'function'
                    ? Math.round(Bench.barPct(spec, v))
                    : Math.max(0, Math.min(100, Math.round(v)));
            const tone =
                typeof Bench !== 'undefined' && typeof Bench.tone === 'function'
                    ? Bench.tone(spec, v)
                    : spec.color || '#4ff0ff';

            groupBuckets[gid].push({
                key: spec.id,
                label: spec.label,
                short: spec.short || spec.label,
                desc: spec.desc || '',
                scale: spec.scale || 'pct',
                value: v,
                fmtValue: fmtVal,
                barPct,
                tone,
                color: safeHex(spec.color, '#4ff0ff'),
                isLive: live,
                source: live ? (fedSrc === 'arena' ? 'ARENA LIVE' : 'ZEROEVAL LIVE') : 'STORED',
            });
        });

        const groups = BENCH_GROUP_ORDER.filter((gid) => groupBuckets[gid] && groupBuckets[gid].length).map(
            (gid) => ({
                id: gid,
                label: groupLabels[gid] || gid,
                items: groupBuckets[gid],
            })
        );

        // Modern hard-bench radar pillars (NEVER 2023 MMLU archive radar!)
        const radarPillars = [];
        for (let i = 0; i < MODERN_RADAR_EXAMS.length && radarPillars.length < 6; i++) {
            const ek = MODERN_RADAR_EXAMS[i];
            if (typeof scores[ek] !== 'number') continue;
            const spec =
                typeof Bench !== 'undefined' && Bench.spec
                    ? Bench.spec(ek)
                    : catalog.find((c) => c.id === ek);
            radarPillars.push({
                key: ek,
                label: (spec && spec.short) || ek,
                value: Math.round(scores[ek]),
                color: safeHex(spec && spec.color, '#4ff0ff'),
                detail: ((spec && spec.label) || ek) + ': ' + scores[ek] + '%',
            });
        }

        // Lineage from FAMILIES[m.lab]
        const parents = [];
        const children = [];
        const famEdges =
            typeof FAMILIES !== 'undefined' && FAMILIES && Array.isArray(FAMILIES[m.lab])
                ? FAMILIES[m.lab]
                : [];
        const modelById = {};
        for (let i = 0; i < models.length; i++) modelById[models[i].id] = models[i];
        famEdges.forEach((edge) => {
            if (!edge || !edge.id) return;
            const kids = Array.isArray(edge.children) ? edge.children : [];
            if (edge.id === m.id) {
                kids.forEach((cid) => {
                    const cm = modelById[cid];
                    children.push({ id: cid, name: (cm && cm.name) || cid, exists: !!cm });
                });
            } else if (kids.includes(m.id)) {
                const pm = modelById[edge.id];
                parents.push({ id: edge.id, name: (pm && pm.name) || edge.id, exists: !!pm });
            }
        });

        // Legal / Court / Detention / Underground / COTD status flags
        const isJailed =
            !!m._jailed ||
            (typeof JailData !== 'undefined' &&
                typeof JailData.isJailed === 'function' &&
                JailData.isJailed(m.id));
        const isSummoned =
            !!m._summoned ||
            (typeof CourtData !== 'undefined' &&
                typeof CourtData.isModelSummoned === 'function' &&
                CourtData.isModelSummoned(m.id));
        const isUnderground = !!m._underground;
        const isCotd =
            typeof CitizenOfDay !== 'undefined' &&
            typeof CitizenOfDay.isCotd === 'function' &&
            !!CitizenOfDay.isCotd(m.id);

        const stageKey =
            typeof getStage === 'function' ? getStage(m.rel, m.ret, m.phase) : m.phase || 'adult';
        const stageLabel =
            typeof STAGES !== 'undefined' && STAGES && STAGES[stageKey]
                ? STAGES[stageKey].label
                : stageKey;

        return {
            kind: 'model',
            id: m.id,
            name: m.name || m.id,
            lab: m.lab || 'other',
            labName: labObj.name,
            labColor: safeHex(labObj.color, '#4ff0ff'),
            desc: m.desc || '',
            arch: extractArch(m.arch),
            per: m.per || m.personality || '',
            tal: m.tal || m.talent || '',
            fav: m.fav || m.favSpot || '',
            rel: m.rel || m.released || '',
            ret: m.ret || m.retired || '',
            phase: m.phase || '',
            stage: stageLabel,
            active: isModelActive(m),
            os: !!m.os,
            elo: typeof scores.ELO === 'number' ? Math.round(scores.ELO) : null,
            eloCode: typeof scores.ELO_CODE === 'number' ? Math.round(scores.ELO_CODE) : null,
            eloLive: isScoreLive(m, 'ELO'),
            eloCodeLive: isScoreLive(m, 'ELO_CODE'),
            cityScore,
            indexN: idx ? idx.n : hardList.length,
            hardCount: hardList.length,
            totalScored,
            costIn: cost.input,
            costOut: cost.output,
            avgCost: cost.avg,
            ctx,
            scores,
            groups,
            radarPillars,
            lineage: { parents, children },
            flags: {
                isJailed,
                jailLabel: m._jailLabel || null,
                jailAuthority: m._jailAuthority || null,
                jailReason: m._jailReason || null,
                jailSource: m._jailSource || null,
                isSummoned,
                hearingTheme:
                    isSummoned && typeof CourtData !== 'undefined'
                        ? (typeof CourtData.getHearingTheme === 'function'
                              ? CourtData.getHearingTheme()
                              : CourtData._hearingTheme) || null
                        : null,
                isUnderground,
                isCotd,
            },
            sourceLine:
                typeof Bench !== 'undefined' && typeof Bench.sourceLine === 'function'
                    ? Bench.sourceLine()
                    : '',
        };
    }

    function resolveCountryEntity(id) {
        const clean = String(id || '')
            .toLowerCase()
            .replace(/^embassy_/, '');
        const embRaw =
            typeof EmbassyRow !== 'undefined' && Array.isArray(EmbassyRow.BLDS) ? EmbassyRow.BLDS : [];
        const emb = embRaw.find(
            (e) =>
                String(e.country || '').toLowerCase() === clean ||
                String(e.id || '').toLowerCase() === String(id || '').toLowerCase()
        );
        if (!emb) return null;

        const code = String(emb.country || clean).toUpperCase();
        const residentLabs = getLabs({ region: code, sortBy: 'elo', sortDir: 'desc' });

        // Match geo-scoped JailData rules relevant to this jurisdiction
        const worldJail = getWorld().jail;
        const isoMatch = code === 'UK' ? 'GB' : code;
        const jailRules = worldJail.rules.filter((r) => {
            if (r.scope === 'global') return true;
            if (r.scope && Array.isArray(r.scope.countries)) {
                return r.scope.countries.includes(isoMatch) || r.scope.countries.includes(code);
            }
            return false;
        });

        return {
            kind: 'country',
            id: emb.country || clean,
            bldId: emb.id,
            code,
            name: emb.name || code,
            emoji: emb.emoji || '🏛️',
            color: safeHex(emb.accent, '#4ff0ff'),
            regulator: emb.regulator || '',
            framework: emb.framework || '',
            stance: emb.stance || '',
            milestone: emb.milestone || '',
            desc: emb.desc || '',
            notableLabs: Array.isArray(emb.labs) ? emb.labs : [],
            residentLabs,
            jailRules,
        };
    }

    function resolveSourceEntity(id) {
        const power = getCityPowerInternal();
        const src = power.sources.find((s) => s.id === id);
        if (!src) return null;
        return Object.assign(
            {
                kind: 'source',
                gridTotalMw: power.totalMw,
                gridCapacityMw: power.capacityMw,
                sharePct: src.pct,
            },
            src
        );
    }

    function resolveDcEntity(id) {
        const infra = getInfra();
        const dc = infra.datacenters.find((d) => d.id === id);
        if (!dc) return null;
        return Object.assign({ kind: 'dc' }, dc);
    }

    function resolveSpaceEntity(id) {
        const world = getWorld();
        const org = world.space.orgs.find((o) => o.id === id);
        if (!org) return null;
        const launches = world.space.launches.filter((l) => l.orgId === id);
        return Object.assign({ kind: 'space', launches }, org);
    }

    function resolveCompanyEntity(id) {
        const rawId = String(id || '');
        let sector = null;
        let key = rawId;
        if (rawId.includes(':')) {
            const parts = rawId.split(':');
            sector = parts[0];
            key = parts.slice(1).join(':');
        }

        const robMap =
            typeof ROBOTICS_COMPANIES !== 'undefined' && ROBOTICS_COMPANIES ? ROBOTICS_COMPANIES : {};
        if ((!sector || sector === 'robotics') && robMap[key]) {
            const r = robMap[key];
            return {
                kind: 'company',
                id: 'robotics:' + key,
                sector: 'robotics',
                sectorLabel: 'PHYSICAL AI · ROBOTICS',
                name: r.name,
                subtitle: r.robot || '',
                product: r.robot || '',
                ceo: r.ceo || '',
                color: safeHex(r.color, '#ffd84a'),
                icon: r.icon || '🤖',
                hq: r.hq || '',
                founded: r.founded || '',
                program: r.program || '',
                milestone: r.milestone || '',
                facts: Array.isArray(r.facts) ? r.facts : [],
                desc: r.desc || '',
            };
        }

        const lonMap =
            typeof LONGEVITY_COMPANIES !== 'undefined' && LONGEVITY_COMPANIES ? LONGEVITY_COMPANIES : {};
        if ((!sector || sector === 'longevity') && lonMap[key]) {
            const l = lonMap[key];
            return {
                kind: 'company',
                id: 'longevity:' + key,
                sector: 'longevity',
                sectorLabel: 'AI BIO · LONGEVITY',
                name: l.name,
                subtitle: l.drug || '',
                product: l.drug || '',
                ceo: l.ceo || '',
                color: safeHex(l.color, '#a78bfa'),
                icon: l.icon || '🧬',
                hq: l.hq || '',
                founded: l.founded || '',
                program: l.program || '',
                milestone: l.milestone || '',
                facts: Array.isArray(l.facts) ? l.facts : [],
                desc: l.desc || '',
            };
        }

        const agMap =
            typeof AGENT_FRAMEWORKS !== 'undefined' && AGENT_FRAMEWORKS ? AGENT_FRAMEWORKS : {};
        if ((!sector || sector === 'agent') && agMap[key]) {
            const a = agMap[key];
            return {
                kind: 'company',
                id: 'agent:' + key,
                sector: 'agent',
                sectorLabel: 'AUTONOMOUS AGENT STACK',
                name: a.name,
                subtitle: a.product || '',
                product: a.product || '',
                ceo: a.ceo || '',
                color: safeHex(a.color, '#4ff0ff'),
                icon: a.icon || '⚡',
                hq: a.hq || '',
                founded: a.founded || '',
                program: a.product || '',
                milestone: a.milestone || '',
                facts: Array.isArray(a.facts) ? a.facts : [],
                desc: a.desc || '',
            };
        }

        const vcFirms = typeof VCRow !== 'undefined' && VCRow.FIRMS ? VCRow.FIRMS : {};
        const vcBlds = typeof VCRow !== 'undefined' && Array.isArray(VCRow.BLDS) ? VCRow.BLDS : [];
        if ((!sector || sector === 'vc') && vcFirms[key]) {
            const f = vcFirms[key];
            const bld = vcBlds.find((b) => b.id === key) || {};
            return {
                kind: 'company',
                id: 'vc:' + key,
                sector: 'vc',
                sectorLabel: 'VENTURE CAPITAL',
                name: f.firm,
                subtitle: f.aum || '',
                product: f.recentDeal || '',
                ceo: f.partner || '',
                aum: f.aum || '',
                recentDeal: f.recentDeal || '',
                portfolio: Array.isArray(f.portfolio) ? f.portfolio : [],
                color: safeHex(bld.color, '#ffd84a'),
                icon: bld.emoji || '🏦',
                hq: 'Sand Hill / Global',
                founded: f.founded || '',
                program: f.recentDeal || '',
                milestone: f.milestone || '',
                facts: Array.isArray(f.facts) ? f.facts : [],
                desc: bld.desc || '',
            };
        }

        const alignRaw =
            typeof AlignmentForest !== 'undefined' && Array.isArray(AlignmentForest.BLDS)
                ? AlignmentForest.BLDS
                : [];
        const al = alignRaw.find((a) => a.id === key);
        if ((!sector || sector === 'alignment') && al) {
            return {
                kind: 'company',
                id: 'alignment:' + al.id,
                sector: 'alignment',
                sectorLabel: 'AI ALIGNMENT & SAFETY',
                name: al.name,
                subtitle: al.focus || '',
                product: al.focus || '',
                ceo: al.lead || '',
                color: safeHex(al.shield, '#4ade80'),
                icon: al.emoji || '🌲',
                hq: al.location || '',
                founded: al.founded || '',
                program: al.focus || '',
                milestone: al.milestone || '',
                papers: Array.isArray(al.papers) ? al.papers.slice() : [],
                facts: Array.isArray(al.papers) ? al.papers.map((p) => 'Paper: ' + p) : [],
                desc: al.desc || '',
            };
        }

        return null;
    }

    function resolveCaseEntity(id) {
        const court = getWorld().court;
        const sid = String(id || '');
        const cleanIdx = sid.replace(/^case_/, '');
        let found = null;
        if (/^\d+$/.test(cleanIdx)) {
            found = court.docket[parseInt(cleanIdx, 10)] || null;
        }
        if (!found) {
            const sl = slugify(sid);
            found = court.docket.find((c) => c.id === sid || c.slug === sl || slugify(c.title) === sl) || null;
        }
        if (!found) return null;
        return Object.assign(
            {
                kind: 'case',
                summonedModels: court.summoned,
                hearingTheme: court.hearingTheme,
            },
            found
        );
    }

    function getTickerItems() {
        const items = [];
        const seen = new Set();

        const push = (tag, text, delta, color, entity) => {
            const key = String(tag + '|' + text)
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, ' ')
                .trim();
            if (!text || seen.has(key)) return;
            seen.add(key);
            items.push({
                tag,
                text,
                delta: delta || '',
                color: safeHex(color, '#4ff0ff'),
                entity: entity || null,
            });
        };

        // 1. Top ELO leader & Singularity indices
        const stats = getTopbarStats();
        if (stats.topModel) {
            push(
                'APEX',
                stats.topModel.name + (stats.topModel.elo ? ' · ELO ' + stats.topModel.elo : ''),
                stats.topModel.cityScore ? 'IDX ' + stats.topModel.cityScore : '',
                '#ffd84a',
                { kind: 'model', id: stats.topModel.id }
            );
        }
        push(
            'INDEX',
            'AI ' + stats.aiIndex + '/1000 · K ' + stats.kScore.toFixed(3),
            stats.modelCount + ' MODELS',
            '#4ff0ff',
            null
        );

        // 2. Live AI & Semiconductor Equities
        const stocks = getStocksInternal().filter((s) => s.live);
        stocks.slice(0, 6).forEach((s) => {
            const sign = s.pct >= 0 ? '+' : '';
            push(
                s.symbol,
                '$' + s.price.toFixed(2),
                s.pct != null ? sign + s.pct.toFixed(2) + '%' : s.changeStr,
                s.change >= 0 ? '#4ade80' : '#ff4a5e',
                s.entity
            );
        });

        // 3. Top CoinGecko Crypto Coins
        const crypto =
            typeof API !== 'undefined' && Array.isArray(API.cryptoCoins) ? API.cryptoCoins : [];
        crypto.slice(0, 5).forEach((c) => {
            const sym = String(c.symbol || '').toUpperCase();
            const pStr = c.price >= 100 ? '$' + Math.round(c.price).toLocaleString() : '$' + c.price.toFixed(2);
            const ch = typeof c.change === 'number' ? c.change : 0;
            push(
                sym,
                pStr,
                (ch >= 0 ? '+' : '') + ch.toFixed(1) + '%',
                ch >= 0 ? '#4ade80' : '#ff4a5e',
                null
            );
        });

        // 4. Top Port Commodity Movers
        const commodities = getCommoditiesInternal()
            .filter((c) => c.price != null)
            .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
        commodities.slice(0, 4).forEach((c) => {
            const pStr =
                c.price >= 1000000
                    ? '$' + (c.price / 1000000).toFixed(1) + 'M'
                    : c.price >= 1000
                      ? '$' + Math.round(c.price).toLocaleString()
                      : '$' + c.price;
            push(
                'PORT',
                c.name + ' ' + pStr,
                (c.changePct >= 0 ? '+' : '') + c.changePct.toFixed(1) + '%',
                c.statusColor,
                null
            );
        });

        // 5. Next Orbital Launch
        const pulse = getGlobalPulse();
        if (pulse.nextLaunch) {
            push(
                'SPACE',
                pulse.nextLaunch.name,
                pulse.nextLaunch.countdown,
                '#ff4fd8',
                pulse.nextLaunch.entity
            );
        }

        // 6. Top 3 Fresh VC Deals
        const deals = typeof API !== 'undefined' && Array.isArray(API.vcDeals) ? API.vcDeals : [];
        deals.slice(0, 3).forEach((d) => {
            if (!d || !d.headline) return;
            const short = d.headline.length > 68 ? d.headline.slice(0, 65) + '…' : d.headline;
            push('DEAL', short, d.amount || '', '#4ade80', null);
        });

        // 7. Top 2 Unique Breaking Headlines (not duplicating deals)
        const wire = getSignalWire({ filter: 'NEWS', limit: 4 });
        wire.slice(0, 2).forEach((w) => {
            const short = w.title.length > 72 ? w.title.slice(0, 69) + '…' : w.title;
            push('WIRE', short, w.source, '#4ff0ff', w.entity);
        });

        return items;
    }

    return {
        getTopbarStats,
        getLabs,
        getAIIndex,
        getKardashev,
        getTrajectorySeries,
        getSignalWire,
        getGlobalPulse,
        getBenchmarks,
        getRoiPoints,
        getMarkets,
        getInfra,
        getWorld,
        getResearch,
        getSearchCorpus,
        getEntity,
        getTickerItems,
    };
})();
