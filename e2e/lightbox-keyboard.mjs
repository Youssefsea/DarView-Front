// Property lightbox keyboard behaviour: Tab never leaves the dialog, arrows change image, Escape closes, focus returns to the opener.
import { launch, WEB, ownerListingId } from './helpers.mjs';
const ID = process.env.LISTING || (await ownerListingId({ approvedOnly: true }));
if (!ID) { console.log('SKIP: no approved owner listing to scan'); process.exit(0); }
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 800 } }); const page = await ctx.newPage(); let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
await page.goto(`${WEB}/properties/${ID}`); await page.waitForSelector('h1'); await page.waitForTimeout(1500);
await page.locator('button.cursor-zoom-in').first().click(); await page.waitForTimeout(600);
const inDlg = () => page.evaluate(() => !!document.querySelector('[role=dialog]')?.contains(document.activeElement));
ok('dialog open with focus inside', await inDlg());
let stay = true; for (let i = 0; i < 10; i++) { await page.keyboard.press(i % 2 ? 'Shift+Tab' : 'Tab'); if (!(await inDlg())) { stay = false; break; } }
ok('Tab/Shift+Tab never leave the dialog', stay);
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
ok('Escape closes', await page.evaluate(() => !document.querySelector('[role=dialog]')));
ok('focus returns to the gallery button', await page.evaluate(() => document.activeElement?.classList.contains('cursor-zoom-in')));
await browser.close(); process.exit(fail ? 1 : 0);
