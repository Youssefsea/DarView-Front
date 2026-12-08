'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api/endpoints';
import { useI18n } from '@/lib/i18n';
import { cityLabel } from '@/lib/labels';
import { MapLazy } from './MapLazy';
import { Price } from './PropertyCard';
import { ErrorState, Skeleton } from './ui/States';
import type { PropertySearchParams } from '@/lib/api/types';
import { MAP_FILTER_KEYS } from './SearchPage';
import { filterNum } from '@/lib/searchQuery';

export function MapPage() {
  const { t, pick, fmt, count } = useI18n(); const sp = useSearchParams(); const router = useRouter();
  const [bbox, setBbox] = useState<string | null>(null); const [sel, setSel] = useState<string | null>(null);
  // The purpose filter lives in the URL: a refresh, the back button and a shared /map link
  // must land on the same filtered map, not silently widen back to every home.
  const purpose = sp.get('purpose') ?? '';
  const setPurpose = (v: string) => {
    // Read the address itself, not the router's copy: the viewport is written straight to history.
    const n = new URLSearchParams(window.location.search);
    if (v) n.set('purpose', v); else n.delete('purpose');
    const qs = n.toString();
    router.replace(qs ? `/map?${qs}` : '/map', { scroll: false });
  };
  // The viewport rides in the address too (?c=lat,lng&z=n): a reload, the back button and a shared
  // /map link land on the area that was on screen instead of the whole country.
  const [view] = useState(() => {
    const c = (sp.get('c') ?? '').split(',').map(Number); const z = Number(sp.get('z'));
    if (c.length !== 2 || !Number.isFinite(c[0]) || !Number.isFinite(c[1]) || !Number.isFinite(z) || !sp.get('z')) return null;
    return { center: [c[0], c[1]] as [number, number], zoom: Math.min(19, Math.max(3, Math.round(z))) };
  });
  const writeView = (lat: number, lng: number, zoom: number) => {
    const n = new URLSearchParams(window.location.search);
    n.set('c', `${lat},${lng}`); n.set('z', String(zoom));
    const qs = n.toString(); const next = `/map?${qs}`;
    if (window.location.pathname + window.location.search !== next) window.history.replaceState(null, '', next);
  };
  // The search page's filters ride in the address too: without them the map answered a filtered
  // search with every home in the viewport, and the visitor had no way to tell.
  const filters = {
    q: sp.get('q')?.trim() || undefined, city: sp.get('city')?.trim() || undefined,
    type: (sp.get('type') ?? undefined) as PropertySearchParams['type'],
    minPrice: filterNum(sp.get('minPrice')), maxPrice: filterNum(sp.get('maxPrice')), rooms: filterNum(sp.get('rooms'), { int: true }),
    hasTour: sp.get('hasTour') === 'true' || undefined,
  };
  const anyFilter = MAP_FILTER_KEYS.some((k) => { const v = (filters as Record<string, unknown>)[k]; return v !== undefined && v !== null && v !== ''; });
  // The way back to the list keeps whatever filtered this map, minus the viewport, which the list
  // has no use for.
  const listHref = (() => {
    const n = new URLSearchParams();
    for (const k of MAP_FILTER_KEYS) { const v = (filters as Record<string, unknown>)[k]; if (v !== undefined && v !== null && v !== '') n.set(k, String(v)); }
    const qs = n.toString(); return qs ? `/properties?${qs}` : '/properties';
  })();
  // The map applies the search page's filters, so it has to show them and let them go: the only
  // other exit was back to the list and its Reset button.
  const filterParts = [
    filters.q ? `\u201c${filters.q}\u201d` : '',
    filters.city ? cityLabel(t, filters.city) : '',
    filters.type ? t(`type.${filters.type.toLowerCase()}` as never) : '',
    filters.rooms != null ? `${fmt(filters.rooms)} ${t('p.beds')}` : '',
    filters.minPrice != null || filters.maxPrice != null ? `${filters.minPrice != null ? fmt(filters.minPrice) : ''}\u2013${filters.maxPrice != null ? fmt(filters.maxPrice) : ''} ${t('common.egp')}` : '',
    filters.hasTour ? t('p.tour') : '',
  ].filter(Boolean);
  const clearFilters = () => {
    const n = new URLSearchParams(window.location.search);
    for (const k of MAP_FILTER_KEYS) n.delete(k);
    const qs = n.toString(); router.replace(qs ? `/map?${qs}` : '/map', { scroll: false });
  };
  const params: PropertySearchParams = { bbox: bbox ?? undefined, purpose: (purpose as PropertySearchParams['purpose']) || undefined, ...filters, limit: 50 };
  const { data, error, isFetching, refetch } = useQuery({ queryKey: ['map', params], queryFn: ({ signal }) => api.properties.list(params, signal), enabled: !!bbox, placeholderData: keepPreviousData });
  const items = data?.data ?? [];
  return (
    <div className="grid lg:grid-cols-[400px_1fr] h-[calc(100svh-4rem)]">
      <div className="order-2 lg:order-1 overflow-y-auto border-e border-line bg-paper max-h-[40svh] lg:max-h-none">
        <div className="p-5 border-b border-line flex items-center justify-between gap-3 sticky top-0 bg-paper z-10">
          <div><h1 className="kicker">{t('map.title')}</h1><p className="text-sm text-graphite" aria-live="polite">{data ? `${count(data.pagination.total, 'search.count')}` : error ? '' : t('common.loading')}{isFetching && ' …'}</p>
            {/* The map asks for limit=50: when the viewport holds more, the header's total and the
                list disagree unless we say how many are shown and how to narrow the area. */}
            {anyFilter && (
              <p className="text-xs text-graphite mt-1" data-testid="map-filters">
                {t('map.filtered')}: {filterParts.join(' · ')}{' '}
                <button type="button" className="text-clay font-semibold underline" data-testid="map-clear-filters" onClick={clearFilters}>{t('map.clearFilters')}</button>
              </p>
            )}
            {data && data.pagination.total > items.length && (
              <p className="text-xs text-graphite mt-1" data-testid="map-cap">
                {t('map.showing')} {fmt(items.length)} {t('map.of')} {fmt(data.pagination.total)}. {t('map.capHint')}{' '}
                <Link href={listHref} className="text-clay font-semibold underline">{t('search.list')}</Link>
              </p>
            )}
          </div>
          <select aria-label={t('search.mode')} value={purpose} onChange={(e) => setPurpose(e.target.value)} className="field !w-auto !py-1"><option value="">{t('search.any')}</option><option value="SALE">{t('search.sale')}</option><option value="RENT">{t('search.rent')}</option></select>
        </div>
        {error ? <ErrorState error={error} onRetry={() => refetch()} /> : !data ? <div className="p-5 space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div> : items.length === 0 ? (
          // The only "filter" here is the map viewport, so the search page's "clear a filter"
          // advice is wrong: tell the visitor to move or zoom the map, and offer the list.
          <div className="p-8 text-sm" data-testid="empty-state">
            <p className="font-display text-lg">{t('map.empty')}</p>
            <p className="text-graphite mt-1">{anyFilter ? t('map.emptyFiltered') : t('map.emptyHint')}</p>
            <Link href={listHref} className="text-clay font-semibold mt-3 inline-block underline">{t('search.list')}</Link>
          </div>
        ) : (
          <ul>{items.map((p) => (
            <li key={p.id}><button onClick={() => setSel(p.id)} onMouseEnter={() => setSel(p.id)} className={`w-full text-start flex gap-4 p-4 border-b border-line transition ${sel === p.id ? 'bg-bone' : 'hover:bg-bone/60'}`}>
              <div className="w-28 shrink-0 aspect-[4/3] bg-bone overflow-hidden">{p.coverImageUrl && <img src={p.coverImageUrl} alt="" loading="lazy" decoding="async" width={224} height={168} className="size-full object-cover" />}</div>
              <div className="min-w-0"><p className="font-display text-lg leading-tight truncate">{pick(p.title.en, p.title.ar)}</p>{/* A listing with no district read ", Cairo" in this list; join only what exists, as the card does. */}
              <p className="text-xs text-graphite mt-1">{[p.district, cityLabel(t, p.city)].filter(Boolean).join(', ')}</p><p className="text-sm mt-1"><Price p={p} /></p>
                {sel === p.id && <Link href={`/properties/${p.id}`} className="text-clay text-sm font-semibold underline">{t('map.view')}</Link>}</div>
            </button></li>))}</ul>
        )}
      </div>
      <div className="order-1 lg:order-2 min-h-[50svh] min-w-0"><MapLazy className="size-full min-h-[50svh]" items={items} selectedId={sel} onSelect={setSel} onBounds={setBbox} center={view?.center} zoom={view?.zoom} onView={writeView} /></div>
    </div>
  );
}
