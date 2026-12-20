// Authenticated (owner, or admin with ADMIN=1; real stack) keyboard focus-visibility scan: every focusable element must change outline/box-shadow/border/colour when focused via keyboard.
import { launch, login, ownerListingId } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3000';
const L = process.env.LISTING || (await ownerListingId());
if (!L) { console.log('SKIP: the owner has no listing to scan'); process.exit(0); } const routes = process.env.ADMIN ? ['/admin', '/profile', '/notifications'] : ['/dashboard', '/dashboard/listings/new', `/dashboard/listings/${L}`, `/dashboard/listings/${L}/tour`, '/profile'];
const { browser, ctx } = await launch(); const page = await ctx.newPage(); await page.emulateMedia({ reducedMotion: 'reduce' }); let bad = 0, total = 0; const ADMIN = !!process.env.ADMIN; await login(page, ADMIN ? 'admin@darview.local' : 'owner@darview.local', ADMIN ? 'Admin1234' : 'Owner1234'); await page.waitForTimeout(2500);
for (const r of routes) {
  await page.goto(WEB + r, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500);
  const n = await page.evaluate(() => document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])').length);
  const fails = [];
  for (let i = 0; i < Math.min(n, 60); i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const snap = () => { const s = getComputedStyle(e); return [s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 ? s.outlineColor + s.outlineWidth : '', s.boxShadow, s.borderColor, s.color, s.backgroundColor, s.textDecorationLine].join('|'); }; const on = snap(); const sel = e.tagName + '.' + String(e.className).slice(0, 40) + ' ' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 25); const rect = e.getBoundingClientRect(); const sr = e.className && /sr-only/.test(e.className); e.blur(); const off = snap(); e.focus({ focusVisible: true }); return { sel, changed: on !== off, hidden: rect.width < 2 || rect.height < 2 || sr }; });
    if (!info) continue; total++;
    if (!info.changed && !info.hidden) fails.push(info.sel);
  }
  console.log(r, fails.length ? fails : 'ok'); bad += fails.length;
}
console.log('focusables checked:', total, 'without visible focus style:', bad);
await browser.close(); process.exit(bad ? 1 : 0);
