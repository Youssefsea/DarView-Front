// The admin users tab changes an account's role the moment the select moves. A select also moves on
// an arrow key, so one stray keypress could hand someone ADMIN, with no question and no undo. The
// suspend button had the same problem. This checks that a change asks first and that a refusal
// leaves the account alone.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t, status: r.status }; } };
const call = async (method, path, token, body) => {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await j(r) };
};
const adminTok = (await call('POST', '/auth/login', null, { email: 'admin@darview.local', password: 'Admin1234' })).body.accessToken;
if (!adminTok) { console.log('SKIP admin login failed'); process.exit(0); }
const users = await call('GET', '/admin/users?q=Omar&limit=5', adminTok);
const buyer = (users.body.data || []).find((u) => u.role === 'BUYER');
if (!buyer) { console.log('SKIP no buyer account to test with'); process.exit(0); }

const roleOf = async () => {
  const r = await call('GET', `/admin/users?q=${encodeURIComponent(buyer.email)}&limit=5`, adminTok);
  return (r.body.data || []).find((u) => u.id === buyer.id)?.role ?? 'MISSING';
};

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const dialogs = [];
await login(page, 'admin@darview.local', 'Admin1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/admin`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
await page.locator('[data-testid=tab-users]').click();
await page.waitForTimeout(2200);
await page.fill('#uq', buyer.email);
await page.waitForTimeout(2000);

// By aria-label, so the same suite runs against the old build (which had no test id).
const sel = page.locator(`select[aria-label$="${buyer.name}"]`).last(); // the desktop table's select; the card one is hidden
await sel.scrollIntoViewIfNeeded();
await sel.focus();
// Refuse the first change: the role must not move. (selectOption fires the same change event an
// arrow key would, without depending on how a headless select reacts to keys.)
// The question is asked in the page now, not in the browser's dialog (which spoke the browser's
// language): read it from the row and refuse it.
await sel.selectOption('OWNER');
await page.waitForTimeout(1200);
const asked = await page.locator('[data-testid=user-table] [data-testid=admin-confirm]').count();
check('moving the role select asks first', asked === 1, `${asked} question(s), ${dialogs.length} dialog(s)`);
await page.locator('[data-testid=user-table] [data-testid=admin-confirm-cancel]').click();
await page.waitForTimeout(1200);
check('refusing leaves the account as it was', (await roleOf()) === 'BUYER', await roleOf());
check('the select shows the old role again', (await sel.inputValue()) === 'BUYER', await sel.inputValue());
await page.screenshot({ path: '/downloads/admin-role-confirm.png' });

// Accepting does change it, and we put it back afterwards.
await sel.focus();
await sel.selectOption('OWNER');
await page.waitForTimeout(1000);
await page.locator('[data-testid=user-table] [data-testid=admin-confirm-yes]').click();
await page.waitForTimeout(1800);
check('accepting applies the new role', (await roleOf()) !== 'BUYER', await roleOf());
await call('PATCH', `/admin/users/${buyer.id}`, adminTok, { role: 'BUYER' });
check('restored to BUYER for the next run', (await roleOf()) === 'BUYER');
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
