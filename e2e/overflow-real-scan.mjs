// Horizontal overflow on the real stack: public pages + every approved listing's detail/tour page, 320/375 px, en + ar.
import { launch } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3000'; const API = process.env.API || 'http://localhost:4000/api/v1';
const ids = (await (await fetch(`${API}/properties?limit=${process.env.N || 8}`)).json()).data.map((p) => p.id);
const routes = ['/', '/properties', '/map', '/compare', '/login', '/register', ...ids.flatMap((i) => [`/properties/${i}`, `/tour/${i}`])];
const { browser, ctx } = await launch({ touch: true }); const page = await ctx.newPage(); let bad = 0, n = 0;
for (const loc of ['en', 'ar']) { await ctx.addCookies([{ name: 'dv_locale', value: loc, url: WEB }]);
  for (const w of [320, 375]) { await page.setViewportSize({ width: w, height: 700 });
    for (const r of routes) { await page.goto(WEB + r, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(900); const sw = await page.evaluate(() => document.documentElement.scrollWidth); n++; if (sw > w) { bad++; console.log('OVERFLOW', loc, w, r, sw); } } } }
await browser.close(); console.log(`${n} page checks, ${bad} overflow`); process.exit(bad ? 1 : 0);
