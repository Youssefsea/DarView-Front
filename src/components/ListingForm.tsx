'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import type { Property, PropertyInput } from '@/lib/api/types';
import { useI18n } from '@/lib/i18n';
import { AMENITIES, CITIES, PROPERTY_TYPES, amenityLabel, cityLabel } from '@/lib/labels';
import { SelectField, TextArea, TextField } from './ui/Field';
import { MapLazy } from './MapLazy';
import { StatusBadge } from './StatusBadge';
import { useToasts } from '@/stores/ui';
import { validImage } from '@/lib/utils';
import { errMessage } from '@/lib/hooks';

interface FormState { titleEn: string; titleAr: string; descEn: string; descAr: string; type: string; purpose: string; price: string; area: string; rooms: string; bathrooms: string; floor: string; furnished: boolean; amenities: string[]; city: string; district: string; address: string; lat: string; lng: string }
export const emptyForm: FormState = { titleEn: '', titleAr: '', descEn: '', descAr: '', type: 'APARTMENT', purpose: 'SALE', price: '', area: '', rooms: '2', bathrooms: '1', floor: '', furnished: false, amenities: [], city: 'Cairo', district: '', address: '', lat: '', lng: '' };
const toForm = (p: Property): FormState => ({ titleEn: p.title.en, titleAr: p.title.ar, descEn: p.description.en, descAr: p.description.ar, type: p.type, purpose: p.purpose, price: String(p.price), area: String(p.area), rooms: String(p.rooms), bathrooms: String(p.bathrooms), floor: p.floor == null ? '' : String(p.floor), furnished: p.furnished, amenities: p.amenities, city: p.city, district: p.district ?? '', address: p.address, lat: p.lat == null ? '' : String(p.lat), lng: p.lng == null ? '' : String(p.lng) });
// Limits mirror the backend schema (properties.routes.ts propertyInputSchema) so the server never has to reject what the form allowed.
export function validateForm(f: FormState): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.titleEn.trim() && !f.titleAr.trim()) e.title = 'auth.required';
  else if (f.titleEn.trim().length > 140 || f.titleAr.trim().length > 140) e.title = 'form.tooLong';
  if (!f.descEn.trim() && !f.descAr.trim()) e.description = 'auth.required';
  else if (f.descEn.trim().length > 4000 || f.descAr.trim().length > 4000) e.description = 'form.tooLong';
  if (!(+f.price > 0)) e.price = 'form.positive'; else if (+f.price > 1e12) e.price = 'form.range';
  if (!(+f.area > 0)) e.area = 'form.positive'; else if (+f.area > 1e7) e.area = 'form.range';
  for (const k of ['rooms', 'bathrooms'] as const) {
    if (!Number.isInteger(+f[k]) || +f[k] < 0 || f[k] === '') e[k] = 'form.positive'; else if (+f[k] > 100) e[k] = 'form.range';
  }
  if (f.floor !== '' && (!Number.isInteger(+f.floor) || +f.floor < -5 || +f.floor > 200)) e.floor = 'form.range';
  if (!f.city.trim()) e.city = 'auth.required'; else if (f.city.trim().length > 80) e.city = 'form.tooLong';
  if (f.district.trim().length > 80) e.district = 'form.tooLong';
  if (!f.address.trim()) e.address = 'auth.required'; else if (f.address.trim().length > 255) e.address = 'form.tooLong';
  if (f.lat !== '' && !(Math.abs(+f.lat) <= 90)) e.lat = 'form.range'; if (f.lng !== '' && !(Math.abs(+f.lng) <= 180)) e.lng = 'form.range';
  return e;
}
export function toInput(f: FormState): PropertyInput {
  const s = (en: string, ar: string) => ({ en: en.trim() || ar.trim(), ar: ar.trim() || en.trim() });
  return { title: s(f.titleEn, f.titleAr), description: s(f.descEn, f.descAr), type: f.type as PropertyInput['type'], purpose: f.purpose as PropertyInput['purpose'], price: +f.price, area: +f.area, rooms: +f.rooms, bathrooms: +f.bathrooms, floor: f.floor === '' ? null : +f.floor, furnished: f.furnished, amenities: f.amenities, city: f.city.trim(), district: f.district.trim() || null, address: f.address.trim(), lat: f.lat === '' ? null : +f.lat, lng: f.lng === '' ? null : +f.lng };
}

const MAX_PHOTOS = 40; // mirrors MAX_IMAGES_PER_PROPERTY in the API

