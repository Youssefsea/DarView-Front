// Approximate WCAG AA text-contrast scan (solid backgrounds only; images/gradients are skipped).
// env AR=1 runs the scan in Arabic/RTL
import { launch } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3101';
const routes = ['/', '/properties/', '/properties/demo-1/', '/login/', '/register/', '/compare/'];
const { browser, ctx } = await launch(); const page = await ctx.newPage(); await page.emulateMedia({ reducedMotion: 'reduce' }); const agg = new Map();
for (const r of routes) {
  if (process.env.AR && !globalThis.__ar) { await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' }); await page.click('text=العربية', { timeout: 5000 }); globalThis.__ar = 1; } // AR=1 scans the Arabic/RTL UI
  await page.goto(WEB + r, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500);
  const res = await page.evaluate(() => {
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const n = walker.currentNode; if (!n.textContent.trim()) continue; const el = n.parentElement; if (!el || seen.has(el) || el.closest('.leaflet-control-attribution')) continue; // third-party map attribution seen.add(el);
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      const b = el.getBoundingClientRect(); if (b.width < 2 || b.height < 2) continue;
      let fg = parse(cs.color); if (!fg) continue;
      let bg = null, skip = false; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none') { skip = true; break; } const c = parse(s.backgroundColor); if (c && c.a > 0.95) { bg = c; break; } }
      if (skip) continue; if (!bg) bg = { r: 255, g: 255, b: 255, a: 1 };
      let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; 
      const a = fg.a * op; const f2 = { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a) };
      const L1 = lum(f2), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700; const large = size >= 24 || (size >= 18.66 && bold);
      if (ratio < (large ? 3 : 4.5)) out.push({ t: n.textContent.trim().slice(0, 30), ratio: +ratio.toFixed(2), size, cls: String(el.className).slice(0, 50), fg: cs.color, bg: `rgb(${bg.r},${bg.g},${bg.b})` });
    }
    return out;
  });
  for (const x of res) { const k = `${x.cls}|${x.fg}|${x.bg}`; if (!agg.has(k)) agg.set(k, { ...x, pages: new Set() }); agg.get(k).pages.add(r); }
  console.log(r, res.length, 'low-contrast text nodes');
}
console.log('\nunique failing style combos:', agg.size);
for (const v of agg.values()) console.log(v.ratio, `${v.size}px`, JSON.stringify(v.t), v.cls, v.fg, 'on', v.bg, [...v.pages].join(','));
await browser.close(); process.exit(agg.size ? 1 : 0);
