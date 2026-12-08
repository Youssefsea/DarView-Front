// The header marks nothing as the page you are on: on /map the Map link looks and announces exactly
// like Buy, Rent and Saved, so a screen-reader user gets no "you are here". The pager and the admin
// tabs both set aria-current; the main navigation did not.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
const current = async (path) => {
  await page.goto(WEB + path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  return page.evaluate(() => [...document.querySelectorAll('header a[aria-current="page"]')].map((a) => a.textContent.trim()));
};
try {
  const map = await current('/map');
  check('the map page marks its nav link', map.length === 1 && /map/i.test(map[0]), JSON.stringify(map));
  const fav = await current('/favorites');
  check('the saved homes page marks its nav link', fav.length === 1, JSON.stringify(fav));
  const rent = await current('/properties?purpose=RENT');
  check('a filtered listing page marks the filter it is showing', rent.length === 1, JSON.stringify(rent));
  const home = await current('/');
  check('the home page marks nothing as current', home.length === 0, JSON.stringify(home));
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
