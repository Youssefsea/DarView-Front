// Owner dashboard: opening the inline delete confirmation moves focus to Cancel; Escape cancels and returns focus to Delete. Never confirms a delete.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
for (const [name, vp] of [['desktop', { width: 1280, height: 800 }], ['mobile', { width: 375, height: 740 }]]) {
  const { browser, ctx } = await launch({ viewport: vp }); const page = await ctx.newPage();
  await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2500); await page.goto(WEB + '/dashboard');
  await page.waitForSelector(vp.width < 768 ? '[data-testid=listing-card]' : 'table tbody tr', { timeout: 15000 }); await page.waitForTimeout(800);
  const del = page.locator('[data-del]:visible').first(); const id = await del.getAttribute('data-del');
  await del.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  ok(`${name}: focus lands on Cancel`, await page.evaluate(() => document.activeElement?.tagName === 'BUTTON' && document.activeElement.closest('[role=group]') !== null && document.activeElement === [...document.activeElement.closest('[role=group]').querySelectorAll('button')].pop()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  ok(`${name}: Escape cancels and focus returns to Delete`, await page.evaluate((i) => document.activeElement?.getAttribute('data-del') === i, id) && (await page.locator('[role=group]').count()) === 0);
  await browser.close();
}
process.exit(fail ? 1 : 0);
