// A map pin's price was formatted with the whole-number formatter, so its one decimal was rounded
// away: a 14.5M home was pinned "15M" and a 1.75M home "2M", while a 900k home kept all six digits.
// Two different prices could carry the same label, and the label could be half a million wrong.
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

// Two prices that the old label rounded to the same "15M" / "1M": 14.5M and 1.45M.
const stamp = Date.now();
const seed = async (price) => {
  const r = await j(await post('/properties', owner.accessToken, {
    title: { ar: `إعلان سعر الخريطة ${price} ${stamp}`, en: `Map price ${price} ${stamp}` },
    description: { ar: 'وصف عربي لإعلان سعر الخريطة، طويل بما يكفي للحد الأدنى المطلوب', en: 'English description for the map price label check, long enough to pass' },
    type: 'APARTMENT', purpose: 'SALE', price, area: 140, rooms: 3, bathrooms: 2,
    city: 'Cairo', address: `${stamp} Price Street`, lat: 30.045, lng: 31.235, amenities: [],
  }));
  const id = r.property?.id;
  if (!id) return null;
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: `Bearer ${owner.accessToken}` }, body: form });
  await post(`/properties/${id}/submit`, owner.accessToken);
  const ok = await post(`/admin/properties/${id}/approve`, admin.accessToken, {});
  if (ok.status >= 300) return null;
  return id;
};
const ids = [];
for (const price of [14_500_000, 1_450_000]) { const id = await seed(price); if (id) ids.push(id); }
if (ids.length !== 2) {
  for (const id of ids) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } });
  console.log('SKIP could not seed both listings'); process.exit(0);
}
const cleanup = async () => { for (const id of ids) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${owner.accessToken}` } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/map`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.leaflet-marker-icon', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(3000);
const labels = await page.evaluate(() => [...document.querySelectorAll('.leaflet-marker-icon')].map((el) => (el.textContent || '').trim()).filter(Boolean));
const has = (s) => labels.includes(s);
check('the map drew price pins', labels.length > 0, `${labels.length} pins`);
check('a 14.5M home is pinned 14.5M, not 15M', has('14.5M') && !has('15M'), JSON.stringify(labels.slice(0, 12)));
check('a 1.45M home is pinned 1.45M, not 1M', has('1.45M') && !has('1M'), JSON.stringify(labels.slice(0, 12)));
check('the two different prices do not share one label', has('14.5M') && has('1.45M'), '');
// A pin has room for a short price: a 900,000 home read "900,000" with all six digits while the pins
// around it read "14.5M".
const sixDigits = labels.filter((x) => /^[0-9]{1,3}(,[0-9]{3})+$/.test(x));
check('no pin spells out a whole six-digit price', sixDigits.length === 0, JSON.stringify(sixDigits.slice(0, 5)));
check('a price in the hundreds of thousands is compacted', labels.some((x) => /K$/.test(x)), JSON.stringify(labels.slice(0, 12)));
await page.screenshot({ path: '/downloads/map-price-labels.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
