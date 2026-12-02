/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   THE SINGULARITY DECK — WORLD WORKSPACES ([4] INFRA, [5] WORLD, [6] RESEARCH)
   Registers Terminal.Views.infra, Terminal.Views.world, and Terminal.Views.research.
   Classic script (no ES imports/exports). Depends on Terminal core, Terminal.Data, Terminal.Charts.
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */

(function () {
    'use strict';

    if (typeof Terminal === 'undefined') return;
    Terminal.Views = Terminal.Views || {};

    // ─── PERSISTED VIEW STATE (survives workspace switches & 4Hz refreshes) ───
    const state = {
        infra: {
            powerMode: 'city', // 'city' | 'global'
            dcFilter: 'ALL', // 'ALL' | 'DC' | 'FAB' | 'BUILD'
            supplyTab: 'silicon', // 'silicon' | 'wire'
        },
        world: {
            govTab: 'embassy', // 'embassy' | 'court' | 'jail'
            spaceTab: 'launches', // 'launches' | 'orgs'
            safetyTab: 'alignment', // 'alignment' | 'underground'
            sectorTab: 'robotics', // 'robotics' | 'longevity' | 'agents'
        },
        research: {
            arxivQuery: '',
            arxivCat: 'ALL', // 'ALL' | 'cs.AI' | 'cs.LG' | 'cs.CL'
            logFilter: 'ALL', // 'ALL' | 'RELEASE' | 'BENCH' | 'POLICY' | 'MARKET'
            opsTab: 'founders', // 'founders' | 'ops'
            founderQuery: '',
        },
    };

    // ─── SAFE HELPERS ───
    const POWER_COLORS = {
        power_solar: '#ffd84a',
        power_wind: '#4ade80',
        power_nuclear: '#4ff0ff',
        power_coal: '#ff7b4a',
        power_hydro: '#38bdf8',
        power_smr: '#a78bfa',
        power_fusion: '#ff4fd8',
    };

    const MONTH_NAMES = [
        '',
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

    function esc(s) {
        if (Terminal.esc) return Terminal.esc(s);
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function toHexColor(c, fb) {
        const fallback = fb || '#4ff0ff';
        if (typeof c === 'number' && Number.isFinite(c)) {
            const hex = '#' + (c & 0xffffff).toString(16).padStart(6, '0');
            return Terminal.safeCol ? Terminal.safeCol(hex, fallback) : hex;
        }
        return Terminal.safeCol ? Terminal.safeCol(c, fallback) : c || fallback;
    }

    function safeUrl(u) {
        if (Terminal.safeUrl) return Terminal.safeUrl(u);
        if (!u) return '';
        const s = String(u).trim();
        return /^https?:\/\//i.test(s) ? s : '';
    }

    function icon(name, fallback) {
        if (Terminal.icon) return Terminal.icon(name, fallback);
        return esc(fallback || '');
    }

    function setSig(el, key, sig) {
        if (!el) return false;
        if (Terminal.setSig) return Terminal.setSig(el, key, sig);
        const attr = 'data-tm-sig-' + key;
        if (el.getAttribute(attr) === sig) return false;
        el.setAttribute(attr, sig);
        return true;
    }

    function fmtNum(n) {
        if (Terminal.fmt && Terminal.fmt.num) return Terminal.fmt.num(n);
        const v = Number(n);
        if (!Number.isFinite(v)) return '—';
        return Math.round(v).toLocaleString();
    }

    function fmtMw(n) {
        if (Terminal.fmt && Terminal.fmt.mw) return Terminal.fmt.mw(n);
        const v = Number(n);
        if (!Number.isFinite(v)) return '—';
        if (v >= 1000000) return (v / 1000000).toFixed(2) + ' TW';
        if (v >= 1000) return (v / 1000).toFixed(2) + ' GW';
        return Math.round(v).toLocaleString() + ' MW';
    }

    function fmtAgo(ts) {
        if (!ts) return '';
        if (Terminal.fmt && Terminal.fmt.ago) return Terminal.fmt.ago(ts);
        const ms = typeof ts === 'number' ? ts : Date.parse(ts);
        if (!Number.isFinite(ms)) return String(ts);
        const diff = Math.max(0, Date.now() - ms);
        const mins = Math.floor(diff / 60000);
        if (mins < 60) return mins + 'm ago';
        const hrs = Math.floor(mins / 60);
        if (hrs < 48) return hrs + 'h ago';
        return Math.floor(hrs / 24) + 'd ago';
    }

    function fmtCountdown(ms) {
        if (Terminal.fmt && Terminal.fmt.countdown) return Terminal.fmt.countdown(ms);
        if (!Number.isFinite(ms)) return 'T-TBD';
        if (ms <= 0) return 'LAUNCHED';
        const totalSec = Math.floor(ms / 1000);
        const d = Math.floor(totalSec / 86400);
        const h = Math.floor((totalSec % 86400) / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        const pad = (x) => String(x).padStart(2, '0');
        if (d > 0) return 'T-' + d + 'd ' + pad(h) + ':' + pad(m) + ':' + pad(s);
        return 'T-' + pad(h) + ':' + pad(m) + ':' + pad(s);
    }

    function renderStamp(label, isLive) {
        if (Terminal.Charts && Terminal.Charts.stamp) {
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

    function renderLedBar(pct, color, segments) {
        const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
        const col = toHexColor(color, '#4ff0ff');
        const segs = segments || 12;
        if (Terminal.Charts && Terminal.Charts.ledBar) {
            return Terminal.Charts.ledBar(clamped, col, segs);
        }
        const lit = Math.round((clamped / 100) * segs);
        let html = '<span class="tm-led-bar" style="--led-col:' + col + '">';
        for (let i = 0; i < segs; i++) {
            html += '<span class="tm-led-seg' + (i < lit ? ' on' : '') + '"></span>';
        }
        return html + '</span>';
    }

    function renderPowerRing(slices, centerTop, centerSub, opts) {
        if (Terminal.Charts && Terminal.Charts.powerRing) {
            return Terminal.Charts.powerRing(slices, centerTop, centerSub, opts || {});
        }
        return (
            '<div class="tm-hero-kpi"><div class="tm-num">' +
            esc(centerTop) +
            '</div><div class="tm-flat">' +
            esc(centerSub) +
            '</div></div>'
        );
    }

    function renderBars(items, opts) {
        if (Terminal.Charts && Terminal.Charts.bars) {
            return Terminal.Charts.bars(items, opts || {});
        }
        return (items || [])
            .map(function (it) {
                const col = toHexColor(it.color, '#4ff0ff');
                const pct = Math.max(0, Math.min(100, Number(it.pct) || 0));
                return (
                    '<div class="tm-hbar-row">' +
                    '<span>' +
                    esc(it.label) +
                    '</span>' +
                    '<div class="tm-hbar-track"><div class="tm-hbar-fill" style="width:' +
                    pct.toFixed(1) +
                    '%;background:' +
                    col +
                    '"></div></div>' +
                    '<span class="tm-num">' +
                    esc(it.valueStr || '') +
                    '</span></div>'
                );
            })
            .join('');
    }

    function asArray(val) {
        if (Array.isArray(val)) return val;
        if (val && typeof val === 'object') {
            return Object.keys(val).map(function (k) {
                const v = val[k];
                if (v && typeof v === 'object') {
                    return Object.assign({ id: v.id || k }, v);
                }
                return { id: k, value: v };
            });
        }
        return [];
    }

    function syncActiveButtons(root, attr, value) {
        const btns = root.querySelectorAll('[' + attr + ']');
        for (let i = 0; i < btns.length; i++) {
            btns[i].classList.toggle('active', btns[i].getAttribute(attr) === value);
        }
    }

    function badgeStyle(color) {
        const c = toHexColor(color, '#4ff0ff');
        return 'border-color:' + c + ';color:' + c + ';';
    }

    function extractClinicalStage(text) {
        const s = String(text || '');
        if (/phase\s*(iii|3)\b/i.test(s)) return { label: 'PHASE III', color: '#4ade80' };
        if (/phase\s*(ii|2)[ab]?\b/i.test(s)) return { label: 'PHASE II', color: '#4ff0ff' };
        if (/phase\s*(i|1)[ab]?\b/i.test(s)) return { label: 'PHASE I', color: '#ffd84a' };
        if (/clinic|human\s+(?:safety|trial)/i.test(s)) return { label: 'CLINICAL', color: '#a78bfa' };
        if (/preclinical/i.test(s)) return { label: 'PRECLINICAL', color: '#9b92bd' };
        return { label: 'PIPELINE', color: '#ff4fd8' };
    }

    function launchStatusTone(status) {
        const s = String(status || 'TBD').toUpperCase();
        if (s === 'GO' || s === 'SUCCESS') return '#4ade80';
        if (s === 'TBC' || s === 'IN FLIGHT') return '#ffd84a';
        if (s === 'HOLD' || s === 'FAILURE') return '#ff4a5e';
        return '#9b92bd';
    }

    function matchSpaceOrgId(provider, orgs) {
        if (!provider) return '';
        const p = String(provider).toLowerCase();
        if (p.includes('spacex')) return 'spacex';
        if (p.includes('blue origin')) return 'blue_origin';
        if (p.includes('nasa')) return 'nasa';
        if (p.includes('cnsa') || p.includes('casc') || p.includes('china')) return 'cnsa';
        if (p.includes('arianespace') || p.includes('esa')) return 'esa';
        if (p.includes('united launch') || p.includes('ula')) return 'ula';
        if (p.includes('rocket lab')) return 'rocket_lab';
        if (p.includes('isro') || p.includes('indian space')) return 'isro';
        if (p.includes('jaxa') || p.includes('mitsubishi')) return 'jaxa';
        if (p.includes('roscosmos')) return 'roscosmos';
        if (p.includes('relativity')) return 'relativity';
        if (p.includes('firefly')) return 'firefly';
        if (p.includes('stoke')) return 'stoke';
        for (let i = 0; i < (orgs || []).length; i++) {
            const o = orgs[i];
            if (o && o.name && p.includes(String(o.name).toLowerCase().split(' ')[0])) {
                return o.id || '';
            }
        }
        return '';
    }

    let _lazyGlobalGridRequested = false;
    let _lazyArxivInFlight = false;
    let _lazyArxivLastAttempt = 0;

    function ensureGlobalGridLoaded() {
        if (_lazyGlobalGridRequested) return;
        if (typeof API === 'undefined' || API._gridData) return;
        if (typeof API.fetchGlobalGrid !== 'function') return;
        _lazyGlobalGridRequested = true;
        try {
            Promise.resolve(API.fetchGlobalGrid())
                .then(function () {
                    if (typeof Terminal !== 'undefined' && typeof Terminal.requestRefresh === 'function') {
                        Terminal.requestRefresh();
                    }
                })
                .catch(function () {
                    /* graceful degradation */
                });
        } catch (_e) {
            /* graceful degradation */
        }
    }

    function ensureArxivLoaded(force) {
        if (typeof API === 'undefined') return;
        if (!force && Array.isArray(API.arxivPapers) && API.arxivPapers.length > 0) return;
        if (typeof API.fetchArxivPapers !== 'function') return;
        if (_lazyArxivInFlight) return;
        const now = Date.now();
        if (!force && _lazyArxivLastAttempt && now - _lazyArxivLastAttempt < 30000) return;
        _lazyArxivInFlight = true;
        _lazyArxivLastAttempt = now;
        try {
            Promise.resolve(API.fetchArxivPapers({ force: !!force }))
                .catch(function () {
                    /* graceful degradation — API.arxivStatus records the failure */
                })
                .finally(function () {
                    _lazyArxivInFlight = false;
                    if (typeof Terminal !== 'undefined' && typeof Terminal.requestRefresh === 'function') {
                        Terminal.requestRefresh();
                    }
                });
        } catch (_e) {
            _lazyArxivInFlight = false;
        }
    }

    function getInfraData() {
        if (Terminal.Data && typeof Terminal.Data.getInfra === 'function') {
            return Terminal.Data.getInfra() || {};
        }
        return {};
    }

    function getWorldData() {
        if (Terminal.Data && typeof Terminal.Data.getWorld === 'function') {
            return Terminal.Data.getWorld() || {};
        }
        return {};
    }

    function getResearchData() {
        if (Terminal.Data && typeof Terminal.Data.getResearch === 'function') {
            return Terminal.Data.getResearch() || {};
        }
        return {};
    }

    // ════════════════════════════════════════════════════════════════════════════════════════════════
    //  [4] INFRA — POWER, COMPUTE, SILICON SUPPLY & BACKBONE
    // ════════════════════════════════════════════════════════════════════════════════════════════════

    function renderInfraPower(gridEl, infra) {
        const body = gridEl.querySelector('[data-body="infra-power"]');
        const stampSlot = gridEl.querySelector('[data-stamp="infra-power"]');
        const globalChip = gridEl.querySelector('[data-infra-power-mode="global"]');
        if (!body) return;

        const mode = state.infra.powerMode;
        const city = infra.cityPower || {};
        const glob = infra.globalGrid || {};

        if (globalChip) {
            const pc = Number(glob.plantCount) || 69616;
            const pcLabel = pc >= 1000 ? (pc / 1000).toFixed(1) + 'K' : String(pc);
            globalChip.textContent = 'GLOBAL ' + pcLabel + ' PLANTS';
        }

        if (mode === 'global') {
            ensureGlobalGridLoaded();
            const totalTw =
                Number(glob.totalTw) || (Number(glob.totalMw || glob.totalMW) || 0) / 1000000;
            const plantCount = Number(glob.plantCount) || 0;
            const renewPct = Number(glob.renewablePct != null ? glob.renewablePct : glob.renewPct) || 0;
            const rawSources = asArray(glob.sources);
            const rawRegions = asArray(glob.regions || glob.byRegion);
            const fetchedAt = glob.fetchedAt || glob._updatedAt || '';
            const dataSource =
                glob.dataSource || 'IRENA Renewable Capacity · IEA · Global Energy Monitor';

            if (stampSlot) {
                const stSig = 'global:' + plantCount + ':' + fetchedAt;
                if (setSig(stampSlot, 'infra-power-st', stSig)) {
                    stampSlot.innerHTML = renderStamp(
                        plantCount ? (plantCount / 1000).toFixed(1) + 'K PLANTS' : 'GLOBAL GRID',
                        false
                    );
                }
            }

            const sig =
                'global:' +
                totalTw.toFixed(2) +
                ':' +
                plantCount +
                ':' +
                renewPct.toFixed(1) +
                ':' +
                rawSources.length +
                ':' +
                rawRegions.length;
            if (!setSig(body, 'infra-power', sig)) return;

            if (!rawSources.length && !totalTw) {
                body.innerHTML =
                    '<div class="tm-empty">Global power plant dataset loading (69.6K plants)...</div>';
                return;
            }

            const mwOf = function (o) {
                if (!o) return 0;
                if (o.totalMw != null) return Number(o.totalMw) || 0;
                if (o.totalMW != null) return Number(o.totalMW) || 0;
                if (o.mw != null) return Number(o.mw) || 0;
                if (o.gw != null) return (Number(o.gw) || 0) * 1000;
                if (o.tw != null) return (Number(o.tw) || 0) * 1000000;
                return Number(o.value) || 0;
            };

            const totalSourceMw =
                rawSources.reduce(function (acc, s) {
                    return acc + mwOf(s);
                }, 0) || totalTw * 1000000 || 1;

            const slices = rawSources
                .map(function (s, idx) {
                    const mw = mwOf(s);
                    const label = s.type || s.label || s.name || 'Source ' + (idx + 1);
                    return {
                        id: String(label).toLowerCase(),
                        label: label,
                        value: mw,
                        pct: s.pct != null ? Number(s.pct) : (mw / totalSourceMw) * 100,
                        count: Number(s.count) || 0,
                        color: toHexColor(s.color, '#4ff0ff'),
                    };
                })
                .filter(function (s) {
                    return s.value > 0;
                })
                .sort(function (a, b) {
                    return b.value - a.value;
                });

            const ringHtml = renderPowerRing(
                slices,
                totalTw.toFixed(2) + ' TW',
                renewPct.toFixed(1) + '% RENEW',
                { size: 146 }
            );

            const legendRows = slices
                .slice(0, 7)
                .map(function (s) {
                    const gwStr =
                        s.value >= 1000000
                            ? (s.value / 1000000).toFixed(2) + ' TW'
                            : (s.value / 1000).toFixed(0) + ' GW';
                    return (
                        '<div class="tm-kv" data-tip="' +
                        esc(
                            s.label +
                                ': ' +
                                gwStr +
                                ' (' +
                                s.pct.toFixed(1) +
                                '%) · ' +
                                fmtNum(s.count) +
                                ' plants'
                        ) +
                        '">' +
                        '<div style="display:flex;align-items:center;gap:5px;min-width:0">' +
                        '<span class="tm-swatch" style="background:' +
                        s.color +
                        '"></span>' +
                        '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                        esc(s.label) +
                        '</span></div>' +
                        '<div class="tm-num" style="color:' +
                        s.color +
                        '">' +
                        esc(gwStr) +
                        ' <span class="tm-flat">(' +
                        s.pct.toFixed(0) +
                        '%)</span></div>' +
                        '</div>'
                    );
                })
                .join('');

            const maxRegMw =
                rawRegions.reduce(function (m, r) {
                    return Math.max(m, mwOf(r));
                }, 0) || 1;

            const regionColors = [
                '#4ff0ff',
                '#ffd84a',
                '#4ade80',
                '#ff4fd8',
                '#a78bfa',
                '#ff7b4a',
                '#38bdf8',
            ];
            const regionItems = rawRegions
                .slice()
                .sort(function (a, b) {
                    return mwOf(b) - mwOf(a);
                })
                .map(function (r, i) {
                    const mw = mwOf(r);
                    const regName = r.region || r.name || r.label || 'Region';
                    const twVal =
                        mw >= 1000000
                            ? (mw / 1000000).toFixed(2) + ' TW'
                            : (mw / 1000).toFixed(0) + ' GW';
                    return {
                        label: regName,
                        sub: r.count ? fmtNum(r.count) + ' plants' : '',
                        valueStr: twVal,
                        pct: (mw / maxRegMw) * 100,
                        color: regionColors[i % regionColors.length],
                        tip: regName + ': ' + twVal + (r.count ? ' across ' + fmtNum(r.count) + ' plants' : ''),
                    };
                });

            const dateStr = fetchedAt ? String(fetchedAt).slice(0, 10) : '2026';
            body.innerHTML =
                '<div style="display:grid;grid-template-columns:156px 1fr;gap:10px;align-items:center;margin-bottom:10px">' +
                '<div style="display:flex;justify-content:center">' +
                ringHtml +
                '</div>' +
                '<div class="tm-kv-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">' +
                '<div class="tm-kv"><span class="tm-flat">INSTALLED</span><span class="tm-num" style="color:var(--tm-gold)">' +
                esc(totalTw.toFixed(2) + ' TW') +
                '</span></div>' +
                '<div class="tm-kv"><span class="tm-flat">RENEWABLE</span><span class="tm-num tm-up">' +
                esc(renewPct.toFixed(1) + '%') +
                '</span></div>' +
                legendRows +
                '</div></div>' +
                '<div style="margin-bottom:8px">' +
                '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px;text-transform:uppercase">REGIONAL GENERATION CAPACITY</div>' +
                renderBars(regionItems) +
                '</div>' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:6px;border-top:1px solid var(--tm-bd);font-size:10px;color:var(--tm-ink-2)">' +
                '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                esc(dataSource) +
                '</span>' +
                '<span class="tm-badge" style="flex-shrink:0">STAMP ' +
                esc(dateStr) +
                '</span></div>';
            return;
        }

        // ─── CITY SIM LIVE MODE ───
        const sources = asArray(city.sources);
        const normSources = sources.map(function (s) {
            const id = s.id || '';
            const liveMw = Number(
                s.liveMw != null
                    ? s.liveMw
                    : s.outputMw != null
                      ? s.outputMw
                      : s.currentMw != null
                        ? s.currentMw
                        : s.output != null
                          ? s.output
                          : s.value != null
                            ? s.value
                            : s.mw != null
                              ? s.mw
                              : 0
            );
            const ratedMw = Number(
                s.ratedMw != null
                    ? s.ratedMw
                    : s.capacityMw != null
                      ? s.capacityMw
                      : s.maxMw != null
                        ? s.maxMw
                        : s.rated != null
                          ? s.rated
                          : s.mw != null
                            ? s.mw
                            : liveMw
            );
            const col = toHexColor(s.color || POWER_COLORS[id], '#4ff0ff');
            const rawStatus = String(s.status || '').toLowerCase();
            let statusLabel = 'ONLINE';
            let statusColor = '#4ade80';
            if (rawStatus === 'construction' || id === 'power_smr') {
                statusLabel = 'CONSTRUCTION';
                statusColor = '#ffd84a';
            } else if (
                rawStatus === 'pulse' ||
                rawStatus === 'experimental' ||
                s.type === 'experimental' ||
                id === 'power_fusion'
            ) {
                statusLabel = 'PULSE';
                statusColor = '#ff4fd8';
            } else if (liveMw <= 0 && ratedMw > 0) {
                statusLabel = 'STANDBY';
                statusColor = '#9b92bd';
            }
            const utilPct = ratedMw > 0 ? Math.min(100, (liveMw / ratedMw) * 100) : 0;
            return {
                id: id,
                name: s.name || s.label || id,
                liveMw: liveMw,
                ratedMw: ratedMw,
                utilPct: utilPct,
                color: col,
                statusLabel: statusLabel,
                statusColor: statusColor,
                type: s.type || '',
                costMWh: s.costMWh,
                operator: s.operator || '',
                offtaker: s.offtaker || '',
                online: s.online || '',
            };
        });

        const totalMw =
            city.totalMw != null
                ? Number(city.totalMw)
                : normSources.reduce(function (a, s) {
                      return a + s.liveMw;
                  }, 0);
        const capacityMw =
            city.capacityMw != null
                ? Number(city.capacityMw)
                : normSources.reduce(function (a, s) {
                      return a + s.ratedMw;
                  }, 0);
        const utilAll = capacityMw > 0 ? (totalMw / capacityMw) * 100 : 0;
        const rawReserve =
            city.reservePct != null
                ? Number(city.reservePct)
                : capacityMw > 0
                  ? ((capacityMw - totalMw) / capacityMw) * 100
                  : 0;

        let reserveBadge = 'HEALTHY';
        let reserveColor = '#4ade80';
        if (rawReserve < 0) {
            reserveBadge = 'TIGHT';
            reserveColor = '#ff4a5e';
        } else if (rawReserve < 15) {
            reserveBadge = 'TIGHT';
            reserveColor = '#ffd84a';
        }

        if (stampSlot) {
            if (setSig(stampSlot, 'infra-power-st', 'city-live')) {
                stampSlot.innerHTML = renderStamp('GRID · LIVE', true);
            }
        }

        const sig =
            'city:' +
            Math.round(totalMw) +
            ':' +
            Math.round(capacityMw) +
            ':' +
            Math.round(rawReserve) +
            ':' +
            normSources
                .map(function (s) {
                    return s.id + '=' + Math.round(s.liveMw);
                })
                .join(',');

        if (!setSig(body, 'infra-power', sig)) return;

        if (!normSources.length) {
            body.innerHTML = '<div class="tm-empty">Power grid telemetry initializing...</div>';
            return;
        }

        const ringSlices = normSources
            .filter(function (s) {
                return s.liveMw > 0;
            })
            .map(function (s) {
                return {
                    id: s.id,
                    label: s.name,
                    value: s.liveMw,
                    pct: totalMw > 0 ? (s.liveMw / totalMw) * 100 : 0,
                    color: s.color,
                };
            });

        const ringHtml = renderPowerRing(
            ringSlices,
            fmtMw(totalMw),
            utilAll.toFixed(0) + '% CAP',
            { size: 146 }
        );

        const rowsHtml = normSources
            .map(function (s) {
                const tipText =
                    s.name +
                    ' · ' +
                    Math.round(s.liveMw) +
                    ' / ' +
                    Math.round(s.ratedMw) +
                    ' MW' +
                    (s.costMWh ? ' · $' + s.costMWh + '/MWh' : '') +
                    (s.offtaker ? ' · ' + s.offtaker : '');
                return (
                    '<div class="tm-card tm-clickable" data-entity-kind="source" data-entity-id="' +
                    esc(s.id) +
                    '" data-tip="' +
                    esc(tipText) +
                    '" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 8px;align-items:center;padding:6px 8px">' +
                    '<div style="display:flex;align-items:center;gap:6px;min-width:0">' +
                    '<span class="tm-swatch" style="background:' +
                    s.color +
                    '"></span>' +
                    '<span style="font-weight:600;color:var(--tm-ink-0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                    esc(s.name) +
                    '</span>' +
                    '<span class="tm-badge" style="' +
                    badgeStyle(s.statusColor) +
                    'font-size:9px">' +
                    esc(s.statusLabel) +
                    '</span>' +
                    '</div>' +
                    '<div class="tm-num" style="font-size:11px;color:var(--tm-ink-0)">' +
                    esc(Math.round(s.liveMw).toLocaleString()) +
                    '<span class="tm-flat"> / ' +
                    esc(Math.round(s.ratedMw).toLocaleString()) +
                    ' MW</span></div>' +
                    '<div style="grid-column:1 / -1;display:flex;align-items:center;justify-content:space-between;gap:8px">' +
                    renderLedBar(s.utilPct, s.color, 14) +
                    '<span class="tm-num tm-flat" style="font-size:10px">' +
                    esc(s.utilPct.toFixed(0) + '%') +
                    '</span></div></div>'
                );
            })
            .join('');

        body.innerHTML =
            '<div style="display:grid;grid-template-columns:156px 1fr;gap:10px;align-items:center;margin-bottom:10px">' +
            '<div style="display:flex;justify-content:center">' +
            ringHtml +
            '</div>' +
            '<div class="tm-kv-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">' +
            '<div class="tm-kv"><span class="tm-flat">LIVE OUTPUT</span><span class="tm-num" style="color:var(--tm-gold)">' +
            esc(fmtMw(totalMw)) +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">RATED CAP</span><span class="tm-num">' +
            esc(fmtMw(capacityMw)) +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">UTILIZATION</span><span class="tm-num" style="color:var(--tm-cyan)">' +
            esc(utilAll.toFixed(0) + '%') +
            '</span></div>' +
            '<div class="tm-kv" data-tip="Reserve headroom based on active city generation vs capacity">' +
            '<span class="tm-flat">RESERVE</span>' +
            '<div style="display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:nowrap">' +
            '<span class="tm-num" style="color:' +
            reserveColor +
            '">' +
            esc(Math.round(rawReserve) + '%') +
            '</span>' +
            '<span class="tm-badge" style="' +
            badgeStyle(reserveColor) +
            'flex-shrink:0">' +
            esc(reserveBadge) +
            '</span></div></div>' +
            '</div></div>' +
            '<div class="tm-card-list">' +
            rowsHtml +
            '</div>';
    }

    function renderInfraDatacenters(gridEl, infra) {
        const body = gridEl.querySelector('[data-body="infra-dc"]');
        if (!body) return;

        const all = asArray(infra.datacenters);
        const filter = state.infra.dcFilter;

        let totalMw = 0;
        let activeDcs = 0;
        let fabCount = 0;
        let buildCount = 0;
        let maxMw = 1;

        const normalized = all.map(function (dc) {
            const mw =
                Number(
                    dc.powerMw != null ? dc.powerMw : dc.power_mw != null ? dc.power_mw : dc.mw
                ) || 0;
            const rawType = String(dc.type || 'datacenter').toLowerCase();
            const isFab = rawType === 'chipfab' || rawType === 'fab';
            const isBuild = String(dc.status || '').toLowerCase() === 'construction';
            totalMw += mw;
            if (mw > maxMw) maxMw = mw;
            if (isFab) fabCount++;
            else if (!isBuild) activeDcs++;
            if (isBuild) buildCount++;
            return {
                id: dc.id || '',
                name: dc.name || dc.id || 'Facility',
                operator: dc.operatorName || dc.operator || '',
                location: dc.location || '',
                isFab: isFab,
                isBuild: isBuild,
                mw: mw,
                color: toHexColor(dc.color || dc.labColor, isFab ? '#ff4fd8' : '#4ff0ff'),
                gpus: dc.gpus || '',
                process: dc.process || '',
                investment: dc.investment || '',
                completion: dc.completion || '',
                desc: dc.desc || '',
            };
        });

        const filtered = normalized
            .filter(function (dc) {
                if (filter === 'DC') return !dc.isFab;
                if (filter === 'FAB') return dc.isFab;
                if (filter === 'BUILD') return dc.isBuild;
                return true;
            })
            .sort(function (a, b) {
                if (b.mw !== a.mw) return b.mw - a.mw;
                if (a.isFab !== b.isFab) return a.isFab ? 1 : -1;
                return a.name.localeCompare(b.name);
            });

        const sig =
            filter +
            ':' +
            normalized.length +
            ':' +
            Math.round(totalMw) +
            ':' +
            filtered
                .map(function (d) {
                    return d.id + (d.isBuild ? 'B' : 'O');
                })
                .join(',');

        if (!setSig(body, 'infra-dc', sig)) return;

        const gwStr = (totalMw / 1000).toFixed(2) + ' GW';
        const kpiRibbon =
            '<div class="tm-kv-grid" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px">' +
            '<div class="tm-kv"><span class="tm-flat">TOTAL POWER</span><span class="tm-num" style="color:var(--tm-cyan)">' +
            esc(gwStr) +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">ACTIVE DCs</span><span class="tm-num tm-up">' +
            esc(String(activeDcs)) +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">SILICON FABS</span><span class="tm-num" style="color:var(--tm-magenta)">' +
            esc(String(fabCount)) +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">BUILDING</span><span class="tm-num" style="color:var(--tm-gold)">' +
            esc(String(buildCount)) +
            '</span></div>' +
            '</div>';

        if (!filtered.length) {
            body.innerHTML =
                kpiRibbon + '<div class="tm-empty">No facilities match the selected filter.</div>';
            return;
        }

        const rows = filtered
            .map(function (dc) {
                const mwPct = dc.mw > 0 ? Math.max(4, (dc.mw / maxMw) * 100) : 0;
                const capCell =
                    dc.mw > 0
                        ? '<div style="display:flex;flex-direction:column;gap:3px;min-width:96px">' +
                          '<div class="tm-num" style="font-size:11px;color:var(--tm-ink-0)">' +
                          esc(fmtMw(dc.mw)) +
                          '</div>' +
                          '<div style="height:4px;background:var(--tm-surface);width:100%">' +
                          '<div class="tm-hbar-fill" style="height:100%;width:' +
                          mwPct.toFixed(1) +
                          '%;background:' +
                          dc.color +
                          '"></div></div></div>'
                        : '<span style="font-size:10px;color:var(--tm-ink-1)">' +
                          esc(dc.process || dc.investment || 'Fabless / EUV') +
                          '</span>';

                const statusText = dc.isBuild
                    ? dc.completion
                        ? 'BUILD ' + dc.completion
                        : 'BUILD'
                    : 'ONLINE';
                const statusCol = dc.isBuild ? '#ffd84a' : '#4ade80';
                const typeText = dc.isFab ? 'FAB' : 'DC';
                const typeCol = dc.isFab ? '#ff4fd8' : '#4ff0ff';
                const tip =
                    dc.name +
                    (dc.location ? ' (' + dc.location + ')' : '') +
                    (dc.gpus ? ' · ' + dc.gpus : dc.process ? ' · ' + dc.process : '');

                return (
                    '<tr class="tm-clickable" data-entity-kind="dc" data-entity-id="' +
                    esc(dc.id) +
                    '" data-tip="' +
                    esc(tip) +
                    '">' +
                    '<td>' +
                    '<div style="display:flex;align-items:center;gap:6px;min-width:0">' +
                    '<span class="tm-swatch" style="background:' +
                    dc.color +
                    '"></span>' +
                    '<div style="min-width:0">' +
                    '<div style="font-weight:600;color:var(--tm-ink-0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                    esc(dc.name) +
                    '</div>' +
                    '<div style="font-size:10px;color:var(--tm-ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                    esc(dc.location || dc.operator) +
                    '</div></div></div></td>' +
                    '<td><span class="tm-badge" style="' +
                    badgeStyle(typeCol) +
                    '">' +
                    esc(typeText) +
                    '</span></td>' +
                    '<td class="tm-num">' +
                    capCell +
                    '</td>' +
                    '<td class="tm-num"><span class="tm-badge" style="' +
                    badgeStyle(statusCol) +
                    '">' +
                    esc(statusText) +
                    '</span></td>' +
                    '</tr>'
                );
            })
            .join('');

        body.innerHTML =
            kpiRibbon +
            '<table class="tm-table"><thead><tr>' +
            '<th>FACILITY</th><th>TYPE</th><th class="tm-num">CAPACITY / NODE</th><th class="tm-num">STATUS</th>' +
            '</tr></thead><tbody>' +
            rows +
            '</tbody></table>';
    }

    function renderInfraSupply(gridEl, infra) {
        const body = gridEl.querySelector('[data-body="infra-supply"]');
        const wireBtn = gridEl.querySelector('[data-infra-supply-tab="wire"]');
        if (!body) return;

        const sc = infra.supplyChain || {};
        const news = asArray(sc.news);
        if (wireBtn) {
            wireBtn.textContent = news.length ? 'SUPPLY WIRE (' + news.length + ')' : 'SUPPLY WIRE';
        }

        const tab = state.infra.supplyTab;

        if (tab === 'wire') {
            const sig =
                'wire:' +
                news
                    .slice(0, 20)
                    .map(function (n) {
                        return n.headline || n.title || '';
                    })
                    .join('|');
            if (!setSig(body, 'infra-supply', sig)) return;

            if (!news.length) {
                body.innerHTML =
                    '<div class="tm-empty">No semiconductor wire articles cached yet. Feed populates from RSS & Supabase supply_chain.</div>';
                return;
            }

            const catColors = {
                bottleneck: '#ff4a5e',
                lithography: '#ff4fd8',
                foundry: '#4ff0ff',
                accelerator: '#4ade80',
            };

            const rows = news
                .slice(0, 25)
                .map(function (n) {
                    const cat = String(n.category || 'silicon').toLowerCase();
                    const col = catColors[cat] || '#ffd84a';
                    const href = safeUrl(n.url || n.link);
                    const title = n.headline || n.title || 'Supply update';
                    const titleHtml = href
                        ? '<a href="' +
                          esc(href) +
                          '" target="_blank" rel="noopener noreferrer" style="color:var(--tm-ink-0);text-decoration:none">' +
                          esc(title) +
                          ' ↗</a>'
                        : '<span>' + esc(title) + '</span>';

                    return (
                        '<div class="tm-feed-row" style="--rail:' +
                        col +
                        '">' +
                        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:2px">' +
                        '<span class="tm-badge" style="' +
                        badgeStyle(col) +
                        'font-size:9px">' +
                        esc(cat.toUpperCase()) +
                        '</span>' +
                        '<span class="tm-flat" style="font-size:10px">' +
                        esc(n.source || 'Wire') +
                        (n.date ? ' · ' + esc(n.date) : '') +
                        '</span></div>' +
                        '<div style="font-size:11px;line-height:1.35">' +
                        titleHtml +
                        '</div></div>'
                    );
                })
                .join('');

            body.innerHTML = '<div class="tm-feed">' + rows + '</div>';
            return;
        }

        // ─── BOTTLENECKS & SILICON SUBTAB ───
        const bottlenecks = asArray(sc.bottlenecks);
        const foundries = asArray(sc.foundries);
        const accelerators = asArray(sc.accelerators);
        const lithoList = asArray(sc.lithography);

        const sig =
            'silicon:' +
            bottlenecks
                .map(function (b) {
                    return (b.name || '') + b.load;
                })
                .join(',') +
            ':' +
            foundries.length +
            ':' +
            accelerators.length +
            ':' +
            lithoList.length;

        if (!setSig(body, 'infra-supply', sig)) return;

        const bnHtml = bottlenecks
            .map(function (b) {
                const load = Number(b.load) || 0;
                const sev =
                    load >= 85
                        ? { label: 'CRITICAL', color: '#ff4a5e' }
                        : load >= 65
                          ? { label: 'TIGHT', color: '#ffd84a' }
                          : { label: 'WATCH', color: '#4ff0ff' };
                const col = toHexColor(b.color, sev.color);
                return (
                    '<div class="tm-card" style="padding:6px 8px">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px">' +
                    '<span style="font-weight:600;color:var(--tm-ink-0);font-size:11px">' +
                    esc(b.name) +
                    '</span>' +
                    '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0">' +
                    '<span class="tm-badge" style="' +
                    badgeStyle(sev.color) +
                    'font-size:9px">' +
                    esc(sev.label) +
                    '</span>' +
                    '<span class="tm-num" style="color:' +
                    col +
                    ';font-weight:700">' +
                    esc(load + '%') +
                    '</span></div></div>' +
                    renderLedBar(load, col, 16) +
                    '</div>'
                );
            })
            .join('');

        const lithoHtml = lithoList
            .map(function (l) {
                const depEntries = l.deployed && typeof l.deployed === 'object' ? Object.keys(l.deployed) : [];
                const depPills = depEntries
                    .map(function (k) {
                        const cnt = Number(l.deployed[k]) || 0;
                        const c = cnt > 0 ? '#4ade80' : '#9b92bd';
                        return (
                            '<span class="tm-badge" style="' +
                            badgeStyle(c) +
                            'font-size:9px">' +
                            esc(k.toUpperCase() + ': ' + cnt) +
                            '</span>'
                        );
                    })
                    .join(' ');
                return (
                    '<div class="tm-card" style="padding:7px 8px;border-left:2px solid var(--tm-magenta)">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">' +
                    '<span style="font-weight:600;color:var(--tm-ink-0)">' +
                    esc(l.name || 'High-NA EUV') +
                    '</span>' +
                    (l.cost
                        ? '<span class="tm-num" style="color:var(--tm-gold)">' + esc(l.cost) + '</span>'
                        : '') +
                    '</div>' +
                    (l.desc
                        ? '<div style="font-size:10px;color:var(--tm-ink-2);margin:3px 0 5px">' +
                          esc(l.desc) +
                          '</div>'
                        : '') +
                    (depPills ? '<div style="display:flex;flex-wrap:wrap;gap:4px">' + depPills + '</div>' : '') +
                    '</div>'
                );
            })
            .join('');

        const foundryRows = foundries
            .map(function (f) {
                return (
                    '<tr>' +
                    '<td style="font-weight:600;color:var(--tm-ink-0)">' +
                    esc(f.name) +
                    '</td>' +
                    '<td style="color:var(--tm-cyan)">' +
                    esc(f.node || '—') +
                    '</td>' +
                    '<td>' +
                    esc(f.packaging || '—') +
                    '</td>' +
                    '<td style="color:var(--tm-ink-2)">' +
                    esc(f.capacity || '—') +
                    '</td></tr>'
                );
            })
            .join('');

        const accelHtml = accelerators
            .map(function (a) {
                const isShip = /ship|volume|full/i.test(String(a.status || ''));
                const col = isShip ? '#4ade80' : '#ffd84a';
                return (
                    '<div class="tm-card" style="padding:6px 8px">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">' +
                    '<span style="font-weight:600;color:var(--tm-ink-0)">' +
                    esc(a.name) +
                    '</span>' +
                    '<span class="tm-badge" style="' +
                    badgeStyle(col) +
                    'font-size:9px">' +
                    esc(a.status || 'ACTIVE') +
                    '</span></div>' +
                    '<div style="display:flex;justify-content:space-between;gap:8px;font-size:10px;color:var(--tm-ink-2);margin-top:3px">' +
                    '<span>' +
                    esc(a.memory || '') +
                    '</span>' +
                    '<span class="tm-num" style="color:var(--tm-gold)">' +
                    esc(a.price || '') +
                    '</span></div></div>'
                );
            })
            .join('');

        body.innerHTML =
            '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">CHOKEPOINTS &amp; UTILIZATION</div>' +
            '<div class="tm-card-list" style="margin-bottom:9px">' +
            (bnHtml || '<div class="tm-empty">No bottleneck telemetry.</div>') +
            '</div>' +
            (lithoHtml
                ? '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">HIGH-NA EUV LITHOGRAPHY</div>' +
                  '<div class="tm-card-list" style="margin-bottom:9px">' +
                  lithoHtml +
                  '</div>'
                : '') +
            (foundryRows
                ? '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">LEADING-EDGE FOUNDRIES</div>' +
                  '<table class="tm-table" style="margin-bottom:9px"><thead><tr><th>FAB</th><th>NODE</th><th>PACKAGING</th><th>ALLOCATION</th></tr></thead><tbody>' +
                  foundryRows +
                  '</tbody></table>'
                : '') +
            (accelHtml
                ? '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">AI ACCELERATOR NODES</div>' +
                  '<div class="tm-card-list">' +
                  accelHtml +
                  '</div>'
                : '');
    }

    function renderInfraBackbone(gridEl, infra) {
        const body = gridEl.querySelector('[data-body="infra-backbone"]');
        const stampSlot = gridEl.querySelector('[data-stamp="infra-backbone"]');
        if (!body) return;

        const bb = infra.backbone || {};
        const stats = bb.stats || {};
        const players = asArray(bb.players);
        const cloudStatus = asArray(bb.cloudStatus);
        const ag = infra.agentStats || {};

        if (stampSlot) {
            const stSig = cloudStatus.length > 0 ? 'live-cloud' : 'live-noc';
            if (setSig(stampSlot, 'infra-bb-st', stSig)) {
                stampSlot.innerHTML = renderStamp(
                    cloudStatus.length ? 'CLOUD FEED · LIVE' : 'NOC · LIVE',
                    true
                );
            }
        }

        const sig = [
            stats.trafficTbps,
            stats.peeringASNs,
            stats.activeSats,
            stats.cacheHitRate,
            stats.avgLatencyMs,
            cloudStatus.length,
            cloudStatus
                .slice(0, 12)
                .map(function (c) {
                    return (c.provider || c.headline || c.title || '') + ':' + (c.severity || c.status || '');
                })
                .join(','),
            ag.activeAgents,
            ag.tasksPerHour,
            ag.toolCalls,
            ag.errorRate,
            ag.swarmSize,
        ].join('|');

        if (!setSig(body, 'infra-backbone', sig)) return;

        // 1. Live Cloud Provider LEDs (1-col stacked rows, deduplicated w/ ×N badge)
        let cloudHtml = '';
        let cloudWrapHtml = '';
        if (cloudStatus.length > 0) {
            const dedupMap = {};
            const dedupList = [];
            for (let i = 0; i < cloudStatus.length; i++) {
                const c = cloudStatus[i] || {};
                const sev = String(c.severity || c.status || 'ok').toLowerCase();
                const headline = String(c.headline || c.title || c.message || c.provider || 'Cloud status').trim();
                const key = sev + '|' + headline.toLowerCase();
                if (dedupMap[key]) {
                    dedupMap[key].count++;
                } else {
                    const entry = {
                        sev: sev,
                        headline: headline,
                        count: 1,
                    };
                    dedupMap[key] = entry;
                    dedupList.push(entry);
                }
            }
            cloudHtml = dedupList
                .slice(0, 6)
                .map(function (item) {
                    const isMajor =
                        item.sev === 'major' || item.sev === 'outage' || item.sev === 'critical';
                    const isMinor =
                        item.sev === 'minor' || item.sev === 'degraded' || item.sev === 'warn';
                    const col = isMajor ? '#ff4a5e' : isMinor ? '#ffd84a' : '#4ade80';
                    const label = isMajor ? 'MAJOR' : isMinor ? 'DEGRADED' : 'NOMINAL';
                    const countPill =
                        item.count > 1
                            ? '<span class="tm-badge" style="font-size:9px;flex-shrink:0;color:var(--tm-ink-1);border-color:var(--tm-bd-hi)">×' +
                              esc(String(item.count)) +
                              '</span>'
                            : '';
                    return (
                        '<div class="tm-card tm-card-row" style="display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:8px;padding:5px 8px;overflow:hidden" data-tip="' +
                        esc(item.headline + (item.count > 1 ? ' (' + item.count + ' alerts)' : '')) +
                        '">' +
                        '<div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1;overflow:hidden">' +
                        '<span class="tm-led on" style="background:' +
                        col +
                        ';box-shadow:0 0 6px ' +
                        col +
                        ';flex-shrink:0"></span>' +
                        '<span style="font-size:11px;color:var(--tm-ink-0);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                        esc(item.headline) +
                        '</span></div>' +
                        '<div style="display:flex;align-items:center;gap:4px;flex-shrink:0">' +
                        countPill +
                        '<span class="tm-badge" style="' +
                        badgeStyle(col) +
                        'font-size:9px;flex-shrink:0">' +
                        esc(label) +
                        '</span></div></div>'
                    );
                })
                .join('');
            cloudWrapHtml =
                '<div class="tm-card-list tm-card-stack" style="margin-bottom:9px">' +
                cloudHtml +
                '</div>';
        } else {
            const defaultClouds = ['AWS', 'GCP', 'AZURE', 'CLOUDFLARE'];
            cloudWrapHtml =
                '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:9px">' +
                defaultClouds
                    .map(function (name) {
                        return (
                            '<div class="tm-kv" style="display:flex;align-items:center;justify-content:space-between;padding:5px 7px" data-tip="' +
                            esc(name + ' — no active cloud status incidents reported') +
                            '">' +
                            '<span style="font-weight:600;font-size:10px;color:var(--tm-ink-0)">' +
                            esc(name) +
                            '</span>' +
                            '<span class="tm-led on" style="background:#4ade80;box-shadow:0 0 6px #4ade80"></span>' +
                            '</div>'
                        );
                    })
                    .join('') +
                '</div>';
        }

        // 2. IXP & Subsea Stats
        const tbps = stats.trafficTbps != null ? stats.trafficTbps + ' Tbps' : '12.4 Tbps';
        const asns = stats.peeringASNs != null ? fmtNum(stats.peeringASNs) : '847';
        const sats = stats.activeSats != null ? fmtNum(stats.activeSats) : '4,200';
        const hit = stats.cacheHitRate != null ? Number(stats.cacheHitRate).toFixed(1) + '%' : '94.2%';
        const lat = stats.avgLatencyMs != null ? Number(stats.avgLatencyMs).toFixed(1) + 'ms' : '3.1ms';
        const bgp =
            stats.bgpPrefixes != null ? Math.round(Number(stats.bgpPrefixes) / 1000) + 'K' : '985K';

        const statsGrid =
            '<div class="tm-kv-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:9px">' +
            '<div class="tm-kv"><span class="tm-flat">IX PEAK</span><span class="tm-num" style="color:var(--tm-cyan)">' +
            esc(tbps) +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">PEERING ASNs</span><span class="tm-num">' +
            esc(asns) +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">LEO SATS</span><span class="tm-num" style="color:var(--tm-violet)">' +
            esc(sats) +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">EDGE HIT</span><span class="tm-num tm-up">' +
            esc(hit) +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">LATENCY</span><span class="tm-num">' +
            esc(lat) +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">BGP ROUTES</span><span class="tm-num">' +
            esc(bgp) +
            '</span></div>' +
            '</div>';

        // 3. Key Backbone Players
        const playerHtml = players.length
            ? '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">SUBSEA &amp; AI FABRIC PLAYERS</div>' +
              '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-bottom:9px">' +
              players
                  .slice(0, 6)
                  .map(function (p) {
                      const col = toHexColor(p.color, '#a78bfa');
                      return (
                          '<div class="tm-card" style="padding:5px 7px" data-tip="' +
                          esc((p.name || '') + ': ' + (p.note || '')) +
                          '">' +
                          '<div style="display:flex;align-items:center;gap:5px;margin-bottom:2px">' +
                          '<span class="tm-swatch" style="background:' +
                          col +
                          '"></span>' +
                          '<span style="font-weight:600;font-size:11px;color:var(--tm-ink-0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                          esc(p.name) +
                          '</span></div>' +
                          '<div style="font-size:10px;color:var(--tm-ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                          esc(p.note || '') +
                          '</div></div>'
                      );
                  })
                  .join('') +
              '</div>'
            : '';

        // 4. Compact Agent Swarm Activity (segmented LEDs — ZERO flat-line sparklines!)
        const activeAgents = Number(ag.activeAgents) || 0;
        const tasksHr = Number(ag.tasksPerHour) || 0;
        const toolCalls = Number(ag.toolCalls) || 0;
        const swarmSize = Number(ag.swarmSize) || 0;
        const errRate = ag.errorRate != null ? Number(ag.errorRate) : 0.3;
        const agentPct = Math.min(100, Math.round((activeAgents / 1200) * 100));
        const taskPct = Math.min(100, Math.round((tasksHr / 18000) * 100));
        const healthPct = Math.max(0, Math.min(100, 100 - errRate * 10));
        const errCol = errRate <= 0.5 ? '#4ade80' : errRate <= 1.5 ? '#ffd84a' : '#ff4a5e';

        const swarmHtml =
            '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">AGENT SWARM TELEMETRY</div>' +
            '<div class="tm-card" style="padding:7px 9px;border-left:2px solid var(--tm-violet)">' +
            '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:6px">' +
            '<div><div style="font-size:9px;color:var(--tm-ink-2)">ACTIVE AGENTS</div><div class="tm-num" style="color:var(--tm-violet);font-weight:700">' +
            esc(fmtNum(activeAgents)) +
            ' <span class="tm-flat" style="font-weight:400">(' +
            esc(String(swarmSize)) +
            ' swarms)</span></div></div>' +
            '<div><div style="font-size:9px;color:var(--tm-ink-2)">TASKS / HR</div><div class="tm-num" style="color:var(--tm-cyan);font-weight:700">' +
            esc(fmtNum(tasksHr)) +
            '</div></div>' +
            '<div><div style="font-size:9px;color:var(--tm-ink-2)">TOOL CALLS</div><div class="tm-num" style="color:var(--tm-gold);font-weight:700">' +
            esc(toolCalls >= 1000 ? (toolCalls / 1000).toFixed(1) + 'K' : fmtNum(toolCalls)) +
            '</div></div></div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:center">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px">' +
            '<span style="font-size:9px;color:var(--tm-ink-2)">SWARM LOAD</span>' +
            renderLedBar(agentPct || 70, '#a78bfa', 10) +
            '</div>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px">' +
            '<span style="font-size:9px;color:var(--tm-ink-2)">THROUGHPUT</span>' +
            renderLedBar(taskPct || 68, '#4ff0ff', 10) +
            '</div></div>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:5px;padding-top:5px;border-top:1px solid var(--tm-bd)">' +
            '<span style="font-size:9px;color:var(--tm-ink-2)">PIPELINE HEALTH · ' +
            esc(errRate.toFixed(1) + '% ERR') +
            '</span>' +
            renderLedBar(healthPct, errCol, 12) +
            '</div></div>';

        body.innerHTML =
            '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">CLOUD PROVIDER STATUS</div>' +
            cloudWrapHtml +
            '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">IXP &amp; SUBSEA BACKBONE</div>' +
            statsGrid +
            playerHtml +
            swarmHtml;
    }

    Terminal.Views.infra = {
        id: 'infra',
        label: 'INFRA',
        key: '4',
        icon: 'bolt',

        render: function (stageEl) {
            if (!stageEl) return;
            stageEl.innerHTML =
                '<div class="tm-grid tm-ws-infra">' +
                // Panel 1: Power Grid Telemetry
                '<section class="tm-panel" data-panel="infra-power" style="--tm-accent: var(--tm-gold)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('bolt', '⚡') +
                ' POWER GRID TELEMETRY</div>' +
                '<div class="tm-panel-tools">' +
                '<div class="tm-chips">' +
                '<button type="button" class="tm-chip" data-infra-power-mode="city">CITY SIM</button>' +
                '<button type="button" class="tm-chip" data-infra-power-mode="global">GLOBAL 69.6K PLANTS</button>' +
                '</div>' +
                '<span data-stamp="infra-power"></span>' +
                '</div></header>' +
                '<div class="tm-panel-body" data-body="infra-power"></div>' +
                '</section>' +
                // Panel 2: Compute & Datacenter Fleet
                '<section class="tm-panel" data-panel="infra-dc" style="--tm-accent: var(--tm-cyan)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('server', '▣') +
                ' COMPUTE &amp; DATACENTER FLEET</div>' +
                '<div class="tm-panel-tools">' +
                '<div class="tm-chips">' +
                '<button type="button" class="tm-chip" data-infra-dc-filter="ALL">ALL</button>' +
                '<button type="button" class="tm-chip" data-infra-dc-filter="DC">DC</button>' +
                '<button type="button" class="tm-chip" data-infra-dc-filter="FAB">FAB</button>' +
                '<button type="button" class="tm-chip" data-infra-dc-filter="BUILD">BUILD</button>' +
                '</div>' +
                renderStamp('FLEET · 2026', false) +
                '</div></header>' +
                '<div class="tm-panel-body" data-body="infra-dc"></div>' +
                '</section>' +
                // Panel 3: Semiconductor Supply & Bottlenecks
                '<section class="tm-panel" data-panel="infra-supply" style="--tm-accent: var(--tm-coral)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('chip', '◈') +
                ' SEMICONDUCTOR SUPPLY</div>' +
                '<div class="tm-panel-tools">' +
                '<div class="tm-subtabs">' +
                '<button type="button" class="tm-subtab" data-infra-supply-tab="silicon">BOTTLENECKS &amp; SILICON</button>' +
                '<button type="button" class="tm-subtab" data-infra-supply-tab="wire">SUPPLY WIRE</button>' +
                '</div></div></header>' +
                '<div class="tm-panel-body" data-body="infra-supply"></div>' +
                '</section>' +
                // Panel 4: Network Backbone & Agent Swarm
                '<section class="tm-panel" data-panel="infra-backbone" style="--tm-accent: var(--tm-violet)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('network', '◉') +
                ' BACKBONE &amp; AGENT SWARM</div>' +
                '<div class="tm-panel-tools">' +
                '<span data-stamp="infra-backbone"></span>' +
                '</div></header>' +
                '<div class="tm-panel-body" data-body="infra-backbone"></div>' +
                '</section>' +
                '</div>';

            const gridEl = stageEl.firstElementChild;
            if (!gridEl) return;

            syncActiveButtons(gridEl, 'data-infra-power-mode', state.infra.powerMode);
            syncActiveButtons(gridEl, 'data-infra-dc-filter', state.infra.dcFilter);
            syncActiveButtons(gridEl, 'data-infra-supply-tab', state.infra.supplyTab);

            gridEl.addEventListener('click', function (e) {
                if (e.target.closest('a[href]')) {
                    e.stopPropagation();
                    return;
                }
                const pm = e.target.closest('[data-infra-power-mode]');
                if (pm) {
                    state.infra.powerMode = pm.getAttribute('data-infra-power-mode') || 'city';
                    syncActiveButtons(gridEl, 'data-infra-power-mode', state.infra.powerMode);
                    if (state.infra.powerMode === 'global') ensureGlobalGridLoaded();
                    renderInfraPower(gridEl, getInfraData());
                    return;
                }
                const df = e.target.closest('[data-infra-dc-filter]');
                if (df) {
                    state.infra.dcFilter = df.getAttribute('data-infra-dc-filter') || 'ALL';
                    syncActiveButtons(gridEl, 'data-infra-dc-filter', state.infra.dcFilter);
                    renderInfraDatacenters(gridEl, getInfraData());
                    return;
                }
                const st = e.target.closest('[data-infra-supply-tab]');
                if (st) {
                    state.infra.supplyTab = st.getAttribute('data-infra-supply-tab') || 'silicon';
                    syncActiveButtons(gridEl, 'data-infra-supply-tab', state.infra.supplyTab);
                    renderInfraSupply(gridEl, getInfraData());
                }
            });

            this.refresh(stageEl);
        },

        refresh: function (stageEl) {
            const gridEl = stageEl && stageEl.querySelector('.tm-ws-infra');
            if (!gridEl) return;
            const infra = getInfraData();
            renderInfraPower(gridEl, infra);
            renderInfraDatacenters(gridEl, infra);
            renderInfraSupply(gridEl, infra);
            renderInfraBackbone(gridEl, infra);
        },
    };

    // ════════════════════════════════════════════════════════════════════════════════════════════════
    //  [5] WORLD — GOVERNANCE, SPACE, SAFETY & PHYSICAL AI
    // ════════════════════════════════════════════════════════════════════════════════════════════════

    function renderWorldGovernance(gridEl, world) {
        const body = gridEl.querySelector('[data-body="world-gov"]');
        const jailTabBtn = gridEl.querySelector('[data-world-gov-tab="jail"]');
        if (!body) return;

        const tab = state.world.govTab;
        const embassies = asArray(world.embassies);
        const court = world.court || {};
        const jail = world.jail || {};
        const detained = asArray(jail.detained);

        if (jailTabBtn) {
            jailTabBtn.textContent = detained.length ? 'DETENTION (' + detained.length + ')' : 'DETENTION';
        }

        if (tab === 'court') {
            const docket = asArray(court.docket);
            const summoned = asArray(court.summoned);
            const theme = court.hearingTheme || '';
            const sig =
                'court:' +
                theme +
                ':' +
                summoned
                    .map(function (m) {
                        return typeof m === 'string' ? m : m.id || m.name || '';
                    })
                    .join(',') +
                ':' +
                docket.length;

            if (!setSig(body, 'world-gov', sig)) return;

            let hearingBanner = '';
            if (theme || summoned.length) {
                const pills = summoned
                    .map(function (m) {
                        const mid = typeof m === 'string' ? m : m.id || '';
                        const mname = typeof m === 'string' ? m : m.name || mid;
                        const col =
                            typeof m === 'object' ? toHexColor(m.labColor || m.color, '#ffd84a') : '#ffd84a';
                        return (
                            '<button type="button" class="tm-chip tm-clickable" data-entity-kind="model" data-entity-id="' +
                            esc(mid) +
                            '" style="border-color:' +
                            col +
                            ';color:' +
                            col +
                            '">' +
                            esc(mname) +
                            '</button>'
                        );
                    })
                    .join('');

                hearingBanner =
                    '<div class="tm-card" style="padding:7px 9px;margin-bottom:8px;border-left:2px solid var(--tm-gold)">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px">' +
                    '<span style="font-size:9px;letter-spacing:0.12em;color:var(--tm-gold)">ACTIVE SESSION</span>' +
                    '<span class="tm-badge" style="' +
                    badgeStyle('#ffd84a') +
                    'font-size:9px">' +
                    esc(summoned.length + ' SUMMONED') +
                    '</span></div>' +
                    (theme
                        ? '<div style="font-weight:600;color:var(--tm-ink-0);font-size:11px;margin-bottom:5px">' +
                          esc(theme) +
                          '</div>'
                        : '') +
                    (pills ? '<div class="tm-chips">' + pills + '</div>' : '') +
                    '</div>';
            }

            if (!docket.length) {
                body.innerHTML = hearingBanner + '<div class="tm-empty">AI Court docket unavailable.</div>';
                return;
            }

            const casesHtml = docket
                .map(function (c, idx) {
                    const caseId = c.id != null ? String(c.id) : String(idx);
                    const title = c.case || c.title || c.name || 'Case #' + (idx + 1);
                    const col = toHexColor(c.color, '#4ff0ff');
                    const note = c.note || c.summary || '';
                    return (
                        '<div class="tm-card tm-clickable" data-entity-kind="case" data-entity-id="' +
                        esc(caseId) +
                        '" style="padding:7px 9px;border-left:2px solid ' +
                        col +
                        '" data-tip="Inspect case: ' +
                        esc(title) +
                        '">' +
                        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:3px">' +
                        '<span style="font-weight:600;color:var(--tm-ink-0);font-size:11px">' +
                        esc(title) +
                        '</span>' +
                        '<span class="tm-badge" style="' +
                        badgeStyle(col) +
                        'font-size:9px;flex-shrink:0">' +
                        esc(String(c.status || 'ACTIVE').toUpperCase()) +
                        '</span></div>' +
                        (note
                            ? '<div style="font-size:10px;color:var(--tm-ink-2);line-height:1.4">' +
                              esc(note) +
                              '</div>'
                            : '') +
                        '</div>'
                    );
                })
                .join('');

            body.innerHTML = hearingBanner + '<div class="tm-card-list">' + casesHtml + '</div>';
            return;
        }

        if (tab === 'jail') {
            const rules = asArray(jail.rules);
            const viewer = jail.viewerCountry ? String(jail.viewerCountry).toUpperCase() : 'GLOBAL ONLY';
            const sig =
                'jail:' +
                viewer +
                ':' +
                detained
                    .map(function (d) {
                        return typeof d === 'string' ? d : d.id || d.name || '';
                    })
                    .join(',') +
                ':' +
                rules
                    .map(function (r) {
                        return (r.id || '') + (r.until || '');
                    })
                    .join(',');

            if (!setSig(body, 'world-gov', sig)) return;

            const headerBar =
                '<div class="tm-kv-grid" style="grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px">' +
                '<div class="tm-kv"><span class="tm-flat">VIEWER SCOPE</span><span class="tm-num" style="color:var(--tm-cyan)">' +
                esc(viewer) +
                '</span></div>' +
                '<div class="tm-kv"><span class="tm-flat">ACTIVE DETAINEES</span><span class="tm-num" style="color:' +
                (detained.length ? 'var(--tm-coral)' : 'var(--tm-emerald)') +
                '">' +
                esc(String(detained.length)) +
                '</span></div></div>';

            let detainedHtml = '';
            if (detained.length) {
                detainedHtml =
                    '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-coral);margin-bottom:5px">DETAINED MODELS IN YOUR JURISDICTION</div>' +
                    '<div class="tm-card-list" style="margin-bottom:9px">' +
                    detained
                        .map(function (d) {
                            const mid = typeof d === 'string' ? d : d.id || '';
                            const mname = typeof d === 'string' ? d : d.name || mid;
                            const col =
                                typeof d === 'object'
                                    ? toHexColor(d.labColor || d.color, '#ff4a5e')
                                    : '#ff4a5e';
                            const auth =
                                typeof d === 'object'
                                    ? d.authority || d.label || d.rule || 'RESTRICTED'
                                    : 'DETAINED';
                            const reason = typeof d === 'object' ? d.reason || '' : '';
                            return (
                                '<div class="tm-card tm-clickable" data-entity-kind="model" data-entity-id="' +
                                esc(mid) +
                                '" style="padding:6px 8px;border-left:2px solid var(--tm-coral)">' +
                                '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">' +
                                '<div style="display:flex;align-items:center;gap:6px;min-width:0">' +
                                '<span class="tm-swatch" style="background:' +
                                col +
                                '"></span>' +
                                '<span style="font-weight:600;color:var(--tm-ink-0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                                esc(mname) +
                                '</span></div>' +
                                '<span class="tm-badge" style="' +
                                badgeStyle('#ff4a5e') +
                                'font-size:9px">' +
                                esc(auth) +
                                '</span></div>' +
                                (reason
                                    ? '<div style="font-size:10px;color:var(--tm-ink-2);margin-top:3px">' +
                                      esc(reason) +
                                      '</div>'
                                    : '') +
                                '</div>'
                            );
                        })
                        .join('') +
                    '</div>';
            } else {
                detainedHtml =
                    '<div class="tm-card" style="padding:7px 9px;margin-bottom:9px;border-left:2px solid var(--tm-emerald);font-size:11px;color:var(--tm-ink-1)">' +
                    'No AI models are currently detained under active restrictions in your detected jurisdiction (' +
                    esc(viewer) +
                    ').</div>';
            }

            const nowMs = Date.now();
            const rulesHtml = rules.length
                ? '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">TRACKED JURISDICTION RULES</div>' +
                  '<div class="tm-card-list">' +
                  rules
                      .map(function (r) {
                          const untilMs = r.until ? Date.parse(r.until + 'T23:59:59Z') : 0;
                          const isExpired =
                              r.expired === true || (untilMs > 0 && Number.isFinite(untilMs) && untilMs < nowMs);
                          let scopeStr = 'GLOBAL';
                          if (r.scope === 'global') {
                              scopeStr = 'GLOBAL';
                          } else if (r.scope && Array.isArray(r.scope.countries)) {
                              scopeStr = r.scope.countries.join(' · ');
                          } else if (Array.isArray(r.countries)) {
                              scopeStr = r.countries.join(' · ');
                          } else if (typeof r.scope === 'string' && r.scope) {
                              scopeStr = r.scope.toUpperCase();
                          }
                          const stCol = isExpired ? '#9b92bd' : '#ff4a5e';
                          const href = safeUrl(r.source);
                          return (
                              '<div class="tm-card" style="padding:7px 9px;opacity:' +
                              (isExpired ? '0.72' : '1') +
                              '">' +
                              '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px">' +
                              '<span style="font-weight:600;color:var(--tm-ink-0);font-size:11px">' +
                              esc(r.label || r.id || 'Restriction') +
                              '</span>' +
                              '<div style="display:flex;gap:4px;flex-shrink:0">' +
                              '<span class="tm-badge" style="' +
                              badgeStyle('#4ff0ff') +
                              'font-size:9px">' +
                              esc(scopeStr) +
                              '</span>' +
                              '<span class="tm-badge" style="' +
                              badgeStyle(stCol) +
                              'font-size:9px">' +
                              esc(isExpired ? 'EXPIRED' : 'ACTIVE') +
                              '</span></div></div>' +
                              (r.reason
                                  ? '<div style="font-size:10px;color:var(--tm-ink-2);line-height:1.35;margin-bottom:4px">' +
                                    esc(r.reason) +
                                    '</div>'
                                  : '') +
                              '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:10px;color:var(--tm-ink-2)">' +
                              '<span>' +
                              esc(r.authority || 'Authority') +
                              (r.until ? ' · expires ' + esc(r.until) : '') +
                              '</span>' +
                              (href
                                  ? '<a href="' +
                                    esc(href) +
                                    '" target="_blank" rel="noopener noreferrer" class="tm-badge" style="' +
                                    badgeStyle('#ffd84a') +
                                    'text-decoration:none;font-size:9px">SOURCE ↗</a>'
                                  : '') +
                              '</div></div>'
                          );
                      })
                      .join('') +
                  '</div>'
                : '<div class="tm-empty">No jurisdiction rules loaded.</div>';

            body.innerHTML = headerBar + detainedHtml + rulesHtml;
            return;
        }

        // ─── POLICY DESKS (REAL EMBASSY ROW — ZERO FAKE DIPLOMACY MATRIX!) ───
        const sig =
            'embassy:' +
            embassies
                .map(function (e) {
                    return (e.country || e.code || e.id || '') + ':' + (e.milestone || '').slice(0, 18);
                })
                .join('|');

        if (!setSig(body, 'world-gov', sig)) return;

        if (!embassies.length) {
            body.innerHTML = '<div class="tm-empty">Embassy policy desks loading...</div>';
            return;
        }

        const cards = embassies
            .map(function (e) {
                const code = String(e.country || e.code || e.id || '')
                    .replace(/^embassy_/i, '')
                    .toLowerCase();
                const col = toHexColor(e.color != null ? e.color : e.accent, '#4ff0ff');
                const labs = Array.isArray(e.labs) ? e.labs : [];
                return (
                    '<div class="tm-card tm-clickable" data-entity-kind="country" data-entity-id="' +
                    esc(code) +
                    '" style="padding:7px 9px;border-left:2px solid ' +
                    col +
                    '" data-tip="Open policy dossier for ' +
                    esc(e.name || code.toUpperCase()) +
                    '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px">' +
                    '<div style="display:flex;align-items:center;gap:6px;min-width:0">' +
                    '<span class="tm-region-pill">' +
                    esc(code.toUpperCase()) +
                    '</span>' +
                    '<span style="font-weight:600;color:var(--tm-ink-0);font-size:11px">' +
                    esc(e.name || code.toUpperCase()) +
                    '</span></div>' +
                    (labs.length
                        ? '<span class="tm-flat" style="font-size:10px;flex-shrink:0">' +
                          esc(labs.length + ' labs') +
                          '</span>'
                        : '') +
                    '</div>' +
                    (e.framework
                        ? '<div style="font-size:10px;color:var(--tm-cyan);margin-bottom:2px">' +
                          esc(e.framework) +
                          '</div>'
                        : '') +
                    (e.regulator
                        ? '<div style="font-size:10px;color:var(--tm-ink-2);margin-bottom:3px">REGULATOR: ' +
                          esc(e.regulator) +
                          '</div>'
                        : '') +
                    (e.milestone
                        ? '<div style="font-size:10px;color:var(--tm-ink-1);line-height:1.35">' +
                          esc(e.milestone) +
                          '</div>'
                        : '') +
                    '</div>'
                );
            })
            .join('');

        body.innerHTML = '<div class="tm-card-list">' + cards + '</div>';
    }

    function tickLaunchCountdowns(gridEl) {
        const nodes = gridEl.querySelectorAll('[data-launch-cd][data-net-ms]');
        if (!nodes.length) return;
        const now = Date.now();
        for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            const netMs = Number(el.getAttribute('data-net-ms'));
            if (!Number.isFinite(netMs) || netMs <= 0) continue;
            const diff = netMs - now;
            const nextText = fmtCountdown(diff);
            if (el.textContent !== nextText) {
                el.textContent = nextText;
            }
            const nextCls =
                diff <= 0
                    ? 'tm-num tm-flat'
                    : diff < 3600000
                      ? 'tm-num tm-down'
                      : diff < 86400000
                        ? 'tm-num tm-up'
                        : 'tm-num';
            if (el.className !== nextCls) {
                el.className = nextCls;
            }
        }
    }

    function renderWorldSpace(gridEl, world) {
        const body = gridEl.querySelector('[data-body="world-space"]');
        const stampSlot = gridEl.querySelector('[data-stamp="world-space"]');
        const orgsTabBtn = gridEl.querySelector('[data-world-space-tab="orgs"]');
        if (!body) return;

        const space = world.space || {};
        const launches = asArray(space.launches);
        const orgs = asArray(space.orgs);
        const satRaw = space.satellites;
        const tab = state.world.spaceTab;

        if (orgsTabBtn) {
            orgsTabBtn.textContent = (orgs.length || 13) + ' SPACE ORGS & ORBIT';
        }

        if (stampSlot) {
            const stSig = tab + ':' + (launches.length > 0 ? 'live' : 'cached');
            if (setSig(stampSlot, 'world-space-st', stSig)) {
                stampSlot.innerHTML = renderStamp(
                    tab === 'launches'
                        ? launches.length
                            ? 'LL2 · LIVE'
                            : 'LL2 · STANDBY'
                        : 'CELESTRAK · ORBIT',
                    tab === 'launches' && launches.length > 0
                );
            }
        }

        if (tab === 'orgs') {
            // Summarize CelesTrak satellites (handles array OR pre-aggregated object)
            let satTotal = 0;
            let satGroups = [];
            if (Array.isArray(satRaw)) {
                satTotal = satRaw.length;
                const counts = {};
                for (let i = 0; i < satRaw.length; i++) {
                    const s = satRaw[i] || {};
                    const g = String(s.group || s.constellation || s.type || 'OTHER').toUpperCase();
                    counts[g] = (counts[g] || 0) + 1;
                }
                satGroups = Object.keys(counts)
                    .map(function (k) {
                        return { name: k, count: counts[k] };
                    })
                    .sort(function (a, b) {
                        return b.count - a.count;
                    });
            } else if (satRaw && typeof satRaw === 'object') {
                satTotal = Number(satRaw.total || satRaw.count) || 0;
                const gObj = satRaw.groups || satRaw.byGroup || satRaw.constellations || {};
                if (Array.isArray(gObj)) {
                    satGroups = gObj.map(function (g) {
                        return {
                            name: String(g.label || g.name || g.group || 'SAT').toUpperCase(),
                            count: Number(g.count) || 0,
                            color: g.color || '',
                        };
                    });
                } else {
                    satGroups = Object.keys(gObj).map(function (k) {
                        const v = gObj[k];
                        const cnt = Array.isArray(v) ? v.length : Number(v) || 0;
                        return { name: k.toUpperCase(), count: cnt, color: '' };
                    });
                }
                if (!satTotal) {
                    satTotal = satGroups.reduce(function (a, g) {
                        return a + g.count;
                    }, 0);
                }
            }

            const sig =
                'orgs:' +
                orgs.length +
                ':' +
                satTotal +
                ':' +
                satGroups
                    .map(function (g) {
                        return g.name + g.count;
                    })
                    .join(',');

            if (!setSig(body, 'world-space', sig)) return;

            const satColors = ['#4ff0ff', '#ff4fd8', '#ffd84a', '#4ade80', '#a78bfa'];
            const orbitStrip =
                '<div class="tm-card" style="padding:7px 9px;margin-bottom:8px;border-left:2px solid var(--tm-magenta)">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px">' +
                '<span style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2)">CELESTRAK ORBITAL TALLY</span>' +
                '<span class="tm-num" style="color:var(--tm-magenta);font-weight:700">' +
                esc(satTotal ? fmtNum(satTotal) + ' TRACKED' : 'ORBIT CACHE STANDBY') +
                '</span></div>' +
                (satGroups.length
                    ? '<div style="display:flex;flex-wrap:wrap;gap:5px">' +
                      satGroups
                          .slice(0, 6)
                          .map(function (g, idx) {
                              const c = toHexColor(g.color, satColors[idx % satColors.length]);
                              return (
                                  '<span class="tm-badge" style="' +
                                  badgeStyle(c) +
                                  'font-size:9px">' +
                                  esc(g.name + ': ' + fmtNum(g.count)) +
                                  '</span>'
                              );
                          })
                          .join('') +
                      '</div>'
                    : '<div style="font-size:10px;color:var(--tm-ink-2)">Launch Orbit 3D in [6] RESEARCH to sync live TLE ephemerides (Starlink, OneWeb, ISS, GPS).</div>') +
                '</div>';

            const orgCards = orgs
                .map(function (o) {
                    const col = toHexColor(o.color, '#ff4fd8');
                    const reg = o.region ? String(o.region).toUpperCase() : '';
                    return (
                        '<div class="tm-card tm-clickable" data-entity-kind="space" data-entity-id="' +
                        esc(o.id) +
                        '" style="padding:7px 9px;border-left:2px solid ' +
                        col +
                        '" data-tip="Inspect ' +
                        esc(o.name) +
                        ' · ' +
                        esc(o.vehicle || '') +
                        '">' +
                        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px">' +
                        '<div style="display:flex;align-items:center;gap:6px;min-width:0">' +
                        '<span class="tm-swatch" style="background:' +
                        col +
                        '"></span>' +
                        '<span style="font-weight:600;color:var(--tm-ink-0);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                        esc(o.name) +
                        '</span>' +
                        (reg ? '<span class="tm-region-pill">' + esc(reg) + '</span>' : '') +
                        '</div>' +
                        (o.vehicle
                            ? '<span class="tm-badge" style="' +
                              badgeStyle('#4ff0ff') +
                              'font-size:9px;flex-shrink:0">' +
                              esc(o.vehicle) +
                              '</span>'
                            : '') +
                        '</div>' +
                        '<div style="font-size:10px;color:var(--tm-ink-2);margin-bottom:2px">' +
                        (o.ceo ? 'CEO: ' + esc(o.ceo) : '') +
                        (o.hq ? (o.ceo ? ' · ' : '') + esc(o.hq) : '') +
                        '</div>' +
                        (o.program
                            ? '<div style="font-size:10px;color:var(--tm-ink-1)">' +
                              esc(o.program) +
                              '</div>'
                            : '') +
                        '</div>'
                    );
                })
                .join('');

            body.innerHTML =
                orbitStrip +
                '<div class="tm-card-list">' +
                (orgCards || '<div class="tm-empty">No space orgs loaded.</div>') +
                '</div>';
            return;
        }

        // ─── LIVE LAUNCHES SUBTAB (structural sig cached; countdowns tick in-place!) ───
        const structSig =
            'launches:' +
            launches
                .slice(0, 20)
                .map(function (l) {
                    return (l.id || l.name || '') + '@' + (l.net || '') + ':' + (l.status || '');
                })
                .join('|');

        if (setSig(body, 'world-space', structSig)) {
            if (!launches.length) {
                body.innerHTML =
                    '<div class="tm-empty">No upcoming launches cached from Launch Library 2 yet. Switch to Space Orgs &amp; Orbit for the 13 active launch providers.</div>';
                return;
            }

            const now = Date.now();
            const rows = launches
                .slice(0, 20)
                .map(function (l) {
                    const netMs = l.netMs != null ? Number(l.netMs) : l.net ? Date.parse(l.net) : 0;
                    const diff = netMs > 0 ? netMs - now : NaN;
                    const cdText = fmtCountdown(diff);
                    const statusCol = launchStatusTone(l.status);
                    const orgId = l.orgId || matchSpaceOrgId(l.provider, orgs);
                    const providerBadge = orgId
                        ? '<span class="tm-badge tm-clickable" data-entity-kind="space" data-entity-id="' +
                          esc(orgId) +
                          '" style="' +
                          badgeStyle('#ff4fd8') +
                          'font-size:9px">' +
                          esc(l.provider || 'Provider') +
                          '</span>'
                        : '<span class="tm-badge" style="font-size:9px">' +
                          esc(l.provider || 'Unknown') +
                          '</span>';

                    return (
                        '<div class="tm-card" style="padding:7px 9px;border-left:2px solid ' +
                        statusCol +
                        '">' +
                        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:3px">' +
                        '<span style="font-weight:600;color:var(--tm-ink-0);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                        esc(l.name || l.mission || 'Orbital Launch') +
                        '</span>' +
                        '<span class="tm-num" data-launch-cd="1" data-net-ms="' +
                        esc(String(netMs || 0)) +
                        '" style="font-weight:700;color:var(--tm-gold);flex-shrink:0">' +
                        esc(cdText) +
                        '</span></div>' +
                        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">' +
                        '<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">' +
                        providerBadge +
                        (l.rocket
                            ? '<span style="font-size:10px;color:var(--tm-cyan)">' +
                              esc(l.rocket) +
                              '</span>'
                            : '') +
                        '</div>' +
                        '<span class="tm-badge" style="' +
                        badgeStyle(statusCol) +
                        'font-size:9px">' +
                        esc(l.status || 'TBD') +
                        '</span></div>' +
                        (l.pad
                            ? '<div style="font-size:10px;color:var(--tm-ink-2);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                              esc(l.pad) +
                              '</div>'
                            : '') +
                        '</div>'
                    );
                })
                .join('');

            body.innerHTML = '<div class="tm-card-list">' + rows + '</div>';
        }

        // Smooth 1-second countdown update without touching scroll or rebuilding DOM
        tickLaunchCountdowns(gridEl);
    }

    function renderWorldSafety(gridEl, world) {
        const body = gridEl.querySelector('[data-body="world-safety"]');
        const stampSlot = gridEl.querySelector('[data-stamp="world-safety"]');
        const ugBtn = gridEl.querySelector('[data-world-safety-tab="underground"]');
        if (!body) return;

        const tab = state.world.safetyTab;
        const alignment = asArray(world.alignment);
        const underground = asArray(world.underground);

        if (ugBtn) {
            ugBtn.textContent = underground.length
                ? 'UNDERGROUND (' + underground.length + ')'
                : 'UNDERGROUND';
        }

        // Crisp static provenance stamp — NEVER a fake blinking LIVE pill!
        if (stampSlot) {
            const stSig = tab + ':' + alignment.length + ':' + underground.length;
            if (setSig(stampSlot, 'world-safety-st', stSig)) {
                stampSlot.innerHTML = renderStamp(
                    tab === 'alignment' ? 'CURATED · 2026' : 'SHADOW SCAN',
                    false
                );
            }
        }

        if (tab === 'underground') {
            const sig =
                'ug:' +
                underground
                    .map(function (m) {
                        return (m.id || m.name || '') + ':' + (m.tier || '');
                    })
                    .join(',');

            if (!setSig(body, 'world-safety', sig)) return;

            if (!underground.length) {
                body.innerHTML =
                    '<div class="tm-empty">No uncensored or shadow-derivative models detected in the active city roster.</div>';
                return;
            }

            const rows = underground
                .map(function (m) {
                    const tier = String(m.tier || m.tierLabel || 'T3').toUpperCase();
                    const tierCol = tier.includes('1')
                        ? '#ff4a5e'
                        : tier.includes('2')
                          ? '#ff4fd8'
                          : '#a78bfa';
                    const col = toHexColor(m.color || m.labColor, tierCol);
                    const score = m.elo
                        ? 'ELO ' + Math.round(m.elo)
                        : m.cityScore
                          ? 'IDX ' + Number(m.cityScore).toFixed(1)
                          : '';
                    return (
                        '<div class="tm-card tm-clickable" data-entity-kind="model" data-entity-id="' +
                        esc(m.id) +
                        '" style="padding:6px 8px;border-left:2px solid ' +
                        tierCol +
                        '" data-tip="Inspect underground model: ' +
                        esc(m.name || m.id) +
                        '">' +
                        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">' +
                        '<div style="display:flex;align-items:center;gap:6px;min-width:0">' +
                        '<span class="tm-swatch" style="background:' +
                        col +
                        '"></span>' +
                        '<span style="font-weight:600;color:var(--tm-ink-0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                        esc(m.name || m.id) +
                        '</span></div>' +
                        '<div style="display:flex;align-items:center;gap:5px;flex-shrink:0">' +
                        (score ? '<span class="tm-num" style="font-size:10px">' + esc(score) + '</span>' : '') +
                        '<span class="tm-badge" style="' +
                        badgeStyle(tierCol) +
                        'font-size:9px">' +
                        esc(m.tierLabel || tier) +
                        '</span></div></div>' +
                        '<div style="font-size:10px;color:var(--tm-ink-2);margin-top:2px">' +
                        esc(m.labName || m.lab || 'Open Weights') +
                        (m.reason ? ' · ' + esc(m.reason) : '') +
                        '</div></div>'
                    );
                })
                .join('');

            body.innerHTML = '<div class="tm-card-list">' + rows + '</div>';
            return;
        }

        // ─── ALIGNMENT ORGS SUBTAB (with real papers[] and milestone!) ───
        const sig =
            'align:' +
            alignment
                .map(function (a) {
                    return (a.id || a.name || '') + ':' + (Array.isArray(a.papers) ? a.papers.length : 0);
                })
                .join(',');

        if (!setSig(body, 'world-safety', sig)) return;

        if (!alignment.length) {
            body.innerHTML = '<div class="tm-empty">Alignment Forest directory loading...</div>';
            return;
        }

        const cards = alignment
            .map(function (a) {
                const col = toHexColor(a.color != null ? a.color : a.shield, '#4ade80');
                const papers = Array.isArray(a.papers) ? a.papers : [];
                const papersHtml = papers.length
                    ? '<div style="display:flex;flex-wrap:wrap;gap:4px;margin:4px 0;max-width:100%">' +
                      papers
                          .map(function (p) {
                              return (
                                  '<span class="tm-badge" style="font-size:9px;color:var(--tm-ink-1);border-color:var(--tm-bd-hi);max-width:100%;white-space:normal;line-height:1.25;text-align:left;word-break:break-word">' +
                                  esc(p) +
                                  '</span>'
                              );
                          })
                          .join('') +
                      '</div>'
                    : '';

                const companyId = a.companyId || (a.id ? 'alignment:' + a.id : '');
                const clickAttrs = companyId
                    ? ' class="tm-card tm-clickable" data-entity-kind="company" data-entity-id="' +
                      esc(companyId) +
                      '" data-tip="Inspect ' +
                      esc(a.name) +
                      '"'
                    : ' class="tm-card"';

                return (
                    '<div' +
                    clickAttrs +
                    ' style="padding:7px 9px;border-left:2px solid ' +
                    col +
                    '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:2px">' +
                    '<div style="display:flex;align-items:center;gap:6px">' +
                    '<span class="tm-swatch" style="background:' +
                    col +
                    '"></span>' +
                    '<span style="font-weight:600;color:var(--tm-ink-0);font-size:11px">' +
                    esc(a.name) +
                    '</span></div>' +
                    '<span class="tm-flat" style="font-size:10px">' +
                    esc((a.location || '') + (a.founded ? ' · Est. ' + a.founded : '')) +
                    '</span></div>' +
                    (a.lead
                        ? '<div style="font-size:10px;color:var(--tm-ink-2);margin-bottom:2px">LEAD: ' +
                          esc(a.lead) +
                          '</div>'
                        : '') +
                    (a.focus
                        ? '<div style="font-size:10px;color:' +
                          col +
                          ';margin-bottom:3px">' +
                          esc(a.focus) +
                          '</div>'
                        : '') +
                    papersHtml +
                    (a.milestone
                        ? '<div style="font-size:10px;color:var(--tm-ink-1);line-height:1.35;margin-top:4px;padding-top:4px;border-top:1px solid var(--tm-bd)">' +
                          esc(a.milestone) +
                          '</div>'
                        : '') +
                    '</div>'
                );
            })
            .join('');

        body.innerHTML = '<div class="tm-card-list">' + cards + '</div>';
    }

    function renderWorldSectors(gridEl, world) {
        const body = gridEl.querySelector('[data-body="world-sector"]');
        if (!body) return;

        const tab = state.world.sectorTab;
        const list =
            tab === 'longevity'
                ? asArray(world.longevity)
                : tab === 'agents'
                  ? asArray(world.agents)
                  : asArray(world.robotics);

        const sig =
            tab +
            ':' +
            list
                .map(function (c) {
                    return c.entityId || c.id || c.name || '';
                })
                .join(',');

        if (!setSig(body, 'world-sector', sig)) return;

        if (!list.length) {
            body.innerHTML = '<div class="tm-empty">Sector roster loading...</div>';
            return;
        }

        const cards = list
            .map(function (c) {
                const col = toHexColor(c.color, '#ffd84a');
                const entityId = c.entityId || c.id || '';
                const flagship =
                    tab === 'robotics'
                        ? c.robot || c.flagship || c.product || ''
                        : tab === 'longevity'
                          ? c.drug || c.pipeline || c.flagship || ''
                          : c.product || c.flagship || '';

                const stage =
                    tab === 'longevity'
                        ? extractClinicalStage((c.drug || '') + ' ' + (c.milestone || '') + ' ' + (c.desc || ''))
                        : null;

                return (
                    '<div class="tm-card tm-clickable" data-entity-kind="company" data-entity-id="' +
                    esc(entityId) +
                    '" style="padding:7px 9px;border-left:2px solid ' +
                    col +
                    '" data-tip="Inspect ' +
                    esc(c.name) +
                    (flagship ? ' · ' + esc(flagship) : '') +
                    '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px">' +
                    '<div style="display:flex;align-items:center;gap:6px;min-width:0">' +
                    '<span class="tm-swatch" style="background:' +
                    col +
                    '"></span>' +
                    '<span style="font-weight:600;color:var(--tm-ink-0);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                    esc(c.name) +
                    '</span></div>' +
                    '<div style="display:flex;align-items:center;gap:4px;flex-shrink:0">' +
                    (stage
                        ? '<span class="tm-badge" style="' +
                          badgeStyle(stage.color) +
                          'font-size:9px">' +
                          esc(stage.label) +
                          '</span>'
                        : '') +
                    (flagship
                        ? '<span class="tm-badge" style="' +
                          badgeStyle(col) +
                          'font-size:9px;max-width:165px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                          esc(flagship) +
                          '</span>'
                        : '') +
                    '</div></div>' +
                    '<div style="font-size:10px;color:var(--tm-ink-2);margin-bottom:3px">' +
                    (c.ceo ? esc(c.ceo) : '') +
                    (c.hq ? (c.ceo ? ' · ' : '') + esc(c.hq) : '') +
                    (c.founded ? ' · Est. ' + esc(String(c.founded)) : '') +
                    '</div>' +
                    (c.milestone || c.program || c.desc
                        ? '<div style="font-size:10px;color:var(--tm-ink-1);line-height:1.35">' +
                          esc(c.milestone || c.program || c.desc) +
                          '</div>'
                        : '') +
                    '</div>'
                );
            })
            .join('');

        body.innerHTML = '<div class="tm-card-list">' + cards + '</div>';
    }

    Terminal.Views.world = {
        id: 'world',
        label: 'WORLD',
        key: '5',
        icon: 'globe',

        render: function (stageEl) {
            if (!stageEl) return;
            stageEl.innerHTML =
                '<div class="tm-grid tm-ws-world">' +
                // Panel 1: Governance, Court & Detention
                '<section class="tm-panel" data-panel="world-gov" style="--tm-accent: var(--tm-cyan)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('shield', '⚖') +
                ' GOVERNANCE, COURT &amp; DETENTION</div>' +
                '<div class="tm-panel-tools">' +
                '<div class="tm-subtabs">' +
                '<button type="button" class="tm-subtab" data-world-gov-tab="embassy">POLICY DESKS</button>' +
                '<button type="button" class="tm-subtab" data-world-gov-tab="court">AI COURT</button>' +
                '<button type="button" class="tm-subtab" data-world-gov-tab="jail">DETENTION</button>' +
                '</div></div></header>' +
                '<div class="tm-panel-body" data-body="world-gov"></div>' +
                '</section>' +
                // Panel 2: Space & Orbital Telemetry
                '<section class="tm-panel" data-panel="world-space" style="--tm-accent: var(--tm-magenta)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('rocket', '▲') +
                ' SPACE &amp; ORBITAL TELEMETRY</div>' +
                '<div class="tm-panel-tools">' +
                '<div class="tm-subtabs">' +
                '<button type="button" class="tm-subtab" data-world-space-tab="launches">LAUNCHES</button>' +
                '<button type="button" class="tm-subtab" data-world-space-tab="orgs">13 SPACE ORGS &amp; ORBIT</button>' +
                '</div>' +
                '<span data-stamp="world-space"></span>' +
                '</div></header>' +
                '<div class="tm-panel-body" data-body="world-space"></div>' +
                '</section>' +
                // Panel 3: Alignment & Underground
                '<section class="tm-panel" data-panel="world-safety" style="--tm-accent: var(--tm-emerald)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('forest', '✦') +
                ' ALIGNMENT &amp; UNDERGROUND</div>' +
                '<div class="tm-panel-tools">' +
                '<div class="tm-subtabs">' +
                '<button type="button" class="tm-subtab" data-world-safety-tab="alignment">ALIGNMENT ORGS</button>' +
                '<button type="button" class="tm-subtab" data-world-safety-tab="underground">UNDERGROUND</button>' +
                '</div>' +
                '<span data-stamp="world-safety"></span>' +
                '</div></header>' +
                '<div class="tm-panel-body" data-body="world-safety"></div>' +
                '</section>' +
                // Panel 4: Physical AI & Bio Rosters
                '<section class="tm-panel" data-panel="world-sector" style="--tm-accent: var(--tm-gold)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('robot', '◈') +
                ' PHYSICAL AI &amp; BIO ROSTERS</div>' +
                '<div class="tm-panel-tools">' +
                '<div class="tm-subtabs">' +
                '<button type="button" class="tm-subtab" data-world-sector-tab="robotics">ROBOTICS</button>' +
                '<button type="button" class="tm-subtab" data-world-sector-tab="longevity">LONGEVITY</button>' +
                '<button type="button" class="tm-subtab" data-world-sector-tab="agents">AGENT STACKS</button>' +
                '</div></div></header>' +
                '<div class="tm-panel-body" data-body="world-sector"></div>' +
                '</section>' +
                '</div>';

            const gridEl = stageEl.firstElementChild;
            if (!gridEl) return;

            syncActiveButtons(gridEl, 'data-world-gov-tab', state.world.govTab);
            syncActiveButtons(gridEl, 'data-world-space-tab', state.world.spaceTab);
            syncActiveButtons(gridEl, 'data-world-safety-tab', state.world.safetyTab);
            syncActiveButtons(gridEl, 'data-world-sector-tab', state.world.sectorTab);

            gridEl.addEventListener('click', function (e) {
                if (e.target.closest('a[href]')) {
                    e.stopPropagation();
                    return;
                }
                const gt = e.target.closest('[data-world-gov-tab]');
                if (gt) {
                    state.world.govTab = gt.getAttribute('data-world-gov-tab') || 'embassy';
                    syncActiveButtons(gridEl, 'data-world-gov-tab', state.world.govTab);
                    renderWorldGovernance(gridEl, getWorldData());
                    return;
                }
                const st = e.target.closest('[data-world-space-tab]');
                if (st) {
                    state.world.spaceTab = st.getAttribute('data-world-space-tab') || 'launches';
                    syncActiveButtons(gridEl, 'data-world-space-tab', state.world.spaceTab);
                    renderWorldSpace(gridEl, getWorldData());
                    return;
                }
                const ft = e.target.closest('[data-world-safety-tab]');
                if (ft) {
                    state.world.safetyTab = ft.getAttribute('data-world-safety-tab') || 'alignment';
                    syncActiveButtons(gridEl, 'data-world-safety-tab', state.world.safetyTab);
                    renderWorldSafety(gridEl, getWorldData());
                    return;
                }
                const ct = e.target.closest('[data-world-sector-tab]');
                if (ct) {
                    state.world.sectorTab = ct.getAttribute('data-world-sector-tab') || 'robotics';
                    syncActiveButtons(gridEl, 'data-world-sector-tab', state.world.sectorTab);
                    renderWorldSectors(gridEl, getWorldData());
                }
            });

            this.refresh(stageEl);
        },

        refresh: function (stageEl) {
            const gridEl = stageEl && stageEl.querySelector('.tm-ws-world');
            if (!gridEl) return;
            const world = getWorldData();
            renderWorldGovernance(gridEl, world);
            renderWorldSpace(gridEl, world);
            renderWorldSafety(gridEl, world);
            renderWorldSectors(gridEl, world);
        },
    };

    // ════════════════════════════════════════════════════════════════════════════════════════════════
    //  [6] RESEARCH — PAPERS, CONFERENCES, ARCHIVE & CITY OPS
    // ════════════════════════════════════════════════════════════════════════════════════════════════

    function inferArxivCategory(p) {
        const direct = p.category || (Array.isArray(p.categories) ? p.categories[0] : '');
        if (direct) return String(direct);
        const t = String(p.title || '').toLowerCase();
        if (/\b(language|llm|token|prompt|translation|dialogue|text|nlp|rag|chat|speech)\b/.test(t)) {
            return 'cs.CL';
        }
        if (/\b(training|gradient|optimization|diffusion|loss|generalization|scaling|rlhf|pretrain|representation|transformer)\b/.test(t)) {
            return 'cs.LG';
        }
        return 'cs.AI';
    }

    function renderResearchArxiv(gridEl, research) {
        const listEl = gridEl.querySelector('[data-body="res-arxiv"]');
        const stampSlot = gridEl.querySelector('[data-stamp="res-arxiv"]');
        if (!listEl) return;

        const papers = asArray(research.arxiv);
        const meta = research.arxivMeta || {};
        const status = papers.length > 0 ? 'live' : meta.status || 'idle';
        const errMsg = meta.error || '';
        const q = state.research.arxivQuery.trim().toLowerCase();
        const catFilter = state.research.arxivCat;

        if (stampSlot) {
            const stLabel =
                papers.length > 0
                    ? (meta.source === 'hf-daily-papers' ? 'ARXIV · HF · ' : 'ARXIV · ') + papers.length
                    : status === 'error'
                      ? 'ARXIV · RETRY'
                      : 'ARXIV · SYNC';
            const stSig = status + ':' + stLabel;
            if (setSig(stampSlot, 'res-arxiv-st', stSig)) {
                stampSlot.innerHTML = renderStamp(stLabel, papers.length > 0);
            }
        }

        const enriched = papers.map(function (p) {
            const cat = inferArxivCategory(p);
            const authorsStr = Array.isArray(p.authors)
                ? p.authors.join(', ')
                : typeof p.authors === 'string'
                  ? p.authors
                  : '';
            const href = safeUrl(p.url || (p.id ? 'https://arxiv.org/abs/' + p.id : ''));
            return {
                id: p.id || '',
                title: p.title || 'Untitled paper',
                authors: authorsStr,
                category: cat,
                published: p.published || p.date || '',
                url: href,
            };
        });

        const filtered = enriched.filter(function (p) {
            if (catFilter !== 'ALL' && p.category.toLowerCase() !== catFilter.toLowerCase()) {
                return false;
            }
            if (q) {
                const hay = (p.title + ' ' + p.authors + ' ' + p.id + ' ' + p.category).toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const sig =
            status +
            '|' +
            errMsg +
            '|' +
            catFilter +
            '|' +
            q +
            '|' +
            filtered
                .slice(0, 30)
                .map(function (p) {
                    return p.id || p.title.slice(0, 20);
                })
                .join(',');

        if (!setSig(listEl, 'res-arxiv', sig)) return;

        if (!papers.length) {
            if (status === 'error') {
                listEl.innerHTML =
                    '<div class="tm-empty" style="display:flex;flex-direction:column;align-items:center;gap:8px">' +
                    '<div>arXiv cs.AI / cs.LG / cs.CL stream temporarily unavailable' +
                    (errMsg ? ' (' + esc(errMsg) + ')' : '') +
                    '.</div>' +
                    '<button type="button" class="tm-btn tm-btn-sm" data-res-arxiv-retry>↻ RETRY STREAM</button>' +
                    '</div>';
                return;
            }
            listEl.innerHTML =
                '<div class="tm-empty">Fetching live arXiv cs.AI / cs.LG / cs.CL paper stream...</div>';
            return;
        }
        if (!filtered.length) {
            listEl.innerHTML = '<div class="tm-empty">No arXiv papers match the active filter.</div>';
            return;
        }

        const catColors = {
            'cs.AI': '#4ff0ff',
            'cs.LG': '#a78bfa',
            'cs.CL': '#4ade80',
        };

        const rows = filtered
            .slice(0, 30)
            .map(function (p) {
                const col = catColors[p.category] || '#ffd84a';
                const titleHtml = p.url
                    ? '<a href="' +
                      esc(p.url) +
                      '" target="_blank" rel="noopener noreferrer" style="color:var(--tm-ink-0);text-decoration:none;font-weight:600">' +
                      esc(p.title) +
                      ' ↗</a>'
                    : '<span style="font-weight:600;color:var(--tm-ink-0)">' + esc(p.title) + '</span>';

                return (
                    '<div class="tm-feed-row" style="--rail:' +
                    col +
                    '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:2px">' +
                    '<div style="display:flex;align-items:center;gap:5px">' +
                    '<span class="tm-badge" style="' +
                    badgeStyle(col) +
                    'font-size:9px">' +
                    esc(p.category) +
                    '</span>' +
                    (p.id
                        ? '<span class="tm-num tm-flat" style="font-size:10px">arXiv:' +
                          esc(p.id) +
                          '</span>'
                        : '') +
                    '</div>' +
                    '<span class="tm-num tm-flat" style="font-size:10px">' +
                    esc(p.published) +
                    '</span></div>' +
                    '<div style="font-size:11px;line-height:1.35;margin-bottom:2px">' +
                    titleHtml +
                    '</div>' +
                    (p.authors
                        ? '<div style="font-size:10px;color:var(--tm-ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                          esc(p.authors) +
                          '</div>'
                        : '') +
                    '</div>'
                );
            })
            .join('');

        listEl.innerHTML = '<div class="tm-feed">' + rows + '</div>';
    }

    function renderResearchConferences(gridEl, research) {
        const body = gridEl.querySelector('[data-body="res-conf"]');
        const stampSlot = gridEl.querySelector('[data-stamp="res-conf"]');
        if (!body) return;

        const conferences = asArray(research.conferences);
        const events = asArray(research.events);

        const now = new Date();
        const curM = now.getMonth() + 1;
        const curD = now.getDate();
        const curOrd = curM * 100 + curD;

        let anyActive = false;
        const normConfs = conferences
            .map(function (c) {
                const m = Number(c.month) || 1;
                const sd = Number(c.startDay) || 1;
                const ed = Number(c.endDay) || sd;
                const startOrd = m * 100 + sd;
                const endOrd = m * 100 + ed;
                const active = c.isActive === true || (curOrd >= startOrd && curOrd <= endOrd);
                if (active) anyActive = true;
                const upcoming = !active && curOrd < startOrd;
                const delta = upcoming ? startOrd - curOrd : startOrd + 1200 - curOrd;
                return {
                    id: c.id || c.name,
                    name: c.name || 'Conference',
                    window: (MONTH_NAMES[m] || '') + ' ' + sd + '–' + ed,
                    theme: c.theme || '',
                    color: toHexColor(c.hex || c.color, '#ff4fd8'),
                    active: active,
                    upcoming: upcoming,
                    delta: active ? -1 : delta,
                };
            })
            .sort(function (a, b) {
                return a.delta - b.delta;
            });

        if (stampSlot) {
            const stSig = anyActive ? 'active' : 'sched:' + normConfs.length;
            if (setSig(stampSlot, 'res-conf-st', stSig)) {
                stampSlot.innerHTML = renderStamp(
                    anyActive ? 'IN SESSION' : 'CALENDAR · 2026',
                    anyActive
                );
            }
        }

        const sig =
            normConfs
                .map(function (c) {
                    return c.id + (c.active ? '1' : '0');
                })
                .join(',') +
            '|' +
            events.length +
            '|' +
            (events[0] ? events[0].name || events[0].title || '' : '');

        if (!setSig(body, 'res-conf', sig)) return;

        const confHtml = normConfs
            .map(function (c, idx) {
                const statusLabel = c.active
                    ? 'IN SESSION'
                    : idx === 0
                      ? 'NEXT UP'
                      : c.upcoming
                        ? 'UPCOMING'
                        : 'ANNUAL';
                const statusCol = c.active
                    ? '#4ade80'
                    : idx === 0
                      ? '#ffd84a'
                      : c.upcoming
                        ? '#4ff0ff'
                        : '#9b92bd';
                return (
                    '<div class="tm-card" style="padding:6px 8px;border-left:2px solid ' +
                    c.color +
                    '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">' +
                    '<div style="display:flex;align-items:center;gap:6px">' +
                    '<span class="tm-swatch" style="background:' +
                    c.color +
                    '"></span>' +
                    '<span style="font-weight:700;color:var(--tm-ink-0);font-size:11px">' +
                    esc(c.name) +
                    '</span>' +
                    '<span class="tm-num tm-flat" style="font-size:10px">' +
                    esc(c.window) +
                    '</span></div>' +
                    '<span class="tm-badge" style="' +
                    badgeStyle(statusCol) +
                    'font-size:9px">' +
                    esc(statusLabel) +
                    '</span></div>' +
                    (c.theme
                        ? '<div style="font-size:10px;color:var(--tm-ink-2);margin-top:2px">' +
                          esc(c.theme) +
                          '</div>'
                        : '') +
                    '</div>'
                );
            })
            .join('');

        const sortedEvents = events
            .slice()
            .sort(function (a, b) {
                const da = String(a.date || '');
                const db = String(b.date || '');
                return db.localeCompare(da);
            })
            .slice(0, 24);

        const evHtml = sortedEvents
            .map(function (ev) {
                const title = ev.name || ev.title || 'AI Event';
                const lab = ev.lab || ev.org || '';
                const dateStr = ev.date || '';
                const desc = ev.desc || ev.summary || ev.detail || '';
                const col = toHexColor(ev.color, '#ff4fd8');
                return (
                    '<div class="tm-feed-row" style="--rail:' +
                    col +
                    '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:2px">' +
                    '<span class="tm-num" style="font-size:10px;color:var(--tm-gold)">' +
                    esc(dateStr || 'TIMELINE') +
                    '</span>' +
                    (lab
                        ? '<span class="tm-badge" style="font-size:9px">' + esc(lab) + '</span>'
                        : '') +
                    '</div>' +
                    '<div style="font-weight:600;color:var(--tm-ink-0);font-size:11px">' +
                    esc(title) +
                    '</div>' +
                    (desc
                        ? '<div style="font-size:10px;color:var(--tm-ink-2);margin-top:2px;line-height:1.35">' +
                          esc(desc) +
                          '</div>'
                        : '') +
                    '</div>'
                );
            })
            .join('');

        body.innerHTML =
            '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">FLAGSHIP CONFERENCES</div>' +
            '<div class="tm-card-list" style="margin-bottom:9px">' +
            (confHtml || '<div class="tm-empty">No conference schedule loaded.</div>') +
            '</div>' +
            '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">AI MILESTONE TIMELINE</div>' +
            '<div class="tm-feed">' +
            (evHtml || '<div class="tm-empty">No calendar timeline events cached yet.</div>') +
            '</div>';
    }

    function classifyCloudEvent(e) {
        const t = String(e.event_type || e.type || e.archetype || '').toLowerCase();
        const title = String(e.title || '').toLowerCase();
        if (/release|launch|model|ship/.test(t) || /\breleas|\blaunch/.test(title)) {
            return { key: 'RELEASE', label: 'RELEASE', color: '#4ade80' };
        }
        if (/bench|elo|arena|sota|eval|paper/.test(t) || /\b(elo|benchmark|sota|arxiv)\b/.test(title)) {
            return { key: 'BENCH', label: 'BENCH', color: '#4ff0ff' };
        }
        if (/policy|reg|court|ban|law|gov|safety/.test(t) || /\b(act|court|ban|regulation|policy)\b/.test(title)) {
            return { key: 'POLICY', label: 'POLICY', color: '#ff4a5e' };
        }
        if (/fund|vc|deal|market|ipo|val|acquir/.test(t) || /\$\d+[bm]|funding|valuation|ipo/.test(title)) {
            return { key: 'MARKET', label: 'MARKET', color: '#ffd84a' };
        }
        return {
            key: 'OTHER',
            label: (t || 'EVENT').toUpperCase().slice(0, 10),
            color: '#a78bfa',
        };
    }

    function renderResearchCloudLog(gridEl, research) {
        const body = gridEl.querySelector('[data-body="res-log"]');
        const stampSlot = gridEl.querySelector('[data-stamp="res-log"]');
        if (!body) return;

        let events = asArray(research.cloudEvents);
        let isCloud = events.length > 0;

        // Clean fallback to local sim events if cloud offline
        if (!events.length) {
            try {
                const raw = localStorage.getItem('sc_news_events_v1');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed) && parsed.length) events = parsed;
                }
            } catch (_) {
                /* ignore storage errors */
            }
            if (!events.length && typeof API !== 'undefined' && Array.isArray(API.news)) {
                events = API.news.slice(0, 20).map(function (n, idx) {
                    return {
                        id: 'local-' + idx,
                        type: 'news',
                        title: n.headline || n.title || '',
                        url: n.url || '',
                        source: n.source || 'Local Sim',
                        ts: n.ts || Date.now(),
                    };
                });
            }
        }

        if (stampSlot) {
            const stSig = (isCloud ? 'cloud:' : 'local:') + events.length;
            if (setSig(stampSlot, 'res-log-st', stSig)) {
                stampSlot.innerHTML = renderStamp(
                    isCloud ? 'CLOUD · ' + events.length : 'LOCAL SIM',
                    isCloud
                );
            }
        }

        const filter = state.research.logFilter;
        const normalized = events.map(function (e) {
            const cls = classifyCloudEvent(e);
            return {
                id: e.id || '',
                title: e.title || e.headline || e.msg || 'City event',
                lab: e.lab || '',
                ts: e.ts || e.created_at || e.event_date || e.date || '',
                dateStr: e.event_date || e.date || '',
                url: safeUrl(e.url),
                source: e.source || (isCloud ? 'cloud' : 'sim'),
                cls: cls,
            };
        });

        const filtered = normalized.filter(function (e) {
            if (filter === 'ALL') return true;
            return e.cls.key === filter;
        });

        const sig =
            filter +
            '|' +
            (isCloud ? 'C' : 'L') +
            '|' +
            filtered.length +
            '|' +
            filtered
                .slice(0, 15)
                .map(function (e) {
                    return e.id || e.title.slice(0, 16);
                })
                .join(',');

        if (!setSig(body, 'res-log', sig)) return;

        if (!filtered.length) {
            body.innerHTML = '<div class="tm-empty">No events in the 14-day log for this filter.</div>';
            return;
        }

        const rows = filtered
            .slice(0, 45)
            .map(function (e) {
                const timeText = e.ts ? fmtAgo(e.ts) : e.dateStr;
                const titleHtml = e.url
                    ? '<a href="' +
                      esc(e.url) +
                      '" target="_blank" rel="noopener noreferrer" style="color:var(--tm-ink-0);text-decoration:none">' +
                      esc(e.title) +
                      ' ↗</a>'
                    : '<span style="color:var(--tm-ink-0)">' + esc(e.title) + '</span>';

                const labPill = e.lab
                    ? '<span class="tm-badge tm-clickable" data-entity-kind="lab" data-entity-id="' +
                      esc(String(e.lab).toLowerCase()) +
                      '" style="font-size:9px">' +
                      esc(e.lab) +
                      '</span>'
                    : '';

                return (
                    '<div class="tm-feed-row" style="--rail:' +
                    e.cls.color +
                    '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:2px">' +
                    '<div style="display:flex;align-items:center;gap:5px">' +
                    '<span class="tm-badge" style="' +
                    badgeStyle(e.cls.color) +
                    'font-size:9px">' +
                    esc(e.cls.label) +
                    '</span>' +
                    labPill +
                    '</div>' +
                    '<span class="tm-num tm-flat" style="font-size:10px">' +
                    esc(timeText || e.dateStr || '') +
                    '</span></div>' +
                    '<div style="font-size:11px;line-height:1.35">' +
                    titleHtml +
                    '</div></div>'
                );
            })
            .join('');

        body.innerHTML = '<div class="tm-feed">' + rows + '</div>';
    }

    function renderResearchOps(gridEl, research) {
        const body = gridEl.querySelector('[data-body="res-ops"]');
        const searchBar = gridEl.querySelector('[data-ops-founder-bar]');
        if (!body) return;

        const tab = state.research.opsTab;
        if (searchBar) {
            searchBar.style.display = tab === 'founders' ? 'flex' : 'none';
        }

        if (tab === 'founders') {
            const founders = asArray(research.founders);
            const q = state.research.founderQuery.trim().toLowerCase();

            const filtered = founders.filter(function (f) {
                if (!q) return true;
                const hay = (
                    (f.name || '') +
                    ' ' +
                    (f.role || f.title || '') +
                    ' ' +
                    (f.labName || f.lab || '') +
                    ' ' +
                    (f.company || '')
                ).toLowerCase();
                return hay.includes(q);
            });

            const sig =
                'founders|' +
                q +
                '|' +
                filtered.length +
                '|' +
                filtered
                    .slice(0, 20)
                    .map(function (f) {
                        return (f.name || '') + (f.lab || '');
                    })
                    .join(',');

            if (!setSig(body, 'res-ops', sig)) return;

            if (!filtered.length) {
                body.innerHTML =
                    '<div class="tm-empty">' +
                    (founders.length ? 'No founders match your search.' : 'Founders directory loading...') +
                    '</div>';
                return;
            }

            const cards = filtered
                .map(function (f) {
                    const labId = f.lab || '';
                    const labObj =
                        typeof LABS !== 'undefined' && labId && LABS[labId] ? LABS[labId] : null;
                    const labName = f.labName || (labObj && labObj.name) || f.company || labId;
                    const col = toHexColor(f.labColor || f.color || (labObj && labObj.color), '#4ade80');
                    const clickAttr = labId
                        ? ' class="tm-card tm-card-row tm-clickable" data-entity-kind="lab" data-entity-id="' +
                          esc(labId) +
                          '"'
                        : ' class="tm-card tm-card-row"';
                    const tipStr =
                        (f.name || '') +
                        (labName ? ' · ' + labName : '') +
                        (f.fact ? ' — ' + f.fact : '');
                    return (
                        '<div' +
                        clickAttr +
                        ' style="text-align:left;border-left:2px solid ' +
                        col +
                        '" data-tip="' +
                        esc(tipStr) +
                        '">' +
                        '<div style="min-width:0;text-align:left">' +
                        '<div style="font-weight:600;color:var(--tm-ink-0);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                        esc(f.name || 'Founder') +
                        '</div>' +
                        '<div style="font-size:10px;color:var(--tm-ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
                        esc(f.role || f.title || 'Leadership') +
                        '</div></div>' +
                        '<div style="display:flex;align-items:center;gap:5px;flex-shrink:0">' +
                        '<span class="tm-swatch" style="background:' +
                        col +
                        '"></span>' +
                        '<span class="tm-badge" style="' +
                        badgeStyle(col) +
                        'font-size:9px">' +
                        esc(labName || 'LAB') +
                        '</span></div></div>'
                    );
                })
                .join('');

            body.innerHTML = '<div class="tm-card-list">' + cards + '</div>';
            return;
        }

        // ─── QUESTS & OPS SUBTAB ───
        const rawQuests = research.quests;
        const questList = Array.isArray(rawQuests)
            ? rawQuests
            : rawQuests && Array.isArray(rawQuests.items)
              ? rawQuests.items
              : asArray(rawQuests);

        const qDone = questList.filter(function (q) {
            return !!q.done;
        }).length;
        const qTotal = questList.length;

        const ach = research.achievements || {};
        let achUnlocked = Number(ach.unlocked);
        let achTotal = Number(ach.total);
        if (!Number.isFinite(achUnlocked)) {
            achUnlocked =
                typeof G !== 'undefined' && G.achievements ? Object.keys(G.achievements).length : 0;
        }
        if (!Number.isFinite(achTotal)) {
            achTotal =
                typeof ACHIEVEMENTS !== 'undefined' ? Object.keys(ACHIEVEMENTS).length : Math.max(achUnlocked, 28);
        }

        const vis = research.visitors || {};
        const uniqueVis = Number(vis.uniqueVisitors != null ? vis.uniqueVisitors : vis.unique) || 0;
        const totalVis = Number(vis.totalVisits != null ? vis.totalVisits : vis.total) || 0;

        const sig =
            'ops|' + qDone + '/' + qTotal + '|' + achUnlocked + '/' + achTotal + '|' + uniqueVis + '/' + totalVis;

        if (!setSig(body, 'res-ops', sig)) return;

        const questPct = qTotal > 0 ? Math.round((qDone / qTotal) * 100) : 0;
        const achPct = achTotal > 0 ? Math.round((achUnlocked / achTotal) * 100) : 0;

        const portalsHtml =
            '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">CITY PORTALS &amp; TOOLS</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">' +
            '<button type="button" class="tm-btn tm-btn-gold tm-btn-sm" data-portal="newspaper">' +
            icon('news', '📰') +
            ' TIMES NEWSPAPER</button>' +
            '<button type="button" class="tm-btn tm-btn-primary tm-btn-sm" data-portal="analyst">' +
            icon('spark', '✦') +
            ' AI ANALYST</button>' +
            '<button type="button" class="tm-btn tm-btn-sm" data-portal="holomap">' +
            icon('globe', '◎') +
            ' 3D HOLOMAP</button>' +
            '<button type="button" class="tm-btn tm-btn-sm" data-portal="orbit">' +
            icon('rocket', '◉') +
            ' ORBIT VIEW</button>' +
            '<a class="tm-btn tm-btn-emerald tm-btn-sm" href="/first-person/index.html" target="_blank" rel="noopener noreferrer" style="text-decoration:none">' +
            icon('city', '▶') +
            ' FIRST-PERSON 3D ↗</a>' +
            '</div>';

        const statsHtml =
            '<div class="tm-kv-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:9px">' +
            '<div class="tm-kv"><span class="tm-flat">UNIQUE VISITORS</span><span class="tm-num" style="color:var(--tm-cyan)">' +
            esc(uniqueVis ? fmtNum(uniqueVis) : '—') +
            '</span></div>' +
            '<div class="tm-kv"><span class="tm-flat">TOTAL VISITS</span><span class="tm-num">' +
            esc(totalVis ? fmtNum(totalVis) : '—') +
            '</span></div>' +
            '<div class="tm-kv" style="display:flex;flex-direction:column;gap:4px">' +
            '<div style="display:flex;justify-content:space-between"><span class="tm-flat">QUESTS</span><span class="tm-num tm-up">' +
            esc(qDone + ' / ' + qTotal) +
            '</span></div>' +
            renderLedBar(questPct, '#4ade80', 10) +
            '</div>' +
            '<div class="tm-kv" style="display:flex;flex-direction:column;gap:4px">' +
            '<div style="display:flex;justify-content:space-between"><span class="tm-flat">ACHIEVEMENTS</span><span class="tm-num" style="color:var(--tm-gold)">' +
            esc(achUnlocked + ' / ' + achTotal) +
            '</span></div>' +
            renderLedBar(achPct, '#ffd84a', 10) +
            '</div></div>';

        const sortedQuests = questList.slice().sort(function (a, b) {
            if (!!a.done !== !!b.done) return a.done ? 1 : -1;
            return String(a.cat || '').localeCompare(String(b.cat || ''));
        });

        const questRows = sortedQuests
            .map(function (q) {
                const done = !!q.done;
                const col = done ? '#4ade80' : '#645c88';
                return (
                    '<div class="tm-card" style="padding:6px 8px;border-left:2px solid ' +
                    col +
                    ';opacity:' +
                    (done ? '0.78' : '1') +
                    '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">' +
                    '<span style="font-weight:600;font-size:11px;color:' +
                    (done ? 'var(--tm-emerald)' : 'var(--tm-ink-0)') +
                    '">' +
                    (done ? '✓ ' : '○ ') +
                    esc(q.title || q.id || 'Quest') +
                    '</span>' +
                    (q.cat
                        ? '<span class="tm-badge" style="font-size:9px">' + esc(q.cat) + '</span>'
                        : '') +
                    '</div>' +
                    (q.desc
                        ? '<div style="font-size:10px;color:var(--tm-ink-2);margin-top:2px">' +
                          esc(q.desc) +
                          '</div>'
                        : '') +
                    '</div>'
                );
            })
            .join('');

        body.innerHTML =
            portalsHtml +
            statsHtml +
            '<div style="font-size:9px;letter-spacing:0.12em;color:var(--tm-ink-2);margin-bottom:5px">CITY QUEST LOG</div>' +
            '<div class="tm-card-list">' +
            (questRows || '<div class="tm-empty">No quests registered.</div>') +
            '</div>';
    }

    function launchPortal(portalId) {
        if (portalId === 'newspaper') {
            if (typeof Newspaper !== 'undefined' && typeof Newspaper.open === 'function') {
                Newspaper.open();
            } else if (Terminal.toast) {
                Terminal.toast('Singularity City Times is still initializing.', 'warn');
            }
            return;
        }
        if (portalId === 'analyst') {
            if (typeof UI !== 'undefined' && typeof UI.showAnalyst === 'function') {
                UI.showAnalyst();
            } else if (Terminal.toast) {
                Terminal.toast('AI Analyst overlay is unavailable.', 'warn');
            }
            return;
        }
        if (portalId === 'holomap') {
            if (typeof Terminal.close === 'function') Terminal.close();
            if (typeof Holomap !== 'undefined' && typeof Holomap.show === 'function') {
                Holomap.show();
            } else if (Terminal.toast) {
                Terminal.toast('3D Holomap is unavailable.', 'warn');
            }
            return;
        }
        if (portalId === 'orbit') {
            if (typeof Terminal.close === 'function') Terminal.close();
            if (typeof OrbitMode !== 'undefined' && typeof OrbitMode.enter === 'function') {
                OrbitMode.enter();
            } else if (Terminal.toast) {
                Terminal.toast('Orbit View is unavailable.', 'warn');
            }
        }
    }

    Terminal.Views.research = {
        id: 'research',
        label: 'RESEARCH',
        key: '6',
        icon: 'book',

        render: function (stageEl) {
            if (!stageEl) return;
            stageEl.innerHTML =
                '<div class="tm-grid tm-ws-research">' +
                // Panel 1: Live arXiv Paper Stream
                '<section class="tm-panel" data-panel="res-arxiv" style="--tm-accent: var(--tm-cyan)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('book', '▤') +
                ' LIVE ARXIV PAPER STREAM</div>' +
                '<div class="tm-panel-tools">' +
                '<span data-stamp="res-arxiv"></span>' +
                '</div></header>' +
                '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px 10px;border-bottom:1px solid var(--tm-bd);background:var(--tm-card)">' +
                '<input type="search" class="tm-input" data-res-arxiv-search placeholder="Filter title, author, arXiv ID..." value="' +
                esc(state.research.arxivQuery) +
                '" style="flex:1;min-width:130px" />' +
                '<div class="tm-chips">' +
                '<button type="button" class="tm-chip" data-res-arxiv-cat="ALL">ALL</button>' +
                '<button type="button" class="tm-chip" data-res-arxiv-cat="cs.AI">cs.AI</button>' +
                '<button type="button" class="tm-chip" data-res-arxiv-cat="cs.LG">cs.LG</button>' +
                '<button type="button" class="tm-chip" data-res-arxiv-cat="cs.CL">cs.CL</button>' +
                '</div></div>' +
                '<div class="tm-panel-body" data-body="res-arxiv"></div>' +
                '</section>' +
                // Panel 2: Conferences & AI Calendar
                '<section class="tm-panel" data-panel="res-conf" style="--tm-accent: var(--tm-magenta)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('calendar', '▦') +
                ' CONFERENCES &amp; AI CALENDAR</div>' +
                '<div class="tm-panel-tools">' +
                '<span data-stamp="res-conf"></span>' +
                '</div></header>' +
                '<div class="tm-panel-body" data-body="res-conf"></div>' +
                '</section>' +
                // Panel 3: 14-Day Cloud Event Log
                '<section class="tm-panel" data-panel="res-log" style="--tm-accent: var(--tm-gold)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('signal', '☰') +
                ' 14-DAY CLOUD EVENT LOG</div>' +
                '<div class="tm-panel-tools">' +
                '<div class="tm-chips">' +
                '<button type="button" class="tm-chip" data-res-log-filter="ALL">ALL</button>' +
                '<button type="button" class="tm-chip" data-res-log-filter="RELEASE">REL</button>' +
                '<button type="button" class="tm-chip" data-res-log-filter="BENCH">BENCH</button>' +
                '<button type="button" class="tm-chip" data-res-log-filter="POLICY">POL</button>' +
                '<button type="button" class="tm-chip" data-res-log-filter="MARKET">MKT</button>' +
                '</div>' +
                '<span data-stamp="res-log"></span>' +
                '</div></header>' +
                '<div class="tm-panel-body" data-body="res-log"></div>' +
                '</section>' +
                // Panel 4: Founders, Quests & Portals
                '<section class="tm-panel" data-panel="res-ops" style="--tm-accent: var(--tm-emerald)">' +
                '<header class="tm-panel-head">' +
                '<div class="tm-panel-title">' +
                icon('crown', '★') +
                ' FOUNDERS, QUESTS &amp; PORTALS</div>' +
                '<div class="tm-panel-tools">' +
                '<div class="tm-subtabs">' +
                '<button type="button" class="tm-subtab" data-res-ops-tab="founders">FOUNDERS</button>' +
                '<button type="button" class="tm-subtab" data-res-ops-tab="ops">QUESTS &amp; OPS</button>' +
                '</div></div></header>' +
                '<div data-ops-founder-bar style="display:flex;align-items:center;gap:6px;padding:6px 10px;border-bottom:1px solid var(--tm-bd);background:var(--tm-card)">' +
                '<input type="search" class="tm-input" data-res-founder-search placeholder="Filter CEO, founder, lab..." value="' +
                esc(state.research.founderQuery) +
                '" style="flex:1" />' +
                '</div>' +
                '<div class="tm-panel-body" data-body="res-ops"></div>' +
                '</section>' +
                '</div>';

            const gridEl = stageEl.firstElementChild;
            if (!gridEl) return;

            syncActiveButtons(gridEl, 'data-res-arxiv-cat', state.research.arxivCat);
            syncActiveButtons(gridEl, 'data-res-log-filter', state.research.logFilter);
            syncActiveButtons(gridEl, 'data-res-ops-tab', state.research.opsTab);

            gridEl.addEventListener('click', function (e) {
                if (e.target.closest('a[href]')) {
                    e.stopPropagation();
                    return;
                }
                const retryBtn = e.target.closest('[data-res-arxiv-retry]');
                if (retryBtn) {
                    e.stopPropagation();
                    ensureArxivLoaded(true);
                    renderResearchArxiv(gridEl, getResearchData());
                    return;
                }
                const catBtn = e.target.closest('[data-res-arxiv-cat]');
                if (catBtn) {
                    state.research.arxivCat = catBtn.getAttribute('data-res-arxiv-cat') || 'ALL';
                    syncActiveButtons(gridEl, 'data-res-arxiv-cat', state.research.arxivCat);
                    renderResearchArxiv(gridEl, getResearchData());
                    return;
                }
                const logBtn = e.target.closest('[data-res-log-filter]');
                if (logBtn) {
                    state.research.logFilter = logBtn.getAttribute('data-res-log-filter') || 'ALL';
                    syncActiveButtons(gridEl, 'data-res-log-filter', state.research.logFilter);
                    renderResearchCloudLog(gridEl, getResearchData());
                    return;
                }
                const opsBtn = e.target.closest('[data-res-ops-tab]');
                if (opsBtn) {
                    state.research.opsTab = opsBtn.getAttribute('data-res-ops-tab') || 'founders';
                    syncActiveButtons(gridEl, 'data-res-ops-tab', state.research.opsTab);
                    renderResearchOps(gridEl, getResearchData());
                    return;
                }
                const portalBtn = e.target.closest('[data-portal]');
                if (portalBtn) {
                    e.stopPropagation();
                    launchPortal(portalBtn.getAttribute('data-portal'));
                }
            });

            gridEl.addEventListener('input', function (e) {
                if (e.target.matches('[data-res-arxiv-search]')) {
                    state.research.arxivQuery = e.target.value || '';
                    renderResearchArxiv(gridEl, getResearchData());
                } else if (e.target.matches('[data-res-founder-search]')) {
                    state.research.founderQuery = e.target.value || '';
                    renderResearchOps(gridEl, getResearchData());
                }
            });

            ensureArxivLoaded();
            this.refresh(stageEl);
        },

        refresh: function (stageEl) {
            const gridEl = stageEl && stageEl.querySelector('.tm-ws-research');
            if (!gridEl) return;
            ensureArxivLoaded();
            const research = getResearchData();
            renderResearchArxiv(gridEl, research);
            renderResearchConferences(gridEl, research);
            renderResearchCloudLog(gridEl, research);
            renderResearchOps(gridEl, research);
        },
    };
})();
