// A render error must end on the app's own screen, in the page's language, with a way to retry and a
// way back - not on Next's English "Application error: a client-side exception has occurred".
// The crash is injected by the suite, so the check does not depend on a hook left in the app.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fails.push(n); };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
const crash = async (ar) => {
  const p = await ctx.newPage();
  await p.route('**/api/v1/properties?*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [{ id: 'not-a-real-listing', price: null }], pagination: { page: 1, limit: 12, total: 1, totalPages: 1 } }) }));
  await p.goto(WEB + '/properties');
  await p.waitForTimeout(2500);
  const screen = p.locator('[data-testid=app-error]');
  const seen = (await screen.count()) > 0;
  const text = seen ? (await screen.innerText()).replace(/\s+/g, ' ') : (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 200);
  return { seen, text, p };
};
try {
  const en = await crash(false);
  check('a crashed page lands on the app\'s own error screen', en.seen);
  check('it is not Next\'s bare "Application error" line', !/Application error/i.test(en.text));
  check('it offers a retry', en.seen && (await en.p.locator('[data-testid=app-error-retry]').count()) > 0);
  await en.p.close();
  await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
  const ar = await crash(true);
  check('the Arabic site explains it in Arabic', ar.seen && !/[a-z]{4,}/i.test(ar.text.replace(/darview/gi, '')));
  await ar.p.close();
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
