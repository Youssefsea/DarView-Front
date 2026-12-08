// Seed enough approved listings inside the map's default viewport to exceed the map's
// limit=50, so the "N results but only 50 listed" state can be measured for real.
// Listings belong to a throwaway owner (capcheck@darview.local) and are archived afterwards.
// Usage: node e2e/fixtures/seed-map-cap.mjs            seed COUNT (default 55) approved listings
//        node e2e/fixtures/seed-map-cap.mjs --cleanup  archive everything this script created
import fs from 'fs';
const API = 'http://localhost:4000/api/v1';
const OWNER = { name: 'Cap Check', email: 'capcheck@darview.local', phone: '+201000009001', password: 'CapCheck1234', role: 'OWNER' };
const ADMIN = { email: 'admin@darview.local', password: 'Admin1234' };
const COUNT = Number(process.env.COUNT || 55);

const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t }; } };
async function token(path, body) {
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await j(r);
  if (!r.ok) throw new Error(path + ' ' + r.status + ' ' + JSON.stringify(d));
  return d.accessToken;
}

// 1x1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

let ownerToken;
try {
  ownerToken = await token('/auth/register', OWNER);
} catch {
  ownerToken = await token('/auth/login', { email: OWNER.email, password: OWNER.password });
}
const adminToken = await token('/auth/login', ADMIN);

if (process.argv.includes('--cleanup')) {
  const saved = JSON.parse(fs.readFileSync('/tmp/cap-ids.json', 'utf8'));
  let archived = 0;
  for (const id of saved.ids) {
    const r = await fetch(API + '/properties/' + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + saved.ownerToken } });
    if (r.ok) archived++;
  }
  const left = await j(await fetch(API + '/properties?district=CapCheck&limit=50'));
  console.log(JSON.stringify({ archived, stillPublic: left.pagination?.total }));
  process.exit(0);
}

const ids = [];
for (let i = 1; i <= COUNT; i++) {
  const body = {
    title: { ar: `عقار اختبار السعة ${i}`, en: `Cap Check Home ${i}` },
    description: { ar: 'وصف عربي لاختبار سعة نتائج الخريطة يكفي للحد الأدنى', en: 'English description for the map result cap check, long enough' },
    type: 'APARTMENT', purpose: 'SALE', price: 1_000_000 + i * 1000, area: 100 + i, rooms: 2, bathrooms: 1,
    city: 'Cairo', district: 'CapCheck', address: `${i} Cap Check Street`, lat: 30.05 + (i % 7) * 0.01, lng: 31.3 + (i % 5) * 0.01, amenities: ['parking'],
  };
  const c = await fetch(API + '/properties', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ownerToken }, body: JSON.stringify(body) });
  const cd = await j(c);
  if (!c.ok) throw new Error('create ' + c.status + ' ' + JSON.stringify(cd));
  const id = cd.property.id;
  const form = new FormData();
  form.append('files', new Blob([PNG], { type: 'image/png' }), 'cap.png');
  const up = await fetch(API + `/properties/${id}/images`, { method: 'POST', headers: { Authorization: 'Bearer ' + ownerToken }, body: form });
  if (!up.ok) throw new Error('image ' + up.status + ' ' + JSON.stringify(await j(up)));
  const sub = await fetch(API + `/properties/${id}/submit`, { method: 'POST', headers: { Authorization: 'Bearer ' + ownerToken } });
  if (!sub.ok) throw new Error('submit ' + sub.status + ' ' + JSON.stringify(await j(sub)));
  const ap = await fetch(API + `/admin/properties/${id}/approve`, { method: 'POST', headers: { Authorization: 'Bearer ' + adminToken } });
  if (!ap.ok) throw new Error('approve ' + ap.status + ' ' + JSON.stringify(await j(ap)));
  ids.push(id);
}
const all = await j(await fetch(API + '/properties?limit=50&bbox=30.0,29.6,31.8,30.6'));
console.log(JSON.stringify({ seeded: ids.length, viewportTotal: all.pagination?.total, returned: all.data?.length }));
fs.writeFileSync('/tmp/cap-ids.json', JSON.stringify({ ownerToken, adminToken, ids }));
