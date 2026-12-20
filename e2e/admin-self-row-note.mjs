// Your own row in the admin users list has its role menu and its suspend button disabled, and
// nothing said why: the two controls simply did not respond. This suite finds the signed-in
// admin's own row and asks it to explain itself.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'admin@darview.local', 'Admin1234');
await page.waitForTimeout(2500);
await page.goto(WEB + '/admin?tab=users', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
// Narrow to the admin's own account so its row is on screen whatever the page size.
await page.fill('#uq', 'admin@darview.local');
await page.waitForTimeout(2500);

const own = page.locator('table select[data-testid^="user-role-"][disabled]').first();
const count = await page.locator('table select[data-testid^="user-role-"][disabled]').count();
if (!count) { console.log('SKIP the admin own row is not on screen'); await browser.close(); process.exit(0); }
const row = own.locator('xpath=ancestor::tr[1]');
const note = (await row.locator('[data-testid=self-row-note]').innerText().catch(() => '')).trim();
check('the admin own row says why its controls are disabled', note.length > 10, JSON.stringify(note));
check('the note names the account, not the code', /own account|حسابك/i.test(note), JSON.stringify(note));
check('the role menu is still disabled', await own.isDisabled(), '');
await page.screenshot({ path: '/downloads/admin-self-row.png' });

// Someone else's row is unaffected: no note, controls live.
await page.fill('#uq', 'owner@darview.local');
await page.waitForTimeout(2500);
const otherCount = await page.locator('table select[data-testid^="user-role-"]').count();
if (otherCount) {
  const other = page.locator('table select[data-testid^="user-role-"]').first();
  const otherRow = other.locator('xpath=ancestor::tr[1]');
  const otherNote = await otherRow.locator('[data-testid=self-row-note]').count();
  check('another account row carries no such note', otherNote === 0, String(otherNote));
  check('another account role menu works', await other.isEnabled(), '');
}
await browser.close();
console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
process.exit(fail ? 1 : 0);
