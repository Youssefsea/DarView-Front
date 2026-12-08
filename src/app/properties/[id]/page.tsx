'use client';
import { amenityLabel, cityLabel } from '@/lib/labels';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import { errMessage, useMe } from '@/lib/hooks';
import { useI18n } from '@/lib/i18n';
import { Price } from '@/components/PropertyCard';
import { FavButton, CompareButton } from '@/components/PropertyActions';
import { StatusBadge } from '@/components/StatusBadge';
import { MapLazy } from '@/components/MapLazy';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { ApiError } from '@/lib/api/client';
import { TourPlayer } from '@/components/tour/TourPlayer';
import { Reviews } from '@/components/Reviews';
import { Spinner } from '@/components/ui/States';

function InlineTour({ id, title, preview }: { id: string; title: string; preview: boolean }) {
  const { t } = useI18n(); const [on, setOn] = useState(false);
  // The public tour payload only answers for APPROVED listings, so an owner opening their own
  // pending or rejected listing saw "no tour" on a listing that has one. The owner/admin payload
  // answers in any status.
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['tour', id, preview ? 'preview' : 'public'], queryFn: () => (preview ? api.tours.getForEditor(id) : api.tours.get(id)), enabled: on });
  if (!on) return <button onClick={() => setOn(true)} data-testid="start-tour" className="group relative block w-full aspect-[16/9] bg-night text-paper overflow-hidden"><span className="absolute inset-0 grid place-items-center"><span className="flex flex-col items-center gap-4"><span className="size-20 rounded-full border border-paper/60 grid place-items-center group-hover:bg-clay group-hover:border-clay transition"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg></span><span className="font-display text-3xl">{t('p.walk')}</span></span></span></button>;
  if (isLoading) return <div className="aspect-[16/9] grid place-items-center bg-night text-paper"><Spinner /></div>;
  if (error || !data) return <div className="aspect-[16/9] bg-night grid place-items-center text-paper"><ErrorState error={error} onRetry={() => refetch()} /></div>;
  if (!data.scenes.length) return <div className="aspect-[16/9] bg-bone grid place-items-center">{t('tour.noTour')}</div>;
  return <div className="space-y-2"><TourPlayer tour={data} className="aspect-[16/9]" title={title} /><Link href={`/tour/${id}${preview ? '?preview=1' : ''}`} className="text-sm underline underline-offset-4">{t('tour.fullscreen')} →</Link></div>;
}
function Contact({ id }: { id: string }) {
  const { t } = useI18n();
  const m = useMutation({ mutationFn: () => api.properties.contact(id) });
  if (!m.data) return (<div><button className="btn-ink w-full" disabled={m.isPending} onClick={() => m.mutate()} data-testid="reveal-contact">{m.isPending ? t('common.loading') : t('p.contact')}</button>{m.error && <p role="alert" className="text-red-700 text-sm mt-2">{errMessage(m.error, t)}</p>}</div>);
  return (<div className="space-y-3" data-testid="contact-box"><p className="text-sm text-graphite">{m.data.ownerName}</p><a className="btn-ink w-full" href={`tel:${m.data.phone}`}>{t('p.call')} · <span dir="ltr">{m.data.phone}</span></a><a className="btn-clay w-full" target="_blank" rel="noopener noreferrer" href={m.data.whatsappUrl}>{t('p.whatsapp')}</a></div>);
}
export default function PropertyPage() {
  const { id } = useParams<{ id: string }>(); const { t, pick, fmt, locale, count } = useI18n(); const [idx, setIdx] = useState(0); const [light, setLight] = useState(false); const openerRef = useRef<HTMLButtonElement>(null); const wasLight = useRef(false); useEffect(() => { if (wasLight.current && !light) openerRef.current?.focus(); wasLight.current = light; }, [light]);
  const { data: me } = useMe();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['property', id], queryFn: () => api.properties.get(id) });
  if (isLoading) return <div className="container-x py-12"><Skeleton className="aspect-[16/9]" /><Skeleton className="h-10 w-1/2 mt-8" /></div>;
  if (error instanceof ApiError && error.status === 404) return <EmptyState title={t('p.notFound')} action={{ href: '/properties', label: t('home.all') }} />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const p = data.property; const title = pick(p.title.en, p.title.ar); const imgs = p.images;
  return (
    <article className="container-x py-10">
      <nav className="text-sm text-graphite mb-6"><Link href="/properties" className="hover:text-clay">{t('search.title')}</Link> / <span>{cityLabel(t, p.city)}</span></nav>
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 gap-x-12 gap-y-10">
        <div className="lg:col-span-8 space-y-4">
          <div className="relative bg-bone aspect-[16/10] overflow-hidden">
            {imgs[idx] ? <button ref={openerRef} className="size-full block cursor-zoom-in" onClick={() => setLight(true)} aria-label={t('p.gallery')}><img key={imgs[idx].id} src={imgs[idx].url} alt={`${title} ${idx + 1}`} className="size-full object-cover reveal" /></button> : <div className="size-full grid place-items-center text-stone">{t('p.noImages')}</div>}
            {imgs.length > 1 && <><button aria-label={t('common.prev')} className="absolute start-3 top-1/2 -translate-y-1/2 size-11 bg-paper/90 hover:bg-paper rtl:rotate-180" onClick={() => setIdx((idx - 1 + imgs.length) % imgs.length)}>‹</button><button aria-label={t('common.next')} className="absolute end-3 top-1/2 -translate-y-1/2 size-11 bg-paper/90 hover:bg-paper rtl:rotate-180" onClick={() => setIdx((idx + 1) % imgs.length)}>›</button><span className="absolute bottom-3 end-3 bg-ink text-paper text-xs px-2 py-1">{fmt(idx + 1)} / {fmt(imgs.length)} {t('p.photos')}</span></>}
          </div>
          {imgs.length > 1 && <ul className="flex gap-3 overflow-x-auto pb-1">{imgs.map((im, i) => <li key={im.id} className="shrink-0"><button onClick={() => setIdx(i)} aria-label={`${t('p.photo')} ${fmt(i + 1)} / ${fmt(imgs.length)}`} aria-current={i === idx} className={`block w-28 aspect-[4/3] overflow-hidden border-2 ${i === idx ? 'border-clay' : 'border-transparent opacity-70 hover:opacity-100'}`}><img src={im.url} alt="" loading="lazy" decoding="async" width={224} height={168} className="size-full object-cover" /></button></li>)}</ul>}
        </div>
        <aside className="lg:col-span-4 lg:sticky lg:top-24 self-start space-y-6">
          <div><div className="flex items-center gap-2 mb-2"><p className="kicker">{[p.district, cityLabel(t, p.city)].filter(Boolean).join(', ')}</p>{p.status !== 'APPROVED' && <StatusBadge status={p.status} />}</div>
            <h1 className="h-display text-4xl md:text-5xl">{title}</h1><p className="font-display text-3xl mt-4"><Price p={p} /></p></div>
          <dl className="grid grid-cols-3 border-y border-line py-4 text-center">{[[fmt(p.rooms), t('p.beds')], [fmt(p.bathrooms), t('p.baths')], [fmt(p.area), t('p.area')]].map(([v, l]) => <div key={String(l)}><dt className="text-xs uppercase tracking-wide text-stone">{l}</dt><dd className="font-display text-2xl">{v}</dd></div>)}</dl>
          {me?.id === p.owner.id ? <p className="text-sm text-graphite border border-dashed border-ink/30 p-4" data-testid="own-listing-note">{t('p.yourListing')}</p> : <Contact id={p.id} />}
          <div className="flex gap-3"><FavButton id={p.id} className="border border-line" /><CompareButton id={p.id} label className="flex-1" /></div>
          <div className="text-sm border-t border-line pt-4"><p className="kicker mb-1">{t('p.owner')}</p><p className="font-display text-xl">{p.owner.name}</p><p className="text-graphite">{count(p.owner.listingsCount, 'p.countListings')}</p></div>
        </aside>
      </div>
      {p.hasTour && <section className="mt-16" aria-label={t('p.tour')}><h2 className="kicker mb-4">{t('p.tour')}</h2><InlineTour id={p.id} title={title} preview={p.status !== 'APPROVED'} /></section>}
      <section className="mt-16 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7"><h2 className="kicker mb-4">{t('p.about')}</h2><p className="text-lg leading-relaxed whitespace-pre-line">{pick(p.description.en, p.description.ar)}</p>
          {p.amenities.length > 0 && <><h2 className="kicker mt-10 mb-3">{t('p.features')}</h2><ul className="flex flex-wrap gap-2">{p.amenities.map((a) => <li key={a} className="chip">{amenityLabel(t, a)}</li>)}</ul></>}
          <p className="text-sm text-graphite mt-8">{p.address}{p.floor != null && ` · ${t('p.floor')} ${fmt(p.floor)}`}{p.furnished && ` · ${t('p.furnished')}`}</p></div>
        {p.lat != null && p.lng != null && <div className="lg:col-span-5"><h2 className="kicker mb-4">{t('p.location')}</h2><MapLazy className="aspect-[4/3]" items={[p]} center={[p.lat, p.lng]} zoom={14} /></div>}
      </section>
      {/* The API keeps a non-approved listing's reviews private, so the section only exists on a live page. */}
      {p.status === 'APPROVED' && <Reviews propertyId={p.id} ownerId={p.owner.id} />}
      {light && imgs[idx] && <div role="dialog" aria-modal aria-label={t('p.gallery')} className="fixed inset-0 z-[100] bg-night/95 grid place-items-center p-4" onClick={(e) => { if (e.target === e.currentTarget) setLight(false); }} onKeyDown={(e) => { if (e.key === 'Tab') {
          // Keep focus inside the dialog, but walk its controls: sending every Tab to the first button
          // left "previous" and "next" unreachable without the arrow keys.
          const btns = [...e.currentTarget.querySelectorAll<HTMLElement>('button')];
          const i = btns.indexOf(document.activeElement as HTMLElement);
          const to = e.shiftKey ? (i <= 0 ? btns.length - 1 : i - 1) : (i + 1) % btns.length;
          e.preventDefault(); btns[to]?.focus(); } if (e.key === 'Escape') setLight(false); if (e.key === 'ArrowRight') setIdx((idx + 1) % imgs.length); if (e.key === 'ArrowLeft') setIdx((idx - 1 + imgs.length) % imgs.length); }} tabIndex={-1} ref={(el) => el?.focus()}><img src={imgs[idx].url} alt={title} className="max-h-[90vh] max-w-full object-contain" /><button type="button" onClick={() => setLight(false)} className="absolute top-4 end-4 btn-line text-paper border-paper/40">{t('common.close')}</button>
        {imgs.length > 1 && <><button type="button" aria-label={t('common.prev')} data-testid="lightbox-prev" onClick={(e) => { e.stopPropagation(); setIdx((idx - 1 + imgs.length) % imgs.length); }} className="absolute start-4 top-1/2 -translate-y-1/2 size-12 grid place-items-center bg-paper/90 hover:bg-paper rtl:rotate-180 text-2xl">‹</button><button type="button" aria-label={t('common.next')} data-testid="lightbox-next" onClick={(e) => { e.stopPropagation(); setIdx((idx + 1) % imgs.length); }} className="absolute end-4 top-1/2 -translate-y-1/2 size-12 grid place-items-center bg-paper/90 hover:bg-paper rtl:rotate-180 text-2xl">›</button>
        <span data-testid="lightbox-counter" className="absolute bottom-6 start-1/2 -translate-x-1/2 bg-ink text-paper text-sm px-3 py-1 rounded">{fmt(idx + 1)} / {fmt(imgs.length)}</span></>}</div>}
    </article>
  );
}
