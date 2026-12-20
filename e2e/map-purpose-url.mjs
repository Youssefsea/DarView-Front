// The map's "For" select filters the list, but the choice lived only in component state: the URL
// never changed, so a refresh, the back button or a shared /map link lost it while the results
// silently widened back to everything. The select must be in the URL.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const read = () => page.evaluate(() => ({
  url: location.pathname + location.search,
  purpose: document.querySelector('select')?.value ?? null,
  count: (document.querySelector('[aria-live=polite]')?.textContent || '').trim(),
}));
await page.goto(WEB + '/map', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.leaflet-container', { timeout: 15000 });
await page.waitForTimeout(3500);
const start = await read();
check('the map starts on "Any"', start.purpose === '' && /^\d+ results?$/.test(start.count), JSON.stringify(start));

await page.selectOption('select', 'RENT');
await page.waitForTimeout(2500);
const rent = await read();
check('choosing Rent filters the list', rent.count !== start.count, JSON.stringify({ start: start.count, rent: rent.count }));
check('a single result is singular', /^1 result$/.test(rent.count), JSON.stringify(rent.count));
check('choosing Rent puts purpose=RENT in the URL', /purpose=RENT/.test(rent.url), JSON.stringify(rent.url));

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.leaflet-container', { timeout: 15000 });
await page.waitForTimeout(3500);
const after = await read();
check('a reload keeps the purpose selected', after.purpose === 'RENT', JSON.stringify(after));
check('a reload keeps the filtered list', after.count === rent.count, JSON.stringify({ rent: rent.count, after: after.count }));

// A shared link must land on the same filtered map.
const shared = await ctx.newPage();
await shared.goto(WEB + '/map?purpose=RENT', { waitUntil: 'domcontentloaded' });
await shared.waitForSelector('.leaflet-container', { timeout: 15000 });
await shared.waitForTimeout(3500);
const fromLink = await shared.evaluate(() => ({ purpose: document.querySelector('select')?.value ?? null, count: (document.querySelector('[aria-live=polite]')?.textContent || '').trim() }));
check('a shared /map?purpose=RENT link keeps the filter', fromLink.purpose === 'RENT' && fromLink.count === rent.count, JSON.stringify(fromLink));

// Clearing the select must drop the parameter again rather than leave a stale ?purpose=.
await page.selectOption('select', '');
await page.waitForTimeout(2500);
const cleared = await read();
check('clearing the select drops purpose from the URL', !/purpose=/.test(cleared.url) && cleared.purpose === '', JSON.stringify(cleared));
check('clearing the select widens the list back', cleared.count === start.count, JSON.stringify({ start: start.count, cleared: cleared.count }));

await browser.close();
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
