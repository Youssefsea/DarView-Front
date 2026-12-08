// The map's zoom buttons and the tour viewer's region are announced in English on the Arabic site:
// Leaflet's default control titles ("Zoom in" / "Zoom out") and a hardcoded "360° panorama".
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const AR = /[\u0600-\u06FF]/;
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const owner = await j(await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) }));
const mine = owner.accessToken ? await j(await fetch(API + '/properties/mine?limit=20', { headers: { Authorization: 'Bearer ' + owner.accessToken } })) : { data: [] };
const withTour = (mine.data || []).find((p) => p.hasTour && p.status === 'APPROVED') || (mine.data || []).find((p) => p.hasTour);

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();

await page.goto(WEB + '/map', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
const zoom = await page.evaluate(() => [...document.querySelectorAll('.leaflet-control-zoom a')].map((a) => ({ label: a.getAttribute('aria-label'), title: a.getAttribute('title') })));
check('the zoom buttons exist', zoom.length === 2, JSON.stringify(zoom));
check('the zoom buttons are named in the page language', zoom.length === 2 && zoom.every((z) => AR.test(z.label || '') && AR.test(z.title || '')), JSON.stringify(zoom));
await page.screenshot({ path: '/downloads/map-zoom-labels-ar.png' });

if (withTour) {
  // The public tour payload only answers for an APPROVED listing. The owner's only tour can be a
  // DRAFT left behind by another suite, and then this page says "no tour" and the label check has
  // nothing to read - a failure of the suite's data assumption, not of the product. The editor
  // payload (?preview=1) answers in any status, which is what a reviewer uses anyway.
  const tourUrl = withTour.status === 'APPROVED' ? `${WEB}/tour/${withTour.id}` : `${WEB}/tour/${withTour.id}?preview=1`;
  // The editor payload needs the owner's session, so sign in before opening a non-approved tour.
  if (withTour.status !== 'APPROVED') { await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(1500); }
  await page.goto(tourUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
  const pano = await page.evaluate(() => { const el = document.querySelector('[data-testid=pano-viewer]'); return el?.getAttribute('aria-label') || ''; });
  check('the panorama region is named in the page language', AR.test(pano), JSON.stringify(pano));
  await page.screenshot({ path: '/downloads/tour-pano-label-ar.png' });
}
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
