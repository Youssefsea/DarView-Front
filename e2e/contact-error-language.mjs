// The "Contact" button's failure message used to be the server's own English sentence, on both
// languages of the site. It now goes through the app's error copy, so a refused or throttled request
// is explained in the page's own language.
import { launch, WEB, ownerListingId } from './helpers.mjs';
const id = await ownerListingId({ approvedOnly: true });
if (!id) { console.log('SKIP: no approved listing to open'); process.exit(0); }
const serverSaid = 'Too many contact requests, try again shortly';
const fails = []; const check = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fails.push(n); };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
const refuse = () => page.route('**/api/v1/properties/*/contact', (r) => r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { code: 'RATE_LIMITED', message: serverSaid } }) }));
const readAlert = async () => {
  await page.goto(`${WEB}/properties/${id}`);
  await page.waitForSelector('[data-testid=reveal-contact]', { timeout: 20000 });
  await page.locator('[data-testid=reveal-contact]').click();
  await page.waitForSelector('p[role=alert]', { timeout: 10000 });
  return (await page.locator('p[role=alert]').first().innerText()).trim();
};
try {
  await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
  await refuse();
  const ar = await readAlert();
  check('the Arabic page explains the refusal in Arabic', !/[a-z]{4,}/i.test(ar));
  check('it does not repeat the server sentence', !ar.includes(serverSaid));
  await ctx.clearCookies();
  await page.unroute('**/api/v1/properties/*/contact');
  await refuse();
  const en = await readAlert();
  check('the English page does not repeat the server sentence either', !en.includes(serverSaid) && en.length > 5);
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
