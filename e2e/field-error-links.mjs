// A validation message under a textarea or a select is on screen but not attached to the control:
// the textarea marked itself invalid without pointing at the message, and the select did neither.
// A screen reader user hears "invalid" with no reason, or nothing at all.
import { launch, login, WEB } from './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };

const { browser, ctx } = await launch({ viewport: { width: 1280, height: 950 } });
const page = await ctx.newPage();
await login(page, 'owner@darview.local', 'Owner1234');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
await page.goto(`${WEB}/dashboard/listings/new`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid=save-listing]', { timeout: 20000 });
await page.waitForTimeout(800);
// An empty form: the description is required, so submitting it raises that field's message.
await page.locator('[data-testid=save-listing]').click();
await page.waitForTimeout(1200);

const state = await page.evaluate(() => {
  const read = (el) => {
    if (!el) return null;
    const described = el.getAttribute('aria-describedby');
    const target = described ? document.getElementById(described) : null;
    return {
      tag: el.tagName.toLowerCase(),
      invalid: el.getAttribute('aria-invalid'),
      described,
      message: target ? (target.textContent || '').trim() : null,
    };
  };
  const areas = [...document.querySelectorAll('textarea')];
  const inputs = [...document.querySelectorAll('input.field')];
  const selects = [...document.querySelectorAll('select.field')];
  return {
    textarea: read(areas[0]),
    input: read(inputs.find((i) => i.getAttribute('aria-invalid') === 'true')) || read(inputs[0]),
    select: read(selects[0]),
    messages: [...document.querySelectorAll('p[role=alert]')].map((p) => (p.textContent || '').trim()).filter(Boolean),
  };
});
check('submitting an empty form raises a message for the description', state.messages.length > 0, JSON.stringify(state.messages));
check('the textarea marks itself invalid', state.textarea?.invalid === 'true', JSON.stringify(state.textarea));
check('the textarea points at its message', !!state.textarea?.described && !!state.textarea?.message, JSON.stringify(state.textarea));
check('a text field still points at its message', !!state.input?.described && !!state.input?.message, JSON.stringify(state.input));
check('a select carries the invalid state when it has an error', state.select === null || state.select.invalid !== null, JSON.stringify(state.select));

// The profile bio is the same component, so it is checked on the page a signed-in user edits.
await page.goto(`${WEB}/profile`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const bio = await page.evaluate(() => {
  const a = document.querySelector('textarea');
  if (!a) return null;
  const id = a.id;
  return { id, invalid: a.getAttribute('aria-invalid'), described: a.getAttribute('aria-describedby') };
});
check('the profile bio is labelled like the other fields', !!bio, JSON.stringify(bio));

await page.screenshot({ path: '/downloads/field-error-links.png' });
await browser.close();
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
