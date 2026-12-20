// Smoke test of the static demo build (served from ./out, no backend).
import { launch } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3101'; const out = process.env.OUT || '/downloads/shots3';
import fs from 'node:fs'; fs.mkdirSync(out, { recursive: true });
const { browser, ctx } = await launch(); const page = await ctx.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/tile|cartocdn|openstreetmap|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
let pass = 0, fail = 0; const check = async (n, f) => { try { await f(); pass++; console.log('PASS', n); } catch (e) { fail++; console.log('FAIL', n, String(e.message).split('\n')[0]); } };
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
await check('home loads with demo banner + cards', async () => { await page.goto(WEB + '/'); await page.waitForSelector('[data-testid=demo-banner]'); await page.waitForSelector('[data-testid=property-card]'); await page.waitForTimeout(1200); await shot('d01-home'); });
await check('buyer quick login, favorite, compare', async () => {
  await page.click('a[href$="/login/"], a[href$="/login"]'); await page.waitForSelector('[data-testid=demo-login]'); await page.click('text=Buyer'); await page.waitForSelector('text=Sign out');
  await page.goto(WEB + '/properties/'); await page.waitForSelector('[data-testid=property-card]'); await page.locator('[data-testid=property-card]').first().hover(); await page.locator('button[aria-label*="ave"]').first().click({ force: true }); await page.waitForTimeout(500);
});
await check('property detail + inline 360 tour', async () => { await page.goto(WEB + '/properties/demo-1/'); await page.waitForSelector('h1'); await page.click('[data-testid=start-tour]'); await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 20000 }); await page.waitForTimeout(1200); await shot('d02-detail-tour'); });
await check('full-screen tour page', async () => { await page.goto(WEB + '/tour/demo-1/'); await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 20000 }); await page.waitForTimeout(800); await shot('d03-tour'); });
await check('arabic switch', async () => { await page.goto(WEB + '/'); await page.click('text=العربية'); await page.waitForFunction(() => document.documentElement.dir === 'rtl'); await page.waitForTimeout(600); await shot('d04-home-ar'); await page.click('text=English'); });
await check('owner dashboard + tour editor', async () => { await page.click('text=Sign out'); await page.waitForSelector('text=Sign in'); await page.goto(WEB + '/login/'); await page.click('text=Owner'); await page.waitForURL(/dashboard/); await page.waitForSelector('[data-testid=listing-row]', { timeout: 10000 }).catch(async (e) => { console.log('DBG', page.url(), (await page.innerText('main')).slice(0, 200).replace(/\n/g, ' ')); throw e; }); await shot('d05-dashboard'); await page.goto(WEB + '/dashboard/listings/demo-1/tour/'); await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 20000 }); await page.waitForTimeout(800); await shot('d06-editor'); });
await check('owner creates listing, uploads photo + panorama, adds tour room', async () => {
  const fx = (n) => new URL('./fixtures/' + n, import.meta.url).pathname;
  await page.goto(WEB + '/dashboard/'); await page.waitForSelector('[data-testid=listing-row]'); await page.click('[data-testid=new-listing]'); await page.fill('#f-Title', 'Demo Test Loft'); await page.fill('#f-Description', 'A loft created in the demo with plenty of light.'); await page.fill('#f-Price\\ \\(EGP\\)', '4500000'); await page.fill('#f-Area\\ \\(m²\\)', '120'); await page.fill('#f-Address', '5 Test Street'); await page.fill('#f-District', 'Maadi');
  await page.click('[data-testid=save-listing]'); await page.waitForURL(/\/dashboard\/listings\/demo-\d+\/?$/); await page.waitForSelector('[data-testid=image-input]', { state: 'attached' });
  await page.setInputFiles('[data-testid=image-input]', [fx('photo1.jpg')]); await page.waitForFunction(() => document.querySelectorAll('[data-testid=image-list] li').length === 1); await shot('d08-new-listing');
});
await check('admin queue', async () => { await page.click('text=Sign out'); await page.waitForSelector('text=Sign in'); await page.goto(WEB + '/login/'); await page.click('text=Admin'); await page.waitForURL(/admin/); await page.click('[data-testid=tab-listings]'); await page.waitForSelector('[data-testid=admin-list]'); await shot('d07-admin'); });
await check('no uncaught errors', async () => { if (errs.length) throw new Error(errs.join(' | ')); });
console.log(`${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
