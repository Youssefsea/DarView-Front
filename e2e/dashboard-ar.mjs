import { launch, login } from './helpers.mjs';
const { browser, ctx } = await launch({viewport:{width:375,height:740},touch:true}); await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: 'http://localhost:3000' }]); const page = await ctx.newPage();
await login(page,'owner@darview.local','Owner1234'); await page.waitForTimeout(2500);
await page.goto('http://localhost:3000/dashboard'); await page.waitForSelector('[data-testid=listing-card]');
 await page.waitForTimeout(1200);
console.log(await page.evaluate(()=>({dir:document.documentElement.dir,sw:document.documentElement.scrollWidth})));
await page.locator('[data-testid=listing-cards]').screenshot({path:'/downloads/dash-ar.png'}); await browser.close();
