// Profile name/bio and register name/email must stop at the server's limits
// (users.routes.ts patchSchema: name 2-80, bio 500; auth register: name 80, email 255).
// Never saves anything: the fields are filled and the page is left.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = async (loc, name, expected) => {
  if (!(await loc.count())) { console.log('SKIP', `${name}: not on this page`); return; }
  await loc.fill('');
  await loc.pressSequentially('x'.repeat(expected + 1));
  const length = (await loc.inputValue()).length;
  const pass = length === expected;
  console.log(pass ? 'PASS' : 'FAIL', `${name}: ${expected + 1} typed characters stop at ${expected}, got ${length}`);
  if (!pass) fail++;
};
const { browser, ctx } = await launch();
try {
  const page = await ctx.newPage();
  await login(page, 'owner@darview.local', 'Owner1234');
  await page.waitForTimeout(2500);
  await page.goto(`${WEB}/profile`);
  await page.locator('[id="f-Full name"]').waitFor({ timeout: 20000 });
  await check(page.locator('[id="f-Full name"]'), 'profile name', 80);
  await check(page.locator('[id="f-About you"]'), 'profile bio', 500);
  await page.screenshot({ path: '/downloads/profile-name-limit.png', fullPage: true });

  await page.goto(`${WEB}/register`);
  await page.locator('[id="f-Full name"]').waitFor({ timeout: 20000 });
  await check(page.locator('[id="f-Full name"]'), 'register name', 80);
  await check(page.locator('[id="f-Email"]'), 'register email', 255);
} finally { await browser.close(); }
process.exit(fail ? 1 : 0);
