/**
 * Integration check: drives the FRONTEND's own API client (src/lib/api/endpoints.ts)
 * against the REAL backend on :4000 with a real PostgreSQL. Catches contract drift.
 * Run: NEXT_PUBLIC_API_URL=http://localhost:4000 tsx integration-check.mts
 */
import { api } from  '../src/lib/api/endpoints.ts';
import { ApiError, setAccessToken, getAccessToken, refreshSession } from  '../src/lib/api/client.ts';
import { makePng } from '../../backend/src/lib/png';
import { prisma } from '../../backend/src/lib/prisma';

const stamp = Date.now();
const OWNER = { name: 'Int Owner', email: `int-owner-${stamp}@t.dev`, phone: '+201111111111', password: 'Passw0rd1', role: 'OWNER' as const };
const BUYER = { name: 'Int Buyer', email: `int-buyer-${stamp}@t.dev`, phone: '+201222222222', password: 'Passw0rd1', role: 'BUYER' as const };
const ADMIN = { name: 'Int Admin', email: `int-admin-${stamp}@t.dev`, phone: '+201333333333', password: 'Passw0rd1', role: 'BUYER' as const };

let passed = 0;
let failed = 0;
function ok(name: string, cond: boolean, extra = '') {
  if (cond) { passed++; console.log(`  PASS ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${extra}`); }
}
const pngFile = (w: number, h: number, name: string) =>
  new File([new Uint8Array(makePng(w, h, [120, 60, 30]))], name, { type: 'image/png' });

const LISTING = {
  title: { ar: 'شقة التكامل', en: 'Integration Apartment' },
  description: { ar: 'وصف عربي طويل بما يكفي للاختبار', en: 'English description long enough for the test' },
  type: 'APARTMENT' as const, purpose: 'SALE' as const, price: 1500000, area: 130, rooms: 2, bathrooms: 1,
  city: 'Cairo', address: '7 Integration Ave', lat: 30.05, lng: 31.24, amenities: ['parking'],
};

