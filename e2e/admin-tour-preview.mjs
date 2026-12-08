// The admin review panel links a listing's tour to the public /tour/<id> page, which only answers
// for APPROVED listings - so the reviewer of a PENDING listing clicked "360° tour" and got "no tour".
// The tour they were asked to check was the one thing they could not see.
import { readFileSync } from 'node:fs';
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
const listing = await j(await post('/properties', owner.accessToken, {
  title: { ar: `إعلان فحص معاينة الجولة ${stamp}`, en: `Admin tour preview ${stamp}` },
  description: { ar: 'وصف عربي لفحص معاينة الجولة من لوحة الإدارة، طويل بما يكفي', en: 'English description for the admin tour preview check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_400_000, area: 125, rooms: 3, bathrooms: 2,
  city: 'Cairo', address: `${stamp} Preview Street`, lat: 30.05, lng: 31.3, amenities: [],
}));
const id = listing.property?.id;
if (!id) { console.log('SKIP could not seed the listing'); process.exit(0); }
const img = new FormData(); img.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: img });
const pano = new FormData(); pano.append('file', new Blob([readFileSync('/tmp/pano.png')], { type: 'image/png' }), 'pano.png');
const up = await j(await fetch(`${API}/properties/${id}/panoramas`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: pano }));
if (!up.panorama?.id) { console.log('SKIP panorama upload failed', JSON.stringify(up).slice(0, 120)); await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); process.exit(0); }
await post(`/properties/${id}/tour/scenes`, owner.accessToken, { panoramaId: up.panorama.id, name: { en: 'Living room', ar: 'غرفة المعيشة' } });
await post(`/properties/${id}/submit`, owner.accessToken);
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
const page = await ctx.newPage();
await page.goto(WEB + '/login'); await page.fill('input[type=email]', 'admin@darview.local'); await page.fill('input[type=password]', 'Admin1234'); await page.click('button[type=submit]');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/admin`, { waitUntil: 'domcontentloaded' });
await page.locator('[role=tab]').nth(1).click().catch(() => {});
await page.waitForTimeout(2500);
// find the seeded listing's review button by title text
const row = page.locator('[data-testid=admin-list] li', { hasText: String(stamp) }).first();
await row.locator('[data-testid=open-review]').click();
await page.waitForSelector('[data-testid=review-panel]', { timeout: 20000 });
await page.waitForTimeout(1500);
const href = await page.evaluate(() => { const a = [...document.querySelectorAll('[data-testid=review-panel] a')].find((x) => /tour/.test(x.getAttribute('href') || '')); return a?.getAttribute('href') || ''; });
check('the review panel offers the tour', !!href, JSON.stringify(href));
check('the tour link is not the approved-only public page', !!href && !/^\/tour\/[^?]+$/.test(href), JSON.stringify(href));

await page.goto(WEB + (href || `/tour/${id}`), { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const showsViewer = await page.locator('[data-testid=pano-viewer]').count();
check('the admin can see the pending tour from that link', showsViewer > 0, JSON.stringify(text.slice(0, 120)));
await page.screenshot({ path: '/downloads/admin-tour-preview.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
