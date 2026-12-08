// The owner dashboard draws views and inquiries per day. A drawing is not readable without sight, and
// the chart's label used to be the two series names with no numbers at all; its top gridline was
// whatever the peak was, so the axis read 0, 2, 3; and a series at zero was drawn on the baseline,
// where it looked like the chart's border. This checks the numbers are reachable, the axis is round,
// and a zero series sits above the axis.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';

const tok = (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) })).json()).accessToken;
const stats = await (await fetch(`${API}/owner/stats`, { headers: { Authorization: 'Bearer ' + tok } })).json();
const days = stats.viewsByDay || [];
const totalViews = days.reduce((n, d) => n + d.views, 0);
const totalInquiries = days.reduce((n, d) => n + d.inquiries, 0);

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=chart]', { timeout: 15000 });
await page.waitForTimeout(1500);

const fig = page.locator('[data-testid=chart]');
const svgLabel = await fig.locator('svg').getAttribute('aria-label');
check('the chart label carries the totals, not just the series names', new RegExp(`\\b${totalViews}\\b`).test(svgLabel || '') && new RegExp(`\\b${totalInquiries}\\b`).test(svgLabel || ''), JSON.stringify(svgLabel));

const rows = await fig.locator('[data-testid=chart-data] tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('th,td')].map((c) => c.textContent.trim())));
check('a per-day table carries every day the chart draws', rows.length === days.length, `${rows.length} of ${days.length}`);
// The date cell is written in the page's language, so it is checked for being present rather than
// matched against the ISO date the API sends; the numbers are still matched day for day.
const wrong = rows.filter((r, i) => days[i] && (!r[0] || Number(r[1].replace(/[^0-9]/g, '')) !== days[i].views || Number(r[2].replace(/[^0-9]/g, '')) !== days[i].inquiries));
check('the table matches the API day for day', rows.length > 0 && wrong.length === 0, `${wrong.length} rows differ`);

const geo = await fig.locator('svg').evaluate((svg) => {
  const ticks = [...svg.querySelectorAll('[data-tick]')].map((n) => Number(n.getAttribute('data-tick')));
  const axis = svg.querySelector('[data-axis]');
  const inq = svg.querySelector('[data-series=inquiries]');
  const firstY = inq ? Number(inq.getAttribute('points').split(' ')[0].split(',')[1]) : null;
  return { ticks, axisY: axis ? Number(axis.getAttribute('y1')) : null, inqY: firstY };
});
const top = Math.max(...geo.ticks), mid = geo.ticks.find((v) => v > 0 && v < top);
check('the axis tops out at a round number with a clean middle tick', geo.ticks.length === 3 && top % 2 === 0 && mid === top / 2 && top >= Math.max(0, ...days.map((d) => d.views)), JSON.stringify(geo.ticks));
check('a series at zero sits above the axis instead of on it', geo.axisY !== null && geo.inqY !== null && geo.axisY - geo.inqY >= 4, `gap ${geo.axisY - geo.inqY}px`);
await fig.screenshot({ path: '/downloads/dashboard-chart-data.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
