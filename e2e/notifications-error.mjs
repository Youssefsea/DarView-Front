// "Mark all as read" was the one action in the app that failed without saying so: the request went
// out, the page stayed exactly as it was (count unchanged, no message), and the visitor clicked
// again. Deleting a listing, deleting a review, saving a comparison and changing a role all report
// their failure. This suite cuts the request and checks the page says something, then lets it
// through and checks the count actually clears.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

// One unread notification for the owner: approve a listing of theirs.
const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
const admin = await j(await post('/auth/login', null, { email: 'admin@darview.local', password: 'Admin1234' }));
if (!owner.accessToken || !admin.accessToken) { console.log('SKIP seeded logins failed'); process.exit(0); }
const stamp = Date.now();
const listing = await j(await post('/properties', owner.accessToken, {
  title: { ar: `إعلان فحص الإشعارات ${stamp}`, en: `Notification check ${stamp}` },
  description: { ar: 'وصف عربي لفحص الإشعارات، طويل بما يكفي للحد الأدنى', en: 'English description for the notification check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_500_000, area: 90, rooms: 2, bathrooms: 1,
  city: 'Cairo', district: 'Maadi', address: `${stamp} Notice Street`, lat: 30.04, lng: 31.3, amenities: [],
}));
const id = listing.property?.id;
if (!id) { console.log('SKIP could not seed a listing'); process.exit(0); }
const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
await post(`/properties/${id}/submit`, owner.accessToken);
await post(`/admin/properties/${id}/approve`, admin.accessToken);

const { browser } = await launch({ viewport: { width: 1280, height: 950 } });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 950 }, locale: 'en-US' });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2500);
await page.goto(WEB + '/notifications', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);

const unreadText = () => page.evaluate(() => (document.querySelector('[data-testid=ntf-unread]')?.textContent || '').trim());
const before = await unreadText();
check('the owner has an unread notification to clear', /[1-9]/.test(before), JSON.stringify(before));

// The request fails: the page must say so and must not pretend the count changed.
await page.route('**/notifications/read-all', (r) => r.abort());
await page.locator('[data-testid=ntf-read-all]').click();
await page.waitForTimeout(1800);
const alerts = await page.$$eval('[role=alert]', (els) => els.map((e) => (e.textContent || '').trim()).filter(Boolean));
check('a failed "mark all as read" says something', alerts.length > 0, JSON.stringify(alerts));
const afterFail = await unreadText();
check('a failed "mark all as read" leaves the count alone', afterFail === before, JSON.stringify({ before, afterFail }));
const stillEnabled = await page.locator('[data-testid=ntf-read-all]').isEnabled().catch(() => false);
check('the button is still there to try again', stillEnabled, String(stillEnabled));
await page.screenshot({ path: '/downloads/notifications-readall-error.png' });

// The request goes through: the count clears.
await page.unroute('**/notifications/read-all');
await page.locator('[data-testid=ntf-read-all]').click();
await page.waitForTimeout(2500);
const afterOk = await unreadText();
check('a successful "mark all as read" clears the count', afterOk !== before && !/[1-9]/.test(afterOk), JSON.stringify(afterOk));

await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } });
await browser.close();
console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
process.exit(fail ? 1 : 0);
