// The enlarged viewer could only be closed: on a phone there was no way to reach the next photo,
// although the gallery behind it has arrows. It now carries previous/next buttons and a counter.
import { readFileSync } from 'node:fs';
import { launch, login, WEB } from './helpers.mjs';
const API = process.env.API || 'http://localhost:4000/api/v1';
const { accessToken } = await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) })).json();
const auth = { Authorization: 'Bearer ' + accessToken };
const created = await (await fetch(API + '/properties', { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: { en: 'Lightbox controls ' + Date.now(), ar: 'فحص أسهم العارض' }, description: { en: 'Scratch listing for the lightbox controls suite.', ar: 'إعلان مؤقت لفحص أسهم العارض.' }, type: 'APARTMENT', purpose: 'SALE', price: 1000000, area: 90, rooms: 2, bathrooms: 1, floor: null, furnished: false, amenities: [], city: 'Cairo', district: null, address: 'Scratch 4', lat: null, lng: null }) })).json();
const id = created?.property?.id || created?.id;
if (!id) { console.log('SKIP: could not create a scratch listing'); process.exit(0); }
for (const name of ['a.png', 'b.png', 'c.png']) { const fd = new FormData(); fd.append('files', new Blob([readFileSync('/tmp/pano.png')], { type: 'image/png' }), name); await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: auth, body: fd }); }
const fails = []; const check = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fails.push(n); };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
try {
  await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2000);
  await page.goto(`${WEB}/properties/${id}`);
  await page.waitForSelector('button[aria-label] img', { timeout: 20000 });
  await page.locator('button[aria-label]:has(img)').first().click();
  const dialog = page.locator('[role=dialog]');
  await dialog.waitFor({ timeout: 5000 });
  check('the viewer offers a way to the next photo', (await page.locator('[data-testid=lightbox-next]').count()) > 0);
  check('and back to the previous one', (await page.locator('[data-testid=lightbox-prev]').count()) > 0);
  const src = () => page.locator('[role=dialog] img').getAttribute('src');
  const before = await src();
  await page.locator('[data-testid=lightbox-next]').click(); await page.waitForTimeout(400);
  check('next shows a different photo', (await src()) !== before);
  check('the counter follows', /2\s*\/\s*3/.test(await page.locator('[data-testid=lightbox-counter]').innerText()));
  await page.locator('[data-testid=lightbox-prev]').click(); await page.waitForTimeout(400);
  check('previous goes back', (await src()) === before);
  check('the viewer is still open after using the arrows', (await dialog.count()) > 0);
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: auth });
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
