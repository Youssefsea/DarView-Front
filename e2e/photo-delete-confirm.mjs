// Removing a gallery photo destroys the upload on the server, and the button sat one click away in a
// grid of them with no undo. It now asks first, and each button names the photo it would delete
// instead of a column of identical "Remove" buttons.
import { readFileSync } from 'node:fs';
import { launch, login, WEB } from './helpers.mjs';
const API = process.env.API || 'http://localhost:4000/api/v1';
const fails = []; const check = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fails.push(n); };
const { accessToken } = await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) })).json();
const auth = { Authorization: 'Bearer ' + accessToken };
const created = await (await fetch(API + '/properties', { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: { en: 'Photo delete confirm ' + Date.now(), ar: 'فحص حذف الصورة' }, description: { en: 'Scratch listing for the photo delete suite.', ar: 'إعلان مؤقت للفحص.' }, type: 'APARTMENT', purpose: 'SALE', price: 1000000, area: 90, rooms: 2, bathrooms: 1, floor: null, furnished: false, amenities: [], city: 'Cairo', district: null, address: 'Scratch 1', lat: null, lng: null }) })).json();
const id = created?.property?.id || created?.id;
if (!id) { console.log('SKIP: could not create a scratch listing: ' + JSON.stringify(created).slice(0, 200)); process.exit(0); }
const fd = new FormData();
fd.append('files', new Blob([readFileSync('/tmp/pano.png')], { type: 'image/png' }), 'scratch.png');
const up = await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: auth, body: fd });
if (!up.ok) { console.log('SKIP: upload failed ' + up.status); await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: auth }); process.exit(0); }
const { browser, ctx } = await launch();
const page = await ctx.newPage();
try {
  await login(page, 'owner@darview.local', 'Owner1234');
  await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 20000 });
  await page.goto(`${WEB}/dashboard/listings/${id}`);
  await page.waitForSelector('[data-testid=image-list] li', { timeout: 20000 });
  const count = () => page.locator('[data-testid=photo-count]').innerText();
  const rm = () => page.locator('[data-testid=image-list] li button').filter({ hasText: /^Remove$/ }).first();
  check('the remove button names the photo it would delete', /\b1\b/.test((await rm().getAttribute('aria-label')) || ''));
  await rm().click(); await page.waitForTimeout(800);
  check('the first click asks instead of deleting', (await count()).includes('1'));
  check('the question is on screen', await page.locator('[data-testid=confirm-remove-photo]').isVisible());
  await page.locator('[data-testid=cancel-remove-photo]').click(); await page.waitForTimeout(400);
  check('cancelling keeps the photo', (await count()).includes('1') && (await rm().count()) === 1);
  await rm().click();
  await page.locator('[data-testid=confirm-remove-photo]').click(); await page.waitForTimeout(2000);
  check('confirming deletes it', (await count()).includes('0') && (await page.locator('[data-testid=image-list] li').count()) === 0);
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: auth });
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
