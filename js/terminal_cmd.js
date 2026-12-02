/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   THE SINGULARITY DECK — <GO> Command Palette & Keyboard Shortcuts Reference
   Exclusive owner: cmd-inspector
   Attaches Terminal.Cmd = { init, open, close, isOpen, openHelp, closeHelp, isHelpOpen }
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */

(function () {
    'use strict';

    if (typeof Terminal === 'undefined') return;

    const CATEGORIES = [
        { id: 'ALL', label: 'ALL' },
        { id: 'MODELS', label: 'MODELS' },
        { id: 'LABS', label: 'LABS' },
        { id: 'WORLD', label: 'WORLD' },
        { id: 'INFRA', label: 'INFRA' },
        { id: 'CMDS', label: 'CMDS' },
    ];

    const KIND_TO_CAT = {
        model: 'MODELS',
        lab: 'LABS',
        country: 'WORLD',
        space: 'WORLD',
        case: 'WORLD',
        company: 'WORLD',
        source: 'INFRA',
        dc: 'INFRA',
        commodity: 'INFRA',
        cmd: 'CMDS',
    };

    const KIND_META = {
        cmd: { badge: 'CMD', color: '#ffd84a', boost: 55 },
        lab: { badge: 'LAB', color: '#4ff0ff', boost: 40 },
        model: { badge: 'MDL', color: '#a78bfa', boost: 10 },
        country: { badge: 'GOV', color: '#60a5fa', boost: 30 },
        source: { badge: 'PWR', color: '#ffd84a', boost: 30 },
        dc: { badge: 'DC', color: '#4ff0ff', boost: 24 },
        space: { badge: 'SPC', color: '#ff4fd8', boost: 26 },
        commodity: { badge: 'MKT', color: '#4ade80', boost: 22 },
        company: { badge: 'ORG', color: '#fbbf24', boost: 22 },
        case: { badge: 'LAW', color: '#ff4a5e', boost: 26 },
    };

    const MAX_RENDERED = 50;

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

    function fmtCount(n) {
        if (Terminal && Terminal.fmt && typeof Terminal.fmt.num === 'function') return Terminal.fmt.num(n);
        return Number(n || 0).toLocaleString();
    }

    function runBuiltinCommand(cmdId) {
        const key = String(cmdId || '')
            .toLowerCase()
            .replace(/^cmd[_:-]?/, '')
            .replace(/[\s_-]+/g, '');
        switch (key) {
            case 'command':
            case 'overview':
            case 'home':
            case 'cockpit':
                if (Terminal.switchView) Terminal.switchView('command');
                return true;
            case 'frontier':
            case 'benchmarks':
            case 'bench':
            case 'leaderboard':
                if (Terminal.switchView) Terminal.switchView('frontier');
                return true;
            case 'markets':
            case 'market':
            case 'capital':
            case 'vc':
                if (Terminal.switchView) Terminal.switchView('markets');
                return true;
            case 'infra':
            case 'infrastructure':
            case 'power':
            case 'compute':
                if (Terminal.switchView) Terminal.switchView('infra');
                return true;
            case 'world':
            case 'policy':
            case 'space':
            case 'governance':
                if (Terminal.switchView) Terminal.switchView('world');
                return true;
            case 'research':
            case 'arxiv':
            case 'papers':
            case 'wire':
                if (Terminal.switchView) Terminal.switchView('research');
                return true;
            case 'city':
            case 'exit':
            case 'close':
            case 'street':
                if (Terminal.close) Terminal.close();
                return true;
            case 'newspaper':
            case 'times':
            case 'press':
                if (typeof Newspaper !== 'undefined' && typeof Newspaper.open === 'function') {
                    Newspaper.open();
                } else if (Terminal.toast) {
                    Terminal.toast('Singularity City Times unavailable', 'warn');
                }
                return true;
            case 'analyst':
            case 'ask':
                if (typeof UI !== 'undefined' && typeof UI.showAnalyst === 'function') {
                    UI.showAnalyst();
                } else if (Terminal.toast) {
                    Terminal.toast('AI Analyst unavailable', 'warn');
                }
                return true;
            case 'scan':
            case 'refresh':
            case 'sync':
                if (typeof API !== 'undefined' && typeof API.doScan === 'function') {
                    API.doScan();
                    if (Terminal.toast) Terminal.toast('Live intelligence scan triggered', 'info');
                } else if (Terminal.requestRefresh) {
                    Terminal.requestRefresh();
                    if (Terminal.toast) Terminal.toast('Deck telemetry refreshed', 'info');
                }
                return true;
            case 'music':
            case 'audio':
            case 'sound':
            case 'mute':
                if (typeof SND !== 'undefined' && typeof SND.toggleMusic === 'function') {
                    SND.toggleMusic();
                    if (Terminal.requestRefresh) Terminal.requestRefresh();
                } else if (Terminal.toast) {
                    Terminal.toast('Audio controller unavailable', 'warn');
                }
                return true;
            case 'settings':
            case 'config':
            case 'prefs':
                if (typeof UI !== 'undefined' && typeof UI.showSettings === 'function') {
                    UI.showSettings();
                } else if (Terminal.toast) {
                    Terminal.toast('Settings panel unavailable', 'warn');
                }
                return true;
            case 'holomap':
            case 'galaxy':
            case 'macro':
            case '3d':
                if (Terminal.close) Terminal.close();
                if (typeof G !== 'undefined' && typeof G.toggleMacro === 'function') {
                    if (G.viewMode !== 'macro') G.toggleMacro();
                } else if (typeof Holomap !== 'undefined' && typeof Holomap.show === 'function') {
                    Holomap.show();
                }
                return true;
            case 'firstperson':
            case 'fp':
            case 'walk':
                window.location.href = '/first-person/index.html';
                return true;
            case 'help':
            case 'shortcuts':
            case 'keys':
                Terminal.Cmd.openHelp();
                return true;
            default:
                return false;
        }
    }

    function getBuiltinCommands() {
        return [
            {
                kind: 'cmd',
                id: 'cmd_command',
                title: 'COMMAND',
                subtitle: 'Switch to [1] Command Deck cockpit — labs, AI Index, Kardashev, wire',
                badge: 'VIEW · 1',
                color: '#4ff0ff',
                keywords: 'command deck overview cockpit home 1 workspace',
                action: () => runBuiltinCommand('command'),
            },
            {
                kind: 'cmd',
                id: 'cmd_frontier',
                title: 'FRONTIER',
                subtitle: 'Switch to [2] Frontier & Benchmarks — 28 exams, ROI scatter, compare',
                badge: 'VIEW · 2',
                color: '#ff4fd8',
                keywords: 'frontier benchmarks elo arena zeroeval roi scatter compare 2 workspace',
                action: () => runBuiltinCommand('frontier'),
            },
            {
                kind: 'cmd',
                id: 'cmd_markets',
                title: 'MARKETS',
                subtitle: 'Switch to [3] Markets & Capital — valuations, VC, stocks, crypto, port',
                badge: 'VIEW · 3',
                color: '#4ade80',
                keywords: 'markets capital vc funding valuation stocks crypto commodities deals 3 workspace',
                action: () => runBuiltinCommand('markets'),
            },
            {
                kind: 'cmd',
                id: 'cmd_infra',
                title: 'INFRA',
                subtitle: 'Switch to [4] Infrastructure — live power grid, DCs, silicon, backbone',
                badge: 'VIEW · 4',
                color: '#ffd84a',
                keywords: 'infra infrastructure power grid global plants compute datacenter fab supply backbone 4',
                action: () => runBuiltinCommand('infra'),
            },
            {
                kind: 'cmd',
                id: 'cmd_world',
                title: 'WORLD',
                subtitle: 'Switch to [5] World — embassies, AI court, space launches, safety, bio',
                badge: 'VIEW · 5',
                color: '#a78bfa',
                keywords: 'world embassy policy court jail detention space launches alignment robotics longevity agents 5',
                action: () => runBuiltinCommand('world'),
            },
            {
                kind: 'cmd',
                id: 'cmd_research',
                title: 'RESEARCH',
                subtitle: 'Switch to [6] Research — arXiv papers, conferences, 14d archive, founders',
                badge: 'VIEW · 6',
                color: '#4ff0ff',
                keywords: 'research arxiv papers conferences events cloud archive founders quests portals 6',
                action: () => runBuiltinCommand('research'),
            },
            {
                kind: 'cmd',
                id: 'cmd_city',
                title: 'CITY',
                subtitle: 'Return to 2D Singularity City pixel street view [D]',
                badge: 'ACT · D',
                color: '#4ade80',
                keywords: 'city exit street view 2d game return close terminal d',
                action: () => runBuiltinCommand('city'),
            },
            {
                kind: 'cmd',
                id: 'cmd_newspaper',
                title: 'NEWSPAPER',
                subtitle: 'Open Singularity City Times — Daily, Weekly & Archive editions',
                badge: 'TOOL',
                color: '#ffd84a',
                keywords: 'newspaper times press daily weekly archive edition pdf news',
                action: () => runBuiltinCommand('newspaper'),
            },
            {
                kind: 'cmd',
                id: 'cmd_analyst',
                title: 'ANALYST',
                subtitle: 'Open AI Analyst intelligence query modal',
                badge: 'TOOL',
                color: '#ff4fd8',
                keywords: 'analyst ai ask query chat intelligence briefing',
                action: () => runBuiltinCommand('analyst'),
            },
            {
                kind: 'cmd',
                id: 'cmd_scan',
                title: 'SCAN',
                subtitle: 'Trigger live cloud & benchmark telemetry scan now',
                badge: 'SYNC',
                color: '#4ff0ff',
                keywords: 'scan refresh sync update fetch live telemetry',
                action: () => runBuiltinCommand('scan'),
            },
            {
                kind: 'cmd',
                id: 'cmd_music',
                title: 'MUSIC',
                subtitle: 'Toggle Singularity City soundtrack audio playback',
                badge: 'AUDIO',
                color: '#a78bfa',
                keywords: 'music audio sound soundtrack mute unmute play pause',
                action: () => runBuiltinCommand('music'),
            },
            {
                kind: 'cmd',
                id: 'cmd_settings',
                title: 'SETTINGS',
                subtitle: 'Open Singularity City settings & preferences',
                badge: 'CONFIG',
                color: '#cfc8e8',
                keywords: 'settings preferences options configuration audio display',
                action: () => runBuiltinCommand('settings'),
            },
            {
                kind: 'cmd',
                id: 'cmd_holomap',
                title: 'HOLOMAP',
                subtitle: 'Exit Deck and launch 3D Galaxy Holomap visualization',
                badge: '3D MAP',
                color: '#ff4fd8',
                keywords: 'holomap 3d galaxy macro view stars map',
                action: () => runBuiltinCommand('holomap'),
            },
            {
                kind: 'cmd',
                id: 'cmd_first_person',
                title: 'FIRST PERSON',
                subtitle: 'Enter 3D First-Person Singularity City (/first-person/)',
                badge: 'PORTAL',
                color: '#4ade80',
                keywords: 'first person fp 3d walk explore street portal',
                action: () => runBuiltinCommand('firstperson'),
            },
            {
                kind: 'cmd',
                id: 'cmd_help',
                title: 'HELP',
                subtitle: 'Open Keyboard Shortcuts & Terminal Deck reference [?]',
                badge: 'KEY · ?',
                color: '#ffd84a',
                keywords: 'help shortcuts hotkeys keys manual guide cheat sheet ?',
                action: () => runBuiltinCommand('help'),
            },
        ];
    }

    // Defensive fallback corpus if Terminal.Data is unavailable at call time
    function buildFallbackCorpus() {
        const items = [];
        try {
            if (typeof LABS !== 'undefined' && LABS) {
                Object.keys(LABS).forEach((id) => {
                    const lab = LABS[id];
                    if (!lab) return;
                    items.push({
                        kind: 'lab',
                        id: id,
                        title: lab.name || id,
                        subtitle: (lab.region ? String(lab.region).toUpperCase() + ' · ' : '') + 'AI Lab',
                        badge: 'LAB',
                        color: lab.color || '#4ff0ff',
                        keywords: [id, lab.name, lab.region, lab.ticker].filter(Boolean).join(' '),
                    });
                });
            }
            if (typeof G !== 'undefined' && Array.isArray(G.models)) {
                G.models.forEach((m) => {
                    if (!m || !m.id) return;
                    const lab = typeof LABS !== 'undefined' && LABS && LABS[m.lab] ? LABS[m.lab] : null;
                    items.push({
                        kind: 'model',
                        id: m.id,
                        title: m.name || m.id,
                        subtitle: (lab ? lab.name : m.lab || 'Model') + (m.phase ? ' · ' + m.phase : ''),
                        badge: 'MDL',
                        color: (lab && lab.color) || '#a78bfa',
                        keywords: [m.id, m.name, m.lab, lab && lab.name, m.phase].filter(Boolean).join(' '),
                    });
                });
            }
            if (typeof PowerZone !== 'undefined' && Array.isArray(PowerZone.SOURCES)) {
                PowerZone.SOURCES.forEach((s) => {
                    if (!s || !s.id) return;
                    items.push({
                        kind: 'source',
                        id: s.id,
                        title: s.name || s.id,
                        subtitle: (s.mw || 0) + ' MW · ' + (s.type || 'power'),
                        badge: 'PWR',
                        color: '#ffd84a',
                        keywords: [s.id, s.name, s.type, s.operator, s.offtaker].filter(Boolean).join(' '),
                    });
                });
            }
            if (typeof DC_FACILITIES !== 'undefined' && Array.isArray(DC_FACILITIES)) {
                DC_FACILITIES.forEach((d) => {
                    if (!d || !d.id) return;
                    items.push({
                        kind: 'dc',
                        id: d.id,
                        title: d.name || d.id,
                        subtitle: (d.location || '') + (d.power_mw ? ' · ' + d.power_mw + ' MW' : ''),
                        badge: d.type === 'fab' ? 'FAB' : 'DC',
                        color: d.color || '#4ff0ff',
                        keywords: [d.id, d.name, d.operator, d.location, d.gpus].filter(Boolean).join(' '),
                    });
                });
            }
            if (typeof EmbassyRow !== 'undefined' && Array.isArray(EmbassyRow.BLDS)) {
                EmbassyRow.BLDS.forEach((b) => {
                    if (!b || !b.country) return;
                    const code = String(b.country).toLowerCase();
                    items.push({
                        kind: 'country',
                        id: code,
                        title: b.name || code.toUpperCase(),
                        subtitle: b.regulator || b.framework || 'Policy Desk',
                        badge: 'GOV',
                        color:
                            typeof b.accent === 'number'
                                ? '#' + b.accent.toString(16).padStart(6, '0')
                                : '#60a5fa',
                        keywords: [code, b.name, b.regulator, b.framework].filter(Boolean).join(' '),
                    });
                });
            }
        } catch (e) {}
        return items;
    }

    function normalizeCorpusItem(raw, modelRank, labRank) {
        if (!raw || typeof raw !== 'object') return null;
        const kind = String(raw.kind || 'cmd').toLowerCase();
        const id = raw.id != null ? String(raw.id) : '';
        const title = String(raw.title || raw.name || id || '').trim();
        if (!title) return null;
        const meta = KIND_META[kind] || { badge: kind.toUpperCase().slice(0, 4), color: '#4ff0ff', boost: 0 };
        const subtitle = String(raw.subtitle || raw.sub || '');
        const keywords = String(raw.keywords || '');

        let elo = typeof raw.elo === 'number' && isFinite(raw.elo) ? raw.elo : 0;
        let cityScore = typeof raw.cityScore === 'number' && isFinite(raw.cityScore) ? raw.cityScore : 0;
        if (kind === 'model') {
            if (!elo && subtitle) {
                const em = subtitle.match(/\bELO\s+(\d{3,4})\b/i);
                if (em) elo = parseInt(em[1], 10) || 0;
            }
            if (!cityScore && subtitle) {
                const im = subtitle.match(/\bIDX\s+(\d+(?:\.\d+)?)\b/i);
                if (im) cityScore = parseFloat(im[1]) || 0;
            }
        }
        const rankBoost = typeof raw.rankBoost === 'number' && isFinite(raw.rankBoost) ? raw.rankBoost : 0;

        return {
            kind: kind,
            id: id,
            title: title,
            subtitle: subtitle,
            badge: String(raw.badge || meta.badge),
            color: safeCol(raw.color, meta.color),
            keywords: keywords,
            action: raw.action || null,
            cat: KIND_TO_CAT[kind] || 'ALL',
            elo: elo,
            cityScore: cityScore,
            rankBoost: rankBoost,
            _modelRank: kind === 'model' ? modelRank : -1,
            _labRank: kind === 'lab' ? labRank : -1,
            _tLow: title.toLowerCase(),
            _idLow: id.toLowerCase(),
            _subLow: subtitle.toLowerCase(),
            _kwLow: keywords.toLowerCase(),
            _words: title.toLowerCase().split(/[\s/_.-]+/).filter(Boolean),
        };
    }

    function scoreField(q, text, words) {
        if (!text || !q) return 0;
        if (text === q) return 1200;
        if (text.startsWith(q)) return 900 - Math.min(24, (text.length - q.length) * 0.5);
        if (words) {
            for (let i = 0; i < words.length; i++) {
                if (words[i].startsWith(q)) {
                    return 720 - i * 12 - Math.min(28, text.length * 0.25);
                }
            }
        }
        const idx = text.indexOf(q);
        if (idx >= 0) {
            return 520 - Math.min(120, idx * 2.5) - Math.min(24, text.length * 0.2);
        }
        // Ordered fuzzy subsequence with consecutive + word-boundary bonuses
        if (q.length >= 2) {
            let qi = 0;
            let streak = 0;
            let bonus = 0;
            let firstHit = -1;
            let lastHit = -1;
            for (let ci = 0; ci < text.length && qi < q.length; ci++) {
                if (text[ci] === q[qi]) {
                    if (firstHit === -1) firstHit = ci;
                    if (lastHit === ci - 1) {
                        streak++;
                        bonus += 22 * Math.min(streak, 4);
                    } else {
                        streak = 0;
                    }
                    if (ci === 0 || /[\s/_.-]/.test(text[ci - 1])) bonus += 28;
                    lastHit = ci;
                    qi++;
                }
            }
            if (qi === q.length) {
                const span = lastHit - firstHit + 1;
                const density = (q.length / Math.max(span, 1)) * 120;
                return Math.max(80, 220 + bonus + density - Math.min(30, text.length * 0.25));
            }
        }
        return 0;
    }

    function scoreToken(token, item) {
        const sTitle = scoreField(token, item._tLow, item._words);
        const sId = item._idLow && item._idLow !== item._tLow ? scoreField(token, item._idLow, null) * 0.88 : 0;
        const sSub = item._subLow ? scoreField(token, item._subLow, null) * 0.45 : 0;
        const sKw = item._kwLow ? scoreField(token, item._kwLow, null) * 0.38 : 0;
        const sKind = item.kind === token || item.badge.toLowerCase() === token ? 320 : 0;
        const best = Math.max(sTitle, sId, sSub, sKw, sKind);
        return { score: best, inTitle: sTitle >= sSub && sTitle >= sKw && sTitle > 0 };
    }

    function highlightMatch(text, tokens) {
        const raw = String(text || '');
        if (!tokens || !tokens.length || !raw) return esc(raw);
        const low = raw.toLowerCase();
        // Find best single contiguous substring match among query tokens
        let bestIdx = -1;
        let bestLen = 0;
        for (let i = 0; i < tokens.length; i++) {
            const tk = tokens[i];
            if (!tk || tk.length < 1) continue;
            const p = low.indexOf(tk);
            if (p >= 0 && tk.length > bestLen) {
                bestIdx = p;
                bestLen = tk.length;
            }
        }
        if (bestIdx >= 0 && bestLen > 0) {
            return (
                esc(raw.slice(0, bestIdx)) +
                '<mark class="tm-hl">' +
                esc(raw.slice(bestIdx, bestIdx + bestLen)) +
                '</mark>' +
                esc(raw.slice(bestIdx + bestLen))
            );
        }
        return esc(raw);
    }

    function parsePrefix(rawQuery) {
        const trimmed = String(rawQuery || '').trimStart();
        if (trimmed.startsWith('>')) {
            return { forcedCat: 'CMDS', prefixLabel: '>', cleanQuery: trimmed.slice(1).trim() };
        }
        const m = trimmed.match(/^(lab|labs|l|m|model|models|w|world|i|infra|pwr|dc|cmd|cmds):\s*(.*)$/i);
        if (m) {
            const tag = m[1].toLowerCase();
            let cat = 'ALL';
            if (tag === 'lab' || tag === 'labs' || tag === 'l') cat = 'LABS';
            else if (tag === 'm' || tag === 'model' || tag === 'models') cat = 'MODELS';
            else if (tag === 'w' || tag === 'world') cat = 'WORLD';
            else if (tag === 'i' || tag === 'infra' || tag === 'pwr' || tag === 'dc') cat = 'INFRA';
            else if (tag === 'cmd' || tag === 'cmds') cat = 'CMDS';
            return { forcedCat: cat, prefixLabel: tag + ':', cleanQuery: m[2].trim() };
        }
        return { forcedCat: null, prefixLabel: null, cleanQuery: trimmed.trim() };
    }

    Terminal.Cmd = {
        _open: false,
        _helpOpen: false,
        _mounted: false,
        _globalBound: false,
        _corpus: [],
        _results: [],
        _totalMatches: 0,
        _selected: 0,
        _activeCat: 'ALL',
        _lastQuery: '',
        _els: {},

        init() {
            this._ensureMounted();
            if (!this._globalBound) {
                this._globalBound = true;
                window.addEventListener('keydown', (e) => {
                    if (e.defaultPrevented || !Terminal.isOpen) return;
                    if (this._helpOpen && e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        this.closeHelp();
                        return;
                    }
                    if (!this._open) return;
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        this.close();
                        return;
                    }
                    if (document.activeElement !== this._els.input) {
                        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === 'Tab') {
                            this._handlePaletteKey(e);
                        }
                    }
                });
            }
        },

        _getShell() {
            return document.getElementById('terminal-shell') || document;
        },

        _ensureMounted() {
            const root = this._getShell();
            const palBackdrop = root.querySelector('.tm-palette-backdrop');
            const palBox = root.querySelector('.tm-palette');
            const helpBackdrop = root.querySelector('.tm-help-backdrop');
            const helpBox = root.querySelector('.tm-help');

            this._els.palBackdrop = palBackdrop;
            this._els.palBox = palBox;
            this._els.helpBackdrop = helpBackdrop;
            this._els.helpBox = helpBox;

            if (palBox && !palBox.dataset.tmCmdBound) {
                palBox.dataset.tmCmdBound = '1';
                palBox.setAttribute('role', 'dialog');
                palBox.setAttribute('aria-modal', 'true');
                palBox.setAttribute('aria-label', 'Singularity Deck Command Palette');
                palBox.innerHTML =
                    '<div class="tm-palette-head">' +
                    '  <span class="tm-palette-prompt" aria-hidden="true">&gt;</span>' +
                    '  <input type="text" class="tm-palette-input" placeholder="Search 1,186+ models, labs, power, space, cases, or >commands..." autocomplete="off" spellcheck="false" aria-label="Command palette search" />' +
                    '  <span class="tm-palette-count" data-pal-count>0 indexed</span>' +
                    '  <button type="button" class="tm-btn tm-btn-sm tm-btn-icon" data-pal-close title="Close (Esc)">✕</button>' +
                    '</div>' +
                    '<div class="tm-palette-cats tm-chips" role="tablist" aria-label="Search categories">' +
                    CATEGORIES.map(
                        (c) =>
                            '<button type="button" class="tm-chip' +
                            (c.id === 'ALL' ? ' active' : '') +
                            '" data-pal-cat="' +
                            c.id +
                            '" role="tab">' +
                            c.label +
                            '</button>'
                    ).join('') +
                    '</div>' +
                    '<div class="tm-palette-list" role="listbox"></div>' +
                    '<div class="tm-palette-foot">' +
                    '  <span><kbd class="tm-keycap">↑↓</kbd> move</span>' +
                    '  <span><kbd class="tm-keycap">↵</kbd> open</span>' +
                    '  <span><kbd class="tm-keycap">Tab</kbd> category</span>' +
                    '  <span><kbd class="tm-keycap">&gt;</kbd> cmds</span>' +
                    '  <span><kbd class="tm-keycap">m:</kbd> models</span>' +
                    '  <span><kbd class="tm-keycap">lab:</kbd> labs</span>' +
                    '  <span><kbd class="tm-keycap">Esc</kbd> close</span>' +
                    '</div>';

                this._els.input = palBox.querySelector('.tm-palette-input');
                this._els.cats = palBox.querySelector('.tm-palette-cats');
                this._els.list = palBox.querySelector('.tm-palette-list');
                this._els.count = palBox.querySelector('[data-pal-count]');

                this._els.input.addEventListener('input', () => {
                    this._updateResults(this._els.input.value);
                });

                this._els.input.addEventListener('keydown', (e) => this._handlePaletteKey(e));

                palBox.addEventListener('click', (e) => {
                    const closeBtn = e.target.closest('[data-pal-close]');
                    if (closeBtn) {
                        this.close();
                        return;
                    }
                    const catBtn = e.target.closest('[data-pal-cat]');
                    if (catBtn) {
                        this._setCategory(catBtn.getAttribute('data-pal-cat'));
                        if (this._els.input) this._els.input.focus();
                        return;
                    }
                    const row = e.target.closest('.tm-palette-row[data-pal-idx]');
                    if (row) {
                        const idx = parseInt(row.getAttribute('data-pal-idx'), 10);
                        if (!isNaN(idx) && this._results[idx]) {
                            this._executeItem(this._results[idx]);
                        }
                    }
                });

                this._els.list.addEventListener('mousemove', (e) => {
                    const row = e.target.closest('.tm-palette-row[data-pal-idx]');
                    if (!row) return;
                    const idx = parseInt(row.getAttribute('data-pal-idx'), 10);
                    if (!isNaN(idx) && idx !== this._selected && idx >= 0 && idx < this._results.length) {
                        this._setSelected(idx, false);
                    }
                });
            } else if (palBox) {
                this._els.input = palBox.querySelector('.tm-palette-input');
                this._els.cats = palBox.querySelector('.tm-palette-cats');
                this._els.list = palBox.querySelector('.tm-palette-list');
                this._els.count = palBox.querySelector('[data-pal-count]');
            }

            if (palBackdrop && !palBackdrop.dataset.tmCmdBound) {
                palBackdrop.dataset.tmCmdBound = '1';
                palBackdrop.addEventListener('click', (e) => {
                    if (e.target === palBackdrop) this.close();
                });
            }

            if (helpBox && !helpBox.dataset.tmHelpBound) {
                helpBox.dataset.tmHelpBound = '1';
                helpBox.setAttribute('role', 'dialog');
                helpBox.setAttribute('aria-modal', 'true');
                helpBox.setAttribute('aria-label', 'Keyboard Shortcuts and Deck Guide');
                helpBox.innerHTML = this._buildHelpHTML();
                helpBox.addEventListener('click', (e) => {
                    if (e.target.closest('[data-help-close]')) {
                        this.closeHelp();
                        return;
                    }
                    const jumpBtn = e.target.closest('[data-help-view]');
                    if (jumpBtn) {
                        const vid = jumpBtn.getAttribute('data-help-view');
                        this.closeHelp();
                        if (Terminal.switchView && vid) Terminal.switchView(vid);
                        return;
                    }
                    if (e.target.closest('[data-help-open-go]')) {
                        this.closeHelp();
                        this.open('');
                    }
                });
            }

            if (helpBackdrop && !helpBackdrop.dataset.tmHelpBound) {
                helpBackdrop.dataset.tmHelpBound = '1';
                helpBackdrop.addEventListener('click', (e) => {
                    if (e.target === helpBackdrop) this.closeHelp();
                });
            }

            this._mounted = true;
        },

        _loadCorpus() {
            const raw = [];
            try {
                if (Terminal.Data && typeof Terminal.Data.getSearchCorpus === 'function') {
                    const list = Terminal.Data.getSearchCorpus();
                    if (Array.isArray(list)) {
                        for (let i = 0; i < list.length; i++) raw.push(list[i]);
                    }
                }
            } catch (e) {}

            if (!raw.length) {
                const fb = buildFallbackCorpus();
                for (let i = 0; i < fb.length; i++) raw.push(fb[i]);
            }

            const seen = new Set();
            const seenCmdTitles = new Set();
            const out = [];
            let modelRank = 0;
            let labRank = 0;

            const addItem = (entry) => {
                const norm = normalizeCorpusItem(entry, modelRank, labRank);
                if (!norm) return;
                const dedupKey = norm.kind + ':' + (norm._idLow || norm._tLow);
                if (seen.has(dedupKey)) return;
                if (norm.kind === 'cmd' && seenCmdTitles.has(norm._tLow)) return;
                seen.add(dedupKey);
                if (norm.kind === 'cmd') seenCmdTitles.add(norm._tLow);
                if (norm.kind === 'model') modelRank++;
                else if (norm.kind === 'lab') labRank++;
                out.push(norm);
            };

            // Add data-layer corpus first, preserving order (e.g., models pre-sorted by frontier/ELO)
            for (let i = 0; i < raw.length; i++) addItem(raw[i]);

            // Ensure ALL 15 canonical terminal commands exist
            const builtins = getBuiltinCommands();
            for (let i = 0; i < builtins.length; i++) addItem(builtins[i]);

            this._corpus = out;
        },

        open(initialQuery) {
            this._ensureMounted();
            if (this._helpOpen) this.closeHelp();
            this._loadCorpus();
            this._activeCat = 'ALL';
            this._open = true;

            const q = typeof initialQuery === 'string' ? initialQuery : '';
            if (this._els.input) {
                this._els.input.value = q;
            }
            this._syncCatButtons(null);
            this._updateResults(q);

            if (this._els.palBackdrop) {
                this._els.palBackdrop.classList.add('open');
                this._els.palBackdrop.setAttribute('aria-hidden', 'false');
            }
            if (this._els.palBox) {
                this._els.palBox.classList.add('open');
                this._els.palBox.setAttribute('aria-hidden', 'false');
            }

            const inputEl = this._els.input;
            if (inputEl) {
                requestAnimationFrame(() => {
                    try {
                        inputEl.focus();
                        if (q) {
                            inputEl.setSelectionRange(q.length, q.length);
                        }
                    } catch (e) {}
                });
            }
        },

        close() {
            if (!this._open && !this._mounted) return;
            this._open = false;
            if (this._els.palBackdrop) {
                this._els.palBackdrop.classList.remove('open');
                this._els.palBackdrop.setAttribute('aria-hidden', 'true');
            }
            if (this._els.palBox) {
                this._els.palBox.classList.remove('open');
                this._els.palBox.setAttribute('aria-hidden', 'true');
            }
            if (this._els.input) {
                try {
                    this._els.input.blur();
                } catch (e) {}
            }
        },

        isOpen() {
            return !!this._open;
        },

        openHelp() {
            this._ensureMounted();
            if (this._open) this.close();
            this._helpOpen = true;
            if (this._els.helpBackdrop) {
                this._els.helpBackdrop.classList.add('open');
                this._els.helpBackdrop.setAttribute('aria-hidden', 'false');
            }
            if (this._els.helpBox) {
                this._els.helpBox.classList.add('open');
                this._els.helpBox.setAttribute('aria-hidden', 'false');
            }
        },

        closeHelp() {
            if (!this._helpOpen && !this._mounted) return;
            this._helpOpen = false;
            if (this._els.helpBackdrop) {
                this._els.helpBackdrop.classList.remove('open');
                this._els.helpBackdrop.setAttribute('aria-hidden', 'true');
            }
            if (this._els.helpBox) {
                this._els.helpBox.classList.remove('open');
                this._els.helpBox.setAttribute('aria-hidden', 'true');
            }
        },

        isHelpOpen() {
            return !!this._helpOpen;
        },

        _setCategory(catId) {
            if (!CATEGORIES.some((c) => c.id === catId)) return;
            this._activeCat = catId;
            // If user had typed a quick prefix like `>` or `m:`, strip it when manually switching chips
            if (this._els.input) {
                const parsed = parsePrefix(this._els.input.value);
                if (parsed.forcedCat && parsed.forcedCat !== catId) {
                    this._els.input.value = parsed.cleanQuery;
                }
            }
            this._syncCatButtons(null);
            this._updateResults(this._els.input ? this._els.input.value : '');
        },

        _cycleCategory(dir) {
            const effective = this._getEffectiveCat(this._els.input ? this._els.input.value : '');
            const idx = CATEGORIES.findIndex((c) => c.id === effective);
            const next = (idx + dir + CATEGORIES.length) % CATEGORIES.length;
            this._setCategory(CATEGORIES[next].id);
        },

        _getEffectiveCat(rawQuery) {
            const parsed = parsePrefix(rawQuery);
            return parsed.forcedCat || this._activeCat || 'ALL';
        },

        _syncCatButtons(forcedCat) {
            if (!this._els.cats) return;
            const active = forcedCat || this._activeCat || 'ALL';
            const btns = this._els.cats.querySelectorAll('[data-pal-cat]');
            for (let i = 0; i < btns.length; i++) {
                const isAct = btns[i].getAttribute('data-pal-cat') === active;
                btns[i].classList.toggle('active', isAct);
                btns[i].setAttribute('aria-selected', isAct ? 'true' : 'false');
            }
        },

        _handlePaletteKey(e) {
            const len = this._results.length;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (len) this._setSelected((this._selected + 1) % len, true);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (len) this._setSelected((this._selected - 1 + len) % len, true);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (len && this._results[this._selected]) {
                    this._executeItem(this._results[this._selected]);
                }
            } else if (e.key === 'Tab') {
                e.preventDefault();
                this._cycleCategory(e.shiftKey ? -1 : 1);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                this.close();
            }
        },

        _updateResults(rawQuery) {
            this._lastQuery = String(rawQuery || '');
            const parsed = parsePrefix(this._lastQuery);
            const cat = parsed.forcedCat || this._activeCat || 'ALL';
            const clean = parsed.cleanQuery;
            this._syncCatButtons(parsed.forcedCat);

            const corpus = this._corpus;
            const totalIndexed = corpus.length;
            let results = [];
            let sections = null;
            let tokens = [];

            if (!clean) {
                if (cat === 'ALL') {
                    // Curated empty-query "Quick Actions & Top Frontier" defaults
                    const quickCmdNames = ['FRONTIER', 'MARKETS', 'INFRA', 'WORLD', 'RESEARCH', 'NEWSPAPER', 'ANALYST', 'CITY'];
                    const cmds = [];
                    for (let i = 0; i < quickCmdNames.length; i++) {
                        const hit = corpus.find((it) => it.kind === 'cmd' && it.title.toUpperCase() === quickCmdNames[i]);
                        if (hit) cmds.push(hit);
                    }
                    const topModels = corpus.filter((it) => it.kind === 'model').slice(0, 6);
                    const topLabs = corpus.filter((it) => it.kind === 'lab').slice(0, 4);
                    const pwrSources = corpus.filter((it) => it.kind === 'source').slice(0, 3);

                    sections = [];
                    if (cmds.length) sections.push({ label: 'QUICK ACTIONS', items: cmds });
                    if (topModels.length) sections.push({ label: 'TOP FRONTIER MODELS', items: topModels });
                    if (topLabs.length) sections.push({ label: 'LEADING AI LABS', items: topLabs });
                    if (pwrSources.length) sections.push({ label: 'LIVE POWER GRID', items: pwrSources });

                    for (let i = 0; i < sections.length; i++) {
                        for (let j = 0; j < sections[i].items.length; j++) {
                            results.push(sections[i].items[j]);
                        }
                    }
                    this._totalMatches = totalIndexed;
                } else {
                    const filtered = corpus.filter((it) => it.cat === cat);
                    this._totalMatches = filtered.length;
                    results = filtered.slice(0, MAX_RENDERED);
                }
            } else {
                tokens = clean
                    .toLowerCase()
                    .split(/\s+/)
                    .filter(Boolean);
                const scored = [];
                const fullPhrase = clean.toLowerCase();
                for (let i = 0; i < corpus.length; i++) {
                    const item = corpus[i];
                    if (cat !== 'ALL' && item.cat !== cat) continue;
                    let total = 0;
                    let matchedAll = true;
                    let anyTitleHit = false;
                    for (let t = 0; t < tokens.length; t++) {
                        const hit = scoreToken(tokens[t], item);
                        if (hit.score <= 0) {
                            matchedAll = false;
                            break;
                        }
                        total += hit.score;
                        if (hit.inTitle) anyTitleHit = true;
                    }
                    if (!matchedAll) continue;
                    const meta = KIND_META[item.kind];
                    const boost = meta ? meta.boost : 0;
                    // Extra boost when full phrase matches title cleanly
                    const phraseBonus = item._tLow === fullPhrase ? 450 : item._tLow.startsWith(fullPhrase) ? 180 : 0;

                    // Frontier prominence tie-breaker so current flagships rank above legacy models
                    let prominence = 0;
                    if (item.kind === 'model') {
                        const eloBonus = item.elo > 0 ? Math.max(0, Math.min(220, (item.elo - 1100) * 0.5)) : 0;
                        const idxBonus = item.cityScore > 0 ? Math.max(0, Math.min(140, item.cityScore * 1.4)) : 0;
                        const rankBonus =
                            item.rankBoost > 0
                                ? Math.min(120, item.rankBoost)
                                : item._modelRank >= 0
                                  ? Math.max(0, 90 - item._modelRank * 0.45)
                                  : 0;
                        prominence = (eloBonus + idxBonus + rankBonus) * (anyTitleHit ? 1 : 0.35);
                    } else if (item.kind === 'lab' && item._labRank >= 0) {
                        prominence = Math.max(0, 45 - item._labRank * 1.5);
                    }

                    scored.push({ item: item, score: total + boost + phraseBonus + prominence, order: i });
                }
                scored.sort((a, b) => b.score - a.score || a.order - b.order);
                this._totalMatches = scored.length;
                const cap = Math.min(scored.length, MAX_RENDERED);
                for (let i = 0; i < cap; i++) results.push(scored[i].item);
            }

            this._results = results;
            this._selected = 0;

            if (this._els.count) {
                if (clean || cat !== 'ALL') {
                    this._els.count.textContent =
                        fmtCount(this._totalMatches) + ' / ' + fmtCount(totalIndexed) + ' indexed';
                } else {
                    this._els.count.textContent = fmtCount(totalIndexed) + ' indexed';
                }
            }

            this._renderList(sections, tokens, clean, cat);
        },

        _renderList(sections, tokens, clean, cat) {
            const listEl = this._els.list;
            if (!listEl) return;

            if (!this._results.length) {
                listEl.innerHTML =
                    '<div class="tm-empty">' +
                    'No matches for <b>' +
                    esc(clean) +
                    '</b>' +
                    (cat !== 'ALL' ? ' in ' + esc(cat) : '') +
                    '. Press <kbd class="tm-keycap">Tab</kbd> to switch category.' +
                    '</div>';
                return;
            }

            const renderRow = (item, idx) => {
                const isSel = idx === this._selected;
                const col = safeCol(item.color, '#4ff0ff');
                const watched =
                    item.kind !== 'cmd' &&
                    typeof Terminal.isWatched === 'function' &&
                    Terminal.isWatched(item.kind, item.id);
                return (
                    '<div class="tm-palette-row' +
                    (isSel ? ' selected' : '') +
                    '" data-pal-idx="' +
                    idx +
                    '" role="option" aria-selected="' +
                    (isSel ? 'true' : 'false') +
                    '">' +
                    '  <span class="tm-badge tm-palette-badge" style="--tm-badge-col:' +
                    col +
                    ';border-color:' +
                    col +
                    ';color:' +
                    col +
                    '">' +
                    esc(item.badge) +
                    '</span>' +
                    '  <span class="tm-swatch" style="background:' +
                    col +
                    '"></span>' +
                    '  <span class="tm-palette-main">' +
                    '    <span class="tm-palette-title">' +
                    highlightMatch(item.title, tokens) +
                    (watched ? ' <span class="tm-crown" title="Pinned to watchlist">★</span>' : '') +
                    '</span>' +
                    (item.subtitle
                        ? '<span class="tm-palette-sub">' + highlightMatch(item.subtitle, tokens) + '</span>'
                        : '') +
                    '  </span>' +
                    '  <span class="tm-palette-enter" aria-hidden="true">↵</span>' +
                    '</div>'
                );
            };

            let html = '';
            if (sections && sections.length) {
                let idx = 0;
                for (let s = 0; s < sections.length; s++) {
                    html += '<div class="tm-palette-sec">' + esc(sections[s].label) + '</div>';
                    for (let j = 0; j < sections[s].items.length; j++) {
                        html += renderRow(sections[s].items[j], idx++);
                    }
                }
            } else {
                for (let i = 0; i < this._results.length; i++) {
                    html += renderRow(this._results[i], i);
                }
                if (this._totalMatches > this._results.length) {
                    html +=
                        '<div class="tm-palette-more">Showing top ' +
                        this._results.length +
                        ' of ' +
                        fmtCount(this._totalMatches) +
                        ' matches — type more to refine</div>';
                }
            }

            listEl.innerHTML = html;
            listEl.scrollTop = 0;
        },

        _setSelected(idx, shouldScroll) {
            if (!this._els.list) return;
            const prev = this._els.list.querySelector('.tm-palette-row.selected');
            if (prev) {
                prev.classList.remove('selected');
                prev.setAttribute('aria-selected', 'false');
            }
            this._selected = idx;
            const next = this._els.list.querySelector('.tm-palette-row[data-pal-idx="' + idx + '"]');
            if (next) {
                next.classList.add('selected');
                next.setAttribute('aria-selected', 'true');
                if (shouldScroll) {
                    try {
                        next.scrollIntoView({ block: 'nearest' });
                    } catch (e) {}
                }
            }
        },

        _executeItem(item) {
            if (!item) return;
            this.close();

            try {
                // Commands: run function action or resolve builtin command by id/title
                if (item.kind === 'cmd') {
                    if (typeof item.action === 'function') {
                        item.action();
                        return;
                    }
                    if (typeof item.action === 'string' && runBuiltinCommand(item.action)) return;
                    if (runBuiltinCommand(item.id) || runBuiltinCommand(item.title)) return;
                    return;
                }

                // Power sources MUST open the source inspector (fixing unreachable source bug)
                if (item.kind === 'source') {
                    if (typeof Terminal.openEntity === 'function') {
                        Terminal.openEntity({ kind: 'source', id: item.id, label: item.title });
                    } else if (Terminal.Detail && typeof Terminal.Detail.open === 'function') {
                        Terminal.Detail.open('source', item.id);
                    }
                    return;
                }

                // Custom function action on non-source items (if explicitly provided and not an entity kind)
                const entityKinds = {
                    lab: 1,
                    model: 1,
                    country: 1,
                    source: 1,
                    dc: 1,
                    space: 1,
                    company: 1,
                    case: 1,
                    commodity: 1,
                };
                if (entityKinds[item.kind]) {
                    if (typeof Terminal.openEntity === 'function') {
                        Terminal.openEntity({ kind: item.kind, id: item.id, label: item.title });
                    } else if (Terminal.Detail && typeof Terminal.Detail.open === 'function') {
                        Terminal.Detail.open(item.kind, item.id);
                    }
                    return;
                }

                if (typeof item.action === 'function') {
                    item.action();
                } else if (typeof item.action === 'string') {
                    runBuiltinCommand(item.action);
                }
            } catch (e) {
                if (Terminal.toast) Terminal.toast('Could not execute ' + item.title, 'warn');
            }
        },

        _buildHelpHTML() {
            const keyRow = (keys, desc) =>
                '<div class="tm-help-row">' +
                '  <span class="tm-help-keys">' +
                keys.map((k) => '<kbd class="tm-keycap">' + esc(k) + '</kbd>').join('<span class="tm-help-sep">/</span>') +
                '</span>' +
                '  <span class="tm-help-desc">' +
                esc(desc) +
                '</span>' +
                '</div>';

            const wsRow = (num, id, name, desc, color) =>
                '<button type="button" class="tm-help-row tm-clickable" data-help-view="' +
                id +
                '">' +
                '  <span class="tm-help-keys"><kbd class="tm-keycap">' +
                num +
                '</kbd><span class="tm-badge" style="border-color:' +
                color +
                ';color:' +
                color +
                '">' +
                esc(name) +
                '</span></span>' +
                '  <span class="tm-help-desc">' +
                esc(desc) +
                '</span>' +
                '</button>';

            return (
                '<div class="tm-help-head">' +
                '  <div>' +
                '    <div class="tm-help-kicker">THE SINGULARITY DECK · OPERATOR MANUAL</div>' +
                '    <h2 class="tm-help-title">KEYBOARD SHORTCUTS &amp; COMMANDS</h2>' +
                '  </div>' +
                '  <div class="tm-help-actions">' +
                '    <button type="button" class="tm-btn tm-btn-gold tm-btn-sm" data-help-open-go>&gt; OPEN &lt;GO&gt;</button>' +
                '    <button type="button" class="tm-btn tm-btn-sm tm-btn-icon" data-help-close title="Close (Esc)">✕</button>' +
                '  </div>' +
                '</div>' +
                '<div class="tm-help-body">' +
                '  <div class="tm-help-grid">' +
                '    <section class="tm-help-sec">' +
                '      <h3 class="tm-help-sec-title">GLOBAL DECK CONTROLS</h3>' +
                keyRow(['/', ':', 'Ctrl+K'], 'Open <GO> Command Palette (models, labs, world, infra, cmds)') +
                keyRow(['1', '6'], 'Jump directly to workspaces [1] COMMAND through [6] RESEARCH') +
                keyRow(['D'], 'Toggle between Singularity Deck & 2D Pixel Singularity City') +
                keyRow(['W'], 'Pin / Unpin current entity in Inspector Drawer to Watchlist') +
                keyRow(['Esc'], 'Layered back: close Palette → Help → Inspector Drawer') +
                keyRow(['?'], 'Toggle this Keyboard Shortcuts & Reference modal') +
                '    </section>' +
                '    <section class="tm-help-sec">' +
                '      <h3 class="tm-help-sec-title">&lt;GO&gt; PALETTE NAVIGATION &amp; PREFIXES</h3>' +
                keyRow(['↑', '↓'], 'Move selection through instant fuzzy search results') +
                keyRow(['↵'], 'Execute command or open Slide-Over Entity Inspector') +
                keyRow(['Tab'], 'Cycle category filter pills (ALL · MODELS · LABS · WORLD · INFRA · CMDS)') +
                keyRow(['>'], 'Prefix for Terminal commands only (e.g. >holomap, >scan)') +
                keyRow(['m:', 'lab:'], 'Prefix to isolate Models (m:opus) or AI Labs (lab:deepmind)') +
                keyRow(['w:', 'i:'], 'Prefix to isolate World/Gov/Space/Bio (w:) or Infra/Power (i:)') +
                '    </section>' +
                '  </div>' +
                '  <section class="tm-help-sec">' +
                '    <h3 class="tm-help-sec-title">6 WORKSPACES (CLICK TO JUMP)</h3>' +
                '    <div class="tm-help-ws-grid">' +
                wsRow('1', 'command', 'COMMAND', 'Lab League, Global AI Index, Kardashev Radar, Cloud Trajectory, Signal Wire & Global Pulse', '#4ff0ff') +
                wsRow('2', 'frontier', 'FRONTIER', '28-Exam ZeroEval/Arena Observatory, Log-Price ROI Pareto Scatter & 3-Model Comparator', '#ff4fd8') +
                wsRow('3', 'markets', 'MARKETS', 'Lab Valuations, VC Row Firms, Finnhub Stocks, CoinGecko Crypto, Port Commodities & VC Deals', '#4ade80') +
                wsRow('4', 'infra', 'INFRA', 'Live City Power Grid ↔ 69.6K Global Plants, DC/Fab Fleet, Silicon Bottlenecks & Cloud Backbone', '#ffd84a') +
                wsRow('5', 'world', 'WORLD', 'Embassy Policy Desks, AI Court, Detention Rules, Space Launches, Alignment & Robotics/Bio/Agents', '#a78bfa') +
                wsRow('6', 'research', 'RESEARCH', 'Live arXiv Papers, AI Conferences, 14-Day Cloud Event Log, Founders & City Portals', '#4ff0ff') +
                '    </div>' +
                '  </section>' +
                '  <section class="tm-help-sec tm-help-overview">' +
                '    <h3 class="tm-help-sec-title">DECK INSTRUMENTS &amp; DATA PROVENANCE</h3>' +
                '    <div class="tm-kv-grid">' +
                '      <div class="tm-kv"><span>SLIDE-OVER INSPECTOR</span><b>Breadcrumb trail across labs, models, countries, power, DCs, space, orgs &amp; court cases + ⤢ EXPAND</b></div>' +
                '      <div class="tm-kv"><span>PROVENANCE STAMPS</span><b>Pulsing emerald LED marks true live streams (Arena / ZeroEval / LL2 / Grid) vs stored/archive data</b></div>' +
                '      <div class="tm-kv"><span>WATCHLIST &amp; COMPARE</span><b>Pin any entity with ★ WATCH (persisted locally) or compare up to 3 frontier models side-by-side</b></div>' +
                '    </div>' +
                '  </section>' +
                '</div>'
            );
        },
    };
})();
