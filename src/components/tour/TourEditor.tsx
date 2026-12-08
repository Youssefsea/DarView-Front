'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import type { Panorama, Property, Tour, TourScene } from '@/lib/api/types';
import { useI18n } from '@/lib/i18n';
import { deg2rad, isPanoRatio, rad2deg, toViewerHotspot } from '@/lib/pano';
import { TourPlayer, PanoViewer } from './TourPlayer';
import type { PanoViewerHandle } from './PanoViewer';
import { useToasts } from '@/stores/ui';
import { errMessage } from '@/lib/hooks';
import { ApiError } from '@/lib/api/client';
import { ErrorState, Skeleton } from '../ui/States';
import { TextField, SelectField } from '../ui/Field';

const MAX_SCENES = 60; // mirrors MAX_SCENES_PER_TOUR in the API
const MAX_HOTSPOTS = 50; // mirrors MAX_HOTSPOTS_PER_SCENE in the API

function readSize(file: File): Promise<{ w: number; h: number }> {
  return new Promise((res, rej) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => { res({ w: i.naturalWidth, h: i.naturalHeight }); URL.revokeObjectURL(u); }; i.onerror = () => { rej(new Error('bad image')); URL.revokeObjectURL(u); }; i.src = u; });
}

export function TourEditor({ property, tour }: { property: Property; tour: Tour }) {
  const { t, pick, locale, fmt } = useI18n(); const qc = useQueryClient(); const push = useToasts((s) => s.push);
  const [sel, setSel] = useState<string | null>(tour.startSceneId ?? tour.scenes[0]?.id ?? null);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [placing, setPlacing] = useState(false); const [target, setTarget] = useState(''); const [label, setLabel] = useState('');
  useEffect(() => { if (!placing) return; const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setPlacing(false); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [placing]);
  const [selH, setSelH] = useState<string | null>(null); const [drag, setDrag] = useState<{ id: string; yaw: number; pitch: number } | null>(null); const [confirmRoom, setConfirmRoom] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [newName, setNewName] = useState(''); const [newNameAr, setNewNameAr] = useState(''); const [file, setFile] = useState<File | null>(null); const [existing, setExisting] = useState(''); const [fileErr, setFileErr] = useState('');
  const ref = useRef<PanoViewerHandle>(null); const moveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refresh = useCallback(async () => { await Promise.all([qc.invalidateQueries({ queryKey: ['tour-edit', property.id] }), qc.invalidateQueries({ queryKey: ['property-edit', property.id] })]); }, [qc, property.id]);
  const scenes = tour.scenes; const scene = scenes.find((s) => s.id === sel) ?? scenes[0];
  useEffect(() => { if (!scene && scenes[0]) setSel(scenes[0].id); }, [scene, scenes]);
  useEffect(() => { setPlacing(false); setSelH(null); setTarget(''); }, [sel]);
  const run = async (fn: () => Promise<unknown>, ok?: string) => { try { await fn(); await refresh(); if (ok) push(ok); return true; } catch (e) { push(errMessage(e, t), 'err'); return false; } };
  const used = new Set(scenes.map((s) => s.panoramaId)); const unused: Panorama[] = property.panoramas.filter((p) => !used.has(p.id));

  const onPickFile = async (f: File | null) => {
    setFileErr(''); setFile(null); if (!f) return;
    if (!/^image\/(jpe?g|png|webp)$/.test(f.type) || f.size > 25 * 1024 * 1024) { setFileErr(t('ed.badFile')); return; }
    try { const { w, h } = await readSize(f); if (!isPanoRatio(w, h) && w / h < 1.95) { setFileErr(t('ed.badRatio')); return; } } catch { setFileErr(t('ed.badFile')); return; }
    setFile(f);
  };
  const addScene = async () => {
    if (!newName.trim() && !newNameAr.trim()) { push(t('ed.roomNameReq'), 'err'); return; }
    if (!file && !existing) { push(t('ed.pickPano'), 'err'); return; }
    setBusy(true);
    const ok = await run(async () => { const pid = existing || (await api.properties.uploadPanorama(property.id, file!)).id; const name = { en: newName.trim() || newNameAr.trim(), ar: newNameAr.trim() || newName.trim() }; const s = await api.tours.addScene(property.id, { name, panoramaId: pid }); setSel(s.id); }, t('ed.saved'));
    setBusy(false); if (ok) { setNewName(''); setNewNameAr(''); setFile(null); setExisting(''); }
  };
  const rename = (s: TourScene, en: string, ar: string) => run(() => api.tours.updateScene(s.id, { name: { en: en || ar, ar: ar || en } }), t('ed.saved'));
  const makeStart = (s: TourScene) => run(async () => { const rest = scenes.filter((x) => x.id !== s.id); await api.tours.updateScene(s.id, { order: 0 }); await Promise.all(rest.map((x, i) => api.tours.updateScene(x.id, { order: i + 1 }))); }, t('ed.saved'));
  const swap = (i: number, d: number) => run(async () => { const a = scenes[i], b = scenes[i + d]; if (!a || !b) return; await Promise.all(scenes.map((x, k) => { const nk = k === i ? i + d : k === i + d ? i : k; return x.order === nk ? Promise.resolve() : api.tours.updateScene(x.id, { order: nk }); })); }, t('ed.saved'));
  // The guard before a room and its links go says which room and how much goes with it: the room's
  // own links and every link in the tour pointing here. It is asked in the page, like every other
  // destructive action here, and not through the browser's own dialog: that one shows its buttons in
  // the browser's language, so on an Arabic page the question arrived with English OK / Cancel.
  const removeQuestion = (s: TourScene) => {
    const inbound = scenes.reduce((n, x) => n + x.hotspots.filter((h) => h.targetSceneId === s.id).length, 0);
    return `${t('ed.confirmRemove')}${inbound ? ` ${t('ed.confirmLinks')}: ${inbound}.` : ''}`;
  };
  const removeScene = (s: TourScene) => { setConfirmRoom(null); void run(() => api.tours.deleteScene(s.id), t('ed.saved')); };
  const onPick = useCallback(async (a: { yaw: number; pitch: number }) => {
    if (!scene) return; if (!target) { push(t('ed.noTarget'), 'err'); return; }
    const tg = scenes.find((x) => x.id === target); setPlacing(false);
    await run(() => api.tours.addHotspot(scene.id, { yaw: deg2rad(a.yaw), pitch: deg2rad(a.pitch), targetSceneId: target, label: { en: label || tg?.name.en || '', ar: label || tg?.name.ar || '' } }), t('ed.saved'));
    setLabel('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, target, label, scenes]);
  const onMove = useCallback((id: string, a: { yaw: number; pitch: number }) => {
    setDrag({ id, ...a }); clearTimeout(moveTimer.current);
    moveTimer.current = setTimeout(async () => { await run(() => api.tours.updateHotspot(id, { yaw: deg2rad(a.yaw), pitch: deg2rad(a.pitch) }), t('ed.saved')); setDrag(null); }, 450);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hs = useMemo(() => (scene?.hotspots ?? []).map((h) => { const v = toViewerHotspot(h, locale); return drag?.id === h.id ? { ...v, yaw: drag.yaw, pitch: drag.pitch } : v; }), [scene, drag, locale]);
  const hotspot = scene?.hotspots.find((h) => h.id === selH);
  const setInitial = () => { if (!scene || !ref.current) return; const v = ref.current.getView(); run(() => api.tours.updateScene(scene.id, { initialYaw: deg2rad(v.yaw), initialPitch: deg2rad(v.pitch) }), t('ed.saved')); };
  const others = scenes.filter((s) => s.id !== scene?.id);
  // The dictionary has carried "Unsaved changes" since the first build and nothing ever showed it,
  // and a typed room name is lost the moment you navigate away. Say so, and ask before leaving.
  const [unsavedRename, setUnsavedRename] = useState(false);
  useEffect(() => {
    if (!unsavedRename) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsavedRename]);

  return (
    <div className="container-x py-8" data-testid="tour-editor">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6"><div><p className="kicker"><Link href={`/dashboard/listings/${property.id}`} className="inline-flex items-center min-h-[44px]">{pick(property.title.en, property.title.ar)}</Link></p><h1 className="h-display text-4xl md:text-5xl mt-1">{t('ed.title')}</h1>{unsavedRename && <p className="text-sm text-clay mt-2" data-testid="editor-unsaved" role="status">{t('ed.unsaved')}</p>}</div>
        <div className="flex gap-2" role="tablist"><button role="tab" aria-selected={mode === 'edit'} className={mode === 'edit' ? 'btn-ink' : 'btn-line'} onClick={() => setMode('edit')}>{t('ed.edit')}</button><button role="tab" aria-selected={mode === 'preview'} data-testid="preview-tab" disabled={!scenes.length} className={mode === 'preview' ? 'btn-ink' : 'btn-line'} onClick={() => setMode('preview')}>{t('ed.preview')}</button></div></div>
      {mode === 'preview' && scenes.length > 0 ? <TourPlayer tour={tour} className="h-[70svh] min-h-[420px]" title={pick(property.title.en, property.title.ar)} /> : (
        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[320px_minmax(0,1fr)] gap-8">
          <aside className="space-y-8">
            <section aria-label={t('ed.rooms')}><h2 className="kicker mb-3">{t('ed.rooms')} ({scenes.length})</h2>
              {scenes.length === 0 ? <p className="text-sm text-graphite border border-dashed border-ink/30 p-4">{t('ed.noScenes')}</p> : <ol className="space-y-2" data-testid="scene-list">{scenes.map((s, i) => (
                <li key={s.id} className={`border ${s.id === scene?.id ? 'border-clay bg-clay/5' : 'border-line'}`}>
                  <button className="w-full flex items-center gap-3 p-2 text-start" onClick={() => setSel(s.id)} aria-current={s.id === scene?.id}><img src={s.panoramaUrl} alt="" loading="lazy" decoding="async" width={64} height={40} className="w-16 h-10 object-cover" /><span className="flex-1 font-medium text-sm truncate">{pick(s.name.en, s.name.ar)}</span>{s.id === tour.startSceneId && <span className="chip">{t('ed.start')}</span>}</button>
                  {s.id === scene?.id && <div className="p-3 pt-0 space-y-3 border-t border-line">
                    <RenameRow s={s} onSave={rename} onDirty={setUnsavedRename} />
                    <div className="flex flex-wrap gap-2 text-xs"><button className="btn-line py-1 px-2 min-h-[40px] min-w-[40px]" disabled={i === 0} aria-label={`${t('ed.moveUp')}: ${pick(s.name.en, s.name.ar)}`} onClick={() => swap(i, -1)}>↑</button><button className="btn-line py-1 px-2 min-h-[40px] min-w-[40px]" disabled={i === scenes.length - 1} aria-label={`${t('ed.moveDown')}: ${pick(s.name.en, s.name.ar)}`} onClick={() => swap(i, 1)}>↓</button>{s.id !== tour.startSceneId && <button className="btn-line py-1 px-2 min-h-[40px] min-w-[40px]" aria-label={`${t('ed.setStart')}: ${pick(s.name.en, s.name.ar)}`} onClick={() => makeStart(s)}>{t('ed.setStart')}</button>}{confirmRoom === s.id ? <span role="group" aria-label={`${t('ed.removeRoom')}: ${pick(s.name.en, s.name.ar)}`} data-testid="room-remove-confirm" onKeyDown={(e) => { if (e.key === 'Escape') setConfirmRoom(null); }} className="inline-flex flex-wrap items-center gap-2 text-xs"><span>{pick(s.name.en, s.name.ar)}: {removeQuestion(s)}</span><button className="btn-clay py-1 px-2" data-testid="room-remove-yes" disabled={busy} onClick={() => removeScene(s)}>{t('common.confirm')}</button><button className="btn-ghost" data-testid="room-remove-cancel" onClick={() => setConfirmRoom(null)}>{t('common.cancel')}</button></span>
                      : <button className="btn-line py-1 px-2 text-red-700" aria-label={`${t('ed.removeRoom')}: ${pick(s.name.en, s.name.ar)}`} onClick={() => setConfirmRoom(s.id)}>{t('ed.removeRoom')}</button>}</div></div>}
                </li>))}</ol>}
            </section>
            <section aria-label={t('ed.addScene')} className="space-y-4 border-t border-line pt-6"><h2 className="kicker">{t('ed.addScene')}</h2>
              <TextField label={t('ed.roomName')} value={newName} maxLength={80} onChange={(e) => setNewName(e.target.value)} data-testid="room-name" /><TextField label={t('ed.roomNameAr')} dir="rtl" value={newNameAr} maxLength={80} onChange={(e) => setNewNameAr(e.target.value)} />
              {unused.length > 0 && <SelectField label={t('ed.useExisting')} value={existing} onChange={(e) => { setExisting(e.target.value); if (e.target.value) setFile(null); }}><option value="">—</option>{unused.map((p, i) => <option key={p.id} value={p.id}>#{i + 1} · {p.width}×{p.height}</option>)}</SelectField>}
              <div><label className="label" htmlFor="pano-file">{t('ed.panoFile')}</label><input id="pano-file" data-testid="pano-input" type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm file:me-3 file:border file:border-ink/30 file:bg-transparent file:px-3 file:py-2 file:text-xs file:font-semibold" onChange={(e) => { setExisting(''); onPickFile(e.target.files?.[0] ?? null); }} />{fileErr && <p role="alert" className="text-red-700 text-xs mt-1">{fileErr}</p>}{file && <p className="text-xs text-graphite mt-1">{file.name}</p>}</div>
              {/* The API refuses a 61st room after the panorama is uploaded, so at the cap the button must not invite one. */}
              <button className="btn-ink w-full" disabled={busy || scenes.length >= MAX_SCENES} onClick={addScene} data-testid="add-scene">{busy ? t('form.uploading') : t('ed.addScene')}</button>
              {scenes.length >= MAX_SCENES && <p className="text-sm text-graphite mt-2" data-testid="room-cap">{t('ed.maxScenes')}</p>}
            </section>
          </aside>
          <section aria-label={t('ed.panoramaEditor')}>
            {!scene ? <div className="aspect-[16/9] grid place-items-center bg-bone text-graphite p-10 text-center">{t('ed.noScenes')}</div> : (
              <div className="space-y-4">
                <div className="relative"><PanoViewer ref={ref} className="relative aspect-[16/9] min-h-[320px] w-full" panoramaUrl={scene.panoramaUrl} sceneKey={scene.id} initialYaw={rad2deg(scene.initialYaw)} hotspots={hs} labelFor={(h) => pick(scenes.find((s) => s.id === h.targetSceneId)?.name.en, scenes.find((s) => s.id === h.targetSceneId)?.name.ar) || h.label || ''} mode="edit" placing={placing} selectedHotspot={selH} onPick={onPick} onMoveHotspot={onMove} onSelectHotspot={setSelH} />
                  {placing && <p className="absolute top-3 inset-x-3 bg-clay text-paper text-sm px-4 py-2 text-center pointer-events-none" role="status">{t('ed.placing')}</p>}</div>
                <div className="grid md:grid-cols-[1fr_1fr_auto] gap-4 items-end border border-line p-4">
                  {others.length === 0 ? <p className="text-sm text-graphite md:col-span-3">{t('ed.needTwo')}</p> : <>
                    <SelectField label={t('ed.target')} value={target} onChange={(e) => setTarget(e.target.value)} data-testid="hotspot-target"><option value="">—</option>{others.map((s) => <option key={s.id} value={s.id}>{pick(s.name.en, s.name.ar)}</option>)}</SelectField>
                    <TextField label={t('ed.label')} maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} />
                    <button className={placing ? 'btn-clay' : 'btn-ink'} disabled={busy || scene.hotspots.length >= MAX_HOTSPOTS} data-testid="place-hotspot" onClick={() => { if (!target) { push(t('ed.noTarget'), 'err'); return; } setPlacing(!placing); }}>{placing ? t('common.cancel') : t('ed.addHotspot')}</button><button className="btn-line" data-testid="place-center" onClick={() => { const v = ref.current?.getView(); if (v) onPick({ yaw: v.yaw, pitch: v.pitch }); }}>{t('ed.addCenter')}</button></>}
                </div>
                {scene.hotspots.length >= MAX_HOTSPOTS && <p className="text-sm text-graphite" data-testid="hotspot-cap">{t('ed.maxHotspots')}</p>}
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><p className="text-graphite">{t('ed.dragHint')}</p><button className="btn-line py-2" onClick={setInitial}>{t('ed.setView')}</button></div>
                <div><h3 className="kicker mb-2">{t('ed.hotspots')} ({fmt(scene.hotspots.length)})</h3>
                  {scene.hotspots.length === 0 ? <p className="text-sm text-graphite">—</p> : <ul className="divide-y divide-line border-y border-line" data-testid="hotspot-list">{scene.hotspots.map((h) => { const tg = scenes.find((s) => s.id === h.targetSceneId); return (
                    <li key={h.id} className={`flex flex-wrap items-center gap-3 py-2 px-2 text-sm ${h.id === selH ? 'bg-clay/10' : ''}`}><button className="flex-1 text-start min-h-[40px]" onClick={() => { setSelH(h.id); ref.current?.setView({ yaw: rad2deg(h.yaw), pitch: rad2deg(h.pitch) }); }}>→ {tg ? pick(tg.name.en, tg.name.ar) : '?'} <span className="text-stone">({fmt(Math.round(rad2deg(h.yaw)))}°)</span></button>
                      {h.id === selH && others.length > 0 && <select aria-label={t('ed.target')} className="field !w-auto !py-1" value={h.targetSceneId} onChange={(e) => run(() => api.tours.updateHotspot(h.id, { targetSceneId: e.target.value }), t('ed.saved'))}>{others.map((s) => <option key={s.id} value={s.id}>{pick(s.name.en, s.name.ar)}</option>)}</select>}
                      <button className="text-red-700 underline min-h-[40px] px-2" aria-label={`${t('ed.removeHotspot')}: ${tg ? pick(tg.name.en, tg.name.ar) : '?'} (${fmt(Math.round(rad2deg(h.yaw)))}°)`} onClick={async () => { if (await run(() => api.tours.deleteHotspot(h.id), t('ed.saved'))) requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-testid=place-hotspot]')?.focus()); }}>{t('ed.removeHotspot')}</button></li>); })}</ul>}
                </div>
                {hotspot && null}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
function RenameRow({ s, onSave, onDirty }: { s: TourScene; onSave: (s: TourScene, en: string, ar: string) => void; onDirty: (d: boolean) => void }) {
  const { t } = useI18n(); const [en, setEn] = useState(s.name.en); const [ar, setAr] = useState(s.name.ar);
  useEffect(() => { setEn(s.name.en); setAr(s.name.ar); }, [s.id, s.name.en, s.name.ar]);
  const dirty = en !== s.name.en || ar !== s.name.ar;
  // A typed rename is the one edit the editor does not save on its own, so the page has to say so.
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  return <div className="space-y-2" onKeyDown={(e) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement && dirty && (en.trim() || ar.trim())) { e.preventDefault(); onSave(s, en.trim(), ar.trim()); } }}><input aria-label={t('ed.roomName')} maxLength={80} className="field !py-1.5 text-sm" value={en} onChange={(e) => setEn(e.target.value)} /><input aria-label={t('ed.roomNameAr')} maxLength={80} dir="rtl" className="field !py-1.5 text-sm" value={ar} onChange={(e) => setAr(e.target.value)} />{dirty && <button className="btn-ink py-1.5 px-3 text-xs" disabled={!en.trim() && !ar.trim()} onClick={() => onSave(s, en.trim(), ar.trim())}>{t('common.save')}</button>}</div>;
}

export function TourEditorLoader({ id }: { id: string }) {
  const prop = useQuery({ queryKey: ['property-edit', id], queryFn: () => api.properties.get(id).then((r) => r.property) });
  // The editor reads the owner's tour through /tour/manage: the public payload only exists
  // for an approved listing, so a draft's rooms used to vanish on the next load. A listing
  // with no tour yet comes back as an empty tour (id: null), which is the normal first visit.
  const tour = useQuery({
    queryKey: ['tour-edit', id],
    queryFn: () => api.tours.getForEditor(id).catch((e) => { if (e instanceof ApiError && e.status === 404) return null; throw e; }),
  });
  if (prop.error || tour.error) return <ErrorState error={prop.error ?? tour.error} onRetry={() => { prop.refetch(); tour.refetch(); }} />;
  if (!prop.data || tour.data === undefined) return <div className="container-x py-12"><Skeleton className="h-[480px]" /></div>;
  const emptyTour: Tour = { id: '', propertyId: id, startSceneId: null, scenes: [] };
  return <TourEditor property={prop.data} tour={tour.data ?? emptyTour} />;
}
