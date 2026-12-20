// A review list is paged ten at a time. Deleting the only review on the last page left the page
// empty while the summary above it still counted twelve reviews, and the pager disappeared with it,
// so the reader saw "12 reviews" over nothing and no way back. This seeds thirteen reviews, deletes
// the one on page two, and expects the list to step back to page one.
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
  title: { ar: `إعلان فحص ترقيم التقييمات ${stamp}`, en: `Review paging check ${stamp}` },
  description: { ar: 'وصف عربي لفحص ترقيم التقييمات، طويل بما يكفي للحد الأدنى', en: 'English description for the review paging check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_000_000, area: 100, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: `${stamp} Review Street`, lat: 30.05, lng: 31.3, amenities: [],
}));
const id = listing.property?.id;
if (!id) { console.log('SKIP could not seed the listing'); process.exit(0); }
const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
await post(`/properties/${id}/submit`, owner.accessToken);
await post(`/admin/properties/${id}/approve`, admin.accessToken);

// Eleven reviewers, so the last page holds exactly one review: the first one written, since the
// list is newest first. That reviewer is the one who can delete it.
const reviewers = [];
for (let i = 0; i < 11; i++) {
  const email = `rev${stamp}_${i}@darview.local`;
  const reg = await j(await post('/auth/register', null, { name: `Reviewer ${i}`, email, phone: `+2010${String(stamp).slice(-5)}${String(i).padStart(3, '0')}`, password: 'Password1', role: 'BUYER' }));
  if (!reg.accessToken) { console.log('SKIP could not register reviewer', i, JSON.stringify(reg).slice(0, 120)); break; }
  const r = await post(`/properties/${id}/reviews`, reg.accessToken, { rating: 5, comment: `Review ${i} for the paging check` });
  if (r.status !== 201) { console.log('SKIP could not post review', i, r.status, JSON.stringify(await j(r)).slice(0, 120)); break; }
  reviewers.push({ email, token: reg.accessToken });
}
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); };
if (reviewers.length !== 11) { await cleanup(); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await page.goto(WEB + '/login');
await page.fill('input[type=email]', reviewers[0].email);
await page.fill('input[type=password]', 'Password1');
await page.click('button[type=submit]');
await page.waitForTimeout(1500);
await page.goto(WEB + '/properties/' + id, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=reviews]', { timeout: 20000 });
await page.waitForTimeout(1200);

const summary = async () => (await page.locator('[data-testid=reviews-summary]').innerText().catch(() => '')).replace(/\s+/g, ' ');
const items = async () => page.locator('[data-testid=review-item]').count();
const pager = async () => (await page.locator('[data-testid=reviews] nav[aria-label=Pagination]').innerText().catch(() => '')).replace(/\s+/g, ' ');

check('the first page shows ten reviews and a second page', (await items()) === 10 && /2/.test(await pager()), `${await items()} items, pager ${JSON.stringify(await pager())}`);
await page.locator('[data-testid=reviews] nav[aria-label=Pagination] button', { hasText: /next/i }).click();
await page.waitForTimeout(1200);
check('page two holds the single oldest review', (await items()) === 1, `${await items()} items`);

// Deleting a review now asks first (r67), so the suite has to answer the question the product asks.
await page.locator('[data-testid=review-item] button', { hasText: /delete/i }).click();
await page.locator('[data-testid=review-remove-yes]').click();
await page.waitForTimeout(2000);

const after = await items();
const summaryAfter = await summary();
const pagerAfter = await pager();
check('deleting the only review on the last page steps back to the page that still has reviews', after === 10, `${after} items shown, summary ${JSON.stringify(summaryAfter)}`);
check('the list is not left empty while the summary still counts reviews', !(after === 0 && /10/.test(summaryAfter)), `items ${after}, summary ${JSON.stringify(summaryAfter)}`);
check('the count follows the deletion', /10/.test(summaryAfter), JSON.stringify(summaryAfter));
await page.screenshot({ path: '/downloads/reviews-page-clamp.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
