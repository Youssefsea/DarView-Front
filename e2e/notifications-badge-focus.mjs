// The header comment says the unread badge "refreshes when the window regains focus", but the app
// turns focus refetching off globally and the badge query never turned it back on. An owner who
// leaves the tab open, gets a listing approved and comes back still sees the old count.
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
const made = await j(await post('/properties', owner.accessToken, {
  title: { ar: `إعلان شارة التنبيهات ${stamp}`, en: `Badge check ${stamp}` },
  description: { ar: 'وصف عربي لفحص شارة التنبيهات، طويل بما يكفي للحد الأدنى المطلوب', en: 'English description for the notification badge check, long enough to pass' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_200_000, area: 100, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: `${stamp} Badge Street`, lat: 30.05, lng: 31.3, amenities: [],
}));
const id = made.property?.id;
if (!id) { console.log('SKIP could not seed a listing'); process.exit(0); }
const f = new FormData(); f.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: `Bearer ${owner.accessToken}` }, body: f });
await post(`/properties/${id}/submit`, owner.accessToken);
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=nav-notifications]', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(2000);
const read = async () => {
  const text = (await page.locator('[data-testid=nav-notifications]').first().textContent().catch(() => '')) || '';
  const m = text.match(/\d+/);
  return m ? Number(m[0]) : 0;
};
const before = await read();
// A listing goes live while the tab sits open: the owner's badge should learn about it.
await post(`/admin/properties/${id}/approve`, admin.accessToken, {});
const server = await j(await fetch(`${API}/notifications?limit=1`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
const expected = server.unreadCount ?? 0;
// Leaving the tab and coming back is what the badge is meant to react to. Headless Chrome does not
// change the document's visibility when tabs swap, so this drives the same path the browser does:
// hidden, then visible, each with the visibilitychange event React Query listens for.
await page.evaluate(() => {
  const set = (v) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
  set('hidden'); document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  set('visible'); document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
});
await page.waitForTimeout(2500);
const after = await read();
check('the badge shows an unread count', before > 0, String(before));
check('coming back to the tab refreshes the unread badge', after === expected, `badge ${before} -> ${after}, server says ${expected}`);
await page.screenshot({ path: '/downloads/notifications-badge-focus.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
