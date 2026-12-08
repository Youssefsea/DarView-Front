// "Sign in and we'll take you back where you were" must only go back into this site. A next value of
// "//example.com" starts with a slash but is another site, so a crafted link could land a signed-in
// visitor on someone else's page.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fails.push(n); };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
try {
  const signIn = async () => { await page.fill('input[type=email]', 'buyer@darview.local'); await page.fill('input[type=password]', 'Buyer1234'); await page.click('button[type=submit]'); };
  await page.goto(`${WEB}/login?next=//example.com`);
  await signIn();
  await page.waitForTimeout(3500);
  const url = page.url();
  check('a crafted next value does not leave the site', !/example\.com/.test(url) && url.startsWith(WEB));
  await ctx.clearCookies();
  await page.goto(`${WEB}/login?next=/favorites`);
  await signIn();
  await page.waitForTimeout(3500);
  check('a real path still lands where it said', new URL(page.url()).pathname === "/favorites");
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
