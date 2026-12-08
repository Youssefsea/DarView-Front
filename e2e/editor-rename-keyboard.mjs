// Tour editor: renaming a room by keyboard (type, Enter) saves it. Renames the first room and restores the name afterwards.
import { launch, login, WEB, ownerListingId } from './helpers.mjs';
const ID = process.env.LISTING || (await ownerListingId({ needsTour: true }));
if (!ID) { console.log('SKIP: no owner listing with a tour'); process.exit(0); }
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage(); let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2500);
await page.goto(`${WEB}/dashboard/listings/${ID}/tour`); await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 20000 }); await page.waitForTimeout(1000);
const inp = page.locator('input[aria-label="Room name (English)"], input[aria-label*="Room name"]').first(); const orig = await inp.inputValue();
const rename = async (v) => { await inp.fill(v); await inp.press('Enter'); await page.waitForTimeout(1500); };
await rename(orig + ' KB'); await page.reload(); await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 20000 }); await page.waitForTimeout(1000);
const after = await page.locator('input[aria-label*="Room name"]').first().inputValue(); ok('Enter saved the new name (persisted after reload)', after === orig + ' KB');
await page.locator('input[aria-label*="Room name"]').first().fill(orig); await page.locator('input[aria-label*="Room name"]').first().press('Enter'); await page.waitForTimeout(1500);
await page.reload(); await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 20000 }); await page.waitForTimeout(1000);
ok('name restored', (await page.locator('input[aria-label*="Room name"]').first().inputValue()) === orig);
await browser.close(); process.exit(fail ? 1 : 0);
