// A shared comparison link can name more homes than the table holds. The page kept the first four
// and dropped the rest without a word, so a six-home link showed four columns and said nothing.
import { launch, WEB } from './helpers.mjs';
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
const seed = async (n) => {
  const c = await j(await post('/properties', owner.accessToken, {
    title: { ar: `إعلان فحص حد المقارنة ${n}`, en: `Compare link cap ${stamp}-${n}` },
    description: { ar: 'وصف عربي لفحص حد رابط المقارنة، طويل بما يكفي للحد الأدنى', en: 'English description for the compare link cap, long enough' },
    type: 'APARTMENT', purpose: 'SALE', price: 1_000_000 + n * 100_000, area: 90 + n * 10, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: `${n} Cap Street`, lat: 30.05, lng: 31.3, amenities: [],
  }));
  const id = c.property?.id; if (!id) return null;
  const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
  await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
  await post(`/properties/${id}/submit`, owner.accessToken);
  await post(`/admin/properties/${id}/approve`, admin.accessToken);
  return id;
};
const ids = [];
for (let i = 1; i <= 6; i++) ids.push(await seed(i));
if (ids.some((x) => !x)) { console.log('SKIP could not seed the listings'); process.exit(0); }
const cleanup = async () => { for (const id of ids) await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
const open = async (list) => {
  await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.removeItem('dv-compare'));
  await page.goto(`${WEB}/compare?ids=${list.join(',')}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid=compare-table]', { timeout: 20000 });
  await page.waitForTimeout(1500);
};
const note = async () => page.locator('[data-testid=compare-trimmed]').innerText().catch(() => '');
const cols = async () => page.locator('[data-testid=compare-table] thead th[data-cmp-remove], [data-testid=compare-table] thead th button[data-cmp-remove]').count();

await open(ids.slice(0, 2));
const quiet = await note();
check('a two-home link says nothing about dropped homes', quiet === '', JSON.stringify(quiet));

await open(ids);
const n = await note();
check('a six-home link says homes were set aside', n.trim().length > 0, JSON.stringify(n.replace(/\s+/g, ' ')));
check('a six-home link still shows four columns', (await cols()) === 4, String(await cols()));
await page.screenshot({ path: '/downloads/compare-link-cap.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
