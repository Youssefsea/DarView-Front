// Changing an account's role or suspending it used window.confirm. On an Arabic page that dialog
// shows the browser's own English OK / Cancel, and it cannot be read or focused like the rest of the
// page - while every other destructive action in the app asks inside the page. This asks for both
// flows and expects the question in the page, with the same content the dialog had.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };

const { browser, ctx } = await launch({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
let dialogs = 0;
page.on('dialog', async (d) => { dialogs++; await d.dismiss(); });
await login(page, 'admin@darview.local', 'Admin1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/admin?tab=users&q=buyer@darview.local`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=user-table]', { timeout: 20000 });
await page.waitForTimeout(1200);

const row = page.locator('[data-testid=user-table] tbody tr').first();
const roleSelect = row.locator('select').first();
const before = await roleSelect.inputValue();

// 1. Moving the role menu asks, in the page, before anything changes.
await roleSelect.selectOption('OWNER');
await page.waitForTimeout(900);
// The list renders a card layout and a table layout, one of them hidden: ask the visible table.
const group = page.locator('[data-testid=user-table] [data-testid=admin-confirm]');
const shown = await group.count();
const q = shown ? (await group.first().innerText()).replace(/\s+/g, ' ') : '';
check('changing a role asks first', shown === 1, `${shown} question(s)`);
check('the question is in the page, not the browser dialog', dialogs === 0, `${dialogs} dialog(s)`);
check('the question names the account and both roles', /buyer/i.test(q) && /buyer/i.test(q) && /owner/i.test(q), JSON.stringify(q));

if (shown !== 1) {
  check('cancelling leaves the role alone', false, 'there was no question to cancel');
  check('suspending an account asks first', false, 'the role question never appeared');
  check('the question says what it will do', false, '');
  check('cancelling leaves the account as it was', false, '');
  await browser.close();
  console.log(`${fail} failed`);
  process.exit(fail ? 1 : 0);
}
await page.locator('[data-testid=user-table] [data-testid=admin-confirm-cancel]').click();
await page.waitForTimeout(800);
check('cancelling leaves the role alone', (await roleSelect.inputValue()) === before, `${before} -> ${await roleSelect.inputValue()}`);

// 2. Suspending asks the same way.
const banButton = row.locator('button').last();
const banLabel = (await banButton.innerText()).trim();
await banButton.click();
await page.waitForTimeout(900);
const shown2 = await page.locator('[data-testid=user-table] [data-testid=admin-confirm]').count();
const q2 = shown2 ? (await page.locator('[data-testid=user-table] [data-testid=admin-confirm]').first().innerText()).replace(/\s+/g, ' ') : '';
check('suspending an account asks first', shown2 === 1, `${shown2} question(s)`);
check('the question says what it will do', q2.length > 10 && dialogs === 0, `${JSON.stringify(q2)} ${dialogs} dialog(s)`);
await page.locator('[data-testid=user-table] [data-testid=admin-confirm-cancel]').click();
await page.waitForTimeout(800);
check('cancelling leaves the account as it was', (await row.locator('button').last().innerText()).trim() === banLabel, banLabel);

await page.screenshot({ path: '/downloads/admin-confirm-inline.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
