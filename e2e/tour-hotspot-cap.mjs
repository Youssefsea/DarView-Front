// A scene holds at most 50 hotspots. At the cap the editor still offered "Place hotspot", so the
// owner picked a target, clicked in the panorama and only then the server refused it. This fills a
// scene to the cap and checks the editor stops offering placement and says why.
import { readFileSync } from 'node:fs';
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const CAP = 50;
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP owner login failed'); process.exit(0); }
const token = owner.accessToken;
const stamp = Date.now();
const c = await j(await post('/properties', token, {
  title: { ar: `إعلان فحص سقف النقاط ${stamp}`, en: `Hotspot cap check ${stamp}` },
  description: { ar: 'وصف عربي لفحص سقف نقاط التنقل، طويل بما يكفي للحد الأدنى', en: 'English description for the hotspot cap check, long enough to pass' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_400_000, area: 115, rooms: 3, bathrooms: 1,
  city: 'Cairo', address: '6 Hotspot Street', lat: 30.05, lng: 31.3, amenities: [],
}));
const id = c.property?.id;
if (!id) { console.log('SKIP could not seed a listing'); process.exit(0); }
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } }); };

const form = new FormData(); form.append('file', new Blob([readFileSync('/tmp/pano.png')], { type: 'image/png' }), 'pano.png');
const up = await j(await fetch(`${API}/properties/${id}/panoramas`, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: form }));
const panoramaId = up.panorama?.id;
if (!panoramaId) { console.log('SKIP panorama upload failed', JSON.stringify(up).slice(0, 160)); await cleanup(); process.exit(0); }
const s1 = await j(await post(`/properties/${id}/tour/scenes`, token, { panoramaId, name: { en: 'Living room', ar: 'الصالة' } }));
const s2 = await j(await post(`/properties/${id}/tour/scenes`, token, { panoramaId, name: { en: 'Kitchen', ar: 'المطبخ' } }));
if (!s1.scene?.id || !s2.scene?.id) { console.log('SKIP could not seed two rooms'); await cleanup(); process.exit(0); }
let made = 0;
for (let i = 0; i < CAP; i++) {
  const r = await post(`/tours/scenes/${s1.scene.id}/hotspots`, token, { yaw: -3 + i * 0.12, pitch: ((i % 5) - 2) * 0.2, label: { en: 'Go ' + i, ar: 'اذهب ' + i }, targetSceneId: s2.scene.id });
  if (!(await j(r)).hotspot) break;
  made++;
}
if (made < CAP) { console.log('SKIP only', made, 'hotspots landed'); await cleanup(); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard/listings/${id}/tour`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=place-hotspot]', { timeout: 30000 });
await page.waitForTimeout(2500);

const place = page.locator('[data-testid=place-hotspot]');
check('the scene holds the full fifty hotspots', made === CAP, String(made));
check('the editor stops offering another hotspot at the cap', (await place.count()) > 0 && (await place.isDisabled()), `disabled=${await place.count() ? await place.isDisabled() : 'missing'}`);
const note = await page.locator('[data-testid=hotspot-cap]').first().textContent({ timeout: 4000 }).catch(() => null);
check('it says why another hotspot cannot be added', note !== null && /at most 50|50 hotspots|الحد الأقصى/i.test(note), JSON.stringify(note));
await place.scrollIntoViewIfNeeded().catch(() => {});
await page.waitForTimeout(400);
await page.screenshot({ path: '/downloads/tour-hotspot-cap.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
