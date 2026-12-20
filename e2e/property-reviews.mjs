// The API has always accepted reviews (POST /properties/:id/reviews) and the compare table
// prints "4.8 (12)", but nothing in the app lists a review and no page offers a way to write
// one: the rating is a number with no source behind it. This suite builds a listing, has a
// buyer review it, and checks that the property page shows the reviews behind the rating and
// refuses a review from the listing's own owner.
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
const comment = 'Bright flat, the tour matched the photos. E2E ' + stamp;
const created = await call('POST', '/properties', ownerTok, {
  title: { ar: 'إعلان تقييمات', en: 'Reviews check ' + stamp },
  description: { ar: 'وصف عربي لإعلان التقييمات يكفي للحد الأدنى المطلوب', en: 'English description for the reviews check, long enough to pass.' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_400_000, area: 140, rooms: 3, bathrooms: 2,
  city: 'Cairo', district: 'Zamalek', address: '9 Reviews Street', lat: 30.06, lng: 31.22, amenities: [],
});
const id = created.body.property?.id;
if (!id) { console.log('SKIP could not create the listing', JSON.stringify(created.body).slice(0, 200)); process.exit(0); }
const photo = new FormData();
photo.append('files', new Blob([fs.readFileSync('e2e/fixtures/photo1.jpg')], { type: 'image/jpeg' }), 'photo1.jpg');
const up = await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + ownerTok }, body: photo });
check('a photo uploads so the listing can be submitted', up.status === 201, String(up.status));
const sub = await call('POST', `/properties/${id}/submit`, ownerTok);
check('the listing is submitted for review', sub.status === 200, JSON.stringify(sub.body).slice(0, 120));
const appr = await call('POST', `/admin/properties/${id}/approve`, adminTok);
check('the listing is approved so it has a public page', appr.status === 200, String(appr.status));

// A buyer writes the first review.
const made = await call('POST', `/properties/${id}/reviews`, buyerTok, { rating: 4, comment });
check('a buyer can review an approved listing', made.status === 201, JSON.stringify(made.body).slice(0, 200));

// The listing's own owner must not be able to rate it.
const self = await call('POST', `/properties/${id}/reviews`, ownerTok, { rating: 5, comment: 'Best flat I ever listed' });
check('the owner cannot review their own listing', self.status === 403 || self.status === 409, String(self.status) + ' ' + JSON.stringify(self.body).slice(0, 120));

// The reviews behind the rating must be readable.
const list = await call('GET', `/properties/${id}/reviews`, null);
check('the reviews are readable on the public API', list.status === 200, String(list.status));
check('the list carries the review and the average', (list.body.data || []).some((r) => r.comment === comment) && list.body.averageRating === 4, JSON.stringify(list.body).slice(0, 220));

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const go = async (email, password) => { await login(page, email, password); await page.waitForTimeout(2200); await page.goto(`${WEB}/properties/${id}`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500); };
const seen = () => page.evaluate(() => {
  const sec = document.querySelector('[data-testid=reviews]');
  return {
    section: !!sec,
    text: sec ? sec.innerText.replace(/\s+/g, ' ').slice(0, 300) : document.body.innerText.replace(/\s+/g, ' ').slice(0, 160),
    items: document.querySelectorAll('[data-testid=review-item]').length,
    form: !!document.querySelector('[data-testid=review-form]'),
    hasComment: /Bright flat, the tour matched the photos/.test(document.body.innerText),
  };
});

// Buyer: sees the review that is behind the rating, and no second-review form.
await go('buyer@darview.local', 'Buyer1234');
let s = await seen();
check('the property page has a reviews section', s.section, JSON.stringify(s.text).slice(0, 200));
check('it lists the review the rating is built from', s.items >= 1 && s.hasComment, JSON.stringify(s).slice(0, 260));
check('a buyer who already reviewed is not offered the form again', !s.form, JSON.stringify(s.text).slice(0, 160));
await page.locator('[data-testid=reviews]').scrollIntoViewIfNeeded(); await page.waitForTimeout(500);
await page.screenshot({ path: '/downloads/property-reviews-buyer.png' });

// Owner: no form, and a plain reason.
await go('owner@darview.local', 'Owner1234');
s = await seen();
check('the owner of the listing is not offered the review form', !s.form, JSON.stringify(s.text).slice(0, 160));
check('the owner is told why', /own listing/i.test(s.text), JSON.stringify(s.text).slice(0, 220));
await page.locator('[data-testid=reviews]').scrollIntoViewIfNeeded(); await page.waitForTimeout(500);
await page.screenshot({ path: '/downloads/property-reviews-owner.png' });

// An empty listing says so instead of showing an empty box.
const empty = await call('POST', '/properties', ownerTok, {
  title: { ar: 'إعلان بلا تقييمات', en: 'No reviews yet ' + stamp },
  description: { ar: 'وصف عربي لإعلان بلا تقييمات يكفي للحد الأدنى المطلوب', en: 'English description for the empty reviews check, long enough.' },
  type: 'VILLA', purpose: 'RENT', price: 30_000, area: 300, rooms: 5, bathrooms: 3,
  city: 'Giza', address: '11 Quiet Street', lat: 30.01, lng: 31.2, amenities: [],
});
const emptyId = empty.body.property?.id;
if (emptyId) {
  const photo2 = new FormData();
  photo2.append('files', new Blob([fs.readFileSync('e2e/fixtures/photo1.jpg')], { type: 'image/jpeg' }), 'photo1.jpg');
  await fetch(`${API}/properties/${emptyId}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + ownerTok }, body: photo2 });
  await call('POST', `/properties/${emptyId}/submit`, ownerTok);
  await call('POST', `/admin/properties/${emptyId}/approve`, adminTok);
  await page.goto(`${WEB}/properties/${emptyId}`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500);
  const e = await page.evaluate(() => { const sec = document.querySelector('[data-testid=reviews]'); return { section: !!sec, text: sec ? sec.innerText.replace(/\s+/g, ' ') : '' }; });
  check('a listing with no reviews says so', e.section && /no reviews/i.test(e.text), JSON.stringify(e).slice(0, 200));
  await call('DELETE', `/properties/${emptyId}`, ownerTok);
}

await browser.close();
await call('DELETE', `/properties/${id}`, ownerTok);
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
