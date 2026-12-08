// A hand-edited or stale link like ?purpose=BOGUS used to be sent straight to the API, come back
// 422 and render "something went wrong" with a Retry that could never succeed. An unknown enum
// value is not a system error: the page must show the list the rest of the URL describes.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const read = async (url) => {
  await page.goto(WEB + url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  return page.evaluate(() => ({
    count: (document.querySelector('[data-testid=result-count]')?.textContent || '').trim(),
    empty: !!document.querySelector('[data-testid=empty-state]'),
    error: !!document.querySelector('[role=alert]') || /something went wrong|retry/i.test(document.body.innerText),
    h1: (document.querySelector('h1')?.textContent || '').trim(),
  }));
};
for (const url of ['/properties?purpose=BOGUS', '/properties?type=CASTLE', '/properties?sort=banana', '/properties?page=-3']) {
  const r = await read(url);
  check(url + ' shows homes instead of an error', !r.error && !r.empty && /\d/.test(r.count) && !/^0\b/.test(r.count), JSON.stringify(r));
}
const rent = await read('/properties?purpose=RENT');
check('a valid filter still filters', /^1 result$/.test(rent.count), JSON.stringify(rent));
const sale = await read('/properties?purpose=SALE');
check('the other valid filter still filters', !sale.error && sale.count !== rent.count, JSON.stringify(sale));
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
