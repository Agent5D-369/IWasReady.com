/* The collector accepts two event names and stores daily totals. */
(function () {
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbwVDrYjVS5JOvlti80l95iWV664beRL_qPzcIlBvYT5j6xqunVs7T55_jo2byL0MOne/exec';

  window.countKanariaBookEvent = function (event) {
    if (event !== 'book_open' && event !== 'book_signup') return;
    if (navigator.globalPrivacyControl || ['1', 'yes'].indexOf(navigator.doNotTrack || window.doNotTrack) !== -1) return;

    fetch(ENDPOINT, {
      method: 'POST',
      mode: 'no-cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      body: event
    }).catch(function () {});
  };
})();
