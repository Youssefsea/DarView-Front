// The "you already reviewed this home" note was decided from the page on screen: the reader's own
// review was found by scanning the ten rows the API had just returned. Once eleven people reviewed
// after them, their review fell to page two and the page offered the review form again - a form that
// cannot work, because the API refuses a second review for the same home with a bare conflict.
// This seeds that exact situation and expects the page to know the reader already reviewed, and to
// point at the page where their review actually is.
import { launch, login, WEB } from './helpers.mjs';
import fs from 'fs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t, status: r.status }; } };
const call = async (method, path, token, body) => {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await j(r) };
};
const tok = async (email, password) => (await call('POST', '/auth/login', null, { email, password })).body.accessToken;

const ownerTok = await tok('owner@darview.local', 'Owner1234');
const buyerTok = await tok('buyer@darview.local', 'Buyer1234');
const adminTok = await tok('admin@darview.local', 'Admin1234');
if (!ownerTok || !buyerTok || !adminTok) { console.log('SKIP a seeded login failed'); process.exit(0); }

const stamp = Date.now();
const mineComment = 'My own review, written first. E2E ' + stamp;
const created = await call('POST', '/properties', ownerTok, {
  title: { ar: 'إعلان تقييم متأخر', en: 'Review on a later page ' + stamp },
  description: { ar: 'وصف عربي لإعلان فحص التقييم المتأخر، طويل بما يكفي للحد الأدنى', en: 'English description for the later-page review check, long enough.' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_100_000, area: 130, rooms: 3, bathrooms: 2,
  city: 'Cairo', district: 'Zamalek', address: `${stamp} Later Page Street`, lat: 30.06, lng: 31.22, amenities: [],
});
const id = created.body.property?.id;
if (!id) { console.log('SKIP could not create the listing', JSON.stringify(created.body).slice(0, 200)); process.exit(0); }
const photo = new FormData();
photo.append('files', new Blob([fs.readFileSync('e2e/fixtures/photo1.jpg')], { type: 'image/jpeg' }), 'photo1.jpg');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + ownerTok }, body: photo });
await call('POST', `/properties/${id}/submit`, ownerTok);
const appr = await call('POST', `/admin/properties/${id}/approve`, adminTok);
if (appr.status !== 200) { console.log('SKIP could not approve the listing', String(appr.status)); process.exit(0); }
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${ownerTok}` } }); };

// The buyer reviews first; eleven readers review after them, so their review is pushed to page two.
const mineMade = await call('POST', `/properties/${id}/reviews`, buyerTok, { rating: 4, comment: mineComment });
if (mineMade.status !== 201) { console.log('SKIP could not post the first review', JSON.stringify(mineMade.body).slice(0, 160)); await cleanup(); process.exit(0); }
let made = 0;
for (let i = 0; i < 11; i++) {
  const reg = await call('POST', '/auth/register', null, { name: `Later ${i}`, email: `later${stamp}_${i}@darview.local`, phone: `+2012${String(stamp).slice(-5)}${String(i).padStart(3, '0')}`, password: 'Password1', role: 'BUYER' });
  if (!reg.body.accessToken) break;
  const r = await call('POST', `/properties/${id}/reviews`, reg.body.accessToken, { rating: 5, comment: `Later review ${i}` });
  if (r.status !== 201) break;
  made++;
}
if (made !== 11) { console.log('SKIP only', made, 'later reviews landed'); await cleanup(); process.exit(0); }

// The API answers "did the caller review this home?" for any page of the list.
// Ten per page, the size the review list asks for: the buyer's review is the eleventh, so it is on page two.
const asBuyer = await call('GET', `/properties/${id}/reviews?limit=10`, buyerTok);
const asAnon = await call('GET', `/properties/${id}/reviews?limit=10`, null);
check('the review list names the caller\'s own review', asBuyer.body.mine?.comment === mineComment, JSON.stringify(asBuyer.body.mine ?? null).slice(0, 120));
check('and says which page it is on', asBuyer.body.minePage === 2, String(asBuyer.body.minePage));
check('the page on screen does not hold it', !(asBuyer.body.data || []).some((r) => r.comment === mineComment), `${(asBuyer.body.data || []).length} rows`);
check('an anonymous reader is told nothing personal', asAnon.body.mine === null && asAnon.body.minePage === null, JSON.stringify({ mine: asAnon.body.mine, page: asAnon.body.minePage }));

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'buyer@darview.local', 'Buyer1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/properties/${id}`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=reviews]', { timeout: 20000 });
await page.waitForTimeout(1500);

const already = await page.locator('[data-testid=reviews-already]').count();
const form = await page.locator('[data-testid=review-form]').count();
check('a reader who already reviewed is told so, even from another page', already === 1, `${already} note(s)`);
check('and is not offered the review form again', form === 0, `${form} form(s)`);

const link = page.locator('[data-testid=my-review-link]');
const linkCount = await link.count();
check('the note points at the page holding their review', linkCount === 1, `${linkCount} link(s)`);
if (linkCount === 1) {
  await link.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const text = (await page.locator('[data-testid=reviews]').innerText().catch(() => '')).replace(/\s+/g, ' ');
  check('following it shows their review', text.includes(mineComment), text.slice(0, 160));
  check('and the address carries the page', /[?&]page=2/.test(new URL(page.url()).search), new URL(page.url()).search);
}

await page.screenshot({ path: '/downloads/reviews-mine-other-page.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
