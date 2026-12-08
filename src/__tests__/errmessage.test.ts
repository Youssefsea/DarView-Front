import { describe, it, expect } from 'vitest';
import { errMessage } from '@/lib/hooks';
import { ApiError } from '@/lib/api/client';
import { dicts as dict } from '@/lib/i18n/dict';
const t = (k: string) => `T:${k}`;
describe('errMessage', () => {
  it('maps the tour cap errors to translation keys', () => {
    expect(errMessage(new ApiError(422, 'VALIDATION_ERROR' as any, 'A scene can have at most 50 hotspots'), t)).toBe('T:ed.maxHotspots');
    expect(errMessage(new ApiError(422, 'VALIDATION_ERROR' as any, 'A tour can have at most 60 scenes'), t)).toBe('T:ed.maxScenes');
    expect(errMessage(new ApiError(422, 'VALIDATION_ERROR' as any, 'A listing can have at most 40 photos (35 already uploaded)'), t)).toBe('T:ed.maxPhotos');
    expect(errMessage(new ApiError(422, 'VALIDATION_ERROR' as any, 'A listing can have at most 60 panoramas'), t)).toBe('T:ed.maxPanos');
  });
  it('keeps other server messages and maps network errors', () => {
    expect(errMessage(new ApiError(409, 'CONFLICT' as any, 'A scene already uses order 1'), t)).toBe('T:err.conflict');
    for (const [st, k] of [[404, 'err.notFound'], [413, 'err.tooLarge'], [415, 'err.badType'], [429, 'err.rate'], [422, 'err.invalid'], [500, 'common.error']] as const) expect(errMessage(new ApiError(st, 'X' as any, 'English server text'), t)).toBe('T:' + k);
    expect(errMessage(new ApiError(0, 'NETWORK', 'x'), t)).toBe('T:auth.network');
    expect(errMessage(new ApiError(503, 'SERVICE_UNAVAILABLE', 'down'), t)).toBe('T:auth.network');
  });
  it('has both keys in en and ar', () => {
    for (const k of ['ed.maxHotspots', 'ed.maxScenes', 'ed.maxPhotos', 'ed.maxPanos', 'err.notFound', 'err.conflict', 'err.invalid', 'err.tooLarge', 'err.badType', 'err.rate']) { expect((dict as any).en[k]).toBeTruthy(); expect((dict as any).ar[k]).toBeTruthy(); }
  });
});
