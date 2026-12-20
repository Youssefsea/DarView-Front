// The listing page's photo counter and its thumbnail names printed Latin digits - "1 / 3 photos" and
// "Photo 2 / 3" - on the Arabic site, where every other number is written in Arabic-Indic digits.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const AR_DIGIT = /[\u0660-\u0669]/;
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };

// An approved listing with at least two photos, so the gallery counter renders at all.
const list = await j(await fetch(`${API}/properties?limit=20`));
let id = null;
for (const p of (list.data || [])) {
  const full = await j(await fetch(`${API}/properties/${p.id}`));
  if ((full.property?.images || []).length > 1) { id = full.property.id; break; }
}
if (!id) { console.log('SKIP no approved listing with two photos'); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await page.goto(`${WEB}/properties/${id}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);

const read = await page.evaluate(() => {
  const body = document.body.innerText;
  const counter = (body.match(/[^\n]*\/\s*\S*\s*(?:صور|صورة)[^\n]*/) || [''])[0].trim();
  const names = [...document.querySelectorAll('ul button[aria-current]')].map((b) => b.getAttribute('aria-label') || '');
  return { counter, names };
});
check('the gallery counter is on the page', !!read.counter, JSON.stringify(read.counter));
check('the gallery counter is written in the page language', AR_DIGIT.test(read.counter), JSON.stringify(read.counter));
check('the thumbnail names are written in the page language', read.names.length > 0 && read.names.every((n) => AR_DIGIT.test(n)), JSON.stringify(read.names.slice(0, 3)));
await page.screenshot({ path: '/downloads/gallery-counter-ar.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
