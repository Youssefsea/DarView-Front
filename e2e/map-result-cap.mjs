// The map asks the API for limit=50 and renders whatever comes back, while the header shows the
// total for the viewport. With more than 50 homes in view that reads "68 results" above a list
// of 50 with nothing saying the rest are held back. The header must say how many are shown and
// how to narrow the area, and offer the list view. Prints SKIP when the viewport holds <= 50.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
await page.goto(WEB + '/map', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.leaflet-container', { timeout: 15000 });
await page.waitForTimeout(3500);
const read = () => page.evaluate(() => {
  const digits = (s) => Number((s || '').replace(/[^\d٠-٩]/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))));
  const norm = (s) => (s || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const cap = document.querySelector('[data-testid=map-cap]');
  return {
    countText: (document.querySelector('[aria-live=polite]')?.textContent || '').trim(),
    total: digits(document.querySelector('[aria-live=polite]')?.textContent),
    listed: document.querySelectorAll('ul > li').length,
    cap: cap ? norm(cap.textContent.replace(/\s+/g, ' ').trim()) : null,
    capLink: cap ? !!cap.querySelector('a[href^="/properties"]') : false,
  };
});
const before = await read();
if (!before.total || before.total <= before.listed) {
  console.log('SKIP viewport holds', before.total, 'homes, at or under the map list cap of 50');
  await browser.close();
  process.exit(0);
}
check('the list is capped at 50 while the header shows the full total', before.listed === 50 && before.total > 50, JSON.stringify(before));
check('a cap note explains how many of the total are listed', !!before.cap && before.cap.includes(String(before.listed)) && before.cap.includes(String(before.total)), JSON.stringify(before.cap));
check('the cap note says how to narrow the area', /zoom/i.test(before.cap || ''), JSON.stringify(before.cap));
check('the cap note links to the list view', before.capLink, JSON.stringify(before.cap));
await page.screenshot({ path: '/downloads/map-cap-en.png' });

// Arabic: same numbers, Arabic wording, Arabic-Indic digits allowed.
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
await page.goto(WEB + '/map', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.leaflet-container', { timeout: 15000 });
await page.waitForTimeout(3500);
const ar = await read();
check('arabic cap note is present with both numbers', !!ar.cap && ar.cap.includes(String(ar.listed)) && ar.cap.includes(String(ar.total)), JSON.stringify(ar.cap));
check('arabic cap note is not the English text', !!ar.cap && /[\u0600-\u06FF]/.test(ar.cap), JSON.stringify(ar.cap));
await page.screenshot({ path: '/downloads/map-cap-ar.png' });

await browser.close();
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
