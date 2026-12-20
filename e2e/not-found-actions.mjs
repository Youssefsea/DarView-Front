// A mistyped address lands on the 404 page. Its only action was a button labelled "DarView", which
// says nothing about where it goes, and there was no way to browse homes from a dead link.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await page.goto(WEB + '/no-such-page', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
check('the page says it is not found', /404/.test(body), JSON.stringify(body.slice(0, 80)));
const actions = await page.evaluate(() => [...document.querySelectorAll('main a, main button')].map((e) => ({ text: (e.textContent || '').trim(), href: e.getAttribute('href') })));
check('the 404 page offers a way home', actions.some((a) => a.href === '/' || /home|الرئيسية/i.test(a.text)), JSON.stringify(actions));
check('the 404 page offers a way to browse homes', actions.some((a) => (a.href || '').startsWith('/properties')), JSON.stringify(actions));
check('no action on the 404 page is named only with the brand', !actions.some((a) => /^DarView$/i.test(a.text)), JSON.stringify(actions));
await page.screenshot({ path: '/downloads/not-found-actions.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
