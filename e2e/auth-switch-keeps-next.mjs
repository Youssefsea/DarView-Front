// Sign-in promises to take you back where you were, but the link between the two forms dropped the
// destination: a visitor sent to /login?next=/favorites who chose "Register" landed on the home page
// after registering, and the same in reverse.
import { launch } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3000';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const { browser } = await launch({ viewport: { width: 1280, height: 900 } });
const ctx = await browser.newContext();
try {
  const page = await ctx.newPage();
  await page.goto(`${WEB}/login?next=%2Ffavorites`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const toRegister = await page.locator('form a[href*="register"]').first().getAttribute('href');
  check('sign-in sends you to register with your destination', /next=%2Ffavorites|next=\/favorites/.test(toRegister || ''), toRegister || '');
  await page.goto(`${WEB}/register?next=%2Ffavorites`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const toLogin = await page.locator('form a[href*="login"]').first().getAttribute('href');
  check('register sends you to sign-in with your destination', /next=%2Ffavorites|next=\/favorites/.test(toLogin || ''), toLogin || '');
  // And the destination is still honoured on the way through: a real sign-in from the login form.
  await page.goto(`${WEB}/login?next=%2Ffavorites`, { waitUntil: 'domcontentloaded' });
  await page.fill('input[type=email]', 'buyer@darview.local');
  await page.fill('input[type=password]', 'Buyer1234');
  await page.click('button[type=submit]');
  await page.waitForTimeout(3000);
  check('signing in lands on the page you were going to', /\/favorites/.test(page.url()), page.url());
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
