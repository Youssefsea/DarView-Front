// The same dead end as the review panel, one step away: an owner opening their own PENDING listing
// sees the "360 tour" section, and the inline viewer reads the public tour payload, which only
// answers for APPROVED listings - so their own tour said it did not exist.
import { readFileSync } from 'node:fs';
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP seeded login failed'); process.exit(0); }
const stamp = Date.now();
const listing = await j(await post('/properties', owner.accessToken, {
  title: { ar: `إعلان فحص جولة المالك ${stamp}`, en: `Owner pending tour ${stamp}` },
  description: { ar: 'وصف عربي لفحص جولة الإعلان قيد المراجعة، طويل بما يكفي', en: 'English description for the owner pending tour check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_500_000, area: 130, rooms: 3, bathrooms: 2,
  city: 'Cairo', address: `${stamp} Owner Street`, lat: 30.05, lng: 31.3, amenities: [],
}));
const id = listing.property?.id;
if (!id) { console.log('SKIP could not seed the listing'); process.exit(0); }
const img = new FormData(); img.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: img });
const pano = new FormData(); pano.append('file', new Blob([readFileSync('/tmp/pano.png')], { type: 'image/png' }), 'pano.png');
const up = await j(await fetch(`${API}/properties/${id}/panoramas`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: pano }));
if (!up.panorama?.id) { console.log('SKIP panorama upload failed'); await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); process.exit(0); }
await post(`/properties/${id}/tour/scenes`, owner.accessToken, { panoramaId: up.panorama.id, name: { en: 'Living room', ar: 'غرفة المعيشة' } });
await post(`/properties/${id}/submit`, owner.accessToken);
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/properties/${id}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
check('the page still says the listing is pending', /PENDING|قيد المراجعة/i.test(body), JSON.stringify(body.match(/PENDING|قيد المراجعة/gi)));
const start = page.locator('[data-testid=start-tour]');
const hasStart = await start.count();
if (hasStart) { await start.first().click(); await page.waitForTimeout(3500); }
const noTour = /no virtual tour|لا توجد جولة/i.test((await page.locator('body').innerText()).replace(/\s+/g, ' '));
const viewer = await page.locator('[data-testid=pano-viewer]').count();
check('the owner can see their own tour while the listing is pending', viewer > 0 && !noTour, JSON.stringify({ viewer, noTour }));
await page.screenshot({ path: '/downloads/owner-pending-tour-inline.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
