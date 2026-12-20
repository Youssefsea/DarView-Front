// A saved comparison outlives the homes in it. When one is archived, deleted or unapproved the
// API used to fail the whole request, so /compare showed "something went wrong" and the only way
// out was Reset, which threw away the homes that still exist. It must show the rest and drop the
// stale id from the saved comparison.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const live = await (await fetch(API + '/properties?limit=2')).json();
const ids = (live.data || []).map((p) => p.id);
if (ids.length < 2) { console.log('SKIP need two approved listings to compare'); process.exit(0); }
const GONE = '00000000-0000-4000-8000-000000000000';

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' });
await page.evaluate((list) => localStorage.setItem('dv-compare', JSON.stringify({ state: { ids: list }, version: 0 })), [...ids, GONE]);
await page.goto(WEB + '/compare', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
const seen = await page.evaluate(() => ({
  table: !!document.querySelector('[data-testid=compare-table]'),
  columns: document.querySelectorAll('[data-cmp-remove]').length,
  error: /something went wrong/i.test(document.body.innerText),
  stored: (() => { try { return JSON.parse(localStorage.getItem('dv-compare') || '{}').state?.ids ?? []; } catch { return null; } })(),
}));
check('the comparison still renders with the homes that exist', seen.table && !seen.error, JSON.stringify(seen));
check('it shows the two live homes', seen.columns === 2, JSON.stringify({ columns: seen.columns }));
check('the stale id is dropped from the saved comparison', Array.isArray(seen.stored) && !seen.stored.includes(GONE) && seen.stored.length === 2, JSON.stringify(seen.stored));

// Dropping down to a single home must land on the "pick one more" state, not a broken table.
await page.evaluate((id) => localStorage.setItem('dv-compare', JSON.stringify({ state: { ids: [id] }, version: 0 })), ids[0]);
await page.goto(WEB + '/compare', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
const one = await page.evaluate(() => ({ text: document.body.innerText.replace(/\s+/g, ' ').trim().slice(0, 160), error: /something went wrong/i.test(document.body.innerText) }));
check('one saved home asks for another instead of erroring', !one.error && /pick|another|two/i.test(one.text), JSON.stringify(one));
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
