import { describe, it, expect } from 'vitest';
import { validImage } from '@/lib/utils';
const f = (size: number, type = 'image/jpeg') => ({ size, type }) as File;
const MB = 1024 * 1024;
describe('photo size limit mirrors the server (8 MB)', () => {
  it('accepts 8 MB exactly', () => expect(validImage(f(8 * MB))).toBe(true));
  it('refuses 9 MB (server answers 413)', () => expect(validImage(f(9 * MB))).toBe(false));
  it('refuses non-images', () => expect(validImage(f(1000, 'application/pdf'))).toBe(false));
});
