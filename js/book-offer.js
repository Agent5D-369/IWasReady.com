/* Free book signup. Used by free-book.html, consciousness-quiz.html and result.html.
   Any <form data-book-offer="form_name"> is handled here.
   The book is also available directly without subscribing. */
(function () {
  'use strict';
  var ENDPOINT = 'https://formspree.io/f/xwvwqgoo';
  var READER = 'bek-complete-edition-k33.html';
  if (typeof kanariaBookLink === 'function') READER = kanariaBookLink(READER);
  function push(name, data) { if (typeof pushIwrEvent === 'function') pushIwrEvent(name, data); }

  window.bookOfferHtml = function (formName) {
    return '<section class="book-offer" aria-label="Free complete book">' +
      '<img class="book-offer-cover" src="assets/images/bek-cover-front.webp?v=4" width="1200" height="1800" alt="Bridging Earth and Kanaria book cover" loading="lazy">' +
      '<div class="book-offer-body">' +
      '<h2 class="book-offer-title">Read the complete book, free</h2>' +
      '<p class="book-offer-text">All 33 chapters of Bridging Earth &amp; Kanaria. Read directly or choose to receive occasional writing from Rick.</p>' +
      window.bookFormHtml(formName) + '</div></section>';
  };
  window.bookFormHtml = function (formName) {
    var isReadingNotes = formName === 'free_book_page';
    return '<form class="book-offer-form" data-book-offer="' + formName + '">' +
      '<input type="email" name="email" required autocomplete="email" placeholder="you@example.com" aria-label="Your email address">' +
      '<input type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" style="display:none">' +
      '<button type="submit">' + (isReadingNotes ? 'Subscribe to reading notes' : 'Subscribe and open the book') + '</button></form>' +
      '<p class="book-offer-note">By subscribing, you request occasional writing from Rick. Unsubscribe anytime. <a href="privacy-policy.html">Privacy Policy</a>.' +
      (isReadingNotes ? '' : ' <a href="' + READER + '">Read without subscribing</a>.') + '</p>' +
      '<div class="book-offer-status" role="status" aria-live="polite"></div>';
  };

  document.addEventListener('focusin', function (e) {
    var f = e.target.closest && e.target.closest('form[data-book-offer]');
    if (!f || f.dataset.started) return;
    f.dataset.started = '1';
    push('form_start', { form_name: f.dataset.bookOffer, offer: 'free_complete_book' });
  });

  document.addEventListener('submit', async function (e) {
    var f = e.target.closest && e.target.closest('form[data-book-offer]');
    if (!f) return;
    e.preventDefault();
    var btn = f.querySelector('button'), box = f.parentNode.querySelector('.book-offer-status');
    var note = f.parentNode.querySelector('.book-offer-note'), name = f.dataset.bookOffer;
    var buttonLabel = btn.textContent;
    if (btn.disabled || f.hidden) return;
    btn.disabled = true; btn.textContent = 'Subscribing\u2026'; box.textContent = '';
    var ok = false;
    try {
      var d = new FormData(f);
      d.append('_subject', 'Free book email subscription');
      d.append('form_name', 'free_book_subscription');
      d.append('marketing_opt_in', 'yes');
      var res = await fetch(ENDPOINT, { method: 'POST', body: d, headers: { Accept: 'application/json' } });
      var body = await res.json();
      ok = res.ok && body && body.ok !== false && !body.error && !(body.errors && body.errors.length);
    } catch (_) { ok = false; }
    if (ok) {
      var p = { form_name: name, offer: 'free_complete_book' };
      push('lead_submit', p); push('generate_lead', p);
      if (typeof countKanariaBookEvent === 'function') countKanariaBookEvent('book_signup');
      f.hidden = true; if (note) note.hidden = true;
      box.innerHTML = '<p>Thanks for subscribing.</p><a class="book-offer-open" href="' + READER + '">Start reading</a>' +
        '<p class="book-offer-note">Bookmark the page once it opens. It remembers your place on this device.</p>';
      box.querySelector('a').focus();
    } else {
      btn.disabled = false; btn.textContent = buttonLabel;
      box.innerHTML = '<p>We could not confirm your subscription. <a href="' + READER + '">Read without subscribing</a> or write to <a href="mailto:rbroider@gmail.com?subject=Free%20book">rbroider@gmail.com</a> and I will send it.</p>';
    }
  });
})();
