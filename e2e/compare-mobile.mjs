// Compare page at 320/375 px in en and ar: no page-level horizontal overflow, remove buttons >=40px, screenshots to /downloads.
import { launch, WEB } from './helpers.mjs';
let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
for (const loc of ['en', 'ar']) for (const w of [320, 375]) {
  const { browser, ctx } = await launch({ viewport: { width: w, height: 760 }, touch: true, locale: loc }); const page = await ctx.newPage();
  if (loc === 'ar') await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
  await page.goto(WEB + '/properties'); await page.waitForSelector('button[aria-pressed=false]', { timeout: 20000 }); await page.waitForTimeout(1000);
  const cmp = page.locator('button[aria-pressed=false]:not([aria-label="Save"]):not([aria-label="حفظ"])');
  for (let i = 0; i < 3; i++) { await cmp.nth(0).click({ force: true }); await page.waitForTimeout(300); }
  await page.evaluate(() => document.querySelector('a[href="/compare"]')?.click()); await page.waitForSelector('[data-cmp-remove]', { timeout: 15000 }); await page.waitForTimeout(800);
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, small: [...document.querySelectorAll('[data-cmp-remove]')].filter((b) => b.getBoundingClientRect().height < 40).length }));
  ok(`${loc} ${w}: no page overflow (${r.sw}/${r.cw}), remove buttons ok (${r.small} small)`, r.sw <= r.cw && r.small === 0);
  await page.screenshot({ path: `/downloads/compare-${loc}-${w}.png` }); await browser.close();
}
process.exit(fail ? 1 : 0);
