(function ($) {
  'use strict';

  var redirecting = false;

  function checkAndRedirect() {
    if (redirecting) return;

    var index = window.elementIndex;
    if (!index) return;

    // Only custom sources created via "Customize Sources"
    var sourceKey = index.sourceKey;
    if (typeof sourceKey !== 'string' || sourceKey.indexOf('custom:') !== 0) return;

    // Only when there is exactly one result
    if (index.totalResults !== 1) return;

    // Defer one tick so Craft finishes rendering the view
    setTimeout(function () {
      var view = index.view;
      if (!view || typeof view.getAllElements !== 'function') return;

      var elements = view.getAllElements();
      if (!elements.length) return;

      // The first anchor inside the element chip is always the CP edit link
      var $link = $(elements[0]).find('a[href]').first();
      if (!$link.length) return;

      redirecting = true;
      window.location.replace($link.attr('href'));
    }, 0);
  }

  Garnish.$doc.ready(function () {
    var index = window.elementIndex;
    if (!index) return;

    // Listen for source changes the user clicks manually
    index.on('updateElements', checkAndRedirect);

    // Fallback: catch the initial page-load element fetch (fires before the
    // updateElements listener can be attached in some Craft CP page layouts)
    $(document).on('ajaxComplete.smartSourceRedirect', function (e, xhr) {
      try {
        var ct = xhr.getResponseHeader('Content-Type') || '';
        if (!ct.includes('json')) return;
        var data = JSON.parse(xhr.responseText);
        // Element index responses include a numeric `total` field
        if (data && typeof data.total === 'number' && data.total === 1) {
          checkAndRedirect();
        }
      } catch (ex) { /* non-JSON response, ignore */ }
    });
  });
})(jQuery);
