// Every count on the site was written as "<number> <noun>" with the noun picked by an English
// singular/plural switch, and several of them printed the number in Latin digits on the Arabic
// site. Arabic counts 2-10 take the plural noun ("3 نتيجة" should read "٣ نتائج"), and the
// dashboard read "١٣٧ الإعلانات" - a definite article after a number.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const AR_DIGIT = /[\u0660-\u0669]/;
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const put = (path, token) => fetch(API + path, { method: 'PUT', headers: token ? { Authorization: 'Bearer ' + token } : {} });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const ar = (n) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(n);
// The Arabic noun for a count, per the language's own rule: 1 singular, 2-10 plural, 11+ singular.
const form = (n, one, few, other) => (n === 1 ? one : n >= 2 && n <= 10 ? few : other);

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
const admin = await j(await post('/auth/login', null, { email: 'admin@darview.local', password: 'Admin1234' }));
if (!owner.accessToken || !admin.accessToken) { console.log('SKIP seeded logins failed'); process.exit(0); }

// Three buyers with stable accounts, so a rerun logs in instead of piling up accounts.
const buyers = [];
for (let i = 1; i <= 3; i++) {
  const creds = { name: `Counts Buyer ${i}`, email: `counts${i}@darview.local`, phone: `+2010${String(100000 + i).slice(-6)}${i}`, password: 'Counts1234', role: 'BUYER' };
  let d = await j(await post('/auth/register', null, creds));
  if (!d.accessToken) d = await j(await post('/auth/login', null, { email: creds.email, password: creds.password }));
  buyers.push({ ...creds, token: d.accessToken });
}
if (buyers.some((b) => !b.token)) { console.log('SKIP could not get three buyer accounts'); process.exit(0); }

// A previous run that stopped before its cleanup would leave its listings behind, and they would
// join the search this suite counts. Clear them first.
const stale = await j(await fetch(`${API}/properties/mine?limit=50`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
for (const p of stale.data || []) {
  if ((p.title?.en || '').startsWith('Counts check ')) await fetch(`${API}/properties/${p.id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } });
}

const stamp = Date.now();
const token = `cnt${stamp}`;
const make = async (label) => {
  const r = await j(await post('/properties', owner.accessToken, {
    title: { ar: `إعلان عدّ ${label} ${token}`, en: `Counts check ${label} ${token}` },
    description: { ar: 'وصف عربي لفحص صيغة الأعداد في الموقع، طويل بما يكفي للحد الأدنى', en: 'English description for the counts check, long enough to pass the minimum' },
    type: 'APARTMENT', purpose: 'SALE', price: 1_500_000, area: 110, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${token} ${label} Street`, lat: 30.05, lng: 31.3, amenities: [],
  }));
  const id = r.property?.id; if (!id) return null;
  const f = new FormData(); f.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: `Bearer ${owner.accessToken}` }, body: f });
  await post(`/properties/${id}/submit`, owner.accessToken);
  await post(`/admin/properties/${id}/approve`, admin.accessToken, {});
  return id;
};
const ids = [];
for (const label of ['one', 'two', 'three']) { const id = await make(label); if (id) ids.push(id); }
if (ids.length !== 3) { console.log('SKIP could not seed three approved listings'); process.exit(0); }

// Three reviews on the first home, one from each buyer: a count of 3 is the case Arabic pluralises.
for (const b of buyers) await post(`/properties/${ids[0]}/reviews`, b.token, { rating: 5, comment: `Review from ${b.email}` });
// The first buyer saves all three homes, so their saved list is a count of 3 and nothing else.
for (const id of ids) await put(`/favorites/${id}`, buyers[0].token);

