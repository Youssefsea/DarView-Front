'use client';
import dynamic from 'next/dynamic';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { Tour } from '@/lib/api/types';
import { useI18n } from '@/lib/i18n';
import { rad2deg, toViewerHotspot } from '@/lib/pano';
import type { PanoViewerHandle } from './PanoViewer';

export const PanoViewer = dynamic(() => import('./PanoViewer').then((m) => m.PanoViewer), { ssr: false, loading: () => <div className="size-full bg-night" /> });

function IconBtn({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return <button data-ui aria-label={label} title={label} aria-pressed={active} onClick={onClick} className={`size-11 grid place-items-center border border-paper/30 backdrop-blur bg-ink/50 text-paper hover:bg-clay hover:border-clay transition ${active ? 'bg-clay border-clay' : ''}`}>{children}</button>;
}
export function TourPlayer({ tour, className = 'h-[100svh]', title, onClose }: { tour: Tour; className?: string; title?: string; onClose?: () => void }) {
  const { t, pick, locale } = useI18n();
  const [sceneId, setSceneId] = useState(tour.startSceneId ?? tour.scenes[0]?.id);
  const [auto, setAuto] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const ref = useRef<PanoViewerHandle>(null);
  const scene = tour.scenes.find((s) => s.id === sceneId) ?? tour.scenes[0];
  const go = useCallback((id: string) => { if (tour.scenes.some((s) => s.id === id)) setSceneId(id); }, [tour.scenes]);
  const nameOf = useCallback((id: string) => { const s = tour.scenes.find((x) => x.id === id); return s ? pick(s.name.en, s.name.ar) : ''; }, [tour.scenes, pick]);
  const hotspots = useMemo(() => (scene?.hotspots ?? []).map((h) => toViewerHotspot(h, locale)), [scene, locale]);
  if (!scene) return null;
  return (
    <div className={`relative ${className}`} data-testid="tour-player" data-scene={scene.id}>
      <PanoViewer ref={ref} className="absolute inset-0" panoramaUrl={scene.panoramaUrl} sceneKey={scene.id} initialYaw={rad2deg(scene.initialYaw)} initialPitch={rad2deg(scene.initialPitch)} hotspots={hotspots}
        labelFor={(h) => nameOf(h.targetSceneId) || h.label || ''} onHotspot={(h) => go(h.targetSceneId)} autoRotate={auto} />
      <div className="absolute top-4 start-4 end-4 flex items-start justify-between gap-3 pointer-events-none" data-ui>
        <div className="pointer-events-auto bg-ink/60 backdrop-blur text-paper px-4 py-3 max-w-[70%]">
          {title && <p className="kicker !text-paper/70">{title}</p>}
          <p className="font-display text-xl leading-tight" data-testid="scene-name">{pick(scene.name.en, scene.name.ar)}</p>
        </div>
        {onClose && <button data-ui onClick={onClose} className="pointer-events-auto btn bg-ink/60 backdrop-blur text-paper border border-paper/30 hover:bg-clay">{t('common.close')}</button>}
      </div>
      <div className="absolute bottom-4 end-4 flex flex-col gap-2" data-ui>
        <IconBtn label={t('tour.zoomIn')} onClick={() => ref.current?.zoom(-10)}><svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.8"><path d="M8 2v12M2 8h12" /></svg></IconBtn>
        <IconBtn label={t('tour.zoomOut')} onClick={() => ref.current?.zoom(10)}><svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.8"><path d="M2 8h12" /></svg></IconBtn>
        <IconBtn label={t('tour.autorotate')} active={auto} onClick={() => setAuto(!auto)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 12a8 8 0 1 1-3-6.2M20 4v5h-5" /></svg></IconBtn>
        <IconBtn label={t('tour.fullscreen')} onClick={() => ref.current?.fullscreen()}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" /></svg></IconBtn>
      </div>
      <div className="absolute bottom-4 start-4 max-w-[calc(100%-6rem)]" data-ui>
        <button data-ui className="lg:hidden btn bg-ink/60 backdrop-blur text-paper border border-paper/30 mb-2" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}>{t('tour.rooms')} ({tour.scenes.length})</button>
        <ul className={`${listOpen ? 'flex' : 'hidden'} lg:flex flex-wrap gap-2`} aria-label={t('tour.rooms')}>
          {tour.scenes.map((s) => (
            <li key={s.id}><button data-ui data-testid="room-btn" aria-current={s.id === scene.id} onClick={() => go(s.id)} className={`px-3 py-2 min-h-[40px] text-xs font-semibold backdrop-blur border transition ${s.id === scene.id ? 'bg-paper text-ink border-paper' : 'bg-ink/55 text-paper border-paper/30 hover:bg-clay hover:border-clay'}`}>{pick(s.name.en, s.name.ar)}</button></li>
          ))}
        </ul>
      </div>
      <p className="absolute bottom-4 inset-x-0 text-center text-[11px] tracking-wider2 uppercase text-paper/60 pointer-events-none hidden lg:block">{t('tour.drag')}</p>
    </div>
  );
}
