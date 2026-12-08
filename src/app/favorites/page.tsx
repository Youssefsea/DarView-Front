'use client';
import { useEffect, useRef } from 'react';
import { Guard } from '@/components/Guard';
import { useClampPage, useFavoritesPage, useMe } from '@/lib/hooks';
import { Pagination } from '@/components/Pagination';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { PropertyCard, CardSkeleton } from '@/components/PropertyCard';
import { EmptyState, ErrorState } from '@/components/ui/States';

function List() {
  const { t, count } = useI18n(); const { data: me } = useMe();
  // The saved list is paged by the API. Asking for one page and rendering it silently hid every
  // home after the first twelve, which is the same lie the map list and the notification feed had.
  const [page, setPage] = useState(1);
  // The page number lives in the address, like the search results and the review list, so a saved
  // list can be bookmarked at the page it was left on.
  useEffect(() => {
    const p = Math.floor(Number(new URLSearchParams(window.location.search).get('page')));
    if (Number.isFinite(p) && p > 1) setPage(p);
  }, []);
  const goPage = (p: number) => {
    setPage(p);
    const u = new URL(window.location.href);
    if (p > 1) u.searchParams.set('page', String(p)); else u.searchParams.delete('page');
    window.history.replaceState(null, '', u.toString());
  };
  const { data: result, isLoading, error, refetch } = useFavoritesPage(!!me, page);
  useClampPage(page, result?.pagination.totalPages ?? 0, goPage);
  const data = result?.data;
  const h1 = useRef<HTMLHeadingElement>(null); const prev = useRef<number | null>(null);
  useEffect(() => { const n = data?.length; if (n === undefined) return; if (prev.current !== null && n < prev.current) h1.current?.focus(); prev.current = n; }, [data]);
  const total = result?.pagination.total ?? 0;
  return (
    <div className="container-x py-12"><h1 ref={h1} tabIndex={-1} className="h-display text-5xl md:text-6xl mb-10 outline-none">{t('fav.title')}</h1>
      {error ? <ErrorState error={error} onRetry={() => refetch()} /> : isLoading ? <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">{[0, 1, 2].map((i) => <CardSkeleton key={i} />)}</div> : !data?.length ? <EmptyState title={t('fav.empty')} hint={t('fav.emptyHint')} action={{ href: '/properties', label: t('home.all') }} /> : <>
        <p className="text-sm text-graphite -mt-6 mb-8" data-testid="fav-count">{count(total, 'fav.count')}</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-14">{data.map((p, i) => <PropertyCard key={p.id} p={p} index={i} />)}</div>
        {result && <Pagination page={result.pagination.page} totalPages={result.pagination.totalPages} onPage={goPage} />}
      </>}
    </div>
  );
}
export default function Page() { return <Guard><List /></Guard>; }
