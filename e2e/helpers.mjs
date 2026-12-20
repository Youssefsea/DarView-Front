import { chromium } from 'playwright-core';
export const WEB = process.env.WEB || 'http://localhost:3000';
export async function launch(opts = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1440, height: 900 }, locale: 'en-US', hasTouch: !!opts.touch, isMobile: !!opts.touch, deviceScaleFactor: 1 });
  return { browser, ctx };
}
export async function login(page, email, password = 'Password1') {
  await page.goto(WEB + '/login'); await page.fill('input[type=email]', email); await page.fill('input[type=password]', password); await page.click('button[type=submit]');
}

/** First listing owned by the seeded owner, resolved live so scans never point at a deleted id.
 *  opts.needsTour    only listings that already have a 360 tour
 *  opts.approvedOnly only APPROVED listings (needed for public /properties/:id and /tour/:id)
 *  opts.minPhotos    only listings with at least this many gallery photos
 *  Returns null when nothing matches (callers should print SKIP, not fail). */
export async function ownerListingId({ needsTour = false, approvedOnly = false, minPhotos = 0 } = {}) {
  const API = process.env.API || 'http://localhost:4000/api/v1';
  try {
    const r = await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) });
    if (!r.ok) return null;
    const { accessToken } = await r.json();
    const m = await fetch(API + '/properties/mine?limit=20', { headers: { Authorization: 'Bearer ' + accessToken } });
    if (!m.ok) return null;
    const j = await m.json();
    const fits = (j.data || []).filter((p) => (!approvedOnly || p.status === 'APPROVED') && (!needsTour || p.hasTour));
    if (!minPhotos) return fits[0]?.id || null;
    // The list projection carries no photo count, so ask each candidate's own record. Tests that
    // need several photos used to take the first listing and fail when it had one.
    for (const p of fits.slice(0, 8)) {
      const d = await fetch(API + '/properties/' + p.id, { headers: { Authorization: 'Bearer ' + accessToken } });
      if (!d.ok) continue;
      const det = await d.json();
      if ((det?.property?.images?.length || 0) >= minPhotos) return p.id;
    }
    return null;
  } catch { return null; }
}
