import { describe, it, expect } from 'vitest';
import { dirFromAngles, anglesFromDir, wrapYaw, clampFov, FOV_MIN, FOV_MAX, fitTextureSize, isPanoRatio, rad2deg, deg2rad } from '@/lib/pano';
import { pricePerM2, waLink, validEmail } from '@/lib/utils';
describe('pano math', () => {
  it('round-trips angles through direction vectors', () => {
    for (const [y, p] of [[0, 0], [45, 10], [-120, -30], [170, 60]]) { const d = dirFromAngles(y, p); const a = anglesFromDir(...d); expect(a.yaw).toBeCloseTo(y, 4); expect(a.pitch).toBeCloseTo(p, 4); }
  });
  it('wraps yaw into [-180,180)', () => { expect(wrapYaw(190)).toBe(-170); expect(wrapYaw(-190)).toBe(170); expect(wrapYaw(360)).toBe(0); });
  it('clamps fov', () => { expect(clampFov(5)).toBe(FOV_MIN); expect(clampFov(500)).toBe(FOV_MAX); expect(clampFov(70)).toBe(70); });
  it('detects 2:1 panoramas', () => { expect(isPanoRatio(4096, 2048)).toBe(true); expect(isPanoRatio(1000, 1000)).toBe(false); expect(isPanoRatio(10, 0)).toBe(false); });
  it('fits texture size preserving ratio', () => { const r = fitTextureSize(8192, 4096, 4096); expect(r).toMatchObject({ w: 4096, h: 2048, scaled: true }); expect(fitTextureSize(1000, 500, 4096)).toMatchObject({ w: 1000, h: 500, scaled: false }); });
  it('converts rad/deg', () => { expect(rad2deg(Math.PI)).toBeCloseTo(180); expect(deg2rad(90)).toBeCloseTo(Math.PI / 2); });
});
describe('utils', () => {
  it('price per m2', () => { expect(pricePerM2(1000000, 100)).toBe(10000); expect(pricePerM2(5, 0)).toBe(0); });
  it('whatsapp link strips non-digits and encodes text', () => { expect(waLink('+20 110 469', 'hi there')).toBe('https://wa.me/20110469?text=hi%20there'); });
  it('validates email', () => { expect(validEmail('a@b.co')).toBe(true); expect(validEmail('nope')).toBe(false); });
});
