/* Optional analytics and advertising disabled pending consent and vendor review.
 * Compatibility APIs keep existing UI handlers functional without collecting or transmitting data. */
function pushIwrEvent() {}
function trackEvent() {}
function getFormAttribution() { return {}; }
function isPaidTrafficMode() {
  try {
    var p = new URLSearchParams(window.location.search);
    return p.get('lp') === 'paid' || ['paid_social', 'cpc'].indexOf(p.get('utm_medium')) !== -1;
  } catch (_) { return false; }
}
window.pushIwrEvent = pushIwrEvent;
window.trackEvent = trackEvent;
window.getFormAttribution = getFormAttribution;
window.isPaidTrafficMode = isPaidTrafficMode;
try { ['iwr_attr_orig','iwr_attr_last'].forEach(function(k) { localStorage.removeItem(k); }); } catch (_) {}
