// The search page keeps its page number in the URL; the review list does not. So a review link shared
// at page two, or a reload after paging, dropped the reader back on page one with no way to tell.
// This opens a property at ?page=2 and expects the list to be on page two, then checks the pager
// writes the page into the URL.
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
const listing = await j(await post('/properties', owner.accessToken, {
  title: { ar: `إعلان فحص صفحة التقييمات ${stamp}`, en: `Review page url ${stamp}` },
  description: { ar: 'وصف عربي لفحص رقم صفحة التقييمات في الرابط، طويل بما يكفي', en: 'English description for the review page url check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_000_000, area: 100, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: `${stamp} Page Street`, lat: 30.05, lng: 31.3, amenities: [],
}));
const id = listing.property?.id;
if (!id) { console.log('SKIP could not seed the listing'); process.exit(0); }
const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
await post(`/properties/${id}/submit`, owner.accessToken);
await post(`/admin/properties/${id}/approve`, admin.accessToken);
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); };

// Eleven reviews at ten per page: page two holds one.
let made = 0;
for (let i = 0; i < 11; i++) {
  const email = `pg${stamp}_${i}@darview.local`;
  const reg = await j(await post('/auth/register', null, { name: `Pager ${i}`, email, phone: `+2011${String(stamp).slice(-5)}${String(i).padStart(3, '0')}`, password: 'Password1', role: 'BUYER' }));
  if (!reg.accessToken) break;
  const r = await post(`/properties/${id}/reviews`, reg.accessToken, { rating: 5, comment: `Review ${i}` });
  if (r.status !== 201) break;
  made++;
}
if (made !== 11) { console.log('SKIP only', made, 'reviews landed'); await cleanup(); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
const items = async () => page.locator('[data-testid=review-item]').count();
const clickPager = async (re) => {
  const b = page.locator('[data-testid=reviews] nav[aria-label=Pagination] button', { hasText: re }).first();
  if (!(await b.count()) || !(await b.isEnabled().catch(() => false))) return false;
  await b.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return true;
};
const pagerText = async () => (await page.locator('[data-testid=reviews] nav[aria-label=Pagination]').innerText().catch(() => '')).replace(/\s+/g, ' ');

await page.goto(`${WEB}/properties/${id}?page=2`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=reviews]', { timeout: 20000 });
await page.waitForTimeout(1500);
check('a link to page two opens the review list on page two', (await items()) === 1 && /2 \/ 2/.test(await pagerText()), `${await items()} items, pager ${JSON.stringify(await pagerText())}`);

await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
check('reloading keeps the page', (await items()) === 1, `${await items()} items`);

const wentBack = await clickPager(/previous/i);
const urlAfter = new URL(page.url()).search;
check('paging back to the first page drops the page from the URL', wentBack && (await items()) === 10 && !/[?&]page=/.test(urlAfter), `${await items()} items, url ${JSON.stringify(urlAfter)}`);

const wentNext = await clickPager(/next/i);
const urlNext = new URL(page.url()).search;
check('paging forward writes the page into the URL', wentNext && /[?&]page=2/.test(urlNext) && (await items()) === 1, `${await items()} items, url ${JSON.stringify(urlNext)}`);

await page.screenshot({ path: '/downloads/reviews-page-url.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
