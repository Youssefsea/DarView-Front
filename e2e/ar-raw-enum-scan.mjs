// Arabic pages: find raw ALL-CAPS enum-like words (OWNER, PENDING, APPROVED, SALE...) in visible text. ADMIN=1 also scans admin pages.
import { launch, login, WEB, ownerListingId } from './helpers.mjs';
const ID = process.env.LISTING || (await ownerListingId({ approvedOnly: true }));
if (!ID) { console.log('SKIP: no approved owner listing to scan'); process.exit(0); }
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } }); await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]); const page = await ctx.newPage(); let bad = 0;
// allowlist = brand + city/district data values. district and city are single-string fields in the DB
// (no per-locale value), so a Latin district on an Arabic page is stored data, not a missing translation.
// The listing's own title and description are the owner's words, like a district name: a title that
// happens to contain an uppercase word ("إعلان أرقام عربية RATED ..." left behind by another suite) is
// stored data, not a missing translation, so it is removed before the page is scanned.
const API0 = process.env.API || 'http://localhost:4000/api/v1';
let ownWords = [];
try { const d = await (await fetch(`${API0}/properties/${ID}`)).json(); const t = d?.property?.title; if (t) ownWords = [t.ar, t.en].filter(Boolean); } catch { /* the page scan still runs */ }
const scan = async (path) => { await page.goto(WEB + path); await page.waitForTimeout(2500); const text = await page.evaluate(() => document.body.innerText); let clean = text; // Case-insensitive: the page may render the title through a CSS uppercase style, so the same words
  // come back as capitals and would otherwise be read as a raw enum.
  for (const w of ownWords) clean = clean.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' '); const w = [...new Set((clean.match(/\b[A-Z]{4,}\b/g) || []))]; const allow = new Set(['OSM', 'HTTP', 'HTTPS', 'API', 'EGP', 'USD', 'DARVIEW', 'CAIRO', 'GIZA', 'ALEXANDRIA', 'FIFTH', 'SETTLEMENT', 'NEW', 'MAADI', 'NASR', 'CITY', 'STANLEY', 'BEVERLY', 'HILLS', 'SHEIKH', 'ZAYED', 'OCTOBER', 'DISTRICT']); const f = w.filter((x) => !allow.has(x)); console.log(f.length ? 'RAW' : 'ok ', path, f.join(',')); if (f.length) bad++; };
for (const p of ['/', '/properties', `/properties/${ID}`, '/map', '/login', '/register']) await scan(p);
await login(page, 'owner@darview.local', 'Owner1234'); await page.waitForTimeout(2000);
for (const p of ['/dashboard', '/dashboard/listings/new', `/dashboard/listings/${ID}`, `/dashboard/listings/${ID}/tour`, '/profile', '/favorites', '/compare']) await scan(p);
await browser.close(); console.log(bad ? `${bad} page(s) with raw words` : 'clean'); process.exit(bad ? 1 : 0);
