// The price boxes in the filter panel only reach the address when they lose focus. Pressing the
// Search button blurs them and submits in the same gesture, and the submit rebuilds the query from
// the address as it was before the blur - so a typed max price was dropped and the list came back
// unfiltered, with nothing on screen saying the price had been ignored.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const MAX = 500000;
const api = await (await fetch(`${API}/properties?maxPrice=${MAX}&limit=1`)).json();
const expected = api.pagination?.total ?? 0;
if (!expected) { console.log('SKIP no homes under the max price'); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1400, height: 950 } });
const page = await ctx.newPage();
await page.goto(`${WEB}/properties`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=result-count]', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);
const before = (await page.locator('[data-testid=result-count]').first().textContent().catch(() => '')) || '';
await page.getByLabel(/max price/i).fill(String(MAX));
await page.getByRole('button', { name: /^search$/i }).first().click();
await page.waitForTimeout(2500);
const after = await page.evaluate(() => ({
  url: location.search,
  count: (document.querySelector('[data-testid=result-count]')?.textContent || '').trim(),
}));
check('a typed max price reaches the address when Search is pressed', /maxPrice=500000/.test(after.url), JSON.stringify(after.url) + ' before ' + JSON.stringify(before.trim()));
check('the list is filtered by the price that was typed', after.count.startsWith(String(expected)), JSON.stringify(after.count) + ' expected ' + expected);
await page.screenshot({ path: '/downloads/search-price-submit.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
