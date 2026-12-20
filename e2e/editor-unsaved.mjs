// A typed room rename is the one edit the tour editor does not save on its own. Nothing told the
// reader that, and "Unsaved changes" sat in the dictionary unused, so navigating away lost the
// typing in silence. This checks the editor says so, and stops saying it once the rename is saved.
import { launch, login, WEB } from './helpers.mjs';
import fs from 'fs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return {}; } };
const call = async (method, path, token, body) => {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await j(r) };
};
const ownerTok = (await call('POST', '/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' })).body.accessToken;
if (!ownerTok) { console.log('SKIP owner login failed'); process.exit(0); }

const stamp = Date.now();
const created = await call('POST', '/properties', ownerTok, {
  title: { ar: 'إعلان التحرير', en: 'Unsaved check ' + stamp },
  description: { ar: 'وصف عربي لإعلان فحص التغييرات يكفي للحد الأدنى', en: 'English description for the unsaved check, long enough.' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_100_000, area: 95, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: '4 Editor Street', lat: 30.05, lng: 31.3, amenities: [],
});
const id = created.body.property?.id;
if (!id) { console.log('SKIP could not create the listing'); process.exit(0); }
const form = new FormData();
form.append('file', new Blob([fs.readFileSync('e2e/fixtures/pano.jpg')], { type: 'image/jpeg' }), 'pano.jpg');
const up = await j(await fetch(`${API}/properties/${id}/panoramas`, { method: 'POST', headers: { Authorization: 'Bearer ' + ownerTok }, body: form }));
const panoramaId = up.panorama?.id;
const scene = await call('POST', `/properties/${id}/tour/scenes`, ownerTok, { name: { ar: 'الصالة', en: 'Living room' }, panoramaId });

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard/listings/${id}/tour`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
await page.locator('[data-testid=scene-list] li button').first().click();
await page.waitForTimeout(800);
const before = await page.locator('[data-testid=editor-unsaved]').count();
check('a clean editor shows no unsaved warning', before === 0, String(before));

const nameInput = page.locator('input[aria-label="Room name"]').first();
await nameInput.fill('Living room, renamed');
await page.waitForTimeout(600);
const during = await page.locator('[data-testid=editor-unsaved]').count();
check('typing a new room name says the change is unsaved', during === 1, String(during));
await page.screenshot({ path: '/downloads/editor-unsaved.png' });

// Saving the rename clears it.
await page.locator('[data-testid=scene-list] li button').first().click();
await page.waitForTimeout(500);
const saveBtn = page.locator('[data-testid=scene-list] li button:has-text("Save")').first();
if (await saveBtn.count()) { await saveBtn.click(); } else { await nameInput.press('Enter'); }
await page.waitForTimeout(2000);
const after = await page.locator('[data-testid=editor-unsaved]').count();
check('saving the rename clears the warning', after === 0, String(after));
const sceneNow = await call('GET', `/properties/${id}/tour/manage`, ownerTok);
check('the rename reached the server', (sceneNow.body.tour?.scenes || []).some((s) => s.name.en === 'Living room, renamed'), JSON.stringify((sceneNow.body.tour?.scenes || []).map((s) => s.name.en)));
await browser.close();
await call('DELETE', `/properties/${id}`, ownerTok);
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
