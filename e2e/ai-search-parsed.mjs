// AI search parses the words into filters (type, city, purpose, rooms, max price, furnished) and applies
// them, but the page never said what it had understood - and the filter panel beside it stays live and
// is not sent at all in AI mode, so a visitor with city=Cairo selected read AI results for another city
// with no hint that their filters were ignored.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';

// A query the rule-based parser definitely understands: type, purpose, city and a max price.
const Q = 'apartment for rent in cairo under 2m';
const api = await (await fetch(`${API}/ai/search?q=${encodeURIComponent(Q)}`)).json();
const filters = api.parsed?.filters || {};
check('the API reports what it understood', filters.city && filters.purpose && filters.maxPrice, JSON.stringify(filters));

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
const page = await ctx.newPage();
await page.goto(`${WEB}/properties?ai=1&q=${encodeURIComponent(Q)}&city=Giza`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);

const read = await page.evaluate(() => {
  const el = document.querySelector('[data-testid=ai-read]');
  return { text: (el?.textContent || '').trim(), body: document.body.innerText.replace(/\s+/g, ' ') };
});
check('the page says what the AI search understood', !!read.text, JSON.stringify(read.text));
check('it names the city and the price it applied', /cairo|القاهرة/i.test(read.text) && /2,000,000|2000000|٢٬٠٠٠٬٠٠٠/.test(read.text), JSON.stringify(read.text));
check('it says the side filters are not used in AI mode', /filter|فلاتر|عوامل التصفية/i.test(read.text), JSON.stringify(read.text));
const empty = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
check('an empty AI result explains itself in AI terms, not filter terms', /AI search/i.test(empty) && /turn AI search off|words/i.test(empty), JSON.stringify(empty.slice(0, 200)));
await page.screenshot({ path: '/downloads/ai-search-read.png' });

// The same line on the Arabic site must be Arabic, including the city the parser matched.
const ar = await ctx.newPage();
await ar.context().addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
await ar.goto(`${WEB}/properties?ai=1&q=${encodeURIComponent(Q)}`, { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(3500);
const arText = (await ar.evaluate(() => (document.querySelector('[data-testid=ai-read]')?.textContent || '').trim()));
check('the Arabic site states it in Arabic, with the city in Arabic', /[\u0600-\u06FF]/.test(arText) && /القاهرة/.test(arText), JSON.stringify(arText));
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
