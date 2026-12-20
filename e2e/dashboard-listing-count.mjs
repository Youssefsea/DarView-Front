// The dashboard reads one page of the owner's listings and used to render it as if it were all of
// them: fifty rows, no count, no pager, while the stat cards above counted every listing. This seeds
// past one page, then checks the page says how many listings there are and pages through them.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const minePage = async (token, page, limit) => j(await fetch(`${API}/properties/mine?page=${page}&limit=${limit}`, { headers: { Authorization: 'Bearer ' + token } }));

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP owner login failed'); process.exit(0); }
const token = owner.accessToken;
const PAGE = 50;
const first = await minePage(token, 1, PAGE);
const total0 = first.pagination?.total ?? 0;
const ids = [];
const stamp = Date.now();
for (let i = total0; i <= PAGE; i++) {
  const c = await j(await post('/properties', token, {
    title: { ar: `إعلان فحص العدد ${i}`, en: `Count check ${stamp}-${i}` },
    description: { ar: 'وصف عربي لفحص عدد الإعلانات في لوحة التحكم، طويل بما يكفي', en: 'English description for the dashboard listing count check, long enough' },
    type: 'APARTMENT', purpose: 'SALE', price: 1_000_000 + i, area: 100, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${i} Count Street`, lat: 30.05, lng: 31.3, amenities: [],
  }));
  const id = c.property?.id; if (!id) { console.log('SKIP could not seed a listing', JSON.stringify(c).slice(0, 200)); break; }
  ids.push(id);
}
const after = await minePage(token, 1, PAGE);
const total = after.pagination?.total ?? 0;
const totalPages = after.pagination?.totalPages ?? 1;
const cleanup = async () => { for (const id of ids) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } }); };
if (total <= PAGE) { console.log('SKIP could not get past one page of listings (', total, ')'); await cleanup(); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=listing-table] tbody tr', { timeout: 20000 });
await page.waitForTimeout(1200);

const countText = await page.locator('[data-testid=listing-count]').first().textContent({ timeout: 4000 }).catch(() => null);
check('the page says how many listings the owner has', countText !== null && new RegExp(`\\b${total}\\b`).test(countText), JSON.stringify(countText) + ` total ${total}`);

const rows1 = await page.locator('[data-testid=listing-table] tbody tr').count();
check('one page is shown, not the whole list', rows1 === PAGE && total > PAGE, `${rows1} rows of ${total}`);

const pager = page.locator('nav[aria-label=Pagination]');
const hasPager = await pager.count();
check('a pager appears when there is more than one page', hasPager > 0, String(hasPager));

let rows2 = 0;
if (hasPager) {
  const next = pager.getByRole('button', { name: /next|التالي/i }).first();
  if (await next.count()) {
    await next.click();
    await page.waitForTimeout(1800);
    rows2 = await page.locator('[data-testid=listing-table] tbody tr').count();
  }
}
check('the second page holds the rest of the listings', hasPager > 0 && rows2 === total - PAGE, `${rows2} rows, expected ${total - PAGE}`);
await page.screenshot({ path: '/downloads/dashboard-listing-count.png', fullPage: false });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
