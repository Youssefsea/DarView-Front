// The dashboard's confirmation said "Delete this listing permanently?" but DELETE /properties/:id
// archives: the row, its photos, tour and reviews all stay on the account. The copy must describe
// what actually happens, and cancelling must still leave every listing in place.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(3000);
await page.goto(WEB + '/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=listing-row]', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(2000);
const rowsBefore = await page.evaluate(() => document.querySelectorAll('[data-testid=listing-row]').length);
const btn = page.locator('[data-del]:visible').first();
if (!(await btn.count())) { console.log('SKIP the owner has no listing to remove'); await browser.close(); process.exit(0); }
const id = await btn.getAttribute('data-del');
await btn.click();
await page.waitForTimeout(400);
const dialog = await page.evaluate(() => (document.querySelector('[role=group]')?.textContent || '').replace(/\s+/g, ' ').trim());
check('the confirmation opens', !!dialog, JSON.stringify(dialog));
check('it does not claim the listing is deleted permanently', !/permanent/i.test(dialog), JSON.stringify(dialog));
check('it says the listing leaves the site and search', /search|site/i.test(dialog), JSON.stringify(dialog));
check('it says the photos and tour are kept', /kept|stay|remain/i.test(dialog), JSON.stringify(dialog));
await page.screenshot({ path: '/downloads/dashboard-remove-confirm.png' });
// Cancel and make sure nothing was removed.
await page.keyboard.press('Escape');
await page.waitForTimeout(1200);
const after = await page.evaluate(() => ({ rows: document.querySelectorAll('[data-testid=listing-row]').length, dialog: !!document.querySelector('[role=group]'), focusOnButton: !!document.activeElement?.getAttribute('data-del') }));
check('cancelling leaves every listing in place', after.rows === rowsBefore && !after.dialog, JSON.stringify({ rowsBefore, after }));
check('focus returns to the remove button', after.focusOnButton, JSON.stringify(after));
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
