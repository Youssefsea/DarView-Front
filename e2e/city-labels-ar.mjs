// Arabic pages print the city as stored, so a Cairo listing reads "Maadi, Cairo" inside an otherwise
// Arabic page. The six cities in the picker are known values, so they can be shown in Arabic while
// the stored value (and the search filter that matches on it) stays English.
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
  title: { ar: `إعلان فحص اسم المدينة ${stamp}`, en: `City label check ${stamp}` },
  description: { ar: 'وصف عربي لفحص اسم المدينة في الصفحة العربية، طويل بما يكفي', en: 'English description for the city label check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 2_000_000, area: 100, rooms: 2, bathrooms: 1,
  city: 'Cairo', district: 'Maadi', address: `${stamp} City Street`, lat: 30.05, lng: 31.3, amenities: [],
}));
const id = listing.property?.id;
if (!id) { console.log('SKIP could not seed the listing'); process.exit(0); }
const form = new FormData(); form.append('files', new Blob([PNG], { type: 'image/png' }), 'p.png');
await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + owner.accessToken }, body: form });
await post(`/properties/${id}/submit`, owner.accessToken);
await post(`/admin/properties/${id}/approve`, admin.accessToken);
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const arCtx = await browser.newContext({ viewport: { width: 1280, height: 950 }, locale: 'ar-EG' });
await arCtx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const ar = await arCtx.newPage();
await ar.goto(WEB + '/properties/' + id, { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(2000);
// The location line is upper-cased by CSS, so compare without case.
const kickers = await ar.locator('p.kicker').allInnerTexts();
const locationLine = kickers.find((s) => /cairo|القاهرة/i.test(s)) || '';
check('the Arabic page names the city in Arabic', /القاهرة/.test(locationLine), JSON.stringify(locationLine));
check('the Arabic page does not print the stored English city name', !/cairo/i.test(locationLine), JSON.stringify(locationLine));

await ar.goto(WEB + '/properties?city=Cairo', { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(2500);
const citySelect = ar.locator('aside select').filter({ has: ar.locator('option[value="Cairo"]') }).first();
const selected = await citySelect.evaluate((el) => ({ value: el.value, text: el.options[el.selectedIndex]?.text ?? '' })).catch(() => null);
check('the Arabic filter offers the city in Arabic', !!selected && /القاهرة/.test(selected.text), JSON.stringify(selected));
check('the filter still sends the stored English value', !!selected && selected.value === 'Cairo', JSON.stringify(selected));
const results = await ar.locator('[data-testid=result-count]').innerText().catch(() => '');
check('filtering by that city still finds the listing', /[1-9١-٩]/.test(results), JSON.stringify(results.replace(/\s+/g, ' ')));
await ar.screenshot({ path: '/downloads/city-labels-ar.png' });

const en = await ctx.newPage();
await en.goto(WEB + '/properties/' + id, { waitUntil: 'domcontentloaded' });
await en.waitForTimeout(2000);
const enLine = (await en.locator('p.kicker').allInnerTexts()).find((s) => /cairo|القاهرة/i.test(s)) || '';
check('the English page still prints Cairo', /cairo/i.test(enLine) && !/القاهرة/.test(enLine), JSON.stringify(enLine));

await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
