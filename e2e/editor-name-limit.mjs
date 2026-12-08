// Room-name inputs must stop at the server's 80-character limit (tours.routes.ts nameSchema).
// Never saves or changes server data: nothing is submitted, the page is just left.
import { launch, login, WEB } from './helpers.mjs';
const API = process.env.API || 'http://localhost:4000/api/v1';
const J = { 'content-type': 'application/json' };
let fail = 0;

let id = process.env.LISTING;
if (!id) {
  const tok = (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: J, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) })).json()).accessToken;
  const H = { authorization: `Bearer ${tok}` };
  const mine = await (await fetch(`${API}/properties/mine?limit=20`, { headers: H })).json();
  // The editor needs a listing that already has a tour: a listing without one answers 404.
  for (const p of mine?.data ?? []) {
    if (p.status === 'ARCHIVED') continue;
    const t = await fetch(`${API}/properties/${p.id}/tour`, { headers: H });
    if (!t.ok) continue;
    const tour = await t.json();
    // Prefer a tour that already has rooms so the rename row is on the page too.
    if ((tour?.tour?.scenes?.length ?? tour?.scenes?.length ?? 0) > 0) { id = p.id; break; }
    id = id ?? p.id;
  }
}
if (!id) throw new Error('owner@darview.local has no listing with a tour to open the editor on');

const check = async (loc, name) => {
  if (!(await loc.count())) { console.log('SKIP', `${name}: not on this page`); return; }
  await loc.fill('');
  await loc.pressSequentially('x'.repeat(81));
  const length = (await loc.inputValue()).length;
  const pass = length === 80;
  console.log(pass ? 'PASS' : 'FAIL', `${name}: 81 typed characters stop at 80, got ${length}`);
  if (!pass) fail++;
};

const { browser, ctx } = await launch();
try {
  const page = await ctx.newPage();
  await login(page, 'owner@darview.local', 'Owner1234');
  await page.waitForTimeout(2500);
  await page.goto(`${WEB}/dashboard/listings/${id}/tour`);
  await page.locator('[data-testid=tour-editor]').waitFor({ timeout: 25000 });

  // Rename row of the selected room.
  const rows = page.locator('[data-testid=scene-list] li button');
  if (await rows.count()) {
    await rows.first().click();
    await page.waitForTimeout(500);
  }
  await check(page.locator('input[aria-label="Room name"]'), 'rename: room name');
  await check(page.locator('input[aria-label="Room name (Arabic)"]'), 'rename: room name (Arabic)');

  // Add-room form.
  await check(page.locator('[id="f-Room name"]'), 'new room name');
  await check(page.locator('[id="f-Room name (Arabic)"]'), 'new room name (Arabic)');
  await page.screenshot({ path: '/downloads/editor-name-limit.png', fullPage: true });
} finally { await browser.close(); }
process.exit(fail ? 1 : 0);
