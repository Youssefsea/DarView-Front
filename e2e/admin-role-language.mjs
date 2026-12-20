// The admin users screen offered the raw account roles: the filter and every row's menu read
// BUYER / OWNER / ADMIN, and the confirm dialog spelled the change the same way ("Change the role
// of X: BUYER → ADMIN?"). The same three roles already have names in both languages on the profile
// page, so an Arabic admin read English enum values inside an Arabic page.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const arabic = (s) => /[\u0600-\u06FF]/.test(s);
const RAW = /^(BUYER|OWNER|ADMIN)$/;

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await login(page, 'admin@darview.local', 'Admin1234');
await page.waitForTimeout(2500);
await page.goto(WEB + '/admin?tab=users', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);

const opts = await page.$$eval('select', (sels) => sels.flatMap((s) => [...s.options].map((o) => o.textContent.trim())));
check('the users screen rendered its role menus', opts.length >= 3, JSON.stringify(opts.slice(0, 8)));
check('no role menu shows the raw account role', !opts.some((o) => RAW.test(o)), JSON.stringify(opts.filter((o) => RAW.test(o))));
check('the role menus are named in the page language', opts.filter(Boolean).every((o) => arabic(o)), JSON.stringify(opts.slice(0, 8)));

// The confirm dialog has to name the roles too, and it must still be a confirm: dismissing it
// leaves the account alone.
// The question is in the page now (the browser's dialog spoke the browser's language), so read it
// from the row and refuse it there.
let msg = '';
const sel = page.locator('table select[data-testid^="user-role-"]:not([disabled])').first();
const cur = await sel.inputValue().catch(() => '');
const values = await sel.locator('option').evaluateAll((os) => os.map((o) => o.value));
const next = values.find((v) => v !== cur);
check('a role menu is editable', !!next, JSON.stringify({ cur, values }));
if (next) {
  await sel.selectOption(next).catch(() => {});
  await page.waitForTimeout(1200);
  msg = (await page.locator('[data-testid=user-table] [data-testid=admin-confirm]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  check('the role-change confirm is in the page language', arabic(msg), JSON.stringify(msg));
  check('the role-change confirm names the roles, not the enum', !!msg && !RAW.test(msg.split(':').pop()?.split('→')[0]?.trim() || '') && !/\b(BUYER|OWNER|ADMIN)\b/.test(msg), JSON.stringify(msg));
  await page.locator('[data-testid=user-table] [data-testid=admin-confirm-cancel]').first().click().catch(() => {});
  await page.waitForTimeout(800);
  const after = await page.locator('table select[data-testid^="user-role-"]:not([disabled])').first().inputValue().catch(() => '');
  check('refusing the confirm leaves the account unchanged', after === cur, JSON.stringify({ after, cur }));
}
await page.screenshot({ path: '/downloads/admin-role-language-ar.png' });

// English: the menus say the words, not the enum.
const enCtx = await browser.newContext({ viewport: { width: 1280, height: 950 }, locale: 'en-US' });
const en = await enCtx.newPage();
await login(en, 'admin@darview.local', 'Admin1234');
await en.waitForTimeout(2500);
await en.goto(WEB + '/admin?tab=users', { waitUntil: 'domcontentloaded' });
await en.waitForTimeout(3000);
const enOpts = await en.$$eval('select', (sels) => sels.flatMap((s) => [...s.options].map((o) => o.textContent.trim())));
check('the English role menus say the words, not the enum', !enOpts.some((o) => RAW.test(o)) && enOpts.some((o) => /^(Buyer|Owner|Admin)$/.test(o)), JSON.stringify(enOpts.slice(0, 8)));

await browser.close();
console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
process.exit(fail ? 1 : 0);
