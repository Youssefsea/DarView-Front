// The Arabic tour editor counted its hotspots and printed their direction in Latin digits - "→ Kitchen
// (120°)" and "نقاط التنقل (1)" - while the rest of the Arabic site writes numbers in Arabic-Indic
// digits, so the same screen mixed two numbering systems.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const AR_DIGIT = /[\u0660-\u0669]/;
const AR = /[\u0600-\u06FF]/;
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP seeded login failed'); process.exit(0); }
const mine = await j(await fetch(`${API}/properties/mine?limit=20`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
let id = null;
for (const p of mine.data || []) {
  if (!p.hasTour) continue;
  const t = await j(await fetch(`${API}/properties/${p.id}/tour/manage`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
  const scenes = t.tour?.scenes || t.scenes || [];
  if (scenes.some((s) => (s.hotspots || []).length > 0)) { id = p.id; break; }
}
if (!id) { console.log('SKIP no listing with a tour and a hotspot'); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/dashboard/listings/${id}/tour`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=hotspot-list]', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(2500);

const read = await page.evaluate(() => {
  const list = document.querySelector('[data-testid=hotspot-list]');
  const btn = list?.querySelector('li button');
  const h3 = [...document.querySelectorAll('h3')].map((h) => h.textContent || '').find((t) => /\(/.test(t) && /[\u0600-\u06FF]/.test(t));
  return { hotspot: (btn?.textContent || '').trim(), counter: (h3 || '').trim() };
});
check('the Arabic editor lists a hotspot with its direction', AR.test(read.hotspot) && read.hotspot.includes('°'), JSON.stringify(read.hotspot));
check('the hotspot direction is written in the page language', AR_DIGIT.test(read.hotspot), JSON.stringify(read.hotspot));
check('the hotspot count is written in the page language', AR_DIGIT.test(read.counter), JSON.stringify(read.counter));
await page.screenshot({ path: '/downloads/tour-editor-digits-ar.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
