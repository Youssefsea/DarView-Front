// The map's only "filter" is the viewport it is showing. Panning to an area with no listings
// used to show the search page's "No homes match these filters." with no hint and no way out.
// It must say the area is empty, tell the visitor to move or zoom, and offer the list view.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();

async function panToEmptyArea() {
  await page.goto(WEB + '/map', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.leaflet-container', { timeout: 15000 });
  await page.waitForTimeout(3000);
  const start = await page.evaluate(() => ({ count: document.querySelector('[aria-live=polite]')?.textContent ?? null, empty: !!document.querySelector('[data-testid=empty-state]') }));
  const box = await page.locator('.leaflet-container').boundingBox();
  if (box) {
    // Drag the map far west, well past the Cairo listings, in several passes.
    for (let i = 0; i < 10; i++) {
      const y = box.y + box.height * 0.5;
      await page.mouse.move(box.x + box.width * 0.25, y);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.25 + 560, y, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(450);
    }
  }
  await page.waitForTimeout(2500);
  const empty = await page.evaluate(() => {
    const es = document.querySelector('[data-testid=empty-state]');
    return { present: !!es, text: (es?.textContent || '').replace(/\s+/g, ' ').trim(), link: es ? !!es.querySelector('a[href="/properties"]') : false, count: document.querySelector('[aria-live=polite]')?.textContent ?? null };
  });
  return { start, empty };
}

const en = await panToEmptyArea();
check('the default viewport shows homes', !en.start.empty && /[1-9]/.test(en.start.count ?? ''), JSON.stringify(en.start));
check('an empty viewport shows an empty state', en.empty.present, JSON.stringify(en.empty));
check('it says the area has no homes', /map area|area/i.test(en.empty.text), JSON.stringify(en.empty.text));
check('it does not blame filters', !/filter|مرشح/i.test(en.empty.text), JSON.stringify(en.empty.text));
check('it says to move or zoom the map', /zoom|move|صغّر|حرّك/i.test(en.empty.text), JSON.stringify(en.empty.text));
check('it offers the list view', en.empty.link, JSON.stringify(en.empty.text));
await page.screenshot({ path: '/downloads/map-empty-en.png' });

// Same viewport in Arabic: the empty state must be Arabic too, not the English fallback.
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const ar = await panToEmptyArea();
check('arabic empty viewport is still empty', ar.empty.present, JSON.stringify(ar.empty));
check('arabic empty state is in Arabic', /المنطقة/.test(ar.empty.text) && /(صغّر|حرّك)/.test(ar.empty.text), JSON.stringify(ar.empty.text));
check('arabic empty state keeps the list link', ar.empty.link, JSON.stringify(ar.empty.text));
await page.screenshot({ path: '/downloads/map-empty-ar.png' });

await browser.close();
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
