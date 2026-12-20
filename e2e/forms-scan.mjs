// Needs the real backend (CORS allows :3000) and a production build: npx next start -p 3000. Checks client validation and double-submit.
import { launch } from './helpers.mjs';
const W = 'http://localhost:3000';
const { browser, ctx } = await launch(); const p = await ctx.newPage();
let reqs = []; p.on('request', r => { if (r.method() === 'POST' && /\/auth\//.test(r.url())) reqs.push(r.url().split('/api/v1')[1]); });
const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 100)));
const S = Date.now() % 1e7;
// 1. register: client validation with empty submit
await p.goto(W + '/register', { waitUntil: 'networkidle' });
await p.click('button[type=submit]'); await p.waitForTimeout(500);
console.log('empty submit: requests', reqs.length, '| errors shown', await p.locator('[role=alert], .text-red-600, [id$="-err"], p.text-xs').count());
// 2. weak password message
await p.fill('input[autocomplete=name]', 'Form Tester'); await p.fill('input[type=email]', `ft${S}@x.dev`); await p.fill('input[type=tel]', `+2010300${S % 1e5}`);
await p.fill('input[type=password]', '12345678'); await p.click('button[type=submit]'); await p.waitForTimeout(600);
console.log('weak pw requests', reqs.length, '| body', (await p.locator('form').innerText()).replace(/\s+/g, ' ').slice(0, 200));
// 3. valid + double click
reqs = [];
await p.fill('input[type=password]', 'Passw0rd1');
await p.dblclick('button[type=submit]'); await p.waitForTimeout(1500);
console.log('double-click register POSTs:', reqs.filter(x => x.includes('register')).length, '| url', p.url().replace(W, ''));
// 4. login wrong password message, double click
await ctx.clearCookies(); await p.goto(W + '/login', { waitUntil: 'networkidle' });
await p.fill('input[type=email]', `ft${S}@x.dev`); await p.fill('input[type=password]', 'WrongPass1'); reqs = [];
await p.dblclick('button[type=submit]'); await p.waitForTimeout(1200);
console.log('double-click login POSTs:', reqs.filter(x => x.includes('login')).length, '| msg', (await p.locator('form').innerText()).replace(/\s+/g, ' ').slice(0, 160));
console.log('page errors', errs.length, errs[0] || '');
await browser.close();
