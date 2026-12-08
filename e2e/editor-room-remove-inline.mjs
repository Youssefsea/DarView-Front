// Removing a room from a tour is guarded by the browser's confirm, and the message was the same generic
// sentence for every room: it did not say which room, and it did not say that links from other rooms
// pointing here go with it. This removes a room that two other rooms link to and reads the question.
import { readFileSync } from 'node:fs';
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP owner login failed'); process.exit(0); }
const token = owner.accessToken;
const stamp = Date.now();
const c = await j(await post('/properties', token, {
  title: { ar: `إعلان فحص حذف غرفة ${stamp}`, en: `Room remove check ${stamp}` },
  description: { ar: 'وصف عربي لفحص تأكيد حذف الغرفة، طويل بما يكفي للحد الأدنى', en: 'English description for the room remove check, long enough' },
  type: 'APARTMENT', purpose: 'SALE', price: 1_300_000, area: 105, rooms: 3, bathrooms: 1,
  city: 'Cairo', address: '11 Remove Street', lat: 30.05, lng: 31.3, amenities: [],
}));
const id = c.property?.id;
if (!id) { console.log('SKIP could not seed a listing'); process.exit(0); }
const cleanup = async () => { await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }); };
const pano = readFileSync('/tmp/pano.png');
const form = new FormData(); form.append('file', new Blob([pano], { type: 'image/png' }), 'pano.png');
const up = await j(await fetch(`${API}/properties/${id}/panoramas`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form }));
const panoramaId = up.panorama?.id;
if (!panoramaId) { console.log('SKIP panorama upload failed'); await cleanup(); process.exit(0); }
const rooms = {};
for (const en of ['Hall', 'Kitchen', 'Balcony']) {
  const r = await j(await post(`/properties/${id}/tour/scenes`, token, { panoramaId, name: { en, ar: en } }));
  if (!r.scene) { console.log('SKIP could not seed rooms'); await cleanup(); process.exit(0); }
  rooms[en] = r.scene.id;
}
// Two links into the balcony, from the hall and from the kitchen.
for (const from of ['Hall', 'Kitchen']) {
  await post(`/tours/scenes/${rooms[from]}/hotspots`, token, { yaw: 0.5, pitch: 0, label: { en: 'To balcony', ar: 'إلى الشرفة' }, targetSceneId: rooms.Balcony });
}

const { browser, ctx } = await launch({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard/listings/${id}/tour`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=scene-list] li', { timeout: 30000 });
await page.waitForTimeout(1200);
const roomCount = () => page.locator('[data-testid=scene-list] li').count();

// The question is part of the page now, not the browser's own dialog: on an Arabic page a native
// confirm shows the browser's English OK / Cancel, and it cannot be reached or read like the rest.
let dialogs = 0;
page.on('dialog', async (d) => { dialogs++; await d.dismiss(); });
await page.locator('[data-testid=scene-list] li').nth(2).locator('button').first().click();
await page.waitForTimeout(700);
await page.locator('[data-testid=scene-list] li').nth(2).locator('button', { hasText: /remove room/i }).click();
await page.waitForTimeout(800);
const group = page.locator('[data-testid=room-remove-confirm]');
const shown = await group.count();
const q = shown ? (await group.innerText()).replace(/\s+/g, ' ') : '';
check('removing a room asks first', shown === 1, `${shown} question(s)`);
check('the question names the room', /Balcony/i.test(q), JSON.stringify(q));
check('the question says how many links point here', /2/.test(q), JSON.stringify(q));
check('the question is not the browser\'s own dialog', dialogs === 0, `${dialogs} dialog(s)`);

if (shown !== 1) {
  check('cancelling keeps the room', false, 'there was no question to cancel');
  check('confirming removes the room', false, 'there was no question to confirm');
} else {
  await page.locator('[data-testid=room-remove-cancel]').click();
  await page.waitForTimeout(600);
  check('cancelling keeps the room', (await roomCount()) === 3, String(await roomCount()));

  await page.locator('[data-testid=scene-list] li').nth(2).locator('button', { hasText: /remove room/i }).click();
  await page.waitForTimeout(600);
  await page.locator('[data-testid=room-remove-yes]').click();
  await page.waitForTimeout(2000);
  check('confirming removes the room', (await roomCount()) === 2, String(await roomCount()));
}

await page.screenshot({ path: '/downloads/editor-room-remove-inline.png' });
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
