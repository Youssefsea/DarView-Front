// Smoke check of the static demo build without the WebGL tour pages: this sandbox
// crashes Chromium on the 360 tour under software WebGL, so the tour routes are
// reported as not verified here rather than as failures.
import { launch } from './helpers.mjs';
const BASE = process.env.WEB || 'http://localhost:3101';
let fail = 0;
const routes = [['/', 'DarView'], ['/properties', 'PROPERTIES'], ['/compare', ''], ['/favorites', ''], ['/login', ''], ['/register', ''], ['/dashboard', ''], ['/admin', '']];
const { browser, ctx } = await launch();
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
try {
  for (const [route, expect] of routes) {
    const res = await page.goto(BASE + route, { waitUntil: 'domcontentloaded' }).catch((e) => ({ status: () => 'ERR ' + e.message.slice(0, 60) }));
    const status = typeof res?.status === 'function' ? res.status() : res;
    // Static export hydrates client side, so wait for the page heading before reading.
    await page.waitForSelector('h1', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(400);
    const text = await page.locator('body').innerText().catch(() => '');
    const heading = await page.locator('h1').first().innerText().catch(() => '');
    const has = !expect || (text + ' ' + heading).toUpperCase().includes(expect.toUpperCase());
    const pass = status === 200 && has && heading.trim().length > 0;
    console.log(pass ? 'PASS' : 'FAIL', `${route} status ${status}, h1 ${JSON.stringify(heading).slice(0,40)}${expect ? `, contains "${expect}"` : ''}`);
    if (!pass) fail++;
  }
  console.log(errors.length ? 'FAIL' : 'PASS', `no page errors (${errors.length}${errors.length ? ': ' + errors[0] : ''})`);
  if (errors.length) fail++;
  console.log('SKIP', '/properties/:id and /tour/:id not checked here: Chromium crashes on the WebGL tour in this sandbox');
} finally { await browser.close(); }
process.exit(fail ? 1 : 0);
