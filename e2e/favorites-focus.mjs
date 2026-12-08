// Favorites page: unfavoriting a card by keyboard moves focus to the page heading instead of losing it. Leaves no favorite behind.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 800 } }); const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2500);
await page.goto(WEB + '/properties'); await page.waitForSelector('button[aria-label="Save"], button[aria-label="Saved"]', { timeout: 15000 }); await page.waitForTimeout(800);
const fav = page.locator('button[aria-pressed=false][aria-label="Save"]').first(); await fav.click({ force: true }); await page.waitForTimeout(1500); 
await page.goto(WEB + '/favorites'); await page.waitForSelector('button[aria-pressed=true][aria-label="Saved"]', { timeout: 15000 }); await page.waitForTimeout(800);
const n0 = await page.locator('button[aria-pressed=true][aria-label="Saved"]').count();
const b = page.locator('button[aria-pressed=true][aria-label="Saved"]').first(); await b.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
ok(`card removed (${n0} -> ${await page.locator('button[aria-pressed=true][aria-label="Saved"]').count()})`, (await page.locator('button[aria-pressed=true][aria-label="Saved"]').count()) === n0 - 1);
ok('focus moved to the page heading', await page.evaluate(() => document.activeElement?.tagName === 'H1'));
await browser.close(); process.exit(fail ? 1 : 0);
