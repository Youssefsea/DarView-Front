// "View on map" on the search page carried only `purpose`: a visitor filtered to two-bedroom homes in
// Cairo clicked it and got a map of every home in the viewport, with nothing saying the filters were
// gone. The map already reads its purpose from the URL and the API takes the rest.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const num = (s) => {
  const m = (s || '').match(/[\d٠-٩]+/);
  if (!m) return null;
  return Number(m[0].replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))));
};
const { browser, ctx } = await launch();
const page = await ctx.newPage();
try {
  const from = '/properties?city=CAIRO&rooms=2';
  await page.goto(WEB + from, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('result-count').waitFor({ timeout: 20000 });
  await page.waitForTimeout(1200);
  const searchTotal = num(await page.getByTestId('result-count').innerText());
  // The header's own "Map" link comes first in the DOM and points at a bare /map; the link this
  // suite is about is the search panel's own.
  const link = page.getByTestId('map-view-link');
  check('the search page offers a way to the map', (await link.count()) > 0);
  await link.click();
  await page.waitForURL(/\/map/, { timeout: 20000 });
  await page.waitForTimeout(2500);
  const url = new URL(page.url());
  check('the map keeps the city filter', url.searchParams.get('city') === 'CAIRO', url.search);
  check('the map keeps the rooms filter', url.searchParams.get('rooms') === '2', url.search);
  const mapTotal = num(await page.locator('p[aria-live="polite"]').first().innerText());
  check('the map does not quietly show more homes than the list did', mapTotal != null && searchTotal != null && mapTotal <= searchTotal, `list=${searchTotal} map=${mapTotal}`);
  // Scope to the map panel: the header's own "Buy" link also points at /properties and would answer
  // for a link the map never rendered.
  const back = await page.evaluate(() => [...document.querySelectorAll('a[href^="/properties"]')]
    .filter((a) => !a.closest('header')).map((a) => a.getAttribute('href')));
  check('and the way back to the list keeps them too', back.some((h) => /city=CAIRO/.test(h || '')), JSON.stringify(back.slice(0, 3)));
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
