// The Arabic site formatted most numbers for Arabic but not all of them: the admin review panel
// printed "120 m² · 2 / 1" and a bare "/100" score, and the compare page printed a rating with
// toFixed - Latin digits and a Latin decimal point next to Arabic ones on the same screen.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const AR_DIGIT = /[\u0660-\u0669]/;
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
const admin = await j(await post('/auth/login', null, { email: 'admin@darview.local', password: 'Admin1234' }));
const buyer = await j(await post('/auth/login', null, { email: 'buyer@darview.local', password: 'Buyer1234' }));
if (!owner.accessToken || !admin.accessToken) { console.log('SKIP seeded logins failed'); process.exit(0); }
const stamp = Date.now();
const make = async (label) => {
  const r = await j(await post('/properties', owner.accessToken, {
    title: { ar: `إعلان أرقام عربية ${label} ${stamp}`, en: `Arabic numbers ${label} ${stamp}` },
    description: { ar: 'وصف عربي لفحص أرقام الصفحة، طويل بما يكفي للحد الأدنى المطلوب', en: 'English description for the Arabic numbers check, long enough to pass' },
    type: 'APARTMENT', purpose: 'SALE', price: 1_800_000, area: 120, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${stamp} Digits Street`, lat: 30.05, lng: 31.3, amenities: [],
  }));
  const id = r.property?.id; if (!id) return null;
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: `Bearer ${owner.accessToken}` }, body: form });
  await post(`/properties/${id}/submit`, owner.accessToken);
  return id;
};
const ratedId = await make('rated');
const pendingId = await make('pending');
if (!ratedId || !pendingId) { console.log('SKIP could not seed'); process.exit(0); }
await post(`/admin/properties/${ratedId}/approve`, admin.accessToken);
if (buyer.accessToken) await post(`/properties/${ratedId}/reviews`, buyer.accessToken, { rating: 5, comment: 'Great place.' });
const other = (await j(await fetch(`${API}/properties?limit=10`))).data?.map((p) => p.id).find((i) => i !== ratedId && i !== pendingId);
const cleanup = async () => { for (const id of [ratedId, pendingId]) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await login(page, 'admin@darview.local', 'Admin1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});

await page.goto(`${WEB}/admin?tab=listings&status=PENDING`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=admin-list]', { timeout: 20000 });
await page.waitForTimeout(1500);
const opened = await page.evaluate((stamp) => {
  const li = [...document.querySelectorAll('[data-testid=admin-list] li')].find((x) => (x.textContent || '').includes(String(stamp)));
  const b = li?.querySelector('[data-testid=open-review]');
  b?.click();
  return !!b;
}, stamp);
await page.waitForTimeout(2000);
const panel = opened ? await page.evaluate(() => {
  const p = document.querySelector('[data-testid=review-panel]');
  const spec = [...(p?.querySelectorAll('p') || [])].map((x) => x.textContent || '').find((t) => /m²/.test(t)) || '';
  const score = [...(p?.querySelectorAll('h3') || [])].map((x) => x.textContent || '').find((t) => t.includes('/')) || '';
  return { spec, score };
}) : null;
check('the review panel opens the listing', !!panel, String(opened));
if (panel) {
  check('the review panel writes the area and rooms in the page language', AR_DIGIT.test(panel.spec) && !/120 m²/.test(panel.spec), JSON.stringify(panel.spec.slice(0, 60)));
  check('the review panel writes the quality score in the page language', AR_DIGIT.test(panel.score), JSON.stringify(panel.score.slice(0, 40)));
}

if (other) {
  await page.goto(`${WEB}/compare?ids=${ratedId},${other}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const rating = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('tr')];
    const row = rows.find((r) => /تقييم|Rating/.test((r.querySelector('th')?.textContent || '')));
    return row ? [...row.querySelectorAll('td')].map((c) => (c.textContent || '').trim()) : null;
  });
  check('the compare page writes a rating in the page language', !!rating && rating.some((c) => AR_DIGIT.test(c)), JSON.stringify(rating));
}
await page.screenshot({ path: '/downloads/arabic-spec-numbers.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
