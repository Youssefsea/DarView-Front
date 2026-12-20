// Notifications point at a listing by id. When that listing leaves the market (archived by its
// owner, rejected, deleted) the row still links into a page that answers "This property is not
// available." with no explanation, so the reader cannot tell whether the app broke or the home
// is gone. The feed should say which it is.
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
const created = await call('POST', '/properties', ownerTok, {
  title: { ar: 'إعلان التنبيهات', en: 'Notification check ' + stamp },
  description: { ar: 'وصف عربي لإعلان التنبيهات يكفي للحد الأدنى المطلوب', en: 'English description for the notification check, long enough.' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_600_000, area: 115, rooms: 3, bathrooms: 2,
  city: 'Cairo', district: 'Dokki', address: '5 Notice Street', lat: 30.03, lng: 31.21, amenities: [],
});
const id = created.body.property?.id;
if (!id) { console.log('SKIP could not create the listing', JSON.stringify(created.body).slice(0, 160)); process.exit(0); }
const photo = new FormData();
photo.append('files', new Blob([fs.readFileSync('e2e/fixtures/photo1.jpg')], { type: 'image/jpeg' }), 'photo1.jpg');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + ownerTok }, body: photo });
await call('POST', `/properties/${id}/submit`, ownerTok);
await call('POST', `/admin/properties/${id}/approve`, adminTok);
// The buyer saves it, so the owner gets a NEW_FAVORITE notification about this listing.
await call('PUT', `/favorites/${id}`, buyerTok);

// The owner then takes it off the site.
check('the owner archives the listing', (await call('DELETE', `/properties/${id}`, ownerTok)).status === 204);
check('the archived listing page is gone even for its owner', (await call('GET', `/properties/${id}`, ownerTok)).status === 404);

const feed = await call('GET', '/notifications?limit=20', ownerTok);
const row = (feed.body.data || []).find((n) => n.data?.propertyId === id);
check('the feed still carries the notification about it', !!row, JSON.stringify(feed.body.data || []).slice(0, 160));
check('the API says the listing cannot be opened', row && row.propertyAvailable === false, JSON.stringify(row || {}).slice(0, 200));

const { browser, ctx } = await launch({ viewport: { width: 1100, height: 900 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/notifications`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const seen = await page.evaluate((pid) => {
  const items = Array.from(document.querySelectorAll('[data-ntf-id]'));
  const li = items.find((x) => /Notification check/.test(x.innerText));
  return {
    found: !!li,
    link: !!(li && li.querySelector('a[href*="/properties/"]')),
    text: li ? li.innerText.replace(/\s+/g, ' ') : '',
    all: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200),
  };
}, id);
check('the notification is in the feed', seen.found, JSON.stringify(seen.all).slice(0, 180));
check('it no longer links into a dead page', seen.found && !seen.link, JSON.stringify(seen.text).slice(0, 200));
check('the row says the listing is no longer available', /no longer available/i.test(seen.text), JSON.stringify(seen.text).slice(0, 200));
await page.screenshot({ path: '/downloads/notifications-unavailable.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
