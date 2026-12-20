// The form and the API disagreed about phone numbers: the profile form demands international format
// ("+201001234567") while registration and the profile API accepted a local number like
// "01012345678". An account created that way can never save its own profile, and the WhatsApp
// button built from it is a dead wa.me link.
import './helpers.mjs';
let fail = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'PASS' : 'FAIL', name + (detail ? ' ' + detail : '')); if (!ok) fail++; };
const API = process.env.API || 'http://localhost:4000/api/v1';
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
const post = (path, token, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
const patch = (path, token, body) => fetch(API + path, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
const stamp = Date.now();

const local = await post('/auth/register', null, { name: 'Local Phone', email: `local${stamp}@darview.local`, phone: '01012345678', password: 'Password1', role: 'BUYER' });
const localBody = await j(local);
check('a local phone number is refused at registration', [400, 422].includes(local.status), JSON.stringify({ status: local.status, error: localBody?.error?.message }));
check('the refusal is a validation error, not a crash', localBody?.error?.code === 'VALIDATION_ERROR' || /invalid/i.test(localBody?.error?.message || ''), JSON.stringify(localBody?.error || null));

const good = await post('/auth/register', null, { name: 'Intl Phone', email: `intl${stamp}@darview.local`, phone: `+2011${String(stamp).slice(-8)}`, password: 'Password1', role: 'BUYER' });
const goodBody = await j(good);
check('an international number still registers', good.status === 201 && !!goodBody.accessToken, JSON.stringify(good.status));
const token = goodBody.accessToken;

if (token) {
  const badPhone = await patch('/users/me', token, { phone: '01012345678' });
  check('the profile refuses a local phone number', [400, 422].includes(badPhone.status), JSON.stringify(badPhone.status));
  const badWa = await patch('/users/me', token, { whatsapp: '01012345678' });
  check('the profile refuses a local WhatsApp number', [400, 422].includes(badWa.status), JSON.stringify(badWa.status));
  const okWa = await patch('/users/me', token, { whatsapp: `+2011${String(stamp).slice(-8)}` });
  check('an international WhatsApp number still saves', okWa.status === 200, JSON.stringify(okWa.status));
}
console.log(fail ? `${fail} failed` : 'all passed');
