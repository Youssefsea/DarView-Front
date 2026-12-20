// Two names a screen reader reads that do not fit the page: the tour editor's panorama region was
// labelled "Panorama editor" in English on an Arabic page (a hardcoded string, not a copy key), and
// the photo thumbnails on a listing were named with a bare number ("2"), which says nothing about
// what pressing them does or how many photos there are.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP seeded login failed'); process.exit(0); }
const mine = await j(await fetch(API + '/properties/mine?limit=20', { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
const withTour = (mine.data || []).find((p) => p.hasTour);
if (!withTour) { console.log('SKIP no listing with a tour'); process.exit(0); }
// Many seeded listings carry a single photo, and the thumbnail row only exists from two up.
let approved = null;
for (const p of (mine.data || []).filter((x) => x.status === 'APPROVED')) {
  const d = await j(await fetch(`${API}/properties/${p.id}`));
  if ((d.property?.images || []).length > 1) { approved = p; break; }
}

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await page.goto(WEB + '/login'); await page.fill('input[type=email]', 'owner@darview.local'); await page.fill('input[type=password]', 'Owner1234'); await page.click('button[type=submit]');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(800);

await page.goto(`${WEB}/dashboard/listings/${withTour.id}/tour`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
const regionName = await page.evaluate(() => [...document.querySelectorAll('section[aria-label]')].map((e) => e.getAttribute('aria-label')));
const pano = regionName[regionName.length - 1] ?? '';
check('the panorama region is not named in English on the Arabic page', !/^Panorama editor$/i.test(pano), JSON.stringify(regionName));
check('the panorama region is named in the page language', /[\u0600-\u06FF]/.test(pano), JSON.stringify(pano));
await page.screenshot({ path: '/downloads/names-editor-ar.png' });

if (approved) {
  await page.goto(`${WEB}/properties/${approved.id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const names = await page.evaluate(() => [...document.querySelectorAll('ul button[aria-current]')].map((b) => b.getAttribute('aria-label')));
  check('photo thumbnails are not named with a bare number', names.length > 0 && names.every((n) => !/^\s*\d+\s*$/.test(n || '')), JSON.stringify(names));
  check('photo thumbnails say how many photos there are', names.length > 0 && names.every((n) => /[\d\u0660-\u0669]+\s*\/\s*[\d\u0660-\u0669]+/.test(n || '')), JSON.stringify(names.slice(0, 3)));
  await page.screenshot({ path: '/downloads/names-gallery-ar.png' });
}
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
