'use client';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Guard } from '@/components/Guard';
import { api } from '@/lib/api/endpoints';
import { useI18n } from '@/lib/i18n';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { errMessage, useMe, useUrlPage } from '@/lib/hooks';
import { Pagination } from '@/components/Pagination';
import { useState } from 'react';
import { useToasts } from '@/stores/ui';
import type { AppNotification } from '@/lib/api/types';

// The backend has always written notifications for an approved listing, a rejected one, a new
// review and a new favorite, but nothing in the app ever showed them: an owner only found out by
// going back to the dashboard. This is that surface.
function Item({ n, onRead }: { n: AppNotification; onRead: (id: string) => void }) {
  const { t, pick, locale } = useI18n();
  const unread = !n.readAt;
  const pid = typeof n.data?.propertyId === 'string' ? n.data.propertyId : null;
  // propertyAvailable === false means the listing left the market: the row must not link into a
  // page that only says "not available". null/undefined means the payload predates the field.
  const gone = n.propertyAvailable === false;
  const href = pid && !gone ? `/properties/${pid}` : null;
  const when = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(n.createdAt));
  const body = (
    <div className="min-w-0">
      <p className="font-display text-lg leading-tight flex items-center gap-2">
        {unread && <span className="size-2 rounded-full bg-clay inline-block" aria-hidden />}
        {pick(n.title.en, n.title.ar)}
        {unread && <span className="sr-only">{t('ntf.unread')}</span>}
      </p>
      <p className="text-sm text-graphite mt-1">{pick(n.body.en, n.body.ar)}</p>
      <p className="text-xs text-graphite mt-2">{when}</p>
      {gone && <p className="text-xs text-clay mt-1" data-testid="ntf-unavailable">{t('ntf.unavailable')}</p>}
    </div>
  );
  return (
    <li data-ntf-id={n.id} data-ntf-unread={unread ? '1' : '0'} className={`p-4 border-b border-line ${unread ? 'bg-bone/60' : ''}`}>
      {href ? <Link href={href} onClick={() => onRead(n.id)} className="block hover:text-clay transition-colors">{body}</Link>
        : <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex-1 min-w-0">{body}</div>{unread && <button type="button" className="btn-line py-1.5 px-3 shrink-0" onClick={() => onRead(n.id)} aria-label={`${t('ntf.markRead')}: ${pick(n.title.en, n.title.ar)}`} data-testid="ntf-mark-read">{t('ntf.markRead')}</button>}</div>}
    </li>
  );
}

function List() {
  const { t, count } = useI18n(); const { data: me } = useMe(); const qc = useQueryClient();
  // The feed is paged by the API; without a pager the page would show the newest 20 and stay
  // silent about the rest, which is the same lie the map list had.
  const [page, setPage] = useUrlPage();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['notifications', page], queryFn: () => api.notifications.list(page), enabled: !!me });
  // Marking notifications read was the one action in the app that failed without a word: the count
  // stayed, the page looked untouched, and the visitor clicked again. Every other action reports its
  // failure through the shared error copy.
  const push = useToasts((s) => s.push);
  const markRead = useMutation({ mutationFn: (id: string) => api.notifications.markRead(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }), onError: (e) => push(errMessage(e, t), 'err') });
  const readAll = useMutation({ mutationFn: () => api.notifications.readAll(), onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }), onError: (e) => push(errMessage(e, t), 'err') });
  const unread = data?.unreadCount ?? 0;
  return (
    <div className="container-x py-12 max-w-3xl">
      <div className="flex items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="h-display text-4xl md:text-5xl">{t('ntf.title')}</h1>
          <p className="text-sm text-graphite mt-2" data-testid="ntf-unread">{unread > 0 ? count(unread, 'ntf.countUnread') : t('ntf.allRead')}</p>
        </div>
        <button className="btn-line" onClick={() => readAll.mutate()} disabled={unread === 0 || readAll.isPending} data-testid="ntf-read-all">{t('ntf.markAll')}</button>
      </div>
      {error ? <ErrorState error={error} onRetry={() => refetch()} /> : isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div> : !data?.data.length ? <EmptyState title={t('ntf.empty')} hint={t('ntf.emptyHint')} action={{ href: '/properties', label: t('home.all') }} /> : (
        <>
          <ul data-testid="ntf-list">{data.data.map((n) => <Item key={n.id} n={n} onRead={(id) => markRead.mutate(id)} />)}</ul>
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onPage={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        </>
      )}
    </div>
  );
}

export default function NotificationsPage() { return <Guard><List /></Guard>; }
