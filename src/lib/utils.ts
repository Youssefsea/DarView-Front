export const cn = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export const pricePerM2 = (price: number, area: number) => (area > 0 ? Math.round(price / area) : 0);
export const waLink = (digits: string, text: string) => `https://wa.me/${digits.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
export const clampPitch = (p: number) => Math.max(-85, Math.min(85, p));
export const wrapYaw = (y: number) => ((((y + 180) % 360) + 360) % 360) - 180;
/** Convert yaw/pitch (degrees) to a unit direction on the panorama sphere (yaw 0 = +Z axis forward, right-handed y-up). */
export function sphToVec(yawDeg: number, pitchDeg: number, r = 1): [number, number, number] {
  const y = (yawDeg * Math.PI) / 180, p = (pitchDeg * Math.PI) / 180;
  return [r * Math.cos(p) * Math.sin(y), r * Math.sin(p), r * Math.cos(p) * Math.cos(y)];
}
export function vecToSph(x: number, y: number, z: number): { yaw: number; pitch: number } {
  const l = Math.hypot(x, y, z) || 1;
  return { yaw: (Math.atan2(x, z) * 180) / Math.PI, pitch: (Math.asin(y / l) * 180) / Math.PI };
}
export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
export const validImage = (f: File) => /^image\/(jpe?g|png|webp)$/.test(f.type) && f.size <= 8 * 1024 * 1024;
