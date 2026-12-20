'use client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, forwardRef } from 'react';
import type { ViewerHotspot as Hotspot } from '@/lib/pano';
import { anglesFromDir, clampFov, clampPitch, degPerPixel, dirFromAngles, fitTextureSize, wrapYaw, yawDelta } from '@/lib/pano';
import { useI18n } from '@/lib/i18n';

export interface ViewState { yaw: number; pitch: number; fov: number }
export interface PanoViewerHandle { zoom: (d: number) => void; getView: () => ViewState; setView: (v: Partial<ViewState>) => void; fullscreen: () => void }
interface Props {
  panoramaUrl: string; sceneKey: string; initialYaw?: number; initialPitch?: number; hotspots: Hotspot[];
  labelFor?: (h: Hotspot) => string;
  onHotspot?: (h: Hotspot) => void;
  mode?: 'view' | 'edit'; placing?: boolean; selectedHotspot?: string | null;
  onPick?: (a: { yaw: number; pitch: number }) => void;
  onMoveHotspot?: (id: string, a: { yaw: number; pitch: number }) => void;
  onSelectHotspot?: (id: string) => void;
  onLoadState?: (s: 'loading' | 'ready' | 'error') => void;
  className?: string; autoRotate?: boolean; onAutoRotateChange?: (b: boolean) => void;
}

interface Shared { view: ViewState; vel: { yaw: number; pitch: number }; dragging: boolean; interacted: boolean; flyTo: null | { yaw: number; pitch: number; fov: number; t: number }; autoRotate: boolean }

function loadTexture(url: string, maxSize: number, signal: { cancelled: boolean }): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (signal.cancelled) return reject(new Error('cancelled'));
      const { w, h, scaled } = fitTextureSize(img.naturalWidth, img.naturalHeight, maxSize);
      let tex: THREE.Texture;
      if (scaled) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(img, 0, 0, w, h); tex = new THREE.CanvasTexture(c); }
      else tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = () => reject(new Error('load'));
    img.src = url;
  });
}

