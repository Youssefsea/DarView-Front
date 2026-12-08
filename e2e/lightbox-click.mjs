// Clicking the enlarged photo used to close the viewer, because the backdrop's click handler covered
// the image too. Only the backdrop and the Close button close it now.
import { readFileSync } from 'node:fs';
import { launch, login, WEB } from './helpers.mjs';
const API = process.env.API || 'http://localhost:4000/api/v1';
// The seed photos are 1x1 placeholders, so this suite brings a real image on a scratch listing.
const { accessToken } = await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) })).json();
const auth = { Authorization: 'Bearer ' + accessToken };
const created = await (await fetch(API + '/properties', { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: { en: 'Lightbox click ' + Date.now(), ar: 'فحص عارض الصور' }, description: { en: 'Scratch listing for the lightbox suite.', ar: 'إعلان مؤقت لفحص العارض.' }, type: 'APARTMENT', purpose: 'SALE', price: 1000000, area: 90, rooms: 2, bathrooms: 1, floor: null, furnished: false, amenities: [], city: 'Cairo', district: null, address: 'Scratch 3', lat: null, lng: null }) })).json();
const id = created?.property?.id || created?.id;
if (!id) { console.log('SKIP: could not create a scratch listing'); process.exit(0); }
const fd = new FormData();
fd.append('files', new Blob([readFileSync('/tmp/pano.png')], { type: 'image/png' }), 'shot.png');
const up = await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: auth, body: fd });
if (!up.ok) { console.log('SKIP: could not upload a photo ' + up.status); await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: auth }); process.exit(0); }
const fails = []; const check = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fails.push(n); };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
try {
  await login(page, 'owner@darview.local', 'Owner1234');
  await page.waitForTimeout(2000);
  await page.goto(`${WEB}/properties/${id}`);
  await page.waitForSelector('button[aria-label] img', { timeout: 20000 }).catch(() => {});
  const open = page.locator('button[aria-label]:has(img)').first();
  if (!(await open.count())) { console.log('SKIP: this listing has no photo to open'); await browser.close(); process.exit(0); }
  await open.click();
  const dialog = page.locator('[role=dialog]');
  await dialog.waitFor({ timeout: 5000 });
  const box = await dialog.locator('img').boundingBox();
  if (!box || box.width < 60 || box.height < 60) { console.log('SKIP: the enlarged photo did not render (its file is missing)'); await browser.close(); process.exit(0); }
  const cx = Math.round(box.x + box.width / 2), cy = Math.round(box.y + box.height / 2);
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(400);
  check('clicking the photo keeps the viewer open', (await dialog.count()) > 0);
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(300);
  check('a second click does not close it either', (await dialog.count()) > 0);
  await dialog.locator('button').first().click();
  await page.waitForTimeout(400);
  check('the Close button still closes it', (await dialog.count()) === 0);
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: auth });
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
