// Profile page at 320/375 px, en and ar: no overflow, every input has an accessible name, controls >=40px high.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
for (const loc of ['en', 'ar']) for (const w of [320, 375]) {
  const { browser, ctx } = await launch({ viewport: { width: w, height: 760 }, touch: true }); const page = await ctx.newPage();
  if (loc === 'ar') await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
  await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2500); await page.goto(WEB + '/profile'); await page.waitForSelector('input', { timeout: 15000 }); await page.waitForTimeout(800);
  const r = await page.evaluate(() => { const main = document.querySelector('main') || document; const ctl = [...main.querySelectorAll('input:not([type=hidden]),select,textarea,button')].filter((e) => e.offsetParent !== null); return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, unnamed: ctl.filter((e) => e.tagName !== 'BUTTON' && !(e.getAttribute('aria-label') || (e.labels && e.labels.length))).map((e) => e.name || e.id || e.type), short: ctl.filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.tagName + ':' + (e.textContent || e.name || '').trim().slice(0, 14)) }; });
  ok(`${loc} ${w}: overflow ${r.sw}/${r.cw}, unnamed [${r.unnamed}], short [${r.short}]`, r.sw <= r.cw && r.unnamed.length === 0 && r.short.length === 0);
  const line = await page.evaluate(() => [...document.querySelectorAll('main p')].map((p) => p.textContent).find((x) => x.includes('@')) || '');
  ok(`${loc} ${w}: role label is translated ("${line.slice(0, 60)}")`, loc === 'ar' ? !/OWNER|BUYER|ADMIN/.test(line) : /Owner|Buyer|Admin/.test(line));
  await page.screenshot({ path: `/downloads/profile-${loc}-${w}.png`, fullPage: true }); await browser.close();
}
process.exit(fail ? 1 : 0);
