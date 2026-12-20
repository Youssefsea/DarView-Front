'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import { Guard } from '@/components/Guard';
import { useI18n } from '@/lib/i18n';
import { LineChart, Stat } from '@/components/Charts';
import { StatusBadge } from '@/components/StatusBadge';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useToasts } from '@/stores/ui';
import { errMessage, useClampPage, useUrlPage } from '@/lib/hooks';

function Dash() {
  const { t, pick, fmt, count } = useI18n(); const qc = useQueryClient(); const push = useToasts((s) => s.push); const [confirm, setConfirm] = useState<string | null>(null);
  const cancelDelete = (id: string) => { setConfirm(null); requestAnimationFrame(() => { const el = [...document.querySelectorAll<HTMLElement>(`[data-del="${id}"]`)].find((e) => e.offsetParent !== null); el?.focus(); }); };
  const focusIfVisible = (el: HTMLButtonElement | null) => { if (el && el.offsetParent !== null) el.focus(); };
  const stats = useQuery({ queryKey: ['owner-stats'], queryFn: api.properties.ownerStats });
  // The API pages this list. Asking for one page and rendering it as the whole list hid every
  // listing after the fiftieth while the stat cards above counted all of them.
  const [page, setPage] = useUrlPage();
  const mine = useQuery({ queryKey: ['mine', page], queryFn: () => api.properties.mine({ page, limit: 50 }) });
  useClampPage(page, mine.data?.pagination.totalPages ?? 0, setPage);
  const listRef = useRef<HTMLElement>(null); const firstPage = useRef(true);
  useEffect(() => { if (firstPage.current) { firstPage.current = false; return; } listRef.current?.focus(); }, [page]);
  const del = useMutation({ mutationFn: (id: string) => api.properties.remove(id), onSuccess: () => { setConfirm(null); push(t('dash.deleted')); qc.invalidateQueries({ queryKey: ['mine'] }); qc.invalidateQueries({ queryKey: ['owner-stats'] }); }, onError: (e) => push(errMessage(e, t), 'err') });
  const arch = useMutation({ mutationFn: (id: string) => api.properties.archive(id), onSuccess: () => { push(t('dash.archived')); qc.invalidateQueries({ queryKey: ['mine'] }); qc.invalidateQueries({ queryKey: ['owner-stats'] }); }, onError: (e) => push(errMessage(e, t), 'err') });
  const per = new Map(stats.data?.perListing.map((x) => [x.propertyId, x]));
  return (
    <div className="container-x py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-12"><div><p className="kicker">{t('nav.dashboard')}</p><h1 className="h-display text-5xl md:text-6xl mt-2">{t('dash.title')}</h1></div><Link href="/dashboard/listings/new" className="btn-clay" data-testid="new-listing">{t('dash.new')}</Link></div>
      {stats.error ? <ErrorState error={stats.error} onRetry={() => stats.refetch()} /> : !stats.data ? <Skeleton className="h-40" /> : (
        <section aria-label={t('dash.stats')} className="grid lg:grid-cols-[1fr_1.6fr] gap-12">
          <div className="grid grid-cols-2 gap-x-8 gap-y-8 content-start"><Stat label={t('dash.listings')} value={fmt(stats.data.totals.listings)} /><Stat label={t('dash.views')} value={fmt(stats.data.totals.views)} /><Stat label={t('dash.favorites')} value={fmt(stats.data.totals.favorites)} /><Stat label={t('dash.inquiries')} value={fmt(stats.data.totals.inquiries)} /></div>
          <div><p className="kicker mb-3">{t('dash.viewsDay')}</p><LineChart data={stats.data.viewsByDay} series={[{ key: 'views', color: '#1D68DE', label: t('dash.views') }, { key: 'inquiries', color: '#10233B', label: t('dash.inquiries') }]} /></div>
        </section>
      )}
      <section className="mt-16 outline-none" aria-label={t('dash.title')} ref={listRef} tabIndex={-1}>
        {mine.error ? <ErrorState error={mine.error} onRetry={() => mine.refetch()} /> : mine.isLoading ? <Skeleton className="h-48" /> : !mine.data?.data.length ? <EmptyState title={t('dash.empty')} hint={t('dash.emptyHint')} action={{ href: '/dashboard/listings/new', label: t('dash.new') }} /> : (
          <><p className="text-sm text-graphite mb-6" data-testid="listing-count">{count(mine.data.pagination.total, 'dash.countListings')}</p><ul className="md:hidden border-t border-ink" data-testid="listing-cards">{mine.data.data.map((p) => { const s = per.get(p.id); return (<li key={p.id} className="border-b border-line py-4" data-testid="listing-card"><Link href={p.status === 'APPROVED' ? `/properties/${p.id}` : `/dashboard/listings/${p.id}`} className="flex items-center gap-4"><span className="w-20 aspect-[4/3] bg-bone shrink-0 overflow-hidden">{p.coverImageUrl && <img src={p.coverImageUrl} alt="" loading="lazy" decoding="async" width={224} height={168} className="size-full object-cover" />}</span><span className="font-display text-lg min-w-0 break-words">{pick(p.title.en, p.title.ar)}</span></Link><div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"><StatusBadge status={p.status} />{p.status === 'REJECTED' && p.rejectionReason && <span className="basis-full text-sm text-red-700" data-testid="rejection-reason">{t('dash.rejectedWhy')} {p.rejectionReason}</span>}<span>{t('dash.views')}: {fmt(s?.views ?? p.viewCount)}</span><span>{t('dash.favorites')}: {fmt(s?.favorites ?? p.favoriteCount)}</span><span>{t('dash.inquiries')}: {s ? fmt(s.inquiries) : '\u2014'}</span></div><div className="mt-3 flex flex-wrap items-center gap-2">{confirm === p.id ? <span role="group" aria-label={t('dash.confirmRemoveLabel')} onKeyDown={(e) => { if (e.key === 'Escape') cancelDelete(p.id); }} className="inline-flex flex-wrap gap-2 items-center text-sm">{t('dash.confirmDelete')}<button className="btn-clay py-1.5 px-3" disabled={del.isPending} onClick={() => del.mutate(p.id)}>{t('common.confirm')}</button><button className="btn-ghost" ref={focusIfVisible} onClick={() => cancelDelete(p.id)}>{t('common.cancel')}</button></span> : <><Link className="btn-ghost" href={`/dashboard/listings/${p.id}`}>{t('dash.edit')}</Link><Link className="btn-ghost" href={`/dashboard/listings/${p.id}/tour`}>{t('dash.tourEdit')}</Link><button className="btn-ghost" disabled={arch.isPending} onClick={() => arch.mutate(p.id)}>{t('dash.archive')}</button><button className="btn-ghost text-red-700" data-del={p.id} onClick={() => setConfirm(p.id)}>{t('dash.delete')}</button></>}</div></li>); })}</ul><div className="hidden md:block overflow-x-auto"><table className="w-full min-w-[720px]" data-testid="listing-table"><thead><tr className="kicker !text-graphite text-start border-b border-ink">{[t('form.title'), t('adm.status'), t('dash.views'), t('dash.favorites'), t('dash.inquiries'), ''].map((h, i) => <th key={i} className="text-start py-3 pe-4 font-semibold">{h}</th>)}</tr></thead>
            <tbody>{mine.data.data.map((p) => { const s = per.get(p.id); return (
              <tr key={p.id} className="border-b border-line align-middle" data-testid="listing-row">
                <td className="py-4 pe-4"><Link href={p.status === 'APPROVED' ? `/properties/${p.id}` : `/dashboard/listings/${p.id}`} className="flex items-center gap-4"><span className="w-20 aspect-[4/3] bg-bone shrink-0 overflow-hidden">{p.coverImageUrl && <img src={p.coverImageUrl} alt="" loading="lazy" decoding="async" width={224} height={168} className="size-full object-cover" />}</span><span className="font-display text-lg">{pick(p.title.en, p.title.ar)}</span></Link></td>
                <td className="pe-4"><StatusBadge status={p.status} />{p.status === 'REJECTED' && p.rejectionReason && <p className="text-xs text-red-700 mt-1 max-w-[16rem]" data-testid="rejection-reason">{t('dash.rejectedWhy')} {p.rejectionReason}</p>}</td><td className="pe-4">{fmt(s?.views ?? p.viewCount)}</td><td className="pe-4">{fmt(s?.favorites ?? p.favoriteCount)}</td><td className="pe-4">{s ? fmt(s.inquiries) : '\u2014'}</td>
                <td className="text-end whitespace-nowrap">{confirm === p.id ? <span role="group" aria-label={t('dash.confirmRemoveLabel')} onKeyDown={(e) => { if (e.key === 'Escape') cancelDelete(p.id); }} className="inline-flex gap-2 items-center text-sm">{t('dash.confirmDelete')}<button className="btn-clay py-1.5 px-3" disabled={del.isPending} onClick={() => del.mutate(p.id)}>{t('common.confirm')}</button><button className="btn-ghost" ref={focusIfVisible} onClick={() => cancelDelete(p.id)}>{t('common.cancel')}</button></span> : <><Link className="btn-ghost" href={`/dashboard/listings/${p.id}`}>{t('dash.edit')}</Link><Link className="btn-ghost" href={`/dashboard/listings/${p.id}/tour`}>{t('dash.tourEdit')}</Link><button className="btn-ghost" disabled={arch.isPending} onClick={() => arch.mutate(p.id)}>{t('dash.archive')}</button><button className="btn-ghost text-red-700" data-del={p.id} onClick={() => setConfirm(p.id)}>{t('dash.delete')}</button></>}</td>
              </tr>); })}</tbody></table></div><Pagination page={mine.data.pagination.page} totalPages={mine.data.pagination.totalPages} onPage={setPage} /></>
        )}
      </section>
    </div>
  );
}
export default function Page() { return <Guard roles={['OWNER', 'ADMIN']}><Dash /></Guard>; }
