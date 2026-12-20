// DEV/TEST ONLY. In-memory server implementing docs/openapi.yaml (v1.0.0) so the frontend can be exercised
// end to end without the real backend. The frontend never imports this file. Behaviour is a faithful-enough subset.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);
const ORIGIN = process.env.WEB_ORIGIN || 'http://localhost:3000';
const BASE = `http://localhost:${PORT}`;
const A = (f) => `${BASE}/assets/${f}`;
const uid = () => crypto.randomUUID();
const L = (en, ar) => ({ en, ar });
const now = () => new Date().toISOString();
const users = [
  { id: uid(), name: 'Layla Hassan', email: 'owner@darview.test', password: 'Password1', phone: '+201001234567', whatsapp: '+201001234567', bio: 'Boutique agent in Cairo.', avatarUrl: null, role: 'OWNER', banned: false, createdAt: '2026-01-10T10:00:00Z' },
  { id: uid(), name: 'Admin Reviewer', email: 'admin@darview.test', password: 'Password1', phone: '+201000000000', whatsapp: null, bio: null, avatarUrl: null, role: 'ADMIN', banned: false, createdAt: '2026-01-01T10:00:00Z' },
  { id: uid(), name: 'Omar Seif', email: 'buyer@darview.test', password: 'Password1', phone: '+201112223334', whatsapp: null, bio: null, avatarUrl: null, role: 'BUYER', banned: false, createdAt: '2026-02-01T10:00:00Z' },
];
const owner = users[0];
const pub = (u) => ({ id: u.id, name: u.name, avatarUrl: u.avatarUrl, bio: u.bio, listingsCount: props.filter((p) => p.ownerId === u.id).length, memberSince: u.createdAt });
const strip = ({ password, ...u }) => u;
const props = []; const tours = new Map(); const favs = new Map(); const accessTokens = new Map(); const refreshTokens = new Map();
const imgs = (...f) => f.map((x, i) => ({ id: uid(), url: A(x), order: i }));
const mkProp = (o) => { const p = { id: uid(), ownerId: owner.id, status: 'APPROVED', currency: 'EGP', floor: 3, furnished: false, amenities: ['parking', 'elevator', 'balcony'], rejectionReason: null, viewCount: 120, favoriteCount: 4, ratingAvg: 0, ratingCount: 0, panoramas: [], createdAt: now(), updatedAt: now(), ...o }; props.push(p); return p; };
const pano = (f, w = 3072, h = 1536) => ({ id: uid(), url: A(f), width: w, height: h, createdAt: now() });
const p1 = mkProp({ title: L('Zamalek Nile Residence', 'إقامة الزمالك على النيل'), description: L('A corner apartment with long river views, oak floors and a private terrace.', 'شقة ركنية بإطلالة نيلية طويلة وأرضيات من خشب البلوط وتراس خاص.'), price: 14500000, type: 'APARTMENT', purpose: 'SALE', area: 245, rooms: 3, bathrooms: 3, city: 'Cairo', district: 'Zamalek', address: '12 Brazil St', lat: 30.0626, lng: 31.2197, images: imgs('photo_living_0.jpg', 'photo_kitchen_0.jpg', 'photo_bedroom_0.jpg', 'photo_terrace_0.jpg'), furnished: true, viewCount: 842, favoriteCount: 31 });
const panos = { living: pano('pano_living.jpg'), kitchen: pano('pano_kitchen.jpg'), bedroom: pano('pano_bedroom.jpg'), terrace: pano('pano_terrace.jpg') };
p1.panoramas = Object.values(panos);
const sc = (key, en, ar, order, yaw, hs) => ({ id: uid(), name: L(en, ar), order, panoramaId: panos[key].id, panoramaUrl: panos[key].url, initialYaw: yaw, initialPitch: 0, hotspots: hs, _k: key });
const S = { living: sc('living', 'Living room', 'غرفة المعيشة', 0, 0, []), kitchen: sc('kitchen', 'Kitchen', 'المطبخ', 1, 0, []), bedroom: sc('bedroom', 'Bedroom', 'غرفة النوم', 2, 0, []), terrace: sc('terrace', 'Terrace', 'التراس', 3, 0, []) };
const hs = (from, to, yawDeg, pitchDeg = -0.05) => S[from].hotspots.push({ id: uid(), yaw: (yawDeg * Math.PI) / 180, pitch: pitchDeg, label: L(S[to].name.en, S[to].name.ar), targetSceneId: S[to].id });
hs('living', 'kitchen', 100); hs('living', 'terrace', -90); hs('kitchen', 'living', 0); hs('kitchen', 'bedroom', 90); hs('bedroom', 'kitchen', -90); hs('terrace', 'living', 90);
tours.set(p1.id, { id: uid(), propertyId: p1.id, scenes: Object.values(S) });
const more = [
  ['New Cairo Garden Villa', 'فيلا بحديقة في القاهرة الجديدة', 28900000, 'VILLA', 'SALE', 520, 5, 5, 'Cairo', 'New Cairo', 30.0074, 31.4913, ['photo_terrace_1.jpg', 'photo_living_1.jpg', 'photo_bedroom_1.jpg']],
  ['Alexandria Corniche Flat', 'شقة على كورنيش الإسكندرية', 32000, 'APARTMENT', 'RENT', 130, 2, 2, 'Alexandria', 'Stanley', 31.2336, 29.9484, ['photo_bedroom_2.jpg', 'photo_kitchen_1.jpg']],
  ['Sheikh Zayed Duplex', 'دوبلكس الشيخ زايد', 9800000, 'DUPLEX', 'SALE', 310, 4, 3, 'Giza', 'Sheikh Zayed', 30.0392, 30.9876, ['photo_living_2.jpg', 'photo_terrace_2.jpg']],
  ['Maadi Quiet Studio', 'ستوديو هادئ في المعادي', 14500, 'STUDIO', 'RENT', 55, 1, 1, 'Cairo', 'Maadi', 29.9602, 31.2569, ['photo_kitchen_2.jpg', 'photo_bedroom_0.jpg']],
  ['Penthouse above Heliopolis', 'بنتهاوس فوق مصر الجديدة', 17500000, 'PENTHOUSE', 'SALE', 280, 3, 3, 'Cairo', 'Heliopolis', 30.0875, 31.3225, ['photo_terrace_0.jpg', 'photo_living_0.jpg']],
];
more.forEach((m) => mkProp({ title: L(m[0], m[1]), description: L(`${m[0]}, bright rooms and a calm street.`, `${m[1]}، غرف مضيئة وشارع هادئ.`), price: m[2], type: m[3], purpose: m[4], area: m[5], rooms: m[6], bathrooms: m[7], city: m[8], district: m[9], address: m[9], lat: m[10], lng: m[11], images: imgs(...m[12]) }));
mkProp({ title: L('Pending Nasr City Flat', 'شقة مدينة نصر قيد المراجعة'), description: L('Awaiting review.', 'بانتظار المراجعة.'), price: 3200000, type: 'APARTMENT', purpose: 'SALE', area: 150, rooms: 3, bathrooms: 2, city: 'Cairo', district: 'Nasr City', address: 'Abbas El Akkad', lat: 30.0561, lng: 31.3301, images: imgs('photo_living_1.jpg'), status: 'PENDING', viewCount: 0, favoriteCount: 0 });
const card = (p) => ({ id: p.id, title: p.title, price: p.price, currency: p.currency, type: p.type, purpose: p.purpose, area: p.area, rooms: p.rooms, bathrooms: p.bathrooms, city: p.city, district: p.district, coverImageUrl: p.images[0]?.url ?? null, status: p.status, hasTour: (tours.get(p.id)?.scenes.length ?? 0) > 0, ratingAvg: p.ratingAvg, ratingCount: p.ratingCount, viewCount: p.viewCount, favoriteCount: p.favoriteCount, lat: p.lat ?? null, lng: p.lng ?? null, createdAt: p.createdAt });
const full = (p) => ({ ...card(p), description: p.description, address: p.address, floor: p.floor, furnished: p.furnished, amenities: p.amenities, images: p.images, panoramas: p.panoramas, owner: pub(users.find((u) => u.id === p.ownerId)), rejectionReason: p.rejectionReason, updatedAt: p.updatedAt });
const hdr = (extra = {}) => ({ 'access-control-allow-origin': ORIGIN, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type,authorization,accept-language', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', ...extra });
const send = (res, code, body, extra = {}) => { res.writeHead(code, hdr({ 'content-type': 'application/json', ...extra })); res.end(body === undefined ? '' : JSON.stringify(body)); };
const fail = (res, status, code, message, details) => send(res, status, { error: { code, message, ...(details ? { details } : {}) } });
const paginate = (arr, q) => { const page = Math.max(1, +(q.get('page') || 1)), limit = Math.min(50, Math.max(1, +(q.get('limit') || 12))); return { data: arr.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: arr.length, totalPages: Math.max(1, Math.ceil(arr.length / limit)) } }; };
const raw = (req) => new Promise((r) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => r(Buffer.concat(c))); });
const json = async (req) => { try { return JSON.parse((await raw(req)).toString() || '{}'); } catch { return {}; } };
function multipart(req, buf) { // returns [{name, filename, data}]
  const b = /boundary=(.+)$/.exec(req.headers['content-type'] || '')?.[1]; if (!b) return [];
  const parts = []; const delim = Buffer.from('--' + b); let i = buf.indexOf(delim);
  while (i >= 0) { const j = buf.indexOf(delim, i + delim.length); if (j < 0) break; const seg = buf.subarray(i + delim.length + 2, j - 2); const k = seg.indexOf('\r\n\r\n'); const head = seg.subarray(0, k).toString(); parts.push({ name: /name="([^"]+)"/.exec(head)?.[1], filename: /filename="([^"]*)"/.exec(head)?.[1], data: seg.subarray(k + 4) }); i = j; }
  return parts;
}
function imgSize(buf) { // JPEG SOF / PNG IHDR
  if (buf[0] === 0x89) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  let o = 2; while (o < buf.length) { if (buf[o] !== 0xff) { o++; continue; } const m = buf[o + 1]; if (m >= 0xc0 && m <= 0xc3) return { h: buf.readUInt16BE(o + 5), w: buf.readUInt16BE(o + 7) }; o += 2 + buf.readUInt16BE(o + 2); }
  return null;
}
const mime = { '.jpg': 'image/jpeg', '.png': 'image/png' };
const LATENCY = Number(process.env.LATENCY_MS || 0);
const authUser = (req) => { const t = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1]; const x = t && accessTokens.get(t); return x && x.exp > Date.now() ? users.find((u) => u.id === x.id) : null; };
const issue = (res, u, code = 200) => { const at = crypto.randomUUID(); accessTokens.set(at, { id: u.id, exp: Date.now() + (+process.env.TOKEN_TTL_MS || 15 * 60000) }); const rt = crypto.randomUUID(); refreshTokens.set(rt, u.id); return send(res, code, { accessToken: at, user: strip(u) }, { 'set-cookie': `darview_rt=${rt}; HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000` }); };
const vErr = (res, details) => fail(res, 422, 'VALIDATION_ERROR', 'Validation failed', details);
function validateProp(b, partial = false) {
  const d = {}; const req = (k, c, m) => { if (!c) d[k] = [m]; };
  req('title', b.title && (b.title.en || b.title.ar), 'Title is required'); req('description', b.description && (b.description.en || b.description.ar), 'Description is required');
  req('type', b.type, 'Type is required'); req('purpose', b.purpose, 'Purpose is required'); req('price', b.price > 0, 'Price must be greater than 0'); req('area', b.area > 0, 'Area must be greater than 0');
  req('rooms', Number.isInteger(b.rooms) && b.rooms >= 0, 'Rooms must be 0 or more'); req('bathrooms', Number.isInteger(b.bathrooms) && b.bathrooms >= 0, 'Bathrooms must be 0 or more'); req('city', b.city, 'City is required'); req('address', b.address, 'Address is required');
  return Object.keys(d).length ? d : null;
}
http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE); const m = req.method;
  if (m === 'OPTIONS') { res.writeHead(204, hdr()); return res.end(); }
  if (url.pathname.startsWith('/assets/')) {
    const f = path.join(dir, 'assets', path.basename(url.pathname));
    if (!fs.existsSync(f)) { res.writeHead(404, hdr()); return res.end(); }
    res.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream', 'access-control-allow-origin': '*', 'cache-control': 'public,max-age=3600' }); return fs.createReadStream(f).pipe(res);
  }
  if (LATENCY) await new Promise((r) => setTimeout(r, LATENCY));
  const p = url.pathname.replace(/^\/api\/v1/, ''); const q = url.searchParams; const seg = p.split('/').filter(Boolean); const u = authUser(req);
  const needAuth = () => { if (!u) { fail(res, 401, 'UNAUTHORIZED', 'Authentication required'); return false; } return true; };
  const needRole = (...r) => { if (!needAuth()) return false; if (!r.includes(u.role)) { fail(res, 403, 'FORBIDDEN', 'Not allowed'); return false; } return true; };
  const ownProp = (id) => { const pr = props.find((x) => x.id === id); if (!pr) { fail(res, 404, 'NOT_FOUND', 'Property not found'); return null; } if (!u) { fail(res, 401, 'UNAUTHORIZED', 'Authentication required'); return null; } if (pr.ownerId !== u.id && u.role !== 'ADMIN') { fail(res, 403, 'FORBIDDEN', 'Not allowed'); return null; } return pr; };
  try {
    if (p === '/health') return send(res, 200, { status: 'ok', db: 'mock', version: 'mock-1.0.0' });
    if (p === '/auth/register' && m === 'POST') {
      const b = await json(req); const d = {};
      if (!b.name) d.name = ['Name is required']; if (!/^\S+@\S+\.\S+$/.test(b.email || '')) d.email = ['Invalid email'];
      if (!/^\+\d{8,15}$/.test(b.phone || '')) d.phone = ['Phone must be E.164, e.g. +201001234567'];
      if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(b.password || '')) d.password = ['Min 8 characters with a letter and a digit'];
      if (users.some((x) => x.email === b.email)) return fail(res, 409, 'CONFLICT', 'Email already registered');
      if (Object.keys(d).length) return vErr(res, d);
      const nu = { id: uid(), name: b.name, email: b.email, password: b.password, phone: b.phone, whatsapp: null, bio: null, avatarUrl: null, role: b.role === 'OWNER' ? 'OWNER' : 'BUYER', banned: false, createdAt: now() }; users.push(nu); return issue(res, nu, 201);
    }
    if (p === '/auth/login' && m === 'POST') { const b = await json(req); const f = users.find((x) => x.email === b.email && x.password === b.password); if (!f) return fail(res, 401, 'UNAUTHORIZED', 'Invalid email or password'); if (f.banned) return fail(res, 403, 'FORBIDDEN', 'Account suspended'); return issue(res, f); }
    if (p === '/auth/refresh' && m === 'POST') { const rt = /darview_rt=([^;]+)/.exec(req.headers.cookie || '')?.[1]; const id = rt && refreshTokens.get(rt); if (!id) return fail(res, 401, 'UNAUTHORIZED', 'No session'); refreshTokens.delete(rt); return issue(res, users.find((x) => x.id === id)); }
    if (p === '/auth/logout' && m === 'POST') { return send(res, 204, undefined, { 'set-cookie': 'darview_rt=; HttpOnly; Path=/; Max-Age=0' }); }
    if (p === '/auth/me') return needAuth() && send(res, 200, { user: strip(u) });
    if (p === '/users/me' && m === 'PATCH') { if (!needAuth()) return; const b = await json(req); const d = {}; if (b.name !== undefined && b.name.trim().length < 2) d.name = ['Name is too short']; if (b.phone !== undefined && !/^\+\d{8,15}$/.test(b.phone)) d.phone = ['Phone must be E.164']; if (Object.keys(d).length) return vErr(res, d); for (const k of ['name', 'phone', 'whatsapp', 'bio', 'avatarUrl']) if (b[k] !== undefined) u[k] = b[k]; return send(res, 200, { user: strip(u) }); }
    if (seg[0] === 'users' && seg[1]) { const t = users.find((x) => x.id === seg[1]); return t ? send(res, 200, { user: pub(t) }) : fail(res, 404, 'NOT_FOUND', 'User not found'); }
    if (p === '/owner/stats') { if (!needRole('OWNER', 'ADMIN')) return; const mine = props.filter((x) => x.ownerId === u.id); const sum = (k) => mine.reduce((a, x) => a + (x[k] || 0), 0);
      return send(res, 200, { totals: { listings: mine.length, views: sum('viewCount'), favorites: sum('favoriteCount'), inquiries: sum('inquiries'), reviews: 0 }, perListing: mine.map((x) => ({ propertyId: x.id, title: x.title, status: x.status, views: x.viewCount, favorites: x.favoriteCount, inquiries: x.inquiries || 0, ratingAvg: x.ratingAvg, ratingCount: x.ratingCount })), viewsByDay: Array.from({ length: 30 }, (_, i) => ({ date: new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10), views: 12 + ((i * 37) % 29), inquiries: (i * 7) % 4 })) }); }
    if (p === '/properties' && m === 'GET') {
      let r = props.filter((x) => x.status === 'APPROVED'); const s = (q.get('q') || '').toLowerCase();
      if (s) r = r.filter((x) => `${x.title.en} ${x.title.ar} ${x.city} ${x.district} ${x.address}`.toLowerCase().includes(s));
      for (const k of ['city', 'district', 'type', 'purpose']) if (q.get(k)) r = r.filter((x) => String(x[k]).toLowerCase() === q.get(k).toLowerCase());
      if (q.get('minPrice')) r = r.filter((x) => x.price >= +q.get('minPrice')); if (q.get('maxPrice')) r = r.filter((x) => x.price <= +q.get('maxPrice'));
      if (q.get('minArea')) r = r.filter((x) => x.area >= +q.get('minArea')); if (q.get('rooms')) r = r.filter((x) => x.rooms >= +q.get('rooms'));
      if (q.get('furnished') === 'true') r = r.filter((x) => x.furnished); if (q.get('hasTour') === 'true') r = r.filter((x) => tours.get(x.id)?.scenes.length);
      if (q.get('bbox')) { const [a, b2, c, d] = q.get('bbox').split(',').map(Number); r = r.filter((x) => x.lng >= a && x.lat >= b2 && x.lng <= c && x.lat <= d); }
      const so = q.get('sort'); if (so === 'price_asc') r.sort((a, b) => a.price - b.price); else if (so === 'price_desc') r.sort((a, b) => b.price - a.price); else if (so === 'area_desc') r.sort((a, b) => b.area - a.area);
      return send(res, 200, paginate(r.map(card), q));
    }
    if (p === '/properties' && m === 'POST') { if (!needRole('OWNER', 'ADMIN')) return; const b = await json(req); const d = validateProp(b); if (d) return vErr(res, d); const np = mkProp({ ...b, ownerId: u.id, status: 'DRAFT', viewCount: 0, favoriteCount: 0, images: [], amenities: b.amenities || [], district: b.district ?? null, floor: b.floor ?? null, furnished: !!b.furnished, lat: b.lat ?? null, lng: b.lng ?? null, currency: b.currency || 'EGP' }); return send(res, 201, { property: full(np) }); }
    if (p === '/properties/mine') { if (!needRole('OWNER', 'ADMIN')) return; let r = props.filter((x) => x.ownerId === u.id); if (q.get('status')) r = r.filter((x) => x.status === q.get('status')); return send(res, 200, paginate(r.map(card), q)); }
    if (seg[0] === 'properties' && seg[1]) {
      const id = seg[1]; const pr = props.find((x) => x.id === id);
      if (!seg[2]) {
        if (m === 'GET') { if (!pr) return fail(res, 404, 'NOT_FOUND', 'Property not found'); if (pr.status !== 'APPROVED' && !(u && (u.id === pr.ownerId || u.role === 'ADMIN'))) return fail(res, 404, 'NOT_FOUND', 'Property not found'); if (pr.status === 'APPROVED') pr.viewCount++; return send(res, 200, { property: full(pr), isFavorite: !!(u && favs.get(u.id)?.has(id)) }); }
        if (m === 'PATCH') { const o = ownProp(id); if (!o) return; const b = await json(req); const d = validateProp({ ...full(o), ...b }); if (d) return vErr(res, d); for (const k of ['title', 'description', 'type', 'purpose', 'price', 'currency', 'area', 'rooms', 'bathrooms', 'floor', 'furnished', 'amenities', 'city', 'district', 'address', 'lat', 'lng']) if (b[k] !== undefined) o[k] = b[k]; if (o.status === 'REJECTED') o.status = 'DRAFT'; o.updatedAt = now(); return send(res, 200, { property: full(o) }); }
        if (m === 'DELETE') { const o = ownProp(id); if (!o) return; props.splice(props.indexOf(o), 1); return send(res, 204); }
      }
      if (seg[2] === 'submit' && m === 'POST') { const o = ownProp(id); if (!o) return; if (!o.images.length) return vErr(res, { images: ['Add at least one photo before submitting'] }); o.status = 'PENDING'; o.rejectionReason = null; return send(res, 200, { property: full(o) }); }
      if (seg[2] === 'contact') { if (!pr) return fail(res, 404, 'NOT_FOUND', 'Property not found'); pr.inquiries = (pr.inquiries || 0) + 1; const ow = users.find((x) => x.id === pr.ownerId); const num = (ow.whatsapp || ow.phone).replace(/\D/g, ''); return send(res, 200, { phone: ow.phone, whatsapp: ow.whatsapp || ow.phone, ownerName: ow.name, whatsappUrl: `https://wa.me/${num}?text=${encodeURIComponent(`Hello, I am interested in "${pr.title.en}" on DarView`)}` }); }
      if (seg[2] === 'images' && !seg[3] && m === 'POST') { const o = ownProp(id); if (!o) return; const parts = multipart(req, await raw(req)).filter((x) => x.name === 'files' && x.filename); if (!parts.length) return vErr(res, { files: ['Choose at least one image'] }); const out = []; for (const f of parts) { const sz = imgSize(f.data); if (!sz) return fail(res, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Unsupported image'); const name = uid() + '.jpg'; fs.writeFileSync(path.join(dir, 'assets', name), f.data); const im = { id: uid(), url: A(name), order: o.images.length }; o.images.push(im); out.push(im); } return send(res, 201, { images: out }); }
      if (seg[2] === 'images' && seg[3] === 'reorder' && m === 'PATCH') { const o = ownProp(id); if (!o) return; const b = await json(req); o.images = b.imageIds.map((x) => o.images.find((i) => i.id === x)).filter(Boolean).map((i, k) => ({ ...i, order: k })); return send(res, 200, { images: o.images }); }
      if (seg[2] === 'images' && seg[3] && m === 'DELETE') { const o = ownProp(id); if (!o) return; o.images = o.images.filter((i) => i.id !== seg[3]).map((i, k) => ({ ...i, order: k })); return send(res, 204); }
      if (seg[2] === 'panoramas' && m === 'POST') { const o = ownProp(id); if (!o) return; const buf = await raw(req); if (buf.length > 25 * 1024 * 1024) return fail(res, 413, 'PAYLOAD_TOO_LARGE', 'Max 25 MB'); const f = multipart(req, buf).find((x) => x.name === 'file' && x.filename); if (!f) return vErr(res, { file: ['File is required'] }); const sz = imgSize(f.data); if (!sz) return fail(res, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Unsupported image'); if (sz.w / sz.h < 1.95) return vErr(res, { file: ['Panorama must be at least 2:1 (equirectangular)'] }); const name = uid() + '.jpg'; fs.writeFileSync(path.join(dir, 'assets', name), f.data); const pn = { id: uid(), url: A(name), width: sz.w, height: sz.h, createdAt: now() }; o.panoramas.push(pn); return send(res, 201, { panorama: pn }); }
      if (seg[2] === 'tour' && !seg[3] && m === 'GET') { if (!pr) return fail(res, 404, 'NOT_FOUND', 'Property not found'); if (pr.status !== 'APPROVED' && !(u && (u.id === pr.ownerId || u.role === 'ADMIN'))) return fail(res, 404, 'NOT_FOUND', 'Property not found'); const t = tours.get(id) || { id: uid(), propertyId: id, scenes: [] }; const sorted = t.scenes.slice().sort((a, b) => a.order - b.order).map(({ _k, ...s }) => s); return send(res, 200, { tour: { ...t, scenes: sorted, startSceneId: sorted[0]?.id ?? null } }); }
      if (seg[2] === 'tour' && seg[3] === 'scenes' && m === 'POST') { const o = ownProp(id); if (!o) return; const b = await json(req); const pn = o.panoramas.find((x) => x.id === b.panoramaId); const d = {}; if (!b.name || !(b.name.en || b.name.ar)) d.name = ['Room name is required']; if (!pn) d.panoramaId = ['Unknown panorama']; if (Object.keys(d).length) return vErr(res, d); if (!tours.has(id)) tours.set(id, { id: uid(), propertyId: id, scenes: [] }); const t = tours.get(id); const s = { id: uid(), name: b.name, order: b.order ?? t.scenes.length, panoramaId: pn.id, panoramaUrl: pn.url, initialYaw: b.initialYaw ?? 0, initialPitch: b.initialPitch ?? 0, hotspots: [] }; t.scenes.push(s); return send(res, 201, { scene: s }); }
    }
    if (seg[0] === 'tours' && seg[1] === 'scenes' && seg[2]) {
      let found = null, owning = null; for (const [pid, t] of tours) { const s = t.scenes.find((x) => x.id === seg[2]); if (s) { found = s; owning = { pid, t }; } }
      if (!found) return fail(res, 404, 'NOT_FOUND', 'Scene not found'); const pr = props.find((x) => x.id === owning.pid); if (!u) return fail(res, 401, 'UNAUTHORIZED', 'Authentication required'); if (pr.ownerId !== u.id && u.role !== 'ADMIN') return fail(res, 403, 'FORBIDDEN', 'Not allowed');
      if (!seg[3] && m === 'PATCH') { const b = await json(req); if (b.name) found.name = b.name; if (b.order !== undefined) found.order = b.order; if (b.initialYaw !== undefined) found.initialYaw = b.initialYaw; if (b.initialPitch !== undefined) found.initialPitch = b.initialPitch; if (b.panoramaId) { const pn = pr.panoramas.find((x) => x.id === b.panoramaId); if (pn) { found.panoramaId = pn.id; found.panoramaUrl = pn.url; } } return send(res, 200, { scene: found }); }
      if (!seg[3] && m === 'DELETE') { owning.t.scenes = owning.t.scenes.filter((x) => x !== found); owning.t.scenes.forEach((s) => (s.hotspots = s.hotspots.filter((h) => h.targetSceneId !== found.id))); return send(res, 204); }
      if (seg[3] === 'hotspots' && m === 'POST') { const b = await json(req); if (!owning.t.scenes.some((s) => s.id === b.targetSceneId)) return vErr(res, { targetSceneId: ['Target room does not exist'] }); if (b.targetSceneId === found.id) return vErr(res, { targetSceneId: ['A hotspot cannot lead to its own room'] }); const h = { id: uid(), yaw: b.yaw, pitch: b.pitch, label: b.label || L('', ''), targetSceneId: b.targetSceneId }; found.hotspots.push(h); return send(res, 201, { hotspot: h }); }
    }
    if (seg[0] === 'tours' && seg[1] === 'hotspots' && seg[2]) {
      let hit = null, pid = null; for (const [k, t] of tours) for (const s of t.scenes) { const h = s.hotspots.find((x) => x.id === seg[2]); if (h) { hit = { h, s }; pid = k; } }
      if (!hit) return fail(res, 404, 'NOT_FOUND', 'Hotspot not found'); const pr = props.find((x) => x.id === pid); if (!u) return fail(res, 401, 'UNAUTHORIZED', 'Authentication required'); if (pr.ownerId !== u.id && u.role !== 'ADMIN') return fail(res, 403, 'FORBIDDEN', 'Not allowed');
      if (m === 'PATCH') { const b = await json(req); for (const k of ['yaw', 'pitch', 'label', 'targetSceneId']) if (b[k] !== undefined) hit.h[k] = b[k]; return send(res, 200, { hotspot: hit.h }); }
      if (m === 'DELETE') { hit.s.hotspots = hit.s.hotspots.filter((x) => x !== hit.h); return send(res, 204); }
    }
    if (p === '/favorites' && m === 'GET') { if (!needAuth()) return; const s = favs.get(u.id) || new Set(); return send(res, 200, paginate(props.filter((x) => s.has(x.id)).map(card), q)); }
    if (seg[0] === 'favorites' && seg[1]) { if (!needAuth()) return; const s = favs.get(u.id) || new Set(); favs.set(u.id, s); const pr = props.find((x) => x.id === seg[1]); if (!pr) return fail(res, 404, 'NOT_FOUND', 'Property not found'); if (m === 'PUT') { s.add(seg[1]); } else s.delete(seg[1]); pr.favoriteCount = [...favs.values()].filter((x) => x.has(seg[1])).length; return send(res, 200, { isFavorite: s.has(seg[1]) }); }
    if (p === '/compare') { const ids = (q.get('ids') || '').split(',').filter(Boolean); if (ids.length < 2 || ids.length > 4) return vErr(res, { ids: ['Provide 2 to 4 property ids'] }); const list = ids.map((i) => props.find((x) => x.id === i && x.status === 'APPROVED')).filter(Boolean); if (list.length !== ids.length) return fail(res, 404, 'NOT_FOUND', 'Property not found'); const idx = (fn) => list.reduce((b, x, i) => (fn(x) < fn(list[b]) ? i : b), 0); return send(res, 200, { properties: list.map(full), best: { cheapest: idx((x) => x.price), largest: idx((x) => -x.area), bestRated: idx((x) => -x.ratingAvg), bestPricePerSqm: idx((x) => x.price / x.area) } }); }
    if (p === '/ai/search') { const s = (q.get('q') || '').toLowerCase(); const r = props.filter((x) => x.status === 'APPROVED' && s.split(/\s+/).some((w) => w.length > 2 && `${x.title.en} ${x.city} ${x.district} ${x.type}`.toLowerCase().includes(w))); return send(res, 200, { ...paginate(r.map(card), q), parsed: { q: q.get('q'), filters: {} } }); }
    if (seg[0] === 'ai' && seg[1] === 'properties' && seg[3] === 'quality-flags') { const pr = props.find((x) => x.id === seg[2]); if (!pr) return fail(res, 404, 'NOT_FOUND', 'Property not found'); const flags = []; if (pr.images.length < 3) flags.push({ code: 'FEW_PHOTOS', severity: 'warning', message: L('Fewer than 3 photos', 'أقل من 3 صور') }); if (!(tours.get(pr.id)?.scenes.length)) flags.push({ code: 'NO_TOUR', severity: 'info', message: L('No virtual tour', 'لا توجد جولة افتراضية') }); if (pr.description.en.length < 40) flags.push({ code: 'THIN_DESCRIPTION', severity: 'warning', message: L('Description is short', 'الوصف قصير') }); return send(res, 200, { score: Math.max(20, 100 - flags.length * 20), flags }); }
    if (seg[0] === 'admin') {
      if (!needRole('ADMIN')) return;
      if (p === '/admin/stats') { const by = {}; props.forEach((x) => (by[x.status] = (by[x.status] || 0) + 1)); return send(res, 200, { users: { total: users.length, owners: users.filter((x) => x.role === 'OWNER').length, newThisMonth: 1 }, properties: { total: props.length, byStatus: by }, pendingReviews: by.PENDING || 0, recentProperties: props.slice(-5).map(card) }); }
      if (p === '/admin/users' && m === 'GET') { let r = users; const s = (q.get('q') || '').toLowerCase(); if (s) r = r.filter((x) => (x.name + x.email).toLowerCase().includes(s)); if (q.get('role')) r = r.filter((x) => x.role === q.get('role')); return send(res, 200, paginate(r.map(strip), q)); }
      if (seg[1] === 'users' && seg[2] && m === 'PATCH') { const t = users.find((x) => x.id === seg[2]); if (!t) return fail(res, 404, 'NOT_FOUND', 'User not found'); if (t.id === u.id) return fail(res, 409, 'CONFLICT', 'You cannot change your own account here'); const b = await json(req); if (b.role) t.role = b.role; if (b.banned !== undefined) t.banned = !!b.banned; return send(res, 200, { user: strip(t) }); }
      if (p === '/admin/properties' && m === 'GET') return send(res, 200, paginate(props.filter((x) => x.status === (q.get('status') || 'PENDING')).map(card), q));
      if (seg[1] === 'properties' && seg[3] === 'approve') { const t = props.find((x) => x.id === seg[2]); if (!t) return fail(res, 404, 'NOT_FOUND', 'Property not found'); if (t.status !== 'PENDING') return fail(res, 409, 'CONFLICT', 'Only pending listings can be approved'); t.status = 'APPROVED'; t.rejectionReason = null; return send(res, 200, { property: full(t) }); }
      if (seg[1] === 'properties' && seg[3] === 'reject') { const t = props.find((x) => x.id === seg[2]); if (!t) return fail(res, 404, 'NOT_FOUND', 'Property not found'); if (t.status !== 'PENDING') return fail(res, 409, 'CONFLICT', 'Only pending listings can be rejected'); const b = await json(req); if (!b.reason || b.reason.length < 3) return vErr(res, { reason: ['Reason must be at least 3 characters'] }); t.status = 'REJECTED'; t.rejectionReason = b.reason; return send(res, 200, { property: full(t) }); }
    }
    return fail(res, 404, 'NOT_FOUND', 'Route not found');
  } catch (e) { console.error(e); return fail(res, 500, 'INTERNAL_ERROR', String(e)); }
}).listen(PORT, () => console.log('mock api on', PORT));
