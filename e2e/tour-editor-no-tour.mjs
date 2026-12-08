// Opening the tour editor for a listing that has no tour yet must show the editor
// (so the owner can add the first room), not "Property not found".
// Creates one throwaway DRAFT listing through the API and deletes it at the end.
import { launch, login, WEB } from './helpers.mjs';
const API = process.env.API || 'http://localhost:4000/api/v1';
const J = { 'content-type': 'application/json' };
let fail = 0;
const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };

const tok = (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: J, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) })).json()).accessToken;
const H = { ...J, authorization: `Bearer ${tok}` };
const body = { title: { en: 'No-tour editor probe', ar: 'No-tour editor probe' }, description: { en: 'probe', ar: 'probe' }, type: 'APARTMENT', purpose: 'SALE', price: 1000, area: 50, rooms: 1, bathrooms: 1, city: 'Cairo', address: '1 St' };
const id = (await (await fetch(`${API}/properties`, { method: 'POST', headers: H, body: JSON.stringify(body) })).json()).property.id;
ok('the throwaway listing really has no tour yet', (await fetch(`${API}/properties/${id}/tour`, { headers: H })).status === 404);

const { browser, ctx } = await launch();
try {
  const page = await ctx.newPage();
  await login(page, 'owner@darview.local', 'Owner1234');
  await page.waitForTimeout(2500);
  await page.goto(`${WEB}/dashboard/listings/${id}/tour`);
  await page.locator('[data-testid=tour-editor]').waitFor({ timeout: 20000 }).catch(() => {});
  ok('the tour editor renders', (await page.locator('[data-testid=tour-editor]').count()) === 1);
  ok('no "Property not found" error state', (await page.locator('[data-testid=error-state]').count()) === 0);
  ok('the add-room form is there for the first room', (await page.locator('[id="f-Room name"]').count()) === 1);
  await page.screenshot({ path: '/downloads/tour-editor-no-tour.png', fullPage: true });
} finally {
  await browser.close();
  const del = await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: H });
  console.log('cleanup: throwaway listing deleted', del.status);
}
process.exit(fail ? 1 : 0);
