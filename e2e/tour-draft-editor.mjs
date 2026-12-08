// An owner builds the tour while the listing is still a draft. The editor loads the tour from
// GET /properties/:id/tour, which only answers for APPROVED listings, so a draft listing's tour
// reads as "no tour yet": rooms the owner just added vanish from the editor on the next load.
// This creates a draft listing with a real room over the API and then opens the editor.
import { launch, login, WEB } from './helpers.mjs';
import fs from 'fs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const { accessToken: tok } = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!tok) { console.log('SKIP owner login failed'); process.exit(0); }

const stamp = Date.now();
const created = await j(await post('/properties', tok, {
  title: { ar: 'إعلان مسودة الجولة', en: 'Draft tour check ' + stamp },
  description: { ar: 'وصف عربي لإعلان مسودة الجولة يكفي للحد الأدنى', en: 'English description for the draft tour check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_200_000, area: 110, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: '3 Draft Tour Street', lat: 30.05, lng: 31.3, amenities: [],
}));
const id = created.property?.id;
if (!id) { console.log('SKIP could not create the draft listing', JSON.stringify(created).slice(0, 200)); process.exit(0); }

// A real panorama upload, then a real room.
const form = new FormData();
form.append('file', new Blob([fs.readFileSync('e2e/fixtures/pano.jpg')], { type: 'image/jpeg' }), 'pano.jpg');
const up = await fetch(`${API}/properties/${id}/panoramas`, { method: 'POST', headers: { Authorization: 'Bearer ' + tok }, body: form });
const upJson = await j(up);
const panoramaId = upJson.panorama?.id ?? upJson.panoramas?.[0]?.id ?? upJson.panoramaId;
check('a panorama uploads to the draft listing', !!panoramaId, JSON.stringify(upJson).slice(0, 200));
const scene = await j(await post(`/properties/${id}/tour/scenes`, tok, { name: { ar: 'الصالة', en: 'Living room' }, panoramaId }));
check('a room is created on the draft listing', !!scene.scene?.id, JSON.stringify(scene).slice(0, 200));
const pub = await fetch(`${API}/properties/${id}/tour`);
check('the public tour endpoint still hides a non-approved listing', pub.status === 404, String(pub.status));

// Now the editor, as the owner, must see that room.
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2500);
await page.goto(`${WEB}/dashboard/listings/${id}/tour`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
const seen = await page.evaluate(() => ({
  rooms: document.querySelectorAll('[data-testid=scene-list] li').length,
  text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 220),
  error: /something went wrong/i.test(document.body.innerText),
  noScenes: /no rooms yet/i.test(document.body.innerText),
}));
check('the editor opens without an error', !seen.error, JSON.stringify(seen.text));
check('the room the owner added is in the editor', seen.rooms >= 1, JSON.stringify(seen));
check('the editor does not say there are no rooms', !seen.noScenes, JSON.stringify(seen.text));
await page.screenshot({ path: '/downloads/tour-draft-editor.png' });
await browser.close();
await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } });
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