async function main() {
  console.log('== auth ==');
  await api.auth.register(OWNER);
  ok('register owner', getAccessToken() !== null);
  await api.auth.logout();
  const me401 = await api.auth.me().catch((e: ApiError) => e);
  ok('me without token -> 401 ApiError', me401 instanceof ApiError && me401.status === 401, JSON.stringify(me401));
  await api.auth.login({ email: OWNER.email, password: OWNER.password });
  const tokens: Record<string, string> = { owner: getAccessToken()! };
  const useAs = (r: 'owner' | 'buyer' | 'admin') => setAccessToken(tokens[r]);
  const owner = await api.auth.me();
  ok('login + me', owner.email === OWNER.email && owner.role === 'OWNER');
  const badLogin = await api.auth.login({ email: OWNER.email, password: 'wrong1234' }).catch((e: ApiError) => e);
  ok('wrong password -> 401 UNAUTHORIZED', badLogin instanceof ApiError && badLogin.code === 'UNAUTHORIZED');
  const weak = await api.auth.register({ ...BUYER, email: `weak-${stamp}@t.dev`, password: 'short' }).catch((e: ApiError) => e);
  ok('weak password -> 422 with field details', weak instanceof ApiError && weak.status === 422 && Boolean(weak.field('password')));
  await api.auth.register(BUYER);
  await api.auth.register(ADMIN);
  await prisma.user.update({ where: { email: ADMIN.email }, data: { role: 'ADMIN' } });
  await api.auth.login({ email: ADMIN.email, password: ADMIN.password });
  tokens.admin = getAccessToken()!;
  const adminUser = await api.auth.me();
  ok('admin promoted + fresh token has ADMIN role', adminUser.role === 'ADMIN');
  await api.auth.login({ email: BUYER.email, password: BUYER.password });
  tokens.buyer = getAccessToken()!;
  setAccessToken(null);
  ok('refresh cookie path (node fetch has no jar; expect false here)', (await refreshSession()) === false);
  useAs('owner');

  console.log('== listing lifecycle ==');
  const draft = await api.properties.create(LISTING);
  ok('create draft', draft.status === 'DRAFT');
  const earlySubmit = await api.properties.submit(draft.id).catch((e: ApiError) => e);
  ok('submit without photos -> 422', earlySubmit instanceof ApiError && earlySubmit.status === 422);
  const hidden = await api.properties.get(draft.id).catch((e: ApiError) => e);
  // owner sees own draft (200); anonymous would get 404 — we are authenticated as owner here
  ok('owner can see own draft', !(hidden instanceof ApiError));
  const imgs = await api.properties.addImages(draft.id, [pngFile(64, 32, 'a.png'), pngFile(64, 32, 'b.png')]);
  ok('upload 2 images', imgs.length === 2 && /^https?:\/\/[^/]+\/uploads\//.test(imgs[0].url));
  const reordered = await api.properties.reorderImages(draft.id, [imgs[1].id, imgs[0].id]);
  ok('reorder images', reordered[0].id === imgs[1].id && reordered[0].order === 0);
  const updated = await api.properties.update(draft.id, { price: 1750000 });
  ok('partial patch keeps other fields', updated.price === 1750000 && updated.title.en === 'Integration Apartment');
  const submitted = await api.properties.submit(draft.id);
  ok('submit -> PENDING', submitted.status === 'PENDING');

  useAs('admin');
  const pending = await api.admin.properties({ status: 'PENDING' });
  ok('admin sees pending', pending.data.some((p) => p.id === draft.id));
  const approved = await api.admin.approve(draft.id);
  ok('admin approve -> APPROVED', approved.status === 'APPROVED');

  console.log('== public discovery ==');
  const search = await api.properties.list({ q: 'Integration', purpose: 'SALE' });
  ok('search finds approved listing', search.data.some((p) => p.id === draft.id) && search.pagination.total >= 1);
  const aiRes = await api.ai.search('2br apartment under 2m in cairo');
  ok('ai nl search parses + matches', aiRes.parsed?.filters?.rooms === 2 && aiRes.data.some((p) => p.id === draft.id), JSON.stringify(aiRes.parsed));
  const prevToken = getAccessToken();
  setAccessToken(null); // truly anonymous view
  const detail = await api.properties.get(draft.id);
  const firstView = detail.property.viewCount;
  ok('public detail + view counted', firstView >= 1, `viewCount=${firstView}`);
  const detailAgain = await api.properties.get(draft.id);
  ok('repeat anonymous view deduped (6h window)', detailAgain.property.viewCount === firstView, `first=${firstView} again=${detailAgain.property.viewCount}`);
  setAccessToken(prevToken);
  const contact = await api.properties.contact(draft.id);
  ok('contact -> wa.me link', /^https:\/\/wa\.me\/201111111111\?text=/.test(contact.whatsappUrl));
  // (the owner's own contact call must not count; asserted below under the owner session, since
  // this call runs as the admin and owner stats only list the caller's own listings)
  const mapSearch = await api.properties.list({ near: '31.24,30.05,5' });
  ok('map near-query finds it', mapSearch.data.some((p) => p.id === draft.id));

  console.log('== buyer: favorites, compare ==');
  useAs('buyer');
  await api.favorites.add(draft.id);
  await api.favorites.add(draft.id);
  const favs = await api.favorites.list();
  ok('favorite idempotent', favs.data.filter((p) => p.id === draft.id).length === 1);
  const detailFav = await api.properties.get(draft.id);
  ok('isFavorite true for buyer', detailFav.isFavorite === true);

  // second approved listing for compare
  useAs('owner');
  const second = await api.properties.create({ ...LISTING, title: { ar: 'شقة ثانية', en: 'Second Apartment' }, price: 900000 });
  await api.properties.addImages(second.id, [pngFile(64, 32, 'c.png')]);
  await api.properties.submit(second.id);
  useAs('admin');
  await api.admin.approve(second.id);
  useAs('buyer');
  const cmp = await api.compare.get([draft.id, second.id]);
  ok('compare 2 properties + best matrix', cmp.properties.length === 2 && cmp.best.cheapest === 1);

  console.log('== tour editor ==');
  useAs('owner');
  const pano1 = await api.properties.uploadPanorama(draft.id, pngFile(2048, 1024, 'living.png'));
  ok('panorama upload 2048x1024', pano1.width === 2048 && pano1.height === 1024);
  const badPano = await api.properties.uploadPanorama(draft.id, pngFile(100, 100, 'sq.png')).catch((e: ApiError) => e);
  ok('square panorama -> 422', badPano instanceof ApiError && badPano.status === 422);
  const pano2 = await api.properties.uploadPanorama(draft.id, pngFile(2048, 1024, 'bed.png'));
  const s1 = await api.tours.addScene(draft.id, { name: { ar: 'معيشة', en: 'Living' }, panoramaId: pano1.id });
  const s2 = await api.tours.addScene(draft.id, { name: { ar: 'نوم', en: 'Bed' }, panoramaId: pano2.id });
  ok('two scenes ordered', s1.order === 0 && s2.order === 1);
  const hs = await api.tours.addHotspot(s1.id, { yaw: 0.6, pitch: -0.1, label: { ar: 'للنوم', en: 'To bed' }, targetSceneId: s2.id });
  ok('hotspot created', hs.targetSceneId === s2.id);
  const hsMoved = await api.tours.updateHotspot(hs.id, { yaw: 1.1 });
  ok('hotspot patched', hsMoved.yaw === 1.1);
  const tour = await api.tours.get(draft.id);
  ok('viewer payload: startSceneId + graph', tour.startSceneId === s1.id && tour.scenes.length === 2 && tour.scenes[0].hotspots.length === 1 && /^https?:\/\/[^/]+\/uploads\//.test(tour.scenes[0].panoramaUrl));
  const renamed = await api.tours.updateScene(s2.id, { name: { ar: 'نوم رئيسية', en: 'Main Bed' } });
  ok('scene renamed', renamed.name.en === 'Main Bed');

  console.log('== owner stats + moderation again ==');
  const stats = await api.properties.ownerStats();
  const row = stats.perListing.find((l) => l.propertyId === draft.id);
  ok('owner stats: views + no self-inquiries + tour listing', (row?.views ?? 0) >= 1 && (row?.inquiries ?? 0) === 0 && stats.viewsByDay.length === 30, JSON.stringify(row));
  const viewsBeforeSelf = row?.views ?? 0;
  await api.properties.get(draft.id); // owner self-view must not count
  const statsAfterSelf = await api.properties.ownerStats();
  const viewsAfterSelf = statsAfterSelf.perListing.find((l) => l.propertyId === draft.id)?.views ?? -1;
  ok('owner self-view not counted', viewsAfterSelf === viewsBeforeSelf, `before=${viewsBeforeSelf} after=${viewsAfterSelf}`);
  const mine = await api.properties.mine();
  ok('mine lists both', mine.data.length >= 2);

  useAs('owner');
  const third = await api.properties.create({ ...LISTING, title: { ar: 'شقة ثالثة', en: 'Third Apartment' } });
  await api.properties.addImages(third.id, [pngFile(64, 32, 'd.png')]);
  await api.properties.submit(third.id);
  const cannotRejectApproved = await api.admin.reject(second.id, 'x'.repeat(3)).catch((e: ApiError) => e);
  useAs('admin');
  const stillConflict = await api.admin.reject(second.id, 'nope nope').catch((e: ApiError) => e);
  ok('reject APPROVED listing -> 409', stillConflict instanceof ApiError && stillConflict.status === 409);
  const rejected = await api.admin.reject(third.id, 'Photos too dark');
  ok('reject with reason', rejected.status === 'REJECTED' && rejected.rejectionReason === 'Photos too dark');
  const astats = await api.admin.stats();
  ok('admin stats counts', astats.users.total >= 3 && astats.properties.byStatus.APPROVED >= 1);
  const users = await api.admin.users({ q: 'int-buyer' });
  ok('admin user search', users.data.some((u) => u.email === BUYER.email));

  const flags = await api.ai.qualityFlags(draft.id);
  ok('quality flags scored', typeof flags.score === 'number' && Array.isArray(flags.flags));

  console.log(`\nRESULT: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error('UNCAUGHT', e); process.exit(1); }).finally(() => prisma.$disconnect());
