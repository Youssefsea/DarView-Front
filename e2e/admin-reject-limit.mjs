// The admin reject note must stop at the API's 500-character limit and be caught
// before the request. Creates one throwaway PENDING listing through the API,
// never rejects anything, and deletes the listing at the end.
import { readFile } from 'node:fs/promises';
import { launch, WEB } from './helpers.mjs';

const API = process.env.API || 'http://localhost:4000/api/v1';
const J = { 'content-type': 'application/json' };
const tok = async (email, password) => (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: J, body: JSON.stringify({ email, password }) })).json()).accessToken;
const owner = await tok('owner@darview.local', 'Owner1234');
const admin = await tok('admin@darview.local', 'Admin1234');
const OH = { ...J, authorization: `Bearer ${owner}` };
const AH = { ...J, authorization: `Bearer ${admin}` };

let fail = 0;
const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };

const body = { title: { en: 'Reject-limit probe', ar: 'Reject-limit probe' }, description: { en: 'probe', ar: 'probe' }, type: 'APARTMENT', purpose: 'SALE', price: 1000, area: 50, rooms: 1, bathrooms: 1, city: 'Cairo', address: '1 St' };
const id = (await (await fetch(`${API}/properties`, { method: 'POST', headers: OH, body: JSON.stringify(body) })).json()).property.id;
const fd = new FormData();
fd.append('files', new Blob([await readFile('/downloads/listing-district-limit.png')], { type: 'image/png' }), 'probe.png');
const up = await fetch(`${API}/properties/${id}/images`, { method: 'POST', headers: { authorization: `Bearer ${owner}` }, body: fd });
if (!up.ok) throw new Error(`photo upload failed: ${up.status} ${await up.text()}`);
const sub = await fetch(`${API}/properties/${id}/submit`, { method: 'POST', headers: OH });
if (!sub.ok) throw new Error(`submit failed: ${sub.status} ${await sub.text()}`);

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
try {
  const page = await ctx.newPage();
  const rejects = [];
  page.on('request', (r) => { if (r.method() === 'POST' && /\/admin\/properties\/.+\/reject/.test(r.url())) rejects.push(r.url()); });
  await page.goto(WEB + '/login');
  await page.fill('input[type=email]', 'admin@darview.local');
  await page.fill('input[type=password]', 'Admin1234');
  await page.click('button[type=submit]');
  await page.waitForTimeout(2500);
  await page.goto(WEB + '/admin');
  await page.waitForTimeout(2500);
  // The admin page opens on the overview tab; the review queue is the second main tab.
  await page.locator('[role=tab]').nth(1).click();
  await page.waitForTimeout(2000);
  await page.locator('[data-testid=admin-list] button').first().click();
  const note = page.locator('[data-testid=reject-reason]');
  await note.waitFor({ timeout: 20000 });

  await note.fill('');
  await note.pressSequentially('n'.repeat(501));
  const typed = (await note.inputValue()).length;
  ok(`typing 501 characters into the reject note stops at 500, got ${typed}`, typed === 500);

  await page.evaluate(() => {
    const el = document.querySelector('[data-testid=reject-reason]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(el, 'n'.repeat(501));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('[data-testid=reject]').click();
  await page.waitForTimeout(1200);
  const alertText = await page.locator('[data-testid=review-actions] p[role=alert]').first().textContent({ timeout: 3000 }).catch(() => null);
  ok(`inline error shown next to the note: ${JSON.stringify(alertText)}`, !!alertText && alertText.includes('500'));
  ok(`no reject request was sent (saw ${rejects.length})`, rejects.length === 0);
  const stillPending = (await (await fetch(`${API}/properties/${id}`, { headers: AH })).json()).property.status;
  ok(`the listing is still PENDING, got ${stillPending}`, stillPending === 'PENDING');
  await page.screenshot({ path: '/downloads/admin-reject-limit.png', fullPage: true });
} finally {
  await browser.close();
  const del = await fetch(`${API}/properties/${id}`, { method: 'DELETE', headers: OH });
  console.log('cleanup: throwaway listing deleted', del.status);
}
process.exit(fail ? 1 : 0);
