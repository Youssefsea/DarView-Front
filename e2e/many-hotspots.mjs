// usage: WEB=... API=... PID=<listing id with >=2 scenes> node e2e/many-hotspots.mjs  (real backend; creates then deletes hotspots)
import { launch, WEB } from './helpers.mjs';
const API = process.env.API || 'http://127.0.0.1:4000/api/v1'; const PID = process.env.PID;
const j = async (m, u, b, tok) => { const r = await fetch(API + u, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return r.status === 204 ? {} : r.json(); };
const { accessToken: tok } = await j('POST', '/auth/login', { email: 'owner@darview.local', password: 'Owner1234' });
const tour = (await j('GET', `/properties/${PID}/tour`)).tour;
// No tour, or a tour with one room, is a reason to skip this check - not to crash the sweep.
if (!tour || !tour.scenes || tour.scenes.length < 2) { console.log('SKIP no tour with two rooms to place hotspots in'); process.exit(0); }
const [s1, s2] = tour.scenes;
const have = s1.hotspots.length; const ids = [];
for (let i = have; i < 50; i++) { const r = await j('POST', `/tours/scenes/${s1.id}/hotspots`, { yaw: -3 + i * 0.12, pitch: ((i % 5) - 2) * 0.2, label: { en: 'Go ' + i, ar: 'اذهب ' + i }, targetSceneId: s2.id }, tok); ids.push(r.hotspot.id); }
const { browser, ctx } = await launch({ viewport: { width: 375, height: 740 }, touch: true }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
const t0 = Date.now(); await page.goto(WEB + `/tour/${PID}`); await page.waitForSelector('button[aria-label]', { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(4000);
const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, hs: document.querySelectorAll('[class*=will-change]').length, small: [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.right > 0 && r.left < 375 && (r.height < 32 || r.width < 32); }).length }));
const fps = await page.evaluate(() => new Promise(res => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
console.log('hotspots', 50, 'load+settle ms', Date.now() - t0, JSON.stringify(m), 'rAF fps (software GL)', fps, 'errors', errs.length);
await page.screenshot({ path: '/downloads/many-hotspots.png' }); await browser.close();
for (const id of ids) await j('DELETE', `/tours/hotspots/${id}`, null, tok);
console.log('cleaned', ids.length);
