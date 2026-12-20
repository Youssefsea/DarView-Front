import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { dicts } from '@/lib/i18n/dict';
const en = dicts.en as Record<string, string>; const ar = dicts.ar as Record<string, string>;
describe('dictionary', () => {
  it('has both locales with identical keys', () => { expect(en && ar).toBeTruthy(); expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort()); });
  it('has no empty values', () => { for (const k of Object.keys(en)) { expect(en[k], k).toBeTruthy(); expect(ar[k], k).toBeTruthy(); } });
  it("every t('literal') used in source exists", () => {
    const files: string[] = []; const walk = (p: string) => { for (const f of readdirSync(p)) { const q = path.join(p, f); statSync(q).isDirectory() ? (f !== '__tests__' && walk(q)) : /\.tsx?$/.test(f) && files.push(q); } }; walk(path.resolve(__dirname, '..'));
    const missing: string[] = []; for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\bt\('([a-z0-9_.-]+)'/gi)) if (!(m[1] in en)) missing.push(`${path.basename(f)}:${m[1]}`);
    expect(missing).toEqual([]);
  });
});
