/* The collector accepts two event names and stores daily totals. */
(function () {
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbwVDrYjVS5JOvlti80l95iWV664beRL_qPzcIlBvYT5j6xqunVs7T55_jo2byL0MOne/exec';
  var ALLOWED = /^(?:tt-(?:contact|power|rebuild)-[12]|tt-bio(?:-(?:contact|power|rebuild))?|ss-(?:launch|contact|power|rebuild))$/;
  var via = new URLSearchParams(window.location.search).get('via');
  if (!ALLOWED.test(via)) via = '';

  window.kanariaBookLink = function (href, angle) {
    if (!via) return href;
    var url = new URL(href, window.location.href);
    var code = via === 'tt-bio' && angle ? 'tt-bio-' + angle : via;
    if (url.origin !== window.location.origin || !ALLOWED.test(code)) return href;
    url.searchParams.set('via', code);
    return url.pathname + url.search + url.hash;
  };

  document.querySelectorAll('a[data-book-link]').forEach(function (link) {
    link.setAttribute('href', window.kanariaBookLink(link.getAttribute('href'), link.dataset.bookLink));
  });

  window.countKanariaBookEvent = function (event) {
    if (event !== 'book_open' && event !== 'book_signup') return;
    if (navigator.globalPrivacyControl || ['1', 'yes'].indexOf(navigator.doNotTrack || window.doNotTrack) !== -1) return;

    fetch(ENDPOINT, {
      method: 'POST',
      mode: 'no-cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      body: via ? event + ':' + via : event
    }).catch(function () {});
  };
})();
