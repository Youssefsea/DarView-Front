// Errors are reported in a toast. The toast container is a polite live region and every toast is
// removed after 4.2 seconds, so an error - "sign in to save homes", a refused upload - vanished as
// fast as a success note and was announced politely, if at all. Errors now stay longer and are
// announced as alerts.
import { launch, WEB, ownerListingId } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };

const id = await ownerListingId({ approvedOnly: true });
if (!id) { console.log('SKIP: no approved listing'); process.exit(0); }

const { browser } = await launch({ viewport: { width: 1280, height: 950 } });

// Signed out: clicking the heart is refused and reports why.
const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 950 } });
const guest = await guestCtx.newPage();
await guest.goto(`${WEB}/properties/${id}`, { waitUntil: 'domcontentloaded' });
await guest.waitForTimeout(2000);
await guest.locator('button[aria-label]').filter({ has: guest.locator('svg path[d^="M12 21s-8-5.3"]') }).first().click().catch(async () => {
  await guest.locator('button:has(svg path[d^="M12 21s-8-5.3"])').first().click();
});
await guest.waitForTimeout(1200);
const toast = guest.locator('button[role=alert], button:has-text("Sign in to save")').first();
const seen = await toast.count();
const roleNow = seen ? await toast.getAttribute('role') : null;
check('a refused action reports itself', seen > 0, `toast present: ${seen}`);
check('the error toast is an alert, not a polite note', roleNow === 'alert', JSON.stringify(roleNow));
await guest.waitForTimeout(5000);
check('the error is still on screen after five seconds', (await guest.locator('button:has-text("Sign in to save")').count()) > 0, 'still visible');

// Signed in as a fresh reviewer: a success note is still allowed to go away quickly.
const API = process.env.API || 'http://localhost:4000/api/v1';
const stamp = Date.now();
const reg = await (await fetch(API + '/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Toast Check', email: `toast${stamp}@darview.local`, phone: `+2012${String(stamp).slice(-6)}77`, password: 'Password1', role: 'BUYER' }) })).json();
const buyerCtx = await browser.newContext({ viewport: { width: 1280, height: 950 } });
const buyer = await buyerCtx.newPage();
await buyer.goto(WEB + '/login');
await buyer.fill('input[type=email]', `toast${stamp}@darview.local`);
await buyer.fill('input[type=password]', 'Password1');
await buyer.click('button[type=submit]');
await buyer.waitForTimeout(2500);
await buyer.goto(`${WEB}/properties/${id}`, { waitUntil: 'domcontentloaded' });
await buyer.waitForSelector('[data-testid=review-form]', { timeout: 15000 }).catch(() => {});
await buyer.locator('[data-testid=review-comment]').fill('Toast check review').catch(() => {});
await buyer.locator('[data-testid=review-submit]').click().catch(() => {});
await buyer.waitForTimeout(1500);
const okToast = await buyer.locator('div[role=status] button').count();
check('posting a review still confirms itself', okToast > 0, String(okToast));
await buyer.waitForTimeout(5000);
const okGone = await buyer.locator('div[role=status] button').count();
check('a success note still clears itself', okGone === 0, String(okGone));

await guest.screenshot({ path: '/downloads/toast-error-persist.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
