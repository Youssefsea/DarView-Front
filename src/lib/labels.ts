import type { PropertyType } from './api/types';
export const PROPERTY_TYPES: PropertyType[] = ['APARTMENT', 'VILLA', 'STUDIO', 'DUPLEX', 'PENTHOUSE', 'OFFICE', 'LAND', 'COMMERCIAL'];
// The picker used to offer six cities while the listings also used New Cairo, Sheikh Zayed and
// 6th of October: those three had no name in either language, so an Arabic page printed the stored
// English city, the filter could not narrow to them and an owner had to file a New Cairo home
// under Cairo. The list is the vocabulary the picker, the filter and the labels share.
export const CITIES = ['Cairo', 'Giza', 'Alexandria', 'New Cairo', 'Sheikh Zayed', '6th of October', 'North Coast', 'Sharm El Sheikh', 'Hurghada'];
// The stored value stays English: it is what the search filter matches on and what a listing saved
// before this existed carries. Only the label changes, and only for the six cities the picker offers.
const CITY_KEYS: Record<string, Key> = {
  Cairo: 'city.cairo', Giza: 'city.giza', Alexandria: 'city.alexandria',
  'New Cairo': 'city.newCairo', 'Sheikh Zayed': 'city.sheikhZayed', '6th of October': 'city.october6',
  'North Coast': 'city.northCoast', 'Sharm El Sheikh': 'city.sharm', Hurghada: 'city.hurghada',
};
export const cityLabel = (t: (k: Key) => string, city?: string | null) => {
  if (!city) return '';
  const k = CITY_KEYS[city.trim()];
  return k ? t(k) : city;
};
import type { Key } from '@/lib/i18n/dict';
export const amenityLabel = (t: (k: Key) => string, a: string) => { const k = `am.${a.trim().toLowerCase().replace(/[-\s]+/g, '_')}` as Key; const v = t(k); return v === k ? a.replace(/[-_]/g, ' ') : v; };
export const AMENITIES = ['parking', 'elevator', 'balcony', 'garden', 'pool', 'security', 'gym', 'central_ac'];

// The account roles are stored as BUYER / OWNER / ADMIN and the profile page already names them in
// both languages. The admin users screen printed the stored value itself, so an Arabic admin read
// "BUYER" in the role menu and "BUYER → OWNER?" in the confirm.
export const ROLES = ['BUYER', 'OWNER', 'ADMIN'] as const;
export type RoleName = (typeof ROLES)[number];
const ROLE_KEYS: Record<string, Key> = { BUYER: 'profile.roleBUYER', OWNER: 'profile.roleOWNER', ADMIN: 'profile.roleADMIN' };
export const roleLabel = (t: (k: Key) => string, role?: string | null) => {
  if (!role) return '';
  const k = ROLE_KEYS[role];
  return k ? t(k) : role;
};
