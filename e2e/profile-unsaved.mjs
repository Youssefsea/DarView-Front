// The profile form is typed and saved once, like the listing form and the tour editor, and both of those
// say "Unsaved changes" while they differ from what is saved. The profile did not: a new name or bio
// could go with one click on the nav and nothing warned.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2500);
await page.goto(WEB + '/profile', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('form', { timeout: 20000 });
await page.waitForTimeout(1200);

const warning = async () => { const el = page.locator('[data-testid=profile-unsaved]'); return (await el.count()) ? (await el.first().innerText({ timeout: 1500 }).catch(() => '')).trim() : ''; };
const clean = await warning();
check('a profile that matches what is saved shows no warning', clean === '', JSON.stringify(clean));

const nameInput = page.locator('form input').first();
const before = await nameInput.inputValue();
await nameInput.fill(before + ' ');
await page.waitForTimeout(600);
const shown = await warning();
check('typing a new name says the changes are unsaved', /unsaved|غير محفوظة/i.test(shown), JSON.stringify(shown));

// Saving puts it back to a saved state, so the warning goes away.
await page.locator('form button').first().click({ timeout: 8000 }).catch((e) => console.log('submit click failed:', String(e.message).split('\n')[0]));
await page.waitForTimeout(2000);
const after = await warning();
check('saving clears the warning', after === '', JSON.stringify(after));

// Leave the profile as it was.
await nameInput.fill(before);
await page.waitForTimeout(400);
await page.locator('form button').first().click({ timeout: 8000 }).catch(() => {});
await page.waitForTimeout(1500);

await page.screenshot({ path: '/downloads/profile-unsaved.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
