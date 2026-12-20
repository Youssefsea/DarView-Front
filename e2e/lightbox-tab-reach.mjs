// The gallery lightbox keeps focus inside itself, but its Tab handler sent every Tab and Shift+Tab to
// the dialog's first button: a keyboard user could open the gallery and never reach "previous",
// "next" or "close" without the arrow keys doing something else. Tab must walk the dialog's controls,
// in both directions, and wrap.
import { launch, WEB, ownerListingId } from './helpers.mjs';
// Any live listing with two photos will do - the gallery belongs to the page, not to the owner.
const API = process.env.API || 'http://localhost:4000/api/v1';
let ID = process.env.LISTING || (await ownerListingId({ approvedOnly: true, minPhotos: 2 }));
if (!ID) {
  const list = await (await fetch(API + '/properties?limit=20')).json();
  for (const p of list.data || []) {
    const d = await (await fetch(`${API}/properties/${p.id}`)).json();
    if ((d?.property?.images?.length || 0) >= 2) { ID = p.id; break; }
  }
}
if (!ID) { console.log('SKIP: no live listing with two photos'); process.exit(0); }
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const focused = () => page.evaluate(() => {
  const a = document.activeElement;
  if (!a) return '';
  return (a.getAttribute('data-testid') || a.getAttribute('aria-label') || a.textContent || a.tagName).trim().slice(0, 40);
});
try {
  await page.goto(`${WEB}/properties/${ID}`);
  await page.waitForSelector('h1');
  await page.waitForTimeout(1500);
  await page.locator('button.cursor-zoom-in').first().click();
  await page.waitForTimeout(600);
  const controls = await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].map((b) => (b.getAttribute('data-testid') || b.getAttribute('aria-label') || b.textContent || '').trim()));
  check('the dialog has more than one control', controls.length >= 2, JSON.stringify(controls));
  const seen = new Set();
  seen.add(await focused());
  for (let i = 0; i < controls.length + 1; i++) { await page.keyboard.press('Tab'); seen.add(await focused()); }
  check('Tab reaches every control in the dialog', seen.size >= controls.length, `${seen.size} of ${controls.length}: ${JSON.stringify([...seen])}`);
  const back = new Set();
  back.add(await focused());
  for (let i = 0; i < controls.length + 1; i++) { await page.keyboard.press('Shift+Tab'); back.add(await focused()); }
  check('Shift+Tab walks the controls the other way', back.size >= controls.length, `${back.size} of ${controls.length}: ${JSON.stringify([...back])}`);
  const inside = await page.evaluate(() => !!document.querySelector('[role=dialog]')?.contains(document.activeElement));
  check('focus is still inside the dialog', inside);
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
