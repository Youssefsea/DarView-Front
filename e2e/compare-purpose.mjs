// The compare table never said whether a home is for sale or for rent, and it marked a "best" price
// across both: a 15,000-a-month rental came out "cheapest" next to a 3,000,000 sale. This compares a
// rental with a sale and checks the table says which is which and stops calling either cheapest.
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
const seed = async (purpose, price, tag) => {
  const c = await j(await post('/properties', owner.accessToken, {
    title: { ar: `إعلان فحص المقارنة ${tag}`, en: `Compare purpose check ${stamp}-${tag}` },
    description: { ar: 'وصف عربي لفحص المقارنة بين البيع والإيجار، طويل بما يكفي', en: 'English description for the compare purpose check, long enough' },
    type: 'APARTMENT', purpose, price, area: 100, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${tag} Compare Street`, lat: 30.05, lng: 31.3, amenities: [],
  }));
  const id = c.property?.id; if (!id) return null;
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
  await post(`/properties/${id}/submit`, owner.accessToken);
  await post(`/admin/properties/${id}/approve`, admin.accessToken);
  return id;
};
const saleA = await seed('SALE', 2_000_000, 'A');
const saleB = await seed('SALE', 3_000_000, 'B');
const rent = await seed('RENT', 15_000, 'C');
if (!saleA || !saleB || !rent) { console.log('SKIP could not seed the listings'); process.exit(0); }
const cleanup = async () => { for (const id of [saleA, saleB, rent]) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); };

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

await open([saleA, rent]);
const table = await page.locator('[data-testid=compare-table]').innerText();
check('the table says which home is for sale and which for rent', /\bSale\b/.test(table) && /\bRent\b/.test(table), JSON.stringify(table.replace(/\s+/g, ' ').slice(0, 160)));
const priceRow = await rowText('Price');
check('a monthly rent is not called the cheapest price against a sale price', !/best/i.test(priceRow), JSON.stringify(priceRow.replace(/\s+/g, ' ').slice(0, 160)));
await page.screenshot({ path: '/downloads/compare-purpose.png' });

await open([saleA, saleB]);
const sameRow = await rowText('Price');
check('two sale homes still get a cheapest marker', /best/i.test(sameRow), JSON.stringify(sameRow.replace(/\s+/g, ' ').slice(0, 160)));
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
