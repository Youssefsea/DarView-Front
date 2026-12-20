// Review modal: every focusable control shows a visible focus style. Needs >=1 PENDING listing; does not approve/reject.
import { launch, WEB } from './helpers.mjs';
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage(); let fail = 0; const ok = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fail++; };
await page.goto(WEB + '/login'); await page.fill('input[type=email]', 'admin@darview.local'); await page.fill('input[type=password]', 'Admin1234'); await page.click('button[type=submit]'); await page.waitForTimeout(2500);
await page.goto(WEB + '/admin'); await page.waitForTimeout(2000); await page.locator('[role=tab]').nth(1).click(); await page.waitForTimeout(2000);
const opener = page.locator('[data-testid=admin-list] button').first(); await opener.focus(); await opener.press('Enter'); await page.waitForTimeout(1200);
const seen = new Set(); const bad = [];
for (let i = 0; i < 20; i++) { await page.keyboard.press('Tab'); const r = await page.evaluate(() => { const e = document.activeElement; if (!e || !document.querySelector('[role=dialog]')?.contains(e)) return null; const c = getComputedStyle(e); const vis = (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || (c.boxShadow && c.boxShadow !== 'none'); return { k: e.tagName + ':' + (e.getAttribute('data-testid') || e.getAttribute('aria-label') || e.id || e.textContent.trim().slice(0, 20) || e.type) + '#' + [...document.querySelectorAll('[role=dialog] *')].indexOf(e), vis: !!vis }; }); if (!r) continue; if (seen.has(r.k)) break; seen.add(r.k); if (!r.vis) bad.push(r.k); }
console.log('focusables:', [...seen].join(' | '));
ok(`all ${seen.size} dialog focusables have a visible focus style${bad.length ? ' (missing: ' + bad.join(', ') + ')' : ''}`, seen.size > 0 && bad.length === 0);
await browser.close(); process.exit(fail ? 1 : 0);
