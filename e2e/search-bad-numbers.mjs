// A shared or hand-edited link can carry a number the API refuses: ?minPrice=-5, ?rooms=2.5,
// ?maxPrice=1e999. The list page sent them as they were, the API answered 422 and the visitor got
// "something went wrong" with a Retry that could never succeed - the same dead end the unknown
// ?purpose value used to be, on the numeric filters. The page owns the values it puts in a URL, so
// a number it cannot send must be dropped, not forwarded.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
const refused = [];
page.on('response', (r) => { if (r.url().includes('/properties?') && r.status() === 422) refused.push(r.url().replace(WEB, '')); });
const bad = ['minPrice=-5', 'rooms=2.5', 'maxPrice=1e999'];
for (const qs of bad) {
  refused.length = 0;
  await page.goto(WEB + '/properties?' + qs, { waitUntil: 'domcontentloaded' });
  // A refused request is retried a few times before it settles, so wait for whichever of the three
  // end states the page reaches rather than sampling mid-retry.
  await page.waitForSelector('[data-testid=error-state], [data-testid=empty-state], a[href^="/properties/"]', { timeout: 20000 }).catch(() => {});
  const err = await page.locator('[data-testid=error-state]').count();
  const cards = await page.locator('a[href^="/properties/"]').count();
  const empty = await page.locator('[data-testid=empty-state]').count();
  check(`/properties?${qs} is not a dead end`, err === 0 && (cards > 0 || empty > 0), JSON.stringify({ errorState: err, cards, empty }));
  check(`/properties?${qs} asks the API nothing it refuses`, refused.length === 0, JSON.stringify({ refused: refused.slice(0, 2) }));
}
// The price boxes must not echo a value the page refused to send: a visible "-5" with no filter
// applied is the filter lying about itself.
await page.goto(WEB + '/properties?minPrice=-5', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const minBox = await page.locator('aside input[inputmode=numeric]').first().inputValue().catch(() => '?');
check('the refused minimum price is not echoed in the box', minBox === '', JSON.stringify({ minBox }));
// Dropping the filter must not mean leaving the junk in the address: a URL that still says
// ?minPrice=-5 while the box is empty and the list is unfiltered is the same lie in a third place.
// The filters that are valid have to survive the cleanup.
await page.goto(WEB + '/properties?minPrice=-5&city=Cairo', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const cleaned = new URL(page.url());
check('the refused filter leaves the address and the valid ones stay', !cleaned.searchParams.has('minPrice') && cleaned.searchParams.get('city') === 'Cairo', JSON.stringify({ search: cleaned.search }));
// The map reads the same keys, so it had the same dead end. Judge it on the request it makes,
// which is not subject to the retry timing that decides when its error panel appears.
refused.length = 0;
await page.goto(WEB + '/map?minPrice=-5&rooms=2.5', { waitUntil: 'domcontentloaded' });
const mapReq = await page.waitForResponse((r) => r.url().includes('/properties?'), { timeout: 20000 }).catch(() => null);
check('/map asks the API nothing it refuses', !!mapReq && mapReq.status() === 200, JSON.stringify({ status: mapReq ? mapReq.status() : null }));
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
