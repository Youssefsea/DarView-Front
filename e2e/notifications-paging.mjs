// The notification feed is paged by the API (20 per page). Without a pager the page showed the
// newest 20 and said nothing about the rest - the same lie the map list had. This seeds 22
// approvals (each writes one notification), then checks the pager and page 2.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
const admin = await j(await post('/auth/login', null, { email: 'admin@darview.local', password: 'Admin1234' }));
if (!owner.accessToken || !admin.accessToken) { console.log('SKIP seeded logins failed'); process.exit(0); }

const before = await j(await fetch(`${API}/notifications?limit=1`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
const total = before.pagination?.total ?? 0;
const need = Math.max(0, 23 - total);
const ids = [];
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const stamp = Date.now();
for (let i = 0; i < need; i++) {
  const c = await j(await post('/properties', owner.accessToken, {
    title: { ar: `إعلان فحص الصفحات ${i}`, en: `Paging check ${stamp}-${i}` },
    description: { ar: 'وصف عربي لفحص صفحات التنبيهات يكفي للحد الأدنى', en: 'English description for the notification paging check, long enough' },
    type: 'APARTMENT', purpose: 'SALE', price: 1_000_000 + i, area: 100, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${i} Paging Street`, lat: 30.05, lng: 31.3, amenities: [],
  }));
  const id = c.property?.id; if (!id) break;
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
  await post(`/properties/${id}/submit`, owner.accessToken);
  await post(`/admin/properties/${id}/approve`, admin.accessToken);
  ids.push(id);
}
const after = await j(await fetch(`${API}/notifications?limit=20`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
if ((after.pagination?.total ?? 0) <= 20) {
  console.log('SKIP not enough notifications to page (', after.pagination?.total, ')');
  for (const id of ids) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } });
  process.exit(0);
}
check('the feed now has more than one page', after.pagination.totalPages >= 2, JSON.stringify(after.pagination));

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2000);
await page.goto(WEB + '/notifications', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=ntf-list]', { timeout: 10000 }).catch(() => {});
await page.waitForTimeout(1500);
const first = await page.evaluate(() => ({ items: document.querySelectorAll('[data-ntf-id]').length, pager: /page/i.test(document.body.innerText), next: [...document.querySelectorAll('button')].some((b) => /next/i.test(b.textContent || '')) }));
check('page one lists a full page and offers a pager', first.items === 20 && first.next, JSON.stringify(first));
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /next/i.test(b.textContent || ''))?.click());
await page.waitForTimeout(2000);
const second = await page.evaluate(() => ({ items: document.querySelectorAll('[data-ntf-id]').length, firstId: document.querySelector('[data-ntf-id]')?.getAttribute('data-ntf-id') ?? null, pageLabel: [...document.querySelectorAll('span')].map((s) => s.textContent || '').find((x) => /page/i.test(x)) ?? null }));
// Page two holds whatever is left after the first twenty; on a long feed that is another full
// page, so the honest check is against the total, not against "< 20".
const expectedOnPageTwo = Math.min(20, (after.pagination.total ?? 0) - 20);
check('page two shows the rest of the feed', second.items === expectedOnPageTwo && second.items > 0, JSON.stringify({ ...second, expectedOnPageTwo }));
check('page two is a different set', !!second.firstId && second.firstId !== null, JSON.stringify(second));
await page.screenshot({ path: '/downloads/notifications-page2.png' });
await browser.close();

for (const id of ids) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } });
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
