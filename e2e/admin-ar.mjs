// usage: WEB=http://localhost:3000 node e2e/admin-ar.mjs -> /downloads/admin-ar-*.png (admin, Arabic, 375 px)
import { launch, WEB } from './helpers.mjs';
const { browser, ctx } = await launch({ viewport: { width: 375, height: 1100 }, touch: true });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(WEB + '/login'); await page.fill('input[type=email]', 'admin@darview.local'); await page.fill('input[type=password]', 'Admin1234'); await page.click('button[type=submit]'); await page.waitForTimeout(2500);
for (const [n, tab] of [['platform', 0], ['queue', 1], ['users', 2]]) {
  await page.goto(WEB + '/admin'); await page.waitForTimeout(2500); await page.locator('[role=tab]').nth(tab).click().catch(() => {}); await page.waitForTimeout(2500);
  const m = await page.evaluate(() => ({ dir: document.documentElement.dir, sw: document.documentElement.scrollWidth, clipped: [...document.querySelectorAll('td,th,button,a,p,h1,h2')].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible').length, small: [...document.querySelectorAll('button,a,select,input')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 0 && b.height < 32; }).map((e) => (e.getAttribute('aria-label') || e.textContent.trim()).slice(0, 18) + ' ' + Math.round(e.getBoundingClientRect().height)).slice(0, 8), latin: [...document.querySelectorAll('button,th,h1,h2,label')].map((e) => e.textContent.trim()).filter((s) => /^[A-Za-z][A-Za-z ,.'()-]{3,}$/.test(s)).slice(0, 8) }));
  console.log(n, JSON.stringify(m)); await page.screenshot({ path: `/downloads/admin-ar-${n}.png` });
}
console.log('page errors', errs.length); await browser.close();
