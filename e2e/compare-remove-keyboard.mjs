// Compare page: Remove buttons are >=40px high; removing a property by keyboard keeps focus on the next Remove button, then on the heading when none are left.
import { launch, WEB } from './helpers.mjs';
let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 800 } }); const page = await ctx.newPage();
await page.goto(WEB + '/properties'); await page.waitForSelector('button[aria-pressed=false]', { timeout: 20000 }); await page.waitForTimeout(1000);
const cmp = page.locator('button[aria-pressed=false]:not([aria-label="Save"])');
for (let i = 0; i < 3; i++) { await cmp.nth(0).click({ force: true }); await page.waitForTimeout(300); }
await page.evaluate(() => { const a = [...document.querySelectorAll('a[href="/compare"]')][0]; a?.click(); }); await page.waitForSelector('[data-cmp-remove]', { timeout: 15000 });
const n = await page.locator('[data-cmp-remove]').count(); ok(`compare page shows ${n} remove buttons`, n === 3);
ok('remove buttons >=40px high', await page.evaluate(() => [...document.querySelectorAll('[data-cmp-remove]')].every((b) => b.getBoundingClientRect().height >= 40)));
await page.locator('[data-cmp-remove]').first().focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
ok('after removal focus is on the next Remove button', await page.evaluate(() => document.activeElement?.hasAttribute('data-cmp-remove')));
await page.waitForTimeout(300); const left = await page.locator('[data-cmp-remove]').count(); ok(`two properties left (${left})`, left === 2);
await page.keyboard.press('Enter'); await page.waitForTimeout(800);
ok('after removing down to one property, focus is on the heading', await page.evaluate(() => document.activeElement?.tagName === 'H1'));
await browser.close(); process.exit(fail ? 1 : 0);
