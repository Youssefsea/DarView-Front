// Detects horizontal overflow at phone widths (LTR and RTL) on demo-export routes.
import { launch } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3101';
const routes = ['/', '/properties/', '/properties/demo-1/', '/map/', '/compare/', '/login/', '/register/', '/favorites/'];
let bad = 0;
for (const w of (process.env.WIDTHS || "320,375").split(",").map(Number)) {
  const { browser, ctx } = await launch({ viewport: { width: w, height: 800 }, touch: true });
  const page = await ctx.newPage();
  for (const lang of ['en', 'ar']) {
    for (const r of routes) {
      await page.goto(WEB + r, { waitUntil: 'domcontentloaded' }); console.log('visit', w, lang, r); 
      if (lang === 'ar') { await page.click('text=العربية', { timeout: 3000 }).catch(() => {}); }
      await page.waitForTimeout(500);
      const o = await page.evaluate(() => { const d = document.documentElement; const wide = []; document.querySelectorAll('body *').forEach((e) => { const b = e.getBoundingClientRect(); if (b.width > 0 && (b.right > innerWidth + 1 || b.left < -1) && !e.closest('[class*=overflow]') && wide.length < 3) wide.push(e.tagName + '.' + String(e.className).slice(0, 40)); }); return { sw: d.scrollWidth, iw: innerWidth, wide }; });
      if (o.sw > o.iw) { bad++; console.log(`OVERFLOW w=${w} ${lang} ${r} scrollWidth=${o.sw}`, o.wide); }
    }
  }
  await browser.close();
}
console.log('overflow pages:', bad); process.exit(bad ? 1 : 0);
