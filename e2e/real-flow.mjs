// Owner -> admin flow in a real browser against the REAL backend (not the mock).
// Needs: backend on :4000 (CORS allows :3000), `npx next start -p 3000` (production build), seeded dev DB.
// usage: WEB=http://localhost:3000 node e2e/real-flow.mjs
import { launch, WEB } from './helpers.mjs';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const fx = (n) => path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', n);
let pass = 0, fail = 0;
const check = async (name, fn) => { try { await fn(); pass++; console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name + ':', String(e.message).split('\n')[0]); } };
const { browser, ctx } = await launch(); const page = await ctx.newPage(); page.setDefaultTimeout(15000);
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
const title = 'Real Flow Loft ' + (Date.now() % 100000); let id;
const signIn = async (email, pw) => { await ctx.clearCookies(); await page.goto(WEB + '/login'); await page.fill('input[type=email]', email); await page.fill('input[type=password]', pw); await page.click('button[type=submit]'); };
await check('owner signs in and reaches the dashboard', async () => { await signIn('owner@darview.local', 'Owner1234'); await page.waitForURL(WEB + '/dashboard'); });
await check('owner creates a listing', async () => {
  await page.click('[data-testid=new-listing]');
  await page.fill('#f-Title', title); await page.fill('#f-Description', 'Created by the real-backend end to end test, with plenty of light.');
  await page.fill('#f-Price\\ \\(EGP\\)', '4500000'); await page.fill('#f-Area\\ \\(m²\\)', '120'); await page.fill('#f-Address', '5 Test Street'); await page.fill('#f-District', 'Maadi');
  await page.click('[data-testid=save-listing]'); await page.waitForURL(/\/dashboard\/listings\/[0-9a-f-]{36}$/); id = page.url().split('/').pop();
});
await check('owner uploads 2 photos', async () => {
  await page.waitForSelector('[data-testid=image-input]', { state: 'attached' });
  await page.setInputFiles('[data-testid=image-input]', [fx('photo1.jpg'), fx('photo2.jpg')]);
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=image-list] li').length === 2);
});
await check('a non-image file is refused with a message', async () => {
  await page.setInputFiles('[data-testid=image-input]', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<?php echo 1;') });
  await page.waitForSelector('text=/not|invalid|only|JPEG/i');
  if (await page.locator('[data-testid=image-list] li').count() !== 2) throw new Error('photo count changed');
});
await check('owner submits the listing for review', async () => { await page.click('[data-testid=submit-listing]'); await page.waitForURL(WEB + '/dashboard'); await page.waitForSelector('[data-testid=listing-row] >> text=' + title); });
await check('the pending listing is not public', async () => { const r = await page.request.get('http://127.0.0.1:4000/api/v1/properties/' + id); if (r.status() !== 404) throw new Error('status ' + r.status()); });
await check('admin approves it', async () => {
  await signIn('admin@darview.local', 'Admin1234'); await page.waitForURL(WEB + '/admin'); await page.click('[data-testid=tab-listings]');
  await page.waitForSelector('[data-testid=admin-list]'); await page.locator('[data-testid=admin-list] li', { hasText: title }).locator('[data-testid=open-review]').click(); // this listing only, never another pending one
  await page.waitForSelector('[data-testid=review-panel]'); await page.click('[data-testid=approve]'); await page.waitForTimeout(800);
});
await check('the approved listing is public with its photos', async () => {
  const r = await page.request.get('http://127.0.0.1:4000/api/v1/properties/' + id); if (r.status() !== 200) throw new Error('status ' + r.status());
  await ctx.clearCookies(); await page.goto(WEB + '/properties/' + id); await page.waitForSelector('text=' + title);
  await page.waitForTimeout(1500); const loaded = await page.locator('main img').evaluateAll((els) => els.filter((i) => i.complete && i.naturalWidth > 0).length); if (loaded < 1) throw new Error('no image actually loaded (naturalWidth 0)');
});
await check('cleanup: owner deletes the listing', async () => { const t = await (await page.request.post('http://127.0.0.1:4000/api/v1/auth/login', { data: { email: 'owner@darview.local', password: 'Owner1234' } })).json(); const r = await page.request.delete('http://127.0.0.1:4000/api/v1/properties/' + id, { headers: { authorization: 'Bearer ' + t.accessToken } }); if (r.status() !== 204) throw new Error('status ' + r.status()); });
await check('no uncaught page errors', async () => { if (errs.length) throw new Error(errs[0].slice(0, 120)); });
console.log(`${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
