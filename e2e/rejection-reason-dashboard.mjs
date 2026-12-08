// A rejected listing told its owner it was rejected and nothing else: the reason the admin typed was
// only visible inside the edit form, and the dashboard payload did not even carry it.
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
const REASON = `The photos do not show the kitchen. ${stamp}`;
const listing = await j(await post('/properties', owner.accessToken, {
  title: { ar: `إعلان فحص سبب الرفض ${stamp}`, en: `Rejection reason ${stamp}` },
  description: { ar: 'وصف عربي لفحص سبب الرفض، طويل بما يكفي للحد الأدنى المطلوب', en: 'English description for the rejection reason check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_300_000, area: 120, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: `${stamp} Reject Street`, lat: 30.05, lng: 31.3, amenities: [],
}));
const id = listing.property?.id;
if (!id) { console.log('SKIP could not seed the listing'); process.exit(0); }
const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: `Bearer ${owner.accessToken}` }, body: form });
await post(`/properties/${id}/submit`, owner.accessToken);
const rejected = await post(`/admin/properties/${id}/reject`, admin.accessToken, { reason: REASON });
if (rejected.status >= 300) { console.log('SKIP could not reject', rejected.status); await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); process.exit(0); }
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); };

const mine = await j(await fetch(`${API}/properties/mine?limit=50`, { headers: { Authorization: `Bearer ${owner.accessToken}` } }));
const row = (mine.data || []).find((p) => p.id === id);
check('the dashboard payload carries the rejection reason', (row?.rejectionReason || '') === REASON, JSON.stringify(row?.rejectionReason ?? null));

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=listing-table]', { timeout: 20000 });
await page.waitForTimeout(2000);
const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
check('the dashboard shows the reason the listing was rejected', body.includes(REASON), JSON.stringify(body.includes(REASON)));
check('the dashboard still shows the rejected status', /REJECTED|مرفوض/i.test(body), JSON.stringify(body.match(/REJECTED|مرفوض/gi)));
await page.screenshot({ path: '/downloads/rejection-reason-dashboard.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
