// Pure helpers for the panorama viewer (unit tested). Convention: yaw 0 looks at the centre of the
// equirectangular image; yaw grows to the right; pitch grows upward. World: camera looks down -Z at yaw 0, +X is right.
export const FOV_MIN = 30, FOV_MAX = 100;
export const clampFov = (f: number) => Math.max(FOV_MIN, Math.min(FOV_MAX, f));
export const clampPitch = (p: number) => Math.max(-85, Math.min(85, p));
export const wrapYaw = (y: number) => ((((y + 180) % 360) + 360) % 360) - 180;
export function dirFromAngles(yawDeg: number, pitchDeg: number): [number, number, number] {
  const y = (yawDeg * Math.PI) / 180, p = (pitchDeg * Math.PI) / 180;
  return [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)];
}
export function anglesFromDir(x: number, y: number, z: number) {
  const l = Math.hypot(x, y, z) || 1;
  return { yaw: (Math.atan2(x, -z) * 180) / Math.PI, pitch: (Math.asin(y / l) * 180) / Math.PI };
}
/** Shortest signed yaw difference b - a, in (-180, 180]. */
export const yawDelta = (a: number, b: number) => wrapYaw(b - a);
/** Degrees of rotation per pixel of drag for a given fov and viewport height. */
export const degPerPixel = (fov: number, viewportH: number) => fov / Math.max(1, viewportH);
export function newId(prefix: string) { return `${prefix}_${Math.random().toString(36).slice(2, 8)}`; }
export function isPanoRatio(w: number, h: number) { return h > 0 && Math.abs(w / h - 2) < 0.15; }
export function fitTextureSize(w: number, h: number, max: number) { const s = Math.min(1, max / Math.max(w, h)); return { w: Math.floor(w * s), h: Math.floor(h * s), scaled: s < 1 }; }

// ---- Contract adapters: API angles are radians, the viewer works in degrees ----
export const rad2deg = (r: number) => (r * 180) / Math.PI;
export const deg2rad = (d: number) => (d * Math.PI) / 180;
export interface ViewerHotspot { id: string; yaw: number; pitch: number; targetSceneId: string; label?: string }
export function toViewerHotspot(h: { id: string; yaw: number; pitch: number; targetSceneId: string; label?: { en: string; ar: string } }, locale: 'en' | 'ar'): ViewerHotspot {
  return { id: h.id, yaw: rad2deg(h.yaw), pitch: rad2deg(h.pitch), targetSceneId: h.targetSceneId, label: h.label ? (locale === 'ar' ? h.label.ar || h.label.en : h.label.en || h.label.ar) : undefined };
}
