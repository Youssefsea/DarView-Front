// The listing form's district field must mirror the backend's 80-character cap.
// Never saves or changes server data: the invalid case must be blocked client side.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const { browser, ctx } = await launch();
const fillAny = async (page, ids, value) => {
  for (const id of ids) {
    const el = page.locator(`[id="${id}"]`);
    if (await el.count()) { await el.first().fill(value); return true; }
  }
  return false;
};
try {
  const page = await ctx.newPage();
  await login(page, 'owner@darview.local', 'Owner1234');
  await page.waitForTimeout(2000);
  const posts = [];
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/api/v1/properties')) posts.push(r.url()); });
  await page.goto(`${WEB}/dashboard/listings/new`);
  const district = page.getByLabel('District', { exact: true });
  await district.waitFor({ timeout: 20000 });

  await district.fill('');
  await district.pressSequentially('d'.repeat(81));
  const typed = (await district.inputValue()).length;
  const typedPass = typed === 80;
  console.log(typedPass ? 'PASS' : 'FAIL', `typing 81 characters into district stops at 80, got ${typed}`);
  if (!typedPass) fail++;

  await fillAny(page, ['f-Title'], 'Cycle probe');
  await fillAny(page, ['f-Description'], 'probe');
  await fillAny(page, ['f-Price (EGP)'], '1000');
  await fillAny(page, ['f-Area (m²)'], '50');
  await fillAny(page, ['f-Address'], '1 St');

  await page.evaluate(() => {
    const el = [...document.querySelectorAll('input')].find((i) => i.id === 'f-District');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, 'd'.repeat(81));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const bypassed = (await district.inputValue()).length;
  await page.locator('[data-testid=save-listing]').click();
  await page.waitForTimeout(1500);
  const alertText = await page.locator('#f-District-err').textContent({ timeout: 3000 }).catch(() => null);
  const blocked = posts.length === 0;
  console.log(blocked ? 'PASS' : 'FAIL', `81-character district value (${bypassed}) blocked before save, POSTs seen: ${posts.length}`);
  if (!blocked) fail++;
  const alerted = !!alertText && alertText.trim().length > 0;
  console.log(alerted ? 'PASS' : 'FAIL', `inline error shown next to district: ${JSON.stringify(alertText)}`);
  if (!alerted) fail++;
  await page.screenshot({ path: '/downloads/listing-district-limit.png', fullPage: true });
} finally { await browser.close(); }
process.exit(fail ? 1 : 0);
