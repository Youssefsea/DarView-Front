// A comparison can outlive one of its homes. The page drops the stale id from the saved selection,
// which is right, but it did so in silence: the column simply vanished, and if only one home was
// left the page said "pick another" without saying why. The reader deserves the sentence.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const live = await (await fetch(API + '/properties?limit=2')).json();
const ids = (live.data || []).map((p) => p.id);
if (ids.length < 2) { console.log('SKIP need two approved listings'); process.exit(0); }
const GONE = '00000000-0000-4000-8000-000000000000';

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const seen = async () => page.evaluate(() => ({
  notice: document.querySelector('[data-testid=compare-missing]')?.textContent ?? '',
  text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200),
}));

// Two live homes plus one that is gone: the table keeps the two and says one was removed.
await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' });
await page.evaluate((list) => localStorage.setItem('dv-compare', JSON.stringify({ state: { ids: list }, version: 0 })), [...ids, GONE]);
await page.goto(WEB + '/compare', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
let s = await seen();
check('a comparison that lost a home says so', /no longer available/i.test(s.notice), JSON.stringify(s));
await page.screenshot({ path: '/downloads/compare-missing-notice.png' });

// One live home plus the gone one: the page asks for another and says why.
await page.evaluate((list) => localStorage.setItem('dv-compare', JSON.stringify({ state: { ids: list }, version: 0 })), [ids[0], GONE]);
await page.goto(WEB + '/compare', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
s = await seen();
check('dropping to one home still explains the missing one', /no longer available/i.test(s.notice) && /pick|another|two/i.test(s.text), JSON.stringify(s));
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
