// Authenticated a11y scan against the real stack (web :3000, API :4000), owner then admin. env AR=1 for Arabic.
// The listing routes use the owner's own first listing, read from the dashboard, so the scan never
// points at a stale hardcoded id (a deleted id renders an error page with no h1 and produced false alarms).
import { launch, login } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3000';
const scan = () => {
  const name = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || el.textContent || '').trim();
  const out = [];
  document.querySelectorAll('button, [role=button]').forEach((b) => { if (!name(b) && !b.querySelector('img[alt]:not([alt=""])')) out.push('button:' + b.outerHTML.slice(0, 80)); });
  document.querySelectorAll('a[href]').forEach((a) => { if (!name(a) && !a.querySelector('img[alt]:not([alt=""])')) out.push('link:' + a.outerHTML.slice(0, 80)); });
  document.querySelectorAll('img').forEach((i) => { if (!i.hasAttribute('alt')) out.push('img-no-alt:' + (i.getAttribute('src') || '').slice(0, 60)); });
  document.querySelectorAll('input:not([type=hidden]), select, textarea').forEach((i) => { if (i.hidden || i.closest('[hidden]')) return; const id = i.id; if (!name(i) && !(id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) && !i.closest('label') && !i.getAttribute('placeholder')) out.push('input-unlabeled:' + i.outerHTML.slice(0, 80)); });
  if (!document.documentElement.lang) out.push('no-html-lang');
  if (!document.title) out.push('no-title');
  if (!document.querySelector('h1')) out.push('no-h1');
  return out;
};
let bad = 0;
// Owner: resolve the listing routes from the dashboard instead of hardcoding an id.
{
  const { browser, ctx } = await launch({ viewport: { width: 375, height: 740 }, touch: true });
  if (process.env.AR) await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
  const page = await ctx.newPage(); await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2500);
  await page.goto(WEB + '/dashboard');
  await page.waitForSelector('a[href^="/dashboard/listings/"]', { timeout: 8000 }).catch(() => {});
  // Skip the "New listing" link: take the first real listing id (uuid) from the cards.
  const ids = await page.$$eval('a[href^="/dashboard/listings/"]', (as) => as.map((a) => a.getAttribute('href') || ''))
    .then((hs) => hs.map((h) => (h.match(/^\/dashboard\/listings\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/) || [])[1]).filter(Boolean))
    .catch(() => []);
  const id = ids[0] || null;
  const routes = ['/dashboard', '/dashboard/listings/new'];
  if (id) routes.push(`/dashboard/listings/${id}`, `/dashboard/listings/${id}/tour`);
  else console.log('SKIP owner listing routes: this owner has no listing on the dashboard');
  routes.push('/profile'); routes.push('/notifications');
  for (const r of routes) {
    await page.goto(WEB + r);
    // Client pages render their h1 only after data loads; give them time, then still report a real miss.
    await page.waitForSelector('h1', { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(600);
    const limited = await page.locator('body').innerText().then((x) => /too many requests/i.test(x)).catch(() => false);
    if (limited) { console.log('SKIP owner', r, 'rate limited by the API (not a page result)'); continue; }
    const res = await page.evaluate(scan);
    console.log('owner', r, res.length ? res : 'ok'); bad += res.length;
  }
  await browser.close();
}
// Admin
{
  const { browser, ctx } = await launch({ viewport: { width: 375, height: 740 }, touch: true });
  if (process.env.AR) await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
  const page = await ctx.newPage(); await login(page, 'admin@darview.local', 'Admin1234'); await page.waitForTimeout(2500);
  for (const r of ['/admin']) {
    await page.goto(WEB + r);
    await page.waitForSelector('h1', { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(600);
    const limited = await page.locator('body').innerText().then((x) => /too many requests/i.test(x)).catch(() => false);
    if (limited) { console.log('SKIP admin', r, 'rate limited by the API (not a page result)'); continue; }
    const res = await page.evaluate(scan);
    console.log('admin', r, res.length ? res : 'ok'); bad += res.length;
  }
  await browser.close();
}
console.log('issues:', bad); process.exit(bad ? 1 : 0);
