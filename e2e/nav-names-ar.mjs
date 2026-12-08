// The header and the pager carry hardcoded English names ("DarView home", "Primary", "Switch
// language", "Pagination"), so on an Arabic page a screen reader announces English landmarks and
// buttons around Arabic content.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const AR = /[\u0600-\u06FF]/;
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await page.goto(WEB + '/properties?page=2', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const names = await page.evaluate(() => {
  const grab = (sel) => [...document.querySelectorAll(sel)].map((e) => e.getAttribute('aria-label'));
  return {
    home: grab('header a[href="/"]'),
    navs: grab('header nav[aria-label]'),
    switchLang: grab('header button[aria-label]'),
    pager: grab('nav[aria-label]'),
  };
});
const all = [...names.home, ...names.navs, ...names.switchLang, ...names.pager].filter(Boolean);
check('the home link is named in the page language', names.home.every((n) => AR.test(n || '')), JSON.stringify(names.home));
check('the primary navigation is named in the page language', names.navs.every((n) => AR.test(n || '')), JSON.stringify(names.navs));
check('the language button is named in the page language', names.switchLang.every((n) => AR.test(n || '')), JSON.stringify(names.switchLang));
check('the pager is named in the page language', names.pager.length > 0 && names.pager.every((n) => AR.test(n || '')), JSON.stringify(names.pager));
check('none of those names is the old English string', !all.some((n) => /^(DarView home|Primary|Switch language|Pagination)$/.test(n)), JSON.stringify(all));
await page.screenshot({ path: '/downloads/nav-names-ar.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
