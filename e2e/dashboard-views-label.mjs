// The dashboard chart is labelled "Views, last 14 days" and draws the 30 days the API returns.
// A reader counting bars against the label would be wrong by half.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return {}; } };
const tok = (await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) })).json()).accessToken;
if (!tok) { console.log('SKIP owner login failed'); process.exit(0); }
const stats = await j(await fetch(API + '/owner/stats', { headers: { Authorization: 'Bearer ' + tok } }));
const days = stats.viewsByDay?.length ?? 0;
check('the API returns 30 days of activity', days === 30, String(days));

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
const heading = await page.evaluate(() => {
  const p = [...document.querySelectorAll('p')].find((x) => /views/i.test(x.textContent || '') && /(day|يوم)/i.test(x.textContent || ''));
  return p ? p.textContent.trim() : '';
});
check('the chart heading names the same span it draws', new RegExp(String(days)).test(heading) && !/\b14\b/.test(heading), JSON.stringify(heading));
await page.screenshot({ path: '/downloads/dashboard-views-label.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
