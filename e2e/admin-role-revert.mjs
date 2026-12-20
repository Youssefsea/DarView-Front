// Changing a user's role in the admin users table asks first. When the server refuses the change, the
// select used to keep showing the new role - the table said the account had powers it never got.
import { launch, login, WEB } from './helpers.mjs';
const fails = []; const check = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fails.push(n); };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
try {
  await login(page, 'admin@darview.local', 'Admin1234');
  await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 20000 });
  await page.goto(WEB + '/admin');
  await page.locator('[data-testid=tab-users]').click();
  const sel = page.locator('[data-testid=user-table] [data-testid^=user-role-]').first();
  await sel.waitFor({ timeout: 20000 });
  const before = await sel.inputValue();
  const target = before === 'BUYER' ? 'OWNER' : 'BUYER';
  // the server refuses the change
  await page.route('**/api/v1/admin/users/*', (r) => r.request().method() === 'PATCH'
    ? r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { code: 'INTERNAL', message: 'Something went wrong' } }) })
    : r.continue());
  // r114 moved the question out of the browser dialog and into the row, so the change is only sent
  // once the row's own Confirm is pressed.
  await sel.selectOption(target);
  await page.locator('[data-testid=user-table] [data-testid=admin-confirm-yes]').first().click();
  await page.waitForTimeout(2000);
  const after = await page.locator('[data-testid=user-table] [data-testid^=user-role-]').first().inputValue();
  check('the select goes back to the role the account really has', after === before);
  check('the failure is reported', (await page.locator('button[role=alert]').count()) > 0);
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
