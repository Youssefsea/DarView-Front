// The API has saved comparisons since the first week (POST/GET/DELETE /comparisons, 2-4 approved
// homes each), and the compare page throws the selection away when the tab closes: no screen ever
// offered to keep one or to come back to it. This suite saves a comparison, reloads, reopens it
// and deletes it.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t, status: r.status }; } };
const call = async (method, path, token, body) => {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await j(r) };
};
const tok = async (email, password) => (await call('POST', '/auth/login', null, { email, password })).body.accessToken;

const buyerTok = await tok('buyer@darview.local', 'Buyer1234');
if (!buyerTok) { console.log('SKIP buyer login failed'); process.exit(0); }
const list = await call('GET', '/properties?limit=6&sort=newest', null);
const ids = (list.body.data || []).filter((p) => p.status === 'APPROVED').slice(0, 2).map((p) => p.id);
if (ids.length < 2) { console.log('SKIP fewer than two approved listings'); process.exit(0); }

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await page.addInitScript((sel) => { localStorage.setItem('dv-compare', JSON.stringify({ state: { ids: sel }, version: 0 })); }, ids);
await login(page, 'buyer@darview.local', 'Buyer1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/compare`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=compare-table]', { timeout: 15000 });

const hasSave = await page.locator('[data-testid=save-comparison]').count();
check('a signed-in visitor is offered to save the comparison', hasSave === 1, String(hasSave));

let savedId = null;
if (hasSave) {
  // Since r92 the button reads "Comparison saved" and is disabled when this exact set is already
  // saved, so the click is only part of the path when there is something to save.
  const already = await page.evaluate(() => !!document.querySelector('[data-testid=save-comparison]')?.disabled);
  if (!already) await page.click('[data-testid=save-comparison]');
  await page.waitForSelector('[data-testid=saved-comparison]', { timeout: 8000 });
  const rows = await page.locator('[data-testid=saved-comparison]').count();
  check('the saved comparison shows in the saved list', rows >= 1, String(rows));
  const server = await call('GET', '/comparisons', buyerTok);
  savedId = (server.body.comparisons || [])[0]?.id ?? null;
  check('it is saved on the server, not only in the tab', !!savedId && (server.body.comparisons || [])[0].propertyIds.length === 2, JSON.stringify(server.body).slice(0, 180));

  // Reload with an empty selection: the saved comparison is still there and can be reopened.
  await page.evaluate(() => localStorage.setItem('dv-compare', JSON.stringify({ state: { ids: [] }, version: 0 })));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await page.evaluate(() => localStorage.setItem('dv-compare', JSON.stringify({ state: { ids: [] }, version: 0 })));
  await page.goto(`${WEB}/compare`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const stillThere = await page.locator('[data-testid=saved-comparison]').count();
  check('the saved comparison survives a reload', stillThere >= 1, String(stillThere));
  await page.locator('[data-testid=saved-comparisons]').scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
  await page.screenshot({ path: '/downloads/compare-saved.png' });
  if (stillThere) {
    await page.click('[data-testid=open-saved]');
    await page.waitForTimeout(1500);
    const table = await page.locator('[data-testid=compare-table]').count();
    check('opening it puts the two homes back in the table', table === 1, String(table));
  }
  // Deleting removes it from the server too. It asks first now (r84), so the confirm click is part of the path.
  await page.locator('[data-testid=delete-saved]').first().click();
  await page.waitForTimeout(400);
  await page.locator('[data-testid=confirm-delete-saved]').first().click();
  await page.waitForTimeout(1200);
  const after = await call('GET', '/comparisons', buyerTok);
  check('deleting removes it on the server', !(after.body.comparisons || []).some((c) => c.id === savedId), JSON.stringify(after.body).slice(0, 160));
}
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
