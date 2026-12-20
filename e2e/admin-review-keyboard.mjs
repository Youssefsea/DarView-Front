// Review modal keyboard behaviour: focus moves into the panel, typing keeps focus, Escape closes and focus returns to the opener.
// Needs >=1 PENDING listing. Does NOT approve or reject.
import { launch, WEB } from './helpers.mjs';
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage(); let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
await page.goto(WEB + '/login'); await page.fill('input[type=email]', 'admin@darview.local'); await page.fill('input[type=password]', 'Admin1234'); await page.click('button[type=submit]'); await page.waitForTimeout(2500);
await page.goto(WEB + '/admin'); await page.waitForTimeout(2000); await page.locator('[role=tab]').nth(1).click(); await page.waitForTimeout(2000);
const opener = page.locator('[data-testid=admin-list] button').first(); await opener.focus(); await opener.press('Enter'); await page.waitForTimeout(1200);
ok('focus is inside the dialog', await page.evaluate(() => !!document.querySelector('[role=dialog]')?.contains(document.activeElement)));
await page.locator('[role=dialog] textarea').first().click(); await page.keyboard.type('abc'); await page.waitForTimeout(300);
ok('typing keeps focus in textarea', await page.evaluate(() => document.activeElement?.tagName === 'TEXTAREA' && document.activeElement.value === 'abc'));
let escaped = true; for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); if (!(await page.evaluate(() => document.querySelector('[role=dialog]').contains(document.activeElement)))) { escaped = false; break; } }
ok('40 Tab presses never leave the dialog', escaped);
let escapedBack = true; for (let i = 0; i < 40; i++) { await page.keyboard.press('Shift+Tab'); if (!(await page.evaluate(() => document.querySelector('[role=dialog]').contains(document.activeElement)))) { escapedBack = false; break; } }
ok('40 Shift+Tab presses never leave the dialog', escapedBack);
await page.keyboard.press('Escape'); await page.waitForTimeout(600);
ok('Escape closes the dialog', await page.evaluate(() => !document.querySelector('[role=dialog]')));
ok('focus returns to the opener', await page.evaluate(() => document.activeElement?.closest('[data-testid=admin-list]') !== null));
await browser.close(); process.exit(fail ? 1 : 0);
