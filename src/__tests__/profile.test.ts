import { describe, it, expect } from 'vitest';
import { validateProfile } from '@/lib/profileValidation';
const ok = { name: 'Test User', phone: '+201001234567', whatsapp: '', bio: '' };
describe('profile validation mirrors the backend', () => {
  it('accepts valid input, with and without whatsapp', () => { expect(validateProfile(ok)).toEqual({}); expect(validateProfile({ ...ok, whatsapp: '+201001234567' })).toEqual({}); });
  it.each([['name 1 char', { name: 'A' }, 'name'], ['name 81 chars', { name: 'a'.repeat(81) }, 'name'], ['bad phone', { phone: '0100' }, 'phone'], ['bad whatsapp', { whatsapp: 'abc' }, 'whatsapp'], ['bio 501 chars', { bio: 'a'.repeat(501) }, 'bio']])('rejects %s', (_n, patch, key) => expect(validateProfile({ ...ok, ...patch })[key]).toBeTruthy());
  it('accepts boundaries', () => expect(validateProfile({ ...ok, name: 'a'.repeat(80), bio: 'a'.repeat(500) })).toEqual({}));
});
