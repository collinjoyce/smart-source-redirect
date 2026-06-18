(function ($) {
  'use strict';

  var redirecting = false;

  $(document).on('ajaxComplete.smartSourceRedirect', function (e, xhr, settings) {
    if (redirecting) return;

    // Only handle element index fetches
    var url = settings.url || '';
    if (url.indexOf('element-indexes/get-elements') === -1) return;

    // Check that this request is for a custom source
    var requestData = settings.data || '';
    if (typeof requestData !== 'string') return;
    if (decodeURIComponent(requestData).indexOf('sourceKey=custom:') === -1) return;

    // Parse the response — Craft wraps results in a `data` envelope
    var payload;
    try {
      var ct = xhr.getResponseHeader('Content-Type') || '';
      if (!ct.includes('json')) return;
      var parsed = JSON.parse(xhr.responseText);
      payload = (parsed && parsed.data) ? parsed.data : parsed;
    } catch (ex) { return; }

    if (!payload || payload.total !== 1 || !payload.html) return;

    // Extract the single entry's edit link from the rendered HTML
    var $html = $('<div>').html(payload.html);
    var $link = $html.find('.element a[href]').first();
    if (!$link.length) $link = $html.find('a[href]').first();
    if (!$link.length) return;

    var href = $link.attr('href');
    if (!href || href === '#') return;

    redirecting = true;
    window.location.replace(href);
  });

})(jQuery);
