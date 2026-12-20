// End-to-end flow against the real UI, using the dev mock API (docs/openapi.yaml behaviour). Exits non-zero on failure.
import { launch, login, WEB } from './helpers.mjs';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const fx = (n) => path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', n);
const out = process.env.OUT || '/downloads/shots';
let pass = 0, fail = 0; const results = [];
const check = async (name, fn) => { try { await fn(); pass++; results.push(`PASS ${name}`); } catch (e) { fail++; results.push(`FAIL ${name}: ${String(e.message).split('\n')[0]}`); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m ?? ''} expected ${b} got ${a}`); };
const ok = (c, m) => { if (!c) throw new Error(m); };
const { browser, ctx } = await launch(); const page = await ctx.newPage(); page.setDefaultTimeout(15000);
const pageErrors = []; page.on('pageerror', (e) => pageErrors.push(e.message));
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });

await check('register: client validation then success', async () => {
  await page.goto(WEB + '/register'); await page.click('button[type=submit]');
  ok(await page.locator('[role=alert]').count() >= 3, 'expected field errors');
  await page.fill('#f-Full\\ name', 'Nour Tester'); await page.fill('input[type=email]', 'nour@test.dev'); await page.fill('input[type=tel]', '+201098765432'); await page.fill('input[type=password]', 'abc12345');
  await page.click('button[type=submit]'); await page.waitForURL(WEB + '/');
});
await check('register: duplicate email shows server error', async () => {
  await ctx.clearCookies(); await page.goto(WEB + '/register'); await page.fill('#f-Full\\ name', 'Dup'); await page.fill('input[type=email]', 'nour@test.dev'); await page.fill('input[type=tel]', '+201098765432'); await page.fill('input[type=password]', 'abc12345'); await page.click('button[type=submit]');
  await page.waitForSelector('text=already registered');
});
await check('login: wrong password shows error', async () => {
  await login(page, 'buyer@darview.test', 'Wrong1234'); await page.waitForSelector('[data-testid=form-error]');
});
await check('login buyer + session persists across reload (refresh cookie)', async () => {
  await login(page, 'buyer@darview.test'); await page.waitForURL(WEB + '/'); await page.reload(); await page.waitForSelector('text=Sign out');
});
await check('search: purpose filter + URL state', async () => {
  await page.goto(WEB + '/properties?purpose=RENT'); await page.waitForSelector('[data-testid=property-card]');
  eq(await page.locator('[data-testid=property-card]').count(), 2, 'rent count');
  await page.goto(WEB + '/properties?q=nomatchxyz'); await page.waitForSelector('[data-testid=empty-state]');
});
await check('favorite toggles and appears in /favorites', async () => {
  await page.goto(WEB + '/properties'); await page.waitForSelector('[data-testid=property-card]');
  const card = page.locator('[data-testid=property-card]').first(); await card.hover(); await card.getByRole('button', { name: 'Save' }).click(); await page.waitForTimeout(500);
  await page.goto(WEB + '/favorites'); await page.waitForSelector('[data-testid=property-card]'); eq(await page.locator('[data-testid=property-card]').count(), 1);
});
await check('compare: two homes, best markers', async () => {
  await page.goto(WEB + '/properties'); await page.waitForSelector('[data-testid=property-card]');
  for (let i = 0; i < 2; i++) { const c = page.locator('[data-testid=property-card]').nth(i); await c.hover(); await c.getByRole('button', { name: 'Compare' }).click(); }
  await page.goto(WEB + '/compare'); await page.waitForSelector('[data-testid=compare-table]'); ok(await page.locator('text=best').count() >= 1, 'best marker');
  await shot('05-compare');
});
await check('detail: contact reveal gives tel + wa.me', async () => {
  await page.goto(WEB + '/properties'); await page.locator('[data-testid=property-card] a').first().click(); await page.click('[data-testid=reveal-contact]'); await page.waitForSelector('[data-testid=contact-box]');
  ok((await page.locator('[data-testid=contact-box] a').nth(1).getAttribute('href')).startsWith('https://wa.me/'), 'wa link');
});
await check('360 viewer: ready, hotspots, drag rotates, hotspot navigates', async () => {
  await page.goto(WEB + '/properties'); await page.locator('[data-testid=property-card]:has-text("Zamalek") a').click(); await page.click('[data-testid=start-tour]');
  await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 20000 }); await page.waitForTimeout(800);
  const v = page.locator('[data-testid=pano-viewer]'); const b1 = await v.screenshot(); const box = await v.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 250, box.y + box.height / 2, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(600);
  const b2 = await v.screenshot(); ok(!b1.equals(b2), 'view did not change after drag');
  await page.mouse.wheel(0, -400); await page.waitForTimeout(300); const b3 = await v.screenshot(); ok(!b2.equals(b3), 'wheel zoom did not change view');
  // go to the kitchen via the room list, then use a hotspot
  await page.locator('[data-testid=room-btn]:has-text("Kitchen")').click(); await page.waitForFunction(() => document.querySelector('[data-testid=tour-player]')?.getAttribute('data-scene') && document.querySelector('[data-testid=scene-name]')?.textContent === 'Kitchen');
  await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]'); await page.waitForTimeout(1200);
  const before = await page.locator('[data-testid=scene-name]').textContent();
  let clicked = false; for (let k = 0; k < 24 && !clicked; k++) { const vis = page.locator('[data-testid=hotspot]:visible button'); if (await vis.count()) { await vis.first().click(); clicked = true; } else { await page.mouse.move(box.x + 200, box.y + 200); await page.mouse.down(); await page.mouse.move(box.x + 420, box.y + 200, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(500); } }
  ok(clicked, 'no visible hotspot after panning'); await page.waitForTimeout(1500); ok((await page.locator('[data-testid=scene-name]').textContent()) !== before, 'scene did not change after hotspot');
  await shot('06-tour-after-hotspot');
});
await check('pano load error shows retry state', async () => {
  const p2 = await ctx.newPage(); await p2.route('**/assets/pano_*.jpg', (r) => r.abort());
  await p2.goto(WEB + '/properties'); await p2.locator('[data-testid=property-card]:has-text("Zamalek") a').click(); await p2.click('[data-testid=start-tour]'); await p2.waitForSelector('[data-testid=pano-error]'); await p2.close();
});
await check('search page shows error state and recovers on retry', async () => {
  const p2 = await ctx.newPage(); let block = true; await p2.route('**/api/v1/properties?*', (r) => (block ? r.abort() : r.continue()));
  await p2.goto(WEB + '/properties'); await p2.waitForSelector('[data-testid=error-state]', { timeout: 20000 }); block = false; await p2.click('[data-testid=error-state] button'); await p2.waitForSelector('[data-testid=property-card]'); await p2.close();
});
await check('arabic RTL toggles dir and renders', async () => {
  await page.goto(WEB); await page.click('text=العربية'); await page.waitForFunction(() => document.documentElement.dir === 'rtl'); await page.waitForSelector('[data-testid=property-card]'); await page.waitForTimeout(800); await shot('07-home-ar');
  await page.goto(WEB + '/properties'); await page.waitForSelector('[data-testid=property-card]'); await shot('08-search-ar'); await page.click('text=English'); await page.waitForFunction(() => document.documentElement.dir === 'ltr');
});
await check('buyer cannot open owner dashboard or admin', async () => {
  await page.goto(WEB + '/dashboard'); await page.waitForSelector('text=do not have access'); await page.goto(WEB + '/admin'); await page.waitForSelector('text=do not have access');
});
await check('logout', async () => { await page.goto(WEB); await page.click('text=Sign out'); await page.waitForSelector('text=Sign in'); });

let newId = null;
await check('owner: create listing (validation, then success), upload images', async () => {
  await login(page, 'owner@darview.test'); await page.waitForURL(WEB + '/dashboard'); await page.waitForSelector('[data-testid=listing-row]'); await shot('09-dashboard');
  await page.click('[data-testid=new-listing]'); await page.click('[data-testid=save-listing]'); ok(await page.locator('[role=alert]').count() >= 3, 'validation errors'); await shot('10-listing-form-errors');
  await page.fill('#f-Title', 'E2E Test Loft'); await page.fill('#f-Description', 'A loft created by the end to end test with plenty of light.'); await page.fill('#f-Price\\ \\(EGP\\)', '4500000'); await page.fill('#f-Area\\ \\(m²\\)', '120'); await page.fill('#f-Address', '5 Test Street'); await page.fill('#f-District', 'Maadi');
  await page.click('[data-testid=save-listing]'); await page.waitForURL(/\/dashboard\/listings\/[0-9a-f-]{36}$/); newId = page.url().split('/').pop();
  await page.waitForSelector('[data-testid=image-input]', { state: 'attached' }); await page.setInputFiles('[data-testid=image-input]', [fx('photo1.jpg'), fx('photo2.jpg')]); await page.waitForFunction(() => document.querySelectorAll('[data-testid=image-list] li').length === 2);
});
await check('owner: image validation rejects non-image', async () => {
  await page.setInputFiles('[data-testid=image-input]', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }); await page.waitForSelector('text=Only image files');
});
await check('owner: tour editor adds rooms, rejects bad ratio, places hotspot, previews', async () => {
  await page.goto(`${WEB}/dashboard/listings/${newId}/tour`); await page.waitForSelector('[data-testid=tour-editor]');
  await page.setInputFiles('[data-testid=pano-input]', fx('square.jpg')); await page.waitForSelector('text=2:1');
  await page.fill('[data-testid=room-name]', 'Lounge'); await page.setInputFiles('[data-testid=pano-input]', fx('pano.jpg')); await page.click('[data-testid=add-scene]'); await page.waitForFunction(() => document.querySelectorAll('[data-testid=scene-list] > li').length === 1);
  await page.fill('[data-testid=room-name]', 'Roof'); await page.setInputFiles('[data-testid=pano-input]', fx('pano2.jpg')); await page.click('[data-testid=add-scene]'); await page.waitForFunction(() => document.querySelectorAll('[data-testid=scene-list] > li').length === 2);
  await page.locator('[data-testid=scene-list] > li button:has-text("Lounge")').first().click(); await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 20000 }); await page.waitForTimeout(800);
  await page.selectOption('[data-testid=hotspot-target]', { label: 'Roof' }); await page.click('[data-testid=place-hotspot]');
  const box = await page.locator('[data-testid=pano-viewer]').boundingBox(); await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.55);
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=hotspot-list] li').length === 1); await shot('11-tour-editor');
  await page.click('[data-testid=preview-tab]'); await page.waitForSelector('[data-testid=tour-player]'); await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]'); await page.waitForTimeout(600); await shot('12-tour-preview');
});
await check('owner: submit for review', async () => {
  await page.goto(`${WEB}/dashboard/listings/${newId}`); await page.waitForSelector('[data-testid=submit-listing]'); await page.click('[data-testid=submit-listing]'); await page.waitForURL(WEB + '/dashboard'); await page.waitForSelector('text=E2E Test Loft'); ok(await page.locator('tr:has-text("E2E Test Loft"):has-text("In review")').count() === 1, 'status in review');
  await shot('13-dashboard-after');
});
await check('owner: delete a listing needs confirmation', async () => {
  await page.goto(WEB + '/dashboard'); await page.waitForSelector('tr:has-text("Pending Nasr City")'); const row = page.locator('tr:has-text("Pending Nasr City")'); ok(await row.count() === 1, 'seed row'); await row.getByRole('button', { name: 'Delete' }).click(); await row.getByRole('button', { name: 'Confirm' }).click(); await page.waitForFunction(() => !document.body.innerText.includes('Pending Nasr City'));
});
await check('admin: reject needs reason, approve works, users ban', async () => {
  await ctx.clearCookies(); await login(page, 'admin@darview.test'); await page.waitForURL(WEB + '/admin'); await page.click('[data-testid=tab-listings]'); await page.waitForSelector('[data-testid=admin-list]');
  await page.click('[data-testid=open-review]'); await page.waitForSelector('[data-testid=review-panel] img'); await page.click('[data-testid=reject]'); await page.waitForSelector('text=required when rejecting'); await shot('14-admin-review');
  await page.click('[data-testid=approve]'); await page.waitForSelector('text=Nothing to show');
  await page.click('[role=tab]:has-text("Live")'); await page.waitForSelector('text=E2E Test Loft');
  await page.click('[data-testid=tab-users]'); await page.waitForSelector('[data-testid=user-table]'); await page.locator('tr:has-text("buyer@darview.test") button:has-text("Suspend")').click(); await page.waitForSelector('tr:has-text("buyer@darview.test") >> text=Suspended'); await shot('15-admin-users');
});
await check('suspended user cannot log in', async () => { await ctx.clearCookies(); await login(page, 'buyer@darview.test'); await page.waitForSelector('[data-testid=form-error]'); });
await check('no uncaught page errors', async () => { eq(pageErrors.length, 0, pageErrors.join(' | ')); });
console.log(results.join('\n')); console.log(`\n${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