function Media({ p }: { p: Property }) {
  const { t, fmt } = useI18n(); const qc = useQueryClient(); const push = useToasts((s) => s.push); const [busy, setBusy] = useState<string | null>(null); const [drag, setDrag] = useState(false); const input = useRef<HTMLInputElement>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['property-edit', p.id] });
  const upload = async (list: FileList | File[]) => {
    const files = [...list]; const bad = files.find((f) => !validImage(f)); if (bad) { push(`${bad.name}: ${t('form.badFile')}`, 'err'); return; }
    setBusy(t('form.uploading')); try { await api.properties.addImages(p.id, files); await refresh(); push(t('form.saved')); } catch (e) { push(`${t('form.uploadFail')}: ${errMessage(e, t)}`, 'err'); } finally { setBusy(null); }
  };
  const move = async (i: number, d: number) => { const ids = p.images.map((x) => x.id); const j = i + d; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; try { const mid = p.images[i].id; await api.properties.reorderImages(p.id, ids); await refresh(); requestAnimationFrame(() => { const q = (dir: number) => document.querySelector<HTMLButtonElement>(`[data-img="${mid}"][data-dir="${dir}"]:not(:disabled)`); (q(d) ?? q(-d))?.focus(); }); } catch (e) { push(errMessage(e, t), 'err'); } };
  // Deleting a photo destroys the upload - the API removes the file - and the button sat one click
  // away in a grid of them, next to the reorder arrows, with no undo. Every other destructive action
  // in the app asks first; this one now does too, and each button names the photo it would delete
  // instead of five buttons all reading "Remove".
  const del = async (id: string) => { try { await api.properties.deleteImage(p.id, id); await refresh(); } catch (e) { push(errMessage(e, t), 'err'); } };
  const [confirmImg, setConfirmImg] = useState<string | null>(null);
  return (
    <section className="space-y-5" aria-label={t('form.media')}>
      <h2 className="kicker">{t('form.photos')}</h2>
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) upload(e.dataTransfer.files); }}
        className={`border border-dashed p-10 text-center transition ${drag ? 'border-clay bg-clay/5' : 'border-ink/40'}`}>
        <p className="mb-4 text-graphite">{t('form.dropPhotos')}</p><button type="button" className="btn-line" disabled={!!busy} onClick={() => input.current?.click()}>{busy ?? t('form.choose')}</button>
        <input ref={input} data-testid="image-input" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { if (e.target.files?.length) upload(e.target.files); e.target.value = ''; }} />
      </div>
      {/* The API refuses past 40 photos; the form never said so, so the cap only showed up as a failed upload. */}
      <p className="text-xs text-graphite" data-testid="photo-count">{fmt(p.images.length)} / {fmt(MAX_PHOTOS)} {t('form.photos')}</p>
      {p.images.length > 0 && <ul className="grid grid-cols-2 md:grid-cols-4 gap-4" data-testid="image-list">{p.images.map((im, i) => (
        <li key={im.id} className="relative group"><img src={im.url} alt="" loading="lazy" decoding="async" width={224} height={168} className="aspect-[4/3] object-cover w-full" />{i === 0 && <span className="chip absolute top-2 start-2 bg-ink text-paper border-ink">{t('form.cover')}</span>}
          <div className="flex justify-between mt-1 text-xs"><span className="flex gap-1"><button type="button" aria-label={t('common.prev')} data-img={im.id} data-dir="-1" disabled={i === 0} className="min-h-[36px] px-3 border border-line disabled:opacity-30 rtl:rotate-180" onClick={() => move(i, -1)}>←</button><button type="button" aria-label={t('common.next')} data-img={im.id} data-dir="1" disabled={i === p.images.length - 1} className="min-h-[36px] px-3 border border-line disabled:opacity-30 rtl:rotate-180" onClick={() => move(i, 1)}>→</button></span>{confirmImg !== im.id && <button type="button" data-testid="remove-photo" data-img={im.id} aria-label={`${t('form.removePhoto')} ${fmt(i + 1)} / ${fmt(p.images.length)}`} className="text-red-700 underline" onClick={() => setConfirmImg(im.id)}>{t('form.remove')}</button>}</div>
          {confirmImg === im.id && <div role="group" aria-label={t('form.confirmRemovePhoto')} className="mt-1 text-xs" onKeyDown={(e) => { if (e.key === 'Escape') setConfirmImg(null); }}><p>{t('form.confirmRemovePhoto')}</p><div className="flex gap-3 mt-1"><button type="button" data-testid="confirm-remove-photo" data-img={im.id} className="text-red-700 font-semibold underline" onClick={() => { setConfirmImg(null); void del(im.id); }}>{t('common.confirm')}</button><button type="button" data-testid="cancel-remove-photo" className="underline" onClick={() => setConfirmImg(null)}>{t('common.cancel')}</button></div></div>}</li>))}</ul>}
      <div className="rule pt-5 flex flex-wrap items-center justify-between gap-4"><div><h2 className="kicker">360°</h2><p className="text-sm text-graphite mt-1">{fmt(p.panoramas.length)} {t('form.panoramas')}</p></div><Link className="btn-ink" href={`/dashboard/listings/${p.id}/tour`}>{t('form.tourLink')}</Link></div>
    </section>
  );
}

