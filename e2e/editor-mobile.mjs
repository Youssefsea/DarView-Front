import { launch, WEB, ownerListingId } from '/downloads/DarView/frontend/e2e/helpers.mjs';
const id = process.env.LISTING || (await ownerListingId({ needsTour: true }));
if (!id) { console.log('SKIP: no owner listing with a tour'); process.exit(0); }
const { browser, ctx } = await launch({ viewport: { width: 375, height: 740 }, touch: true });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(WEB + '/login'); await page.fill('input[type=email]', 'owner@darview.local'); await page.fill('input[type=password]', 'Owner1234'); await page.click('button[type=submit]'); await page.waitForURL(WEB + '/dashboard');
await page.goto(WEB + `/dashboard/listings/${id}/tour`); await page.waitForTimeout(5000);
const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, wide: [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > 376; }).slice(0, 6).map(e => e.tagName + '.' + String(e.className).slice(0, 50) + ' r=' + Math.round(e.getBoundingClientRect().right)), small: [...document.querySelectorAll('button,a,input,select')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 32 || r.width < 32) && !/sr-only/.test(String(e.className)); }).map(e => e.tagName + ':' + (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20)) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)) }));
console.log(JSON.stringify(m), 'errors', errs.length, errs.slice(0,2));
await page.screenshot({ path: '/downloads/editor-mobile.png', fullPage: false });
await browser.close();
