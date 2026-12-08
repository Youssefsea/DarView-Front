// The search box and the AI example were English literals in the code, so the Arabic page offered
// "3BR apartment in New Cairo under 3M" as the example of what to type. The AI one was worse than
// untranslated: the parser handed the Arabic city name straight to a column that stores 'Cairo', so
// the example's own kind of query answered nothing. This suite pins the language of both examples
// and proves the examples return homes.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const arabic = (s) => /[\u0600-\u06FF]/.test(s);
const latinWord = (s) => /[A-Za-z]{3,}/.test(s);
const countOf = async (page) => (await page.evaluate(() => (document.querySelector('[data-testid=result-count]')?.textContent || '').trim()));
const hits = (s) => /[1-9\u0661-\u0669]/.test(s);

const { browser } = await launch();
const arCtx = await browser.newContext({ viewport: { width: 1280, height: 950 }, locale: 'ar-EG' });
await arCtx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const ar = await arCtx.newPage();

// --- the Arabic search page
await ar.goto(WEB + '/properties', { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(1500);
const plain = await ar.locator('#sq').getAttribute('placeholder');
check('the Arabic search box shows an Arabic example', arabic(plain || ''), JSON.stringify(plain));
check('the Arabic search example is not English', !latinWord(plain || ''), JSON.stringify(plain));

await ar.locator('input[type=checkbox]').first().check();
await ar.waitForTimeout(300);
const aiHint = (await ar.locator('#sq').getAttribute('placeholder')) || '';
check('the Arabic AI example is Arabic', arabic(aiHint), JSON.stringify(aiHint));
check('the Arabic AI example is not English', !latinWord(aiHint), JSON.stringify(aiHint));

// The example has to be a query that works, in the language it is written in.
await ar.goto(`${WEB}/properties?ai=1&q=${encodeURIComponent(aiHint)}`, { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(3000);
const aiCount = await countOf(ar);
check('the Arabic AI example finds homes', hits(aiCount), JSON.stringify(aiCount));

// --- the same city typed into the plain box
await ar.goto(`${WEB}/properties?q=${encodeURIComponent('القاهرة')}`, { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(3000);
const plainCount = await countOf(ar);
check('typing the Arabic city name finds homes', hits(plainCount), JSON.stringify(plainCount));
await ar.screenshot({ path: '/downloads/ai-hint-ar.png' });

// --- the home page's "where" box
await ar.goto(WEB, { waitUntil: 'domcontentloaded' });
await ar.waitForTimeout(1500);
const homeHint = await ar.locator('#hq').getAttribute('placeholder').catch(() => null);
check('the Arabic home search box shows an Arabic example', arabic(homeHint || ''), JSON.stringify(homeHint));

// --- English is unchanged
const enCtx = await browser.newContext({ viewport: { width: 1280, height: 950 }, locale: 'en-US' });
const en = await enCtx.newPage();
await en.goto(WEB + '/properties', { waitUntil: 'domcontentloaded' });
await en.waitForTimeout(1500);
const enPlain = await en.locator('#sq').getAttribute('placeholder');
check('the English search box keeps its English example', !arabic(enPlain || '') && latinWord(enPlain || ''), JSON.stringify(enPlain));
await en.locator('input[type=checkbox]').first().check();
await en.waitForTimeout(300);
const enAi = (await en.locator('#sq').getAttribute('placeholder')) || '';
check('the English AI example is English', !arabic(enAi) && latinWord(enAi), JSON.stringify(enAi));
await en.goto(`${WEB}/properties?ai=1&q=${encodeURIComponent(enAi)}`, { waitUntil: 'domcontentloaded' });
await en.waitForTimeout(3000);
const enCount = await countOf(en);
check('the English AI example finds homes', hits(enCount), JSON.stringify(enCount));

await browser.close();
console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
process.exit(fail ? 1 : 0);
