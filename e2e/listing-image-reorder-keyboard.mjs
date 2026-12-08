// Listing form: moving a photo with the arrow buttons keeps keyboard focus on a usable button, buttons are >=36px high; order is restored afterwards.
// Needs a listing with >=2 photos (the dev listing has them). Reorders one photo and moves it back; deletes nothing.
import { launch, login, WEB, ownerListingId } from './helpers.mjs';
const ID = process.env.LISTING || (await ownerListingId({ minPhotos: 2 }));
if (!ID) { console.log('SKIP: no owner listing with two photos'); process.exit(0); }
let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 375, height: 800 } }); const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2500);
await page.goto(`${WEB}/dashboard/listings/${ID}`); await page.waitForSelector('[data-testid=image-input]', { state: 'attached', timeout: 20000 });await page.waitForTimeout(1500);
await page.waitForSelector('[data-img]', { timeout: 20000 });
if ((await page.locator('[data-testid=image-list] li').count()) < 2) { console.log('SKIP: the listing has fewer than two photos'); await browser.close(); process.exit(0); } await page.waitForTimeout(800);
const first = () => page.evaluate(() => document.querySelector('[data-testid=image-list] li [data-img]').getAttribute('data-img'));
const id0 = await first(); const order0 = await page.evaluate(() => [...document.querySelectorAll('[data-testid=image-list] li [data-dir="1"]')].map((b) => b.getAttribute('data-img')).join());
ok('arrow buttons at least 36px high', await page.evaluate(() => [...document.querySelectorAll('[data-img]')].every((b) => b.getBoundingClientRect().height >= 36)));
const next = page.locator(`[data-img="${id0}"][data-dir="1"]`); await next.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(1800);
ok('order changed', (await first()) !== id0);
ok('focus is still on an enabled arrow button of the moved photo', await page.evaluate((i) => { const a = document.activeElement; return a?.getAttribute('data-img') === i && !a.disabled; }, id0));
// restore: click the photo's Previous button until it is first again
for (let k = 0; k < 6 && (await first()) !== id0; k++) { await page.locator(`[data-img="${id0}"][data-dir="-1"]`).click(); await page.waitForTimeout(1500); }
ok('order restored to the starting order', (await page.evaluate(() => [...document.querySelectorAll('[data-testid=image-list] li [data-dir="1"]')].map((b) => b.getAttribute('data-img')).join())) === order0);
await browser.close(); process.exit(fail ? 1 : 0);
