/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   THE SINGULARITY DECK — FRONTIER WORKSPACES
   Registers:
     - Terminal.Views.command  ([1] COMMAND  — 1440×900 Hero Cockpit)
     - Terminal.Views.frontier ([2] FRONTIER — 28-Exam Benchmark Observatory, ROI Scatter & Comparator)
     - Terminal.Views.markets  ([3] MARKETS  — Lab Valuations, VC Row, Equities/Cryptex, Port & Deals)
   Classic script (no ES imports/exports). Strictly follows #5/#6 contract and terminal-widgets.css.
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */

(function () {
    'use strict';

    if (typeof Terminal === 'undefined') return;
    Terminal.Views = Terminal.Views || {};

    // ─── SAFE CORE / DATA / CHART BRIDGES ────────────────────────────────────────────────────────

    function esc(s) {
        if (typeof Terminal.esc === 'function') return Terminal.esc(s);
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function safeCol(c, fb) {
        if (typeof Terminal.safeCol === 'function') return Terminal.safeCol(c, fb);
        const s = String(c || '').trim();
        if (/^#[0-9a-fA-F]{3,8}$/.test(s) || /^var\(--tm-[a-z0-9-]+\)$/.test(s)) return s;
        return fb || '#4ff0ff';
    }

    function safeUrl(u) {
        if (!u) return '';
        if (typeof Terminal.safeUrl === 'function') {
            const out = Terminal.safeUrl(u);
            return out && out !== '#' ? out : '';
        }
        const s = String(u).trim();
        return /^https?:\/\//i.test(s) ? s : '';
    }

    const PIXEL_CROWN_SVG =
        '<svg class="tm-crown-svg" width="11" height="9" viewBox="0 0 11 9" aria-hidden="true" style="display:inline-block;vertical-align:-1px;flex-shrink:0;filter:drop-shadow(0 0 4px rgba(255,216,74,0.65));">' +
        '<path fill="#ffd84a" stroke="#070511" stroke-width="0.65" d="M1 8V2.2L3.4 4.8L5.5 1.1L7.6 4.8L10 2.2V8H1Z"/>' +
        '<rect x="2" y="6.8" width="7" height="1.1" fill="#fff2d8"/>' +
        '</svg>';

    const BENCH_SHORT_COMPACT = {
        SWE_PRO: 'SWE-P',
        ARCAGI: 'ARC-2',
        TB: 'TERM',
        BROWSECOMP: 'BRWS',
        TOOLATHLON: 'TOOL',
        MMMU_PRO: 'MMMU-P',
        SCREENSPOT: 'SCRN',
        ELO_CODE: 'C-ELO',
    };

    function icon(name, fallback) {
        if (typeof Terminal.icon === 'function') return Terminal.icon(name, fallback);
        return fallback ? `<span class="tm-ico-glyph" aria-hidden="true">${esc(fallback)}</span>` : '';
    }

    function setSig(el, key, sig) {
        if (!el) return false;
        if (typeof Terminal.setSig === 'function') return Terminal.setSig(el, key, sig);
        if (el.dataset && el.dataset['sig_' + key] === sig) return false;
        if (el.dataset) el.dataset['sig_' + key] = sig;
        return true;
    }

    function flashNum(el, key, val) {
        if (el && typeof Terminal.flashNum === 'function') Terminal.flashNum(el, key, val);
    }

    function getData() {
        return Terminal.Data || {};
    }

    function getCharts() {
        return Terminal.Charts || {};
    }

    function getFmt() {
        return Terminal.fmt || {};
    }

    // ─── FORMATTERS & NORMALIZERS ────────────────────────────────────────────────────────────────

    function fmtNum(n) {
        if (n == null || !isFinite(Number(n))) return '—';
        if (typeof getFmt().num === 'function') return getFmt().num(Number(n));
        return Math.round(Number(n)).toLocaleString('en-US');
    }

    function fmtMoney(n) {
        if (n == null || !isFinite(Number(n)) || Number(n) <= 0) return '—';
        if (typeof getFmt().money === 'function') return getFmt().money(Number(n));
        const v = Number(n);
        if (v >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T';
        if (v >= 1e9) return '$' + (v / 1e9).toFixed(v >= 1e11 ? 0 : 1) + 'B';
        if (v >= 1e6) return '$' + (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + 'M';
        if (v >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
        return '$' + v.toFixed(0);
    }

    function fmtValuation(val, valStr) {
        if (valStr && valStr !== '—' && valStr !== '-') return String(valStr);
        const n = Number(val);
        if (!isFinite(n) || n <= 0) return '—';
        // VCRow.FUNDING stores valuations in $M (e.g. 1250000 = $1.25T).
        // If already normalized to raw USD (>= 1e8), pass directly; else scale $M -> $.
        const usd = n >= 1e8 ? n : n * 1e6;
        return fmtMoney(usd);
    }

    function fmtMw(mw) {
        const n = Number(mw);
        if (!isFinite(n) || n <= 0) return '—';
        if (typeof getFmt().mw === 'function') return getFmt().mw(n);
        if (n >= 1000) return (n / 1000).toFixed(1) + ' GW';
        return Math.round(n) + ' MW';
    }

    function fmtPct(pct) {
        const n = Number(pct);
        if (!isFinite(n)) return '—';
        if (typeof getFmt().pct === 'function') return getFmt().pct(n, true);
        return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
    }

    function fmtAgo(ts) {
        if (!ts) return '';
        if (typeof getFmt().ago === 'function') return getFmt().ago(ts);
        const ms = typeof ts === 'number' ? ts : Date.parse(ts);
        if (!isFinite(ms)) return String(ts);
        const diff = Math.max(0, Date.now() - ms);
        const min = Math.floor(diff / 60000);
        if (min < 1) return 'now';
        if (min < 60) return min + 'm ago';
        const hr = Math.floor(min / 60);
        if (hr < 48) return hr + 'h ago';
        return Math.floor(hr / 24) + 'd ago';
    }

    function fmtCountdown(ms) {
        if (ms == null || !isFinite(Number(ms))) return 'T-TBD';
        if (typeof getFmt().countdown === 'function') return getFmt().countdown(Number(ms));
        const v = Number(ms);
        if (v <= 0) return 'LIFTOFF';
        const s = Math.floor(v / 1000);
        const d = Math.floor(s / 86400);
        const h = Math.floor((s % 86400) / 3600);
        const m = Math.floor((s % 3600) / 60);
        const sec = s % 60;
        const pad = (x) => String(x).padStart(2, '0');
        return d > 0 ? `T-${d}d ${pad(h)}:${pad(m)}` : `T-${pad(h)}:${pad(m)}:${pad(sec)}`;
    }

    function fmtCtx(n) {
        const v = Number(n);
        if (!isFinite(v) || v <= 0) return '—';
        if (typeof getFmt().ctx === 'function') return getFmt().ctx(v);
        if (v >= 1e6) return (v / 1e6).toFixed(v % 1e6 === 0 ? 0 : 1) + 'M';
        if (v >= 1000) return Math.round(v / 1000) + 'K';
        return String(Math.round(v));
    }

    function fmtCost(n) {
        if (n == null || n === '') return '—';
        const v = Number(n);
        if (!isFinite(v) || v < 0) return '—';
        if (typeof getFmt().cost === 'function') return getFmt().cost(v);
        if (v === 0) return 'FREE';
        if (v >= 10) return '$' + v.toFixed(1);
        if (v >= 1) return '$' + v.toFixed(2);
        return '$' + v.toFixed(3);
    }

    function fmtUnitPrice(p) {
        const v = Number(p);
        if (!isFinite(v) || v <= 0) return '—';
        if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
        if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
        if (v >= 10000) return '$' + Math.round(v).toLocaleString('en-US');
        if (v >= 100) return '$' + v.toFixed(0);
        if (v >= 1) return '$' + v.toFixed(2);
        return '$' + v.toFixed(4);
    }

    function fmtStockPrice(p) {
        const v = Number(p);
        if (!isFinite(v) || v <= 0) return '—';
        if (v >= 1000) return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (v >= 1) return '$' + v.toFixed(2);
        return '$' + v.toFixed(4);
    }

    function deltaClass(n) {
        const v = Number(n);
        if (!isFinite(v) || Math.abs(v) < 0.005) return 'tm-flat';
        return v > 0 ? 'tm-up' : 'tm-down';
    }

    function stampHtml(label, isLive) {
        const C = getCharts();
        if (typeof C.stamp === 'function') return C.stamp(label, Boolean(isLive));
        return `<span class="tm-stamp${isLive ? ' is-live' : ''}">${esc(label)}</span>`;
    }

    function ledBarHtml(pct, color, segments) {
        const C = getCharts();
        const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
        const col = safeCol(color, '#4ff0ff');
        const segs = segments || 10;
        if (typeof C.ledBar === 'function') return C.ledBar(clamped, col, segs);
        const lit = Math.round((clamped / 100) * segs);
        let out = `<span class="tm-led-bar" style="--led-col:${col}">`;
        for (let i = 0; i < segs; i++) {
            out += `<span class="tm-led-seg${i < lit ? ' on' : ''}"></span>`;
        }
        return out + '</span>';
    }

    function barsHtml(items, opts) {
        const C = getCharts();
        if (typeof C.bars === 'function') return C.bars(items, opts);
        const rows = (items || [])
            .map((it) => {
                const col = safeCol(it.color, '#4ff0ff');
                const pct = Math.max(2, Math.min(100, Number(it.pct) || 0));
                const ent =
                    it.entity && it.entity.kind && it.entity.id
                        ? ` data-entity-kind="${esc(it.entity.kind)}" data-entity-id="${esc(it.entity.id)}"`
                        : '';
                const tip = it.tip ? ` data-tip="${esc(it.tip)}"` : '';
                return (
                    `<div class="tm-hbar-row${ent ? ' tm-clickable' : ''}"${ent}${tip}>` +
                    `<div class="tm-hbar-meta">` +
                    `<span class="tm-hbar-lbl">${esc(it.label)}${it.sub ? `<span class="tm-hbar-sub">${esc(it.sub)}</span>` : ''}</span>` +
                    `<span class="tm-hbar-val" style="color:${col}">${esc(it.valueStr)}</span>` +
                    `</div>` +
                    `<div class="tm-hbar-track"><div class="tm-hbar-fill" style="width:${pct.toFixed(1)}%;--bar-col:${col}"></div></div>` +
                    `</div>`
                );
            })
            .join('');
        return `<div class="tm-hbar-list">${rows}</div>`;
    }

    function regionClass(reg) {
        const r = String(reg || '').toLowerCase().trim();
        if (r === 'us' || r === 'cn' || r === 'eu' || r === 'uk' || r === 'in' || r === 'ae') {
            return 'tm-region-pill tm-reg-' + r;
        }
        return 'tm-region-pill';
    }

    function normalizeSupplyStatus(raw) {
        const s = String(raw || '').toLowerCase().trim();
        if (s === 'critical' || s === 'scarce' || s === 'crisis' || s === 'shortage') {
            return { label: 'CRISIS', raw: s || 'crisis', badgeCls: 'tm-badge-coral', rank: 3 };
        }
        if (s === 'tight' || s === 'strained' || s === 'elevated' || s === 'constrained') {
            return { label: 'TIGHT', raw: s || 'tight', badgeCls: 'tm-badge-gold', rank: 2 };
        }
        return { label: 'NORMAL', raw: s || 'normal', badgeCls: 'tm-badge-emerald', rank: 1 };
    }

    function readBenchScore(row, key) {
        if (!row) return { val: null, live: false };
        const scores = row.scores || {};
        const entry = scores[key];
        if (entry != null) {
            if (typeof entry === 'object') {
                const v = entry.val != null ? entry.val : entry.value != null ? entry.value : entry.score;
                return {
                    val: v != null && isFinite(Number(v)) ? Number(v) : null,
                    live: Boolean(entry.live != null ? entry.live : entry.isLive),
                };
            }
            if (isFinite(Number(entry))) {
                const liveMap = row.liveMap || row.live || row.liveKeys || {};
                const isLive =
                    key === 'ELO' && row.eloLive != null
                        ? Boolean(row.eloLive)
                        : key === 'ELO_CODE' && row.eloCodeLive != null
                          ? Boolean(row.eloCodeLive)
                          : Array.isArray(liveMap)
                            ? liveMap.includes(key)
                            : Boolean(liveMap[key]);
                return { val: Number(entry), live: isLive };
            }
        }
        if (key === 'ELO' && row.elo != null && isFinite(Number(row.elo))) {
            return { val: Number(row.elo), live: Boolean(row.eloLive != null ? row.eloLive : row.isLiveAny) };
        }
        if (key === 'ELO_CODE' && row.eloCode != null && isFinite(Number(row.eloCode))) {
            return { val: Number(row.eloCode), live: Boolean(row.eloCodeLive != null ? row.eloCodeLive : row.isLiveAny) };
        }
        return { val: null, live: false };
    }

    function formatBenchVal(val, key, scale) {
        if (val == null || !isFinite(Number(val))) return '—';
        const n = Number(val);
        if (scale === 'elo' || key === 'ELO' || key === 'ELO_CODE') return String(Math.round(n));
        return n >= 99.95 ? '100' : n.toFixed(1);
    }

    // ─── [1] COMMAND VIEW ────────────────────────────────────────────────────────────────────────

    const cmdState = {
        region: 'ALL',
        sortBy: 'elo',
        sortDir: 'desc',
        metric: 'top_elo',
        wireFilter: 'ALL',
    };

    const CMD_REGIONS = ['ALL', 'US', 'CN', 'EU'];
    const CMD_METRICS = [
        { key: 'top_elo', label: 'TOP ELO' },
        { key: 'bench_ceiling', label: 'BENCH CEILING' },
        { key: 'models', label: 'MODELS' },
        { key: 'labs', label: 'LABS' },
        { key: 'k_scale', label: 'K-SCALE' },
    ];
    const CMD_WIRE_FILTERS = [
        { key: 'ALL', label: 'ALL' },
        { key: 'news', label: 'NEWS' },
        { key: 'deal', label: 'DEALS' },
        { key: 'launch', label: 'LAUNCH' },
        { key: 'policy', label: 'POLICY' },
        { key: 'sim', label: 'SIM' },
    ];

    function buildCommandSkeleton() {
        const regChips = CMD_REGIONS.map(
            (r) =>
                `<button type="button" class="tm-chip${cmdState.region === r ? ' active' : ''}" data-cmd-region="${r}">${r}</button>`
        ).join('');

        const metricChips = CMD_METRICS.map(
            (m) =>
                `<button type="button" class="tm-chip${cmdState.metric === m.key ? ' active' : ''}" data-cmd-metric="${m.key}" style="padding:2px 5px;font-size:8px;letter-spacing:0.04em;">${m.label}</button>`
        ).join('');

        const wireChips = CMD_WIRE_FILTERS.map(
            (w) =>
                `<button type="button" class="tm-chip${cmdState.wireFilter === w.key ? ' active' : ''}" data-cmd-wire="${w.key}" style="padding:2px 4px;font-size:8px;letter-spacing:0.03em;">${w.label}</button>`
        ).join('');

        return (
            '<div class="tm-grid tm-ws-command">' +
            // Panel 1 (Cols 1-5, full height): FRONTIER LAB LEAGUE TABLE
            '<section class="tm-panel tm-panel-hero" data-panel="labs" style="--tm-accent: var(--tm-cyan)">' +
            '<div class="tm-panel-head">' +
            `<div class="tm-panel-title">${icon('census', '◆')}<span>FRONTIER LAB LEAGUE</span><span class="tm-badge" data-role="labs-count">—</span></div>` +
            `<div class="tm-panel-tools"><div class="tm-chips" data-role="labs-region">${regChips}</div><span data-role="labs-stamp"></span></div>` +
            '</div>' +
            '<div class="tm-panel-body" data-role="labs-body" style="overflow-x:auto;"></div>' +
            '</section>' +
            // Panel 2 (Cols 6-9, top row): SINGULARITY CORE (Dual Module)
            '<section class="tm-panel tm-panel-hero" data-panel="core" style="--tm-accent: var(--tm-magenta)">' +
            '<div class="tm-panel-head">' +
            `<div class="tm-panel-title">${icon('mind', '◈')}<span>SINGULARITY CORE</span></div>` +
            `<div class="tm-panel-tools"><span data-role="core-stamp">${stampHtml('COMPOSITE · LIVE', true)}</span></div>` +
            '</div>' +
            '<div class="tm-panel-body no-scroll">' +
            '<div class="tm-dual">' +
            '<div class="tm-dual-col" data-role="core-ai"></div>' +
            '<div class="tm-dual-col" data-role="core-kardashev"></div>' +
            '</div>' +
            '</div>' +
            '</section>' +
            // Panel 3 (Cols 6-9, bottom row): TRAJECTORY
            '<section class="tm-panel" data-panel="trajectory" style="--tm-accent: var(--tm-cyan)">' +
            '<div class="tm-panel-head" style="padding:5px 8px;gap:6px;">' +
            `<div class="tm-panel-title" style="flex-shrink:0;">${icon('lineage', '⟋')}<span>TRAJECTORY</span></div>` +
            `<div class="tm-panel-tools" style="max-width:none;overflow:visible;"><div class="tm-chips" data-role="traj-chips" style="gap:3px;">${metricChips}</div></div>` +
            '</div>' +
            '<div class="tm-panel-body no-scroll">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 10px 0;font-size:10px;color:var(--tm-ink-2);flex-shrink:0;">' +
            '<div data-role="traj-meta" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex:1;min-width:0;"></div>' +
            '<span data-role="traj-stamp" style="flex-shrink:0;"></span>' +
            '</div>' +
            '<div class="tm-chart-box" data-role="traj-chart"></div>' +
            '</div>' +
            '</section>' +
            // Panel 4 (Cols 10-12, top row): SIGNAL WIRE
            '<section class="tm-panel" data-panel="wire" style="--tm-accent: var(--tm-gold)">' +
            '<div class="tm-panel-head" style="padding:5px 8px;gap:6px;">' +
            `<div class="tm-panel-title" style="flex-shrink:0;">${icon('news', '⚡')}<span>SIGNAL WIRE</span></div>` +
            `<div class="tm-panel-tools" style="max-width:none;overflow:visible;"><div class="tm-chips" data-role="wire-chips" style="gap:2px;">${wireChips}</div></div>` +
            '</div>' +
            '<div class="tm-panel-body" data-role="wire-body"></div>' +
            '</section>' +
            // Panel 5 (Cols 10-12, bottom row): GLOBAL PULSE (2×2 Quad)
            '<section class="tm-panel" data-panel="pulse" style="--tm-accent: var(--tm-emerald)">' +
            '<div class="tm-panel-head">' +
            `<div class="tm-panel-title">${icon('scan', '◎')}<span>GLOBAL PULSE</span></div>` +
            `<div class="tm-panel-tools"><span data-role="pulse-stamp">${stampHtml('LIVE TELEMETRY', true)}</span></div>` +
            '</div>' +
            '<div class="tm-panel-body no-scroll">' +
            '<div class="tm-quad" data-role="pulse-quad">' +
            '<div class="tm-quad-tile tm-clickable" data-role="pulse-launch" data-view="world" style="--tile-accent: var(--tm-magenta)"></div>' +
            '<div class="tm-quad-tile tm-clickable" data-role="pulse-commodity" data-view="markets" style="--tile-accent: var(--tm-gold)"></div>' +
            '<div class="tm-quad-tile tm-clickable" data-role="pulse-power" data-view="infra" style="--tile-accent: var(--tm-emerald)"></div>' +
            '<div class="tm-quad-tile tm-clickable" data-role="pulse-cotd" style="--tile-accent: var(--tm-cyan)"></div>' +
            '</div>' +
            '</div>' +
            '</section>' +
            '</div>'
        );
    }

    function refreshCommandLabs(root) {
        const D = getData();
        const body = root.querySelector('[data-role="labs-body"]');
        const countEl = root.querySelector('[data-role="labs-count"]');
        const stampEl = root.querySelector('[data-role="labs-stamp"]');
        if (!body) return;

        const labs =
            typeof D.getLabs === 'function'
                ? D.getLabs({
                      region: cmdState.region,
                      sortBy: cmdState.sortBy,
                      sortDir: cmdState.sortDir,
                  }) || []
                : [];

        const benchStatus = typeof Bench !== 'undefined' && Bench.status ? Bench.status : null;
        const hasLiveArena = Boolean(benchStatus && (benchStatus.arenaFetched || benchStatus.arenaText > 0));
        const stampLabel =
            benchStatus && benchStatus.arenaUpdated
                ? 'ARENA · ' + String(benchStatus.arenaUpdated).slice(5, 10)
                : hasLiveArena
                  ? 'ARENA · LIVE'
                  : 'ARENA · SNAP';

        if (stampEl && setSig(stampEl, 'stamp', stampLabel + '|' + hasLiveArena)) {
            stampEl.innerHTML = stampHtml(stampLabel, hasLiveArena);
        }
        if (countEl && setSig(countEl, 'cnt', String(labs.length))) {
            countEl.textContent = labs.length + ' LABS';
        }

        const sigParts = [cmdState.region, cmdState.sortBy, cmdState.sortDir, labs.length];
        for (let i = 0; i < labs.length; i++) {
            const l = labs[i];
            sigParts.push(
                `${l.id}:${l.topElo || 0}:${l.avgScore ? Number(l.avgScore).toFixed(1) : 0}:${l.valuation || 0}:${l.mw || 0}:${l.modelCount || 0}:${l.flagship ? l.flagship.id : ''}:${l.stock ? l.stock.price : ''}`
            );
        }
        if (!setSig(body, 'labs', sigParts.join('|'))) return;

        if (!labs.length) {
            body.innerHTML = '<div class="tm-empty">No labs matching region filter.</div>';
            return;
        }

        const sortArrow = (col) => (cmdState.sortBy === col ? (cmdState.sortDir === 'desc' ? ' ▼' : ' ▲') : '');
        const sortCls = (col) => `tm-num tm-sortable${cmdState.sortBy === col ? ' is-sorted' : ''}`;

        let rowsHtml = '';
        for (let i = 0; i < labs.length; i++) {
            const l = labs[i];
            const col = safeCol(l.color, '#4ff0ff');
            const reg = String(l.region || '—').toUpperCase();
            const fl = l.flagship || null;
            const idxVal = Number(l.avgScore);
            const hasIdx = isFinite(idxVal) && idxVal > 0;
            const idxPct = hasIdx ? Math.max(4, Math.min(100, idxVal)) : 0;
            const eloVal = Number(l.topElo);
            const hasElo = isFinite(eloVal) && eloVal > 0;
            const eloColor = i === 0 || l.isApex ? 'var(--tm-gold)' : 'var(--tm-cyan)';
            const valStr = fmtValuation(l.valuation, l.valuationStr);
            const mwStr = fmtMw(l.mw);
            const mdlCnt = Number(l.modelCount) || 0;

            const tickerHtml = l.ticker
                ? `<span class="tm-ticker-tag"${
                      l.stock && l.stock.price
                          ? ` data-tip="${esc(l.ticker + ' · ' + fmtStockPrice(l.stock.price) + (l.stock.pct != null ? ' (' + fmtPct(l.stock.pct) + ')' : ''))}"`
                          : ''
                  }>${esc(l.ticker)}</span>`
                : '';

            const crownHtml = l.isApex ? `<span class="tm-crown" data-tip="Apex Frontier Leader">${PIXEL_CROWN_SVG}</span>` : '';

            const flagshipHtml =
                fl && fl.id
                    ? `<span class="tm-cell-trunc tm-clickable" data-entity-kind="model" data-entity-id="${esc(fl.id)}" data-tip="${esc(
                          (fl.name || fl.id) +
                              ' (' +
                              l.name +
                              ')' +
                              (fl.cityScore ? ' · IDX ' + Number(fl.cityScore).toFixed(1) : '') +
                              (fl.elo ? ' · ELO ' + Math.round(fl.elo) : '') +
                              ' — Inspect model'
                      )}" style="max-width:112px;border-bottom:1px dotted rgba(79,240,255,0.35);">${esc(fl.name || fl.id)}</span>`
                    : '<span class="tm-flat">—</span>';

            const rowTip =
                l.name +
                ' · ' +
                mdlCnt +
                ' models' +
                (l.dcCount ? ' · ' + l.dcCount + ' DCs (' + mwStr + ')' : '') +
                (valStr !== '—' ? ' · Valuation ' + valStr : '');

            rowsHtml +=
                `<tr class="tm-clickable" data-entity-kind="lab" data-entity-id="${esc(l.id)}" data-tip="${esc(rowTip)}">` +
                `<td class="tm-num tm-flat" style="padding:5px 5px;">${i + 1}</td>` +
                `<td style="padding:5px 5px;"><span class="tm-lab-cell" style="max-width:142px;"><span class="tm-swatch" style="background:${col};color:${col}"></span>${crownHtml}<span class="tm-lab-cell-name">${esc(l.name)}</span>${tickerHtml}</span></td>` +
                `<td style="padding:5px 4px;"><span class="${regionClass(reg)}">${esc(reg)}</span></td>` +
                `<td style="padding:5px 5px;">${flagshipHtml}</td>` +
                `<td class="tm-num" style="padding:5px 5px;">${
                    hasIdx
                        ? `<span class="tm-mini-bar"><span class="tm-mini-bar-track" style="width:24px;"><span class="tm-mini-bar-fill" style="width:${idxPct.toFixed(0)}%;background:${col}"></span></span><span>${idxVal.toFixed(1)}</span></span>`
                        : '<span class="tm-flat">—</span>'
                }</td>` +
                `<td class="tm-num" style="padding:5px 5px;color:${hasElo ? eloColor : 'var(--tm-ink-3)'};font-weight:700;">${hasElo ? Math.round(eloVal) : '—'}</td>` +
                `<td class="tm-num" style="padding:5px 5px;color:${valStr !== '—' ? 'var(--tm-gold)' : 'var(--tm-ink-3)'};">${esc(valStr)}</td>` +
                `<td class="tm-num" style="padding:5px 5px;color:${mwStr !== '—' ? 'var(--tm-ink-1)' : 'var(--tm-ink-3)'};">${esc(mwStr)}</td>` +
                `<td class="tm-num tm-flat" style="padding:5px 5px;">${mdlCnt > 0 ? mdlCnt : '—'}</td>` +
                '</tr>';
        }

        body.innerHTML =
            '<table class="tm-table tm-labs-table">' +
            '<thead><tr>' +
            '<th style="padding:6px 5px;width:22px;">#</th>' +
            '<th style="padding:6px 5px;">LAB</th>' +
            '<th style="padding:6px 4px;">REG</th>' +
            '<th style="padding:6px 5px;">FLAGSHIP</th>' +
            `<th class="${sortCls('avgScore')}" style="padding:6px 5px;" data-cmd-sort="avgScore" data-tip="Sort by Frontier Index">IDX${sortArrow('avgScore')}</th>` +
            `<th class="${sortCls('elo')}" style="padding:6px 5px;" data-cmd-sort="elo" data-tip="Sort by Peak Arena ELO">ELO${sortArrow('elo')}</th>` +
            `<th class="${sortCls('valuation')}" style="padding:6px 5px;" data-cmd-sort="valuation" data-tip="Sort by VC Valuation">VAL${sortArrow('valuation')}</th>` +
            `<th class="${sortCls('mw')}" style="padding:6px 5px;" data-cmd-sort="mw" data-tip="Sort by Datacenter Power (MW)">MW${sortArrow('mw')}</th>` +
            `<th class="${sortCls('modelCount')}" style="padding:6px 5px;" data-cmd-sort="modelCount" data-tip="Sort by Model Count">MDL${sortArrow('modelCount')}</th>` +
            '</tr></thead>' +
            `<tbody>${rowsHtml}</tbody></table>`;
    }

    function refreshCommandCore(root) {
        const D = getData();
        const C = getCharts();
        const aiBox = root.querySelector('[data-role="core-ai"]');
        const kBox = root.querySelector('[data-role="core-kardashev"]');

        // Left half: Global AI Index
        if (aiBox) {
            const ai = typeof D.getAIIndex === 'function' ? D.getAIIndex() : null;
            const score = ai && isFinite(Number(ai.score)) ? Math.round(Number(ai.score)) : 0;
            const ath = ai && isFinite(Number(ai.ath)) ? Math.round(Number(ai.ath)) : score;
            const comps = ai && Array.isArray(ai.components) ? ai.components : [];
            const aiSig = `${score}|${ath}|${comps.map((c) => `${c.key || c.label}:${Math.round(Number(c.val) || 0)}`).join(',')}`;

            if (setSig(aiBox, 'ai', aiSig)) {
                const bars = comps
                    .map((c) => {
                        const val = Number(c.val) || 0;
                        const max = Number(c.max) || 100;
                        const pct = c.pct != null ? Number(c.pct) : max > 0 ? (val / max) * 100 : 0;
                        const clamped = Math.max(0, Math.min(100, pct));
                        const col = safeCol(c.color, '#4ff0ff');
                        const wt = c.weight != null ? Math.round(Number(c.weight) * (Number(c.weight) <= 1 ? 100 : 1)) : '';
                        const tip =
                            (c.label || c.key) +
                            ': ' +
                            Math.round(clamped) +
                            '%' +
                            (wt ? ' (weight ' + wt + '%)' : '') +
                            (c.max ? ' · ' + fmtNum(val) + ' / ' + fmtNum(max) : '');
                        return (
                            `<div class="tm-comp-row" data-tip="${esc(tip)}">` +
                            `<span class="tm-comp-lbl">${esc(c.label || c.key)}</span>` +
                            ledBarHtml(clamped, col, 10) +
                            `<span class="tm-comp-val" style="color:${col}">${Math.round(clamped)}</span>` +
                            '</div>'
                        );
                    })
                    .join('');

                aiBox.innerHTML =
                    '<div class="tm-hero-kpi">' +
                    `<div class="tm-hero-kicker"><span>GLOBAL AI INDEX</span><span class="tm-badge tm-badge-magenta" data-tip="All-Time High Composite Index">ATH ${esc(ath)}</span></div>` +
                    `<div class="tm-hero-num" style="color:var(--tm-magenta)"><span data-role="ai-score-num">${esc(score)}</span><span class="tm-hero-unit">/ 1000</span></div>` +
                    '</div>' +
                    `<div class="tm-comp-list">${bars || '<div class="tm-empty">Calculating index…</div>'}</div>`;

                flashNum(aiBox.querySelector('[data-role="ai-score-num"]'), 'cmd_ai_score', score);
            }
        }

        // Right half: Kardashev Scale + 5-Pillar Polar Radar
        if (kBox) {
            const k = typeof D.getKardashev === 'function' ? D.getKardashev() : null;
            const score = k && isFinite(Number(k.score)) ? Number(k.score) : 0.7;
            const nm = k && k.nextMilestone ? k.nextMilestone : null;
            const nmLabel = nm && nm.label && nm.label !== 'milestone' ? nm.label : 'Type I Civilisation';
            const nmTarget =
                nm && isFinite(Number(nm.target != null ? nm.target : nm.k))
                    ? Number(nm.target != null ? nm.target : nm.k)
                    : 1.0;
            const nmPct =
                nm && isFinite(Number(nm.pct))
                    ? Math.max(0, Math.min(100, Number(nm.pct)))
                    : Math.max(0, Math.min(100, ((score - 0.7) / Math.max(0.01, nmTarget - 0.7)) * 100));
            const pillars = k && Array.isArray(k.pillars) ? k.pillars : [];

            const kSig = `${score.toFixed(3)}|${nmLabel}@${nmTarget.toFixed(3)}|${pillars.map((p) => `${p.key || p.label}:${Math.round(Number(p.value) || 0)}`).join(',')}`;

            if (setSig(kBox, 'kard', kSig)) {
                const radarSvg =
                    typeof C.radar === 'function' && pillars.length
                        ? C.radar(pillars, { color: '#ffd84a', accent2: '#4ff0ff' })
                        : '<div class="tm-empty">Loading pillars…</div>';

                kBox.innerHTML =
                    '<div class="tm-hero-kpi" style="margin-bottom:5px;">' +
                    `<div class="tm-hero-kicker"><span>KARDASHEV SCALE</span><span class="tm-badge tm-badge-gold">TYPE I</span></div>` +
                    `<div class="tm-hero-num" style="color:var(--tm-gold);font-size:22px;"><span data-role="k-score-num">K ${score.toFixed(3)}</span></div>` +
                    '</div>' +
                    `<div class="tm-milestone-bar" data-tip="${esc('Progress toward ' + nmLabel + ' (K ' + nmTarget.toFixed(3) + ')')}">` +
                    `<div style="display:flex;justify-content:space-between;gap:6px;"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">▲ NEXT: ${esc(nmLabel)}</span><span class="tm-num">@ ${nmTarget.toFixed(3)}</span></div>` +
                    `<div class="tm-hbar-track" style="height:4px;"><div class="tm-hbar-fill" style="width:${nmPct.toFixed(1)}%;background:linear-gradient(90deg,var(--tm-cyan),var(--tm-gold))"></div></div>` +
                    '</div>' +
                    `<div class="tm-radar-wrap">${radarSvg}</div>`;

                flashNum(kBox.querySelector('[data-role="k-score-num"]'), 'cmd_k_score', score);
            }
        }
    }

    function refreshCommandTrajectory(root) {
        const D = getData();
        const C = getCharts();
        const chartBox = root.querySelector('[data-role="traj-chart"]');
        const metaEl = root.querySelector('[data-role="traj-meta"]');
        const stampEl = root.querySelector('[data-role="traj-stamp"]');
        if (!chartBox) return;

        const series = typeof D.getTrajectorySeries === 'function' ? D.getTrajectorySeries(cmdState.metric) : null;
        const pts = series && Array.isArray(series.points) ? series.points : [];
        const srcRaw = String((series && series.source) || '').toLowerCase();
        const isCloud = srcRaw.includes('cloud') || srcRaw.includes('supabase');
        const stampText = isCloud ? 'SUPABASE CLOUD' : srcRaw ? String(series.source).toUpperCase() : 'LOCAL RING';

        if (stampEl && setSig(stampEl, 'traj_stamp', stampText + '|' + isCloud)) {
            stampEl.innerHTML = stampHtml(stampText, isCloud);
        }

        const firstPt = pts.length ? pts[0] : null;
        const lastPt = pts.length ? pts[pts.length - 1] : null;
        const ath = series && series.ath ? series.ath : null;
        const unit = (series && series.unit) || '';
        const col = safeCol(series && series.color, '#4ff0ff');

        const fmtSeriesVal = (v) => {
            if (v == null || !isFinite(Number(v))) return '—';
            const n = Number(v);
            if (cmdState.metric === 'k_scale') return 'K ' + n.toFixed(3);
            if (cmdState.metric === 'bench_ceiling') return n.toFixed(1) + (unit || '%');
            return Math.round(n).toLocaleString('en-US') + (unit ? ' ' + unit : '');
        };

        const metaSig = `${cmdState.metric}|${pts.length}|${firstPt ? firstPt.v : ''}|${lastPt ? lastPt.v : ''}|${ath ? ath.v : ''}`;
        if (metaEl && setSig(metaEl, 'traj_meta', metaSig)) {
            let deltaHtml = '';
            if (firstPt && lastPt && isFinite(Number(firstPt.v)) && isFinite(Number(lastPt.v))) {
                const diff = Number(lastPt.v) - Number(firstPt.v);
                const sign = diff > 0 ? '+' : '';
                const diffStr =
                    cmdState.metric === 'k_scale'
                        ? sign + diff.toFixed(3)
                        : cmdState.metric === 'bench_ceiling'
                          ? sign + diff.toFixed(1)
                          : sign + Math.round(diff);
                deltaHtml = `<span class="tm-num ${deltaClass(diff)}">${esc(diffStr)}</span>`;
            }
            metaEl.innerHTML =
                `<div style="display:flex;align-items:center;gap:8px;">` +
                `<span style="color:var(--tm-ink-0);font-weight:700;">${esc((series && series.label) || cmdState.metric.toUpperCase())}</span>` +
                `<span class="tm-num" style="color:${col};font-weight:700;">${esc(lastPt ? fmtSeriesVal(lastPt.v) : '—')}</span>` +
                `${deltaHtml}</div>` +
                `<div style="display:flex;align-items:center;gap:8px;">` +
                `${ath && ath.v != null ? `<span style="color:var(--tm-gold);">ATH ${esc(fmtSeriesVal(ath.v))}</span>` : ''}` +
                `<span class="tm-flat">${pts.length} PTS</span></div>`;
        }

        const chartSig = `${cmdState.metric}|${stampText}|${pts.length}|${firstPt ? firstPt.t + ':' + firstPt.v : ''}|${lastPt ? lastPt.t + ':' + lastPt.v : ''}|${ath ? ath.v : ''}`;
        if (!setSig(chartBox, 'traj_chart', chartSig)) return;

        if (typeof C.trajectory === 'function' && series) {
            C.trajectory(chartBox, series, { color: col });
        } else {
            chartBox.innerHTML = '<div class="tm-empty">Trajectory telemetry syncing…</div>';
        }
    }

    function refreshCommandWire(root) {
        const D = getData();
        const body = root.querySelector('[data-role="wire-body"]');
        if (!body) return;

        const items =
            typeof D.getSignalWire === 'function'
                ? D.getSignalWire({ filter: cmdState.wireFilter, limit: 40 }) || []
                : [];

        const sig =
            cmdState.wireFilter +
            '|' +
            items.length +
            '|' +
            items
                .slice(0, 18)
                .map((it) => `${(it.id || it.title || '').slice(0, 28)}:${it.ts || ''}`)
                .join('|');

        if (!setSig(body, 'wire', sig)) return;

        if (!items.length) {
            body.innerHTML = '<div class="tm-empty">No signals on this channel yet.</div>';
            return;
        }

        const kindMeta = {
            news: { col: '#4ff0ff', badge: 'tm-badge-cyan' },
            deal: { col: '#4ade80', badge: 'tm-badge-emerald' },
            launch: { col: '#ff4fd8', badge: 'tm-badge-magenta' },
            policy: { col: '#a78bfa', badge: 'tm-badge-violet' },
            supply: { col: '#ff4a5e', badge: 'tm-badge-coral' },
            sim: { col: '#ffd84a', badge: 'tm-badge-gold' },
        };

        let html = '<div class="tm-feed">';
        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const k = String(it.kind || 'news').toLowerCase();
            const km = kindMeta[k] || kindMeta.news;
            const rail = safeCol(it.color || km.col, '#4ff0ff');
            const url = safeUrl(it.url);
            const hasEnt = Boolean(it.entity && it.entity.kind && it.entity.id);
            const entAttrs = hasEnt
                ? ` data-entity-kind="${esc(it.entity.kind)}" data-entity-id="${esc(it.entity.id)}"`
                : '';
            const ago = it.ts ? fmtAgo(it.ts) : '';
            const metaText = [it.meta, ago].filter(Boolean).join(' · ');

            let titleHtml;
            if (url && !hasEnt) {
                titleHtml = `<a class="tm-feed-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(it.title)} <span style="color:var(--tm-cyan);">↗</span></a>`;
            } else {
                titleHtml =
                    `<div class="tm-feed-title">${esc(it.title)}` +
                    (url
                        ? ` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-tip="Open source link" style="color:var(--tm-cyan);text-decoration:none;margin-left:4px;">↗</a>`
                        : '') +
                    '</div>';
            }

            html +=
                `<div class="tm-feed-row${hasEnt ? ' tm-clickable' : ''}" style="--rail:${rail}"${entAttrs}>` +
                '<div class="tm-feed-main">' +
                '<div class="tm-feed-top">' +
                `<span class="tm-badge ${km.badge}">${esc(k.toUpperCase())}</span>` +
                `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.source || '')}</span>` +
                `<span class="tm-feed-meta">${esc(metaText)}</span>` +
                '</div>' +
                titleHtml +
                '</div>' +
                '</div>';
        }
        body.innerHTML = html + '</div>';
    }

    function refreshCommandPulse(root) {
        const D = getData();
        const pulse = typeof D.getGlobalPulse === 'function' ? D.getGlobalPulse() : null;

        // Tile 1: NEXT LAUNCH (live ticking T-xx:xx:xx, jumps to [5] WORLD)
        const launchTile = root.querySelector('[data-role="pulse-launch"]');
        if (launchTile) {
            const nl = pulse && pulse.nextLaunch ? pulse.nextLaunch : null;
            const mission = nl ? nl.name || nl.mission || nl.title || 'Scheduled Launch' : 'Scanning manifest';
            const provider = nl ? nl.provider || nl.agency || nl.lsp || nl.rocket || '' : '';
            let targetMs = null;
            if (nl) {
                if (isFinite(Number(nl.netMs))) targetMs = Number(nl.netMs);
                else if (isFinite(Number(nl.launchMs))) targetMs = Number(nl.launchMs);
                else if (nl.net) {
                    const parsed = Date.parse(nl.net);
                    if (isFinite(parsed)) targetMs = parsed;
                } else if (isFinite(Number(nl.msUntil))) {
                    targetMs = Date.now() + Number(nl.msUntil);
                }
            }
            const cdStr = targetMs != null ? fmtCountdown(targetMs - Date.now()) : nl && nl.countdown ? nl.countdown : 'T-TBD';

            if (setSig(launchTile, 'launch', `${mission}|${provider}`)) {
                launchTile.setAttribute('data-tip', `${mission}${provider ? ' · ' + provider : ''} — Jump to [5] WORLD`);
                launchTile.innerHTML =
                    `<div class="tm-quad-kicker" style="color:var(--tm-magenta);">${icon('rocket', '▲')} NEXT LAUNCH</div>` +
                    `<div class="tm-quad-val" data-role="pulse-launch-cd">${esc(cdStr)}</div>` +
                    `<div class="tm-quad-sub">${esc(provider ? provider + ' · ' + mission : mission)}</div>`;
            } else {
                const cdEl = launchTile.querySelector('[data-role="pulse-launch-cd"]');
                if (cdEl && cdEl.textContent !== cdStr) cdEl.textContent = cdStr;
            }
        }

        // Tile 2: TOP COMMODITY (jumps to [3] MARKETS)
        const commTile = root.querySelector('[data-role="pulse-commodity"]');
        if (commTile) {
            const tc = pulse && pulse.topCommodity ? pulse.topCommodity : null;
            const name = tc ? tc.name || tc.id : 'Port Exchange';
            const price = tc ? tc.price : null;
            const pct = tc
                ? tc.change_pct != null
                    ? tc.change_pct
                    : tc.changePct != null
                      ? tc.changePct
                      : tc.pct != null
                        ? tc.pct
                        : tc.delta
                : null;
            const st = normalizeSupplyStatus(tc ? tc.supply_status || tc.status : 'normal');

            if (setSig(commTile, 'comm', `${name}|${price}|${pct}|${st.label}`)) {
                commTile.setAttribute('data-tip', `${name} · ${fmtUnitPrice(price)} (${fmtPct(pct)}) — Jump to [3] MARKETS`);
                commTile.innerHTML =
                    `<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;"><span class="tm-quad-kicker" style="color:var(--tm-gold);">TOP COMMODITY</span><span class="tm-badge ${st.badgeCls}" style="font-size:7.5px;padding:0 4px;">${esc(st.label)}</span></div>` +
                    `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:4px;"><span class="tm-quad-val">${esc(fmtUnitPrice(price))}</span><span class="tm-num ${deltaClass(pct)}" style="font-size:11px;">${esc(fmtPct(pct))}</span></div>` +
                    `<div class="tm-quad-sub">${esc(name)}</div>`;
            }
        }

        // Tile 3: POWER MIX (live MW + stacked ratio bar, jumps to [4] INFRA)
        const powTile = root.querySelector('[data-role="pulse-power"]');
        if (powTile) {
            const pm = pulse && pulse.powerMix ? pulse.powerMix : null;
            const totalMw = pm && isFinite(Number(pm.totalMw)) ? Number(pm.totalMw) : 0;
            const slices = pm && Array.isArray(pm.slices) ? pm.slices : [];
            const pSig = `${Math.round(totalMw)}|${slices.map((s) => `${s.id || s.label}:${Math.round(Number(s.pct != null ? s.pct : s.value) || 0)}`).join(',')}`;

            if (setSig(powTile, 'power', pSig)) {
                const sumVal =
                    slices.reduce((a, s) => a + Math.max(0, Number(s.value != null ? s.value : s.mw != null ? s.mw : s.pct) || 0), 0) ||
                    1;
                const segs = slices
                    .filter((s) => Number(s.value != null ? s.value : s.mw != null ? s.mw : s.pct) > 0)
                    .map((s) => {
                        const rawV = Number(s.value != null ? s.value : s.mw != null ? s.mw : s.pct) || 0;
                        const w = s.pct != null ? Number(s.pct) : (rawV / sumVal) * 100;
                        const col = safeCol(s.color, '#4ade80');
                        const lbl = s.label || s.name || s.id || '';
                        return `<span class="tm-stack-seg" style="width:${Math.max(2, w).toFixed(1)}%;background:${col};" data-tip="${esc(lbl + ': ' + w.toFixed(0) + '%' + (s.mw != null ? ' (' + fmtMw(s.mw) + ')' : ''))}"></span>`;
                    })
                    .join('');

                const breakdownTip = slices.length
                    ? slices
                          .slice(0, 5)
                          .map((s) => `${s.label || s.id} ${Math.round(Number(s.pct || 0))}%`)
                          .join(' · ') + ' — Jump to [4] INFRA'
                    : 'Live city power grid — Jump to [4] INFRA';

                powTile.setAttribute('data-tip', breakdownTip);
                powTile.innerHTML =
                    `<div class="tm-quad-kicker" style="color:var(--tm-emerald);">POWER MIX</div>` +
                    `<div class="tm-quad-val">${esc(totalMw > 0 ? fmtMw(totalMw) : '—')}</div>` +
                    `<div class="tm-stack-bar">${segs || '<span class="tm-stack-seg" style="width:100%;background:var(--tm-bd);"></span>'}</div>`;
            }
        }

        // Tile 4: CITIZEN OF THE DAY (opens model inspector!)
        const cotdTile = root.querySelector('[data-role="pulse-cotd"]');
        if (cotdTile) {
            const c = pulse && pulse.citizenOfDay ? pulse.citizenOfDay : null;
            const id = c && c.id ? c.id : '';
            const name = c ? c.name || c.id : 'Selecting spotlight…';
            const lab = c ? c.labName || c.lab || '' : '';
            const elo = c && isFinite(Number(c.elo)) && Number(c.elo) > 0 ? Math.round(Number(c.elo)) : null;
            const col = safeCol(c && (c.labColor || c.color), '#ffd84a');

            if (setSig(cotdTile, 'cotd', `${id}|${name}|${lab}|${elo}`)) {
                if (id) {
                    cotdTile.setAttribute('data-entity-kind', 'model');
                    cotdTile.setAttribute('data-entity-id', id);
                    cotdTile.setAttribute('data-tip', `Citizen of the Day: ${name}${lab ? ' (' + lab + ')' : ''} — Inspect model`);
                } else {
                    cotdTile.removeAttribute('data-entity-kind');
                    cotdTile.removeAttribute('data-entity-id');
                }
                cotdTile.innerHTML =
                    `<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;"><span class="tm-quad-kicker" style="color:var(--tm-cyan);">${icon('crown', '★')} CITIZEN</span>${elo ? `<span class="tm-num" style="font-size:9.5px;color:var(--tm-gold);font-weight:700;">ELO ${elo}</span>` : ''}</div>` +
                    `<div class="tm-quad-val" style="font-size:12px;">${esc(name)}</div>` +
                    `<div class="tm-quad-sub" style="display:flex;align-items:center;gap:5px;"><span class="tm-swatch" style="background:${col};color:${col}"></span><span>${esc(lab || 'Frontier Model')}</span></div>`;
            }
        }
    }

    Terminal.Views.command = {
        id: 'command',
        label: 'COMMAND',
        key: '1',
        icon: 'grid',

        render(stageEl) {
            if (!stageEl) return;
            stageEl.innerHTML = buildCommandSkeleton();
            const grid = stageEl.querySelector('.tm-ws-command');
            if (!grid) return;

            grid.addEventListener('click', (e) => {
                // Region filter chips
                const regBtn = e.target.closest('[data-cmd-region]');
                if (regBtn) {
                    const reg = regBtn.getAttribute('data-cmd-region');
                    if (reg && reg !== cmdState.region) {
                        cmdState.region = reg;
                        grid.querySelectorAll('[data-cmd-region]').forEach((b) => {
                            b.classList.toggle('active', b.getAttribute('data-cmd-region') === reg);
                        });
                        refreshCommandLabs(grid);
                    }
                    return;
                }

                // Lab table sort headers
                const sortTh = e.target.closest('[data-cmd-sort]');
                if (sortTh) {
                    const col = sortTh.getAttribute('data-cmd-sort');
                    if (col) {
                        if (cmdState.sortBy === col) {
                            cmdState.sortDir = cmdState.sortDir === 'desc' ? 'asc' : 'desc';
                        } else {
                            cmdState.sortBy = col;
                            cmdState.sortDir = 'desc';
                        }
                        refreshCommandLabs(grid);
                    }
                    return;
                }

                // Trajectory metric toggle chips
                const metricBtn = e.target.closest('[data-cmd-metric]');
                if (metricBtn) {
                    const m = metricBtn.getAttribute('data-cmd-metric');
                    if (m && m !== cmdState.metric) {
                        cmdState.metric = m;
                        grid.querySelectorAll('[data-cmd-metric]').forEach((b) => {
                            b.classList.toggle('active', b.getAttribute('data-cmd-metric') === m);
                        });
                        refreshCommandTrajectory(grid);
                    }
                    return;
                }

                // Signal Wire filter chips
                const wireBtn = e.target.closest('[data-cmd-wire]');
                if (wireBtn) {
                    const wf = wireBtn.getAttribute('data-cmd-wire');
                    if (wf && wf !== cmdState.wireFilter) {
                        cmdState.wireFilter = wf;
                        grid.querySelectorAll('[data-cmd-wire]').forEach((b) => {
                            b.classList.toggle('active', b.getAttribute('data-cmd-wire') === wf);
                        });
                        refreshCommandWire(grid);
                    }
                }
            });

            this.refresh(stageEl);
        },

        refresh(stageEl) {
            if (!stageEl) return;
            const grid = stageEl.querySelector('.tm-ws-command');
            if (!grid) return;
            refreshCommandLabs(grid);
            refreshCommandCore(grid);
            refreshCommandTrajectory(grid);
            refreshCommandWire(grid);
            refreshCommandPulse(grid);
        },
    };

    // ─── [2] FRONTIER VIEW ───────────────────────────────────────────────────────────────────────

    const frState = {
        board: 'live',
        search: '',
        sortBy: 'cityScore',
        sortDir: 'desc',
        fallbackCompareIds: [],
    };

    const FR_BOARDS = [
        { id: 'live', label: 'LIVE', defaultSort: 'cityScore' },
        { id: 'agents', label: 'AGENTS', defaultSort: 'SWE_PRO' },
        { id: 'reasoning', label: 'REASONING', defaultSort: 'HLE' },
        { id: 'arena', label: 'ARENA', defaultSort: 'ELO' },
        { id: 'knowledge', label: 'KNOWLEDGE', defaultSort: 'MMMLU' },
        { id: 'archive', label: 'ARCHIVE', defaultSort: 'MMLU' },
    ];

    const CMP_MODERN_EXAMS = [
        { key: 'GPQA', label: 'GPQA Diamond' },
        { key: 'SWE_PRO', label: 'SWE-bench Pro' },
        { key: 'SWE', label: 'SWE-bench Verified' },
        { key: 'HLE', label: "Humanity's Last Exam" },
        { key: 'ARCAGI', label: 'ARC-AGI-2' },
        { key: 'TB', label: 'Terminal-Bench' },
        { key: 'AIME', label: 'AIME 2025' },
        { key: 'FRONTIERMATH', label: 'FrontierMath' },
        { key: 'OSWORLD', label: 'OSWorld' },
        { key: 'MMMU_PRO', label: 'MMMU-Pro' },
    ];

    function buildFrontierSkeleton() {
        const boardTabs = FR_BOARDS.map(
            (b) =>
                `<button type="button" class="tm-subtab${frState.board === b.id ? ' active' : ''}" data-fr-board="${b.id}">${b.label}</button>`
        ).join('');

        return (
            '<div class="tm-grid tm-ws-frontier">' +
            // Panel 1 (Left full-height): 28-EXAM BENCHMARK MATRIX
            '<section class="tm-panel tm-panel-hero" data-panel="bench" style="--tm-accent: var(--tm-cyan)">' +
            '<div class="tm-panel-head">' +
            `<div class="tm-panel-title">${icon('bench', '▣')}<span>28-EXAM BENCHMARK OBSERVATORY</span><span class="tm-badge" data-role="fr-count">—</span></div>` +
            '<div class="tm-panel-tools"><span data-role="fr-stamp"></span></div>' +
            '</div>' +
            // Persistent toolbar (never overwritten during 4Hz refresh -> search input keeps focus!)
            '<div class="tm-toolbar-row" style="justify-content:space-between;flex-wrap:wrap;">' +
            `<div class="tm-subtabs" data-role="fr-boards">${boardTabs}</div>` +
            '<div style="display:flex;align-items:center;gap:8px;">' +
            '<span style="font-size:8.5px;color:var(--tm-ink-2);white-space:nowrap;" data-tip="Cyan dot = live ZeroEval/Arena feed; dim = stored snapshot"><span style="color:var(--tm-cyan);">●</span> LIVE · <span style="opacity:0.55;">DIM</span> STORED</span>' +
            `<input type="search" class="tm-input" data-role="fr-search" placeholder="Filter model or lab…" value="${esc(frState.search)}" autocomplete="off" spellcheck="false" style="width:168px;" />` +
            '</div>' +
            '</div>' +
            '<div class="tm-panel-body" data-role="fr-table-wrap" style="overflow-x:auto;"></div>' +
            '</section>' +
            // Panel 2 (Right top): PRICE WAR ROI SCATTER
            '<section class="tm-panel" data-panel="roi" style="--tm-accent: var(--tm-magenta)">' +
            '<div class="tm-panel-head">' +
            `<div class="tm-panel-title">${icon('costs', '◈')}<span>PRICE WAR · QUALITY vs COST ROI</span></div>` +
            `<div class="tm-panel-tools"><span data-role="fr-roi-stamp">${stampHtml('PARETO FRONTIER', false)}</span></div>` +
            '</div>' +
            '<div class="tm-panel-body no-scroll">' +
            '<div class="tm-chart-box" data-role="fr-roi-chart"></div>' +
            '<div data-role="fr-roi-legend" style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 10px 6px;font-size:9px;color:var(--tm-ink-2);border-top:1px solid var(--tm-bd-soft);flex-shrink:0;flex-wrap:wrap;"></div>' +
            '</div>' +
            '</section>' +
            // Panel 3 (Right bottom): HEAD-TO-HEAD MODEL COMPARATOR
            '<section class="tm-panel" data-panel="compare" style="--tm-accent: var(--tm-gold)">' +
            '<div class="tm-panel-head">' +
            `<div class="tm-panel-title">${icon('xray', '⇄')}<span>HEAD-TO-HEAD COMPARATOR</span><span class="tm-badge tm-badge-gold" data-role="fr-cmp-badge">0 / 3</span></div>` +
            '<div class="tm-panel-tools"><button type="button" class="tm-btn tm-btn-sm" data-fr-cmp-reset="1" data-tip="Auto-load top 3 frontier models">TOP 3</button></div>' +
            '</div>' +
            '<div class="tm-panel-body" data-role="fr-cmp-body"></div>' +
            '</section>' +
            '</div>'
        );
    }

    function getActiveCompareIds(liveRows) {
        if (typeof Terminal._ensureCompareSeed === 'function') {
            Terminal._ensureCompareSeed();
        }
        const ids = Array.isArray(Terminal.compareIds) ? Terminal.compareIds.filter(Boolean) : [];
        if (ids.length > 0) return ids.slice(0, 3);
        if (Terminal._compareUserEdited) return [];
        if (Array.isArray(liveRows) && liveRows.length > 0) {
            frState.fallbackCompareIds = liveRows.slice(0, 3).map((r) => r.id);
        } else if (!frState.fallbackCompareIds.length && typeof getData().getBenchmarks === 'function') {
            const d = getData().getBenchmarks({ board: 'live', sortBy: 'cityScore', sortDir: 'desc' });
            if (d && Array.isArray(d.rows)) {
                frState.fallbackCompareIds = d.rows.slice(0, 3).map((r) => r.id);
            }
        }
        return frState.fallbackCompareIds.slice(0, 3);
    }

    function refreshFrontierTable(root) {
        const D = getData();
        const wrap = root.querySelector('[data-role="fr-table-wrap"]');
        const countEl = root.querySelector('[data-role="fr-count"]');
        const stampEl = root.querySelector('[data-role="fr-stamp"]');
        if (!wrap) return null;

        const data =
            typeof D.getBenchmarks === 'function'
                ? D.getBenchmarks({
                      board: frState.board,
                      search: frState.search,
                      sortBy: frState.sortBy,
                      sortDir: frState.sortDir,
                  })
                : null;

        const cols = data && Array.isArray(data.columns) ? data.columns : [];
        const rows = data && Array.isArray(data.rows) ? data.rows : [];
        const st = (data && data.status) || (typeof Bench !== 'undefined' && Bench.status) || {};
        const isLive = Boolean(st.zeModels > 0 || st.arenaText > 0 || st.zeAt || st.arenaFetched);
        const stampLabel =
            st.zeModels > 0
                ? `ZEROEVAL · ${st.zeModels} LIVE`
                : st.arenaText > 0
                  ? `ARENA · ${st.arenaText}`
                  : '28-EXAM SUITE';

        if (stampEl && setSig(stampEl, 'fr_stamp', `${stampLabel}|${isLive}`)) {
            stampEl.innerHTML = stampHtml(stampLabel, isLive);
        }
        if (countEl && setSig(countEl, 'fr_cnt', `${rows.length}|${frState.board}`)) {
            countEl.textContent = `${rows.length} MODELS`;
        }

        const activeCmp = getActiveCompareIds(frState.board === 'live' && !frState.search ? rows : null);
        const cmpSet = new Set(activeCmp);

        const cap = Math.min(rows.length, 150);
        const sigParts = [
            frState.board,
            frState.search,
            frState.sortBy,
            frState.sortDir,
            rows.length,
            activeCmp.join(','),
            cols.map((c) => c.key).join(','),
        ];
        for (let i = 0; i < cap; i++) {
            const r = rows[i];
            sigParts.push(`${r.id}:${r.cityScore || 0}:${r.elo || 0}:${r.isLiveAny ? 1 : 0}`);
        }
        if (!setSig(wrap, 'fr_table', sigParts.join('|'))) return rows;

        if (!rows.length) {
            wrap.innerHTML = `<div class="tm-empty">${
                frState.search
                    ? `No models match "${esc(frState.search)}" on the ${esc(frState.board.toUpperCase())} board.`
                    : 'Loading 28-exam benchmark scores…'
            }</div>`;
            return rows;
        }

        const sortArrow = (k) => (frState.sortBy === k ? (frState.sortDir === 'desc' ? ' ▼' : ' ▲') : '');
        const sortCls = (k) => `tm-num tm-sortable${frState.sortBy === k ? ' is-sorted' : ''}`;

        const thPad = 'padding:5px 4px;font-size:8px;letter-spacing:0.05em;';
        const tdPad = 'padding:5px 4px;font-size:10.5px;';

        let thCols = '';
        for (let c = 0; c < cols.length; c++) {
            const col = cols[c];
            const tip = (col.label || col.key) + (col.desc ? ' — ' + col.desc : '');
            const compactLbl = BENCH_SHORT_COMPACT[col.key] || col.short || col.label || col.key;
            thCols += `<th class="${sortCls(col.key)}" style="${thPad}" data-fr-sort="${esc(col.key)}" data-tip="${esc(tip)}">${esc(compactLbl)}${sortArrow(col.key)}</th>`;
        }

        let tbody = '';
        for (let i = 0; i < cap; i++) {
            const r = rows[i];
            const labCol = safeCol(r.labColor, '#4ff0ff');
            const isCmp = cmpSet.has(r.id);
            const idxVal = Number(r.cityScore);
            const hasIdx = isFinite(idxVal) && idxVal > 0;
            const costStr = fmtCost(r.avgCost != null ? r.avgCost : r.costIn);
            const costTip =
                r.costIn != null || r.costOut != null
                    ? `Input: ${fmtCost(r.costIn)}/1M · Output: ${fmtCost(r.costOut)}/1M`
                    : 'API pricing unavailable';

            let tdScores = '';
            for (let c = 0; c < cols.length; c++) {
                const col = cols[c];
                const cell = readBenchScore(r, col.key);
                if (cell.val == null) {
                    tdScores += `<td class="tm-num tm-flat" style="${tdPad}">—</td>`;
                } else {
                    const str = formatBenchVal(cell.val, col.key, col.scale);
                    const isElo = col.scale === 'elo' || col.key === 'ELO' || col.key === 'ELO_CODE';
                    const colStyle = cell.live
                        ? isElo
                            ? 'color:var(--tm-gold);font-weight:700;'
                            : 'color:var(--tm-ink-0);font-weight:600;'
                        : 'color:var(--tm-ink-2);opacity:0.68;';
                    tdScores +=
                        `<td class="tm-num" style="${tdPad}${colStyle}" data-tip="${esc((col.label || col.key) + ': ' + str + (cell.live ? ' (Live feed)' : ' (Stored snapshot)'))}">` +
                        `${cell.live ? '<span style="color:var(--tm-cyan);font-size:6.5px;margin-right:1px;">●</span>' : ''}${esc(str)}</td>`;
                }
            }

            tbody +=
                `<tr class="tm-clickable" data-entity-kind="model" data-entity-id="${esc(r.id)}">` +
                `<td class="tm-num tm-flat" style="${tdPad}">${i + 1}</td>` +
                `<td style="${tdPad}"><span class="tm-lab-cell" style="max-width:136px;gap:5px;"><span class="tm-swatch" style="background:${labCol};color:${labCol}"></span><span style="min-width:0;overflow:hidden;"><span class="tm-lab-cell-name" style="display:block;">${esc(r.name || r.id)}</span><span style="display:block;font-size:8.5px;font-weight:400;color:var(--tm-ink-2);overflow:hidden;text-overflow:ellipsis;">${esc(r.labName || r.lab || '')}${r.isLiveAny ? ' · <span style="color:var(--tm-emerald);">LIVE</span>' : ''}</span></span></span></td>` +
                `<td class="tm-num" style="${tdPad}color:${hasIdx ? 'var(--tm-cyan)' : 'var(--tm-ink-3)'};font-weight:700;">${hasIdx ? idxVal.toFixed(1) : '—'}</td>` +
                tdScores +
                `<td class="tm-num" data-tip="${esc(costTip)}" style="${tdPad}color:${costStr !== '—' ? 'var(--tm-ink-1)' : 'var(--tm-ink-3)'};">${esc(costStr)}</td>` +
                `<td class="tm-num tm-flat" style="${tdPad}">${esc(fmtCtx(r.ctx))}</td>` +
                `<td style="${tdPad}text-align:right;"><button type="button" class="tm-btn tm-btn-sm${isCmp ? ' tm-btn-gold' : ''}" data-compare-id="${esc(r.id)}" data-tip="${esc(isCmp ? 'Remove from comparator' : 'Compare side-by-side (max 3)')}" style="padding:1px 4px;font-size:8px;letter-spacing:0.02em;">${isCmp ? '✓ CMP' : '+CMP'}</button></td>` +
                '</tr>';
        }

        wrap.innerHTML =
            '<table class="tm-table tm-bench-table">' +
            '<thead><tr>' +
            `<th style="${thPad}width:20px;">#</th>` +
            `<th style="${thPad}">MODEL / LAB</th>` +
            `<th class="${sortCls('cityScore')}" style="${thPad}" data-fr-sort="cityScore" data-tip="Weighted Frontier Index">IDX${sortArrow('cityScore')}</th>` +
            thCols +
            `<th class="${sortCls('avgCost')}" style="${thPad}" data-fr-sort="avgCost" data-tip="Blended API price per 1M tokens">$/1M${sortArrow('avgCost')}</th>` +
            `<th class="${sortCls('ctx')}" style="${thPad}" data-fr-sort="ctx" data-tip="Context Window Tokens">CTX${sortArrow('ctx')}</th>` +
            `<th style="${thPad}text-align:right;">CMP</th>` +
            '</tr></thead>' +
            `<tbody>${tbody}</tbody></table>`;

        return rows;
    }

    function refreshFrontierRoi(root) {
        const D = getData();
        const C = getCharts();
        const chartEl = root.querySelector('[data-role="fr-roi-chart"]');
        const legendEl = root.querySelector('[data-role="fr-roi-legend"]');
        const stampEl = root.querySelector('[data-role="fr-roi-stamp"]');
        if (!chartEl) return;

        const roi = typeof D.getRoiPoints === 'function' ? D.getRoiPoints() : null;
        const pts = roi && Array.isArray(roi.points) ? roi.points : [];
        const pareto = roi && Array.isArray(roi.pareto) ? roi.pareto : [];

        if (stampEl && setSig(stampEl, 'roi_stamp', String(pts.length))) {
            stampEl.innerHTML = stampHtml(`PARETO · ${pts.length} MODELS`, false);
        }

        const sig = `${pts.length}|${pareto.map((p) => `${p.id}:${Math.round((p.score || 0) * 10)}`).join(',')}`;
        if (!setSig(chartEl, 'roi_scatter', sig)) return;

        if (typeof C.roiScatter === 'function' && pts.length) {
            C.roiScatter(chartEl, roi, {
                onSelect(id) {
                    if (id && typeof Terminal.openEntity === 'function') {
                        Terminal.openEntity('model', id);
                    }
                },
            });
        } else {
            chartEl.innerHTML = '<div class="tm-empty">Pricing & frontier score data syncing…</div>';
        }

        if (legendEl) {
            const ptById = {};
            pts.forEach((p) => {
                ptById[p.id] = p;
            });
            const topPareto = pareto
                .slice(-4)
                .reverse()
                .map((p) => {
                    const full = ptById[p.id] || p;
                    return `<span class="tm-chip tm-clickable" data-entity-kind="model" data-entity-id="${esc(p.id)}" data-tip="${esc(
                        (full.name || p.id) + ' · ' + fmtCost(p.cost) + '/1M · IDX ' + Number(p.score || 0).toFixed(1)
                    )}" style="max-width:136px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(full.name || p.id)}</span>`;
                })
                .join('');

            legendEl.innerHTML =
                '<span style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0;"><span style="display:inline-block;width:12px;height:2px;background:var(--tm-magenta);box-shadow:0 0 6px var(--tm-magenta);"></span><span>PARETO · LOG $/1M vs IDX</span></span>' +
                `<div class="tm-chips" style="flex-wrap:wrap;gap:3px;min-width:0;">${topPareto}</div>`;
        }
    }

    function resolveCompareModels(ids) {
        const D = getData();
        const rowMap = {};
        if (typeof D.getBenchmarks === 'function') {
            const live = D.getBenchmarks({ board: 'live', sortBy: 'cityScore', sortDir: 'desc' });
            if (live && Array.isArray(live.rows)) {
                live.rows.forEach((r) => {
                    rowMap[r.id] = r;
                });
            }
        }

        const models = [];
        for (let i = 0; i < ids.length; i++) {
            const id = ids[i];
            const row = rowMap[id];
            const ent = typeof D.getEntity === 'function' ? D.getEntity('model', id) : null;
            if (!row && !ent) continue;

            const mergedScores = Object.assign({}, row && row.scores ? row.scores : {});
            if (ent) {
                if (ent.scores && typeof ent.scores === 'object') {
                    Object.keys(ent.scores).forEach((k) => {
                        if (mergedScores[k] == null) mergedScores[k] = ent.scores[k];
                    });
                }
                if (Array.isArray(ent.benchmarks)) {
                    ent.benchmarks.forEach((b) => {
                        if (b && b.id && b.val != null && mergedScores[b.id] == null) {
                            mergedScores[b.id] = { val: b.val, live: Boolean(b.live) };
                        }
                    });
                }
            }

            models.push({
                id,
                name: (row && row.name) || (ent && ent.name) || id,
                lab: (row && (row.labName || row.lab)) || (ent && (ent.labName || ent.lab)) || '',
                labColor: (row && row.labColor) || (ent && (ent.labColor || ent.color)) || '#4ff0ff',
                elo: (row && row.elo) || (ent && ent.elo) || null,
                eloCode: (row && row.eloCode) || (ent && ent.eloCode) || null,
                cityScore: (row && row.cityScore) || (ent && (ent.cityScore || ent.frontierScore)) || null,
                costIn:
                    row && row.costIn != null
                        ? row.costIn
                        : ent && ent.costIn != null
                          ? ent.costIn
                          : ent && ent.cost_in != null
                            ? ent.cost_in
                            : null,
                costOut:
                    row && row.costOut != null
                        ? row.costOut
                        : ent && ent.costOut != null
                          ? ent.costOut
                          : ent && ent.cost_out != null
                            ? ent.cost_out
                            : null,
                ctx: (row && row.ctx) || (ent && ent.ctx) || null,
                scores: mergedScores,
            });
        }
        return models;
    }

    function refreshFrontierComparator(root, liveRows) {
        const body = root.querySelector('[data-role="fr-cmp-body"]');
        const badge = root.querySelector('[data-role="fr-cmp-badge"]');
        if (!body) return;

        const ids = getActiveCompareIds(liveRows);
        const models = resolveCompareModels(ids);

        if (badge && setSig(badge, 'cmp_b', String(models.length))) {
            badge.textContent = `${models.length} / 3`;
        }

        const sig = models
            .map((m) => `${m.id}:${m.elo || 0}:${m.cityScore || 0}:${Object.keys(m.scores).length}`)
            .join('|');
        if (!setSig(body, 'cmp_body', sig)) return;

        if (!models.length) {
            body.innerHTML =
                '<div class="tm-empty">Click <b>+CMP</b> on any 2–3 models in the Benchmark Matrix to compare head-to-head.</div>';
            return;
        }

        const maxOf = (fn) => {
            let best = -Infinity;
            models.forEach((m) => {
                const v = Number(fn(m));
                if (isFinite(v) && v > 0 && v > best) best = v;
            });
            return best > -Infinity ? best : null;
        };
        const minOf = (fn) => {
            let best = Infinity;
            models.forEach((m) => {
                const v = Number(fn(m));
                if (isFinite(v) && v > 0 && v < best) best = v;
            });
            return best < Infinity ? best : null;
        };

        const bestElo = maxOf((m) => m.elo);
        const bestIdx = maxOf((m) => m.cityScore);
        const bestIn = minOf((m) => m.costIn);
        const bestOut = minOf((m) => m.costOut);
        const bestCtx = maxOf((m) => m.ctx);
        const isWin = (val, best) => best != null && val != null && Math.abs(Number(val) - best) < 0.001;

        let colsHtml = `<div class="tm-cmp-grid" style="grid-template-columns:repeat(${models.length}, minmax(0, 1fr));">`;
        for (let i = 0; i < models.length; i++) {
            const m = models[i];
            const col = safeCol(m.labColor, '#4ff0ff');
            colsHtml +=
                `<div class="tm-cmp-col" style="--col-accent:${col}">` +
                '<div class="tm-cmp-head">' +
                '<div style="min-width:0;">' +
                `<div class="tm-cmp-name tm-clickable" data-entity-kind="model" data-entity-id="${esc(m.id)}" data-tip="Inspect ${esc(m.name)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(m.name)}</div>` +
                `<div style="font-size:9px;color:var(--tm-ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(m.lab)}</div>` +
                '</div>' +
                `<button type="button" class="tm-btn tm-btn-sm" data-compare-id="${esc(m.id)}" data-tip="Remove from comparator" style="padding:0 5px;flex-shrink:0;">×</button>` +
                '</div>' +
                `<div class="tm-cmp-row"><span class="tm-flat">ELO</span><span class="tm-num" style="color:${isWin(m.elo, bestElo) ? 'var(--tm-gold);font-weight:700' : 'var(--tm-cyan)'}">${m.elo ? Math.round(m.elo) : '—'}</span></div>` +
                `<div class="tm-cmp-row"><span class="tm-flat">FRONTIER</span><span class="tm-num" style="color:${isWin(m.cityScore, bestIdx) ? 'var(--tm-emerald);font-weight:700' : 'var(--tm-ink-1)'}">${m.cityScore ? Number(m.cityScore).toFixed(1) : '—'}</span></div>` +
                `<div class="tm-cmp-row"><span class="tm-flat">IN / OUT</span><span class="tm-num" style="color:${isWin(m.costIn, bestIn) || isWin(m.costOut, bestOut) ? 'var(--tm-emerald)' : 'var(--tm-ink-1)'}">${esc(fmtCost(m.costIn) + ' / ' + fmtCost(m.costOut))}</span></div>` +
                `<div class="tm-cmp-row"><span class="tm-flat">CONTEXT</span><span class="tm-num" style="color:${isWin(m.ctx, bestCtx) ? 'var(--tm-cyan)' : 'var(--tm-ink-2)'}">${esc(fmtCtx(m.ctx))}</span></div>` +
                '</div>';
        }
        colsHtml += '</div>';

        const activeExams = CMP_MODERN_EXAMS.filter((ex) =>
            models.some((m) => readBenchScore(m, ex.key).val != null)
        ).slice(0, 6);

        let barsHtmlOut = '';
        if (activeExams.length) {
            barsHtmlOut = '<div style="padding:0 10px 10px;display:flex;flex-direction:column;gap:6px;">';
            for (let e = 0; e < activeExams.length; e++) {
                const ex = activeExams[e];
                const vals = models.map((m) => readBenchScore(m, ex.key).val);
                const maxVal = vals.reduce((a, v) => (v != null && v > a ? v : a), 0);
                barsHtmlOut +=
                    '<div>' +
                    `<div style="font-size:8.5px;font-weight:700;letter-spacing:0.1em;color:var(--tm-ink-2);margin-bottom:3px;">${esc(ex.label.toUpperCase())}</div>` +
                    '<div style="display:flex;flex-direction:column;gap:2px;">';
                for (let i = 0; i < models.length; i++) {
                    const m = models[i];
                    const v = vals[i];
                    const col = safeCol(m.labColor, '#4ff0ff');
                    const isBest = v != null && maxVal > 0 && Math.abs(v - maxVal) < 0.05;
                    const pct = v != null ? Math.max(2, Math.min(100, v)) : 0;
                    barsHtmlOut +=
                        '<div style="display:grid;grid-template-columns:88px 1fr 34px;align-items:center;gap:6px;font-size:9.5px;">' +
                        `<span style="color:var(--tm-ink-1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(m.name)}</span>` +
                        `<div class="tm-hbar-track" style="height:6px;">${v != null ? `<div class="tm-hbar-fill" style="width:${pct.toFixed(1)}%;--bar-col:${col};opacity:${isBest ? '1' : '0.65'}"></div>` : ''}</div>` +
                        `<span class="tm-num" style="color:${isBest ? 'var(--tm-gold);font-weight:700' : v != null ? 'var(--tm-ink-1)' : 'var(--tm-ink-3)'}">${v != null ? v.toFixed(1) : '—'}</span>` +
                        '</div>';
                }
                barsHtmlOut += '</div></div>';
            }
            barsHtmlOut += '</div>';
        }

        body.innerHTML = colsHtml + barsHtmlOut;
    }

    Terminal.Views.frontier = {
        id: 'frontier',
        label: 'FRONTIER',
        key: '2',
        icon: 'bench',

        render(stageEl) {
            if (!stageEl) return;
            stageEl.innerHTML = buildFrontierSkeleton();
            const grid = stageEl.querySelector('.tm-ws-frontier');
            if (!grid) return;

            const searchEl = grid.querySelector('[data-role="fr-search"]');
            if (searchEl) {
                searchEl.addEventListener('input', () => {
                    frState.search = searchEl.value || '';
                    refreshFrontierTable(grid);
                });
            }

            grid.addEventListener('click', (e) => {
                // Board subtab switch
                const boardBtn = e.target.closest('[data-fr-board]');
                if (boardBtn) {
                    const bId = boardBtn.getAttribute('data-fr-board');
                    if (bId && bId !== frState.board) {
                        frState.board = bId;
                        const spec = FR_BOARDS.find((b) => b.id === bId);
                        frState.sortBy = spec ? spec.defaultSort : 'cityScore';
                        frState.sortDir = 'desc';
                        grid.querySelectorAll('[data-fr-board]').forEach((b) => {
                            b.classList.toggle('active', b.getAttribute('data-fr-board') === bId);
                        });
                        refreshFrontierTable(grid);
                    }
                    return;
                }

                // Sort column header
                const sortTh = e.target.closest('[data-fr-sort]');
                if (sortTh) {
                    const col = sortTh.getAttribute('data-fr-sort');
                    if (col) {
                        if (frState.sortBy === col) {
                            frState.sortDir = frState.sortDir === 'desc' ? 'asc' : 'desc';
                        } else {
                            frState.sortBy = col;
                            frState.sortDir = col === 'avgCost' ? 'asc' : 'desc';
                        }
                        refreshFrontierTable(grid);
                    }
                    return;
                }

                // TOP 3 comparator reset
                const resetBtn = e.target.closest('[data-fr-cmp-reset]');
                if (resetBtn) {
                    e.stopPropagation();
                    Terminal._compareUserEdited = false;
                    if (Array.isArray(Terminal.compareIds)) {
                        Terminal.compareIds.length = 0;
                    }
                    frState.fallbackCompareIds = [];
                    if (typeof Terminal._ensureCompareSeed === 'function') {
                        Terminal._ensureCompareSeed();
                    }
                    const rows = refreshFrontierTable(grid);
                    refreshFrontierComparator(grid, frState.board === 'live' && !frState.search ? rows : null);
                }
            });

            this.refresh(stageEl);
        },

        refresh(stageEl) {
            if (!stageEl) return;
            const grid = stageEl.querySelector('.tm-ws-frontier');
            if (!grid) return;
            const rows = refreshFrontierTable(grid);
            refreshFrontierRoi(grid);
            refreshFrontierComparator(grid, frState.board === 'live' && !frState.search ? rows : null);
        },
    };

    // ─── [3] MARKETS VIEW ────────────────────────────────────────────────────────────────────────

    const mktState = {
        vcTab: 'valuations', // 'valuations' | 'firms'
        eqTab: 'all', // 'all' | 'stocks' | 'crypto'
        portSort: 'delta', // 'delta' | 'price' | 'status' | 'name'
        portDir: 'desc',
    };

    const STOCK_LAB_MAP = {
        ANT: 'anthropic',
        GOOGL: 'google',
        MSFT: 'microsoft',
        META: 'meta',
        NVDA: 'nvidia',
        AMZN: 'amazon',
        AAPL: 'apple',
        BIDU: 'baidu',
        BABA: 'alibaba',
    };

    const STOCK_NAMES = {
        ANT: 'Anthropic',
        NVDA: 'NVIDIA',
        GOOGL: 'Alphabet / DeepMind',
        MSFT: 'Microsoft',
        META: 'Meta Platforms',
        TSM: 'TSMC Foundry',
        ASML: 'ASML Lithography',
        INTC: 'Intel Foundry',
        AMD: 'AMD',
        AVGO: 'Broadcom',
        AMZN: 'Amazon / AWS',
        AAPL: 'Apple',
    };

    function buildMarketsSkeleton() {
        return (
            '<div class="tm-grid tm-ws-markets">' +
            // Panel 1: LAB VALUATIONS & VC ROW
            '<section class="tm-panel tm-panel-hero" data-panel="vc" style="--tm-accent: var(--tm-gold)">' +
            '<div class="tm-panel-head">' +
            `<div class="tm-panel-title">${icon('bag', '$')}<span>LAB VALUATIONS & VC ROW</span></div>` +
            '<div class="tm-panel-tools"><div class="tm-subtabs" data-role="mkt-vc-tabs">' +
            `<button type="button" class="tm-subtab${mktState.vcTab === 'valuations' ? ' active' : ''}" data-mkt-vc="valuations">VALUATIONS</button>` +
            `<button type="button" class="tm-subtab${mktState.vcTab === 'firms' ? ' active' : ''}" data-mkt-vc="firms">VC FIRMS</button>` +
            '</div></div>' +
            '</div>' +
            '<div class="tm-panel-body" data-role="mkt-vc-body"></div>' +
            '</section>' +
            // Panel 2: AI EQUITIES & CRYPTEX
            '<section class="tm-panel" data-panel="equities" style="--tm-accent: var(--tm-cyan)">' +
            '<div class="tm-panel-head">' +
            `<div class="tm-panel-title">${icon('costs', '₿')}<span>AI EQUITIES & CRYPTEX</span></div>` +
            '<div class="tm-panel-tools"><div class="tm-subtabs" data-role="mkt-eq-tabs">' +
            `<button type="button" class="tm-subtab${mktState.eqTab === 'all' ? ' active' : ''}" data-mkt-eq="all">SPLIT</button>` +
            `<button type="button" class="tm-subtab${mktState.eqTab === 'stocks' ? ' active' : ''}" data-mkt-eq="stocks">EQUITIES</button>` +
            `<button type="button" class="tm-subtab${mktState.eqTab === 'crypto' ? ' active' : ''}" data-mkt-eq="crypto">CRYPTEX</button>` +
            '</div><span data-role="mkt-eq-stamp"></span></div>' +
            '</div>' +
            '<div class="tm-panel-body" data-role="mkt-eq-body"></div>' +
            '</section>' +
            // Panel 3: PORT COMMODITY EXCHANGE
            '<section class="tm-panel" data-panel="port" style="--tm-accent: var(--tm-coral)">' +
            '<div class="tm-panel-head">' +
            `<div class="tm-panel-title">${icon('hardware', '⚓')}<span>PORT COMMODITY EXCHANGE</span></div>` +
            '<div class="tm-panel-tools"><span data-role="mkt-port-stamp"></span></div>' +
            '</div>' +
            '<div class="tm-panel-body" data-role="mkt-port-body"></div>' +
            '</section>' +
            // Panel 4: LIVE VC DEALS WIRE
            '<section class="tm-panel" data-panel="deals" style="--tm-accent: var(--tm-emerald)">' +
            '<div class="tm-panel-head">' +
            `<div class="tm-panel-title">${icon('news', '⚡')}<span>LIVE VC DEALS WIRE</span><span class="tm-badge tm-badge-emerald" data-role="mkt-deals-count">—</span></div>` +
            '<div class="tm-panel-tools"><span data-role="mkt-deals-stamp"></span></div>' +
            '</div>' +
            '<div class="tm-panel-body" data-role="mkt-deals-body"></div>' +
            '</section>' +
            '</div>'
        );
    }

    function normalizeFundingList(raw) {
        if (!raw) return [];
        const arr = Array.isArray(raw)
            ? raw
            : Object.keys(raw).map((k) => Object.assign({ id: k }, raw[k] || {}));
        return arr.map((x) => ({
            id: x.id || x.labId || x.lab || '',
            name: x.name || x.labName || x.lab || x.id || '',
            color: x.color || x.labColor || '#ffd84a',
            valuation: Number(x.valuation) || 0,
            valuationStr: x.valuationStr || '',
            total: Number(x.total) || 0,
            totalStr: x.totalStr || '',
            rounds: x.rounds || '',
        }));
    }

    function normalizeFirmsList(raw) {
        if (!raw) return [];
        if (Array.isArray(raw)) return raw;
        return Object.keys(raw).map((k) => Object.assign({ id: k }, raw[k]));
    }

    function normalizeStocksList(raw) {
        if (!raw) return [];
        if (Array.isArray(raw)) {
            return raw.map((s) => {
                const sym = String(s.symbol || s.ticker || '').toUpperCase();
                const price = s.price != null && isFinite(Number(s.price)) ? Number(s.price) : null;
                return {
                    symbol: sym,
                    name: s.name || STOCK_NAMES[sym] || sym,
                    price,
                    change: s.change,
                    changeStr: s.changeStr || '',
                    pct: s.pct != null ? Number(s.pct) : s.changePct != null ? Number(s.changePct) : null,
                    live: Boolean(s.live != null ? s.live : price != null && price > 0),
                    labId: s.labId || (s.entity && s.entity.kind === 'lab' ? s.entity.id : null) || STOCK_LAB_MAP[sym] || null,
                };
            });
        }
        return Object.keys(raw).map((sym) => {
            const q = raw[sym] || {};
            const up = String(sym).toUpperCase();
            const price = q.price != null && isFinite(Number(q.price)) ? Number(q.price) : null;
            const chg = parseFloat(q.change);
            const pct =
                q.pct != null
                    ? Number(q.pct)
                    : price != null && price > 0 && isFinite(chg)
                      ? (chg / (price - chg || price)) * 100
                      : null;
            return {
                symbol: up,
                name: q.name || STOCK_NAMES[up] || up,
                price,
                change: q.change,
                changeStr: q.changeStr || (q.change != null ? String(q.change) : ''),
                pct,
                live: price != null && price > 0,
                labId: q.labId || STOCK_LAB_MAP[up] || null,
            };
        });
    }

    function refreshMarketsVc(root, markets) {
        const body = root.querySelector('[data-role="mkt-vc-body"]');
        if (!body) return;

        if (mktState.vcTab === 'valuations') {
            const list = normalizeFundingList(markets && markets.funding)
                .filter((x) => x.valuation > 0 || x.total > 0)
                .sort((a, b) => (b.valuation || b.total) - (a.valuation || a.total));

            const sig = `val|${list.length}|${list.slice(0, 12).map((x) => `${x.id}:${x.valuation}:${x.total}`).join(',')}`;
            if (!setSig(body, 'mkt_vc', sig)) return;

            if (!list.length) {
                body.innerHTML = '<div class="tm-empty">Valuation ledger loading…</div>';
                return;
            }

            const maxVal = list[0].valuation || list[0].total || 1;
            const totalUsd = list.reduce((acc, x) => {
                const v = x.valuation || 0;
                return acc + (v >= 1e8 ? v : v * 1e6);
            }, 0);

            const items = list.map((x) => {
                const val = x.valuation || x.total;
                const valStr = fmtValuation(x.valuation, x.valuationStr);
                const raisedStr = x.total > 0 ? 'Raised ' + fmtValuation(x.total, x.totalStr) : '';
                return {
                    label: x.name,
                    sub: raisedStr,
                    valueStr: valStr !== '—' ? valStr : fmtValuation(x.total, x.totalStr),
                    pct: Math.max(4, Math.min(100, (val / maxVal) * 100)),
                    color: safeCol(x.color, '#ffd84a'),
                    entity: x.id ? { kind: 'lab', id: x.id } : null,
                    tip: `${x.name} · Val ${valStr}${raisedStr ? ' · ' + raisedStr : ''}${x.rounds ? ' — ' + x.rounds : ''}`,
                };
            });

            body.innerHTML =
                '<div class="tm-kv-grid" style="padding:8px 10px 0;">' +
                `<div class="tm-kv"><span class="tm-kv-k">COMBINED VALUATION</span><span class="tm-kv-v" style="color:var(--tm-gold);">${esc(fmtMoney(totalUsd))}</span></div>` +
                `<div class="tm-kv"><span class="tm-kv-k">TRACKED LABS</span><span class="tm-kv-v" style="color:var(--tm-cyan);">${list.length}</span></div>` +
                `<div class="tm-kv"><span class="tm-kv-k">PEAK LAB</span><span class="tm-kv-v">${esc(list[0].name)}</span></div>` +
                '</div>' +
                barsHtml(items);
        } else {
            const firms = normalizeFirmsList(markets && markets.firms);
            const sig = `firms|${firms.length}|${firms.map((f) => f.id || f.firm || f.name).join(',')}`;
            if (!setSig(body, 'mkt_vc', sig)) return;

            if (!firms.length) {
                body.innerHTML = '<div class="tm-empty">VC Row directory unavailable.</div>';
                return;
            }

            let html = '<div class="tm-card-list">';
            for (let i = 0; i < firms.length; i++) {
                const f = firms[i];
                const col = safeCol(f.color, '#ffd84a');
                const title = f.firm || f.name || f.id;
                const portfolio = Array.isArray(f.portfolio) ? f.portfolio : [];
                const entId = (f.entity && f.entity.id) || f.companyId || f.id || title;

                html +=
                    `<div class="tm-card tm-clickable" data-entity-kind="company" data-entity-id="${esc(entId)}" style="--card-accent:${col}" data-tip="${esc(title + (f.milestone ? ' — ' + f.milestone : ''))}">` +
                    `<div class="tm-card-head"><span class="tm-card-title">${esc(title)}</span>${f.aum ? `<span class="tm-badge tm-badge-gold">${esc(f.aum)}</span>` : ''}</div>` +
                    `<div class="tm-card-sub">${esc([f.partner, f.founded ? 'Est. ' + f.founded : ''].filter(Boolean).join(' · '))}</div>` +
                    (f.recentDeal || f.milestone
                        ? `<div class="tm-card-sub" style="color:var(--tm-ink-1);">${esc(f.recentDeal || f.milestone)}</div>`
                        : '') +
                    (portfolio.length
                        ? `<div class="tm-card-foot">${portfolio
                              .slice(0, 5)
                              .map((p) => `<span class="tm-badge">${esc(p)}</span>`)
                              .join('')}</div>`
                        : '') +
                    '</div>';
            }
            body.innerHTML = html + '</div>';
        }
    }

    function refreshMarketsEquities(root, markets) {
        const body = root.querySelector('[data-role="mkt-eq-body"]');
        const stampEl = root.querySelector('[data-role="mkt-eq-stamp"]');
        if (!body) return;

        const stocks = normalizeStocksList(markets && markets.stocks);
        const crypto = Array.isArray(markets && markets.crypto) ? markets.crypto : [];
        const hasLiveStocks = stocks.some((s) => s.live);
        const hasLiveCrypto = crypto.length > 0;
        const hasLive = hasLiveStocks || hasLiveCrypto;
        const stampLabel =
            hasLiveStocks && hasLiveCrypto
                ? 'FINNHUB · COINGECKO'
                : hasLiveCrypto
                  ? 'COINGECKO · LIVE'
                  : hasLiveStocks
                    ? 'FINNHUB · LIVE'
                    : 'KEY TICKERS · IDLE';

        if (stampEl && setSig(stampEl, 'eq_stamp', `${stampLabel}|${hasLive}`)) {
            stampEl.innerHTML = stampHtml(stampLabel, hasLive);
        }

        const sig =
            mktState.eqTab +
            '|S:' +
            stocks.map((s) => `${s.symbol}:${s.price}:${s.change}`).join(',') +
            '|C:' +
            crypto.map((c) => `${c.symbol || c.name}:${c.price}:${c.change != null ? c.change : c.pct}`).join(',');

        if (!setSig(body, 'mkt_eq', sig)) return;

        const renderStocksTable = () => {
            if (!stocks.length) return '<div class="tm-empty">Finnhub quotes connecting…</div>';
            const priority = ['ANT', 'NVDA', 'GOOGL', 'MSFT', 'META', 'TSM', 'ASML', 'INTC'];
            const ordered = stocks.slice().sort((a, b) => {
                const ia = priority.indexOf(a.symbol);
                const ib = priority.indexOf(b.symbol);
                if (ia !== -1 && ib !== -1) return ia - ib;
                if (ia !== -1) return -1;
                if (ib !== -1) return 1;
                return a.symbol.localeCompare(b.symbol);
            });

            let rows = '';
            for (let i = 0; i < ordered.length; i++) {
                const s = ordered[i];
                const chgVal = s.pct != null && isFinite(s.pct) ? s.pct : parseFloat(s.change);
                const deltaStr =
                    s.pct != null && isFinite(s.pct)
                        ? fmtPct(s.pct)
                        : s.changeStr && s.changeStr !== '—'
                          ? s.changeStr
                          : s.change != null && String(s.change).trim()
                            ? String(s.change)
                            : '—';
                const ent = s.labId
                    ? ` class="tm-clickable" data-entity-kind="lab" data-entity-id="${esc(s.labId)}"`
                    : '';

                rows +=
                    `<tr${ent}>` +
                    `<td><span class="tm-ticker-tag">${esc(s.symbol)}</span></td>` +
                    `<td><span class="tm-cell-trunc" style="max-width:105px;">${esc(s.name)}</span></td>` +
                    `<td class="tm-num" style="color:var(--tm-ink-0);font-weight:700;">${esc(fmtStockPrice(s.price))}</td>` +
                    `<td class="tm-num ${deltaClass(chgVal)}">${esc(deltaStr)}</td>` +
                    '</tr>';
            }
            return (
                '<table class="tm-table">' +
                '<thead><tr><th>TICKER</th><th>EQUITY</th><th class="tm-num">PRICE</th><th class="tm-num">CHG</th></tr></thead>' +
                `<tbody>${rows}</tbody></table>`
            );
        };

        const renderCryptoTable = () => {
            if (!crypto.length) return '<div class="tm-empty">CoinGecko Cryptex connecting…</div>';
            let rows = '';
            for (let i = 0; i < crypto.length; i++) {
                const c = crypto[i];
                const sym = String(c.symbol || '').toUpperCase();
                const pct =
                    c.change != null ? Number(c.change) : c.changePct != null ? Number(c.changePct) : Number(c.pct);
                rows +=
                    `<tr data-tip="${esc((c.name || sym) + ' (' + sym + ')' + (c.marketCap ? ' · MCap ' + fmtMoney(c.marketCap) : ''))}">` +
                    `<td><span class="tm-ticker-tag" style="color:var(--tm-gold);border-color:rgba(255,216,74,0.4);background:rgba(255,216,74,0.08);">${esc(sym)}</span></td>` +
                    `<td><span class="tm-cell-trunc" style="max-width:95px;">${esc(c.name || sym)}</span></td>` +
                    `<td class="tm-num" style="color:var(--tm-ink-0);font-weight:700;">${esc(fmtStockPrice(c.price))}</td>` +
                    `<td class="tm-num ${deltaClass(pct)}">${esc(fmtPct(pct))}</td>` +
                    '</tr>';
            }
            return (
                '<table class="tm-table">' +
                '<thead><tr><th>SYM</th><th>ASSET</th><th class="tm-num">USD</th><th class="tm-num">24H</th></tr></thead>' +
                `<tbody>${rows}</tbody></table>`
            );
        };

        if (mktState.eqTab === 'stocks') {
            body.innerHTML = renderStocksTable();
        } else if (mktState.eqTab === 'crypto') {
            body.innerHTML = renderCryptoTable();
        } else {
            body.innerHTML =
                '<div class="tm-dual" style="height:auto;min-height:100%;">' +
                '<div class="tm-dual-col" style="padding:0;overflow:visible;">' +
                '<div style="padding:5px 8px;background:var(--tm-card);border-bottom:1px solid var(--tm-bd);font-size:8.5px;font-weight:700;letter-spacing:0.12em;color:var(--tm-cyan);">AI & SILICON EQUITIES</div>' +
                renderStocksTable() +
                '</div>' +
                '<div class="tm-dual-col" style="padding:0;overflow:visible;">' +
                '<div style="padding:5px 8px;background:var(--tm-card);border-bottom:1px solid var(--tm-bd);font-size:8.5px;font-weight:700;letter-spacing:0.12em;color:var(--tm-gold);">CRYPTEX · 24H SPOT</div>' +
                renderCryptoTable() +
                '</div>' +
                '</div>';
        }
    }

    function refreshMarketsPort(root, markets) {
        const body = root.querySelector('[data-role="mkt-port-body"]');
        const stampEl = root.querySelector('[data-role="mkt-port-stamp"]');
        if (!body) return;

        const rawList = Array.isArray(markets && markets.commodities) ? markets.commodities : [];
        const items = rawList.map((c) => {
            const pct =
                c.change_pct != null
                    ? Number(c.change_pct)
                    : c.changePct != null
                      ? Number(c.changePct)
                      : c.delta != null
                        ? Number(c.delta)
                        : Number(c.pct) || 0;
            return {
                id: c.id || c.name,
                name: c.name || c.id,
                unit: c.unit || '',
                category: c.category || '',
                desc: c.desc || '',
                price: Number(c.price) || 0,
                pct: isFinite(pct) ? pct : 0,
                st: normalizeSupplyStatus(c.supply_status || c.status),
            };
        });

        const crisisCnt = items.filter((i) => i.st.label === 'CRISIS').length;
        const tightCnt = items.filter((i) => i.st.label === 'TIGHT').length;
        const stampText = `${items.length} ASSETS · ${crisisCnt} CRISIS · ${tightCnt} TIGHT`;
        if (stampEl && setSig(stampEl, 'port_stamp', stampText)) {
            stampEl.innerHTML = stampHtml(stampText, false);
        }

        const dir = mktState.portDir === 'asc' ? 1 : -1;
        items.sort((a, b) => {
            if (mktState.portSort === 'price') return (a.price - b.price) * dir;
            if (mktState.portSort === 'status') return (a.st.rank - b.st.rank || Math.abs(a.pct) - Math.abs(b.pct)) * dir;
            if (mktState.portSort === 'name') return a.name.localeCompare(b.name) * dir;
            return (Math.abs(a.pct) - Math.abs(b.pct)) * dir;
        });

        const sig = `${mktState.portSort}|${mktState.portDir}|${items.map((x) => `${x.id}:${x.price}:${x.pct.toFixed(1)}:${x.st.label}`).join(',')}`;
        if (!setSig(body, 'mkt_port', sig)) return;

        if (!items.length) {
            body.innerHTML = '<div class="tm-empty">Port Commodity Exchange loading…</div>';
            return;
        }

        const sortArrow = (k) => (mktState.portSort === k ? (mktState.portDir === 'desc' ? ' ▼' : ' ▲') : '');
        const sortCls = (k, num) => `${num ? 'tm-num ' : ''}tm-sortable${mktState.portSort === k ? ' is-sorted' : ''}`;

        let rows = '';
        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const tip = `${it.name}${it.unit ? ' (per ' + it.unit + ')' : ''} · Supply: ${it.st.raw.toUpperCase()}${it.desc ? ' — ' + it.desc : ''}`;
            const sub = [it.category ? it.category.toUpperCase() : '', it.unit ? '/ ' + it.unit : ''].filter(Boolean).join(' ');

            rows +=
                `<tr data-tip="${esc(tip)}">` +
                `<td><div style="color:var(--tm-ink-0);font-weight:700;">${esc(it.name)}</div><div style="font-size:9px;color:var(--tm-ink-3);">${esc(sub)}</div></td>` +
                `<td class="tm-num" style="color:var(--tm-ink-0);font-weight:700;">${esc(fmtUnitPrice(it.price))}</td>` +
                `<td class="tm-num ${deltaClass(it.pct)}">${esc(fmtPct(it.pct))}</td>` +
                `<td style="text-align:right;"><span class="tm-badge ${it.st.badgeCls}">${esc(it.st.label)}</span></td>` +
                '</tr>';
        }

        body.innerHTML =
            '<table class="tm-table">' +
            '<thead><tr>' +
            `<th class="${sortCls('name', false)}" data-mkt-port-sort="name">COMMODITY${sortArrow('name')}</th>` +
            `<th class="${sortCls('price', true)}" data-mkt-port-sort="price">PRICE${sortArrow('price')}</th>` +
            `<th class="${sortCls('delta', true)}" data-mkt-port-sort="delta">Δ%${sortArrow('delta')}</th>` +
            `<th class="${sortCls('status', false)}" style="text-align:right;" data-mkt-port-sort="status">SUPPLY${sortArrow('status')}</th>` +
            '</tr></thead>' +
            `<tbody>${rows}</tbody></table>`;
    }

    function refreshMarketsDeals(root, markets) {
        const body = root.querySelector('[data-role="mkt-deals-body"]');
        const countEl = root.querySelector('[data-role="mkt-deals-count"]');
        const stampEl = root.querySelector('[data-role="mkt-deals-stamp"]');
        if (!body) return;

        const deals = Array.isArray(markets && markets.deals) ? markets.deals : [];
        if (countEl && setSig(countEl, 'deals_cnt', String(deals.length))) {
            countEl.textContent = `${deals.length} DEALS`;
        }
        if (stampEl && setSig(stampEl, 'deals_stamp', String(deals.length > 0))) {
            stampEl.innerHTML = stampHtml('VC WIRE · LIVE', deals.length > 0);
        }

        const sig = `${deals.length}|${deals.slice(0, 20).map((d) => `${(d.headline || d.title || '').slice(0, 24)}:${d.amount || ''}`).join('|')}`;
        if (!setSig(body, 'mkt_deals', sig)) return;

        if (!deals.length) {
            body.innerHTML = '<div class="tm-empty">Live VC deal stream syncing from TechCrunch & VentureBeat…</div>';
            return;
        }

        let html = '<div class="tm-feed">';
        for (let i = 0; i < deals.length; i++) {
            const d = deals[i];
            const headline = d.headline || d.title || 'Funding announcement';
            const url = safeUrl(d.url);
            const amt = d.amount || '';
            const round = d.round || '';
            const investors = Array.isArray(d.investors) ? d.investors.join(', ') : d.investors || '';
            const when = d.date || (d.ts ? fmtAgo(d.ts) : '');

            html +=
                '<div class="tm-feed-row" style="--rail:var(--tm-emerald)">' +
                '<div class="tm-feed-main">' +
                '<div class="tm-feed-top">' +
                (amt ? `<span class="tm-badge tm-badge-emerald">${esc(amt)}</span>` : '') +
                (round ? `<span class="tm-badge tm-badge-gold">${esc(round.toUpperCase())}</span>` : '') +
                `<span>${esc(d.source || 'VC Wire')}</span>` +
                `<span class="tm-feed-meta">${esc(when)}</span>` +
                '</div>' +
                (url
                    ? `<a class="tm-feed-title" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(headline)} <span style="color:var(--tm-cyan);">↗</span></a>`
                    : `<div class="tm-feed-title">${esc(headline)}</div>`) +
                (investors ? `<div style="font-size:9px;color:var(--tm-ink-2);margin-top:2px;">Investors: ${esc(investors)}</div>` : '') +
                '</div>' +
                '</div>';
        }
        body.innerHTML = html + '</div>';
    }

    Terminal.Views.markets = {
        id: 'markets',
        label: 'MARKETS',
        key: '3',
        icon: 'costs',

        render(stageEl) {
            if (!stageEl) return;
            stageEl.innerHTML = buildMarketsSkeleton();
            const grid = stageEl.querySelector('.tm-ws-markets');
            if (!grid) return;

            grid.addEventListener('click', (e) => {
                // Panel 1: VALUATIONS / VC FIRMS subtab
                const vcBtn = e.target.closest('[data-mkt-vc]');
                if (vcBtn) {
                    const tab = vcBtn.getAttribute('data-mkt-vc');
                    if (tab && tab !== mktState.vcTab) {
                        mktState.vcTab = tab;
                        grid.querySelectorAll('[data-mkt-vc]').forEach((b) => {
                            b.classList.toggle('active', b.getAttribute('data-mkt-vc') === tab);
                        });
                        const markets = typeof getData().getMarkets === 'function' ? getData().getMarkets() : null;
                        refreshMarketsVc(grid, markets);
                    }
                    return;
                }

                // Panel 2: SPLIT / EQUITIES / CRYPTEX subtab
                const eqBtn = e.target.closest('[data-mkt-eq]');
                if (eqBtn) {
                    const tab = eqBtn.getAttribute('data-mkt-eq');
                    if (tab && tab !== mktState.eqTab) {
                        mktState.eqTab = tab;
                        grid.querySelectorAll('[data-mkt-eq]').forEach((b) => {
                            b.classList.toggle('active', b.getAttribute('data-mkt-eq') === tab);
                        });
                        const markets = typeof getData().getMarkets === 'function' ? getData().getMarkets() : null;
                        refreshMarketsEquities(grid, markets);
                    }
                    return;
                }

                // Panel 3: Port Commodity Exchange sort
                const sortTh = e.target.closest('[data-mkt-port-sort]');
                if (sortTh) {
                    const col = sortTh.getAttribute('data-mkt-port-sort');
                    if (col) {
                        if (mktState.portSort === col) {
                            mktState.portDir = mktState.portDir === 'desc' ? 'asc' : 'desc';
                        } else {
                            mktState.portSort = col;
                            mktState.portDir = col === 'name' ? 'asc' : 'desc';
                        }
                        const markets = typeof getData().getMarkets === 'function' ? getData().getMarkets() : null;
                        refreshMarketsPort(grid, markets);
                    }
                }
            });

            this.refresh(stageEl);
        },

        refresh(stageEl) {
            if (!stageEl) return;
            const grid = stageEl.querySelector('.tm-ws-markets');
            if (!grid) return;
            const markets = typeof getData().getMarkets === 'function' ? getData().getMarkets() : null;
            refreshMarketsVc(grid, markets);
            refreshMarketsEquities(grid, markets);
            refreshMarketsPort(grid, markets);
            refreshMarketsDeals(grid, markets);
        },
    };
})();
