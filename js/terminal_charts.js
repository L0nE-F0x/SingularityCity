/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   THE SINGULARITY DECK — Vector Visualization Engine (`Terminal.Charts`)
   HiDPI SVG charts & instrument primitives matching Singularity City's midnight-indigo + tri-neon DNA:
   - trajectory(containerEl, series, opts)
   - radar(pillars, opts)
   - powerRing(slices, centerTop, centerSub, opts)
   - roiScatter(containerEl, roiData, opts)
   - ledBar(pct, color, segments)
   - sparkOrMeter(values, color, opts)
   - bars(items, opts)
   - stamp(label, isLive)
   ZERO flat-line sparklines: low-variance or <3-point series automatically render segmented LED meters.
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */

Terminal.Charts = (function () {
    'use strict';

    let _uid = 0;

    function uid(prefix) {
        _uid += 1;
        return 'tmc_' + prefix + '_' + _uid;
    }

    function esc(s) {
        if (typeof Terminal !== 'undefined' && typeof Terminal.esc === 'function') {
            return Terminal.esc(s);
        }
        return String(s == null ? '' : s).replace(
            /[&<>'"]/g,
            (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c]
        );
    }

    function safeCol(c, fb) {
        const fallback = fb || '#4ff0ff';
        if (typeof Terminal !== 'undefined' && typeof Terminal.safeCol === 'function') {
            return Terminal.safeCol(c, fallback);
        }
        if (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c.trim())) {
            return c.trim();
        }
        return fallback;
    }

    function clamp(v, lo, hi) {
        const n = Number(v);
        if (!isFinite(n)) return lo;
        return Math.max(lo, Math.min(hi, n));
    }

    function fmtNum(v, decimals, unit) {
        if (typeof v !== 'number' || !isFinite(v)) return '—';
        let str;
        if (decimals != null) {
            str = decimals === 0 ? Math.round(v).toLocaleString('en-US') : v.toFixed(decimals);
        } else if (Math.abs(v) >= 1000) {
            str = Math.round(v).toLocaleString('en-US');
        } else if (Math.abs(v) < 10 && v % 1 !== 0) {
            str = v.toFixed(2);
        } else if (v % 1 !== 0) {
            str = v.toFixed(1);
        } else {
            str = String(v);
        }
        if (!unit) return str;
        if (unit === '%') return str + '%';
        if (unit === 'K') return 'K ' + str;
        return str + ' ' + unit;
    }

    function fmtPrice(cost) {
        if (typeof cost !== 'number' || !isFinite(cost)) return '—';
        if (cost < 0.1) return '$' + cost.toFixed(3);
        if (cost < 1) return '$' + cost.toFixed(2);
        if (cost < 10) return '$' + cost.toFixed(2);
        return '$' + cost.toFixed(1);
    }

    // ─── 1. PROVENANCE STAMP ───
    // Pulsing emerald LED (via CSS .is-live::before) ONLY when isLive === true.
    function stamp(label, isLive) {
        const live = isLive === true;
        return '<span class="tm-stamp' + (live ? ' is-live' : '') + '">' + esc(label || '') + '</span>';
    }

    // ─── 2. SEGMENTED LED METER ───
    function ledBar(pct, color, segments) {
        const segs = Math.max(4, Math.min(32, parseInt(segments, 10) || 12));
        const clamped = clamp(pct, 0, 100);
        const col = safeCol(color, '#4ff0ff');
        let lit = Math.round((clamped / 100) * segs);
        if (clamped > 0 && lit === 0) lit = 1;
        let html = '<div class="tm-led-bar" style="--tm-led-col:' + col + '" aria-valuenow="' + Math.round(clamped) + '">';
        for (let i = 0; i < segs; i++) {
            html += '<span class="tm-led-seg' + (i < lit ? ' on' : '') + '"></span>';
        }
        html += '</div>';
        return html;
    }

    // ─── 3. SPARKLINE OR LED METER (ZERO FLAT-LINES) ───
    function sparkOrMeter(values, color, opts) {
        const o = opts || {};
        const col = safeCol(color, '#4ff0ff');
        const arr = Array.isArray(values) ? values : [];
        const nums = [];
        for (let i = 0; i < arr.length; i++) {
            const raw = arr[i];
            const v = raw && typeof raw === 'object' ? Number(raw.v != null ? raw.v : raw.score) : Number(raw);
            if (isFinite(v)) nums.push(v);
        }

        let min = Infinity;
        let max = -Infinity;
        for (let i = 0; i < nums.length; i++) {
            if (nums[i] < min) min = nums[i];
            if (nums[i] > max) max = nums[i];
        }

        // Enforce Zero Flat-Line Rule: <3 points or zero variance => segmented LED meter
        if (nums.length < 3 || max - min <= 1e-9) {
            const fallbackPct =
                o.fallbackPct != null
                    ? o.fallbackPct
                    : o.pct != null
                      ? o.pct
                      : nums.length
                        ? clamp(nums[nums.length - 1], 0, 100)
                        : 0;
            return ledBar(fallbackPct, col, o.segments || 12);
        }

        const W = o.width || 110;
        const H = o.height || 24;
        const padX = 3;
        const padY = 3;
        const innerW = W - padX * 2;
        const innerH = H - padY * 2;
        const span = max - min;
        const gradId = uid('spk');

        const coords = nums.map((v, i) => {
            const x = padX + (i / (nums.length - 1)) * innerW;
            const y = padY + innerH - ((v - min) / span) * innerH;
            return [x, y];
        });

        const linePts = coords.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
        const areaPts =
            padX.toFixed(1) +
            ',' +
            (H - padY).toFixed(1) +
            ' ' +
            linePts +
            ' ' +
            (W - padX).toFixed(1) +
            ',' +
            (H - padY).toFixed(1);
        const last = coords[coords.length - 1];

        return (
            '<svg class="tm-spark-svg" viewBox="0 0 ' +
            W +
            ' ' +
            H +
            '" width="' +
            W +
            '" height="' +
            H +
            '" style="display:block;overflow:visible">' +
            '<defs><linearGradient id="' +
            gradId +
            '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="' +
            col +
            '" stop-opacity="0.34"/>' +
            '<stop offset="100%" stop-color="' +
            col +
            '" stop-opacity="0.02"/>' +
            '</linearGradient></defs>' +
            '<polygon points="' +
            areaPts +
            '" fill="url(#' +
            gradId +
            ')"/>' +
            '<polyline points="' +
            linePts +
            '" fill="none" stroke="' +
            col +
            '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>' +
            '<circle cx="' +
            last[0].toFixed(1) +
            '" cy="' +
            last[1].toFixed(1) +
            '" r="2.6" fill="' +
            col +
            '" stroke="#0b0918" stroke-width="1"/>' +
            '</svg>'
        );
    }

    // ─── 4. HORIZONTAL PROPORTIONAL BAR LADDER ───
    function bars(items, opts) {
        const list = Array.isArray(items) ? items : [];
        if (!list.length) {
            return '<div class="tm-empty">No data available</div>';
        }
        const o = opts || {};
        let maxNumeric = 0;
        for (let i = 0; i < list.length; i++) {
            const it = list[i];
            if (it && typeof it.value === 'number' && it.value > maxNumeric) maxNumeric = it.value;
        }

        const rowsHtml = list
            .map((it) => {
                if (!it) return '';
                const pct =
                    typeof it.pct === 'number' && isFinite(it.pct)
                        ? clamp(it.pct, 0, 100)
                        : maxNumeric > 0 && typeof it.value === 'number'
                          ? clamp((it.value / maxNumeric) * 100, 0, 100)
                          : 0;
                const col = safeCol(it.color, o.color || '#4ff0ff');
                const clickable = !!(it.entity && it.entity.kind && it.entity.id);
                const entityAttrs = clickable
                    ? ' data-entity-kind="' +
                      esc(it.entity.kind) +
                      '" data-entity-id="' +
                      esc(it.entity.id) +
                      '"'
                    : '';
                const tipAttr = it.tip ? ' data-tip="' + esc(it.tip) + '"' : '';
                const subHtml = it.sub ? '<span class="tm-hbar-sub">' + esc(it.sub) + '</span>' : '';
                const valText =
                    it.valueStr != null
                        ? String(it.valueStr)
                        : it.value != null
                          ? String(it.value)
                          : Math.round(pct) + '%';

                return (
                    '<div class="tm-hbar-row' +
                    (clickable ? ' tm-clickable' : '') +
                    '"' +
                    entityAttrs +
                    tipAttr +
                    '>' +
                    '<div class="tm-hbar-top">' +
                    '<span class="tm-hbar-lbl">' +
                    esc(it.label || '') +
                    subHtml +
                    '</span>' +
                    '<span class="tm-hbar-val">' +
                    esc(valText) +
                    '</span>' +
                    '</div>' +
                    '<div class="tm-hbar-track">' +
                    '<div class="tm-hbar-fill" style="width:' +
                    pct.toFixed(1) +
                    '%;--bar-col:' +
                    col +
                    ';background:linear-gradient(90deg,' +
                    col +
                    'aa,' +
                    col +
                    ')"></div>' +
                    '</div>' +
                    '</div>'
                );
            })
            .join('');

        return '<div class="tm-hbar-list">' + rowsHtml + '</div>';
    }

    // ─── 5. POLAR RADAR (FULL READABLE LABELS, ZERO TRUNCATION) ───
    function radar(pillars, opts) {
        const list = Array.isArray(pillars) ? pillars.filter((p) => p && p.label) : [];
        if (list.length < 3) {
            return '<div class="tm-empty">Insufficient axes for radar</div>';
        }

        const o = opts || {};
        const targetH = o.size ? Math.max(130, Number(o.size)) : o.height || 216;
        const W = o.width || 320;
        const H = o.height || 220;
        const cx = W / 2;
        const cy = H / 2 + 2;
        const R = Math.min(W, H) * 0.305;
        const maxWStyle = Math.round(targetH * (W / H));
        const n = list.length;
        const accent = safeCol(o.color, '#4ff0ff');
        const accent2 = safeCol(o.accent2, '#ff4fd8');
        const gradId = uid('rad');
        const glowId = uid('rglow');

        const angleFor = (i) => (i / n) * Math.PI * 2 - Math.PI / 2;

        // Concentric polygon rings (25%, 50%, 75%, 100%)
        const ringLevels = [0.25, 0.5, 0.75, 1];
        let ringsSvg = '';
        for (let rIdx = 0; rIdx < ringLevels.length; rIdx++) {
            const frac = ringLevels[rIdx];
            const pts = [];
            for (let i = 0; i < n; i++) {
                const a = angleFor(i);
                pts.push((cx + Math.cos(a) * R * frac).toFixed(1) + ',' + (cy + Math.sin(a) * R * frac).toFixed(1));
            }
            const isOuter = rIdx === ringLevels.length - 1;
            ringsSvg +=
                '<polygon points="' +
                pts.join(' ') +
                '" fill="' +
                (isOuter ? 'rgba(18,16,34,0.55)' : 'none') +
                '" stroke="' +
                (isOuter ? '#4a407a' : '#262044') +
                '" stroke-width="' +
                (isOuter ? '1.1' : '0.8') +
                '"' +
                (isOuter ? '' : ' stroke-dasharray="2 2"') +
                '/>';
        }

        // Radial spokes
        let spokesSvg = '';
        for (let i = 0; i < n; i++) {
            const a = angleFor(i);
            const x2 = cx + Math.cos(a) * R;
            const y2 = cy + Math.sin(a) * R;
            spokesSvg +=
                '<line x1="' +
                cx.toFixed(1) +
                '" y1="' +
                cy.toFixed(1) +
                '" x2="' +
                x2.toFixed(1) +
                '" y2="' +
                y2.toFixed(1) +
                '" stroke="#2e2850" stroke-width="0.9"/>';
        }

        // Data polygon + vertex nodes + non-clipped labels
        const dataPts = [];
        let nodesSvg = '';
        let labelsSvg = '';

        for (let i = 0; i < n; i++) {
            const p = list[i];
            const maxVal = typeof p.max === 'number' && p.max > 0 ? p.max : 100;
            const val = clamp(p.value, 0, maxVal);
            const ratio = maxVal > 0 ? val / maxVal : 0;
            const a = angleFor(i);
            const vx = cx + Math.cos(a) * R * Math.max(0.06, ratio);
            const vy = cy + Math.sin(a) * R * Math.max(0.06, ratio);
            const pCol = safeCol(p.color, accent);
            dataPts.push(vx.toFixed(1) + ',' + vy.toFixed(1));

            const tipText =
                p.label +
                ': ' +
                Math.round(val) +
                (maxVal === 100 ? '%' : '/' + maxVal) +
                (p.detail ? ' — ' + p.detail : '');

            // Invisible hit target + glowing vertex dot
            nodesSvg +=
                '<g class="tm-radar-node" data-tip="' +
                esc(tipText) +
                '" style="cursor:pointer">' +
                '<circle cx="' +
                vx.toFixed(1) +
                '" cy="' +
                vy.toFixed(1) +
                '" r="9" fill="transparent"/>' +
                '<circle cx="' +
                vx.toFixed(1) +
                '" cy="' +
                vy.toFixed(1) +
                '" r="5.5" fill="' +
                pCol +
                '" fill-opacity="0.22"/>' +
                '<circle cx="' +
                vx.toFixed(1) +
                '" cy="' +
                vy.toFixed(1) +
                '" r="3.1" fill="' +
                pCol +
                '" stroke="#0b0918" stroke-width="1.2"/>' +
                '</g>';

            // Smart exterior label positioning with generous margin
            const cosA = Math.cos(a);
            const sinA = Math.sin(a);
            const labelR = R + (Math.abs(sinA) > 0.78 ? 18 : 16);
            const lx = cx + cosA * labelR;
            const ly = cy + sinA * labelR;
            const anchor = cosA > 0.25 ? 'start' : cosA < -0.25 ? 'end' : 'middle';
            const dyTitle = sinA < -0.6 ? -6 : sinA > 0.6 ? 6 : -2;
            const dyVal = dyTitle + 10.5;

            labelsSvg +=
                '<g data-tip="' +
                esc(tipText) +
                '" style="cursor:default">' +
                '<text class="tm-radar-lbl" x="' +
                lx.toFixed(1) +
                '" y="' +
                (ly + dyTitle).toFixed(1) +
                '" text-anchor="' +
                anchor +
                '" fill="#cfc8e8">' +
                esc(p.label) +
                '</text>' +
                '<text x="' +
                lx.toFixed(1) +
                '" y="' +
                (ly + dyVal).toFixed(1) +
                '" text-anchor="' +
                anchor +
                '" fill="' +
                pCol +
                '" font-family="JetBrains Mono,monospace" font-size="8.5" font-weight="700">' +
                Math.round(val) +
                '</text>' +
                '</g>';
        }

        return (
            '<svg class="tm-radar-svg" viewBox="0 0 ' +
            W +
            ' ' +
            H +
            '" preserveAspectRatio="xMidYMid meet" style="width:100%;max-width:' +
            maxWStyle +
            'px;height:auto;max-height:' +
            targetH +
            'px">' +
            '<defs>' +
            '<linearGradient id="' +
            gradId +
            '" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="' +
            accent +
            '" stop-opacity="0.34"/>' +
            '<stop offset="100%" stop-color="' +
            accent2 +
            '" stop-opacity="0.18"/>' +
            '</linearGradient>' +
            '<filter id="' +
            glowId +
            '" x="-25%" y="-25%" width="150%" height="150%">' +
            '<feGaussianBlur stdDeviation="2.2" result="blur"/>' +
            '<feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>' +
            '</filter>' +
            '</defs>' +
            ringsSvg +
            spokesSvg +
            '<polygon points="' +
            dataPts.join(' ') +
            '" fill="url(#' +
            gradId +
            ')" stroke="' +
            accent +
            '" stroke-width="1.8" stroke-linejoin="round" filter="url(#' +
            glowId +
            ')"/>' +
            nodesSvg +
            labelsSvg +
            '</svg>'
        );
    }

    // ─── 6. MULTI-COLOR SEGMENTED POWER RING DONUT ───
    function polarToXY(cx, cy, r, deg) {
        const rad = ((deg - 90) * Math.PI) / 180;
        return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
    }

    function donutArcPath(cx, cy, rOuter, rInner, startDeg, endDeg) {
        const sweep = endDeg - startDeg;
        if (sweep >= 359.5) {
            // Full circle as two halves so SVG arc doesn't collapse
            const mid = startDeg + 180;
            return (
                donutArcPath(cx, cy, rOuter, rInner, startDeg, mid - 0.1) +
                ' ' +
                donutArcPath(cx, cy, rOuter, rInner, mid, endDeg - 0.1)
            );
        }
        const p1 = polarToXY(cx, cy, rOuter, startDeg);
        const p2 = polarToXY(cx, cy, rOuter, endDeg);
        const p3 = polarToXY(cx, cy, rInner, endDeg);
        const p4 = polarToXY(cx, cy, rInner, startDeg);
        const largeArc = sweep > 180 ? 1 : 0;
        return [
            'M',
            p1.x.toFixed(2),
            p1.y.toFixed(2),
            'A',
            rOuter.toFixed(2),
            rOuter.toFixed(2),
            0,
            largeArc,
            1,
            p2.x.toFixed(2),
            p2.y.toFixed(2),
            'L',
            p3.x.toFixed(2),
            p3.y.toFixed(2),
            'A',
            rInner.toFixed(2),
            rInner.toFixed(2),
            0,
            largeArc,
            0,
            p4.x.toFixed(2),
            p4.y.toFixed(2),
            'Z',
        ].join(' ');
    }

    function powerRing(slices, centerTop, centerSub, opts) {
        const o = opts || {};
        const size = o.size || 166;
        const vb = 200;
        const cx = 100;
        const cy = 100;
        const rOuter = 86;
        const rInner = 62;
        const glowId = uid('ring');

        const raw = Array.isArray(slices) ? slices : [];
        const active = raw.filter((s) => s && typeof s.value === 'number' && s.value > 0);
        const total = active.reduce((sum, s) => sum + s.value, 0);

        let segmentsSvg = '';
        if (total > 0) {
            const gapDeg = active.length > 1 ? 2.2 : 0;
            let cursor = 0;
            for (let i = 0; i < active.length; i++) {
                const s = active[i];
                const share = s.value / total;
                const pct = typeof s.pct === 'number' ? s.pct : Math.round(share * 1000) / 10;
                const rawSweep = share * 360;
                const sweep = Math.max(2.4, rawSweep - gapDeg);
                const startDeg = cursor + gapDeg / 2;
                const endDeg = Math.min(359.8, startDeg + sweep);
                cursor += rawSweep;

                const col = safeCol(s.color, '#4ff0ff');
                const unitStr = o.unit || 'MW';
                const valFormatted =
                    unitStr === 'MW' && s.value >= 1000000
                        ? (s.value / 1000000).toFixed(2) + ' TW'
                        : unitStr === 'MW' && s.value >= 10000
                          ? (s.value / 1000).toFixed(1) + ' GW'
                          : Math.round(s.value).toLocaleString('en-US') + ' ' + unitStr;
                const tipText =
                    (s.label || s.name || s.id || 'Source') +
                    ' · ' +
                    valFormatted +
                    ' (' +
                    pct.toFixed(1) +
                    '%)';
                const clickable =
                    o.clickable !== false && s.id && String(s.id).indexOf('power_') === 0;
                const entityAttrs = clickable
                    ? ' class="tm-clickable" data-entity-kind="source" data-entity-id="' + esc(s.id) + '"'
                    : '';

                segmentsSvg +=
                    '<path d="' +
                    donutArcPath(cx, cy, rOuter, rInner, startDeg, endDeg) +
                    '" fill="' +
                    col +
                    '" fill-opacity="0.92" stroke="#0b0918" stroke-width="1.2"' +
                    entityAttrs +
                    ' data-tip="' +
                    esc(tipText) +
                    '" style="transition:opacity 0.12s ease;cursor:' +
                    (clickable ? 'pointer' : 'default') +
                    '"/>';
            }
        } else {
            segmentsSvg =
                '<circle cx="' +
                cx +
                '" cy="' +
                cy +
                '" r="' +
                ((rOuter + rInner) / 2).toFixed(1) +
                '" fill="none" stroke="#2e2850" stroke-width="' +
                (rOuter - rInner) +
                '" stroke-dasharray="4 4"/>';
        }

        return (
            '<svg class="tm-ring-svg" viewBox="0 0 ' +
            vb +
            ' ' +
            vb +
            '" width="' +
            size +
            '" height="' +
            size +
            '">' +
            '<defs><filter id="' +
            glowId +
            '" x="-20%" y="-20%" width="140%" height="140%">' +
            '<feGaussianBlur stdDeviation="2.5" result="b"/>' +
            '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
            '</filter></defs>' +
            '<circle cx="' +
            cx +
            '" cy="' +
            cy +
            '" r="' +
            (rOuter + 4) +
            '" fill="none" stroke="#2e2850" stroke-width="0.8" stroke-dasharray="2 4"/>' +
            '<circle cx="' +
            cx +
            '" cy="' +
            cy +
            '" r="' +
            (rInner - 6) +
            '" fill="#0b0918" stroke="#262044" stroke-width="1"/>' +
            '<g filter="url(#' +
            glowId +
            ')">' +
            segmentsSvg +
            '</g>' +
            '<text class="tm-ring-top" x="' +
            cx +
            '" y="' +
            (cy + 2) +
            '" text-anchor="middle">' +
            esc(centerTop || '0 MW') +
            '</text>' +
            '<text class="tm-ring-sub" x="' +
            cx +
            '" y="' +
            (cy + 18) +
            '" text-anchor="middle">' +
            esc(centerSub || 'LIVE GRID') +
            '</text>' +
            '</svg>'
        );
    }

    // ─── 7. INTERACTIVE TRAJECTORY AREA/LINE CHART ───
    function trajectory(containerEl, series, opts) {
        if (!containerEl) return;
        const o = opts || {};
        const col = safeCol((series && series.color) || o.color, '#4ff0ff');
        const unit = (series && series.unit) || o.unit || '';
        const decimals = series && series.decimals != null ? series.decimals : null;
        const pts =
            series && Array.isArray(series.points)
                ? series.points.filter((p) => p && typeof p.v === 'number' && isFinite(p.v))
                : [];

        if (pts.length < 2) {
            const cur = pts.length ? pts[0].v : series ? series.current : null;
            const pctFallback =
                cur == null
                    ? 0
                    : unit === '%'
                      ? clamp(cur, 0, 100)
                      : unit === 'K'
                        ? clamp(((cur - 0.7) / 0.3) * 100, 0, 100)
                        : 65;
            containerEl.innerHTML =
                '<div style="display:flex;flex-direction:column;justify-content:center;gap:8px;height:100%;padding:6px 4px;">' +
                '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;">' +
                '<span style="font-family:var(--tm-font-display,Silkscreen,monospace);font-size:18px;color:' +
                col +
                ';">' +
                esc(fmtNum(cur, decimals, unit)) +
                '</span>' +
                '<span style="font-size:9px;color:var(--tm-ink-3,#645c88);text-transform:uppercase;letter-spacing:0.08em;">Awaiting multi-day cloud snapshots</span>' +
                '</div>' +
                ledBar(pctFallback, col, 18) +
                '</div>';
            return;
        }

        const rect = containerEl.getBoundingClientRect ? containerEl.getBoundingClientRect() : null;
        const W = Math.max(280, Math.round((rect && rect.width) || containerEl.clientWidth || 520));
        const H = Math.max(120, Math.round((rect && rect.height) || containerEl.clientHeight || 168));

        const padL = 44;
        const padR = 14;
        const padT = 18;
        const padB = 22;
        const plotW = Math.max(80, W - padL - padR);
        const plotH = Math.max(48, H - padT - padB);

        let minV = Infinity;
        let maxV = -Infinity;
        for (let i = 0; i < pts.length; i++) {
            if (pts[i].v < minV) minV = pts[i].v;
            if (pts[i].v > maxV) maxV = pts[i].v;
        }
        const ath = series && series.ath && typeof series.ath.v === 'number' ? series.ath : null;
        if (ath && ath.v > maxV) maxV = ath.v;

        const isFlat = maxV - minV <= 1e-9;
        const padVal = isFlat ? Math.max(Math.abs(maxV) * 0.04, unit === 'K' ? 0.01 : 2) : (maxV - minV) * 0.14;
        const yMin = minV - padVal;
        const yMax = maxV + padVal;
        const ySpan = Math.max(1e-6, yMax - yMin);

        const xOf = (i) => padL + (i / (pts.length - 1)) * plotW;
        const yOf = (v) => padT + plotH - ((v - yMin) / ySpan) * plotH;

        const coords = pts.map((p, i) => ({
            x: xOf(i),
            y: yOf(p.v),
            v: p.v,
            label: p.label || '',
            t: p.t,
        }));

        const gradId = uid('traj');
        const glowId = uid('tglow');

        // Horizontal gridlines & Y-axis ticks (4 steps)
        let gridSvg = '';
        const yTicks = 3;
        for (let i = 0; i <= yTicks; i++) {
            const frac = i / yTicks;
            const tv = yMin + (1 - frac) * ySpan;
            const ty = padT + frac * plotH;
            gridSvg +=
                '<line class="tm-chart-grid" x1="' +
                padL +
                '" y1="' +
                ty.toFixed(1) +
                '" x2="' +
                (W - padR) +
                '" y2="' +
                ty.toFixed(1) +
                '"/>' +
                '<text class="tm-chart-tick" x="' +
                (padL - 6) +
                '" y="' +
                (ty + 3).toFixed(1) +
                '" text-anchor="end">' +
                esc(
                    decimals === 3
                        ? tv.toFixed(3)
                        : decimals === 1
                          ? tv.toFixed(1)
                          : Math.round(tv).toLocaleString('en-US')
                ) +
                '</text>';
        }

        // X-axis date ticks (up to 5 evenly spaced)
        let xAxisSvg = '';
        const tickCount = Math.min(5, coords.length);
        const usedIdx = new Set();
        for (let i = 0; i < tickCount; i++) {
            const idx = Math.round((i / Math.max(1, tickCount - 1)) * (coords.length - 1));
            if (usedIdx.has(idx)) continue;
            usedIdx.add(idx);
            const c = coords[idx];
            const anchor = i === 0 ? 'start' : i === tickCount - 1 ? 'end' : 'middle';
            xAxisSvg +=
                '<text class="tm-chart-tick" x="' +
                c.x.toFixed(1) +
                '" y="' +
                (H - 5) +
                '" text-anchor="' +
                anchor +
                '">' +
                esc(c.label) +
                '</text>';
        }

        // Dashed gold ATH reference line
        let athSvg = '';
        if (ath) {
            const ay = yOf(ath.v);
            athSvg =
                '<line class="tm-chart-ath" x1="' +
                padL +
                '" y1="' +
                ay.toFixed(1) +
                '" x2="' +
                (W - padR) +
                '" y2="' +
                ay.toFixed(1) +
                '"/>' +
                '<text x="' +
                (padL + 4) +
                '" y="' +
                Math.max(10, ay - 4).toFixed(1) +
                '" fill="#ffd84a" font-family="JetBrains Mono,monospace" font-size="8" font-weight="700" letter-spacing="0.06em">ATH ' +
                esc(fmtNum(ath.v, decimals, unit)) +
                '</text>';
        }

        const linePts = coords.map((c) => c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ');
        const areaPts =
            coords[0].x.toFixed(1) +
            ',' +
            (padT + plotH).toFixed(1) +
            ' ' +
            linePts +
            ' ' +
            coords[coords.length - 1].x.toFixed(1) +
            ',' +
            (padT + plotH).toFixed(1);
        const last = coords[coords.length - 1];

        const svgHtml =
            '<svg viewBox="0 0 ' +
            W +
            ' ' +
            H +
            '" preserveAspectRatio="xMidYMid meet">' +
            '<defs>' +
            '<linearGradient id="' +
            gradId +
            '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="' +
            col +
            '" stop-opacity="0.30"/>' +
            '<stop offset="100%" stop-color="' +
            col +
            '" stop-opacity="0.02"/>' +
            '</linearGradient>' +
            '<filter id="' +
            glowId +
            '" x="-15%" y="-25%" width="130%" height="150%">' +
            '<feGaussianBlur stdDeviation="2.0" result="b"/>' +
            '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
            '</filter>' +
            '</defs>' +
            gridSvg +
            athSvg +
            '<polygon points="' +
            areaPts +
            '" fill="url(#' +
            gradId +
            ')"/>' +
            '<polyline points="' +
            linePts +
            '" fill="none" stroke="' +
            col +
            '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" filter="url(#' +
            glowId +
            ')"/>' +
            '<circle cx="' +
            last.x.toFixed(1) +
            '" cy="' +
            last.y.toFixed(1) +
            '" r="6.5" fill="' +
            col +
            '" fill-opacity="0.22"/>' +
            '<circle cx="' +
            last.x.toFixed(1) +
            '" cy="' +
            last.y.toFixed(1) +
            '" r="3.2" fill="' +
            col +
            '" stroke="#0b0918" stroke-width="1.2"/>' +
            '<line class="tm-chart-crosshair" data-role="xhair" x1="0" y1="' +
            padT +
            '" x2="0" y2="' +
            (padT + plotH) +
            '" style="display:none"/>' +
            '<circle data-role="xhalo" cx="0" cy="0" r="7" fill="' +
            col +
            '" fill-opacity="0.25" style="display:none;pointer-events:none"/>' +
            '<circle data-role="xdot" cx="0" cy="0" r="3.5" fill="#f6f3ff" stroke="' +
            col +
            '" stroke-width="1.8" style="display:none;pointer-events:none"/>' +
            xAxisSvg +
            '<rect data-role="hit" x="' +
            padL +
            '" y="' +
            padT +
            '" width="' +
            plotW +
            '" height="' +
            plotH +
            '" fill="transparent" style="cursor:crosshair"/>' +
            '</svg>' +
            '<div class="tm-chart-readout" data-role="readout" style="display:none"></div>';

        containerEl.innerHTML = svgHtml;

        const svg = containerEl.querySelector('svg');
        const hit = containerEl.querySelector('[data-role="hit"]');
        const xhair = containerEl.querySelector('[data-role="xhair"]');
        const xhalo = containerEl.querySelector('[data-role="xhalo"]');
        const xdot = containerEl.querySelector('[data-role="xdot"]');
        const readout = containerEl.querySelector('[data-role="readout"]');
        if (!svg || !hit || !xhair || !xdot || !readout) return;

        const firstV = coords[0].v;

        hit.addEventListener('pointermove', (ev) => {
            const box = svg.getBoundingClientRect();
            if (!box.width) return;
            const svgX = ((ev.clientX - box.left) / box.width) * W;
            const t = clamp((svgX - padL) / plotW, 0, 1);
            const idx = Math.round(t * (coords.length - 1));
            const pt = coords[idx];
            if (!pt) return;

            xhair.setAttribute('x1', pt.x.toFixed(1));
            xhair.setAttribute('x2', pt.x.toFixed(1));
            xhair.style.display = '';
            xhalo.setAttribute('cx', pt.x.toFixed(1));
            xhalo.setAttribute('cy', pt.y.toFixed(1));
            xhalo.style.display = '';
            xdot.setAttribute('cx', pt.x.toFixed(1));
            xdot.setAttribute('cy', pt.y.toFixed(1));
            xdot.style.display = '';

            const diff = pt.v - firstV;
            const sign = diff > 0 ? '+' : '';
            const diffStr =
                Math.abs(diff) > 1e-9
                    ? ' <span style="color:' +
                      (diff > 0 ? '#4ade80' : '#ff4a5e') +
                      '">(' +
                      sign +
                      (decimals === 3 ? diff.toFixed(3) : decimals === 1 ? diff.toFixed(1) : Math.round(diff)) +
                      ')</span>'
                    : '';
            readout.innerHTML =
                '<span style="color:#9b92bd;margin-right:6px;">' +
                esc(pt.label) +
                '</span><strong style="color:' +
                col +
                '">' +
                esc(fmtNum(pt.v, decimals, unit)) +
                '</strong>' +
                diffStr;
            readout.style.display = '';
        });

        hit.addEventListener('pointerleave', () => {
            xhair.style.display = 'none';
            xhalo.style.display = 'none';
            xdot.style.display = 'none';
            readout.style.display = 'none';
        });
    }

    // ─── 8. INTERACTIVE LOG-X QUALITY-VS-PRICE ROI SCATTER + PARETO CURVE ───
    function roiScatter(containerEl, roiData, opts) {
        if (!containerEl) return;
        const o = opts || {};
        const pts =
            roiData && Array.isArray(roiData.points)
                ? roiData.points.filter((p) => p && p.cost > 0 && typeof p.score === 'number' && isFinite(p.score))
                : [];
        const pareto = roiData && Array.isArray(roiData.pareto) ? roiData.pareto : [];

        if (!pts.length) {
            containerEl.innerHTML = '<div class="tm-empty">No priced frontier models available</div>';
            return;
        }

        const rect = containerEl.getBoundingClientRect ? containerEl.getBoundingClientRect() : null;
        const W = Math.max(280, Math.round((rect && rect.width) || containerEl.clientWidth || 480));
        const H = Math.max(150, Math.round((rect && rect.height) || containerEl.clientHeight || 220));

        const padL = 38;
        const padR = 18;
        const padT = 16;
        const padB = 26;
        const plotW = Math.max(100, W - padL - padR);
        const plotH = Math.max(70, H - padT - padB);

        let minCost = Infinity;
        let maxCost = -Infinity;
        let minScore = Infinity;
        let maxScore = -Infinity;
        for (let i = 0; i < pts.length; i++) {
            if (pts[i].cost < minCost) minCost = pts[i].cost;
            if (pts[i].cost > maxCost) maxCost = pts[i].cost;
            if (pts[i].score < minScore) minScore = pts[i].score;
            if (pts[i].score > maxScore) maxScore = pts[i].score;
        }

        const logMin = Math.log10(Math.max(0.01, minCost * 0.75));
        const logMax = Math.log10(Math.max(minCost * 2, maxCost * 1.35));
        const logSpan = Math.max(0.5, logMax - logMin);

        const yMin = Math.max(0, Math.floor((minScore - 5) / 10) * 10);
        const yMax = Math.min(100, Math.ceil((maxScore + 4) / 10) * 10);
        const ySpan = Math.max(10, yMax - yMin);

        const xOf = (cost) => padL + ((Math.log10(Math.max(0.005, cost)) - logMin) / logSpan) * plotW;
        const yOf = (score) => padT + plotH - ((score - yMin) / ySpan) * plotH;

        const pGradId = uid('par');
        const pGlowId = uid('pglow');

        // Horizontal Y gridlines
        let gridSvg = '';
        const ySteps = 4;
        for (let i = 0; i <= ySteps; i++) {
            const frac = i / ySteps;
            const sv = yMin + (1 - frac) * ySpan;
            const sy = padT + frac * plotH;
            gridSvg +=
                '<line class="tm-chart-grid" x1="' +
                padL +
                '" y1="' +
                sy.toFixed(1) +
                '" x2="' +
                (W - padR) +
                '" y2="' +
                sy.toFixed(1) +
                '"/>' +
                '<text class="tm-chart-tick" x="' +
                (padL - 5) +
                '" y="' +
                (sy + 3).toFixed(1) +
                '" text-anchor="end">' +
                Math.round(sv) +
                '</text>';
        }

        // Vertical log-X gridlines ($/1M) — skip tick labels near the right-aligned axis caption
        const xCandidates = [0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100];
        const captionReserveX = W - padR - 62;
        let lastTickX = -999;
        for (let i = 0; i < xCandidates.length; i++) {
            const c = xCandidates[i];
            const lx = xOf(c);
            if (lx < padL + 4 || lx > W - padR - 4) continue;
            if (lx - lastTickX < 42) continue;
            lastTickX = lx;
            const lbl = c < 1 ? '$' + c : '$' + c;
            gridSvg +=
                '<line class="tm-chart-grid" x1="' +
                lx.toFixed(1) +
                '" y1="' +
                padT +
                '" x2="' +
                lx.toFixed(1) +
                '" y2="' +
                (padT + plotH) +
                '"/>';
            if (lx <= captionReserveX) {
                gridSvg +=
                    '<text class="tm-chart-tick" x="' +
                    lx.toFixed(1) +
                    '" y="' +
                    (H - 6) +
                    '" text-anchor="middle">' +
                    lbl +
                    '</text>';
            }
        }

        // Axis captions
        gridSvg +=
            '<text class="tm-chart-axis" x="' +
            (W - padR) +
            '" y="' +
            (H - 6) +
            '" text-anchor="end" fill="#645c88">$/1M LOG</text>';

        // Glowing Pareto Frontier polyline
        let paretoSvg = '';
        if (pareto.length >= 2) {
            const pCoords = pareto.map((p) => xOf(p.cost).toFixed(1) + ',' + yOf(p.score).toFixed(1));
            paretoSvg =
                '<polyline points="' +
                pCoords.join(' ') +
                '" fill="none" stroke="url(#' +
                pGradId +
                ')" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" filter="url(#' +
                pGlowId +
                ')"/>';
        }

        // Data nodes (render non-Pareto first, Pareto on top)
        const ordered = pts.slice().sort((a, b) => (a.isPareto ? 1 : 0) - (b.isPareto ? 1 : 0));
        let dotsSvg = '';
        let labelsSvg = '';
        const placedLabels = [];

        for (let i = 0; i < ordered.length; i++) {
            const p = ordered[i];
            const px = xOf(p.cost);
            const py = yOf(p.score);
            const col = safeCol(p.labColor, '#4ff0ff');
            const r = p.isPareto ? 5.2 : 3.8;

            if (p.isPareto) {
                dotsSvg +=
                    '<circle cx="' +
                    px.toFixed(1) +
                    '" cy="' +
                    py.toFixed(1) +
                    '" r="8.5" fill="' +
                    col +
                    '" fill-opacity="0.18" style="pointer-events:none"/>';
            }

            dotsSvg +=
                '<circle class="tm-roi-dot" data-roi-idx="' +
                i +
                '" cx="' +
                px.toFixed(1) +
                '" cy="' +
                py.toFixed(1) +
                '" r="' +
                r +
                '" fill="' +
                col +
                '" fill-opacity="' +
                (p.isPareto ? '1' : '0.78') +
                '" stroke="' +
                (p.isPareto ? '#ffd84a' : '#0b0918') +
                '" stroke-width="' +
                (p.isPareto ? '1.5' : '0.9') +
                '"/>';

            // Collision-avoided label callouts for Pareto frontier models
            if (p.isPareto && placedLabels.length < 5) {
                const tooClose = placedLabels.some(
                    (b) => Math.abs(b.x - px) < 62 && Math.abs(b.y - py) < 15
                );
                if (!tooClose) {
                    placedLabels.push({ x: px, y: py });
                    const nearRight = px > W - padR - 86;
                    const lx = nearRight ? px - 8 : px + 8;
                    const ly = py < padT + 14 ? py + 11 : py - 6;
                    const shortName = p.name.length > 16 ? p.name.slice(0, 15) + '…' : p.name;
                    labelsSvg +=
                        '<text x="' +
                        lx.toFixed(1) +
                        '" y="' +
                        ly.toFixed(1) +
                        '" text-anchor="' +
                        (nearRight ? 'end' : 'start') +
                        '" fill="#f6f3ff" font-family="JetBrains Mono,monospace" font-size="8" font-weight="700" style="pointer-events:none;text-shadow:0 1px 2px #000">' +
                        esc(shortName) +
                        '</text>';
                }
            }
        }

        containerEl.innerHTML =
            '<svg viewBox="0 0 ' +
            W +
            ' ' +
            H +
            '" preserveAspectRatio="xMidYMid meet">' +
            '<defs>' +
            '<linearGradient id="' +
            pGradId +
            '" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0%" stop-color="#4ff0ff"/>' +
            '<stop offset="100%" stop-color="#ff4fd8"/>' +
            '</linearGradient>' +
            '<filter id="' +
            pGlowId +
            '" x="-15%" y="-25%" width="130%" height="150%">' +
            '<feGaussianBlur stdDeviation="2.2" result="b"/>' +
            '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
            '</filter>' +
            '</defs>' +
            gridSvg +
            paretoSvg +
            dotsSvg +
            labelsSvg +
            '</svg>' +
            '<div class="tm-chart-readout" data-role="roi-readout" style="display:none"></div>';

        const svg = containerEl.querySelector('svg');
        const readout = containerEl.querySelector('[data-role="roi-readout"]');
        if (!svg || !readout) return;

        svg.addEventListener('pointerover', (ev) => {
            const dot = ev.target && ev.target.closest ? ev.target.closest('[data-roi-idx]') : null;
            if (!dot) return;
            const p = ordered[parseInt(dot.getAttribute('data-roi-idx'), 10)];
            if (!p) return;
            readout.innerHTML =
                '<strong style="color:' +
                safeCol(p.labColor, '#4ff0ff') +
                '">' +
                esc(p.name) +
                '</strong>' +
                (p.isPareto ? ' <span style="color:#ffd84a">★ PARETO</span>' : '') +
                '<div style="color:#9b92bd;margin-top:2px;">' +
                esc(p.labName || p.lab) +
                ' · ' +
                esc(fmtPrice(p.cost)) +
                '/1M · IDX <strong style="color:#f6f3ff">' +
                Number(p.score).toFixed(1) +
                '</strong>' +
                (p.elo ? ' · ELO ' + p.elo : '') +
                '</div>';
            readout.style.display = '';
        });

        svg.addEventListener('pointerout', (ev) => {
            const dot = ev.target && ev.target.closest ? ev.target.closest('[data-roi-idx]') : null;
            if (!dot) return;
            readout.style.display = 'none';
        });

        svg.addEventListener('click', (ev) => {
            const dot = ev.target && ev.target.closest ? ev.target.closest('[data-roi-idx]') : null;
            if (!dot) return;
            const p = ordered[parseInt(dot.getAttribute('data-roi-idx'), 10)];
            if (!p) return;
            if (typeof o.onSelect === 'function') {
                o.onSelect(p.id);
            } else if (typeof Terminal !== 'undefined' && typeof Terminal.openEntity === 'function') {
                Terminal.openEntity('model', p.id);
            }
        });
    }

    return {
        trajectory,
        radar,
        powerRing,
        roiScatter,
        ledBar,
        sparkOrMeter,
        bars,
        stamp,
    };
})();
