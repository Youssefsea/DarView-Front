// Mobile nav menu: opens by keyboard, Escape closes it and returns focus to the Menu button.
import { launch, WEB } from './helpers.mjs';
const { browser, ctx } = await launch({ viewport: { width: 375, height: 740 }, touch: true }); const page = await ctx.newPage(); let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
await page.goto(WEB + '/'); await page.waitForTimeout(1500);
const btn = page.locator('button[aria-label=Menu]'); await btn.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
ok('menu opens (aria-expanded=true)', (await btn.getAttribute('aria-expanded')) === 'true');
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
ok('Escape closes the menu', (await btn.getAttribute('aria-expanded')) === 'false' && (await page.locator('#mnav').count()) === 0);
ok('focus is on the Menu button', await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Menu'));
await browser.close(); process.exit(fail ? 1 : 0);
