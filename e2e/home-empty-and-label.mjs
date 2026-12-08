// Two things the home page says that the data does not back: the "newest homes" section is titled
// "Selected this week" although nothing is selected (it is the newest five), and with no approved
// homes at all the hero sits on a loading placeholder forever while the section tells the visitor to
// clear a filter - on a page that has no filters.
import { launch, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();

// A freshly approved listing lands at the top of that section, which is what "newest" means.
const live = await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#feat', { timeout: 20000 });
await page.waitForTimeout(1500);
const heading = (await page.locator('#feat').innerText().catch(() => '')).trim();
const sub = (await page.locator('#feat').locator('xpath=preceding-sibling::p[1]').innerText().catch(() => '')).trim();
const section = await page.locator('section[aria-labelledby=feat]').innerText().catch(() => '');
check('the newest-homes section does not claim a weekly selection', !/selected this week|مختارات هذا الأسبوع/i.test(heading + ' ' + sub), JSON.stringify({ heading, sub }));
check('the section still shows homes when they exist', (await page.locator('section[aria-labelledby=feat] a[href^="/properties/"]').count()) > 0, String(await page.locator('section[aria-labelledby=feat] a[href^="/properties/"]').count()));
await page.screenshot({ path: '/downloads/home-featured-label.png' });

// Now the empty case, with the API answering an empty list.
await page.route('**/api/v1/properties?**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], pagination: { page: 1, limit: 5, total: 0, totalPages: 0 } }) }));
await page.goto(WEB + '/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#feat', { timeout: 20000 });
await page.waitForTimeout(1800);
const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const heroSkeletons = await page.locator('section:first-of-type .skeleton').count();
check('an empty home page does not tell the visitor to clear a filter', !/match these filters|Widen the price range|تطابق|المرشحات/i.test(body), JSON.stringify(body.match(/[^.]*filters[^.]*\./gi)));
check('an empty home page says there are no homes yet', /no homes|لا توجد عقارات/i.test(body), JSON.stringify(body.slice(0, 160)));
check('the hero does not sit on a loading placeholder when nothing is listed', heroSkeletons === 0, String(heroSkeletons));
await page.screenshot({ path: '/downloads/home-empty.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
