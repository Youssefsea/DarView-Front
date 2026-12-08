// The hotspot list under a room's panorama shows one row per link. Each row's delete button said only
// "Remove", so a room with fifty links offered fifty identical "Remove" buttons and a screen-reader
// user could not tell which link they were about to delete.
import { readFileSync } from 'node:fs';
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP owner login failed'); process.exit(0); }
const token = owner.accessToken;
const stamp = Date.now();
const c = await j(await post('/properties', token, {
  title: { ar: `إعلان فحص أسماء حذف النقاط ${stamp}`, en: `Hotspot action names ${stamp}` },
  description: { ar: 'وصف عربي لفحص أسماء أزرار حذف نقاط التنقل، طويل بما يكفي', en: 'English description for the hotspot action name check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_300_000, area: 105, rooms: 3, bathrooms: 1,
  city: 'Cairo', address: '9 Links Street', lat: 30.05, lng: 31.3, amenities: [],
}));
const id = c.property?.id;
if (!id) { console.log('SKIP could not seed a listing'); process.exit(0); }
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } }); };

const pano = readFileSync('/tmp/pano.png');
const form = new FormData(); form.append('file', new Blob([pano], { type: 'image/png' }), 'pano.png');
const up = await j(await fetch(`${API}/properties/${id}/panoramas`, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: form }));
const panoramaId = up.panorama?.id;
if (!panoramaId) { console.log('SKIP panorama upload failed', JSON.stringify(up).slice(0, 160)); await cleanup(); process.exit(0); }
const rooms = {};
for (const en of ['Hall', 'Kitchen']) {
  const r = await j(await post(`/properties/${id}/tour/scenes`, token, { panoramaId, name: { en, ar: en } }));
  if (!r.scene) { console.log('SKIP could not seed rooms'); await cleanup(); process.exit(0); }
  rooms[en] = r.scene.id;
}
// Two links out of the hall: one to the kitchen, one to the hall itself is not allowed, so give the
// second one a different target label by pointing it at the kitchen with a different yaw.
for (const yaw of [0.4, -1.2]) {
  const r = await post(`/tours/scenes/${rooms.Hall}/hotspots`, token, { yaw, pitch: 0, label: { en: 'Go', ar: 'اذهب' }, targetSceneId: rooms.Kitchen });
  if (!(await j(r)).hotspot) { console.log('SKIP could not seed hotspots'); await cleanup(); process.exit(0); }
}

const { browser, ctx } = await launch({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard/listings/${id}/tour`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=scene-list] li', { timeout: 30000 });
await page.locator('[data-testid=scene-list] li').first().locator('button').first().click();
await page.waitForSelector('[data-testid=hotspot-list] li', { timeout: 15000 });
await page.waitForTimeout(800);

const rows = await page.evaluate(() => [...document.querySelectorAll('[data-testid=hotspot-list] li')].map((li) => {
  const b = [...li.querySelectorAll('button')].pop();
  return { name: (b?.getAttribute('aria-label') || b?.textContent || '').trim(), link: (li.querySelector('button')?.textContent || '').replace(/\s+/g, ' ').trim() };
}));
check('the room shows both links', rows.length === 2, JSON.stringify(rows));
check('each delete button names the link it removes', rows.length > 0 && rows.every((r) => /Kitchen/.test(r.name)), JSON.stringify(rows.map((r) => r.name)));
check('the two delete buttons are not the same name', new Set(rows.map((r) => r.name)).size === rows.length, JSON.stringify(rows.map((r) => r.name)));

await page.screenshot({ path: '/downloads/editor-hotspot-action-names.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
