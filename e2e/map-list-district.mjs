// The map's result list wrote "{district}, {city}" with no check for a listing that has no district,
// so the seeded homes - and any owner who leaves the district empty - read ", Cairo" in the list.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const API = process.env.API || 'http://localhost:4000/api/v1';
const one = (await (await fetch(API + '/properties?limit=1')).json()).data[0];
if (!one) { console.log('SKIP: no live listing'); process.exit(0); }
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
try {
  const c = one.lat != null && one.lng != null ? `${one.lat},${one.lng}` : '30.05,31.24';
  await page.goto(`${WEB}/map?c=${c}&z=13`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid=property-card], li button', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(3000);
  const lines = await page.evaluate(() => [...document.querySelectorAll('aside p, ul li p')].map((p) => p.textContent.trim()).filter((t) => t.includes(',') || t.length > 2).slice(0, 12));
  const broken = lines.filter((l) => /^\s*,/.test(l) || /,\s*$/.test(l));
  check('the map list has items to read', lines.length > 0, JSON.stringify(lines.slice(0, 4)));
  check('no list item starts with a stray comma', broken.length === 0, JSON.stringify(broken.slice(0, 4)));
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
