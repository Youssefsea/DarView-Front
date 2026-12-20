// A listing form is typed for minutes and saved once. Leaving the page used to drop the typing with
// no warning: no indicator, no browser prompt. This checks the form says "Unsaved changes" while a
// field differs from what is saved, and stops saying it once the draft is saved.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForTimeout(2200);
await page.goto(`${WEB}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.click('[data-testid=new-listing]');
await page.waitForTimeout(2000);
const clean = await page.locator('[data-testid=form-unsaved]').count();
check('a fresh form shows no unsaved warning', clean === 0, String(clean));

await page.fill('#f-Title', 'Half typed listing');
await page.waitForTimeout(500);
const typed = await page.locator('[data-testid=form-unsaved]').count();
check('typing a title says the change is unsaved', typed === 1, String(typed));
await page.screenshot({ path: '/downloads/listing-form-unsaved.png' });

// Filling the rest and saving clears it, and lands on the new listing's page.
await page.fill('#f-Description', 'A description long enough to pass the form validation rule.');
await page.fill('#f-Price\\ \\(EGP\\)', '1500000');
await page.fill('#f-Area\\ \\(m²\\)', '100');
await page.fill('#f-Address', '12 Form Street');
await page.fill('#f-District', 'Maadi');
await page.click('[data-testid=save-listing]');
await page.waitForURL(/\/dashboard\/listings\/[0-9a-f-]{36}/, { timeout: 15000 });
await page.waitForTimeout(2000);
const afterSave = await page.locator('[data-testid=form-unsaved]').count();
check('saving clears the warning', afterSave === 0, String(afterSave));
const id = page.url().match(/listings\/([0-9a-f-]{36})/)?.[1];
await browser.close();
if (id) {
  const tok = (await (await fetch(`${process.env.API || 'http://localhost:4000/api/v1'}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'owner@darview.local', password: 'Owner1234' }) })).json()).accessToken;
  await fetch(`${process.env.API || 'http://localhost:4000/api/v1'}/properties/${id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } });
}
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
