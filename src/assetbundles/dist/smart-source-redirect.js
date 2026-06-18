(function ($) {
  Garnish.$doc.ready(function () {
    if (typeof window.elementIndex === 'undefined') return;

    window.elementIndex.on('updateElements', function () {
      var index = window.elementIndex;

      // Only act on custom sources created via "Customize Sources"
      if (typeof index.sourceKey !== 'string' || !index.sourceKey.startsWith('custom:')) return;

      // Only when there is exactly one matching result
      if (index.totalResults !== 1) return;

      // Get the rendered element rows/cards
      var elements = index.view.getAllElements();
      if (!elements.length) return;

      // The first anchor inside the element chip is always the CP edit link
      var $link = $(elements[0]).find('a[href]').first();
      if (!$link.length) return;

      // Use replace() so the browser back button skips the index listing
      window.location.replace($link.attr('href'));
    });
  });
})(jQuery);
