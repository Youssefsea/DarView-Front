// Tour editor: a hotspot can be added without a pointer ("Add at view center"), then it is removed again to keep dev data clean.
// Needs a listing with >=2 scenes (default: the dev listing).
import { launch, login, WEB, ownerListingId } from './helpers.mjs';
const ID = process.env.LISTING || (await ownerListingId({ needsTour: true }));
if (!ID) { console.log('SKIP: no owner listing with a tour'); process.exit(0); }
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage(); let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2500);
await page.goto(`${WEB}/dashboard/listings/${ID}/tour`); await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 20000 }); await page.waitForTimeout(1000);
const rows = () => page.locator('li:has(button:text-is("Remove"))').count();
const before = await rows();
await page.selectOption('[data-testid=hotspot-target]', { index: 1 });
const btn = page.locator('[data-testid=place-center]'); await btn.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(1800);
const after = await rows(); ok(`hotspot added by keyboard (${before} -> ${after})`, after === before + 1);
if (after > before) { await page.locator('li:has(button:text-is("Remove")) button:text-is("Remove")').last().click(); await page.waitForTimeout(1500); }
ok('hotspot removed again', (await rows()) === before);
ok('focus moved to the Add hotspot button after removal', await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'place-hotspot'));
await browser.close(); process.exit(fail ? 1 : 0);
