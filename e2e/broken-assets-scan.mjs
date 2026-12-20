// usage: WEB=http://localhost:3000 node e2e/broken-assets-scan.mjs  (real backend). Reports failed requests (>=400, excluding expected 401 before login) and images that did not load.
import { launch, WEB } from './helpers.mjs';
const API = 'http://127.0.0.1:4000/api/v1';
const list = (await (await fetch(API + '/properties?limit=3')).json()).data; const ids = list.map((p) => p.id);
const routes = ['/', '/properties', '/map', ...ids.map((i) => '/properties/' + i), ...ids.map((i) => '/tour/' + i), '/compare?ids=' + ids.slice(0, 2).join(',')];
const { browser, ctx } = await launch(); const page = await ctx.newPage(); let bad = 0;
for (const r of routes) {
  const fails = []; const onr = (res) => { if (res.status() >= 400 && !(res.status() === 401 && /auth\/refresh|favorites|me/.test(res.url()))) fails.push(res.status() + ' ' + res.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 70)); };
  page.on('response', onr); await page.goto(WEB + r); await page.waitForTimeout(r.startsWith('/tour') || r === '/map' ? 5000 : 2500);
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); }); await page.waitForTimeout(1500);
  // Lazy images inside a scrolled panel (the map's list) never load from a window scroll, so bring
  // each one into view before calling it broken - otherwise an unloaded photo reads as a 404.
  await page.evaluate(async () => { for (const img of document.images) { if (img.complete && img.naturalWidth > 0) continue; img.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 100)); } }); await page.waitForTimeout(1200);
  const broken = await page.evaluate(() => [...document.images].filter((i) => i.src && !(i.complete && i.naturalWidth > 0)).map((i) => i.src.replace(/^https?:\/\/[^/]+/, '').slice(0, 60)));
  page.off('response', onr); const flag = fails.length || broken.length; if (flag) bad++;
  console.log(flag ? 'FAIL' : 'ok  ', r.slice(0, 50), fails.length ? 'requests:' + JSON.stringify([...new Set(fails)].slice(0, 4)) : '', broken.length ? 'brokenImgs:' + broken.length + ' ' + JSON.stringify(broken.slice(0, 2)) : '');
}
console.log('routes with findings:', bad, 'of', routes.length); await browser.close();
