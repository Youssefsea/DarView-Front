// The picker and the filter offered six cities; the listings also use three more (New Cairo,
// Sheikh Zayed, 6th of October), and those three had no name in either language. So an Arabic page
// printed the stored English city under an Arabic title, the filter could not narrow to them, and
// an owner whose home is in New Cairo had to file it under Cairo.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const arabic = (s) => /[\u0600-\u06FF]/.test(s);
const API = process.env.API || 'http://localhost:4000/api/v1';

const find = async (city) => {
  const r = await fetch(`${API}/properties?city=${encodeURIComponent(city)}&limit=1`);
  const j = await r.json();
  return j?.data?.[0]?.id || null;
};
const nc = await find('New Cairo');
const oct = await find('6th of October');
if (!nc || !oct) { console.log('SKIP no approved listing in the extra cities'); process.exit(0); }

const { browser } = await launch({ viewport: { width: 1280, height: 950 } });
const arCtx = await browser.newContext({ viewport: { width: 1280, height: 950 }, locale: 'ar-EG' });
await arCtx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const ar = await arCtx.newPage();

// --- the Arabic listing page names the city in Arabic
await ar.goto(WEB + '/properties/' + nc, { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(2500);
const kickers = await ar.locator('p.kicker').allInnerTexts();
const line = kickers.find((s) => /new cairo|القاهرة الجديدة/i.test(s)) || '';
check('the Arabic page names New Cairo in Arabic', /القاهرة الجديدة/.test(line), JSON.stringify(line));
check('the Arabic page does not print the stored English city', !/new cairo/i.test(line), JSON.stringify(line));
await ar.screenshot({ path: '/downloads/city-extra-ar.png' });

// --- the filter offers it, with a value the API matches
await ar.goto(WEB + '/properties', { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(2000);
const cityOpts = await ar.$$eval('aside select', (sels) => {
  const s = sels.find((x) => [...x.options].some((o) => o.value === 'Cairo'));
  return s ? [...s.options].map((o) => ({ value: o.value, text: o.textContent.trim() })) : [];
});
const ncOpt = cityOpts.find((o) => o.value === 'New Cairo');
check('the filter offers New Cairo', !!ncOpt, JSON.stringify(cityOpts.map((o) => o.value)));
check('the filter names New Cairo in Arabic', !!ncOpt && arabic(ncOpt.text) && !/new cairo/i.test(ncOpt.text), JSON.stringify(ncOpt));
check('the filter offers 6th of October', cityOpts.some((o) => o.value === '6th of October'), JSON.stringify(cityOpts.map((o) => o.value)));
check('every city option is named in Arabic', cityOpts.filter((o) => o.value).every((o) => arabic(o.text)), JSON.stringify(cityOpts));

// --- filtering by it returns that listing
await ar.goto(WEB + '/properties?city=' + encodeURIComponent('New Cairo'), { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(2500);
const count = (await ar.evaluate(() => (document.querySelector('[data-testid=result-count]')?.textContent || '').trim()));
check('filtering by New Cairo finds it', /[1-9\u0661-\u0669]/.test(count), JSON.stringify(count));

// --- an owner can file a new home there
const { login } = await import('./helpers.mjs');
await login(ar, 'owner@darview.local', 'Owner1234');
await ar.waitForTimeout(2000);
await ar.goto(WEB + '/dashboard/listings/new', { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(2500);
const formOpts = await ar.$$eval('select', (sels) => {
  const s = sels.find((x) => [...x.options].some((o) => o.value === 'Cairo'));
  return s ? [...s.options].map((o) => ({ value: o.value, text: o.textContent.trim() })) : [];
});
check('the listing form offers New Cairo', formOpts.some((o) => o.value === 'New Cairo'), JSON.stringify(formOpts.map((o) => o.value)));
check('the listing form offers 6th of October', formOpts.some((o) => o.value === '6th of October'), JSON.stringify(formOpts.map((o) => o.value)));

// --- English is unchanged
const enCtx = await browser.newContext({ viewport: { width: 1280, height: 950 }, locale: 'en-US' });
const en = await enCtx.newPage();
await en.goto(WEB + '/properties/' + oct, { waitUntil: 'domcontentloaded' });
await en.waitForTimeout(2500);
const enKickers = await en.locator('p.kicker').allInnerTexts();
const enLine = enKickers.find((s) => /6th of october|october/i.test(s)) || '';
check('the English page names 6th of October', /6th of October/i.test(enLine), JSON.stringify(enLine));

await browser.close();
console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
process.exit(fail ? 1 : 0);
