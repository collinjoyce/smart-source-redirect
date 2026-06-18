(function () {
  'use strict';

  // Only act on pages that have a custom source pre-selected in the URL
  var params = new URLSearchParams(window.location.search);
  var sourceKey = params.get('source') || '';
  if (sourceKey.indexOf('custom:') !== 0) return;

  var done = false;

  function tryRedirect() {
    if (done) return;

    // Find element chips rendered in the main content area
    var mainContent = document.getElementById('main-content') || document.body;
    var chips = mainContent.querySelectorAll('.element[data-id]');

    if (chips.length !== 1) return;

    // Follow the first anchor inside the single chip (always the CP edit link)
    var link = chips[0].querySelector('a[href]');
    if (!link || !link.href || link.href === location.href) return;

    done = true;
    observer.disconnect();
    window.location.replace(link.href);
  }

  // Watch for Craft to render the element list into the DOM
  var observer = new MutationObserver(tryRedirect);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  // Also attempt immediately (in case elements were server-rendered)
  document.addEventListener('DOMContentLoaded', tryRedirect);

  // Safety net: stop watching after 10s
  setTimeout(function () { observer.disconnect(); }, 10000);

})();
