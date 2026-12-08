// The demo banner said "Reloading resets everything" and the button next to it said "Reset demo" -
// but the demo keeps its session in localStorage, so a reset left the visitor signed in as whoever
// they were, with the created data gone. That is not a clean slate, and the two promises disagree
// with each other. This suite signs in through the demo's own quick login, resets, and asks who the
// visitor is afterwards.
import { chromium } from 'playwright-core';
const DEMO = process.env.DEMO || 'http://localhost:3101';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 950 }, locale: 'en-US' });
const page = await ctx.newPage();

await page.goto(DEMO + '/login', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
const quick = page.locator('[data-testid=demo-login] button', { hasText: 'Owner' }).first();
if (!(await quick.count())) { console.log('SKIP the demo quick login is not on this build'); await browser.close(); process.exit(0); }
await quick.click();
await page.waitForTimeout(2500);
const signedIn = await page.locator('header a[href^="/dashboard"]').count();
check('the demo quick login signs the visitor in', signedIn > 0, String(signedIn));

// The banner's own claim, and its button.
const banner = (await page.locator('[data-testid=demo-banner]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
check('the banner is on screen', banner.length > 0, JSON.stringify(banner));
check('the banner does not promise that a reload clears everything', !/reloading resets everything/i.test(banner), JSON.stringify(banner));
check('the banner says what a reset actually does', /sign(s)? (you )?out|signed out/i.test(banner), JSON.stringify(banner));

await page.locator('[data-testid=demo-banner] button').click();
await page.waitForTimeout(3000);
const stillIn = await page.locator('header a[href^="/dashboard"]').count();
const loginLink = await page.locator('header a[href^="/login"]').count();
check('a reset signs the visitor out', stillIn === 0 && loginLink > 0, JSON.stringify({ stillIn, loginLink }));
const bannerAfter = (await page.locator('[data-testid=demo-banner]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
check('the banner is still there after a reset', bannerAfter.length > 0, JSON.stringify(bannerAfter));

await browser.close();
console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
process.exit(fail ? 1 : 0);
