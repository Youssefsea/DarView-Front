// usage: WEB=http://localhost:3000 PID=<listing id with scenes> node e2e/editor-ar.mjs  -> /downloads/editor-ar.png
import { launch, WEB } from './helpers.mjs';
const { browser, ctx } = await launch({ viewport: { width: 375, height: 1500 }, touch: true });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await page.goto(WEB + '/login'); await page.fill('input[type=email]', 'owner@darview.local'); await page.fill('input[type=password]', 'Owner1234'); await page.click('button[type=submit]'); await page.waitForTimeout(2500);
await page.goto(WEB + `/dashboard/listings/${process.env.PID}/tour`); await page.waitForTimeout(4500);
console.log(JSON.stringify(await page.evaluate(() => ({ dir: document.documentElement.dir, lang: document.documentElement.lang, sw: document.documentElement.scrollWidth, latin: [...document.querySelectorAll('button,label,h1,h2,p,legend')].map((e) => e.textContent.trim()).filter((s) => /^[A-Za-z][A-Za-z ,.'()-]{3,}$/.test(s)).slice(0, 12) }))));
await page.screenshot({ path: '/downloads/editor-ar.png' }); await browser.close();
