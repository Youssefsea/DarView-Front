// The comparison lives in the browser's storage, so a comparison could not be sent to anyone: a link to
// /compare opened empty on any other browser. The address now carries the selected ids, which makes a
// comparison shareable and survives a reload.
import { launch, WEB } from './helpers.mjs';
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
const seed = async (tag, price) => {
  const c = await j(await post('/properties', owner.accessToken, {
    title: { ar: `إعلان فحص رابط المقارنة ${tag} ${stamp}`, en: `Compare url ${tag} ${stamp}` },
    description: { ar: 'وصف عربي لفحص رابط المقارنة، طويل بما يكفي للحد الأدنى', en: 'English description for the compare url check, long enough' },
    type: 'APARTMENT', purpose: 'SALE', price, area: 100, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${tag} ${stamp} Link Street`, lat: 30.05, lng: 31.3, amenities: [],
  }));
  const id = c.property?.id; if (!id) return null;
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
  await post(`/properties/${id}/submit`, owner.accessToken);
  await post(`/admin/properties/${id}/approve`, admin.accessToken);
  return id;
};
const a = await seed('A', 2_000_000);
const b = await seed('B', 3_000_000);
if (!a || !b) { console.log('SKIP could not seed the listings'); process.exit(0); }
const cleanup = async () => { for (const id of [a, b]) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); };

// A fresh browser: nothing in local storage, so only the address can supply the selection.
const { browser } = await launch({ viewport: { width: 1280, height: 950 } });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await page.goto(`${WEB}/compare?ids=${a},${b}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const table = await page.locator('[data-testid=compare-table]').count();
const text = await page.locator('main, body').first().innerText().catch(() => '');
check('a link with two homes opens the comparison', table === 1 && new RegExp(stamp).test(text), `${table} table(s), ${JSON.stringify(text.slice(0, 80))}`);
const cols = await page.locator('[data-testid=compare-table] thead th').count().catch(() => 0);
check('the comparison has both homes', cols >= 3, `${cols} header cells`);

const removeBtn = page.locator('[data-cmp-remove]').first();
const hadRemove = (await removeBtn.count()) > 0;
if (hadRemove) { await removeBtn.click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(1500); }
const urlAfter = new URL(page.url()).search;
check('removing a home drops it from the address', hadRemove && !/ids=/.test(urlAfter), JSON.stringify(urlAfter));

await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
