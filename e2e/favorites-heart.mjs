// The heart on a card asks "is this home saved?" by looking through the saved list, and the list
// was read 50 at a time. So a buyer with more than 50 saved homes saw unsaved hearts on the rest,
// and pressing one toggled it off from a state the app had got wrong. This saves 51 homes and
// checks the heart on the oldest one, which is the one past the old 50-row window.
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
for (let i = 0; i < 51; i++) {
  const c = await call('POST', '/properties', ownerTok, {
    title: { ar: `إعلان قلب ${i}`, en: `Heart check ${stamp}-${i}` },
    description: { ar: 'وصف عربي لفحص القلب يكفي للحد الأدنى المطلوب هنا', en: 'English description for the heart check, long enough to pass.' },
    type: 'APARTMENT', purpose: 'SALE', price: 700_000 + i * 500, area: 85, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${i} Heart Street`, lat: 30.02, lng: 31.24, amenities: [],
  });
  const id = c.body.property?.id;
  if (!id) { console.log('SKIP could not create listing', i); break; }
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + ownerTok }, body: form });
  await call('POST', `/properties/${id}/submit`, ownerTok);
  await call('POST', `/admin/properties/${id}/approve`, adminTok);
  await call('PUT', `/favorites/${id}`, buyerTok);
  made.push(id);
}
const idsRes = await call('GET', '/favorites/ids', buyerTok);
check('the API answers with every saved id, unpaged', Array.isArray(idsRes.body.ids) && idsRes.body.ids.length >= made.length, `${idsRes.body.ids?.length} ids for ${made.length} saved this run`);
if (idsRes.status !== 200) { for (const id of made) await call('DELETE', `/properties/${id}`, ownerTok); process.exit(1); }

// A saved home that sits past the first fifty rows of the paged list.
const page50 = (await call('GET', '/favorites?page=1&limit=50', buyerTok)).body.data || [];
const oldest = (idsRes.body.ids || []).find((id) => !page50.some((p) => p.id === id));
check('a saved home sits past the first fifty rows', !!oldest, `${page50.length} in the first fifty, ${idsRes.body.ids?.length} saved`);

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await login(page, 'buyer@darview.local', 'Buyer1234');
await page.waitForTimeout(2200);
if (oldest) {
  await page.goto(`${WEB}/properties/${oldest}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const pressed = await page.evaluate(() => document.querySelector('button[aria-label]')?.getAttribute('aria-pressed'));
  const heart = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.querySelector('svg path[d^="M12 21s-8"]')); return b ? b.getAttribute('aria-pressed') : null; });
  check('the heart on a saved home past the fifty-row window is pressed', heart === 'true', JSON.stringify({ heart, pressed }));
  await page.screenshot({ path: '/downloads/favorites-heart-51.png' });
}
await browser.close();
for (const id of made) await call('DELETE', `/properties/${id}`, ownerTok);
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
