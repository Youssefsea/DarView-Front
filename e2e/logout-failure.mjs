// The header used to clear the screen whether or not the server ended the session. When the
// request failed the user was told they were signed out while the refresh cookie still worked,
// so a reload - or the next person at a shared machine - got straight back in.
import { launch, login, WEB } from './helpers.mjs';
const fails = [];
const check = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fails.push(n); };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
const outBtn = () => page.locator('header button', { hasText: 'Sign out' }).first();
try {
  await login(page, 'owner@darview.local', 'Owner1234');
  await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 20000 });
  await page.goto(WEB + '/dashboard');
  await outBtn().waitFor({ timeout: 15000 });

  // the server refuses the sign-out
  await page.route('**/api/v1/auth/logout', (r) => r.abort());
  await outBtn().click();
  await page.waitForTimeout(1500);
  const body = await page.locator('body').innerText();
  check('says the sign-out failed', /couldn't sign out/i.test(body));
  check('stays on the page it was on', new URL(page.url()).pathname === '/dashboard');
  check('header still offers the account', await outBtn().isVisible());

  // the server accepts it
  await page.unroute('**/api/v1/auth/logout');
  await outBtn().click();
  await page.waitForTimeout(1500);
  const after = await page.locator('body').innerText();
  check('signs out for real when the server agrees', new URL(page.url()).pathname === '/' && /sign in/i.test(after));
  await page.goto(WEB + '/dashboard'); await page.waitForTimeout(1200);
  check('a reload does not restore the session', /sign in/i.test(await page.locator('body').innerText()));
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
