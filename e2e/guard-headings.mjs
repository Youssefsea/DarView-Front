// A page you are not allowed to see, and a page that needs a sign-in, are pages like any other: they
// need a heading to orient a screen reader, and the "not allowed" one needs a way forward instead of
// being a dead end. Both rendered as a bare paragraph with no heading, and the not-allowed screen had
// nothing to click.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();

// Signed out: a page behind the guard.
await page.goto(`${WEB}/favorites`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const out = await page.evaluate(() => ({
  h1: (document.querySelector('h1')?.textContent || '').trim(),
  // r115 gives every sign-in link a return address, so match the path, not the bare href.
  loginLink: !!document.querySelector('a[href^="/login"]'),
  text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 120),
}));
check('a page that needs a sign-in has a heading', !!out.h1, JSON.stringify(out));
check('it still offers the sign-in link', out.loginLink, JSON.stringify(out.text));

// Signed in as an owner, opening an admin page.
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/admin`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const denied = await page.evaluate(() => {
  const h1 = document.querySelector('h1');
  const links = [...document.querySelectorAll('main a[href], main button, [role=main] a[href]')].map((a) => a.getAttribute('href') || 'button');
  return { h1: (h1?.textContent || '').trim(), links, text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 140) };
});
check('a page you are not allowed to see has a heading', !!denied.h1, JSON.stringify(denied));
const way = denied.links.filter((h) => h && !h.startsWith('/login') && h !== '/register');
check('the not-allowed page is not a dead end', way.length > 0, JSON.stringify(denied.links));

await page.screenshot({ path: '/downloads/guard-headings.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
