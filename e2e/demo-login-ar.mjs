// The demo's quick-login panel is the first thing a visitor sees on /login, and every word of it was
// hard-coded English: on the Arabic demo the page said "Demo quick login" and "Buyer: favorites,
// compare, contact." beside an otherwise fully Arabic form.
import { launch } from './helpers.mjs';
const DEMO = process.env.DEMO || 'http://localhost:3101';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const latin = (s) => (s.match(/[A-Za-z]{2,}/g) ?? []);
const { browser, ctx } = await launch();
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', domain: 'localhost', path: '/' }]);
const page = await ctx.newPage();
try {
  await page.goto(DEMO + '/login', { waitUntil: 'domcontentloaded' });
  const panel = page.getByTestId('demo-login');
  await panel.waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  const text = (await panel.innerText()).replace(/\s+/g, ' ').trim();
  const words = latin(text).filter((w) => !/^DarView$/.test(w));
  check('the demo quick-login panel speaks the page language', words.length === 0, JSON.stringify(words));
  const btns = await panel.locator('button').allInnerTexts();
  check('its three account buttons are labelled', btns.length === 3 && btns.every((b) => b.trim().length > 1), JSON.stringify(btns));
  check('and they are in Arabic', btns.every((b) => latin(b).length === 0), JSON.stringify(btns));
  // A fresh context: the page above carries the Arabic cookie, so it cannot answer for English.
  const enCtx = await browser.newContext();
  const en = await enCtx.newPage();
  await en.goto(DEMO + '/login', { waitUntil: 'domcontentloaded' });
  await en.waitForTimeout(1200);
  const enText = await en.getByTestId('demo-login').innerText();
  check('the English demo still reads English', latin(enText).length > 3, JSON.stringify(latin(enText).slice(0, 4)));
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
