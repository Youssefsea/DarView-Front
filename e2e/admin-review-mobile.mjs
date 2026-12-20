// usage: WEB=http://localhost:3000 node e2e/admin-review-mobile.mjs  (needs >=1 PENDING listing; opens the review modal, does NOT approve or reject)
import { launch, WEB } from './helpers.mjs';
const { browser, ctx } = await launch({ viewport: { width: 375, height: 740 }, touch: true });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(WEB + '/login'); await page.fill('input[type=email]', 'admin@darview.local'); await page.fill('input[type=password]', 'Admin1234'); await page.click('button[type=submit]'); await page.waitForTimeout(2500);
await page.goto(WEB + '/admin'); await page.waitForTimeout(2000); await page.locator('[role=tab]').nth(1).click(); await page.waitForTimeout(2000);
await page.locator('[data-testid=admin-list] button').first().click(); await page.waitForTimeout(1500);
const m = await page.evaluate(() => { const d = document.querySelector('[role=dialog]'); const r = d?.getBoundingClientRect(); return { dialog: !!d, w: r && Math.round(r.width), h: r && Math.round(r.height), top: r && Math.round(r.top), bottom: r && Math.round(r.bottom), vh: innerHeight, sw: document.documentElement.scrollWidth, btns: d ? [...d.querySelectorAll('button,textarea,a')].map((e) => (e.getAttribute('aria-label') || e.textContent.trim()).slice(0, 14) + ' ' + Math.round(e.getBoundingClientRect().height) + ' bottom ' + Math.round(e.getBoundingClientRect().bottom)) : [] }; });
console.log(JSON.stringify(m), 'errors', errs.length); await page.screenshot({ path: '/downloads/admin-review-mobile.png' }); await browser.close();
