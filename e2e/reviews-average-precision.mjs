// The review summary printed the average with no decimals, so 4.7 average reviews read "5 average" -
// the same overstatement the compare table already avoids by showing one decimal. Three reviews of
// 5, 5 and 4 average 4.7.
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
  title: { ar: `إعلان فحص متوسط التقييم ${stamp}`, en: `Rating average ${stamp}` },
  description: { ar: 'وصف عربي لفحص متوسط التقييم، طويل بما يكفي للحد الأدنى', en: 'English description for the rating average check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_000_000, area: 100, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: `${stamp} Rating Street`, lat: 30.05, lng: 31.3, amenities: [],
}));
const id = listing.property?.id;
if (!id) { console.log('SKIP could not seed the listing'); process.exit(0); }
const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: `Bearer ${owner.accessToken}` }, body: form });
await post(`/properties/${id}/submit`, owner.accessToken);
await post(`/admin/properties/${id}/approve`, admin.accessToken);
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); };

// 5, 5 and 4 average 4.7 after the server rounds to one decimal.
let made = 0;
for (const [i, rating] of [5, 5, 4].entries()) {
  const email = `avg${stamp}_${i}@darview.local`;
  const reg = await j(await post('/auth/register', null, { name: `Rater ${i}`, email, phone: `+2013${String(stamp).slice(-5)}${String(i).padStart(3, '0')}`, password: 'Password1', role: 'BUYER' }));
  if (!reg.accessToken) break;
  const r = await post(`/properties/${id}/reviews`, reg.accessToken, { rating, comment: `Rating ${rating}` });
  if (r.status !== 201) break;
  made++;
}
if (made !== 3) { console.log('SKIP only', made, 'reviews landed'); await cleanup(); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await page.goto(`${WEB}/properties/${id}`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=reviews-summary]', { timeout: 20000 });
await page.waitForTimeout(1200);
const summary = (await page.locator('[data-testid=reviews-summary]').innerText()).replace(/\s+/g, ' ');
check('the summary states the average with one decimal', /4[.,]7/.test(summary), JSON.stringify(summary));
check('the summary does not round the average up to a whole number', !/\b5\s+(average|متوسط)/.test(summary), JSON.stringify(summary));
check('the summary still says how many reviews there are', /\b3\b/.test(summary), JSON.stringify(summary));

await page.screenshot({ path: '/downloads/reviews-average-precision.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
