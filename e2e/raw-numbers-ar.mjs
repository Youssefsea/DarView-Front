// The Arabic site formats most numbers for the page, but a few kept printing raw ones: a listing's
// bedroom and bathroom counts and its floor, the compare table's bed and bath rows, the editor's
// photo counter and panorama count, the bedrooms filter's options and the review form's rating
// options all wrote Latin digits on an otherwise Arabic page.
import { launch, login, WEB, ownerListingId } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const AR_DIGIT = /[\u0660-\u0669]/;
const LATIN_DIGIT = /[0-9]/;
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };

// A reviewer account that has not rated this home, so the review form is on the page.
const reviewer = { name: 'Raw Check', email: 'rawcheck@darview.local', phone: '+201000007771', password: 'RawCheck1234', role: 'BUYER' };
const post = (path, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
if (!(await post('/auth/login', { email: reviewer.email, password: reviewer.password })).ok) await post('/auth/register', reviewer);

const approved = await ownerListingId({ approvedOnly: true });
if (!approved) { console.log('SKIP no approved owner listing'); process.exit(0); }
const list = await j(await fetch(`${API}/properties?limit=6`));
const other = (list.data || []).map((p) => p.id).find((id) => id !== approved);

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});

// 1. A listing's spec line: bedrooms and bathrooms sit beside an area that is already in Arabic digits.
await page.goto(`${WEB}/properties/${approved}`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('article dl', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);
const spec = await page.evaluate(() => [...document.querySelectorAll('article dl > div')].map((d) => ({ v: (d.querySelector('dd')?.textContent || '').trim(), l: (d.querySelector('dt')?.textContent || '').trim() })));
check('the listing spec line has three values', spec.length === 3, JSON.stringify(spec));
const specLatin = spec.filter((s) => LATIN_DIGIT.test(s.v));
check('the listing spec line writes every value in the page digits', spec.length === 3 && specLatin.length === 0, JSON.stringify(specLatin));
check('the area still reads in the page digits', spec.some((s) => AR_DIGIT.test(s.v)), JSON.stringify(spec.map((s) => s.v)));

// 2. The compare table's bed and bath rows.
if (other) {
  await page.goto(`${WEB}/compare?ids=${approved},${other}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid=compare-table]', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const rows = await page.evaluate(() => {
    const out = {};
    for (const tr of document.querySelectorAll('[data-testid=compare-table] tbody tr')) {
      const label = (tr.querySelector('th')?.textContent || '').trim();
      out[label] = [...tr.querySelectorAll('td')].map((td) => (td.textContent || '').trim());
    }
    return out;
  });
  const beds = rows['غرف النوم'] || rows['Bedrooms'] || null;
  const baths = rows['الحمامات'] || rows['Bathrooms'] || null;
  check('the compare table shows the bed and bath rows', !!beds && !!baths, JSON.stringify(Object.keys(rows)));
  check('the compare table writes bed and bath counts in the page digits', !!beds && !!baths && [...beds, ...baths].every((c) => !LATIN_DIGIT.test(c)), JSON.stringify({ beds, baths }));
}

// 3. The bedrooms filter's options ("3+" on an Arabic page).
await page.goto(`${WEB}/properties`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('select', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);
const bedOptions = await page.evaluate(() => {
  const s = [...document.querySelectorAll('select')].find((x) => [...x.options].some((o) => /\+$/.test(o.textContent || '')));
  return s ? [...s.options].map((o) => (o.textContent || '').trim()) : null;
});
check('the bedrooms filter offers counts', !!bedOptions, JSON.stringify(bedOptions));
check('the bedrooms filter writes its counts in the page digits', !!bedOptions && bedOptions.filter((o) => /\+$/.test(o)).every((o) => !LATIN_DIGIT.test(o)), JSON.stringify(bedOptions));

// 4. The review form's rating options, seen by an account that has not reviewed this home.
await login(page, 'rawcheck@darview.local', 'RawCheck1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
const form = await page.goto(`${WEB}/properties/${approved}`, { waitUntil: 'domcontentloaded' }).then(() => page.waitForSelector('[data-testid=review-rating]', { timeout: 8000 }).catch(() => null));
if (form) {
  const ratings = await page.evaluate(() => [...(document.querySelector('[data-testid=review-rating]')?.options || [])].map((o) => (o.textContent || '').trim()));
  check('the rating options write their scores in the page digits', ratings.length > 0 && ratings.every((r) => !LATIN_DIGIT.test(r)), JSON.stringify(ratings));
} else {
  console.log('SKIP no review form on this listing for this account');
}

// 5. The editor's photo counter and panorama count.
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/dashboard/listings/${approved}`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=photo-count]', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1500);
const media = await page.evaluate(() => ({
  photos: (document.querySelector('[data-testid=photo-count]')?.textContent || '').trim(),
  panos: [...document.querySelectorAll('section p')].map((x) => (x.textContent || '').trim()).find((t) => /بانوراما/.test(t) && t.length < 40) || '',
}));
check('the editor counts photos in the page digits', !!media.photos && !LATIN_DIGIT.test(media.photos), JSON.stringify(media.photos));
check('the editor counts panoramas in the page digits', !!media.panos && !LATIN_DIGIT.test(media.panos), JSON.stringify(media.panos.slice(0, 60)));

await page.screenshot({ path: '/downloads/raw-numbers-ar.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
