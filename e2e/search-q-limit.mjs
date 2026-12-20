// The listings API refuses a search term longer than 120 characters with a 422,
// so the search field and the request it builds must stop at 120. Read-only.
import { launch, WEB } from './helpers.mjs';
const LONG = 'a'.repeat(121);
let fail = 0;
const { browser, ctx } = await launch();
try {
  const page = await ctx.newPage();
  const apiStatus = [];
  page.on('response', (r) => { if (/\/api\/v1\/properties\?/.test(r.url())) apiStatus.push(r.status()); });

  await page.goto(`${WEB}/properties`);
  const box = page.locator('#sq');
  await box.waitFor({ timeout: 20000 });
  await box.fill('');
  await box.pressSequentially(LONG);
  const typed = (await box.inputValue()).length;
  const typedPass = typed === 120;
  console.log(typedPass ? 'PASS' : 'FAIL', `typing 121 characters stops at 120, got ${typed}`);
  if (!typedPass) fail++;

  apiStatus.length = 0;
  await page.goto(`${WEB}/properties?q=${LONG}`);
  await page.waitForTimeout(3000);
  const status = apiStatus[apiStatus.length - 1];
  const searched = status === 200;
  console.log(searched ? 'PASS' : 'FAIL', `121-character URL term searched with HTTP ${status} (expected 200)`);
  if (!searched) fail++;
  const shown = (await page.locator('#sq').inputValue()).length;
  const shownPass = shown === 120;
  console.log(shownPass ? 'PASS' : 'FAIL', `the field shows the 120 characters that were searched, got ${shown}`);
  if (!shownPass) fail++;
  const errVisible = await page.locator('[data-testid=error-state]').count();
  const noError = errVisible === 0;
  console.log(noError ? 'PASS' : 'FAIL', `no error box on the results page (found ${errVisible})`);
  if (!noError) fail++;
  await page.screenshot({ path: '/downloads/search-q-limit.png', fullPage: true });
} finally { await browser.close(); }
process.exit(fail ? 1 : 0);
