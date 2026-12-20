// Deleting your own review happened on one click: no question, no undo, and the text you wrote was
// gone. Every other destructive action in the app asks first (a listing, a tour room). This writes a
// review as its author, presses Remove, and watches what the page does.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
const admin = await j(await post('/auth/login', null, { email: 'admin@darview.local', password: 'Admin1234' }));
if (!owner.accessToken || !admin.accessToken) { console.log('SKIP seeded logins failed'); process.exit(0); }
const stamp = Date.now();
const listing = await j(await post('/properties', owner.accessToken, {
  title: { ar: `إعلان فحص حذف التقييم ${stamp}`, en: `Review remove confirm ${stamp}` },
  description: { ar: 'وصف عربي لفحص تأكيد حذف التقييم، طويل بما يكفي للحد الأدنى', en: 'English description for the review remove confirm check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_100_000, area: 110, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: `${stamp} Remove Street`, lat: 30.05, lng: 31.3, amenities: [],
}));
const id = listing.property?.id;
if (!id) { console.log('SKIP could not seed the listing'); process.exit(0); }
const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: `Bearer ${owner.accessToken}` }, body: form });
await post(`/properties/${id}/submit`, owner.accessToken);
await post(`/admin/properties/${id}/approve`, admin.accessToken);

const email = `revdel${stamp}@darview.local`;
const password = 'Password1';
const reg = await j(await post('/auth/register', null, { name: 'Review Writer', email, phone: `+2012${String(stamp).slice(-8)}`, password, role: 'BUYER' }));
if (!reg.accessToken) { console.log('SKIP could not register the reviewer'); await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); process.exit(0); }
const TEXT = 'The balcony view was the best part of this flat.';
const created = await post(`/properties/${id}/reviews`, reg.accessToken, { rating: 4, comment: TEXT });
if (created.status !== 201) { console.log('SKIP could not post the review', created.status); await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); process.exit(0); }
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, email, password);
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(800);
await page.goto(`${WEB}/properties/${id}`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=review-item]', { timeout: 20000 });
await page.waitForTimeout(1200);
const items = async () => page.locator('[data-testid=review-item]').count();
const remove = page.locator('[data-testid=review-item] button', { hasText: /Delete my review|حذف تقييمي/ }).first();
check('the review is there with its delete button', (await items()) === 1 && (await remove.count()) === 1, String(await items()));

await remove.click();
await page.waitForTimeout(900);
const stillThere = (await items()) === 1;
const asked = await page.locator('[data-testid=review-remove-confirm]').count();
check('pressing remove asks before deleting the review', asked === 1, JSON.stringify({ stillThere, asked }));
check('the review is still on the page after the question', stillThere, String(await items()));

if (asked === 1) {
  await page.locator('[data-testid=review-remove-cancel]').click();
  await page.waitForTimeout(600);
  check('cancelling keeps the review', (await items()) === 1 && (await page.locator('[data-testid=review-remove-confirm]').count()) === 0, String(await items()));
  const focused = await page.evaluate(() => document.activeElement?.textContent?.trim() || '');
  check('cancelling puts focus back on the remove button', /Delete my review|حذف تقييمي/.test(focused), JSON.stringify(focused));
  await page.locator('[data-testid=review-item] button', { hasText: /Delete my review|حذف تقييمي/ }).first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/downloads/reviews-remove-confirm.png' });
  await page.locator("[data-testid=review-remove-yes]").click();
  await page.waitForTimeout(1800);
  check('confirming removes the review', (await items()) === 0, String(await items()));
  const left = await j(await fetch(`${API}/properties/${id}/reviews`, { headers: { Authorization: `Bearer ${reg.accessToken}` } }));
  check('confirming removes it on the server too', (left.data || []).length === 0, JSON.stringify((left.data || []).length));
  const note = await page.locator('body').innerText().catch(() => '');
  check('the note says the review was deleted, not posted', /Review deleted/.test(note) && !/Review posted/.test(note), JSON.stringify(note.match(/Review (deleted|posted)/g)));
}
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
