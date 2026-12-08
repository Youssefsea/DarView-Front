// The map applies the search page's filters now, but it never says which ones are on and offers no
// way to drop them: the only exit is back to the list and its Reset button.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const num = (s) => { const m = (s || '').match(/[\d٠-٩]+/); return m ? Number(m[0].replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))) : null; };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
const mapTotal = async () => num(await page.locator('p[aria-live="polite"]').first().innerText());
try {
  await page.goto(WEB + '/map?city=Cairo&rooms=2', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const filtered = await mapTotal();
  const summary = page.getByTestId('map-filters');
  check('the map says which filters are on', (await summary.count()) > 0);
  const text = (await summary.count()) ? (await summary.innerText()).replace(/\s+/g, ' ') : '';
  check('and names them', /Cairo/i.test(text) && !/CAIRO/.test(text) && /2/.test(text), JSON.stringify(text));
  const clear = page.getByTestId('map-clear-filters');
  check('it offers a way to clear them', (await clear.count()) > 0);
  if (await clear.count()) {
    await clear.click();
    await page.waitForTimeout(2500);
    const url = new URL(page.url());
    check('clearing drops the filters from the address', !url.searchParams.get('city') && !url.searchParams.get('rooms'), url.search);
    check('and the map widens again', (await mapTotal()) > filtered, `filtered=${filtered} all=${await mapTotal()}`);
    check('and the summary goes away with them', (await page.getByTestId('map-filters').count()) === 0);
  }
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
