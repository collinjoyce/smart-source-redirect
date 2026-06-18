(function () {
    'use strict';

    var done = false;

    var sourceMap = window.__ssrSource || {}; // custom:UUID  → editUrl
    var pathMap   = window.__ssrPath   || {}; // /admin/...  → editUrl

    // ── helpers ───────────────────────────────────────────────────────────────

    function doRedirect(rawUrl) {
        if (done || !rawUrl) return;
        done = true;
        var url = rawUrl.charAt(0) === '/' ? window.location.origin + rawUrl : rawUrl;
        // Full-page navigation — completely bypasses PJAX
        window.location.href = url;
    }

    function editUrlForLink(href) {
        if (!href) return null;

        // 1. Check by path (covers global-nav clicks with no ?source= param)
        try {
            var parsed = new URL(href, window.location.origin);
            var byPath = pathMap[parsed.pathname];
            if (byPath) return byPath;
        } catch (e) {}

        // 2. Check by source key (covers sidebar clicks that include ?source=custom:…)
        try {
            var qs        = href.split('?')[1] || '';
            var sourceKey = decodeURIComponent(new URLSearchParams(qs).get('source') || '');
            var bySource  = sourceKey && sourceMap[sourceKey];
            if (bySource) return bySource;
        } catch (e) {}

        return null;
    }

    // ── Strategy A: capture-phase click interception ──────────────────────────
    // Runs before Craft's PJAX click handler (bubble phase).
    document.addEventListener('click', function (e) {
        if (done) return;
        var link = e.target.closest('a[href]');
        if (!link) return;
        var editUrl = editUrlForLink(link.getAttribute('href'));
        if (!editUrl) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        doRedirect(editUrl);
    }, true /* capture */);

    // ── Strategy B: immediate path check on page load ─────────────────────────
    // If we somehow land on an entries-index that matches the path map,
    // redirect instantly before any elements render.
    function checkPath() {
        if (done) return;
        var editUrl = pathMap[window.location.pathname];
        if (editUrl) doRedirect(editUrl);
    }

    // ── Strategy C: sendActionRequest patch ───────────────────────────────────
    // Returns a never-resolving promise so Craft's .then() (which would render
    // element chips) never fires — zero flash even if we reach this point.
    function patchCraft() {
        if (!window.Craft || typeof window.Craft.sendActionRequest !== 'function') {
            setTimeout(patchCraft, 100);
            return;
        }
        if (window.Craft.sendActionRequest._ssrPatched) return;

        var orig = window.Craft.sendActionRequest;

        window.Craft.sendActionRequest = function (method, action, options) {
            var promise = orig.apply(this, arguments);

            if (typeof action !== 'string' || action.indexOf('get-elements') === -1) {
                return promise;
            }

            var data = (options && options.data) ? options.data : {};
            var sk   = data.sourceKey || data.source || '';

            // Either we have this source in our map, or it starts with "custom:"
            var isTracked = (sk && sourceMap[sk]) || (typeof sk === 'string' && sk.indexOf('custom:') === 0);
            if (!isTracked) return promise;

            return promise.then(function (res) {
                if (done) return res;
                var d = (res && res.data) ? res.data : {};
                if (d.total !== 1) return res;

                // Try the map first, then fall back to parsing response HTML
                var editUrl = (sk && sourceMap[sk]) || null;
                if (!editUrl) {
                    var frag = document.createElement('div');
                    frag.innerHTML = d.html || '';
                    var chip = frag.querySelector('[data-url][data-id]') || frag.querySelector('[data-url]');
                    editUrl = chip ? chip.getAttribute('data-url') : null;
                }

                if (!editUrl) return res;

                doRedirect(editUrl);
                return new Promise(function () {}); // never resolves → chips never painted
            });
        };

        window.Craft.sendActionRequest._ssrPatched = true;
    }

    // ── Strategy D: MutationObserver + polling (final fallback) ──────────────
    function scanDom() {
        if (done) return;

        // Path map covers cases where URL has no source param
        var byPath = pathMap[window.location.pathname];
        if (byPath) { doRedirect(byPath); return; }

        var sk = new URLSearchParams(window.location.search).get('source') || '';
        if (!sk || (!sourceMap[sk] && sk.indexOf('custom:') !== 0)) return;

        var editUrl = sourceMap[sk];
        if (editUrl) { doRedirect(editUrl); return; }

        // DOM scrape as last resort
        var chips = document.querySelectorAll('.element[data-id][data-url]');
        var main  = [];
        for (var i = 0; i < chips.length; i++) {
            if (!chips[i].closest('.sidebar, .nav, #crumbs, .hud, .slideout, .menu')) {
                main.push(chips[i]);
            }
        }
        if (main.length === 1) doRedirect(main[0].getAttribute('data-url'));
    }

    var obs = new MutationObserver(function () { scanDom(); });
    obs.observe(document.documentElement, { childList: true, subtree: true });

    var poll = setInterval(function () {
        if (done) { clearInterval(poll); return; }
        scanDom();
    }, 300);
    setTimeout(function () { clearInterval(poll); }, 60000);

    // ── init ──────────────────────────────────────────────────────────────────
    patchCraft();
    checkPath();
    if (document.readyState !== 'loading') scanDom();
    else document.addEventListener('DOMContentLoaded', scanDom);
})();
