// The skip link is the first thing a keyboard or screen-reader user meets. It said "Skip to content"
// in English on every Arabic page, and pressing it left focus where it was, so the next Tab went
// straight back into the header navigation - the link promised a jump it did not make.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const AR = /[\u0600-\u06FF]/;

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await page.goto(WEB + '/properties', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);

await page.keyboard.press('Tab');
const first = await page.evaluate(() => ({ tag: document.activeElement?.tagName, text: (document.activeElement?.textContent || '').trim(), href: document.activeElement?.getAttribute('href') }));
check('the first Tab stop is the skip link', first.tag === 'A' && first.href === '#main', JSON.stringify(first));
check('the skip link is named in the page language', AR.test(first.text), JSON.stringify(first.text));

await page.keyboard.press('Enter');
await page.waitForTimeout(600);
const after = await page.evaluate(() => ({ tag: document.activeElement?.tagName, id: document.activeElement?.id, text: (document.activeElement?.textContent || '').trim().slice(0, 40) }));
check('pressing it moves focus into the page content, not back to the header', after.id === 'main' || (after.tag !== 'A' && after.tag !== 'BODY'), JSON.stringify(after));
const next = await page.evaluate(() => { const el = document.activeElement; return { inHeader: !!el?.closest('header'), id: el?.id || '', tag: el?.tagName }; });
check('the next Tab does not start over in the header', !next.inHeader, JSON.stringify(next));
await page.screenshot({ path: '/downloads/skip-link-ar.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
