// Two dead ends in the listing editor. A listing that no longer exists (deleted, or a link from an
// old tab) answered with a generic "Something went wrong" and a Retry that could never succeed; and
// another owner's listing opened as *your* edit form, which cannot save. Both should say what is
// actually true and offer the way back.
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
const adminTok = (await call('POST', '/auth/login', null, { email: 'admin@darview.local', password: 'Admin1234' })).body.accessToken;
if (!adminTok) { console.log('SKIP admin login failed'); process.exit(0); }

// A listing owned by somebody else, live and editable by them.
const stamp = Date.now();
const otherOwner = await call('POST', '/auth/register', null, { name: 'Other Owner', email: `other${stamp}@darview.local`, phone: `+2015${String(stamp).slice(-8)}`, password: 'Password1', role: 'OWNER' });
const otherTok = otherOwner.body.accessToken;
let otherListing = null;
if (otherTok) {
  const made = await call('POST', '/properties', otherTok, {
    title: { ar: 'إعلان مالك آخر', en: 'Someone else listing ' + stamp },
    description: { ar: 'وصف عربي لإعلان مالك آخر، طويل بما يكفي للحد الأدنى', en: 'English description for the other owner check, long enough.' },
    type: 'APARTMENT', purpose: 'SALE', price: 1_900_000, area: 110, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${stamp} Other Street`, lat: 30.04, lng: 31.24, amenities: [],
  });
  otherListing = made.body.property?.id ?? null;
  if (otherListing) {
    const photo = new FormData();
    photo.append('files', new Blob([fs.readFileSync('e2e/fixtures/photo1.jpg')], { type: 'image/jpeg' }), 'photo1.jpg');
    await fetch(`${API}/properties/${otherListing}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + otherTok }, body: photo });
    await call('POST', `/properties/${otherListing}/submit`, otherTok);
    await call('POST', `/admin/properties/${otherListing}/approve`, adminTok);
  }
}
const cleanup = async () => { if (otherListing) await fetch(`${API}/properties/${otherListing}`, { method: 'DELETE', headers: { Authorization: `Bearer ${otherTok}` } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);

// 1. A listing that is not there any more: a valid id that was deleted, and an address that never
// held a listing id at all (the API answers 404 and 422, neither of which changes on a retry).
for (const [label, path] of [['a deleted listing', '11111111-2222-4333-8444-555555555555'], ['an address that is not a listing id', `nope-${stamp}`]]) {
  await page.goto(`${WEB}/dashboard/listings/${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const missing = await page.locator('[data-testid=edit-missing]').count();
  const errorState = await page.locator('[data-testid=error-state]').count();
  const retry = await page.locator('[data-testid=error-state] button').count();
  check(`${label} says so`, missing === 1, `${missing} note(s), ${errorState} generic error(s)`);
  check(`${label} offers the way back to the dashboard`, missing === 1 && (await page.locator('[data-testid=edit-missing] a[href="/dashboard"]').count()) === 1, '');
  check(`${label} offers no retry that can never work`, retry === 0, `${retry} retry button(s)`);
}

// 2. Somebody else's listing must not open as your edit form.
if (!otherListing) { console.log('SKIP could not seed the other owner listing'); }
else {
  await page.goto(`${WEB}/dashboard/listings/${otherListing}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const notYours = await page.locator('[data-testid=edit-not-yours]').count();
  const form = await page.locator('[data-testid=image-input]').count();
  check('another owner\'s listing is not opened as your edit form', notYours === 1 && form === 0, `${notYours} note(s), ${form} form(s)`);
  check('and it says whose listing it is instead of failing on save', (await page.locator('[data-testid=edit-not-yours]').innerText().catch(() => '')).trim().length > 10, '');
}

await page.screenshot({ path: '/downloads/dashboard-edit-deadends.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
