// Every row of the review queue ends in a button named "Review", ten of them, and a screen reader
// reads a list of identical controls with no way to tell which listing each one opens.
import { launch, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const { browser } = await launch({ viewport: { width: 1280, height: 900 } });
const ctx = await browser.newContext();
try {
  const page = await ctx.newPage();
  await page.goto(WEB + '/login');
  await page.fill('input[type=email]', 'admin@darview.local');
  await page.fill('input[type=password]', 'Admin1234');
  await page.click('button[type=submit]');
  await page.waitForTimeout(2500);
  await page.goto(WEB + '/admin');
  await page.waitForTimeout(2000);
  await page.locator('[role=tab]').nth(1).click();
  await page.waitForTimeout(2000);
  const rows = await page.evaluate(() => [...document.querySelectorAll('[data-testid=admin-list] li')].map((li) => {
    const b = li.querySelector('[data-testid=open-review]');
    const title = (li.innerText || '').split('\n')[0].trim();
    return { title, name: b ? (b.getAttribute('aria-label') || b.innerText || '').trim() : null };
  }));
  check('the queue has rows to review', rows.length > 1, JSON.stringify(rows.length));
  const named = rows.filter((r) => r.name && r.title && r.name.toLowerCase().includes(r.title.toLowerCase().slice(0, 12)));
  check('each review button names the listing it opens', named.length === rows.length, JSON.stringify(rows.slice(0, 2)));
  const names = rows.map((r) => r.name);
  check('and no two buttons share a name', new Set(names).size === names.length, JSON.stringify(names.slice(0, 3)));
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
