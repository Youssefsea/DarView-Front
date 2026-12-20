// "Save this comparison" stayed live after a comparison was saved, and the API happily stores the
// same set twice, so a second click put an identical row in the saved list - two entries a reader
// cannot tell apart, and no way to know which is which.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, body, token) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
const account = { name: 'Dup Check', email: 'dupcheck@darview.local', phone: '+201000007773', password: 'DupCheck1234', role: 'BUYER' };
let tok = (await j(await post('/auth/login', { email: account.email, password: account.password }))).accessToken;
if (!tok) tok = (await j(await post('/auth/register', account))).accessToken;
if (!tok) { console.log('SKIP could not get the test account'); process.exit(0); }
// A clean slate for this account, so the count below is about this run only.
const before = await j(await fetch(`${API}/comparisons`, { headers: { Authorization: 'Bearer ' + tok } }));
for (const c of before.comparisons || before || []) await fetch(`${API}/comparisons/${c.id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } });
const list = await j(await fetch(`${API}/properties?limit=2`));
const ids = (list.data || []).map((p) => p.id);
if (ids.length < 2) { console.log('SKIP not enough approved homes'); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, account.email, account.password);
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/compare?ids=${ids.join(',')}`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=save-comparison]', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);
await page.locator('[data-testid=save-comparison]').first().click();
await page.waitForTimeout(2000);
const afterFirst = await page.evaluate(() => {
  const b = document.querySelector('[data-testid=save-comparison]');
  return { disabled: !!b?.disabled, label: (b?.textContent || '').trim(), rows: document.querySelectorAll('[data-testid=saved-comparison]').length };
});
const clickable = await page.evaluate(() => !document.querySelector('[data-testid=save-comparison]')?.disabled);
if (clickable) { await page.locator('[data-testid=save-comparison]').first().click().catch(() => {}); await page.waitForTimeout(2000); }
const afterSecond = await page.evaluate(() => ({ rows: document.querySelectorAll('[data-testid=saved-comparison]').length, label: (document.querySelector('[data-testid=save-comparison]')?.textContent || '').trim() }));
const server = await j(await fetch(`${API}/comparisons`, { headers: { Authorization: 'Bearer ' + tok } }));
const same = (server.comparisons || []).filter((c) => c.propertyIds.length === 2 && c.propertyIds.every((id) => ids.includes(id)));
check('saving a comparison once stores it once', same.length === 1, `${same.length} stored`);
check('the page says the comparison is saved and stops offering to save it again', afterSecond.rows === 1 && (afterFirst.disabled || /saved/i.test(afterSecond.label)), JSON.stringify({ afterFirst, afterSecond }));
await page.screenshot({ path: '/downloads/compare-save-duplicate.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
