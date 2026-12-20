// The map keeps its purpose filter in the address, but not the place you are looking at. Pan to
// Maadi, open a listing, press back, and the map is somewhere else again; the same link sent to a
// friend opens on the whole country. This pans and zooms the map, expects the address to carry the
// view, then opens that address fresh and expects the homes asked for to be the same area.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
// Every bbox the page asks the API for, so the view a link opens can be compared with the one it was copied from.
const boxes = [];
const watch = (p, into) => p.on('request', (r) => { const u = r.url(); if (!u.includes('/properties?') || !u.includes('bbox=')) return; into.push(new URL(u).searchParams.get('bbox')); });
watch(page, boxes);

await page.goto(`${WEB}/map`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=map].leaflet-container, .leaflet-container', { timeout: 20000 });
await page.waitForTimeout(2500);
const first = boxes[boxes.length - 1];
check('the map asks for the homes in its viewport', !!first, JSON.stringify(first));

// Move somewhere specific and closer: zoom in twice through the control the page itself offers.
await page.click('.leaflet-control-zoom-in');
await page.waitForTimeout(400);
await page.click('.leaflet-control-zoom-in');
await page.waitForTimeout(1800);
const moved = boxes[boxes.length - 1];
check('zooming asks again for the smaller area', !!moved && moved !== first, `${JSON.stringify(first)} -> ${JSON.stringify(moved)}`);

const search = new URL(page.url()).search;
const params = new URLSearchParams(search);
check('the address carries the view after moving', params.get('c') != null && params.get('z') != null, search || '(no query)');

// The link the address holds, opened from scratch, must ask for the same area.
const shared = page.url();
const other = await ctx.newPage();
const boxes2 = [];
watch(other, boxes2);
await other.goto(shared, { waitUntil: 'domcontentloaded' });
await other.waitForSelector('[data-testid=map].leaflet-container, .leaflet-container', { timeout: 20000 });
// The viewport request comes from the map's first moveend, after the lazy chunk and the tiles load.
for (let i = 0; i < 20 && boxes2.length === 0; i++) await other.waitForTimeout(500);
await other.waitForTimeout(800);
const restored = boxes2[boxes2.length - 1];
check('opening that address asks for the same area', !!restored && restored === moved, `${JSON.stringify(moved)} vs ${JSON.stringify(restored)}`);

await other.screenshot({ path: '/downloads/map-view-url.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
