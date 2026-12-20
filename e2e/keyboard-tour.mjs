// Keyboard control of the 360 viewer: focus it, press arrows, assert yaw changes and a focus ring is shown.
import { launch } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3101';
const { browser, ctx } = await launch(); const page = await ctx.newPage(); let fail = 0;
const check = (n, ok, d = '') => { console.log(ok ? 'PASS' : 'FAIL', n, d); if (!ok) fail++; };
await page.goto(WEB + '/tour/demo-1/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=pano-viewer][data-state=ready]', { timeout: 30000 });
await page.keyboard.press('Tab'); // skip link etc.
await page.focus('[data-testid=pano-viewer]');
await page.keyboard.press('ArrowRight'); const y1 = await page.getAttribute('[data-testid=pano-viewer]', 'data-yaw');
await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); const y2 = await page.getAttribute('[data-testid=pano-viewer]', 'data-yaw');
await page.keyboard.press('ArrowLeft'); const y3 = await page.getAttribute('[data-testid=pano-viewer]', 'data-yaw');
check('ArrowRight changes yaw', y1 !== null && y2 !== null && y1 !== y2, `${y1} -> ${y2}`);
check('ArrowLeft reverses', y3 !== y2, `${y2} -> ${y3}`);
const shadow = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid=pano-viewer]')).boxShadow);
check('visible focus ring on viewer', shadow && shadow !== 'none', shadow.slice(0, 60));
await browser.close(); process.exit(fail ? 1 : 0);
