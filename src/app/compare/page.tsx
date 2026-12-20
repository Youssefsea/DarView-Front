'use client';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import { useCompare } from '@/stores/ui';
import { useI18n } from '@/lib/i18n';
import { cityLabel } from '@/lib/labels';
import { pricePerM2 } from '@/lib/utils';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { Price } from '@/components/PropertyCard';
import { useEffect, useState } from 'react';
import { useMe } from '@/lib/hooks';
import { useToasts } from '@/stores/ui';

export default function ComparePage() {
  const { t, pick, fmt, locale, count } = useI18n();
  // Ratings carry a decimal: the page formats them for its language instead of with toFixed, which
  // printed "4.5" with a Latin point and Latin digits on the Arabic site.
  const oneDecimal = (n: number) => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n); const ids = useCompare((s) => s.ids); const remove = useCompare((s) => s.remove); const clear = useCompare((s) => s.clear);
  // Removing a home used to focus the next Remove button from a timer, while the selection change
  // re-ran the query and the page swapped the table for a skeleton - so the node that got focus was
  // often replaced a moment later and the keyboard user landed back on <body>. The focus now happens
  // in an effect that runs after the new table is on screen, at the position the removed home held.
  const [focusAt, setFocusAt] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false); useEffect(() => setMounted(true), []);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['compare', ids], queryFn: () => api.compare.get(ids), enabled: mounted && ids.length >= 2, retry: false, placeholderData: (prev) => prev });
  // The API has saved comparisons (2-4 approved homes each); until now no screen offered to keep
  // one, so a selection died with the tab.
  const { data: me } = useMe(); const push = useToasts((st) => st.push); const qc = useQueryClient(); const setIds = useCompare((st) => st.setIds);
  // The selection lives in the browser, so a comparison could not be sent to anyone. The address now
  // carries it: opening a link with ?ids= restores the selection, and paging or removing updates it.
  // A link can name more homes than a table can hold. Dropping the extras in silence left two homes
  // missing from a six-home link with no word about them, so the page says how many it set aside.
  const [trimmed, setTrimmed] = useState(0);
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('ids');
    if (!raw) return;
    const all = raw.split(',').map((x) => x.trim()).filter(Boolean);
    const list = all.slice(0, 4);
    if (all.length > 4) setTrimmed(all.length - 4);
    if (list.length >= 2) setIds(list);
  }, [setIds]);
  useEffect(() => {
    if (!mounted) return;
    const u = new URL(window.location.href);
    if (ids.length >= 2) u.searchParams.set('ids', ids.join(',')); else u.searchParams.delete('ids');
    if (u.toString() !== window.location.href) window.history.replaceState(null, '', u.toString());
  }, [ids, mounted]);
  const savedQ = useQuery({ queryKey: ['saved-comparisons'], queryFn: () => api.compare.savedList(), enabled: mounted && !!me, retry: false });
  useEffect(() => {
    if (focusAt === null) return;
    const btns = [...document.querySelectorAll<HTMLElement>('[data-cmp-remove]')];
    (btns[Math.min(focusAt, btns.length - 1)] ?? document.querySelector<HTMLElement>('h1'))?.focus();
    setFocusAt(null);
  }, [focusAt, ids]);
  // The API stores the same set as many times as it is asked to, so a second click on "Save this
  // comparison" put an identical row in the saved list - two entries a reader cannot tell apart.
  // The button becomes the saved state instead of offering to save the same thing again.
  const alreadySaved = !!savedQ.data?.some((c) => c.propertyIds.length === ids.length && c.propertyIds.every((id) => ids.includes(id)));
  const saveMut = useMutation({
    mutationFn: () => api.compare.save(ids),
    onSuccess: () => { push(t('cmp.saved')); qc.invalidateQueries({ queryKey: ['saved-comparisons'] }); },
    onError: () => push(t('common.error'), 'err'),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => api.compare.deleteSaved(id),
    onSuccess: () => { push(t('cmp.savedDeleted')); qc.invalidateQueries({ queryKey: ['saved-comparisons'] }); },
    onError: () => push(t('common.error'), 'err'),
  });
  // Deleting a saved comparison destroys a curated set of homes, so it asks first, the way removing a
  // listing or a review does.
  const [confirmSaved, setConfirmSaved] = useState<string | null>(null);
  const savedBlock = me && savedQ.data && savedQ.data.length > 0 ? (
    <section className="mt-16" aria-label={t('cmp.savedTitle')} data-testid="saved-comparisons">
      <h2 className="kicker mb-4">{t('cmp.savedTitle')}</h2>
      <ul className="divide-y divide-line border-y border-line">
        {savedQ.data.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 py-3" data-testid="saved-comparison">
            <span className="flex-1 text-sm text-graphite">{count(c.propertyIds.length, 'cmp.countHomes')} · {new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' }).format(new Date(c.createdAt))}</span>
            <button className="btn-line py-2 min-h-[44px]" data-testid="open-saved" onClick={() => { setIds(c.propertyIds); push(t('cmp.opened')); }}>{t('cmp.open')}</button>
            {confirmSaved === c.id ? <span role="group" aria-label={t('cmp.confirmDeleteLabel')} onKeyDown={(e) => { if (e.key === 'Escape') setConfirmSaved(null); }} className="inline-flex flex-wrap items-center gap-2 text-xs">{t('cmp.confirmDelete')}<button className="btn-clay py-1.5 px-3" data-testid="confirm-delete-saved" disabled={delMut.isPending} onClick={() => { delMut.mutate(c.id); setConfirmSaved(null); }}>{t('common.confirm')}</button><button className="btn-ghost" data-testid="cancel-delete-saved" onClick={() => setConfirmSaved(null)}>{t('common.cancel')}</button></span>
              : <button className="btn-ghost text-xs" data-testid="delete-saved" onClick={() => setConfirmSaved(c.id)} disabled={delMut.isPending}>{t('cmp.deleteSaved')}</button>}
          </li>
        ))}
      </ul>
    </section>
  ) : null;
  // The API names the homes it could not return (archived, deleted, no longer approved); drop
  // them from the saved comparison instead of failing the page and losing the rest.
  const missing = data?.missing?.join(',') ?? '';
  // Dropping a home that left the market is right, but doing it in silence is not: the column
  // vanished, and with one home left the page said "pick another" without saying why.
  const [dropped, setDropped] = useState(0);
  useEffect(() => { if (!missing) return; const gone = missing.split(',').filter(Boolean); if (gone.length) setDropped((n) => n + gone.length); for (const id of gone) remove(id); }, [missing, remove]);
  const droppedNote = dropped > 0 ? <p className="text-sm text-clay mb-6" data-testid="compare-missing">{dropped === 1 ? t('cmp.goneOne') : t('cmp.goneMany')}</p> : null;
  const trimmedNote = trimmed > 0 ? <p className="text-sm text-clay mb-6" data-testid="compare-trimmed">{trimmed === 1 ? t('cmp.trimmedOne') : t('cmp.trimmedMany')}</p> : null;
  if (!mounted) return <div className="container-x py-12"><Skeleton className="h-96" /></div>;
  if (ids.length < 2) return <><h1 tabIndex={-1} className="sr-only outline-none">{t('cmp.title')}</h1>{droppedNote}<EmptyState title={t('cmp.empty')} hint={ids.length === 1 ? t('cmp.needTwo') : t('cmp.emptyHint')} action={{ href: '/properties', label: t('home.all') }} />{savedBlock}</>;
  if (error) return <div><ErrorState error={error} onRetry={() => refetch()} /><div className="text-center"><button className="btn-line" onClick={clear}>{t('search.reset')}</button></div></div>;
  if (isLoading || !data) return <div className="container-x py-12"><Skeleton className="h-96" /></div>;
  // The columns follow the selection, not the last response: a removed home leaves the table at once
  // instead of waiting for the refetch, so the focus can move to the next Remove button in the same
  // frame and does not land on a node that disappears a moment later.
  const ps = data.properties.filter((p) => ids.includes(p.id)); const b = data.best; const multi = ps.length > 1;
  // A monthly rent and a sale price are not the same number, so the API's cheapest pick across both
  // called a 15,000-a-month rental the best price next to a 3,000,000 sale. Only compare like with like.
  const mixed = new Set(ps.map((p) => p.purpose)).size > 1 || new Set(ps.map((p) => p.currency)).size > 1;
  // Best is recomputed from the visible columns: data.best indices refer to
  // the previous response's ordering, so after removing a home they pointed
  // at the wrong column. A tie has no best.
  const sole = (values: number[], _idx: number | undefined, dir: 'min' | 'max' = 'min') => {
    const target = dir === 'min' ? Math.min(...values) : Math.max(...values);
    const winners = values.map((v, i) => (v === target ? i : -1)).filter((i) => i >= 0);
    return winners.length === 1 ? winners[0] : undefined;
  };
  const rows: { label: string; cell: (i: number) => React.ReactNode; best?: number }[] = [
    { label: t('cmp.purpose'), cell: (i) => t(ps[i].purpose === 'RENT' ? 'search.rent' : 'search.sale') },
    { label: t('cmp.price'), cell: (i) => <Price p={ps[i]} />, best: multi && !mixed ? sole(ps.map((p) => Number(p.price)), b.cheapest) : undefined },
    // A rental's per-m² figure is rent per m² per month. Printed bare beside a sale price it reads as
    // a like-for-like number, and 107 next to 15,000 looks like a bargain rather than a different unit.
    { label: t('cmp.ppm'), cell: (i) => <>{fmt(pricePerM2(ps[i].price, ps[i].area))}{ps[i].purpose === 'RENT' && <span className="text-graphite text-xs"> {t('p.perMonth')}</span>}</>, best: multi && !mixed ? sole(ps.map((p) => Number(p.price) / p.area), b.bestPricePerSqm) : undefined },
    { label: t('cmp.area'), cell: (i) => fmt(ps[i].area), best: multi ? sole(ps.map((p) => p.area), b.largest, 'max') : undefined },
    { label: t('cmp.beds'), cell: (i) => fmt(ps[i].rooms) }, { label: t('cmp.baths'), cell: (i) => fmt(ps[i].bathrooms) },
    { label: t('cmp.type'), cell: (i) => t(`type.${ps[i].type.toLowerCase()}` as never) }, { label: t('cmp.city'), cell: (i) => [ps[i].district, cityLabel(t, ps[i].city)].filter(Boolean).join(', ') },
    { label: t('cmp.tour'), cell: (i) => (ps[i].hasTour ? t('cmp.yes') : t('cmp.no')) },
    { label: t('cmp.rating'), cell: (i) => (ps[i].ratingCount ? `${oneDecimal(ps[i].ratingAvg)} (${fmt(ps[i].ratingCount)})` : '–'), best: multi && ps.some((p) => p.ratingCount) ? sole(ps.map((p) => p.ratingAvg), b.bestRated, 'max') : undefined },
  ];
  return (
    <div className="container-x py-12"><div className="flex items-end justify-between mb-10"><h1 tabIndex={-1} className="h-display text-5xl md:text-6xl outline-none">{t('cmp.title')}</h1><div className="flex flex-wrap gap-2">{me && <button className="btn-ink" data-testid="save-comparison" onClick={() => saveMut.mutate()} disabled={saveMut.isPending || alreadySaved}>{alreadySaved ? t('cmp.saved') : saveMut.isPending ? t('common.loading') : t('cmp.save')}</button>}<button className="btn-ghost" onClick={clear}>{t('search.reset')}</button></div></div>
      {droppedNote}{trimmedNote}
      <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-start border-collapse" data-testid="compare-table">
        <thead><tr><th className="w-40" />{ps.map((p, i) => <th key={p.id} className="align-top p-3 text-start font-normal"><Link href={`/properties/${p.id}`}><div className="aspect-[4/3] bg-bone overflow-hidden mb-3">{p.images[0] && <img src={p.images[0].url} alt="" loading="lazy" decoding="async" width={224} height={168} className="size-full object-cover" />}</div><span className="font-display text-xl leading-tight block">{pick(p.title.en, p.title.ar)}</span></Link><button className="text-xs text-clay underline mt-2 min-h-[40px] pe-3" data-cmp-remove data-pid={p.id} onClick={() => { remove(p.id); setFocusAt(i); }}>{t('cmp.remove')}</button></th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.label} className="border-t border-line"><th scope="row" className="py-4 pe-4 text-start kicker !text-graphite">{r.label}</th>{ps.map((p, i) => <td key={p.id} className={`p-3 ${r.best === i ? 'bg-sage/10 font-semibold' : ''}`}>{r.cell(i)}{r.best === i && <span className="ms-2 text-[10px] uppercase tracking-wide text-sage">{t('cmp.best')}</span>}</td>)}</tr>)}</tbody>
      </table></div>{savedBlock}</div>
  );
}
