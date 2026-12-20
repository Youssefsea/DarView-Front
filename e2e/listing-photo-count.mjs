// A listing can hold 40 photos; the form never said so and never said how many it had, so an owner
// only found the cap when an upload failed with "A listing can have at most 40 photos". This checks
// the media section states how many photos the listing has out of that cap, and that it keeps up.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const CAP = 40;
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP owner login failed'); process.exit(0); }
const token = owner.accessToken;
const stamp = Date.now();
const c = await j(await post('/properties', token, {
  title: { ar: `إعلان فحص عدد الصور ${stamp}`, en: `Photo count check ${stamp}` },
  description: { ar: 'وصف عربي لفحص عدد الصور، طويل بما يكفي للحد الأدنى المطلوب', en: 'English description for the photo count check, long enough to pass' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_200_000, area: 110, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: '9 Count Street', lat: 30.05, lng: 31.3, amenities: [],
}));
const id = c.property?.id;
if (!id) { console.log('SKIP could not seed a listing'); process.exit(0); }
for (let i = 0; i < 3; i++) {
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), `p${i}.png`);
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: form });
}
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } }); };
const read = async () => (await j(await fetch(`${API}/properties/${id}`, { headers: { Authorization: 'Bearer ' + token } }))).property?.images?.length ?? 0;
const before = await read();
if (before < 3) { console.log('SKIP only', before, 'photos landed'); await cleanup(); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard/listings/${id}`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=image-list] li', { timeout: 20000 });
await page.waitForTimeout(1200);

const text = await page.locator('[data-testid=photo-count]').first().textContent({ timeout: 4000 }).catch(() => null);
check('the media section states the photos used out of the cap', text !== null && new RegExp(`\\b${before}\\b`).test(text) && new RegExp(`\\b${CAP}\\b`).test(text), JSON.stringify(text));
await page.screenshot({ path: '/downloads/listing-photo-count.png' });

// Removing a photo has to move the count, or the number is decoration.
const remove = page.locator('[data-testid=image-list] li').last().getByRole('button', { name: /remove|إزالة/i }).first();
if (await remove.count()) {
  await remove.click();
  // Deleting a photo asks first since rebuild 96, so the suite confirms like a person would.
  await page.locator('[data-testid=confirm-remove-photo]').click();
  await page.waitForTimeout(2000);
  const afterText = await page.locator('[data-testid=photo-count]').first().textContent({ timeout: 4000 }).catch(() => null);
  const after = await read();
  check('removing a photo lowers the count', after === before - 1 && afterText !== null && new RegExp(`\\b${after}\\b`).test(afterText), `${JSON.stringify(afterText)} api ${after}`);
} else {
  check('removing a photo lowers the count', false, 'no remove button found');
}
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
