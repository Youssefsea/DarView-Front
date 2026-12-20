// When the owner's per-listing stats do not load, the dashboard still printed "Inquiries: 0" on every
// row - a number it never received - while the cards above it said the stats had failed.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const { browser } = await launch({ viewport: { width: 1280, height: 900 } });
const ctx = await browser.newContext();
try {
  const page = await ctx.newPage();
  await page.goto(WEB + '/login');
  await page.fill('input[type=email]', 'owner@darview.local');
  await page.fill('input[type=password]', 'Owner1234');
  await page.click('button[type=submit]');
  await page.waitForTimeout(2500);
  await page.route('**/owner/stats', (r) => r.abort());
  await page.goto(WEB + '/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const rowText = await page.locator('[data-testid=listing-card], tbody tr').first().innerText().catch(() => '');
  check('the page says the stats failed', /went wrong|could not|retry|حدث خطأ|إعادة المحاولة/i.test(await page.locator('body').innerText()), '');
  const m = rowText.match(/(?:Inquiries|استفسارات)[^\n]*/i);
  const value = m ? m[0] : rowText;
  check('a row does not claim a number it never received', !/(?:Inquiries|استفسارات)\s*:?\s*0(?![0-9])/.test(value), JSON.stringify(value));
  check('it says the number is unknown instead', /—|–|-|\?/.test(value), JSON.stringify(value));
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