const mine = await j(await fetch(`${API}/properties/mine?limit=1`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
const ownerTotal = mine.pagination?.total ?? 0;
const ntf = await j(await fetch(`${API}/notifications?limit=1`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
const unread = ntf.unreadCount ?? 0;

const cleanup = async () => { for (const id of ids) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); };
const { browser, ctx: ctxAr } = await launch({ viewport: { width: 1280, height: 950 } });
await ctxAr.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const arPage = await ctxAr.newPage();

// 1. Search results, three homes: "٣ نتائج", not "٣ نتيجة".
await arPage.goto(`${WEB}/properties?q=${token}`, { waitUntil: 'domcontentloaded' });
await arPage.waitForSelector('[data-testid=result-count]', { timeout: 20000 }).catch(() => {});
await arPage.waitForTimeout(1200);
const searchAr = (await arPage.locator('[data-testid=result-count]').first().textContent().catch(() => '')) || '';
check('the Arabic search count uses the Arabic plural for three', searchAr.trim() === `${ar(3)} نتائج`, JSON.stringify(searchAr.trim()));

// 2. The same three homes on the English site keep the English plural.
const ctxEn = await browser.newContext({ viewport: { width: 1280, height: 950 }, locale: 'en-US' });
const enPage = await ctxEn.newPage();
await enPage.goto(`${WEB}/properties?q=${token}`, { waitUntil: 'domcontentloaded' });
await enPage.waitForSelector('[data-testid=result-count]', { timeout: 20000 }).catch(() => {});
await enPage.waitForTimeout(1200);
const searchEn = (await enPage.locator('[data-testid=result-count]').first().textContent().catch(() => '')) || '';
check('the English search count is unchanged', searchEn.trim() === '3 results', JSON.stringify(searchEn.trim()));

// 3. Saved homes, three of them.
await login(arPage, buyers[0].email, buyers[0].password);
await arPage.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await arPage.goto(`${WEB}/favorites`, { waitUntil: 'domcontentloaded' });
await arPage.waitForSelector('[data-testid=fav-count]', { timeout: 20000 }).catch(() => {});
await arPage.waitForTimeout(1200);
const favAr = (await arPage.locator('[data-testid=fav-count]').first().textContent().catch(() => '')) || '';
check('the Arabic saved-homes count uses the Arabic plural for three', favAr.trim() === `${ar(3)} عقارات محفوظة`, JSON.stringify(favAr.trim()));

await login(enPage, buyers[0].email, buyers[0].password);
await enPage.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await enPage.goto(`${WEB}/favorites`, { waitUntil: 'domcontentloaded' });
await enPage.waitForSelector('[data-testid=fav-count]', { timeout: 20000 }).catch(() => {});
await enPage.waitForTimeout(1200);
const favEn = (await enPage.locator('[data-testid=fav-count]').first().textContent().catch(() => '')) || '';
check('the English saved-homes count is unchanged', favEn.trim() === '3 saved homes', JSON.stringify(favEn.trim()));

// 4. The owner dashboard: "N إعلان", not "N الإعلانات".
await login(arPage, 'owner@darview.local', 'Owner1234');
await arPage.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await arPage.goto(`${WEB}/dashboard`, { waitUntil: 'domcontentloaded' });
await arPage.waitForSelector('[data-testid=listing-count]', { timeout: 20000 }).catch(() => {});
await arPage.waitForTimeout(1500);
const dashAr = (await arPage.locator('[data-testid=listing-count]').first().textContent().catch(() => '')) || '';
const dashExpected = `${ar(ownerTotal)} ${form(ownerTotal, 'إعلان', 'إعلانات', 'إعلان')}`;
check('the Arabic dashboard count reads as a count, not a definite noun', dashAr.trim() === dashExpected, JSON.stringify(dashAr.trim()) + ' expected ' + JSON.stringify(dashExpected));

// 5. A listing's reviews: three of them, on the page language.
await arPage.goto(`${WEB}/properties/${ids[0]}`, { waitUntil: 'domcontentloaded' });
await arPage.waitForSelector('[data-testid=reviews-summary]', { timeout: 20000 }).catch(() => {});
await arPage.waitForTimeout(1500);
const revAr = (await arPage.locator('[data-testid=reviews-summary]').first().textContent().catch(() => '')) || '';
check('the Arabic reviews count uses Arabic digits and the plural for three', revAr.includes(`${ar(3)} تقييمات`), JSON.stringify(revAr.trim().slice(0, 80)));

// 6. The unread line in the notification feed, whatever the owner's unread count is right now.
if (unread > 0) {
  const expected = `${ar(unread)} ${form(unread, 'إشعار غير مقروء', 'إشعارات غير مقروءة', 'إشعار غير مقروء')}`;
  await arPage.goto(`${WEB}/notifications`, { waitUntil: 'domcontentloaded' });
  await arPage.waitForSelector('[data-testid=ntf-unread]', { timeout: 20000 }).catch(() => {});
  await arPage.waitForTimeout(1500);
  const ntfAr = (await arPage.locator('[data-testid=ntf-unread]').first().textContent().catch(() => '')) || '';
  check('the Arabic unread line counts notifications in the page language', ntfAr.trim() === expected, JSON.stringify(ntfAr.trim()) + ' expected ' + JSON.stringify(expected));
  check('the Arabic unread line does not print Latin digits', !/[0-9]/.test(ntfAr), JSON.stringify(ntfAr.trim()));
} else {
  console.log('SKIP no unread notifications to count');
}

await arPage.screenshot({ path: '/downloads/counts-ar.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
