// usage: WEB=http://localhost:3000 node e2e/mobile-auth-scan.mjs  (real backend, dev seed users)
import { launch, WEB } from './helpers.mjs';
const pages = [['owner', ['/dashboard', '/dashboard/listings/new', '/profile', '/favorites']], ['admin', ['/admin', '/profile']]];
const creds = { owner: ['owner@darview.local', 'Owner1234'], admin: ['admin@darview.local', 'Admin1234'] };
let bad = 0;
for (const [who, routes] of pages) {
  const { browser, ctx } = await launch({ viewport: { width: 375, height: 740 }, touch: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(WEB + '/login'); await page.fill('input[type=email]', creds[who][0]); await page.fill('input[type=password]', creds[who][1]); await page.click('button[type=submit]'); await page.waitForTimeout(2500);
  for (const r of routes) {
    await page.goto(WEB + r); await page.waitForTimeout(2500);
    const m = await page.evaluate(() => ({ url: location.pathname, sw: document.documentElement.scrollWidth, small: [...document.querySelectorAll('button,a,input:not([type=hidden]),select,textarea')].filter(e => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 1 && cs.visibility !== 'hidden' && (b.height < 32 || (b.width < 32 && e.tagName !== 'INPUT')); }).map(e => e.tagName + ':' + (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 18)) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 8) }));
    const flag = m.sw > 376 || m.small.length; if (flag) bad++;
    console.log(who, r, '->', m.url, 'sw', m.sw, 'small', JSON.stringify(m.small));
  }
  console.log(who, 'page errors', errs.length); await browser.close();
}
console.log('pages with findings:', bad);
