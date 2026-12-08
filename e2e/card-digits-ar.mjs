// On the Arabic site every number on a listing card is written in Arabic-Indic digits - except the
// rooms and bathrooms, which the card printed raw while the area beside them went through the page's
// formatter. One line, two numbering systems.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const AR_DIGIT = /[\u0660-\u0669]/; const ASCII_DIGIT = /[0-9]/;
const { browser, ctx } = await launch(); await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
try {
  await page.goto(WEB + '/properties', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid=property-card]', { timeout: 20000 });
  await page.waitForTimeout(1200);
  const lines = await page.evaluate(() => [...document.querySelectorAll('[data-testid=property-card]')].slice(0, 6)
    .map((c) => [...c.querySelectorAll('p')].map((p) => p.textContent.trim()).find((t) => t.includes('·')) || ''));
  const withDigits = lines.filter((l) => AR_DIGIT.test(l) || ASCII_DIGIT.test(l));
  check('a card shows its rooms, bathrooms and area', withDigits.length > 0, JSON.stringify(lines.slice(0, 3)));
  const mixed = withDigits.filter((l) => ASCII_DIGIT.test(l));
  check('every number on the card is in the page language', mixed.length === 0, JSON.stringify(mixed.slice(0, 3)));
  const sample = withDigits[0] || '';
  check('the area is still written in Arabic digits', AR_DIGIT.test(sample), sample);
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
