'use client';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import type { Review } from '@/lib/api/types';
import { useI18n } from '@/lib/i18n';
import { errMessage, useClampPage, useLoginHref, useMe } from '@/lib/hooks';
import { useToasts } from '@/stores/ui';
import { ApiError } from '@/lib/api/client';
import { Pagination } from './Pagination';
import { ErrorState, Skeleton } from './ui/States';

// The API has always answered GET /properties/:id/reviews and the compare table prints
// "4.8 (12)", but nothing in the app ever listed a review: the rating was a number with no
// source behind it. This is that source, plus the form that writes one.
function Stars({ n, label }: { n: number; label?: string }) {
  return (
    <span className="text-clay" aria-label={`${label ?? n} / 5`} data-rating={n}>
      {'★'.repeat(n)}
      <span className="text-line">{'★'.repeat(5 - n)}</span>
    </span>
  );
}

function Form({ propertyId, onDone }: { propertyId: string; onDone: () => void }) {
  const { t, fmt } = useI18n(); const push = useToasts((s) => s.push);
  const [rating, setRating] = useState(5); const [comment, setComment] = useState('');
  const m = useMutation({
    mutationFn: () => api.reviews.create(propertyId, { rating, comment: comment.trim() || undefined }),
    onSuccess: () => { push(t('rev.saved')); setComment(''); onDone(); },
    onError: (e) => push(errMessage(e, t), 'err'),
  });
  return (
    <form className="border border-line p-4 space-y-3" data-testid="review-form" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
      <div><label className="label" htmlFor="rev-rating">{t('rev.rating')}</label>
        <select id="rev-rating" className="field" value={rating} onChange={(e) => setRating(Number(e.target.value))} data-testid="review-rating">
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({fmt(n)}/{fmt(5)})</option>)}
        </select></div>
      <div><label className="label" htmlFor="rev-comment">{t('rev.comment')}</label>
        <textarea id="rev-comment" className="field" rows={3} maxLength={1000} value={comment} placeholder={t('rev.commentHint')} onChange={(e) => setComment(e.target.value)} data-testid="review-comment" /></div>
      <button className="btn-ink w-full" type="submit" disabled={m.isPending} data-testid="review-submit">{m.isPending ? t('common.loading') : t('rev.submit')}</button>
    </form>
  );
}

