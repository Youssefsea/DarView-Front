// Lightweight a11y scan of the demo export: unnamed buttons/links, images without alt, unlabeled inputs, missing lang/title/h1.
// env AR=1 runs the scan in Arabic/RTL
import { launch } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3101';
const routes = ['/', '/properties/', '/properties/demo-1/', '/map/', '/compare/', '/login/', '/register/', '/tour/demo-1/'];
const { browser, ctx } = await launch(); const page = await ctx.newPage(); let bad = 0;
for (const r of routes) {
  if (process.env.AR && !globalThis.__ar) { await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' }); await page.click('text=العربية', { timeout: 5000 }); globalThis.__ar = 1; } // AR=1 scans the Arabic/RTL UI
  await page.goto(WEB + r); await page.waitForTimeout(1500);
  const res = await page.evaluate(() => {
    const name = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || el.textContent || '').trim();
    const out = [];
    document.querySelectorAll('button, [role=button]').forEach((b) => { if (!name(b) && !b.querySelector('img[alt]:not([alt=""])')) out.push('button:' + b.outerHTML.slice(0, 80)); });
    document.querySelectorAll('a[href]').forEach((a) => { if (!name(a) && !a.querySelector('img[alt]:not([alt=""])')) out.push('link:' + a.outerHTML.slice(0, 80)); });
    document.querySelectorAll('img').forEach((i) => { if (!i.hasAttribute('alt')) out.push('img-no-alt:' + (i.getAttribute('src') || '').slice(0, 60)); });
    document.querySelectorAll('input:not([type=hidden]), select, textarea').forEach((i) => { const id = i.id; if (!name(i) && !(id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) && !i.closest('label') && !i.getAttribute('placeholder')) out.push('input-unlabeled:' + i.outerHTML.slice(0, 80)); });
    if (!document.documentElement.lang) out.push('no-html-lang');
    if (!document.title) out.push('no-title');
    if (!document.querySelector('h1')) out.push('no-h1');
    return out;
  });
  console.log(r, res.length ? res : 'ok'); bad += res.length;
}
await browser.close(); console.log('issues:', bad); process.exit(bad ? 1 : 0);
