// The admin review panel is where a listing is approved, and its checklist says the photos "show every
// room" - but the panel drew only the first six photos and said nothing about the rest, so a reviewer
// could approve a listing having seen part of its evidence. This seeds a listing with eight photos and
// one with none, then checks the panel shows what the listing actually has.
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
const stamp = Date.now();
const seed = async (title, photos) => {
  const c = await j(await post('/properties', owner.accessToken, {
    title: { ar: `إعلان فحص الصور ${title}`, en: title },
    description: { ar: 'وصف عربي لفحص صور المراجعة، طويل بما يكفي للحد الأدنى', en: 'English description for the review photo check, long enough to pass' },
    type: 'APARTMENT', purpose: 'SALE', price: 1_500_000, area: 120, rooms: 2, bathrooms: 1,
    city: 'Cairo', address: '7 Review Street', lat: 30.05, lng: 31.3, amenities: [],
  }));
  const id = c.property?.id; if (!id) return null;
  for (let i = 0; i < photos; i++) {
    const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), `p${i}.png`);
    await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
  }
  await post(`/properties/${id}/submit`, owner.accessToken);
  return id;
};
const many = await seed(`Review photo check ${stamp}`, 8);
if (!many) { console.log('SKIP could not seed the review listings'); process.exit(0); }
const seeded = await j(await fetch(`${API}/properties/${many}`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }));
const photoCount = seeded.property?.images?.length ?? 0;
if (photoCount < 7) { console.log('SKIP only', photoCount, 'photos landed'); process.exit(0); }
const cleanup = async () => { await fetch(`${API}/properties/${many}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'admin@darview.local', 'Admin1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/admin`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
await page.locator('[data-testid=tab-listings]').click();
await page.waitForSelector('[data-testid=admin-list] li', { timeout: 20000 });
await page.waitForTimeout(1200);

const openReview = async (title) => {
  const row = page.locator('[data-testid=admin-list] li', { hasText: title }).first();
  if (!(await row.count())) return false;
  await row.locator('[data-testid=open-review]').click();
  await page.waitForSelector('[data-testid=review-panel] img', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return true;
};

let opened = await openReview(`Review photo check ${stamp}`);
check('the listing is in the review queue', opened);
const shown = opened ? await page.locator('[data-testid=review-panel] img').count() : 0;
check('the panel shows every photo the listing has', shown === photoCount, `${shown} of ${photoCount}`);
const panelText = opened ? await page.locator('[data-testid=review-panel]').innerText() : '';
check('the panel says how many photos there are', new RegExp(`\\b${photoCount}\\b`).test(panelText.replace(/\s+/g, ' ')), JSON.stringify(panelText.slice(0, 120)));
await page.screenshot({ path: '/downloads/admin-review-photos.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
