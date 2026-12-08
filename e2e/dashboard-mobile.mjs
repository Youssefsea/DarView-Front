import { launch, login } from './helpers.mjs';
const { browser, ctx } = await launch({viewport:{width:375,height:740},touch:true}); const page = await ctx.newPage();
await login(page,'owner@darview.local','Owner1234'); await page.waitForTimeout(2500); await page.goto('http://localhost:3000/dashboard'); await page.waitForSelector('[data-testid=listing-card]'); await page.waitForTimeout(1200);
console.log(await page.evaluate(()=>({sw:document.documentElement.scrollWidth,rows:document.querySelectorAll('[data-testid=listing-card]').length})));
await page.screenshot({path:'/downloads/dash-mobile.png',fullPage:true}); await browser.close();
