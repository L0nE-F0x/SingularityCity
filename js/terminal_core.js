/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   TERMINAL CORE — "THE SINGULARITY DECK" (v5.0)
   Core shell, workspace router, render-pause pump, persisted + cloud history, watchlist/alerts,
   delegated tooltip/action engine, keyboard navigation, and shared utilities.

   Loaded first among js/terminal_*.js classic scripts; submodules extend `Terminal`:
     • Terminal.Data   (js/terminal_data.js)
     • Terminal.Charts (js/terminal_charts.js)
     • Terminal.Views  (js/terminal_views_frontier.js, js/terminal_views_world.js)
     • Terminal.Cmd    (js/terminal_cmd.js)
     • Terminal.Detail (js/terminal_detail.js)
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */

const Terminal = {
    isOpen: false,
    activeView: 'command',
    compareIds: [],
    watchlist: [],
    Views: {},

    // Cloud daily snapshots (Supabase sc_metrics_history) & local persisted series
    _cloudHist: {
        cloud_topElo: [],
        cloud_benchCeiling: [],
        cloud_models: [],
        cloud_active_models: [],
        cloud_labs: [],
    },
    _hist: {},

    // Internal lifecycle & caches
    _built: false,
    _initialized: false,
    _pendingOpen: false,
    _loopTimer: null,
    _renderedView: null,
    _compareUserEdited: false,
    _compareSeedSig: '',
    _version: '',

    // City render pause & 10 Hz headless sim pump (checked by engine.js visibilitychange)
    _cityPaused: false,
    _simPump: null,
    _simSteps: 0,
    _tps: 0,
    _lastTpsAt: 0,

    // Signature diffing & numeric flash caches
    _sigMap: new WeakMap(),
    _sigFallback: Object.create(null),
    _flashPrev: Object.create(null),
    _flashTimers: Object.create(null),

    // Local persistence keys & history cadence
    _HIST_KEY: 'sc_term_hist_v1',
    _HIST_MAX: 720,
    _HIST_MINGAP: 8000,
    _histLastSample: Object.create(null),
    _histDirty: false,
    _histLastSave: 0,
    _cloudFetched: false,
    _cloudInFlight: false,

    // Watchlist persistence & alert diffing
    _WATCH_KEY: 'sc_term_watch_v1',
    _watchState: Object.create(null),
    _watchAlertLast: 0,

    // Hover tooltip node
    _tipEl: null,
    _tipVisible: false,

    // Ordered workspace definitions
    WORKSPACES: [
        { id: 'command', label: 'COMMAND', key: '1', icon: 'street', fallback: '⌘' },
        { id: 'frontier', label: 'FRONTIER', key: '2', icon: 'bench', fallback: '◈' },
        { id: 'markets', label: 'MARKETS', key: '3', icon: 'costs', fallback: '◆' },
        { id: 'infra', label: 'INFRA', key: '4', icon: 'grid', fallback: '⚡' },
        { id: 'world', label: 'WORLD', key: '5', icon: 'holomap', fallback: '◎' },
        { id: 'research', label: 'RESEARCH', key: '6', icon: 'cal', fallback: '❖' },
    ],

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // SECURITY, ICON & FORMATTING UTILITIES
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    esc(s) {
        if (typeof escapeHTML === 'function') return escapeHTML(s);
        if (s == null) return '';
        return String(s).replace(
            /[&<>'"`]/g,
            (c) =>
                ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    "'": '&#39;',
                    '"': '&quot;',
                    '`': '&#96;',
                })[c] || c
        );
    },

    safeCol(c, fb) {
        const fallback = fb || '#9b92bd';
        if (typeof c === 'string') {
            if (/^var\(--tm-[a-z0-9-]+\)$/i.test(c)) return c;
            if (typeof safeColor === 'function') return safeColor(c, fallback);
            if (/^#[0-9a-f]{3,8}$/i.test(c)) return c;
        }
        return fallback;
    },

    safeUrl(u) {
        if (typeof safeHref === 'function') return safeHref(u);
        if (typeof u !== 'string' || !u) return '#';
        try {
            const p = new URL(u, window.location.origin).protocol;
            if (p === 'https:' || p === 'http:') return this.esc(u);
        } catch (e) {
            /* malformed URL */
        }
        return '#';
    },

    _tipAttr(html) {
        return String(html == null ? '' : html)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;');
    },

    icon(name, fallback) {
        try {
            if (window.PL && window.PL.Icons && typeof window.PL.Icons.url === 'function') {
                const url = window.PL.Icons.url(name);
                if (url) {
                    return `<img class="pxi tm-pxi" src="${url}" alt="" draggable="false">`;
                }
            }
        } catch (e) {
            /* fallback to glyph */
        }
        return `<span class="tm-ico-glyph" aria-hidden="true">${this.esc(fallback || '')}</span>`;
    },

    fmt: {
        num(n) {
            if (typeof n !== 'number' || !isFinite(n)) return '—';
            const abs = Math.abs(n);
            if (abs >= 1e9) return (n / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
            if (abs >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
            if (abs >= 1e5) return (n / 1e3).toFixed(0) + 'K';
            if (Number.isInteger(n)) return n.toLocaleString('en-US');
            return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
        },

        money(n) {
            if (typeof n !== 'number' || !isFinite(n)) return '—';
            const sign = n < 0 ? '-' : '';
            const a = Math.abs(n);
            if (a >= 1e12) return sign + '$' + (a / 1e12).toFixed(2).replace(/\.?0+$/, '') + 'T';
            if (a >= 1e9) return sign + '$' + (a / 1e9).toFixed(a >= 1e11 ? 0 : 1).replace(/\.0$/, '') + 'B';
            if (a >= 1e6) return sign + '$' + (a / 1e6).toFixed(a >= 1e8 ? 0 : 1).replace(/\.0$/, '') + 'M';
            if (a >= 1e4) return sign + '$' + (a / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
            if (a >= 100) return sign + '$' + Math.round(a).toLocaleString('en-US');
            if (a >= 1) return sign + '$' + a.toFixed(2);
            if (a === 0) return '$0';
            return sign + '$' + a.toFixed(a < 0.01 ? 4 : 3);
        },

        mw(n) {
            if (typeof n !== 'number' || !isFinite(n)) return '—';
            const a = Math.abs(n);
            if (a >= 1e6) return (n / 1e6).toFixed(2) + ' TW';
            if (a >= 1000) return (n / 1000).toFixed(1) + ' GW';
            return Math.round(n).toLocaleString('en-US') + ' MW';
        },

        pct(n, signed) {
            if (typeof n !== 'number' || !isFinite(n)) return '—';
            const prefix = signed && n > 0 ? '+' : '';
            return prefix + n.toFixed(1) + '%';
        },

        ago(ts) {
            if (ts == null || ts === '') return '';
            const ms = typeof ts === 'number' ? ts : Date.parse(ts);
            if (!isFinite(ms)) return '';
            const diff = Math.max(0, Date.now() - ms);
            const s = Math.floor(diff / 1000);
            if (s < 45) return 'now';
            const m = Math.floor(s / 60);
            if (m < 60) return m + 'm ago';
            const h = Math.floor(m / 60);
            if (h < 48) return h + 'h ago';
            const d = Math.floor(h / 24);
            if (d < 60) return d + 'd ago';
            return Math.floor(d / 30) + 'mo ago';
        },

        countdown(msOrIso) {
            if (msOrIso == null || msOrIso === '') return '—';
            const ms = typeof msOrIso === 'number' ? msOrIso : Date.parse(msOrIso) - Date.now();
            if (!isFinite(ms)) return '—';
            if (ms <= 0) return 'LIFTOFF';
            const totalS = Math.floor(ms / 1000);
            const d = Math.floor(totalS / 86400);
            const h = Math.floor((totalS % 86400) / 3600);
            const m = Math.floor((totalS % 3600) / 60);
            const s = totalS % 60;
            const pad = (x) => String(x).padStart(2, '0');
            if (d > 0) return `T-${d}d ${pad(h)}h ${pad(m)}m`;
            return `T-${pad(h)}:${pad(m)}:${pad(s)}`;
        },

        ctx(n) {
            if (typeof n !== 'number' || !isFinite(n) || n <= 0) return '—';
            if (n >= 1e6) return (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + 'M';
            if (n >= 1000) return Math.round(n / 1000) + 'K';
            return String(Math.round(n));
        },

        cost(n) {
            if (typeof n !== 'number' || !isFinite(n)) return '—';
            if (n <= 0) return 'FREE';
            if (n < 0.1) return '$' + n.toFixed(3);
            if (n < 10) return '$' + n.toFixed(2);
            return '$' + n.toFixed(1);
        },
    },

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // SIGNATURE CACHE & NUMERIC FLASH PRIMITIVES
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    setSig(el, key, sig) {
        // Support defensive 2-arg call setSig(key, sig)
        if (arguments.length === 2) {
            const k = String(el);
            const s = String(key);
            if (this._sigFallback[k] === s) return false;
            this._sigFallback[k] = s;
            return true;
        }
        const s = String(sig == null ? '' : sig);
        if (el && typeof el === 'object') {
            let bucket = this._sigMap.get(el);
            if (!bucket) {
                bucket = Object.create(null);
                this._sigMap.set(el, bucket);
            }
            if (bucket[key] === s) return false;
            bucket[key] = s;
            return true;
        }
        const fk = String(key);
        if (this._sigFallback[fk] === s) return false;
        this._sigFallback[fk] = s;
        return true;
    },

    flashNum(el, key, val) {
        if (!el || typeof val !== 'number' || !isFinite(val)) return;
        const prev = this._flashPrev[key];
        this._flashPrev[key] = val;
        if (prev === undefined || prev === val) return;
        const cls = val > prev ? 'tm-flash-up' : 'tm-flash-down';
        el.classList.remove('tm-flash-up', 'tm-flash-down');
        void el.offsetWidth;
        el.classList.add(cls);
        if (this._flashTimers[key]) clearTimeout(this._flashTimers[key]);
        this._flashTimers[key] = setTimeout(() => {
            el.classList.remove('tm-flash-up', 'tm-flash-down');
            delete this._flashTimers[key];
        }, 420);
    },

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // PERSISTED LOCAL HISTORY + SUPABASE CLOUD SNAPSHOTS (sc_metrics_history)
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    _loadHist() {
        try {
            const raw = localStorage.getItem(this._HIST_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            this._hist = parsed && typeof parsed === 'object' ? parsed : {};
        } catch (e) {
            this._hist = {};
        }
        // Hydrate cached cloud_* series if previously persisted
        const cloudKeys = [
            'cloud_topElo',
            'cloud_benchCeiling',
            'cloud_models',
            'cloud_active_models',
            'cloud_labs',
        ];
        for (const ck of cloudKeys) {
            if (Array.isArray(this._hist[ck]) && this._hist[ck].length) {
                this._cloudHist[ck] = this._hist[ck];
            }
        }
    },

    _saveHist() {
        if (!this._histDirty) return;
        try {
            localStorage.setItem(this._HIST_KEY, JSON.stringify(this._hist));
            this._histDirty = false;
        } catch (e) {
            /* storage quota */
        }
    },

    _sampleHist(metric, v) {
        if (typeof v !== 'number' || !isFinite(v)) return;
        const now = Date.now();
        if (this._histLastSample[metric] && now - this._histLastSample[metric] < this._HIST_MINGAP) {
            return;
        }
        this._histLastSample[metric] = now;
        const arr = this._hist[metric] || (this._hist[metric] = []);
        const tail = arr[arr.length - 1];
        if (tail && tail.v === v && now - tail.t < 300000) {
            tail.t = now;
            this._histDirty = true;
            return;
        }
        arr.push({ t: now, v });
        if (arr.length > this._HIST_MAX) arr.shift();
        this._histDirty = true;
    },

    _captureHistory() {
        try {
            if (typeof G !== 'undefined' && Array.isArray(G.models) && G.models.length) {
                this._sampleHist('models', G.models.length);
                const bm = typeof BM !== 'undefined' ? BM : {};
                let topElo = 0;
                let benchCeil = 0;
                for (let i = 0; i < G.models.length; i++) {
                    const m = G.models[i];
                    const b = bm[m.id];
                    if (b && typeof b.ELO === 'number' && b.ELO > topElo) topElo = b.ELO;
                    const idx =
                        typeof Bench !== 'undefined' && Bench.cityScore
                            ? Bench.cityScore(m)
                            : typeof avgBM === 'function'
                              ? avgBM(m.id)
                              : 0;
                    if (idx && idx > benchCeil) benchCeil = idx;
                }
                if (topElo > 0) this._sampleHist('topElo', Math.round(topElo));
                if (benchCeil > 0) this._sampleHist('benchCeiling', Math.round(benchCeil * 10) / 10);
            }
            if (typeof LABS !== 'undefined') {
                const labCount = Object.keys(LABS).filter((k) => k !== 'other').length;
                if (labCount > 0) this._sampleHist('labs', labCount);
            }
            if (typeof NPCHousing !== 'undefined' && Array.isArray(NPCHousing.REGISTRY)) {
                this._sampleHist('citizens', NPCHousing.REGISTRY.length);
            }
            if (typeof Kardashev !== 'undefined' && typeof Kardashev.score === 'number') {
                this._sampleHist('kscore', Kardashev.score);
            }
            if (typeof AIIndex !== 'undefined' && typeof AIIndex._score === 'number' && AIIndex._score > 0) {
                this._sampleHist('aiIndex', AIIndex._score);
            }
            if (typeof DC_FACILITIES !== 'undefined' && Array.isArray(DC_FACILITIES)) {
                const mw = DC_FACILITIES.filter(
                    (d) => d && d.status === 'operational' && d.type !== 'chipfab'
                ).reduce((s, d) => s + (d.power_mw || 0), 0);
                if (mw > 0) this._sampleHist('computeMW', mw);
            }
            const now = Date.now();
            if (now - this._histLastSave > 20000) {
                this._saveHist();
                this._histLastSave = now;
            }
        } catch (e) {
            /* ignore sampling errors during early boot */
        }
    },

    _fetchCloudHist() {
        if (this._cloudFetched || this._cloudInFlight) return;
        if (typeof API === 'undefined' || !API.supabase) return;
        this._cloudInFlight = true;
        try {
            API.supabase
                .from('sc_metrics_history')
                .select('*')
                .order('day', { ascending: true })
                .then(({ data, error }) => {
                    this._cloudInFlight = false;
                    if (error || !Array.isArray(data) || !data.length) return;
                    this._cloudFetched = true;
                    const map = {
                        models: 'cloud_models',
                        active_models: 'cloud_active_models',
                        labs: 'cloud_labs',
                        top_elo: 'cloud_topElo',
                        bench_ceiling: 'cloud_benchCeiling',
                    };
                    for (const col in map) {
                        const key = map[col];
                        const arr = [];
                        for (let i = 0; i < data.length; i++) {
                            const row = data[i];
                            const v = row[col];
                            if (typeof v === 'number' && isFinite(v)) {
                                const t = Date.parse(row.day + 'T12:00:00Z');
                                if (isFinite(t)) arr.push({ t, v });
                            }
                        }
                        if (arr.length) {
                            this._cloudHist[key] = arr;
                            this._hist[key] = arr;
                        }
                    }
                    this._histDirty = true;
                    this._saveHist();
                    if (this.isOpen) this.requestRefresh();
                })
                .catch(() => {
                    this._cloudInFlight = false;
                });
        } catch (e) {
            this._cloudInFlight = false;
        }
    },

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // WATCHLIST + COMPARE STATE
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    _loadWatchlist() {
        try {
            const raw = localStorage.getItem(this._WATCH_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            this.watchlist = Array.isArray(parsed)
                ? parsed.filter((w) => w && w.kind && w.id)
                : [];
        } catch (e) {
            this.watchlist = [];
        }
    },

    _saveWatchlist() {
        try {
            localStorage.setItem(this._WATCH_KEY, JSON.stringify(this.watchlist));
        } catch (e) {
            /* storage quota */
        }
    },

    isWatched(kindOrObj, id) {
        const k = typeof kindOrObj === 'object' && kindOrObj ? kindOrObj.kind : kindOrObj;
        const i = typeof kindOrObj === 'object' && kindOrObj ? kindOrObj.id : id;
        if (!k || !i) return false;
        return this.watchlist.some((w) => w.kind === k && w.id === i);
    },

    _resolveWatchMeta(kind, id, label) {
        let resolvedLabel = label || id;
        let color = '#4ff0ff';
        try {
            if (this.Data && typeof this.Data.getEntity === 'function') {
                const ent = this.Data.getEntity(kind, id);
                if (ent) {
                    if (ent.title || ent.name) resolvedLabel = ent.title || ent.name;
                    if (ent.color) color = ent.color;
                }
            } else if (kind === 'lab' && typeof LABS !== 'undefined' && LABS[id]) {
                resolvedLabel = LABS[id].name || id;
                color = LABS[id].color || '#4ff0ff';
            } else if (kind === 'model' && typeof G !== 'undefined' && Array.isArray(G.models)) {
                const m = G.models.find((x) => x.id === id);
                if (m) {
                    resolvedLabel = m.name || id;
                    const lab = typeof LABS !== 'undefined' && LABS[m.lab];
                    if (lab && lab.color) color = lab.color;
                }
            }
        } catch (e) {
            /* fallback */
        }
        return { label: String(resolvedLabel || id), color: this.safeCol(color, '#4ff0ff') };
    },

    toggleWatch(itemOrKind, id, label) {
        const ref =
            typeof itemOrKind === 'object' && itemOrKind
                ? itemOrKind
                : { kind: itemOrKind, id, label };
        if (!ref || !ref.kind || !ref.id) return false;
        const idx = this.watchlist.findIndex((w) => w.kind === ref.kind && w.id === ref.id);
        let added = false;
        if (idx >= 0) {
            const removed = this.watchlist.splice(idx, 1)[0];
            delete this._watchState[ref.kind + ':' + ref.id];
            this.toast('Unpinned ' + (removed.label || ref.id), 'info');
        } else {
            const meta = this._resolveWatchMeta(ref.kind, ref.id, ref.label);
            this.watchlist.push({
                kind: ref.kind,
                id: ref.id,
                label: meta.label,
                color: ref.color ? this.safeCol(ref.color, meta.color) : meta.color,
            });
            this._watchState[ref.kind + ':' + ref.id] = this._watchSnap(ref.kind, ref.id);
            added = true;
            this.toast('Pinned ' + meta.label + ' to watchlist', 'up');
        }
        this._saveWatchlist();
        this._renderWatchbar();
        if (this.Detail && typeof this.Detail.refresh === 'function' && this.Detail.isOpen && this.Detail.isOpen()) {
            this.Detail.refresh();
        }
        this._refreshActiveView();
        return added;
    },

    _watchSnap(kind, id) {
        try {
            if (kind === 'lab' && typeof G !== 'undefined' && Array.isArray(G.models)) {
                const models = G.models.filter((m) => m.lab === id);
                const bm = typeof BM !== 'undefined' ? BM : {};
                let topElo = 0;
                for (let i = 0; i < models.length; i++) {
                    const e = bm[models[i].id] && bm[models[i].id].ELO;
                    if (typeof e === 'number' && e > topElo) topElo = Math.round(e);
                }
                return { count: models.length, elo: topElo };
            }
            if (kind === 'model' && typeof G !== 'undefined' && Array.isArray(G.models)) {
                const m = G.models.find((x) => x.id === id);
                if (!m) return null;
                const b = (typeof BM !== 'undefined' && BM[id]) || {};
                return { phase: m.phase || '', elo: typeof b.ELO === 'number' ? Math.round(b.ELO) : 0 };
            }
            if (kind === 'source' && typeof PowerZone !== 'undefined' && PowerZone.getOutput) {
                return { mw: PowerZone.getOutput(id) };
            }
        } catch (e) {
            /* ignore */
        }
        return null;
    },

    _checkWatchAlerts() {
        const now = Date.now();
        if (now - this._watchAlertLast < 4000) return;
        this._watchAlertLast = now;
        if (!this.watchlist.length) return;
        let changed = false;
        for (let i = 0; i < this.watchlist.length; i++) {
            const w = this.watchlist[i];
            const k = w.kind + ':' + w.id;
            const cur = this._watchSnap(w.kind, w.id);
            if (!cur) continue;
            const prev = this._watchState[k];
            if (prev) {
                if (w.kind === 'lab') {
                    if (cur.count > prev.count) {
                        this.toast(`${w.label}: +${cur.count - prev.count} new model(s)`, 'up');
                        changed = true;
                    }
                    if (cur.elo && prev.elo && Math.abs(cur.elo - prev.elo) >= 5) {
                        this.toast(`${w.label}: top ELO ${prev.elo} → ${cur.elo}`, cur.elo > prev.elo ? 'up' : 'warn');
                        changed = true;
                    }
                } else if (w.kind === 'model') {
                    if (cur.phase && prev.phase && cur.phase !== prev.phase) {
                        this.toast(`${w.label}: phase ${prev.phase} → ${cur.phase}`, 'warn');
                        changed = true;
                    }
                    if (cur.elo && prev.elo && Math.abs(cur.elo - prev.elo) >= 5) {
                        this.toast(`${w.label}: ELO ${prev.elo} → ${cur.elo}`, cur.elo > prev.elo ? 'up' : 'warn');
                        changed = true;
                    }
                } else if (w.kind === 'source') {
                    if (typeof prev.mw === 'number' && Math.abs(cur.mw - prev.mw) >= 50) {
                        changed = true;
                    }
                }
            }
            this._watchState[k] = cur;
        }
        if (changed) this._renderWatchbar();
    },

    _compareBenchSig() {
        const bs = typeof Bench !== 'undefined' && Bench.status ? Bench.status : null;
        const mLen = typeof G !== 'undefined' && Array.isArray(G.models) ? G.models.length : 0;
        const fedCount =
            typeof Bench !== 'undefined' && Bench.fed && typeof Bench.fed === 'object'
                ? Object.keys(Bench.fed).length
                : 0;
        const ze = bs ? `${bs.zeModels || 0}:${bs.zeAt || 0}` : '0:0';
        const ar = bs ? `${bs.arenaText || 0}:${bs.arenaCode || 0}:${bs.arenaFetched || 0}` : '0:0:0';
        return `${mLen}|${fedCount}|${ze}|${ar}`;
    },

    _ensureCompareSeed(force) {
        if (this._compareUserEdited) return;
        const sig = this._compareBenchSig();
        if (!force && this.compareIds.length > 0 && this._compareSeedSig === sig) return;
        try {
            let nextIds = null;
            if (this.Data && typeof this.Data.getBenchmarks === 'function') {
                const b = this.Data.getBenchmarks({ board: 'live', sortBy: 'cityScore', sortDir: 'desc' });
                if (b && Array.isArray(b.rows) && b.rows.length) {
                    nextIds = b.rows.slice(0, 3).map((r) => r.id);
                }
            }
            if ((!nextIds || !nextIds.length) && typeof Bench !== 'undefined' && typeof Bench.rows === 'function') {
                const top = Bench.rows()
                    .filter((r) => r.index != null)
                    .sort((a, b) => b.index - a.index)
                    .slice(0, 3);
                if (top.length) {
                    nextIds = top.map((r) => r.m.id);
                }
            }
            if (nextIds && nextIds.length) {
                this.compareIds = nextIds;
                this._compareSeedSig = sig;
            }
        } catch (e) {
            /* wait until models load */
        }
    },

    clearCompare() {
        this._compareUserEdited = true;
        this.compareIds = [];
        if (this.Detail && typeof this.Detail.refresh === 'function' && this.Detail.isOpen && this.Detail.isOpen()) {
            this.Detail.refresh();
        }
        this._refreshActiveView();
    },

    resetCompare() {
        this._compareUserEdited = false;
        this._compareSeedSig = '';
        this.compareIds = [];
        this._ensureCompareSeed(true);
        if (this.Detail && typeof this.Detail.refresh === 'function' && this.Detail.isOpen && this.Detail.isOpen()) {
            this.Detail.refresh();
        }
        this._refreshActiveView();
    },

    isCompared(modelId) {
        return !!modelId && this.compareIds.includes(modelId);
    },

    toggleCompare(modelId) {
        if (!modelId) return false;
        this._compareUserEdited = true;
        const idx = this.compareIds.indexOf(modelId);
        let name = modelId;
        if (typeof G !== 'undefined' && Array.isArray(G.models)) {
            const m = G.models.find((x) => x.id === modelId);
            if (m && m.name) name = m.name;
        }
        let added = false;
        if (idx >= 0) {
            this.compareIds.splice(idx, 1);
            this.toast('Removed ' + name + ' from comparator', 'info');
        } else {
            if (this.compareIds.length >= 3) {
                this.compareIds.shift();
            }
            this.compareIds.push(modelId);
            added = true;
            this.toast('Added ' + name + ' to comparator (' + this.compareIds.length + '/3)', 'up');
        }
        if (this.Detail && typeof this.Detail.refresh === 'function' && this.Detail.isOpen && this.Detail.isOpen()) {
            this.Detail.refresh();
        }
        this._refreshActiveView();
        return added;
    },

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // INIT + LIFECYCLE + RENDER-PAUSE SIM PUMP
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    _detectVersion() {
        if (this._version) return this._version;
        try {
            const tag = document.querySelector('script[src*="js/"][src*="?v="]');
            const m = tag && tag.src ? tag.src.match(/\?v=(\d+)/) : null;
            if (m) this._version = m[1];
        } catch (e) {
            /* ignore */
        }
        return this._version;
    },

    init() {
        if (this._initialized) return;
        this._initialized = true;

        this._detectVersion();
        this._loadHist();
        this._loadWatchlist();

        // Defensive: strip any stale ?mode=terminal URL param & pre-Phase-4 localStorage pref
        this._clearUrlMode();
        try {
            localStorage.removeItem('sc_terminal_pref');
        } catch (e) {
            /* ignore */
        }

        this._bindGlobalKeys();
        window.addEventListener('beforeunload', () => this._saveHist());
    },

    tryAutoOpen() {
        if (this._pendingOpen) {
            this._pendingOpen = false;
            this.open();
        }
    },

    open() {
        if (this.isOpen) return;
        this.isOpen = true;
        document.body.classList.add('terminal-mode');

        // Dismiss any active city tooltip, auto-tour, or daily briefing before covering the canvas
        try {
            if (typeof UI !== 'undefined' && UI.hideTooltip) UI.hideTooltip();
            if (typeof AutoTour !== 'undefined' && AutoTour.active && AutoTour.stop) AutoTour.stop('terminal');
            if (
                typeof DailyBriefing !== 'undefined' &&
                DailyBriefing._state &&
                DailyBriefing._state.active &&
                DailyBriefing.abort
            ) {
                DailyBriefing.abort();
            }
        } catch (e) {
            /* ignore */
        }

        this._buildShell();
        this._pauseCityRender();
        this._fetchCloudHist();
        this._ensureCompareSeed();

        if (typeof SND !== 'undefined' && SND.setContextMute) {
            SND.setContextMute(true);
        }

        // Init sibling overlay controllers (idempotent)
        try {
            if (this.Cmd && typeof this.Cmd.init === 'function') this.Cmd.init();
        } catch (e) {
            console.warn('[Terminal.Cmd] init error:', e);
        }
        try {
            if (this.Detail && typeof this.Detail.init === 'function') this.Detail.init();
        } catch (e) {
            console.warn('[Terminal.Detail] init error:', e);
        }

        this.switchView(this.activeView, { force: true });
        this._startUpdateLoop();
        this._refreshChrome();
    },

    close() {
        if (!this.isOpen) return;
        this.isOpen = false;
        document.body.classList.remove('terminal-mode');
        this._hideTip();
        this.closePalette();
        this.closeEntity();
        try {
            if (this.Cmd && typeof this.Cmd.closeHelp === 'function') this.Cmd.closeHelp();
        } catch (e) {
            /* ignore */
        }
        this._saveHist();

        if (this._loopTimer) {
            clearInterval(this._loopTimer);
            this._loopTimer = null;
        }
        this._resumeCityRender();
        if (typeof SND !== 'undefined' && SND.setContextMute) {
            SND.setContextMute(false);
        }
        this._clearUrlMode();
    },

    toggle() {
        if (this.isOpen) this.close();
        else this.open();
    },

    _clearUrlMode() {
        try {
            const p = new URLSearchParams(window.location.search);
            if (p.has('mode')) {
                p.delete('mode');
                const q = p.toString();
                const nextUrl = window.location.pathname + (q ? '?' + q : '') + window.location.hash;
                window.history.replaceState(null, '', nextUrl);
            }
        } catch (e) {
            /* ignore */
        }
    },

    _pauseCityRender() {
        try {
            if (typeof G === 'undefined' || !G.app || !G.app.ticker) return;
            if (this._cityPaused) return;
            this._cityPaused = true;
            G.app.ticker.stop();
            this._simSteps = 0;
            this._lastTpsAt = performance.now();
            if (!this._simPump) {
                this._simPump = setInterval(() => {
                    try {
                        if (typeof G !== 'undefined' && typeof G.loop === 'function') G.loop();
                    } catch (e) {
                        /* isolate sim tick */
                    }
                    this._simSteps++;
                }, 100);
            }
        } catch (e) {
            /* ignore */
        }
    },

    _resumeCityRender() {
        try {
            if (this._simPump) {
                clearInterval(this._simPump);
                this._simPump = null;
            }
            if (
                this._cityPaused &&
                typeof G !== 'undefined' &&
                G.app &&
                G.app.ticker &&
                !G.app.ticker.started
            ) {
                G.app.ticker.start();
            }
        } catch (e) {
            /* ignore */
        }
        this._cityPaused = false;
    },

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // SHELL CONSTRUCTION (matches #6 DOM & CSS class contract)
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    _buildShell() {
        if (this._built) return;
        const shell = document.getElementById('terminal-shell');
        if (!shell) return;
        this._built = true;

        const tabsHtml = this.WORKSPACES.map((ws) => {
            const active = ws.id === this.activeView;
            return `<button type="button" class="tm-tab${active ? ' active' : ''}" data-view="${ws.id}" role="tab" aria-selected="${active ? 'true' : 'false'}">` +
                `<span class="tm-keycap">${ws.key}</span>` +
                `${this.icon(ws.icon, ws.fallback)}` +
                `<span class="tm-tab-lbl">${ws.label}</span>` +
                `</button>`;
        }).join('');

        const ver = this._detectVersion();

        shell.innerHTML = `
            <header class="tm-topbar">
                <div class="tm-brand tm-clickable" data-view="command" role="button" tabindex="0" data-tip="${this._tipAttr('<b>Singularity Deck</b><br>Return to [1] Command cockpit')}">
                    <span class="tm-brand-mark" aria-hidden="true">${this.icon('street', '▣')}</span>
                    <span class="tm-brand-name">SINGULARITY</span>
                    <span class="tm-brand-tag">DECK</span>
                </div>
                <div class="tm-kpi-strip" id="tm-kpi-strip">
                    <div class="tm-kpi tm-clickable" data-view="command" id="tm-kpi-ai" data-tip="${this._tipAttr('<b>Global AI Index</b><br>Composite 0–1000 AI capability score across 6 weighted pillars')}">
                        <span class="tm-kpi-lbl">AI INDEX</span>
                        <span class="tm-kpi-val" id="tm-kpi-ai-v">—</span>
                    </div>
                    <div class="tm-kpi tm-clickable" data-view="command" id="tm-kpi-k" data-tip="${this._tipAttr('<b>Kardashev Scale</b><br>Civilizational energy & compute index (0.700 → 1.000 Type I)')}">
                        <span class="tm-kpi-lbl">K-SCALE</span>
                        <span class="tm-kpi-val" id="tm-kpi-k-v">—</span>
                    </div>
                    <div class="tm-kpi tm-clickable" data-view="frontier" id="tm-kpi-elo" data-tip="${this._tipAttr('<b>Arena #1 Leader</b><br>Highest live text Elo across tracked models')}">
                        <span class="tm-kpi-lbl">#1 ELO</span>
                        <span class="tm-kpi-val" id="tm-kpi-elo-v">—</span>
                    </div>
                    <div class="tm-kpi tm-clickable" data-view="frontier" id="tm-kpi-models" data-tip="${this._tipAttr('<b>Tracked Fleet</b><br>Active AI model citizens & distinct labs in Singularity City')}">
                        <span class="tm-kpi-lbl">MODELS</span>
                        <span class="tm-kpi-val" id="tm-kpi-models-v">—</span>
                    </div>
                    <div class="tm-kpi tm-clickable" data-view="infra" id="tm-kpi-grid" data-tip="${this._tipAttr('<b>Global Power Grid</b><br>Mapped world generation capacity (or city sim MW)')}">
                        <span class="tm-kpi-lbl">GRID</span>
                        <span class="tm-kpi-val" id="tm-kpi-grid-v">—</span>
                    </div>
                    <div class="tm-kpi" id="tm-kpi-utc" data-tip="${this._tipAttr('<b>Universal Coordinated Time</b><br>Live wall clock + headless sim step rate')}">
                        <span class="tm-kpi-lbl">UTC</span>
                        <span class="tm-kpi-val" id="tm-kpi-utc-v">--:--:--</span>
                    </div>
                </div>
                <div class="tm-actions">
                    <button type="button" class="tm-btn tm-btn-sm" id="tm-act-times" data-tip="${this._tipAttr('<b>The Singularity City Times</b><br>Open Daily / Weekly / Archive broadsheet')}">${this.icon('news', '▤')}<span>TIMES</span></button>
                    <button type="button" class="tm-btn tm-btn-sm" id="tm-act-scan" data-tip="${this._tipAttr('<b>Model Scanner</b><br>Discover newly-released real AI models')}">${this.icon('scan', '◎')}<span>SCAN</span></button>
                    <button type="button" class="tm-btn tm-btn-sm" id="tm-act-analyst" data-tip="${this._tipAttr('<b>AI Analyst</b><br>Chat with your configured LLM about live city data')}">${this.icon('analyst', '✦')}<span>ANALYST</span></button>
                    <button type="button" class="tm-btn tm-btn-sm tm-btn-icon" id="tm-act-music" aria-label="Toggle music" data-tip="${this._tipAttr('<b>Soundtrack</b><br>Toggle Singularity City music')}">${this.icon('music', '♪')}</button>
                    <button type="button" class="tm-btn tm-btn-sm tm-btn-icon" id="tm-act-settings" aria-label="Settings" data-tip="${this._tipAttr('<b>Settings</b><br>API keys, Finnhub market key, preferences')}">${this.icon('settings', '⚙')}</button>
                    <button type="button" class="tm-btn tm-btn-sm tm-btn-emerald" id="tm-act-city" data-tip="${this._tipAttr('<b>Return to Pixel City</b><br>Switch back to live 2D city view (D)')}">${this.icon('street', '▶')}<span>CITY</span><span class="tm-keycap">D</span></button>
                </div>
            </header>

            <nav class="tm-rail" aria-label="Terminal workspaces">
                <div class="tm-tabs" role="tablist">${tabsHtml}</div>
                <button type="button" class="tm-go-trigger" id="tm-go-trigger" data-tip="${this._tipAttr('<b>&lt;GO&gt; Command Palette</b><br>Fuzzy search all models, labs, world, infra &amp; commands (/ or Ctrl+K)')}">
                    <span class="tm-go-prompt">&gt;</span>
                    <span class="tm-go-placeholder" id="tm-go-text">GO · search models, labs, world, commands…</span>
                    <span class="tm-keycap">/</span>
                </button>
            </nav>

            <div class="tm-watchbar is-empty" id="tm-watchbar" aria-label="Pinned watchlist"></div>

            <main class="tm-stage" id="tm-stage"></main>

            <div class="tm-ticker" id="tm-ticker" data-tip="${this._tipAttr('<b>Live Telemetry Tape</b><br>Benchmarks · equities · crypto · port prices · launches · wire. Hover to pause.')}">
                <div class="tm-ticker-track" id="tm-ticker-track"></div>
            </div>

            <footer class="tm-footer">
                <div class="tm-footer-keys">
                    <span><span class="tm-keycap">1–6</span> views</span>
                    <span><span class="tm-keycap">/</span> &lt;GO&gt;</span>
                    <span><span class="tm-keycap">D</span> city</span>
                    <span><span class="tm-keycap">Esc</span> back</span>
                    <span class="tm-clickable" id="tm-act-help" role="button" tabindex="0"><span class="tm-keycap">?</span> help</span>
                </div>
                <div class="tm-footer-feeds" id="tm-footer-feeds">
                    <span class="tm-feed-badge" data-feed="cloud" data-tip="${this._tipAttr('Supabase cloud models &amp; metrics history')}"><span class="tm-led" id="tm-led-cloud"></span>CLOUD</span>
                    <span class="tm-feed-badge" data-feed="arena" data-tip="${this._tipAttr('Live Arena text &amp; code Elo snapshot')}"><span class="tm-led" id="tm-led-arena"></span>ARENA</span>
                    <span class="tm-feed-badge" data-feed="zeroeval" data-tip="${this._tipAttr('ZeroEval canonical benchmark board')}"><span class="tm-led" id="tm-led-zeroeval"></span>ZEROEVAL</span>
                    <span class="tm-feed-badge" data-feed="rss" data-tip="${this._tipAttr('Live AI news, VC deals &amp; HN wire')}"><span class="tm-led" id="tm-led-rss"></span>RSS</span>
                </div>
                <div class="tm-footer-ver" id="tm-footer-ver">${ver ? 'v' + this.esc(ver) : 'LIVE'}</div>
            </footer>

            <div class="tm-drawer-backdrop" id="tm-drawer-backdrop"></div>
            <aside class="tm-drawer" id="tm-drawer" aria-hidden="true"></aside>
            <div class="tm-palette-backdrop" id="tm-palette-backdrop"></div>
            <div class="tm-palette" id="tm-palette" role="dialog" aria-modal="true" aria-label="Command palette"></div>
            <div class="tm-help-backdrop" id="tm-help-backdrop"></div>
            <div class="tm-help" id="tm-help" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts"></div>
            <div class="tm-tooltip" id="tm-tooltip" style="display:none"></div>
            <div class="tm-toasts" id="tm-toasts"></div>
        `;

        this._tipEl = document.getElementById('tm-tooltip');
        this._bindShellEvents(shell);
        this._renderWatchbar();
        this._syncMusicBtn();
    },

    _bindShellEvents(shell) {
        // Direct chrome action buttons
        const on = (id, fn) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('click', fn);
        };
        on('tm-act-times', () => {
            if (typeof Newspaper !== 'undefined' && Newspaper.open) Newspaper.open();
            else this.toast('Newspaper module not loaded yet', 'warn');
        });
        on('tm-act-scan', () => {
            if (typeof API !== 'undefined' && API.doScan) {
                API.doScan();
                this.toast('Model scan triggered', 'info');
            } else {
                this.toast('Scanner unavailable', 'warn');
            }
        });
        on('tm-act-analyst', () => {
            if (typeof UI !== 'undefined' && UI.showAnalyst) UI.showAnalyst();
            else this.toast('AI Analyst unavailable', 'warn');
        });
        on('tm-act-music', () => {
            if (typeof SND !== 'undefined' && SND.toggleMusic) {
                SND.toggleMusic();
                this._syncMusicBtn();
                this.toast(SND.musicEnabled ? 'Soundtrack resumed' : 'Soundtrack muted', 'info');
            }
        });
        on('tm-act-settings', () => {
            if (typeof UI !== 'undefined' && UI.showSettings) UI.showSettings();
        });
        on('tm-act-city', () => this.close());
        on('tm-go-trigger', () => this.openPalette(''));
        on('tm-act-help', () => this.openHelp());

        // Delegated clicks inside #terminal-shell
        shell.addEventListener('click', (e) => {
            const target = e.target;
            if (!target || !target.closest) return;

            // 1. Watch pin/unpin button (highest priority so it doesn't open parent entity)
            const watchBtn = target.closest('[data-watch-kind][data-watch-id]');
            if (watchBtn) {
                e.preventDefault();
                e.stopPropagation();
                this.toggleWatch({
                    kind: watchBtn.getAttribute('data-watch-kind'),
                    id: watchBtn.getAttribute('data-watch-id'),
                    label: watchBtn.getAttribute('data-watch-label') || undefined,
                });
                return;
            }

            // 2. Compare toggle button
            const cmpBtn = target.closest('[data-compare-id]');
            if (cmpBtn) {
                e.preventDefault();
                e.stopPropagation();
                this.toggleCompare(cmpBtn.getAttribute('data-compare-id'));
                return;
            }

            // 3. Let native external anchor links navigate unless explicitly an entity button
            const extLink = target.closest('a[href]');
            if (extLink && !extLink.hasAttribute('data-entity-kind') && !extLink.hasAttribute('data-view')) {
                return;
            }

            // 4. Entity inspector open
            const entEl = target.closest('[data-entity-kind][data-entity-id]');
            if (entEl) {
                e.preventDefault();
                const kind = entEl.getAttribute('data-entity-kind');
                const id = entEl.getAttribute('data-entity-id');
                const label = entEl.getAttribute('data-entity-label') || undefined;
                this.openEntity({ kind, id, label });
                return;
            }

            // 5. Workspace tab / view jump
            const viewEl = target.closest('[data-view]');
            if (viewEl) {
                const vid = viewEl.getAttribute('data-view');
                if (vid) {
                    e.preventDefault();
                    this.switchView(vid);
                }
                return;
            }

            // 6. Generic data-action hook (legacy & convenience)
            const actEl = target.closest('[data-action]');
            if (actEl) {
                e.preventDefault();
                this._handleAction(actEl.getAttribute('data-action'));
            }
        });

        // Delegated hover tooltips ([data-tip])
        shell.addEventListener('pointermove', (e) => {
            const tipEl = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
            if (!tipEl) {
                this._hideTip();
                return;
            }
            const raw = tipEl.getAttribute('data-tip');
            if (!raw) {
                this._hideTip();
                return;
            }
            this._showTip(raw, e.clientX, e.clientY);
        });
        shell.addEventListener('pointerleave', () => this._hideTip());
        shell.addEventListener('scroll', () => this._hideTip(), true);
        window.addEventListener('blur', () => this._hideTip());
    },

    _handleAction(raw) {
        if (!raw) return;
        const idx = raw.indexOf(':');
        const kind = idx < 0 ? raw : raw.slice(0, idx);
        const arg = idx < 0 ? '' : raw.slice(idx + 1);
        if (kind === 'open') {
            const sep = arg.indexOf(':');
            if (sep > 0) this.openEntity(arg.slice(0, sep), arg.slice(sep + 1));
        } else if (kind === 'view') {
            this.switchView(arg);
        } else if (kind === 'watch') {
            const sep = arg.indexOf(':');
            if (sep > 0) this.toggleWatch(arg.slice(0, sep), arg.slice(sep + 1));
        } else if (kind === 'compare') {
            this.toggleCompare(arg);
        } else if (kind === 'closedetail') {
            this.closeEntity();
        } else if (kind === 'palette') {
            this.openPalette(arg);
        } else if (kind === 'help') {
            this.openHelp();
        } else if (kind === 'city') {
            this.close();
        }
    },

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // KEYBOARD NAVIGATION
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    _isTypingTarget(el) {
        if (!el) return false;
        const tag = el.tagName || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
        return !!el.isContentEditable;
    },

    _hasBlockingModal() {
        return !!document.querySelector('.ov.open, .modal.open, #newspaperModal.open');
    },

    _bindGlobalKeys() {
        window.addEventListener('keydown', (e) => {
            const typing = this._isTypingTarget(e.target);

            // Ctrl+K / Cmd+K opens <GO> command palette whenever Terminal is open
            if (this.isOpen && (e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
                e.preventDefault();
                if (this.Cmd && this.Cmd.isOpen && this.Cmd.isOpen()) this.closePalette();
                else this.openPalette('');
                return;
            }

            if (e.ctrlKey || e.metaKey || e.altKey) return;

            // Escape closes overlays in priority order while Terminal is open
            if (this.isOpen && e.key === 'Escape') {
                if (this._hasBlockingModal()) {
                    document
                        .querySelectorAll('.ov.open, .modal.open')
                        .forEach((m) => m.classList.remove('open'));
                    if (typeof Newspaper !== 'undefined' && Newspaper._isOpen && Newspaper.close) {
                        Newspaper.close();
                    }
                    e.preventDefault();
                    return;
                }
                if (this.Cmd && typeof this.Cmd.isOpen === 'function' && this.Cmd.isOpen()) {
                    e.preventDefault();
                    this.closePalette();
                    return;
                }
                if (this.Cmd && typeof this.Cmd.isHelpOpen === 'function' && this.Cmd.isHelpOpen()) {
                    e.preventDefault();
                    this.Cmd.closeHelp();
                    return;
                }
                if (this.Detail && typeof this.Detail.isOpen === 'function' && this.Detail.isOpen()) {
                    e.preventDefault();
                    this.closeEntity();
                    return;
                }
                return;
            }

            if (typing) return;
            if (this._hasBlockingModal()) return;

            // D toggles City <-> Terminal (matches legacy contract)
            if (e.key === 'd' || e.key === 'D') {
                // Only toggle after city/terminal has actually booted (landing gone)
                const landing = document.getElementById('landing');
                if (landing && !landing.classList.contains('exit') && !this.isOpen) return;
                if (this.isOpen && this.Cmd && this.Cmd.isOpen && this.Cmd.isOpen()) return;
                e.preventDefault();
                this.toggle();
                return;
            }

            if (!this.isOpen) return;

            // Ignore remaining hotkeys while command palette or help modal is open
            if (this.Cmd && this.Cmd.isOpen && this.Cmd.isOpen()) return;
            if (this.Cmd && this.Cmd.isHelpOpen && this.Cmd.isHelpOpen()) return;

            // `/` or `:` opens <GO> command palette
            if (e.key === '/' || e.key === ':') {
                e.preventDefault();
                this.openPalette('');
                return;
            }

            // `?` opens keyboard shortcuts help
            if (e.key === '?') {
                e.preventDefault();
                this.openHelp();
                return;
            }

            // `1`–`6` switches workspace
            if (e.key >= '1' && e.key <= '6') {
                const ws = this.WORKSPACES[parseInt(e.key, 10) - 1];
                if (ws) {
                    e.preventDefault();
                    this.switchView(ws.id);
                }
                return;
            }

            // `W` watches/unwatches the currently inspected entity
            if ((e.key === 'w' || e.key === 'W') && this.Detail && this.Detail.isOpen && this.Detail.isOpen()) {
                const cur = typeof this.Detail.getCurrent === 'function' ? this.Detail.getCurrent() : null;
                if (cur && cur.kind && cur.id) {
                    e.preventDefault();
                    this.toggleWatch(cur);
                }
            }
        });
    },

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // WORKSPACE ROUTER + OVERLAY DELEGATION
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    switchView(viewId, opts) {
        const o = opts || {};
        const valid = this.WORKSPACES.some((w) => w.id === viewId);
        const targetId = valid ? viewId : 'command';
        const changed = this.activeView !== targetId || this._renderedView !== targetId;
        this.activeView = targetId;

        // Sync tab highlight
        const tabs = document.querySelectorAll('#terminal-shell .tm-tab[data-view]');
        tabs.forEach((btn) => {
            const on = btn.getAttribute('data-view') === targetId;
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });

        if (targetId === 'frontier') this._ensureCompareSeed();

        const stage = document.getElementById('tm-stage');
        if (!stage) return;
        const view = this.Views[targetId];
        if (!view) {
            stage.innerHTML = `<div class="tm-empty">Workspace "${this.esc(targetId)}" is loading…</div>`;
            this._renderedView = null;
            return;
        }

        if (changed || o.force) {
            this._hideTip();
            stage.innerHTML = '';
            stage.scrollTop = 0;
            this._renderedView = targetId;
            try {
                if (typeof view.render === 'function') view.render(stage);
            } catch (err) {
                console.error('[Terminal] render error in view', targetId, err);
                stage.innerHTML = `<div class="tm-empty">Unable to render ${this.esc(targetId)} workspace.</div>`;
            }
        } else {
            this._refreshActiveView();
        }
    },

    _refreshActiveView() {
        const stage = document.getElementById('tm-stage');
        if (!stage) return;
        const view = this.Views[this.activeView];
        if (!view) return;
        if (this._renderedView !== this.activeView) {
            this.switchView(this.activeView, { force: true });
            return;
        }
        try {
            if (typeof view.refresh === 'function') view.refresh(stage);
        } catch (err) {
            console.warn('[Terminal] refresh error in view', this.activeView, err);
        }
    },

    openEntity(kindOrObj, id) {
        const ref =
            typeof kindOrObj === 'object' && kindOrObj
                ? kindOrObj
                : { kind: kindOrObj, id };
        if (!ref || !ref.kind || !ref.id) return;
        if (this.Detail && typeof this.Detail.open === 'function') {
            this.Detail.open(ref);
            return;
        }
        // Fallback if Detail module hasn't loaded
        const drawer = document.getElementById('tm-drawer');
        const backdrop = document.getElementById('tm-drawer-backdrop');
        if (drawer) {
            drawer.innerHTML = `<div class="tm-drawer-head"><span class="tm-panel-title">${this.esc(ref.label || ref.id)}</span><button type="button" class="tm-btn tm-btn-sm" data-action="closedetail">✕</button></div><div class="tm-drawer-body"><div class="tm-empty">Inspector loading…</div></div>`;
            drawer.classList.add('open');
            drawer.setAttribute('aria-hidden', 'false');
        }
        if (backdrop) backdrop.classList.add('open');
    },

    closeEntity() {
        if (this.Detail && typeof this.Detail.close === 'function') {
            this.Detail.close();
            return;
        }
        const drawer = document.getElementById('tm-drawer');
        const backdrop = document.getElementById('tm-drawer-backdrop');
        if (drawer) {
            drawer.classList.remove('open', 'expanded');
            drawer.setAttribute('aria-hidden', 'true');
        }
        if (backdrop) backdrop.classList.remove('open');
    },

    openPalette(initialQuery) {
        if (this.Cmd && typeof this.Cmd.open === 'function') {
            this.Cmd.open(initialQuery || '');
        }
    },

    closePalette() {
        if (this.Cmd && typeof this.Cmd.close === 'function') {
            this.Cmd.close();
        }
    },

    openHelp() {
        if (this.Cmd && typeof this.Cmd.openHelp === 'function') {
            this.Cmd.openHelp();
        }
    },

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // UPDATE LOOP (4 Hz) + TOPBAR / WATCHBAR / TICKER / FOOTER REFRESH
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    _startUpdateLoop() {
        if (this._loopTimer) return;
        const step = () => {
            if (!this.isOpen) return;
            this._captureHistory();
            if (!this._cloudFetched && !this._cloudInFlight) this._fetchCloudHist();
            this._ensureCompareSeed();
            this._refreshChrome();
            this._refreshActiveView();
            this._checkWatchAlerts();
            if (
                this.Detail &&
                typeof this.Detail.isOpen === 'function' &&
                this.Detail.isOpen() &&
                typeof this.Detail.refresh === 'function'
            ) {
                try {
                    this.Detail.refresh();
                } catch (e) {
                    /* ignore */
                }
            }
        };
        this._loopTimer = setInterval(step, 250);
        step();
    },

    requestRefresh() {
        if (!this.isOpen) return;
        this._refreshChrome();
        this._refreshActiveView();
        if (
            this.Detail &&
            typeof this.Detail.isOpen === 'function' &&
            this.Detail.isOpen() &&
            typeof this.Detail.refresh === 'function'
        ) {
            try {
                this.Detail.refresh();
            } catch (e) {
                /* ignore */
            }
        }
    },

    _refreshChrome() {
        this._refreshTopbar();
        this._refreshTicker();
        this._refreshFooter();
        this._syncMusicBtn();
    },

    _syncMusicBtn() {
        const btn = document.getElementById('tm-act-music');
        if (!btn) return;
        const on = typeof SND !== 'undefined' ? !!SND.musicEnabled : true;
        btn.classList.toggle('is-muted', !on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        const sig = on ? 'on' : 'off';
        if (this.setSig(btn, 'music', sig)) {
            btn.innerHTML = this.icon(on ? 'music' : 'mute', on ? '♪' : '✕');
        }
    },

    _fallbackTopbarStats() {
        const models = typeof G !== 'undefined' && Array.isArray(G.models) ? G.models : [];
        const labs = typeof LABS !== 'undefined' ? Object.keys(LABS).filter((k) => k !== 'other').length : 0;
        const aiScore = typeof AIIndex !== 'undefined' && typeof AIIndex._score === 'number' ? AIIndex._score : null;
        const kScore = typeof Kardashev !== 'undefined' && typeof Kardashev.score === 'number' ? Kardashev.score : null;
        const grid = typeof API !== 'undefined' ? API._gridData : null;
        return {
            aiIndex: aiScore,
            aiIndexMax: 1000,
            aiIndexAth: typeof AIIndex !== 'undefined' ? AIIndex._allTimeHigh || 0 : 0,
            kScore,
            kDelta: null,
            topModel: null,
            modelCount: models.length,
            activeModelCount: models.filter((m) => !m.ret).length,
            labCount: labs,
            globalGridTw: grid && grid.totalMW ? grid.totalMW / 1e6 : null,
            cityPowerMw:
                typeof PowerZone !== 'undefined' && PowerZone.getTotalSupply ? PowerZone.getTotalSupply() : null,
            version: this._detectVersion(),
            feeds: {
                cloud: models.length > 0,
                arena: typeof Bench !== 'undefined' && Bench.status && Bench.status.arenaText > 0,
                zeroeval: typeof Bench !== 'undefined' && Bench.status && Bench.status.zeModels > 0,
                rss: typeof API !== 'undefined' && Array.isArray(API.liveNews) && API.liveNews.length > 0,
            },
        };
    },

    _refreshTopbar() {
        let s = null;
        try {
            if (this.Data && typeof this.Data.getTopbarStats === 'function') {
                s = this.Data.getTopbarStats();
            }
        } catch (e) {
            /* fallback below */
        }
        if (!s) s = this._fallbackTopbarStats();

        // Update sim TPS measurement
        if (this._cityPaused) {
            const now = performance.now();
            if (!this._lastTpsAt) {
                this._lastTpsAt = now;
                this._simSteps = 0;
            }
            const dt = now - this._lastTpsAt;
            if (dt >= 1000) {
                this._tps = Math.round((this._simSteps * 1000) / dt);
                this._simSteps = 0;
                this._lastTpsAt = now;
            }
        }

        // AI INDEX
        const aiEl = document.getElementById('tm-kpi-ai-v');
        if (aiEl) {
            const aiTxt = typeof s.aiIndex === 'number' && s.aiIndex > 0 ? String(Math.round(s.aiIndex)) : '—';
            if (aiEl.textContent !== aiTxt) aiEl.textContent = aiTxt;
            if (typeof s.aiIndex === 'number' && s.aiIndex > 0) this.flashNum(aiEl, 'top_ai', s.aiIndex);
        }

        // K-SCALE
        const kEl = document.getElementById('tm-kpi-k-v');
        if (kEl) {
            const kTxt = typeof s.kScore === 'number' ? 'K ' + s.kScore.toFixed(3) : '—';
            if (kEl.textContent !== kTxt) kEl.textContent = kTxt;
            if (typeof s.kScore === 'number') this.flashNum(kEl, 'top_k', s.kScore);
        }

        // #1 ELO (also binds click directly to top model if available)
        const eloBox = document.getElementById('tm-kpi-elo');
        const eloEl = document.getElementById('tm-kpi-elo-v');
        if (eloEl) {
            const tm = s.topModel;
            const eloTxt = tm && typeof tm.elo === 'number' ? String(Math.round(tm.elo)) : '—';
            if (eloEl.textContent !== eloTxt) eloEl.textContent = eloTxt;
            if (tm && typeof tm.elo === 'number') this.flashNum(eloEl, 'top_elo', Math.round(tm.elo));
            if (eloBox && tm && tm.id) {
                eloBox.setAttribute('data-entity-kind', 'model');
                eloBox.setAttribute('data-entity-id', tm.id);
                eloBox.setAttribute(
                    'data-tip',
                    `<b>#1 Arena Leader</b><br>${this.esc(tm.name || tm.id)} · <b style="color:#4ff0ff">${Math.round(tm.elo)}</b><br>Click to inspect`
                );
            }
        }

        // MODELS / LABS
        const mEl = document.getElementById('tm-kpi-models-v');
        if (mEl) {
            const count = typeof s.modelCount === 'number' && s.modelCount > 0 ? s.modelCount : 0;
            const labs = typeof s.labCount === 'number' ? s.labCount : 0;
            const mTxt = count ? `${count.toLocaleString('en-US')} / ${labs}` : '—';
            if (mEl.textContent !== mTxt) mEl.textContent = mTxt;
            if (count) this.flashNum(mEl, 'top_models', count);
        }

        // GRID TW (or city MW)
        const gEl = document.getElementById('tm-kpi-grid-v');
        if (gEl) {
            let gTxt = '—';
            if (typeof s.globalGridTw === 'number' && s.globalGridTw > 0) {
                gTxt = s.globalGridTw.toFixed(2) + ' TW';
            } else if (typeof s.cityPowerMw === 'number' && s.cityPowerMw > 0) {
                gTxt = this.fmt.mw(s.cityPowerMw);
            }
            if (gEl.textContent !== gTxt) gEl.textContent = gTxt;
        }

        // Clean single UTC clock (HH:MM:SS — label already says UTC)
        const utcEl = document.getElementById('tm-kpi-utc-v');
        if (utcEl) {
            const nowUtc = new Date().toISOString().slice(11, 19);
            if (utcEl.textContent !== nowUtc) utcEl.textContent = nowUtc;
        }

        // Update <GO> prompt hint with live count once ready
        const goText = document.getElementById('tm-go-text');
        if (goText && s.modelCount > 0) {
            const label = `GO · search ${s.modelCount.toLocaleString('en-US')} models, ${s.labCount || 0} labs, world, commands…`;
            if (this.setSig(goText, 'go_ph', label)) goText.textContent = label;
        }

        // Update footer feed LEDs
        if (s.feeds) {
            const setLed = (id, on) => {
                const el = document.getElementById(id);
                if (el) el.classList.toggle('on', !!on);
            };
            setLed('tm-led-cloud', s.feeds.cloud);
            setLed('tm-led-arena', s.feeds.arena);
            setLed('tm-led-zeroeval', s.feeds.zeroeval);
            setLed('tm-led-rss', s.feeds.rss);
        }
    },

    _refreshFooter() {
        const verEl = document.getElementById('tm-footer-ver');
        if (!verEl) return;
        const ver = this._detectVersion();
        const tps = this._cityPaused ? this._tps : 60;
        const txt = (ver ? 'v' + ver : 'DECK') + (tps ? ` · ${tps}Hz` : '');
        if (verEl.textContent !== txt) verEl.textContent = txt;
    },

    _renderWatchbar() {
        const bar = document.getElementById('tm-watchbar');
        if (!bar) return;
        if (!this.watchlist.length) {
            bar.classList.add('is-empty');
            if (bar.innerHTML !== '') bar.innerHTML = '';
            return;
        }
        bar.classList.remove('is-empty');
        const itemsHtml = this.watchlist
            .map((w) => {
                const col = this.safeCol(w.color, '#4ff0ff');
                const snap = this._watchSnap(w.kind, w.id);
                let metric = '';
                if (snap) {
                    if (w.kind === 'lab') metric = (snap.count || 0) + 'm' + (snap.elo ? ' · ' + snap.elo : '');
                    else if (w.kind === 'model') metric = snap.elo ? 'ELO ' + snap.elo : snap.phase || '';
                    else if (w.kind === 'source') metric = this.fmt.mw(snap.mw);
                }
                return `<span class="tm-watch-pill tm-clickable" data-entity-kind="${this.esc(w.kind)}" data-entity-id="${this.esc(w.id)}" data-tip="${this._tipAttr('Inspect ' + this.esc(w.label))}">` +
                    `<span class="tm-swatch" style="background:${col}"></span>` +
                    `<span class="tm-watch-name">${this.esc(w.label)}</span>` +
                    (metric ? `<span class="tm-watch-metric">${this.esc(metric)}</span>` : '') +
                    `<button type="button" class="tm-watch-unpin" data-watch-kind="${this.esc(w.kind)}" data-watch-id="${this.esc(w.id)}" aria-label="Unpin ${this.esc(w.label)}">×</button>` +
                    `</span>`;
            })
            .join('');
        bar.innerHTML = `<span class="tm-watch-lbl">★ WATCH</span>${itemsHtml}`;
    },

    _refreshTicker() {
        const track = document.getElementById('tm-ticker-track');
        if (!track) return;
        let items = [];
        try {
            if (this.Data && typeof this.Data.getTickerItems === 'function') {
                items = this.Data.getTickerItems() || [];
            }
        } catch (e) {
            items = [];
        }
        if (!items.length) return;

        const sig =
            items.length +
            '|' +
            items
                .slice(0, 12)
                .map((it) => (it.tag || '') + ':' + (it.text || '').slice(0, 28) + ':' + (it.delta || ''))
                .join('|');
        if (!this.setSig(track, 'ticker', sig)) return;

        const renderRun = () =>
            items
                .map((it) => {
                    const col = this.safeCol(it.color, '#4ff0ff');
                    const ent = it.entity && it.entity.kind && it.entity.id;
                    const attrs = ent
                        ? ` data-entity-kind="${this.esc(it.entity.kind)}" data-entity-id="${this.esc(it.entity.id)}"`
                        : '';
                    const deltaStr = it.delta != null && it.delta !== '' ? String(it.delta) : '';
                    const deltaCls = deltaStr.startsWith('+')
                        ? 'tm-up'
                        : deltaStr.startsWith('-')
                          ? 'tm-down'
                          : 'tm-flat';
                    return `<span class="tm-ticker-item${ent ? ' tm-clickable' : ''}"${attrs}>` +
                        `<span class="tm-ticker-tag" style="color:${col};border-color:${col}">${this.esc(it.tag || 'LIVE')}</span>` +
                        `<span class="tm-ticker-text">${this.esc(it.text || '')}</span>` +
                        (deltaStr ? `<span class="tm-ticker-delta ${deltaCls}">${this.esc(deltaStr)}</span>` : '') +
                        `</span>`;
                })
                .join('');

        const run = renderRun();
        track.innerHTML = run + run;
        track.style.animationDuration = Math.max(42, items.length * 4.2) + 's';
    },

    // ═══════════════════════════════════════════════════════════════════════════════════════════
    // FLOATING TOOLTIP + IN-DECK TOASTS
    // ═══════════════════════════════════════════════════════════════════════════════════════════

    _showTip(html, x, y) {
        const el = this._tipEl || document.getElementById('tm-tooltip');
        if (!el) return;
        this._tipEl = el;
        el.innerHTML = html;
        el.style.display = 'block';
        this._tipVisible = true;
        el.style.left = '-9999px';
        el.style.top = '0px';
        const r = el.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let left = x + 14;
        let top = y + 16;
        if (left + r.width > vw - 10) left = x - r.width - 14;
        if (top + r.height > vh - 10) top = y - r.height - 14;
        if (left < 6) left = 6;
        if (top < 6) top = 6;
        el.style.left = left + 'px';
        el.style.top = top + 'px';
    },

    _hideTip() {
        if (!this._tipVisible) return;
        this._tipVisible = false;
        const el = this._tipEl || document.getElementById('tm-tooltip');
        if (el) el.style.display = 'none';
    },

    toast(msg, tone) {
        const host = document.getElementById('tm-toasts');
        if (!host) return;
        const t = tone === 'up' || tone === 'warn' || tone === 'alert' ? tone : 'info';
        const el = document.createElement('div');
        el.className = 'tm-toast tm-toast-' + t;
        el.innerHTML =
            `<span class="tm-toast-msg">${this.esc(msg)}</span>` +
            `<span class="tm-toast-x tm-clickable" role="button" tabindex="0" aria-label="Dismiss" style="margin-left:auto;color:var(--tm-ink-3);font-size:13px;line-height:1">×</span>`;
        const dismiss = () => {
            if (el._dismissed) return;
            el._dismissed = true;
            el.classList.add('tm-toast-out');
            setTimeout(() => {
                if (el.parentNode) el.parentNode.removeChild(el);
            }, 260);
        };
        const closeBtn = el.querySelector('.tm-toast-x');
        if (closeBtn) closeBtn.addEventListener('click', dismiss);
        host.appendChild(el);
        while (host.children.length > 5) host.removeChild(host.firstChild);
        setTimeout(dismiss, t === 'alert' ? 7000 : 4500);
    },
};

if (typeof window !== 'undefined') {
    window.Terminal = Terminal;
}
