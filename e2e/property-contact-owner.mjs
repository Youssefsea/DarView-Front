// The property page shows "Contact the owner" to everyone, and GET /properties/:id/contact
// records an inquiry on every call. So the owner opening their own listing and pressing it
// inflated their own Inquiries number, and the button was offered to the person it would ring.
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
  title: { ar: 'إعلان الاستفسارات', en: 'Inquiry check ' + stamp },
  description: { ar: 'وصف عربي لإعلان الاستفسارات يكفي للحد الأدنى المطلوب', en: 'English description for the inquiry check, long enough.' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_900_000, area: 120, rooms: 3, bathrooms: 2,
  city: 'Cairo', district: 'Maadi', address: '7 Inquiry Street', lat: 29.96, lng: 31.26, amenities: [],
});
const id = created.body.property?.id;
if (!id) { console.log('SKIP could not create the listing', JSON.stringify(created.body).slice(0, 200)); process.exit(0); }
const photo = new FormData();
photo.append('files', new Blob([fs.readFileSync('e2e/fixtures/photo1.jpg')], { type: 'image/jpeg' }), 'photo1.jpg');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + ownerTok }, body: photo });
await call('POST', `/properties/${id}/submit`, ownerTok);
check('the listing is approved so it has a public page', (await call('POST', `/admin/properties/${id}/approve`, adminTok)).status === 200);

const inquiries = async () => {
  const s = await call('GET', '/owner/stats', ownerTok);
  return (s.body.perListing || []).find((r) => r.propertyId === id)?.inquiries ?? -1;
};
const before = await inquiries();

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const openAs = async (email, password) => { await login(page, email, password); await page.waitForTimeout(2200); await page.goto(`${WEB}/properties/${id}`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500); };

// The owner: no contact button, a plain note, and no inquiry recorded by their own visit.
await openAs('owner@darview.local', 'Owner1234');
let s = await page.evaluate(() => ({ btn: !!document.querySelector('[data-testid=reveal-contact]'), note: !!document.querySelector('[data-testid=own-listing-note]'), text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 240) }));
// If the button is there, the owner presses it: that is the click that used to count as an inquiry.
if (s.btn) { await page.click('[data-testid=reveal-contact]').catch(() => {}); await page.waitForTimeout(1200); }
check('the owner is not offered a button that rings them', !s.btn, JSON.stringify(s.text).slice(0, 200));
check('the owner is told why the card is missing', s.note, JSON.stringify(s.text).slice(0, 200));
check('the owner opening their own listing records no inquiry', (await inquiries()) === before, `before ${before} after ${await inquiries()}`);
await page.screenshot({ path: '/downloads/property-own-listing.png' });

// A buyer still gets the real thing, and it counts.
await openAs('buyer@darview.local', 'Buyer1234');
s = await page.evaluate(() => ({ btn: !!document.querySelector('[data-testid=reveal-contact]') }));
check('a buyer still gets the contact button', s.btn);
if (s.btn) {
  await page.click('[data-testid=reveal-contact]');
  await page.waitForSelector('[data-testid=contact-box]', { timeout: 8000 });
  const box = await page.innerText('[data-testid=contact-box]');
  check('the contact box shows the owner phone', /\+?20/.test(box), box.replace(/\s+/g, ' ').slice(0, 80));
}
check('the buyer inquiry is counted', (await inquiries()) === before + 1, `before ${before} after ${await inquiries()}`);

await browser.close();
await call('DELETE', `/properties/${id}`, ownerTok);
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