function Sphere({ tex, opacity, radius, order }: { tex: THREE.Texture; opacity: number; radius: number; order: number }) {
  // scale x -1 + rotation.y -90deg: image centre faces yaw 0 (-Z) and u grows to the right when viewed from inside.
  return (
    <mesh scale={[-1, 1, 1]} rotation={[0, -Math.PI / 2, 0]} renderOrder={order}>
      <sphereGeometry args={[radius, 64, 40]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} transparent={opacity < 1} opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Rig({ shared, hotspots, hsRefs, sceneRefs }: { shared: React.MutableRefObject<Shared>; hotspots: Hotspot[]; hsRefs: React.MutableRefObject<Map<string, HTMLElement>>; sceneRefs: React.MutableRefObject<{ camera: THREE.PerspectiveCamera | null; size: { w: number; h: number } }> }) {
  const { camera, size, gl } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => { sceneRefs.current.camera = camera as THREE.PerspectiveCamera; sceneRefs.current.size = { w: size.width, h: size.height }; }, [camera, size, sceneRefs]);
  useEffect(() => { (camera as THREE.PerspectiveCamera).rotation.order = 'YXZ'; }, [camera]);
  useFrame((_, dt) => {
    const s = shared.current; const cam = camera as THREE.PerspectiveCamera;
    if (s.flyTo) {
      s.flyTo.t = Math.min(1, s.flyTo.t + dt / 0.55); const k = 1 - Math.pow(1 - s.flyTo.t, 3);
      s.view.yaw = wrapYaw(s.view.yaw + yawDelta(s.view.yaw, s.flyTo.yaw) * Math.min(1, k * 0.35 + dt * 4));
      s.view.pitch += (s.flyTo.pitch - s.view.pitch) * Math.min(1, dt * 6); s.view.fov += (s.flyTo.fov - s.view.fov) * Math.min(1, dt * 5);
    } else if (!s.dragging) {
      if (Math.abs(s.vel.yaw) > 0.01 || Math.abs(s.vel.pitch) > 0.01) {
        s.view.yaw = wrapYaw(s.view.yaw + s.vel.yaw * dt); s.view.pitch = clampPitch(s.view.pitch + s.vel.pitch * dt);
        const d = Math.pow(0.002, dt); s.vel.yaw *= d; s.vel.pitch *= d;
      } else if (s.autoRotate && !s.interacted) s.view.yaw = wrapYaw(s.view.yaw + 6 * dt);
    }
    cam.fov = s.view.fov; cam.rotation.y = -(s.view.yaw * Math.PI) / 180; cam.rotation.x = (s.view.pitch * Math.PI) / 180; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    for (const h of hotspots) {
      const el = hsRefs.current.get(h.id); if (!el) continue;
      const d = dirFromAngles(h.yaw, h.pitch); v.set(d[0], d[1], d[2]);
      const front = v.dot(fwd) > 0.05; v.multiplyScalar(100).project(cam);
      if (!front || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.15) { el.style.visibility = 'hidden'; continue; }
      el.style.visibility = 'visible'; el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(-50%,-50%)`;
    }
  });
  useEffect(() => { gl.setClearColor('#0A1626'); }, [gl]);
  return null;
}

function Scene({ tex, prev, fade }: { tex: THREE.Texture | null; prev: THREE.Texture | null; fade: number }) {
  return (<>{prev && <Sphere tex={prev} opacity={1} radius={500} order={0} />}{tex && <Sphere tex={tex} opacity={prev ? fade : 1} radius={490} order={1} />}</>);
}

export const PanoViewer = forwardRef<PanoViewerHandle, Props>(function PanoViewer(props, ref) {
  const { panoramaUrl, sceneKey, initialYaw = 0, initialPitch = 0, hotspots, labelFor, onHotspot, mode = 'view', placing, selectedHotspot, onPick, onMoveHotspot, onSelectHotspot, onLoadState, className = '', autoRotate = false } = props;
  const { t } = useI18n();
  const wrap = useRef<HTMLDivElement>(null);
  const shared = useRef<Shared>({ view: { yaw: initialYaw, pitch: initialPitch, fov: 75 }, vel: { yaw: 0, pitch: 0 }, dragging: false, interacted: false, flyTo: null, autoRotate });
  const hsRefs = useRef(new Map<string, HTMLElement>());
  const sceneRefs = useRef<{ camera: THREE.PerspectiveCamera | null; size: { w: number; h: number } }>({ camera: null, size: { w: 1, h: 1 } });
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const [prev, setPrev] = useState<THREE.Texture | null>(null);
  const [fade, setFade] = useState(1);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [webglOk, setWebglOk] = useState(true);
  const texRef = useRef<THREE.Texture | null>(null);
  const lastKey = useRef<string | null>(null);

  useEffect(() => { shared.current.autoRotate = autoRotate; }, [autoRotate]);
  const report = useCallback((s: 'loading' | 'ready' | 'error') => { setState(s); onLoadState?.(s); }, [onLoadState]);

  useEffect(() => { // WebGL capability check
    try { const c = document.createElement('canvas'); if (!(c.getContext('webgl2') || c.getContext('webgl'))) setWebglOk(false); } catch { setWebglOk(false); }
  }, []);

  // Load panorama whenever the scene changes; cross-fade from the previous one.
  useEffect(() => {
    const signal = { cancelled: false }; report('loading');
    const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const max = coarse ? 4096 : 8192;
    loadTexture(panoramaUrl, max, signal).then((nt) => {
      if (signal.cancelled) { nt.dispose(); return; }
      const old = texRef.current; texRef.current = nt;
      const first = lastKey.current === null; lastKey.current = sceneKey;
      if (first || !old) { setPrev(null); setTex(nt); setFade(1); }
      else {
        setPrev(old); setTex(nt); setFade(0);
        const s = shared.current; s.flyTo = null; s.view.yaw = initialYaw; s.view.pitch = initialPitch; s.view.fov = 62; s.vel = { yaw: 0, pitch: 0 };
        const t0 = performance.now();
        const step = () => { const k = Math.min(1, (performance.now() - t0) / 800); setFade(k); s.view.fov += (75 - s.view.fov) * 0.08; if (k < 1 && !signal.cancelled) requestAnimationFrame(step); else { setPrev(null); old.dispose(); } };
        requestAnimationFrame(step);
      }
      if (first) { shared.current.view.yaw = initialYaw; shared.current.view.pitch = initialPitch; }
      report('ready');
    }).catch((e) => { if (!signal.cancelled && e.message !== 'cancelled') report('error'); });
    return () => { signal.cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panoramaUrl, sceneKey, attempt]);
  useEffect(() => () => { texRef.current?.dispose(); }, []);

  const pickAt = useCallback((clientX: number, clientY: number) => {
    const el = wrap.current; const cam = sceneRefs.current.camera; if (!el || !cam) return null;
    const r = el.getBoundingClientRect(); const ndc = new THREE.Vector3(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1), 0.5).unproject(cam).sub(cam.position).normalize();
    return anglesFromDir(ndc.x, ndc.y, ndc.z);
  }, []);

  useImperativeHandle(ref, () => ({
    zoom: (d) => { const s = shared.current; s.interacted = true; s.view.fov = clampFov(s.view.fov + d); },
    getView: () => ({ ...shared.current.view }), setView: (v) => Object.assign(shared.current.view, v),
    fullscreen: () => { const el = wrap.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.(); },
  }), []);

  // Pointer interaction: drag to rotate, wheel/pinch to zoom, keyboard.
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const s = shared.current; const pts = new Map<number, { x: number; y: number }>(); let pinch = 0; let moved = 0; let last = { x: 0, y: 0, t: 0 };
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('[data-hotspot],[data-ui]')) return;
      el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); s.dragging = true; s.interacted = true; s.flyTo = null; s.vel = { yaw: 0, pitch: 0 }; moved = 0; last = { x: e.clientX, y: e.clientY, t: performance.now() };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId)!;
      if (pts.size === 2) { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); s.view.fov = clampFov(s.view.fov * (pinch / Math.max(1, d))); pinch = d; return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved += Math.abs(dx) + Math.abs(dy);
      const k = degPerPixel(s.view.fov, el.clientHeight); const now = performance.now(); const dtm = Math.max(1, now - last.t) / 1000;
      s.view.yaw = wrapYaw(s.view.yaw - dx * k); s.view.pitch = clampPitch(s.view.pitch + dy * k);
      s.vel = { yaw: (-dx * k) / dtm * 0.6, pitch: (dy * k) / dtm * 0.6 }; last = { x: e.clientX, y: e.clientY, t: now };
    };
    const up = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (pts.size === 0) { s.dragging = false; if (performance.now() - last.t > 80) s.vel = { yaw: 0, pitch: 0 }; }
      if (mode === 'edit' && placing && moved < 6 && pts.size === 0) { const a = pickAt(e.clientX, e.clientY); if (a) onPick?.(a); }
    };
    const wheel = (e: WheelEvent) => { e.preventDefault(); s.interacted = true; s.view.fov = clampFov(s.view.fov + e.deltaY * 0.04); };
    const key = (e: KeyboardEvent) => {
      const m: Record<string, [number, number, number]> = { ArrowLeft: [-6, 0, 0], ArrowRight: [6, 0, 0], ArrowUp: [0, 6, 0], ArrowDown: [0, -6, 0], '+': [0, 0, -6], '=': [0, 0, -6], '-': [0, 0, 6] };
      const d = m[e.key]; if (!d) return; e.preventDefault(); s.interacted = true; s.view.yaw = wrapYaw(s.view.yaw + d[0]); s.view.pitch = clampPitch(s.view.pitch + d[1]); s.view.fov = clampFov(s.view.fov + d[2]);
      el.dataset.yaw = s.view.yaw.toFixed(2); // test hook: lets e2e assert keyboard control
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('keydown', key);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); el.removeEventListener('keydown', key); };
  }, [mode, placing, onPick, pickAt]);

  const clickHotspot = (h: Hotspot) => {
    if (mode === 'edit') { onSelectHotspot?.(h.id); return; }
    shared.current.flyTo = { yaw: h.yaw, pitch: h.pitch, fov: 52, t: 0 }; shared.current.interacted = true;
    setTimeout(() => onHotspot?.(h), 380);
  };
  const dragHotspot = (e: React.PointerEvent, h: Hotspot) => {
    if (mode !== 'edit') return; e.stopPropagation(); onSelectHotspot?.(h.id);
    const mv = (ev: PointerEvent) => { const a = pickAt(ev.clientX, ev.clientY); if (a) onMoveHotspot?.(h.id, a); };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };

  if (!webglOk) return <div className={`grid place-items-center bg-night text-paper ${className}`} role="alert"><p className="text-sm px-6 text-center">{t('tour.error')} (WebGL)</p></div>;
  return (
    <div ref={wrap} tabIndex={0} role="application" aria-label={t('tour.panorama')} data-testid="pano-viewer" data-state={state}
      className={`overflow-hidden bg-night touch-none select-none outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-paper/70 ${placing ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'} ${className}`}>
      <Canvas dpr={[1, 2]} camera={{ fov: 75, near: 0.1, far: 1100, position: [0, 0, 0.001] }} gl={{ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        onCreated={({ gl }) => { gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); report('error'); }); }}>
        <Rig shared={shared} hotspots={hotspots} hsRefs={hsRefs} sceneRefs={sceneRefs} />
        <Scene tex={tex} prev={prev} fade={fade} />
      </Canvas>
      <div className="absolute inset-0 pointer-events-none" aria-hidden={false}>
        {hotspots.map((h) => (
          <div key={h.id} ref={(el) => { if (el) hsRefs.current.set(h.id, el); else hsRefs.current.delete(h.id); }} className="absolute top-0 start-0 will-change-transform pointer-events-auto" style={{ visibility: 'hidden' }} data-hotspot data-testid="hotspot">
            <button onClick={() => clickHotspot(h)} onPointerDown={(e) => dragHotspot(e, h)} aria-label={`${t('tour.goTo')} ${labelFor?.(h) ?? h.label ?? ''}`} className="group relative grid place-items-center size-11 touch-none">
              <span className="absolute inset-1 rounded-full bg-paper/30 animate-ring" />
              <span className={`relative grid place-items-center size-9 rounded-full border-2 bg-ink/70 backdrop-blur text-paper transition group-hover:scale-110 group-hover:bg-clay ${selectedHotspot === h.id ? 'border-clay ring-2 ring-paper' : 'border-paper'}`}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
              </span>
              <span className="pointer-events-none absolute top-full mt-1 whitespace-nowrap bg-ink/85 text-paper text-[11px] px-2 py-1 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition">{labelFor?.(h) ?? h.label}</span>
            </button>
          </div>
        ))}
      </div>
      {state === 'loading' && <div className="absolute inset-0 grid place-items-center bg-night/70 text-paper" role="status" data-testid="pano-loading"><div className="flex items-center gap-3 text-sm"><span className="size-4 rounded-full border-2 border-clay border-t-transparent animate-spin" />{t('tour.loading')}</div></div>}
      {state === 'error' && <div className="absolute inset-0 grid place-items-center bg-night text-paper" role="alert" data-testid="pano-error"><div className="text-center"><p className="mb-4 text-sm">{t('tour.error')}</p><button className="btn-line text-paper border-paper/40" onClick={() => setAttempt((a) => a + 1)} data-ui>{t('tour.retry')}</button></div></div>}
    </div>
  );
});
