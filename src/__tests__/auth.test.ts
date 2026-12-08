import { describe, it, expect } from 'vitest';
import { validateAuth } from '@/components/AuthForm';
import { dicts } from '@/lib/i18n/dict';
const ok = { name: 'Test User', email: 'a@b.co', phone: '+201001234567', password: 'Passw0rd1' };
describe('register password rule matches the backend (8-72 chars, letter + digit)', () => {
  it('accepts a valid password', () => expect(validateAuth('register', ok)).toEqual({}));
  it.each([['no digit', 'abcdefgh'], ['no letter', '12345678'], ['too short', 'Ab1'], ['73 chars', 'Aa1'.repeat(24) + 'A']])('rejects %s', (_n, password) => {
    expect(validateAuth('register', { ...ok, password }).password).toBe('auth.minPass');
  });
  it('login only requires a password to be present', () => expect(validateAuth('login', { ...ok, password: 'x' })).toEqual({}));
  it('the message names the letter+number rule in both languages', () => {
    expect(dicts.en['auth.minPass']).toContain('letter and a number');
    expect(dicts.ar['auth.minPass']).toContain('حرف ورقم');
  });
});

describe('register name and email caps mirror the backend (name 80, email 255)', () => {
  it.each([['name 81 chars', { name: 'a'.repeat(81) }, 'name'], ['email 256 chars', { email: 'a'.repeat(250) + '@b.com' }, 'email']])('rejects %s', (_n, patch, key) => {
    expect(validateAuth('register', { ...ok, ...patch })[key]).toBeTruthy();
  });
  it('accepts a name of 80 characters', () => expect(validateAuth('register', { ...ok, name: 'a'.repeat(80) })).toEqual({}));
});
