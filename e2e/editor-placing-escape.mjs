// Tour editor: Escape leaves hotspot placing mode.
import { launch, login, WEB, ownerListingId } from './helpers.mjs';
const ID = process.env.LISTING || (await ownerListingId({ needsTour: true }));
if (!ID) { console.log('SKIP: no owner listing with a tour'); process.exit(0); }
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage(); let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2500);
await page.goto(`${WEB}/dashboard/listings/${ID}/tour`); await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 20000 });
await page.selectOption('[data-testid=hotspot-target]', { index: 1 });
await page.click('[data-testid=place-hotspot]'); ok('placing banner shown', await page.locator('[role=status]:visible').filter({ hasText: /./ }).count() > 0);
const cls = () => page.locator('[data-testid=place-hotspot]').getAttribute('class');
ok('button in placing style', (await cls()).includes('btn-clay'));
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
ok('Escape leaves placing mode', (await cls()).includes('btn-ink'));
await browser.close(); process.exit(fail ? 1 : 0);
