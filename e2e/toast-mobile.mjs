// Toast width at narrow viewports (en + ar): the toast must stay inside the viewport. Triggers the "log in to save" toast as a guest.
// Passing means a 12px+ margin on both sides.
import { launch, WEB } from './helpers.mjs';
const { browser, ctx } = await launch({ viewport: { width: 320, height: 640 }, touch: true }); const page = await ctx.newPage(); let bad = 0;
for (const loc of ['en', 'ar']) {
  await ctx.addCookies([{ name: 'dv_locale', value: loc, url: WEB }]);
  for (const w of [320, 375]) { await page.setViewportSize({ width: w, height: 640 });
    await page.goto(WEB + '/properties'); await page.waitForSelector('[data-testid=property-card]'); await page.waitForTimeout(1200);
    const bs = page.locator('[data-testid=property-card]').first().locator('button[aria-label]'); for (let i = 0; i < await bs.count(); i++) { await bs.nth(i).click({ force: true }); await page.waitForTimeout(300); if (await page.locator('[role=status] button').count()) break; await page.goto(WEB + '/properties'); await page.waitForSelector('[data-testid=property-card]'); }
    await page.evaluate(() => { const c = document.querySelector('[role=status]'); const b = c.querySelector('button').cloneNode(true); b.textContent = 'A listing can have at most 40 photos (40 already uploaded). Please remove some photos before uploading more, then try again later. ' + 'تم الوصول إلى الحد الأقصى لعدد الصور في هذا الإعلان'; c.appendChild(b); });
    const r = await page.evaluate(() => { const bb = [...document.querySelectorAll('[role=status] button')]; if (!bb.length) return null; const x = bb[bb.length - 1].getBoundingClientRect(); return { left: Math.round(x.left), right: Math.round(x.right), w: Math.round(x.width), vw: document.documentElement.clientWidth }; });
    const inside = r && r.left >= 12 && r.right <= r.vw - 12; console.log(loc, w, JSON.stringify(r), inside ? 'PASS' : 'FAIL'); if (!inside) bad++;
  } }
await browser.close(); process.exit(bad ? 1 : 0);
