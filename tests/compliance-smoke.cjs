const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async () => {
const browser = await chromium.launch({args:['--no-sandbox']});
const page = await browser.newPage({viewport:{width:390,height:844}});
const errors = [], external = [], posts = [], bookEvents = [];
let rejectSignup = false;
page.on('pageerror', error => errors.push(page.url() + ': ' + error.message));
await page.route('**/*', async route => {
  const request = route.request();
  const url = new URL(request.url());
  if (url.hostname === '127.0.0.1') return route.continue();
  external.push(url.hostname);
  if (url.hostname === 'formspree.io') {
    posts.push(request.postData());
    return route.fulfill({
      status: rejectSignup ? 422 : 200,
      json: rejectSignup ? {errors:[{message:"Test rejection"}]} : {ok:true},
      headers:{'access-control-allow-origin':'*'}
    });
  }
  if (url.hostname === 'script.google.com') {
    assert.equal(request.method(), 'POST');
    assert.equal(url.search, '');
    assert(!request.headers().referer);
    assert(!request.headers().cookie);
    bookEvents.push(request.postData());
    return route.fulfill({body:'ok'});
  }
  return route.abort();
});
const root='http://127.0.0.1:8912/';for(const p of ['index.html','privacy-policy.html','terms.html','disclaimer.html','quizBU.html','book-preview.html','chapter-4.html','chapter-10.html','chapter-24.html','404.html']){const r=await page.goto(root+p);assert.equal(r.status(),200); console.log('PASS route',p)}
await page.goto(root+'quiz.html');for(let i=0;i<10;i++){await page.locator('.answer-btn').first().click();await page.waitForTimeout(650)}await page.waitForURL('**/result.html?type=*');await page.locator('.result-type-name').waitFor();console.log('PASS signal quiz -> result');
await page.goto(root+'consciousness-quiz.html');await page.locator('.btn-start').click();for(let i=0;i<10;i++){await page.locator('.option-card').first().click();await page.waitForTimeout(850)}await page.locator('#result-title').waitFor({state:'visible',timeout:15000});assert(await page.locator('#result-title').textContent());console.log('PASS frequency quiz result');
await page.goto(root+'free-book.html');const link=page.getByRole('link',{name:'Read the Free Book'});await link.waitFor();await link.click();await page.waitForURL('**/bek-complete-edition-k33.html');await page.waitForFunction(()=>document.querySelector('#stage').children.length>0,{},{timeout:15000});console.log('PASS free book reader loaded');await page.locator('#next').click({timeout:10000});console.log('PASS reader next page');
for (const [anchor, chapter] of [['contact', 4], ['relationships', 22], ['rebuilding', 10]]) {
  await page.goto(root + 'free-book.html#' + anchor);
  await page.locator('#' + anchor + ' a').click();
  await page.waitForURL('**/bek-complete-edition-k33.html#chapter-' + chapter);
  await page.waitForFunction(n => document.querySelector('#where').textContent === 'Chapter ' + n, chapter);
}
console.log('PASS all three book entry paths open the intended chapters');
await page.goto(root+'free-book.html?type=private-test');await page.locator('input[name=email]').fill('synthetic@example.invalid');await page.getByRole('button',{name:'Subscribe to reading notes'}).click();await page.getByRole('link',{name:'Start reading'}).waitFor();assert.equal(posts.length,1);assert(!posts[0].includes('private-test'));assert(!posts[0].includes('quiz_result'));assert(posts[0].includes('marketing_opt_in'));console.log('PASS intercepted opt-in submission, no quiz result');
assert.deepEqual(bookEvents, ['book_open', 'book_open', 'book_open', 'book_open', 'book_signup']);
rejectSignup = true;
await page.goto(root + 'free-book.html');
await page.locator('input[name=email]').fill('rejected@example.invalid');
await page.getByRole('button', {name:'Subscribe to reading notes'}).click();
await page.getByText('We could not confirm your subscription.', {exact:false}).waitFor();
assert.equal(bookEvents.length, 5);
rejectSignup = false;
await page.goto(root + 'free-book.html?via=tt-power-1&unrelated=do-not-copy#relationships');
const taggedOpen = page.waitForRequest(request => request.postData() === 'book_open:tt-power-1');
await page.getByRole('link', {name:'Read Chapter 22 on governance'}).click();
await taggedOpen;
await page.waitForURL('**/bek-complete-edition-k33.html?via=tt-power-1#chapter-22');
await page.getByRole('button', {name:'Contents', exact:true}).click();
await page.getByRole('link', {name:'Reading notes'}).click();
await page.waitForURL('**/free-book.html?via=tt-power-1#reading-notes');
await page.locator('input[name=email]').fill('tagged@example.invalid');
const taggedSignup = page.waitForRequest(request => request.postData() === 'book_signup:tt-power-1');
await page.getByRole('button', {name:'Subscribe to reading notes'}).click();
await taggedSignup;
await page.getByRole('link', {name:'Start reading'}).waitFor();
assert.match(await page.getByRole('link', {name:'Start reading'}).getAttribute('href'), /\?via=tt-power-1$/);
await page.goto(root + 'free-book.html?via=tt-bio#reading-paths');
const bioOpen = page.waitForRequest(request => request.postData() === 'book_open:tt-bio-contact');
await page.getByRole('link', {name:'Read Chapter 4 on contact'}).click();
await bioOpen;
await page.goto(root + 'free-book.html?via=unknown%40example.invalid#reading-paths');
assert.equal(await page.getByRole('link', {name:'Read Chapter 4 on contact'}).getAttribute('href'), 'bek-complete-edition-k33.html#chapter-4');
assert(!posts.some(post => post.includes('tt-power-1') || post.includes('do-not-copy')));
assert.deepEqual(bookEvents.slice(5), ['book_open:tt-power-1', 'book_signup:tt-power-1', 'book_open:tt-bio-contact']);
console.log('PASS attributed chapter, signup, bio routing, and unknown-code rejection');
await page.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', {value:true}));
await page.goto(root + 'bek-complete-edition-k33.html?via=ss-launch');
await page.locator('#loader').waitFor({state:'hidden'});
assert.equal(bookEvents.length, 8);
console.log('PASS aggregate counts for rendered opens and successful opt-in only, with no referrer, cookie, or opt-out event');
assert(!external.some(u=>/googletagmanager|google-analytics|facebook\.net|facebook\.com/.test(u)));console.log('PASS no advertising/analytics requests; external destinations:',[...new Set(external)].join(', '));console.log('PAGE ERRORS:',errors);assert.equal(errors.length,0);await browser.close()})().catch(e=>{console.error(e);process.exit(1)});
