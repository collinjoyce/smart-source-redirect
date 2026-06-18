(function ($) {
  'use strict';

  var redirecting = false;
  var original = Craft.sendActionRequest;

  Craft.sendActionRequest = function (method, action, options) {
    var promise = original.apply(this, arguments);

    if (action === 'element-indexes/get-elements') {
      promise.then(function (response) {
        if (redirecting) return;

        // axios wraps the response body in response.data
        var payload = response.data;
        if (!payload || payload.total !== 1 || !payload.html) return;

        // Check the source key from the request options
        var data = (options && options.data) ? options.data : {};
        var sourceKey = typeof data.sourceKey === 'string' ? data.sourceKey : '';
        if (sourceKey.indexOf('custom:') !== 0) return;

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
    }

    return promise;
  };

})(jQuery);
