// The saved homes list asked the API for one page of 50 and rendered it with no pager and no
// count, so a buyer with more saved homes than fit saw a partial list that claimed to be all of
// them. This seeds 13 approved homes, saves them, and checks the list pages and counts.
import { launch, login, WEB } from './helpers.mjs';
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

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const stamp = Date.now();
const made = [];
for (let i = 0; i < 13; i++) {
  const c = await call('POST', '/properties', ownerTok, {
    title: { ar: `إعلان محفوظات ${i}`, en: `Saved check ${stamp}-${i}` },
    description: { ar: 'وصف عربي لفحص المحفوظات يكفي للحد الأدنى المطلوب', en: 'English description for the saved list check, long enough.' },
    type: 'APARTMENT', purpose: 'SALE', price: 800_000 + i * 1000, area: 90, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${i} Saved Street`, lat: 30.04, lng: 31.25, amenities: [],
  });
  const id = c.body.property?.id;
  if (!id) { console.log('SKIP could not create a listing', JSON.stringify(c.body).slice(0, 140)); break; }
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + ownerTok }, body: form });
  await call('POST', `/properties/${id}/submit`, ownerTok);
  await call('POST', `/admin/properties/${id}/approve`, adminTok);
  await call('PUT', `/favorites/${id}`, buyerTok);
  made.push(id);
}
const pageOne = await call('GET', '/favorites?page=1&limit=12', buyerTok);
const total = pageOne.body.pagination?.total ?? 0;
if (total <= 12) { console.log('SKIP not enough saved homes to page (', total, ')'); for (const id of made) await call('DELETE', `/properties/${id}`, ownerTok); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await login(page, 'buyer@darview.local', 'Buyer1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/favorites`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const first = await page.evaluate(() => ({
  cards: document.querySelectorAll('article, [data-testid=property-card]').length,
  count: document.querySelector('[data-testid=fav-count]')?.textContent ?? '',
  next: [...document.querySelectorAll('button')].some((b) => /next/i.test(b.textContent || '')),
  text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160),
}));
check('the saved list shows one page, not everything', first.cards === 12, JSON.stringify({ cards: first.cards, total }));
check('it says how many saved homes there are', first.count.includes(String(total)), JSON.stringify(first.count));
check('it offers a pager when there are more', first.next, JSON.stringify(first.text));
await page.screenshot({ path: '/downloads/favorites-paged.png' });
if (first.next) {
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /next/i.test(b.textContent || ''))?.click());
  await page.waitForTimeout(2000);
  const second = await page.evaluate(() => ({ cards: document.querySelectorAll('article, [data-testid=property-card]').length, first: document.querySelector('article h3, [data-testid=property-card] h3')?.textContent ?? '' }));
  check('page two holds the rest', second.cards === total - 12, JSON.stringify({ cards: second.cards, expected: total - 12 }));
}
await browser.close();
for (const id of made) await call('DELETE', `/properties/${id}`, ownerTok);
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
