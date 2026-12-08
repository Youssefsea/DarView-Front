// The compare table marks a "best" cell per row. On a tie it still marked one of the two, so a table
// of two identical homes said one of them was best. This compares equal homes and different ones.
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
const seed = async (price, area, tag) => {
  const c = await j(await post('/properties', owner.accessToken, {
    title: { ar: `إعلان فحص التعادل ${tag}`, en: `Compare tie check ${stamp}-${tag}` },
    description: { ar: 'وصف عربي لفحص تعادل المقارنة، طويل بما يكفي للحد الأدنى', en: 'English description for the compare tie check, long enough' },
    type: 'APARTMENT', purpose: 'SALE', price, area, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${tag} Tie Street`, lat: 30.05, lng: 31.3, amenities: [],
  }));
  const id = c.property?.id; if (!id) return null;
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
  await post(`/properties/${id}/submit`, owner.accessToken);
  await post(`/admin/properties/${id}/approve`, admin.accessToken);
  return id;
};
const twinA = await seed(2_000_000, 100, 'A');
const twinB = await seed(2_000_000, 100, 'B');
const big = await seed(3_000_000, 200, 'C');
if (!twinA || !twinB || !big) { console.log('SKIP could not seed the listings'); process.exit(0); }
const cleanup = async () => { for (const id of [twinA, twinB, big]) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
const open = async (ids) => {
  await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' });
  await page.evaluate((list) => localStorage.setItem('dv-compare', JSON.stringify({ state: { ids: list }, version: 0 })), ids);
  await page.goto(WEB + '/compare', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid=compare-table]', { timeout: 20000 });
  await page.waitForTimeout(1500);
};
const rowText = async (label) => page.locator('[data-testid=compare-table] tbody tr', { hasText: label }).first().innerText().catch(() => '');

await open([twinA, twinB]);
const priceTie = await rowText('Price');
check('two homes at the same price: neither is called best on price', !/best/i.test(priceTie), JSON.stringify(priceTie.replace(/\s+/g, ' ')));
const areaTie = await rowText('Area (m²)');
check('two homes of the same area: neither is called best on area', !/best/i.test(areaTie), JSON.stringify(areaTie.replace(/\s+/g, ' ')));
await page.screenshot({ path: '/downloads/compare-tie.png' });

await open([twinA, big]);
const areaDiff = await rowText('Area (m²)');
check('a larger home is still called best on area', /best/i.test(areaDiff), JSON.stringify(areaDiff.replace(/\s+/g, ' ')));
const priceDiff = await rowText('Price');
check('the cheaper home is still called best on price', /best/i.test(priceDiff), JSON.stringify(priceDiff.replace(/\s+/g, ' ')));
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
