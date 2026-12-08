// A11y + keyboard-focus scan of signed-in demo pages (owner dashboard, tour editor, listing form, favorites, profile, admin).
import { launch } from './helpers.mjs';
const WEB = process.env.WEB || 'http://localhost:3101';
const { browser, ctx } = await launch(); const page = await ctx.newPage(); await page.emulateMedia({ reducedMotion: 'reduce' }); let bad = 0;
const scan = () => page.evaluate(() => {
  const name = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || el.textContent || '').trim(); const out = [];
  document.querySelectorAll('button,[role=button],a[href]').forEach((b) => { if (!name(b) && !b.querySelector('img[alt]:not([alt=""])')) out.push('unnamed:' + b.outerHTML.slice(0, 90)); });
  document.querySelectorAll('img:not([alt])').forEach((i) => out.push('img-no-alt:' + (i.getAttribute('src') || '').slice(0, 50)));
  document.querySelectorAll('input:not([type=hidden]):not([hidden]),select,textarea').forEach((i) => { const id = i.id; if (!name(i) && !(id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) && !i.closest('label') && !i.getAttribute('placeholder')) out.push('unlabeled:' + i.outerHTML.slice(0, 90)); });
  if (!document.querySelector('h1')) out.push('no-h1');
  return out;
});
const focusScan = async () => { const fails = []; const n = await page.evaluate(() => document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea').length);
  await page.evaluate(() => document.body.focus());
  for (let i = 0; i < Math.min(n, 50); i++) { await page.keyboard.press('Tab'); const f = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const snap = () => { const s = getComputedStyle(e); return [s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 ? s.outlineColor : '', s.boxShadow, s.borderColor, s.color, s.backgroundColor, s.textDecorationLine].join('|'); }; const on = snap(); const r = e.getBoundingClientRect(); const hid = r.width < 2 || r.height < 2 || /sr-only/.test(e.className); e.blur(); const off = snap(); e.focus({ focusVisible: true }); return { sel: e.tagName + '.' + String(e.className).slice(0, 40) + ' ' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20), changed: on !== off, hid }; }); if (f && !f.changed && !f.hid) fails.push(f.sel); } return fails; };
const visit = async (path, label) => { await page.goto(WEB + path, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500); const a = await scan(); const f = await focusScan(); const all = [...a, ...f.map((x) => 'no-focus-style:' + x)]; console.log(label.padEnd(18), all.length ? all : 'ok'); bad += all.length; };
await page.goto(WEB + '/login/', { waitUntil: 'domcontentloaded' }); await page.waitForSelector('[data-testid=demo-login]'); await page.click('text=Owner'); await page.waitForURL(/dashboard/);
await visit('/dashboard/', 'owner dashboard'); await visit('/dashboard/listings/new/', 'new listing'); await visit('/dashboard/listings/demo-1/', 'edit listing'); await visit('/dashboard/listings/demo-1/tour/', 'tour editor'); await visit('/profile/', 'profile');
await page.click('text=Sign out'); await page.goto(WEB + '/login/', { waitUntil: 'domcontentloaded' }); await page.waitForSelector('[data-testid=demo-login]'); await page.click('text=Admin'); await page.waitForURL(/admin/);
await visit('/admin/', 'admin');
await page.click('text=Sign out'); await page.goto(WEB + '/login/', { waitUntil: 'domcontentloaded' }); await page.waitForSelector('[data-testid=demo-login]'); await page.click('text=Buyer'); await page.waitForSelector('text=Sign out');
await visit('/favorites/', 'favorites');
console.log('issues:', bad); await browser.close(); process.exit(bad ? 1 : 0);
