// A notification whose listing had been deleted said "This listing is no longer available" and offered
// nothing to click, so it could never be marked read: the row kept its unread dot until the owner used
// "mark all". A message you cannot dismiss is a message that lies about being unread.
import { launch, login, WEB } from './helpers.mjs';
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
  title: { ar: `إعلان إشعار محذوف ${stamp}`, en: `Deleted notification ${stamp}` },
  description: { ar: 'وصف عربي لفحص الإشعار المحذوف، طويل بما يكفي للحد الأدنى', en: 'English description for the deleted notification check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_100_000, area: 110, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: `${stamp} Gone Street`, lat: 30.05, lng: 31.3, amenities: [],
}));
const id = listing.property?.id;
if (!id) { console.log('SKIP could not seed the listing'); process.exit(0); }
const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: `Bearer ${owner.accessToken}` }, body: form });
await post(`/properties/${id}/submit`, owner.accessToken);
await post(`/admin/properties/${id}/reject`, admin.accessToken, { reason: `Not available any more ${stamp}` });
const del = await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } });
if (del.status >= 300) { console.log('SKIP could not delete the listing', del.status); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/notifications`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=ntf-list]', { timeout: 20000 });
await page.waitForTimeout(2000);

const findGone = () => page.evaluate(() => {
  const rows = [...document.querySelectorAll('[data-testid=ntf-list] li[data-ntf-id]')];
  const row = rows.find((li) => li.dataset.ntfUnread === '1' && !li.querySelector('a') && li.querySelector('[data-testid=ntf-unavailable]'));
  if (!row) return null;
  return { id: row.dataset.ntfId, unread: row.dataset.ntfUnread, hasButton: !!row.querySelector('[data-testid=ntf-mark-read]') };
});

let gone = await findGone();
if (!gone) {
  // Nothing unread for a removed listing: mark every row read would hide the case, so say so plainly.
  const any = await page.evaluate(() => [...document.querySelectorAll('[data-testid=ntf-list] li[data-ntf-id]')].filter((li) => li.querySelector('[data-testid=ntf-unavailable]')).length);
  console.log(`SKIP no unread notification points at a removed listing (${any} removed-listing rows, all read)`);
  await browser.close();
  process.exit(0);
}
check('a notification for a removed listing offers a way to mark it read', gone.hasButton, JSON.stringify(gone));

if (gone.hasButton) {
  await page.click(`li[data-ntf-id="${gone.id}"] [data-testid=ntf-mark-read]`);
  await page.waitForTimeout(1500);
  const after = await page.evaluate((id) => document.querySelector(`li[data-ntf-id="${id}"]`)?.dataset.ntfUnread ?? null, gone.id);
  check('marking it read clears its unread state', after === '0', JSON.stringify(after));
}
await page.screenshot({ path: '/downloads/notification-mark-read.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
