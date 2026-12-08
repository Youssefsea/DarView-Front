// Page weight + layout-shift + image-hygiene scan on the demo export (no network throttling).
import { launch } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3101';
const routes = ['/', '/properties/', '/properties/demo-1/', '/map/', '/login/'];
const { browser, ctx } = await launch(); 
for (const r of routes) {
  const page = await ctx.newPage(); let bytes = 0, reqs = 0, big = [];
  page.on('response', async (res) => { try { const b = (await res.body()).length; bytes += b; reqs++; if (b > 300000) big.push(res.url().split('/').slice(-1)[0].slice(0, 30) + ':' + Math.round(b / 1024) + 'kB'); } catch {} });
  await page.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  await page.goto(WEB + r, { waitUntil: 'load' }); await page.waitForTimeout(2500);
  // Leaflet injects its own tile <img>s with no dimensions and eager loading; they are the map
  // library's, not the app's, so they are excluded from both counts.
  const m = await page.evaluate(() => { const own = [...document.images].filter((i) => !/leaflet-tile/.test(i.className)); return { cls: +window.__cls.toFixed(3), imgs: own.length, noDim: own.filter((i) => !(i.getAttribute('width') && i.getAttribute('height')) && !/aspect|absolute|size-full|inset/.test(i.className + i.parentElement.className)).length, noLazy: own.filter((i) => i.loading !== 'lazy').length }; });
  console.log(r.padEnd(22), `${Math.round(bytes / 1024)}kB in ${reqs} reqs`, JSON.stringify(m), big.length ? 'big: ' + big.join(',') : '');
  await page.close();
}
await browser.close();
