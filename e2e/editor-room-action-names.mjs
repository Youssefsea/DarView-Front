// Every room row in the tour editor carries the same four action buttons. Their names were "Move room
// up", "Make start" and "Remove room" with no room in them, so a screen-reader user walking sixty rooms
// heard the same three labels over and over and could not tell which room a button would act on.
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
  title: { ar: `إعلان فحص أسماء أزرار الغرف ${stamp}`, en: `Room action names ${stamp}` },
  description: { ar: 'وصف عربي لفحص أسماء أزرار الغرف في محرر الجولة، طويل بما يكفي', en: 'English description for the room action name check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_300_000, area: 105, rooms: 3, bathrooms: 1,
  city: 'Cairo', address: '7 Names Street', lat: 30.05, lng: 31.3, amenities: [],
}));
const id = c.property?.id;
if (!id) { console.log('SKIP could not seed a listing'); process.exit(0); }
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } }); };

const pano = readFileSync('/tmp/pano.png');
const form = new FormData(); form.append('file', new Blob([pano], { type: 'image/png' }), 'pano.png');
const up = await j(await fetch(`${API}/properties/${id}/panoramas`, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: form }));
const panoramaId = up.panorama?.id;
if (!panoramaId) { console.log('SKIP panorama upload failed', JSON.stringify(up).slice(0, 160)); await cleanup(); process.exit(0); }
const NAMES = ['Kitchen', 'Living room', 'Balcony'];
for (const en of NAMES) {
  const r = await post(`/properties/${id}/tour/scenes`, token, { panoramaId, name: { en, ar: en } });
  if (!(await j(r)).scene) { console.log('SKIP could not seed rooms'); await cleanup(); process.exit(0); }
}

const { browser, ctx } = await launch({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard/listings/${id}/tour`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=scene-list] li', { timeout: 30000 });
await page.waitForTimeout(1200);

// Open a room, then read the accessible names of the action buttons in that room's row.
const openRoom = async (i) => { await page.locator('[data-testid=scene-list] li').nth(i).locator('button').first().click(); await page.waitForTimeout(600); };
const actionNames = async () => page.evaluate(() => {
  const li = [...document.querySelectorAll('[data-testid=scene-list] li')].find((el) => el.querySelector('div.p-3'));
  if (!li) return null;
  return [...li.querySelectorAll('div.p-3 button')].map((b) => b.getAttribute('aria-label') || b.textContent.trim());
});

await openRoom(1);
const living = await actionNames();
const named = (list, room) => !!list && list.length >= 3 && list.every((n) => n && n.includes(room));
check('the living room actions all name the living room', named(living, 'Living room'), JSON.stringify(living));

await openRoom(0);
const kitchen = await actionNames();
check('the kitchen actions all name the kitchen', named(kitchen, 'Kitchen'), JSON.stringify(kitchen));
// The point of naming the room: two rows no longer offer the same "Move room up".
const first = (l) => (l || [])[0] || '';
check('two rooms do not offer the same move-up name', first(kitchen) !== first(living) && first(kitchen).includes('Kitchen') && first(living).includes('Living room'), JSON.stringify({ kitchen: first(kitchen), living: first(living) }));

await page.screenshot({ path: '/downloads/editor-room-action-names.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
