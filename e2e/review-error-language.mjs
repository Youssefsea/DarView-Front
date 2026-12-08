// A review the server refuses (too many, already reviewed, a bad field) used to be reported with the
// API's own English sentence, on the Arabic site too. It now goes through the app's error copy.
import { launch, login, WEB } from './helpers.mjs';
const API = process.env.API || 'http://localhost:4000/api/v1';
// A buyer can only review a home once, so try several approved listings until one offers the form.
const list = await (await fetch(API + '/properties?limit=12&purpose=SALE')).json().catch(() => null);
const ids = (list?.data || []).map((p) => p.id);
if (!ids.length) { console.log('SKIP: no approved listing to review'); process.exit(0); }
// The shared buyer has reviewed most of the seed homes, so this suite brings its own account.
const email = `reviewlang${Date.now()}@darview.local`;
const reg = await fetch(API + '/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Review Language', email, phone: '+2010000' + String(Date.now()).slice(-6), password: 'Review1234', role: 'BUYER' }) });
if (!reg.ok) { console.log('SKIP: could not create a reviewer account ' + reg.status); process.exit(0); }
const serverSaid = 'Too many review requests, try again shortly';
const fails = []; const check = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) fails.push(n); };
const { browser, ctx } = await launch();
const page = await ctx.newPage();
const refuse = () => page.route('**/api/v1/properties/*/reviews', (r) => r.request().method() === 'POST'
  ? r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { code: 'RATE_LIMITED', message: serverSaid } }) })
  : r.continue());
const submit = async () => {
  for (const id of ids) {
    await page.goto(`${WEB}/properties/${id}`);
    await page.waitForSelector('[data-testid=reviews]', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const form = page.locator('[data-testid=review-form]');
    if (await form.count()) { await form.locator('[data-testid=review-submit]').click(); const alert = page.locator('button[role=alert]').first(); await alert.waitFor({ timeout: 10000 }); return (await alert.innerText()).trim(); }
  }
  return null;
};
const unused = async () => {
};
try {
  await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
  await login(page, email, 'Review1234');
  await page.waitForTimeout(2500);
  await refuse();
  const ar = await submit();
  if (ar === null) console.log('SKIP: this buyer already reviewed that listing');
  else {
    check('the Arabic site explains a refused review in Arabic', !/[a-z]{4,}/i.test(ar));
    check('it does not repeat the server sentence', !ar.includes(serverSaid));
  }
  await ctx.clearCookies();
  await login(page, email, 'Review1234');
  await page.waitForTimeout(2500);
  const en = await submit();
  if (en !== null) check('the English site does not repeat the server sentence either', !en.includes(serverSaid) && en.length > 5);
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
