// The saved homes list is paged twelve at a time. Its page number lived only in the tab, so a reload or
// a bookmark always landed back on page one. The search results and the review list keep their page in
// the address; this is the same treatment for the saved list.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
const admin = await j(await post('/auth/login', null, { email: 'admin@darview.local', password: 'Admin1234' }));
const buyer = await j(await post('/auth/login', null, { email: 'buyer@darview.local', password: 'Buyer1234' }));
if (!owner.accessToken || !admin.accessToken || !buyer.accessToken) { console.log('SKIP seeded logins failed'); process.exit(0); }
const stamp = Date.now();
const saved = [];
for (let i = 0; i < 13; i++) {
  const c = await j(await post('/properties', owner.accessToken, {
    title: { ar: `إعلان فحص صفحة المحفوظات ${stamp}-${i}`, en: `Saved page check ${stamp}-${i}` },
    description: { ar: 'وصف عربي لفحص صفحة المحفوظات، طويل بما يكفي للحد الأدنى', en: 'English description for the saved page check, long enough' },
    type: 'APARTMENT', purpose: 'SALE', price: 1_000_000 + i * 1000, area: 100, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${i} ${stamp} Saved Street`, lat: 30.05, lng: 31.3, amenities: [],
  }));
  const id = c.property?.id; if (!id) break;
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: `Bearer ${owner.accessToken}` }, body: form });
  await post(`/properties/${id}/submit`, owner.accessToken);
  await post(`/admin/properties/${id}/approve`, admin.accessToken);
  await fetch(`${API}/favorites/${id}`, { method: 'PUT', headers: { Authorization: `Bearer ${buyer.accessToken}` } });
  saved.push(id);
}
if (saved.length !== 13) { console.log('SKIP only', saved.length, 'saved homes landed'); for (const id of saved) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); process.exit(0); }
const cleanup = async () => { for (const id of saved) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'buyer@darview.local', 'Buyer1234');
await page.waitForTimeout(2500);
await page.goto(`${WEB}/favorites?page=2`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const cards = async () => page.locator('a[href^="/properties/"]').count();
const pager = async () => (await page.locator('nav[aria-label=Pagination]').innerText().catch(() => '')).replace(/\s+/g, ' ');
const onTwo = await pager();
check('a link to page two opens the saved list on page two', /Page 2 \//.test(onTwo), JSON.stringify(onTwo));

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
check('reloading keeps the page', /Page 2 \//.test(await pager()), JSON.stringify(await pager()));

const prev = page.locator('nav[aria-label=Pagination] button', { hasText: /previous/i }).first();
if (await prev.count()) { await prev.click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(1500); }
const urlAfter = new URL(page.url()).search;
check('paging back to the first page drops the page from the address', !/[?&]page=/.test(urlAfter) && /Page 1 \//.test(await pager()), JSON.stringify(urlAfter));

await page.screenshot({ path: '/downloads/favorites-page-url.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
