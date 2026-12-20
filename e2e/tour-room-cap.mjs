// A tour holds at most 60 rooms. At the cap the editor still offered "Add room panorama", so the
// owner picked a panorama, waited for a large upload, and only then the server refused the room and
// left the uploaded panorama behind. This fills a tour to the cap and checks the editor stops
// offering the upload and says why.
import { readFileSync } from 'node:fs';
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const CAP = 60;
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP owner login failed'); process.exit(0); }
const token = owner.accessToken;
const stamp = Date.now();
const c = await j(await post('/properties', token, {
  title: { ar: `إعلان فحص سقف الغرف ${stamp}`, en: `Room cap check ${stamp}` },
  description: { ar: 'وصف عربي لفحص سقف الغرف في محرر الجولة، طويل بما يكفي', en: 'English description for the room cap check, long enough to pass' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_300_000, area: 105, rooms: 3, bathrooms: 1,
  city: 'Cairo', address: '4 Cap Street', lat: 30.05, lng: 31.3, amenities: [],
}));
const id = c.property?.id;
if (!id) { console.log('SKIP could not seed a listing'); process.exit(0); }
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } }); };

const pano = readFileSync('/tmp/pano.png');
const form = new FormData(); form.append('file', new Blob([pano], { type: 'image/png' }), 'pano.png');
const up = await j(await fetch(`${API}/properties/${id}/panoramas`, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: form }));
const panoramaId = up.panorama?.id;
if (!panoramaId) { console.log('SKIP panorama upload failed', JSON.stringify(up).slice(0, 200)); await cleanup(); process.exit(0); }
let made = 0;
for (let i = 0; i < CAP; i++) {
  const r = await post(`/properties/${id}/tour/scenes`, token, { panoramaId, name: { en: `Room ${i}`, ar: `غرفة ${i}` } });
  if (!(await j(r)).scene) break;
  made++;
}
if (made < CAP) { console.log('SKIP only', made, 'rooms landed'); await cleanup(); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard/listings/${id}/tour`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=scene-list] li', { timeout: 30000 });
await page.waitForTimeout(1500);

const rows = await page.locator('[data-testid=scene-list] li').count();
check('the tour holds the full sixty rooms', rows === CAP, String(rows));
const add = page.locator('[data-testid=add-scene]');
check('the editor stops offering another room at the cap', (await add.count()) > 0 && (await add.isDisabled()), `disabled=${await add.count() ? await add.isDisabled() : 'missing'}`);
const note = await page.locator('[data-testid=room-cap]').first().textContent({ timeout: 4000 }).catch(() => null);
check('it says why another room cannot be added', note !== null && /at most 60|60 rooms|60 scenes|الحد الأقصى/i.test(note), JSON.stringify(note));
await page.screenshot({ path: '/downloads/tour-room-cap.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
