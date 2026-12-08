// The backend writes a notification when a listing is approved, rejected, reviewed or favorited,
// but nothing in the app ever showed them: an owner only learned by revisiting the dashboard.
// This drives the real path end to end: approve a listing over the API, then read it in the app.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
const admin = await j(await post('/auth/login', null, { email: 'admin@darview.local', password: 'Admin1234' }));
if (!owner.accessToken || !admin.accessToken) { console.log('SKIP seeded owner/admin login failed'); process.exit(0); }

// One approved listing => one LISTING_APPROVED notification for the owner.
const title = 'Notification check ' + Date.now();
const created = await j(await post('/properties', owner.accessToken, {
  title: { ar: 'إعلان اختبار التنبيهات', en: title },
  description: { ar: 'وصف عربي لاختبار التنبيهات يكفي للحد الأدنى', en: 'English description for the notifications check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_500_000, area: 120, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: '9 Notification Street', lat: 30.05, lng: 31.3, amenities: ['parking'],
}));
const id = created.property?.id;
if (!id) { console.log('SKIP could not create a listing', JSON.stringify(created).slice(0, 200)); process.exit(0); }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'n.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
await post(`/properties/${id}/submit`, owner.accessToken);
const approved = await post(`/admin/properties/${id}/approve`, admin.accessToken);
check('the approval that creates the notification succeeded', approved.ok, String(approved.status));
const feed = await j(await fetch(`${API}/notifications?limit=5`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
check('the API has an unread notification for the owner', feed.unreadCount > 0 && feed.data.some((n) => (n.body.en || '').includes(title)), JSON.stringify({ unread: feed.unreadCount, types: (feed.data || []).map((n) => n.type) }));

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2500);
const badge = await page.evaluate(() => {
  const a = document.querySelector('[data-testid=nav-notifications]');
  return { present: !!a, text: (a?.textContent || '').trim() };
});
check('the header offers notifications with an unread count', badge.present && /\d/.test(badge.text), JSON.stringify(badge));

await page.goto(WEB + '/notifications', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=ntf-list]', { timeout: 10000 }).catch(() => {});
await page.waitForTimeout(1500);
const seen = await page.evaluate(() => ({
  items: document.querySelectorAll('[data-ntf-id]').length,
  unreadItems: document.querySelectorAll('[data-ntf-unread="1"]').length,
  unreadText: (document.querySelector('[data-testid=ntf-unread]')?.textContent || '').trim(),
  hasListingLink: !!document.querySelector('[data-ntf-id] a[href^="/properties/"]'),
  body: (document.querySelector('[data-testid=ntf-list]')?.textContent || '').replace(/\s+/g, ' ').slice(0, 160),
}));
check('the notifications page lists them', seen.items > 0, JSON.stringify(seen));
check('the unread state is shown', seen.unreadItems > 0 && /unread/i.test(seen.unreadText), JSON.stringify(seen.unreadText));
check('a notification links to its listing', seen.hasListingLink, JSON.stringify(seen.body));
await page.screenshot({ path: '/downloads/notifications-en.png' });

await page.click('[data-testid=ntf-read-all]');
await page.waitForTimeout(2000);
const after = await page.evaluate(() => ({ unreadItems: document.querySelectorAll('[data-ntf-unread="1"]').length, unreadText: (document.querySelector('[data-testid=ntf-unread]')?.textContent || '').trim() }));
check('mark all read clears the unread state', after.unreadItems === 0 && /caught up/i.test(after.unreadText), JSON.stringify(after));

await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
await page.goto(WEB + '/notifications', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const ar = await page.evaluate(() => ({ h1: (document.querySelector('h1')?.textContent || '').trim(), body: (document.querySelector('[data-testid=ntf-list]')?.textContent || '').replace(/\s+/g, ' ').slice(0, 160) }));
check('the page and the notification text are Arabic', /التنبيهات/.test(ar.h1) && /[\u0600-\u06FF]/.test(ar.body), JSON.stringify(ar));
await page.screenshot({ path: '/downloads/notifications-ar.png' });

await browser.close();
// Clean up the listing this check created.
await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } });
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
