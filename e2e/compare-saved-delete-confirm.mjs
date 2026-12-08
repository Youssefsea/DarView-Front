// Every other destructive action in DarView asks first - deleting a listing, removing a review, removing
// a tour room - but a saved comparison was deleted on one click, with no confirm and no undo. The saved
// list is a curated set of homes; rebuilding it means finding those listings again.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });

const owner = await j(await post('/auth/login', null, { email: 'owner@darview.local', password: 'Owner1234' }));
if (!owner.accessToken) { console.log('SKIP seeded login failed'); process.exit(0); }
const list = await j(await fetch(`${API}/properties?limit=10`));
const ids = (list.data || []).slice(0, 2).map((p) => p.id);
if (ids.length < 2) { console.log('SKIP not enough approved listings'); process.exit(0); }
const saved = await j(await post('/comparisons', owner.accessToken, { propertyIds: ids }));
const savedId = saved.comparison?.id;
if (!savedId) { console.log('SKIP could not save a comparison'); process.exit(0); }
const stillSaved = async () => (await j(await fetch(`${API}/comparisons`, { headers: { Authorization: 'Bearer ' + owner.accessToken } }))).comparisons?.some((c) => c.id === savedId);
const cleanup = async () => { if (await stillSaved()) await fetch(`${API}/comparisons/${savedId}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + owner.accessToken } }); };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/compare`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=saved-comparisons]', { timeout: 20000 });
await page.waitForTimeout(1200);

const before = await page.locator('[data-testid=saved-comparison]').count();
await page.locator('[data-testid=delete-saved]').first().click();
await page.waitForTimeout(1200);
const afterFirstClick = await page.evaluate(() => ({
  rows: document.querySelectorAll('[data-testid=saved-comparison]').length,
  confirm: !!document.querySelector('[data-testid=confirm-delete-saved]'),
  cancel: !!document.querySelector('[data-testid=cancel-delete-saved]'),
}));
check('deleting a saved comparison asks first', afterFirstClick.rows === before && afterFirstClick.confirm, JSON.stringify(afterFirstClick));
check('the saved comparison is still saved until it is confirmed', await stillSaved(), '');
// The armed row is the evidence for this cycle, so capture it before cancelling.
await page.screenshot({ path: '/downloads/compare-saved-delete-confirm.png', fullPage: true });

if (afterFirstClick.cancel) {
  await page.locator('[data-testid=cancel-delete-saved]').first().click();
  await page.waitForTimeout(800);
  const kept = await page.locator('[data-testid=saved-comparison]').count();
  check('cancelling keeps the saved comparison', kept === before && (await stillSaved()), `${kept} of ${before}`);
}

// Confirm for real, so the delete path itself is still proven to work. Without a confirm step there is
// nothing left to click, and the check above has already said so.
if (await page.locator('[data-testid=delete-saved]').count()) {
  await page.locator('[data-testid=delete-saved]').first().click();
  await page.waitForTimeout(500);
}
if (await page.locator('[data-testid=confirm-delete-saved]').count()) {
  await page.locator('[data-testid=confirm-delete-saved]').first().click();
  await page.waitForTimeout(1800);
  check('confirming deletes it', !(await stillSaved()), '');
}
await browser.close();
await cleanup();
console.log(fail ? `${fail} failed` : 'all passed');
