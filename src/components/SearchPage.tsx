'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import type { PropertySearchParams } from '@/lib/api/types';
import { useI18n } from '@/lib/i18n';
import { CITIES, PROPERTY_TYPES, cityLabel } from '@/lib/labels';
import type { Key } from '@/lib/i18n/dict';
import { PropertyCard, CardSkeleton } from './PropertyCard';
import { EmptyState, ErrorState } from './ui/States';
import { Pagination } from './Pagination';
import { SelectField, TextField } from './ui/Field';
import { SEARCH_Q_MAX, capQuery, filterNum } from '@/lib/searchQuery';

// A hand-edited or stale link such as ?purpose=BOGUS used to be sent as-is, come back 422 and
// render "something went wrong" with a Retry that could never succeed. Unknown enum values are
// not a system error: drop them and show the list the URL actually describes.
const oneOf = <T extends string>(v: string | null, allowed: readonly T[]): T | undefined =>
  (v && (allowed as readonly string[]).includes(v) ? (v as T) : undefined);
const PURPOSES = ['SALE', 'RENT'] as const;
// One list for the filters that survive the trip between the list and the map, in both directions.
export const MAP_FILTER_KEYS = ['q', 'city', 'type', 'purpose', 'minPrice', 'maxPrice', 'rooms', 'hasTour'] as const;
const SORTS = ['newest', 'price_asc', 'price_desc', 'area_desc', 'rating'] as const;
export function SearchPage() {
  const { t, fmt, count } = useI18n(); const router = useRouter(); const sp = useSearchParams();
  const params: PropertySearchParams = useMemo(() => ({
    q: sp.get('q')?.trim() || undefined, city: sp.get('city')?.trim() || undefined, type: oneOf(sp.get('type'), PROPERTY_TYPES), purpose: oneOf(sp.get('purpose'), PURPOSES),
    minPrice: filterNum(sp.get('minPrice')), maxPrice: filterNum(sp.get('maxPrice')), rooms: filterNum(sp.get('rooms'), { int: true }), hasTour: sp.get('hasTour') === 'true' || undefined,
    sort: oneOf(sp.get('sort'), SORTS) ?? 'newest', page: Math.max(1, filterNum(sp.get('page'), { int: true }) ?? 1), limit: 12,
  }), [sp]);
  // The filters the map understands, as a query string. Page and sort stay behind: the map has no
  // pages and its own order is by distance.
  const mapQuery = useMemo(() => {
    const n = new URLSearchParams();
    for (const k of MAP_FILTER_KEYS) { const v = (params as Record<string, unknown>)[k]; if (v !== undefined && v !== null && v !== '') n.set(k, String(v)); }
    const qs = n.toString(); return qs ? `?${qs}` : '';
  }, [params]);
  const [ai, setAi] = useState(sp.get('ai') === '1');
  const [q, setQ] = useState(capQuery(params.q ?? ''));
  useEffect(() => setQ(ai ? params.q ?? '' : capQuery(params.q ?? '')), [params.q, ai]);
  const [minP, setMinP] = useState(params.minPrice?.toString() ?? ''); const [maxP, setMaxP] = useState(params.maxPrice?.toString() ?? '');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const set = (patch: Record<string, string | number | boolean | undefined>) => {
    const n = new URLSearchParams(sp.toString()); for (const [k, v] of Object.entries(patch)) { if (v === undefined || v === '' || v === false) n.delete(k); else n.set(k, String(v)); }
    if (!('page' in patch)) n.delete('page'); router.replace(`/properties?${n.toString()}`, { scroll: false });
  };
  const reqParams = params.q && params.q.length > SEARCH_Q_MAX ? { ...params, q: capQuery(params.q) } : params;
  const key = ai && params.q ? ['ai', params.q] : ['properties', reqParams];
  const { data, isLoading, isFetching, error, refetch } = useQuery({ queryKey: key, queryFn: ({ signal }) => (ai && params.q && params.q.length >= 3 ? api.ai.search(params.q) : api.properties.list(reqParams, signal)), placeholderData: keepPreviousData });
  const hasFilters = !!(params.city || params.type || params.purpose || params.minPrice || params.maxPrice || params.rooms || params.hasTour || params.q);
  // An out-of-range page (a stale or shared link, or a filter change that shrank the result
  // set) must not read as "no homes match": land on the last real page instead.
  const totalPages = data?.pagination.totalPages ?? 0;
  const pageNum = params.page ?? 1;
  // AI search answers with one fixed page of up to 20 results and ignores a page parameter,
  // so it must not render a pager that cannot change the list.
  const aiMode = ai && !!params.q && params.q.length >= 3;
  const parsedFilters = (data as { parsed?: { filters?: Record<string, unknown> } } | undefined)?.parsed?.filters;
  const aiReadParts = (() => {
    if (!parsedFilters) return [] as string[];
    const f = parsedFilters; const parts: string[] = [];
    // The parser returns the word it matched, in whatever case it was typed: match it back to a known
    // city so the label comes from the page's language rather than the visitor's spelling.
    if (typeof f.city === 'string') { const raw = f.city.trim(); const known = CITIES.find((c) => c.toLowerCase() === raw.toLowerCase()); parts.push(cityLabel(t, known ?? raw.replace(/\b\w/g, (m) => m.toUpperCase()))); }
    if (typeof f.type === 'string') { const k = `type.${f.type.toLowerCase()}` as Key; parts.push(t(k)); }
    if (f.purpose === 'RENT') parts.push(t('search.rent'));
    if (f.purpose === 'SALE') parts.push(t('search.sale'));
    if (typeof f.rooms === 'number') parts.push(`${fmt(f.rooms)} ${t('p.beds')}`);
    if (typeof f.maxPrice === 'number') parts.push(`${t('search.max')} ${fmt(f.maxPrice)} ${t('common.egp')}`);
    if (f.furnished === true) parts.push(t('p.furnished'));
    return parts;
  })();
  // A numeric filter the page refuses must leave the address too: a price box that is empty while
  // the URL still says ?minPrice=-5 is the same lie in a different place.
  useEffect(() => {
    const n = new URLSearchParams(sp.toString()); let changed = false;
    for (const k of ['minPrice', 'maxPrice', 'rooms', 'page'] as const) {
      const v = sp.get(k); if (v === null) continue;
      if (filterNum(v, { int: k === 'rooms' || k === 'page' }) === undefined) { n.delete(k); changed = true; }
    }
    if (changed) router.replace(`/properties?${n.toString()}`, { scroll: false });
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [sp]);
  useEffect(() => { if (totalPages > 0 && pageNum > totalPages) set({ page: totalPages }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [totalPages, pageNum]);
  // Pressing Search blurs the price boxes and submits in one gesture, so the prices have to be read
  // here too: the blur's own update was built from the address as it was a moment earlier and was
  // overwritten by this one, which dropped a price the visitor had just typed.
  const submit = (e: React.FormEvent) => { e.preventDefault(); set({ q: q.trim() || undefined, ai: ai ? 1 : undefined, minPrice: minP || undefined, maxPrice: maxP || undefined }); };
  const applyPrice = () => set({ minPrice: minP || undefined, maxPrice: maxP || undefined });
  return (
    <div className="container-x py-12">
      <header className="mb-10"><p className="kicker">{t('search.title')}</p><h1 className="h-display text-5xl md:text-6xl mt-2">{params.purpose === 'RENT' ? t('nav.rent') : params.purpose === 'SALE' ? t('nav.buy') : t('search.title')}</h1></header>
      <form onSubmit={submit} role="search" className="flex flex-col md:flex-row gap-4 md:items-end border-y border-line py-5">
        <div className="flex-1"><TextField label={t('search.q')} value={q} onChange={(e) => setQ(e.target.value)} maxLength={ai ? undefined : SEARCH_Q_MAX} placeholder={ai ? t('search.aiHint') : t('search.qHint')} id="sq" /></div>
        <label className="flex items-center gap-2 text-sm pb-3 cursor-pointer"><input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} className="accent-[#1D68DE]" />{t('search.ai')}</label>
        {ai && q.trim().length > 0 && q.trim().length < 3 && <p className="text-xs text-graphite pb-3" data-testid="ai-short">{t('search.aiShort')}</p>}
        <button className="btn-ink" type="submit">{t('home.search')}</button>
        <button type="button" className="btn-line md:hidden" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>{t('search.filters')}</button>
      </form>
      {/* AI search parses the words into filters and applies them, but the panel below is not sent at
          all in that mode. Say what was understood, and that the side filters are being ignored. */}
      {aiMode && parsedFilters && <p className="text-xs text-graphite mt-3" data-testid="ai-read">
        <span className="font-medium">{t('search.aiRead')}: </span>{aiReadParts.length ? aiReadParts.join(' · ') : t('search.aiReadNone')} · {t('search.aiIgnoredFilters')}
      </p>}
      <div className="grid lg:grid-cols-[260px_1fr] gap-12 mt-8">
        <aside className={`${filtersOpen ? 'block' : 'hidden'} md:block space-y-6 lg:sticky lg:top-24 self-start`} aria-label={t('search.filters')}>
          <SelectField label={t('search.mode')} value={params.purpose ?? ''} onChange={(e) => set({ purpose: e.target.value })}><option value="">{t('search.any')}</option><option value="SALE">{t('search.sale')}</option><option value="RENT">{t('search.rent')}</option></SelectField>
          <SelectField label={t('search.type')} value={params.type ?? ''} onChange={(e) => set({ type: e.target.value })}><option value="">{t('search.any')}</option>{PROPERTY_TYPES.map((x) => <option key={x} value={x}>{t(`type.${x.toLowerCase()}` as never)}</option>)}</SelectField>
          <SelectField label={t('search.city')} value={params.city ?? ''} onChange={(e) => set({ city: e.target.value })}><option value="">{t('search.any')}</option>{CITIES.map((x) => <option key={x} value={x}>{cityLabel(t, x)}</option>)}</SelectField>
          <div className="grid grid-cols-2 gap-4"><TextField label={t('search.min')} inputMode="numeric" value={minP} onChange={(e) => setMinP(e.target.value.replace(/\D/g, ''))} onBlur={applyPrice} /><TextField label={t('search.max')} inputMode="numeric" value={maxP} onChange={(e) => setMaxP(e.target.value.replace(/\D/g, ''))} onBlur={applyPrice} /></div>
          <SelectField label={t('search.beds')} value={params.rooms ?? ''} onChange={(e) => set({ rooms: e.target.value })}><option value="">{t('search.any')}</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{fmt(n)}+</option>)}</SelectField>
          <label className="flex items-center gap-3 text-sm cursor-pointer"><input type="checkbox" checked={!!params.hasTour} onChange={(e) => set({ hasTour: e.target.checked })} className="accent-[#1D68DE] size-4" />{t('search.tour')}</label>
          <SelectField label={t('search.sort')} value={params.sort} onChange={(e) => set({ sort: e.target.value })}><option value="newest">{t('search.newest')}</option><option value="price_asc">{t('search.priceAsc')}</option><option value="price_desc">{t('search.priceDesc')}</option><option value="area_desc">{t('search.areaDesc')}</option></SelectField>
          {hasFilters && <button className="btn-line w-full" onClick={() => { setMinP(''); setMaxP(''); router.replace('/properties'); }}>{t('search.reset')}</button>}
          {/* The map reads these same filters now: carrying only the purpose dropped city, type,
              rooms, price and tour, so a visitor filtered down to a few homes clicked through and
              got every home in the viewport with nothing saying the filters were gone. */}
          <Link href={`/map${mapQuery}`} data-testid="map-view-link" className="btn-ghost underline underline-offset-4 px-0">{t('search.mapView')} →</Link>
        </aside>
        <section aria-live="polite" aria-busy={isFetching}>
          {error ? <ErrorState error={error} onRetry={() => refetch()} /> : isLoading ? (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-12">{Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}</div>
          ) : !data || data.data.length === 0 ? (
            // With filters applied the hint tells the visitor to clear one, so give them the
            // control: on mobile the Reset button sits inside the collapsed filter panel and
            // was the only way back to results.
            <EmptyState
              title={aiMode ? t('search.aiEmpty') : t('search.empty')}
              // An inverted price range is not "nothing matches": say what is wrong instead of
              // telling the visitor to widen a range that is already inside out.
              hint={aiMode ? t('search.aiEmptyHint') : params.minPrice != null && params.maxPrice != null && params.minPrice > params.maxPrice ? t('search.rangeInverted') : t('search.emptyHint')}
              action={hasFilters ? { href: '/properties', label: t('search.reset') } : undefined}
            />
          ) : (
            <>
              <p className="text-sm text-graphite mb-6" data-testid="result-count">{count(data.pagination.total, 'search.count')}{isFetching && ' …'}</p>
              <div className={`grid sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-14 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>{data.data.map((p, i) => <PropertyCard key={p.id} p={p} index={i} />)}</div>
              {!aiMode && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onPage={(p) => { set({ page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
