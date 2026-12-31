/* Source for the Kanaria Aggregate Counter Apps Script web app. */
const DAY_PREFIX = 'counts:';
const CAMPAIGNS = {
  'tt-power-1': ['Power and repair', 'TikTok 1 · Question the rule'],
  'tt-power-2': ['Power and repair', 'TikTok 4 · Say no and belong'],
  'tt-bio-power': ['Power and repair', 'TikTok bio · Chapter 22'],
  'ss-power': ['Power and repair', 'Substack · Chapter 22'],
  'tt-contact-1': ['Contact and discernment', 'TikTok 2 · Good neighbors'],
  'tt-contact-2': ['Contact and discernment', 'TikTok 5 · See or infer'],
  'tt-bio-contact': ['Contact and discernment', 'TikTok bio · Chapter 4'],
  'ss-contact': ['Contact and discernment', 'Substack · Chapter 4'],
  'tt-rebuild-1': ['Regenerative practice', 'TikTok 3 · Week off'],
  'tt-rebuild-2': ['Regenerative practice', 'TikTok 6 · Invisible work'],
  'tt-bio-rebuild': ['Regenerative practice', 'TikTok bio · Chapter 10'],
  'ss-rebuild': ['Regenerative practice', 'Substack · Chapter 10'],
  'tt-bio': ['General', 'TikTok bio · Complete book or signup'],
  'ss-launch': ['General', 'Substack · Complete book or signup']
};

function doGet() {
  return ContentService.createTextOutput('Kanaria campaign counter online');
}

function doPost(e) {
  const payload = e && e.postData && e.postData.contents;
  const match = typeof payload === 'string' && /^(book_open|book_signup)(?::([a-z0-9-]+))?$/.exec(payload);
  if (!match || match[0] !== payload || (match[2] && !Object.prototype.hasOwnProperty.call(CAMPAIGNS, match[2]))) {
    return ContentService.createTextOutput('invalid event');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const properties = PropertiesService.getScriptProperties();
    const key = DAY_PREFIX + new Date().toISOString().slice(0, 10);
    const day = parseDay(properties.getProperty(key));
    const index = match[1] === 'book_open' ? 0 : 1;
    day.total[index]++;
    if (match[2]) {
      const counters = day.campaigns[match[2]] || [0, 0];
      counters[index]++;
      day.campaigns[match[2]] = counters;
    }
    properties.setProperty(key, JSON.stringify(day));
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}

function parseDay(value) {
  const entry = JSON.parse(value || '[0,0]');
  return Array.isArray(entry) ? {total: entry, campaigns: {}} : entry;
}

function readDays() {
  const properties = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(properties).filter(key => key.startsWith(DAY_PREFIX)).sort().reverse()
    .map(key => ({date: key.slice(DAY_PREFIX.length), ...parseDay(properties[key])}));
}

/** Returns total and daily book counts. Change the refresh value to recalculate.
 * @param {number} refresh Refresh value from the dashboard.
 * @return {Array<Array<string|number>>} Daily counters and cumulative totals.
 * @customfunction
 */
function KANARIA_COUNTS(refresh) {
  const days = readDays();
  const totals = days.reduce((sum, day) => [sum[0] + day.total[0], sum[1] + day.total[1]], [0, 0]);
  return [
    ['Day (UTC)', 'Complete book opens', 'Accepted email signups'],
    ['Since launch', ...totals],
    ...days.slice(0, 365).map(day => [day.date, ...day.total])
  ];
}

/** Returns counts by campaign angle and link. Change the refresh value to recalculate.
 * @param {number} refresh Refresh value from the dashboard.
 * @return {Array<Array<string|number>>} Campaign totals.
 * @customfunction
 */
function KANARIA_CAMPAIGN_COUNTS(refresh) {
  const subtotals = {};
  const byLink = Object.entries(CAMPAIGNS).map(([code, [angle, label]]) => ({
    code, angle, label, opens: 0, signups: 0
  }));
  const days = readDays();
  const details = byLink.map(link => {
    for (const day of days) {
      const counts = day.campaigns[link.code] || [0, 0];
      link.opens += counts[0];
      link.signups += counts[1];
    }
    const total = subtotals[link.angle] || [0, 0];
    subtotals[link.angle] = [total[0] + link.opens, total[1] + link.signups];
    return [link.angle, link.label, link.code, link.opens, link.signups];
  });
  return [
    ['Angle', 'Link', 'Code', 'Book opens', 'Accepted signups'],
    ...Object.entries(subtotals).map(([angle, pair]) => [angle, 'All links for angle', '', ...pair]),
    ['', '', '', '', ''],
    ...details
  ];
}
