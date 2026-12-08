// The admin page kept its tab, queue status, user search and user page in local state, so a reload
// or a shared link dropped all of it: /admin?tab=users opened the overview, ?status=REJECTED opened
// PENDING, and the pager never wrote its page into the address.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 1000 } });
const page = await ctx.newPage();
await login(page, 'admin@darview.local', 'Admin1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});

const tabState = () => page.evaluate(() => ({
  overview: document.querySelector('[data-testid=tab-overview]')?.getAttribute('aria-selected'),
  listings: document.querySelector('[data-testid=tab-listings]')?.getAttribute('aria-selected'),
  users: document.querySelector('[data-testid=tab-users]')?.getAttribute('aria-selected'),
  userList: !!document.querySelector('[data-testid=user-table],[data-testid=user-cards]'),
  queue: !!document.querySelector('[data-testid=admin-list]'),
  search: document.querySelector('#uq')?.value ?? null,
}));

// 1. A link that names the users tab opens the users tab.
await page.goto(`${WEB}/admin?tab=users`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
let s = await tabState();
check('a link to the users tab opens the users tab', s.users === 'true' && s.userList, JSON.stringify(s));

// 2. A link that names the rejected queue opens the rejected queue.
await page.goto(`${WEB}/admin?tab=listings&status=REJECTED`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const rejected = await page.evaluate(() => {
  const lists = [...document.querySelectorAll('[role=tablist]')];
  const queue = lists[lists.length - 1];
  const sel = queue?.querySelector('[role=tab][aria-selected=true]');
  return { selected: (sel?.textContent || '').trim(), count: queue?.querySelectorAll('[role=tab]').length ?? 0 };
});
check('a link to the rejected queue opens the rejected queue', /reject|مرفوض/i.test(rejected.selected), JSON.stringify(rejected));

// 3. A link that names a user search opens it with that search in the box.
await page.goto(`${WEB}/admin?tab=users&q=buyer`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
s = await tabState();
check('a link that names a user search opens with that search in the box', s.search === 'buyer', JSON.stringify(s.search));

// 4. Moving between tabs and statuses writes them into the address, so the next reload lands there.
await page.goto(`${WEB}/admin`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
await page.click('[data-testid=tab-users]');
await page.waitForTimeout(800);
const afterTab = await page.evaluate(() => window.location.search);
check('switching to the users tab writes it into the address', /tab=users/.test(afterTab), afterTab);

await page.goto(`${WEB}/admin?tab=listings`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const lists = [...document.querySelectorAll('[role=tablist]')];
  const queue = lists[lists.length - 1];
  const rejectedTab = [...queue.querySelectorAll('[role=tab]')].find((b) => /reject|مرفوض/i.test(b.textContent || ''));
  rejectedTab?.click();
});
await page.waitForTimeout(1200);
const afterStatus = await page.evaluate(() => window.location.search);
check('choosing a queue status writes it into the address', /status=REJECTED/.test(afterStatus), afterStatus);
await page.screenshot({ path: '/downloads/admin-url-state.png' });

await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
