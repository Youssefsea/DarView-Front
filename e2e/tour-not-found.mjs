// A tour link for a listing that has no tour (or a deleted id) must say so and offer a way back,
// not "Something went wrong" with a Retry button that can never succeed.
import { launch, WEB, ownerListingId } from './helpers.mjs';
const bogus = '00000000-0000-4000-8000-000000000000';
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
await page.goto(`${WEB}/tour/${bogus}`);
await page.waitForTimeout(3000);
const body = await page.locator('body').innerText();
check('missing tour says "no tour"', /no virtual tour|no 360|no tour|لا يوجد/i.test(body), JSON.stringify(body.replace(/\s+/g, ' ').slice(0, 80)));
check('no generic error + retry', !/Something went wrong|Retry/i.test(body));
const back = await page.locator(`a[href="/properties/${bogus}"]`).count();
check('offers a way back to the listing', back > 0);
check('page has an h1', (await page.locator('h1').count()) > 0);
// A real tour must still render the viewer.
// The public tour page only serves an approved listing, so ask for one: a draft with a tour is the
// same case as the missing-tour page above, not a broken viewer.
const real = await ownerListingId({ needsTour: true, approvedOnly: true });
if (real) {
  await page.goto(`${WEB}/tour/${real}`); await page.waitForTimeout(4000);
  check('real tour still renders the viewer', (await page.locator('[data-testid=pano-viewer]').count()) > 0);
} else console.log('SKIP real tour check: no listing with a tour');
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
