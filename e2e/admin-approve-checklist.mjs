// The review panel shows a quality checklist and a running "n/4 checks passed", then approves at 0/4
// without a word: the checklist is decoration, and a listing can go live with none of it ticked.
// Creates one throwaway PENDING listing through the API and deletes it at the end.
import { readFile } from 'node:fs/promises';
import { launch, WEB } from './helpers.mjs';

const API = process.env.API || 'http://localhost:4000/api/v1';
const J = { 'content-type': 'application/json' };
const tok = async (email, password) => (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: J, body: JSON.stringify({ email, password }) })).json()).accessToken;
const owner = await tok('owner@darview.local', 'Owner1234');
const admin = await tok('admin@darview.local', 'Admin1234');
const OH = { ...J, authorization: `Bearer ${owner}` };
const AH = { ...J, authorization: `Bearer ${admin}` };

const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const title = `Checklist probe ${Date.now().toString().slice(-6)}`;
const body = { title: { en: title, ar: title }, description: { en: 'probe', ar: 'probe' }, type: 'APARTMENT', purpose: 'SALE', price: 1200, area: 60, rooms: 2, bathrooms: 1, city: 'Cairo', address: 'probe street' };
const id = (await (await fetch(`${API}/properties`, { method: 'POST', headers: OH, body: JSON.stringify(body) })).json()).property.id;
const fd = new FormData();
fd.append('files', new Blob([await readFile('/downloads/listing-district-limit.png')], { type: 'image/png' }), 'probe.png');
const up = await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { authorization: `Bearer ${owner}` }, body: fd });
if (!up.ok) throw new Error(`photo upload failed: ${up.status}`);
const sub = await fetch(`${API}/properties/${id}/submit`, { method: 'POST', headers: OH });
if (!sub.ok) throw new Error(`submit failed: ${sub.status}`);
const statusOf = async () => (await (await fetch(`${API}/properties/${id}`, { headers: OH })).json()).property.status;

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
  await page.waitForTimeout(2500);
  // The queue is oldest-first and ten to a page, so a listing created a moment ago sits on the last
  // page: walk back from there instead of assuming it is first.
  const totalPages = (await (await fetch(`${API}/admin/properties?status=PENDING&page=1&limit=10`, { headers: AH })).json()).pagination.totalPages;
  // The row's title sits beside its "Review" button, not inside it: match the row, then click the button.
  let row = page.locator('[data-testid=admin-list] li', { hasText: title }).first();
  for (let pg = totalPages; pg >= 1 && (await row.count()) === 0; pg--) {
    await page.goto(`${WEB}/admin?status=PENDING&page=${pg}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    if ((await page.locator('[role=tab]').count()) > 1) { await page.locator('[role=tab]').nth(1).click(); await page.waitForTimeout(1500); }
    row = page.locator('[data-testid=admin-list] li', { hasText: title }).first();
  }
  check('the queue lists the new listing', (await row.count()) > 0);
  await row.locator('button').first().click();
  await page.locator('[data-testid=approve]').waitFor({ timeout: 20000 });
  await page.waitForTimeout(1200);
  const legend = await page.locator('[data-testid=review-panel] fieldset legend').innerText();
  check('the panel counts the checks the reviewer has passed', /0/.test(legend), JSON.stringify(legend));
  await page.locator('[data-testid=approve]').click();
  await page.waitForTimeout(2500);
  const asked = await page.locator('[data-testid=approve-confirm]').count();
  check('approving with none of the checks ticked asks first', asked > 0);
  const afterFirst = await statusOf();
  check('and the listing is still waiting for review until that is answered', afterFirst === 'PENDING', afterFirst);
  if (asked) {
    await page.locator('[data-testid=approve-confirm]').click();
    await page.waitForTimeout(2500);
    check('confirming puts it live', (await statusOf()) === 'APPROVED', await statusOf());
  }
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
const del = await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: AH });
console.log('cleanup: throwaway listing deleted', del.status);
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
