// Search page states: a filtered empty result must offer a Reset action (on mobile the
// Reset button lives inside the collapsed filter panel), and AI mode must not render a
// pager, because the AI endpoint answers one fixed page and ignores a page parameter.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 375, height: 740 }, touch: true });
const page = await ctx.newPage();
await page.goto(WEB + '/properties?minPrice=99999999', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=empty-state]', { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(800);
const empty = await page.evaluate(() => {
  const es = document.querySelector('[data-testid=empty-state]');
  return { present: !!es, links: es ? [...es.querySelectorAll('a,button')].map((a) => (a.textContent || '').trim()) : [] };
});
check('filtered empty state is shown', empty.present);
check('it offers a Reset control', empty.links.some((l) => /reset|إعادة/i.test(l)), JSON.stringify(empty.links));
if (empty.links.length) {
  await page.click('[data-testid=empty-state] a, [data-testid=empty-state] button');
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => ({ path: location.search, count: document.querySelector('[data-testid=result-count]')?.textContent ?? null, empty: !!document.querySelector('[data-testid=empty-state]') }));
  check('Reset returns results', !after.empty && !!after.count, JSON.stringify(after));
}
await page.goto(WEB + '/properties?ai=1&q=apartment', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
const ai = await page.evaluate(() => ({ count: document.querySelector('[data-testid=result-count]')?.textContent ?? null, pager: [...document.querySelectorAll('button, a')].filter((b) => /^\d+$/.test((b.textContent || '').trim())).length }));
check('AI mode renders no inert pager', ai.pager === 0, JSON.stringify(ai));
// A whitespace-only q arrives from a pasted value or a shared link: it must read as no
// search at all (full list, no "no homes match" empty state), not as zero results.
await page.goto(WEB + '/properties?q=%20%20', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const blank = await page.evaluate(() => ({ count: document.querySelector('[data-testid=result-count]')?.textContent ?? null, empty: !!document.querySelector('[data-testid=empty-state]') }));
check('whitespace-only q shows the full list, not an empty state', !blank.empty && /^\s*\d/.test(blank.count ?? '') && !/^\s*0/.test(blank.count ?? ''), JSON.stringify(blank));
// A trailing space in a shared city link used to match nothing at the API.
await page.goto(WEB + '/properties?city=Cairo%20', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const spacedCity = await page.evaluate(() => ({ count: document.querySelector('[data-testid=result-count]')?.textContent ?? null, empty: !!document.querySelector('[data-testid=empty-state]') }));
check('trailing space in a city link still returns the city', !spacedCity.empty && /^\s*[1-9]/.test(spacedCity.count ?? ''), JSON.stringify(spacedCity));
await page.goto(WEB + '/properties?q=apartment', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const normal = await page.evaluate(() => ({ count: document.querySelector('[data-testid=result-count]')?.textContent ?? null }));
check('normal search still works', !!normal.count, JSON.stringify(normal));
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
