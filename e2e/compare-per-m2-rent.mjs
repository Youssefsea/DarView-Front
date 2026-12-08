// The compare table prints "price per m²" for every column, including a rental, where the number is
// rent per m² per MONTH. Beside a sale price it reads as a like-for-like comparison and is not one.
import { launch, WEB } from './helpers.mjs';
const API = process.env.API || 'http://localhost:4000/api/v1';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const list = async (purpose) => (await (await fetch(`${API}/properties?purpose=${purpose}&limit=5`)).json()).data.map((p) => p.id);
const rent = (await list('RENT'))[0]; const sale = (await list('SALE'))[0];
const { browser } = await launch({ viewport: { width: 1280, height: 900 } });
const ctx = await browser.newContext();
try {
  const page = await ctx.newPage();
  await page.goto(`${WEB}/compare?ids=${rent},${sale}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const ppm = await page.evaluate(() => {
    const row = [...document.querySelectorAll('tr')].find((tr) => /per m|\/ ?m²|للمتر/i.test(tr.innerText || ''));
    return row ? [...row.querySelectorAll('td,th')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()) : null;
  });
  check('the compare table has a price-per-m² row', !!ppm, JSON.stringify(ppm));
  if (ppm) {
    const cells = ppm.slice(1);
    const qualified = cells.filter((c) => /month|شهر/i.test(c));
    check('a rental\'s per-m² figure is marked as monthly', qualified.length >= 1, JSON.stringify(ppm));
  }
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
