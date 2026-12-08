// A draft with no photos cannot be submitted - the API refuses it with "Add at least one photo before
// submitting" - but the editor offered the Submit button anyway and the refusal came back as a generic
// "some details are not valid", so an owner could not tell what was missing.
import { launch, login, WEB } from './helpers.mjs';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
const API = process.env.API || 'http://localhost:4000/api/v1';
const auth = await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) })).json();
const stamp = Date.now();
const made = await fetch(API + '/properties', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + auth.accessToken }, body: JSON.stringify({ title: { en: `no photos ${stamp}`, ar: `بلا صور ${stamp}` }, description: { en: 'A draft with no photos at all, long enough for the minimum.', ar: 'مسودة بلا صور، طويلة بما يكفي للحد الأدنى المطلوب' }, type: 'APARTMENT', purpose: 'SALE', price: 1000000, area: 100, rooms: 2, bathrooms: 1, city: 'Cairo', address: 'Somewhere, Cairo' }) });
const id = (await made.json()).property?.id;
if (!id) { console.log('SKIP: could not create a draft'); process.exit(0); }
const { browser, ctx } = await launch(); const page = await ctx.newPage();
try {
  await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2000);
  await page.goto(`${WEB}/dashboard/listings/${id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid=save-listing]', { timeout: 20000 });
  await page.waitForTimeout(1200);
  const submit = page.locator('[data-testid=submit-listing]');
  const offered = (await submit.count()) > 0 && (await submit.isEnabled().catch(() => false));
  check('the editor does not offer a submit that cannot succeed', !offered, offered ? 'submit offered' : '');
  const note = page.locator('[data-testid=submit-needs-photo]');
  check('it says a photo is what is missing', (await note.count()) > 0, await note.first().innerText().catch(() => ''));
} catch (e) { console.log('ERROR ' + e.message); fails.push('error'); }
await browser.close();
await fetch(API + '/properties/' + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + auth.accessToken } }).catch(() => {});
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
