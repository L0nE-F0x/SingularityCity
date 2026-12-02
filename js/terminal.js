/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   TERMINAL BOOTSTRAPPER (v5.0 — "THE SINGULARITY DECK")
   Loaded last among js/terminal_*.js classic scripts (right before js/engine.js).
   Exposes window.enterTerminal() for index.html landing CTA and initializes Terminal cleanly
   once all Terminal submodules (Core, Data, Charts, Views, Cmd, Detail) have registered.
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */

(function () {
    if (typeof window === 'undefined' || typeof Terminal === 'undefined') return;

    window.Terminal = Terminal;

    window.enterTerminal = function () {
        Terminal._pendingOpen = true;
        if (typeof enterCity === 'function') {
            enterCity({ terminal: true });
        }
    };

    function bootTerminal() {
        if (typeof Terminal !== 'undefined' && typeof Terminal.init === 'function') {
            Terminal.init();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootTerminal);
    } else {
        bootTerminal();
    }
})();
