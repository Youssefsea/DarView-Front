// The browser tab is the one place a page names itself that the app never translated: /login said
// "login · DarView" on the Arabic site too, and every page without a title of its own said just
// "DarView", so a row of open tabs told a reader nothing.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const AR = /[\u0600-\u06FF]/;
const { browser } = await launch();
const open = async (locale) => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); await ctx.addCookies([{ name: 'dv_locale', value: locale, url: WEB }]); const p = await ctx.newPage(); await p.goto(WEB + '/login'); await p.fill('input[type=email]', 'owner@darview.local'); await p.fill('input[type=password]', 'Owner1234'); await p.click('button[type=submit]'); await p.waitForTimeout(2500); return p; };
try {
  const en = await open('en');
  const titleOf = async (p, path) => { await p.goto(WEB + path, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500); return p.title(); };
  const enDash = await titleOf(en, '/dashboard');
  check('the dashboard tab names the page', enDash !== 'DarView' && /DarView/.test(enDash), enDash);
  const enFav = await titleOf(en, '/favorites');
  check('the saved homes tab names the page', enFav !== 'DarView' && /Saved/.test(enFav), enFav);

  const ar = await open('ar');
  const arDash = await titleOf(ar, '/dashboard');
  check('the Arabic dashboard tab is in Arabic', AR.test(arDash), arDash);
  const arFav = await titleOf(ar, '/favorites');
  check('the Arabic saved homes tab is in Arabic', AR.test(arFav), arFav);

  const anon = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p2 = await anon.newPage();
  await p2.goto(WEB + '/login'); await p2.waitForTimeout(1200);
  const enLogin = await p2.title();
  check('the sign-in tab is named in words, not a key', /Welcome back/.test(enLogin), enLogin);
  await anon.close();
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
