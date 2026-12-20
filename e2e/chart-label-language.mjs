// The owner dashboard chart announced itself in English on the Arabic site, and dated itself in raw
// ISO: an Arabic page's screen reader read "Views: 30 days, 2026-11-08 to 2026-12-07. Totals: ...",
// and the axis and the per-day table printed 2026-11-08 while every other number on the page was
// formatted for the page's language.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const AR = /[\u0600-\u06FF]/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
await ctx.addCookies([{ name: 'dv_locale', value: 'ar', url: WEB }]);
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=chart]', { timeout: 20000 });
await page.waitForTimeout(1800);

const fig = page.locator('[data-testid=chart]');
const label = (await fig.locator('svg').getAttribute('aria-label')) || '';
check('the chart label is in the page language', AR.test(label) && !/Totals| days\b/.test(label), JSON.stringify(label.slice(0, 120)));

const ticks = await fig.locator('svg text').evaluateAll((ns) => ns.map((n) => (n.textContent || '').trim()).filter(Boolean));
const dates = ticks.filter((x) => ISO.test(x));
check('the axis dates are not raw ISO', dates.length === 0, JSON.stringify(dates));

const firstRow = await fig.locator('[data-testid=chart-data] tbody tr').first().evaluate((tr) => (tr.querySelector('th')?.textContent || '').trim());
check('the per-day table dates follow the page language', !!firstRow && !ISO.test(firstRow) && AR.test(firstRow), JSON.stringify(firstRow));

await page.screenshot({ path: '/downloads/chart-label-ar.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
