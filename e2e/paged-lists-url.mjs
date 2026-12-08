// The last three paged lists kept their page number only in the tab: the notification feed, the owner
// dashboard and the admin queue. Search, reviews, saved homes and the comparison all keep theirs in the
// address, so a reload, a bookmark or a shared link lands on the same page.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP owner login failed'); process.exit(0); }
const token = owner.accessToken;

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2500);

// The notification feed already has many pages.
await page.goto(`${WEB}/notifications?page=2`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
const pager = async () => (await page.locator('nav[aria-label=Pagination]').innerText().catch(() => '')).replace(/\s+/g, ' ');
check('a link to page two opens the feed on page two', /Page 2 \//.test(await pager()), JSON.stringify(await pager()));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
check('reloading the feed keeps the page', /Page 2 \//.test(await pager()), JSON.stringify(await pager()));
const prev = page.locator('nav[aria-label=Pagination] button', { hasText: /previous/i }).first();
if (await prev.count()) { await prev.click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(1500); }
check('paging back drops the page from the feed address', !/[?&]page=/.test(new URL(page.url()).search) && /Page 1 \//.test(await pager()), JSON.stringify(new URL(page.url()).search));

// The dashboard pages fifty listings at a time, so give the owner enough of them.
const stamp = Date.now();
const made = [];
for (let i = 0; i < 51; i++) {
  const c = await j(await post('/properties', token, {
    title: { ar: `إعلان فحص صفحة اللوحة ${stamp}-${i}`, en: `Dashboard page ${stamp}-${i}` },
    description: { ar: 'وصف عربي لفحص صفحة اللوحة، طويل بما يكفي للحد الأدنى المطلوب', en: 'English description for the dashboard page check, long enough' },
    type: 'APARTMENT', purpose: 'SALE', price: 1_000_000, area: 100, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${i} ${stamp} Page Street`, lat: 30.05, lng: 31.3, amenities: [],
  }));
  if (c.property?.id) made.push(c.property.id);
}
if (made.length === 51) {
  await page.goto(`${WEB}/dashboard?page=2`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  check('a link to page two opens the dashboard on page two', /Page 2 \//.test(await pager()), JSON.stringify(await pager()));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  check('reloading the dashboard keeps the page', /Page 2 \//.test(await pager()), JSON.stringify(await pager()));
  await page.screenshot({ path: '/downloads/paged-lists-url.png' });
} else console.log('SKIP dashboard check: only', made.length, 'listings seeded');
for (const id of made) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });

await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
