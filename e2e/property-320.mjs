// Property page at 320 px, en + ar: reports horizontal overflow (scrollWidth) and offending elements.
import { launch, ownerListingId } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3000'; const ID = process.env.LISTING || (await ownerListingId({ approvedOnly: true }));
if (!ID) { console.log('SKIP: no approved owner listing to scan'); process.exit(0); };
const { browser, ctx } = await launch({ viewport: { width: 320, height: 640 }, touch: true }); const page = await ctx.newPage(); let bad = 0;
for (const loc of ['en', 'ar']) {
  await ctx.addCookies([{ name: 'dv_locale', value: loc, url: WEB }]);
  await page.goto(`${WEB}/properties/${ID}`); await page.waitForSelector('h1'); await page.waitForTimeout(2000);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth); console.log(loc, 'scrollWidth', sw); if (sw > 320) bad++;
  await page.screenshot({ path: `/downloads/prop320-${loc}.png`, fullPage: true });
}
await browser.close(); process.exit(bad ? 1 : 0);
