// Tour player at 320 px (en + ar): no horizontal overflow, every visible button/room chip is at least 40 px high, rooms list opens.
import { launch, WEB, ownerListingId } from './helpers.mjs';
// The public tour page only serves an approved listing; a draft with a tour shows the no-tour page.
const ID = process.env.LISTING || (await ownerListingId({ needsTour: true, approvedOnly: true }));
if (!ID) { console.log('SKIP: no listing with a tour'); process.exit(0); }
const { browser, ctx } = await launch({ viewport: { width: 320, height: 640 }, touch: true }); const page = await ctx.newPage(); let bad = 0;
for (const loc of ['en', 'ar']) { await ctx.addCookies([{ name: 'dv_locale', value: loc, url: WEB }]);
  await page.goto(`${WEB}/tour/${ID}`); await page.waitForSelector('[data-testid=pano-viewer]', { timeout: 20000 }); await page.waitForTimeout(3000);
  await page.locator('button', { hasText: /\(\d+\)/ }).first().click(); await page.waitForTimeout(600);
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, small: [...document.querySelectorAll('button')].filter((b) => { const x = b.getBoundingClientRect(); return x.width > 0 && (x.width < 40 || x.height < 40); }).map((b) => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 20)), chips: document.querySelectorAll('[data-testid=room-btn]').length }));
  const pass = r.sw <= 320 && r.small.length === 0 && r.chips > 0; console.log(loc, JSON.stringify(r), pass ? 'PASS' : 'FAIL'); if (!pass) bad++; }
await browser.close(); process.exit(bad ? 1 : 0);