export function ListingForm({ property }: { property?: Property }) {
  const { t } = useI18n(); const router = useRouter(); const qc = useQueryClient(); const push = useToasts((s) => s.push);
  const [f, setF] = useState<FormState>(property ? toForm(property) : emptyForm); const [errs, setErrs] = useState<Record<string, string>>({});
  useEffect(() => { if (property) setF(toForm(property)); }, [property?.updatedAt]); // eslint-disable-line
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  // A listing form is typed for minutes and saved once. Nothing warned that leaving the page drops
  // the typing, so a long description could go with one click on the nav.
  const [baseline, setBaseline] = useState(() => JSON.stringify(property ? toForm(property) : emptyForm));
  const dirty = JSON.stringify(f) !== baseline;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const msg = (k: string) => (errs[k] ? (errs[k].includes('.') && /^(auth|form)\./.test(errs[k]) ? t(errs[k] as never) : errs[k]) : undefined);
  const onErr = (e: unknown) => { if (e instanceof ApiError && e.details) { setErrs(Object.fromEntries(Object.entries(e.details).map(([k, m]) => [k, m[0]]))); push(t('common.error'), 'err'); } else push(errMessage(e, t), 'err'); };
  const save = useMutation({
    mutationFn: async () => (property ? api.properties.update(property.id, toInput(f)) : api.properties.create(toInput(f))),
    onSuccess: (p) => { push(t('form.saved')); setBaseline(JSON.stringify(f)); qc.invalidateQueries({ queryKey: ['mine'] }); qc.invalidateQueries({ queryKey: ['property-edit', p.id] }); if (!property) router.replace(`/dashboard/listings/${p.id}`); }, onError: onErr,
  });
  const submit = useMutation({ mutationFn: async () => { await api.properties.update(property!.id, toInput(f)); return api.properties.submit(property!.id); }, onSuccess: (p) => { push(t('form.submitted')); qc.invalidateQueries({ queryKey: ['mine'] }); qc.invalidateQueries({ queryKey: ['property-edit', p.id] }); router.push('/dashboard'); }, onError: onErr });
  const go = (fn: () => void) => (e?: React.SyntheticEvent) => { e?.preventDefault(); const v = validateForm(f); setErrs(v); if (Object.keys(v).length) { push(t('common.error'), 'err'); return; } fn(); };
  // The API refuses a submission with no photos ("Add at least one photo before submitting"), and the
  // refusal came back as the generic "some details are not valid": the editor offered a button that
  // could not work and never said what was missing.
  const needsPhoto = !!property && property.images.length === 0;
  const canSubmit = !!property && (property.status === 'DRAFT' || property.status === 'REJECTED') && !needsPhoto;
  return (
    <div className="container-x py-12 max-w-5xl">
      <p className="kicker"><Link href="/dashboard" className="inline-flex items-center min-h-[44px]">{t('dash.title')}</Link></p>
      <div className="flex flex-wrap items-center gap-4 mt-2 mb-10"><h1 className="h-display text-5xl">{property ? t('form.editTitle') : t('form.newTitle')}</h1>{property && <StatusBadge status={property.status} />}{dirty && <p className="text-sm text-clay" data-testid="form-unsaved" role="status">{t('form.unsaved')}</p>}</div>
      {property?.status === 'REJECTED' && property.rejectionReason && <div role="alert" className="border border-red-700 bg-red-50 text-red-900 px-5 py-4 mb-8"><p className="kicker !text-red-800">{t('dash.rejectedNote')}</p><p>{property.rejectionReason}</p></div>}
      <form onSubmit={go(() => save.mutate())} noValidate className="space-y-14">
        <section className="grid md:grid-cols-2 gap-x-10 gap-y-6" aria-label={t('form.details')}>
          <h2 className="kicker md:col-span-2 rule pt-4">{t('form.details')}</h2>
          <TextField label={t('form.title')} value={f.titleEn} maxLength={140} onChange={(e) => set('titleEn', e.target.value)} error={msg('title')} /><TextField label={t('form.titleAr')} dir="rtl" value={f.titleAr} maxLength={140} onChange={(e) => set('titleAr', e.target.value)} />
          <TextArea label={t('form.description')} value={f.descEn} maxLength={4000} onChange={(e) => set('descEn', e.target.value)} error={msg('description')} /><TextArea label={t('form.descriptionAr')} dir="rtl" value={f.descAr} maxLength={4000} onChange={(e) => set('descAr', e.target.value)} />
          <SelectField label={t('search.type')} value={f.type} onChange={(e) => set('type', e.target.value)}>{PROPERTY_TYPES.map((x) => <option key={x} value={x}>{t(`type.${x.toLowerCase()}` as never)}</option>)}</SelectField>
          <SelectField label={t('form.listingType')} value={f.purpose} onChange={(e) => set('purpose', e.target.value)}><option value="SALE">{t('search.sale')}</option><option value="RENT">{t('search.rent')}</option></SelectField>
          <TextField label={t('form.price')} inputMode="numeric" value={f.price} onChange={(e) => set('price', e.target.value.replace(/[^\d.]/g, ''))} error={msg('price')} /><TextField label={t('form.area')} inputMode="numeric" value={f.area} onChange={(e) => set('area', e.target.value.replace(/[^\d.]/g, ''))} error={msg('area')} />
          <TextField label={t('form.bedrooms')} inputMode="numeric" value={f.rooms} onChange={(e) => set('rooms', e.target.value.replace(/\D/g, ''))} error={msg('rooms')} /><TextField label={t('form.bathrooms')} inputMode="numeric" value={f.bathrooms} onChange={(e) => set('bathrooms', e.target.value.replace(/\D/g, ''))} error={msg('bathrooms')} />
          <TextField label={t('form.floor')} inputMode="numeric" value={f.floor} onChange={(e) => set('floor', e.target.value.replace(/[^\d-]/g, ''))} error={msg('floor')} />
          <label className="flex items-center gap-3 text-sm self-end min-h-[44px] cursor-pointer"><input type="checkbox" className="size-4 accent-[#1D68DE]" checked={f.furnished} onChange={(e) => set('furnished', e.target.checked)} />{t('p.furnished')}</label>
          <fieldset className="md:col-span-2"><legend className="label">{t('p.features')}</legend><div className="flex flex-wrap gap-2 mt-2">{AMENITIES.map((a) => { const on = f.amenities.includes(a); return <label key={a} className={`chip cursor-pointer ${on ? 'bg-ink text-paper border-ink' : ''}`}><input type="checkbox" className="sr-only" checked={on} onChange={() => set('amenities', on ? f.amenities.filter((x) => x !== a) : [...f.amenities, a])} />{amenityLabel(t, a)}</label>; })}</div></fieldset>
        </section>
        <section className="grid md:grid-cols-2 gap-x-10 gap-y-6" aria-label={t('form.location')}>
          <h2 className="kicker md:col-span-2 rule pt-4">{t('form.location')}</h2>
          <SelectField label={t('form.city')} value={f.city} onChange={(e) => set('city', e.target.value)} error={msg('city')}>{[...new Set([...CITIES, f.city].filter(Boolean))].map((x) => <option key={x} value={x}>{cityLabel(t, x)}</option>)}</SelectField><TextField label={t('form.district')} value={f.district} maxLength={80} onChange={(e) => set('district', e.target.value)} error={msg('district')} />
          <div className="md:col-span-2"><TextField label={t('form.address')} value={f.address} maxLength={255} onChange={(e) => set('address', e.target.value)} error={msg('address')} /></div>
          <TextField label={t('form.lat')} dir="ltr" value={f.lat} onChange={(e) => set('lat', e.target.value)} error={msg('lat')} /><TextField label={t('form.lng')} dir="ltr" value={f.lng} onChange={(e) => set('lng', e.target.value)} error={msg('lng')} />
          <div className="md:col-span-2"><p className="text-xs text-graphite mb-2">{t('form.pin')}</p><MapLazy className="h-72" center={f.lat && f.lng ? [+f.lat, +f.lng] : [30.05, 31.3]} zoom={f.lat ? 14 : 10} pick={{ lat: f.lat === '' ? null : +f.lat, lng: f.lng === '' ? null : +f.lng, onPick: (la, ln) => setF((s) => ({ ...s, lat: String(la), lng: String(ln) })) }} /></div>
        </section>
        <div className="flex flex-wrap gap-4 rule pt-6">
          <button type="submit" className="btn-ink" disabled={save.isPending || submit.isPending} data-testid="save-listing">{save.isPending ? t('common.loading') : t('form.save')}</button>
          {canSubmit && <button type="button" className="btn-clay" disabled={save.isPending || submit.isPending} onClick={go(() => submit.mutate())} data-testid="submit-listing">{t('form.submit')}</button>}
          {needsPhoto && <p className="text-sm text-graphite self-center" role="status" data-testid="submit-needs-photo">{t('form.needPhoto')}</p>}
        </div>
      </form>
      <div className="mt-14 rule pt-6">{property ? <Media p={property} /> : <p className="text-graphite text-sm">{t('form.saveFirst')}</p>}</div>
    </div>
  );
}
