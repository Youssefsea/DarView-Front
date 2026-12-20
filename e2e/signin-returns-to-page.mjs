// Signing in from a page that asked you to exists so you come back to it. The login screen honours
// ?next= (and refuses anything that is not a path on this site), but nothing that sent a visitor to
// sign in filled it in: the heart on a listing, the review form's "sign in" line and the "sign in"
// button on a guarded page all dropped the visitor on the home page afterwards, with the listing they
// wanted to save left behind.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const API = process.env.API || 'http://localhost:4000/api/v1';
const { browser, ctx } = await launch();
const page = await ctx.newPage();
try {
  const r = await fetch(API + '/properties?limit=1');
  const id = (await r.json()).data[0].id;
  const listing = `/properties/${id}`;

  // 1. The heart on a listing, as a visitor who is not signed in.
  await page.goto(WEB + listing, { waitUntil: 'domcontentloaded' });
  await page.locator('aside button[aria-pressed]').first().click({ timeout: 20000 });
  await page.waitForURL((u) => u.pathname === '/login', { timeout: 15000 }).catch(() => {});
  const afterHeart = new URL(page.url());
  check('the heart sends a visitor to the sign-in screen', afterHeart.pathname === '/login', page.url());
  check('it says where to come back to', afterHeart.searchParams.get('next') === listing, String(afterHeart.searchParams.get('next')));

  // 2. Signing in there comes back to the listing, not to the home page.
  await page.fill('input[type=email]', 'buyer@darview.local');
  await page.fill('input[type=password]', 'Buyer1234');
  await page.click('button[type=submit]');
  await page.waitForTimeout(3000);
  check('signing in returns to the listing', new URL(page.url()).pathname === listing, page.url());

  // 3. A guarded page does the same: /favorites asks a stranger to sign in, and signing in should
  //    land on the saved homes they were opening, not on the home page.
  const stranger = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p2 = await stranger.newPage();
  await p2.goto(WEB + '/favorites', { waitUntil: 'domcontentloaded' });
  await p2.waitForTimeout(1500);
  const signIn = p2.locator('[data-testid=guard-signin]');
  check('the guarded page offers a sign-in link', (await signIn.count()) > 0);
  const href = (await signIn.getAttribute('href').catch(() => '')) || '';
  const next = href ? new URL(href, WEB).searchParams.get('next') : null;
  check('the guarded page says where to come back to', next === '/favorites', `${href} -> ${next}`);
  await signIn.click();
  await p2.waitForTimeout(1500);
  await p2.fill('input[type=email]', 'buyer@darview.local');
  await p2.fill('input[type=password]', 'Buyer1234');
  await p2.click('button[type=submit]');
  await p2.waitForTimeout(3000);
  check('signing in from the guarded page returns to it', new URL(p2.url()).pathname === '/favorites', p2.url());
  await stranger.close();
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