export function Reviews({ propertyId, ownerId }: { propertyId: string; ownerId: string }) {
  const { t, fmt, locale, count } = useI18n(); const qc = useQueryClient(); const push = useToasts((s) => s.push);
  const { data: me } = useMe(); const loginHref = useLoginHref();
  const [page, setPage] = useState(1);
  // The page number lives in the URL, so a reload or a shared link lands on the page the reader was
  // on instead of starting over at the first one. The search page keeps its page the same way.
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
  // The caller is part of the key: the list now answers "did I review this home?", and a page load
  // asks before the session has been restored, so an anonymous answer must not be reused once the
  // reader is known.
  const q = useQuery({ queryKey: ['reviews', propertyId, page, me?.id ?? 'anon'], queryFn: () => api.reviews.list(propertyId, page) });
  useClampPage(page, q.data?.pagination.totalPages ?? 0, goPage);
  // The caller's own review comes from the API, not from the page on screen. Looking only at the
  // page meant a review pushed past the first one left the review form on offer for a home the
  // reader had already reviewed, and posting it failed with a conflict they could not act on.
  const mine = me && q.data ? q.data.mine ?? null : null;
  const del = useMutation({
    mutationFn: (id: string) => api.reviews.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['reviews', propertyId] }); qc.invalidateQueries({ queryKey: ['property', propertyId] }); setConfirmId(null); push(t('rev.removed')); },
    onError: (e) => push(errMessage(e, t), 'err'),
  });
  const isOwner = me?.id === ownerId;
  // Deleting a review is deleting words the reader wrote, and it happened on one click while every
  // other destructive action in the app asks first. It asks here too, and says what it did after.
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const cancelRemove = (id: string) => { setConfirmId(null); requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-rev-del="${id}"]`)?.focus()); };
  const focusCancel = (el: HTMLButtonElement | null) => { if (el && el.offsetParent !== null) el.focus(); };
  // The average is a tenth of a star, so printing it as a whole number said "5 average" for 4.7. The
  // compare table already shows one decimal; the review summary now matches it.
  const oneDecimal = (n: number) => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);
  const when = (iso: string) => new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' }).format(new Date(iso));
  const total = q.data?.pagination.total ?? 0;
  return (
    <section className="mt-16 border-t border-line pt-10" aria-label={t('rev.title')} data-testid="reviews">
      <div className="flex flex-wrap items-baseline justify-between gap-3 mb-6">
        <h2 className="kicker">{t('rev.title')}</h2>
        {q.data && total > 0 && <p className="text-sm text-graphite" data-testid="reviews-summary"><Stars n={Math.round(q.data.averageRating)} label={oneDecimal(q.data.averageRating)} /> <span className="font-display text-xl text-ink ms-2">{oneDecimal(q.data.averageRating)}</span> {t('rev.average')} · {count(total, 'rev.count')}</p>}
      </div>
      {q.isLoading ? <Skeleton className="h-24" /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          {total === 0 ? <p className="text-graphite" data-testid="reviews-empty">{t('rev.none')} <span className="block text-sm mt-1">{t('rev.noneHint')}</span></p> : (
            <>
              <ul className="divide-y divide-line border-y border-line">
                {q.data!.data.map((r: Review) => (
                  <li key={r.id} className="py-4 flex gap-4" data-testid="review-item">
                    <div className="flex-1 min-w-0">
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><Stars n={r.rating} /><span className="font-medium text-sm">{r.author.name}</span><span className="text-xs text-graphite">{when(r.createdAt)}</span></p>
                      {r.comment && <p className="text-sm mt-2 whitespace-pre-line">{r.comment}</p>}
                    </div>
                    {me?.id === r.author.id && (confirmId === r.id ? <span role="group" aria-label={t('rev.confirmRemoveLabel')} data-testid="review-remove-confirm" className="inline-flex flex-wrap items-center gap-2 self-start text-xs" onKeyDown={(e) => { if (e.key === 'Escape') cancelRemove(r.id); }}>{t('rev.confirmRemove')}<button className="btn-clay py-1 px-2" disabled={del.isPending} data-testid="review-remove-yes" onClick={() => del.mutate(r.id)}>{t('common.confirm')}</button><button className="btn-ghost" ref={focusCancel} data-testid="review-remove-cancel" onClick={() => cancelRemove(r.id)}>{t('common.cancel')}</button></span> : <button className="btn-ghost text-xs self-start" data-rev-del={r.id} onClick={() => setConfirmId(r.id)} disabled={del.isPending}>{t('rev.remove')}</button>)}
                  </li>
                ))}
              </ul>
              {q.data!.pagination.totalPages > 1 && <Pagination page={q.data!.pagination.page} totalPages={q.data!.pagination.totalPages} onPage={goPage} />}
            </>
          )}
          <div className="mt-8">
            {isOwner ? <p className="text-sm text-graphite" data-testid="reviews-owner-note">{t('rev.ownerNote')}</p>
              : !me ? <p className="text-sm text-graphite"><a className="underline underline-offset-4 hover:text-clay" href={loginHref}>{t('rev.login')}</a></p>
                : mine ? <p className="text-sm text-graphite" data-testid="reviews-already">{t('rev.already')}{q.data!.minePage && q.data!.minePage !== page && <> <button type="button" className="underline underline-offset-4 hover:text-clay" data-testid="my-review-link" onClick={() => goPage(q.data!.minePage!)}>{t('rev.showMine')} ({fmt(q.data!.minePage!)})</button></>}</p>
                  : <><h3 className="kicker mb-3">{t('rev.write')}</h3><Form propertyId={propertyId} onDone={() => qc.invalidateQueries({ queryKey: ['reviews', propertyId] })} /></>}
          </div>
        </>
      )}
    </section>
  );
}
