'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import type { PropertyStatus, Role } from '@/lib/api/types';
import { Guard } from '@/components/Guard';
import { useI18n } from '@/lib/i18n';
import { cityLabel, roleLabel, ROLES } from '@/lib/labels';
import { Stat } from '@/components/Charts';
import { StatusBadge } from '@/components/StatusBadge';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useToasts } from '@/stores/ui';
import { clearUrlPage, errMessage, useClampPage, useMe, useUrlPage, useUrlParam } from '@/lib/hooks';
import { Price } from '@/components/PropertyCard';
import { REJECT_REASON_MAX, validateRejectReason } from '@/lib/adminValidation';

function Review({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, pick, fmt } = useI18n(); const qc = useQueryClient(); const push = useToasts((s) => s.push);
  const prop = useQuery({ queryKey: ['admin-prop', id], queryFn: () => api.properties.get(id).then((r) => r.property) });
  const flags = useQuery({ queryKey: ['flags', id], queryFn: () => api.ai.qualityFlags(id), retry: false });
  const [checks, setChecks] = useState<boolean[]>([false, false, false, false]); const [reason, setReason] = useState(''); const [err, setErr] = useState('');
  // The checklist counted itself and then approved at 0/4 without a word, so a listing could go live
  // with none of the reviewer's own checks ticked. Approval now asks once when any are missing; it
  // is still the reviewer's call, and the answer is one click.
  const [askApprove, setAskApprove] = useState(false);
  const done = () => { qc.invalidateQueries({ queryKey: ['admin-props'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] }); push(t('adm.reviewed')); onClose(); };
  const approve = useMutation({ mutationFn: () => api.admin.approve(id), onSuccess: done, onError: (e) => push(errMessage(e, t), 'err') });
  const reject = useMutation({ mutationFn: () => api.admin.reject(id, reason.trim()), onSuccess: done, onError: (e) => push(errMessage(e, t), 'err') });
  const p = prop.data; const n = checks.filter(Boolean).length;
  const panel = useRef<HTMLDivElement>(null); const closeRef = useRef(onClose); closeRef.current = onClose;
  useEffect(() => { const prev = document.activeElement as HTMLElement | null; panel.current?.focus(); const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { closeRef.current(); return; } if (e.key !== 'Tab' || !panel.current) return; const f = Array.from(panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')); if (!f.length) return; const first = f[0], last = f[f.length - 1], a = document.activeElement; if (e.shiftKey && (a === first || a === panel.current)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); } else if (!panel.current.contains(a)) { e.preventDefault(); first.focus(); } }; document.addEventListener('keydown', onKey); return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); }; }, []);
  return (
    <div role="dialog" aria-modal aria-label={t('adm.review')} className="fixed inset-0 z-[80] flex justify-end bg-night/50" onClick={onClose}>
      <div ref={panel} tabIndex={-1} className="w-full max-w-xl bg-paper h-full overflow-y-auto p-5 md:p-8 space-y-6 outline-none" onClick={(e) => e.stopPropagation()} data-testid="review-panel">
        <div className="flex justify-between items-start"><h2 className="font-display text-3xl">{p ? pick(p.title.en, p.title.ar) : t('common.loading')}</h2><button className="btn-ghost" onClick={onClose}>{t('common.close')}</button></div>
        {prop.error ? <ErrorState error={prop.error} onRetry={() => prop.refetch()} /> : !p ? <Skeleton className="h-64" /> : <>
          {/* The reviewer approves against these photos, and the checklist asks whether they show every room. Showing the first six said nothing about the rest. */}
          <div className="grid grid-cols-3 gap-2">{p.images.map((im) => <img key={im.id} src={im.url} alt="" loading="lazy" decoding="async" width={224} height={168} className="aspect-[4/3] object-cover" />)}</div>
          <p className="text-xs text-graphite" data-testid="review-photo-count">{t('adm.photos')}: {p.images.length}</p>
          <p className="text-sm text-graphite">{p.address}, {cityLabel(t, p.city)} · <Price p={p} /> · {fmt(p.area)} m² · {fmt(p.rooms)} / {fmt(p.bathrooms)}</p>
          <p className="text-sm">{pick(p.description.en, p.description.ar)}</p>
          {p.hasTour && <Link className="btn-line" href={`/tour/${p.id}?preview=1`} target="_blank">{t('p.tour')}</Link>}
          <div><h3 className="kicker mb-2">{t('adm.quality')} {flags.data && <span className="text-ink">· {fmt(flags.data.score)}/{fmt(100)}</span>}</h3>
            {flags.isLoading ? <Skeleton className="h-10" /> : flags.error ? <p className="text-sm text-graphite">{t('adm.noFlags')}</p> : flags.data?.flags.length === 0 ? <p className="text-sm text-sage">✓</p> : <ul className="space-y-1 text-sm">{flags.data?.flags.map((f) => <li key={f.code} className="flex gap-2"><span className={`chip ${f.severity === 'critical' ? 'border-red-700 text-red-700' : f.severity === 'warning' ? 'border-amber-700 text-amber-800' : ''}`}>{f.severity}</span>{pick(f.message.en, f.message.ar)}</li>)}</ul>}</div>
          <fieldset><legend className="kicker mb-2">{t('adm.checks')} · {n}/4 {t('adm.checksDone')}</legend>{(['adm.c1', 'adm.c2', 'adm.c3', 'adm.c4'] as const).map((k, i) => <label key={k} className="flex gap-3 text-sm py-1 cursor-pointer"><input type="checkbox" className="accent-[#1D68DE]" checked={checks[i]} onChange={() => setChecks(checks.map((c, j) => (j === i ? !c : c)))} />{t(k)}</label>)}</fieldset>
          {p.status === 'PENDING' ? <div className="space-y-4 border-t border-line pt-5 sticky bottom-0 bg-paper -mx-5 px-5 md:-mx-8 md:px-8 pb-4 -mb-5 md:-mb-8 z-10" data-testid="review-actions">
            <label className="label" htmlFor="reason">{t('adm.notes')}</label><textarea id="reason" className="field" rows={3} maxLength={REJECT_REASON_MAX} value={reason} onChange={(e) => { setReason(e.target.value); setErr(''); }} data-testid="reject-reason" />{err && <p role="alert" className="text-red-700 text-xs">{err}</p>}
            {askApprove && <div data-testid="approve-ask" className="space-y-2"><p role="alert" className="text-xs text-red-700">{t('adm.approveAsk')}</p><div className="flex gap-2"><button className="btn-ink flex-1" disabled={approve.isPending} onClick={() => approve.mutate()} data-testid="approve-confirm">{t('adm.approveAnyway')}</button><button className="btn-line flex-1" disabled={approve.isPending} onClick={() => setAskApprove(false)}>{t('common.cancel')}</button></div></div>}
            <div className="flex gap-3"><button className="btn-ink flex-1" disabled={approve.isPending || reject.isPending} onClick={() => (n < 4 ? setAskApprove(true) : approve.mutate())} data-testid="approve">{t('adm.approve')}</button><button className="btn-line flex-1 !text-red-700 !border-red-700 hover:!bg-red-700 hover:!text-paper" disabled={approve.isPending || reject.isPending} data-testid="reject" onClick={() => { const why = validateRejectReason(reason); if (why) { setErr(t(why)); return; } reject.mutate(); }}>{t('adm.reject')}</button></div></div>
            : <p className="text-sm text-graphite">{t('adm.notPending')} <StatusBadge status={p.status} /></p>}
        </>}
      </div>
    </div>
  );
}
function Listings() {
  const { t, pick, fmt } = useI18n(); const [statusRaw, setStatusRaw] = useUrlParam('status', 'PENDING'); const [page, setPage] = useUrlPage(); const [open, setOpen] = useState<string | null>(null);
  const STATUSES: PropertyStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'DRAFT'];
  const status = STATUSES.includes(statusRaw as PropertyStatus) ? (statusRaw as PropertyStatus) : 'PENDING';
  const setStatus = (s: PropertyStatus) => { setStatusRaw(s); setPage(1); };
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['admin-props', status, page], queryFn: () => api.admin.properties({ status, page, limit: 10 }), placeholderData: keepPreviousData });
  useClampPage(page, data?.pagination.totalPages ?? 0, setPage);
  return (
    <section aria-label={t('adm.queue')}><div className="flex flex-wrap gap-2 mb-6" role="tablist">{(['PENDING', 'APPROVED', 'REJECTED', 'DRAFT'] as PropertyStatus[]).map((s) => <button key={s} role="tab" aria-selected={status === s} className={status === s ? 'btn-ink py-2' : 'btn-line py-2'} onClick={() => { setStatus(s); setPage(1); }}>{t(`status.${s.toLowerCase()}` as never)}</button>)}</div>
      {error ? <ErrorState error={error} onRetry={() => refetch()} /> : isLoading ? <Skeleton className="h-48" /> : !data?.data.length ? <EmptyState title={t('adm.empty')} /> : <><ul className="divide-y divide-line border-y border-line" data-testid="admin-list">{data.data.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3"><img src={p.coverImageUrl ?? ''} alt="" loading="lazy" decoding="async" width={80} height={60} className="w-20 aspect-[4/3] object-cover bg-bone" /><div className="flex-1 basis-40 min-w-0"><p className="font-display text-lg truncate">{pick(p.title.en, p.title.ar)}</p><p className="text-xs text-graphite">{cityLabel(t, p.city)} · {fmt(p.price)} {p.currency}</p></div><StatusBadge status={p.status} />{/* Ten rows of a button named "Review" told a screen reader nothing about which listing each one
                opens; the name now carries the title, and the visible label stays short. */}
              <button className="btn-line py-2 min-h-[44px]" aria-label={`${t('adm.review')}: ${pick(p.title.en, p.title.ar)}`} onClick={() => setOpen(p.id)} data-testid="open-review">{t('adm.review')}</button></li>)}</ul><Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onPage={setPage} /></>}
      {open && <Review id={open} onClose={() => setOpen(null)} />}</section>
  );
}
function Users() {
  const { t } = useI18n(); const { data: me } = useMe(); const qc = useQueryClient(); const push = useToasts((s) => s.push); const [q, setQ] = useUrlParam('q', ''); const [role, setRole] = useUrlParam('role', ''); const [page, setPage] = useUrlPage();
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['admin-users', q, role, page], queryFn: () => api.admin.users({ q: q || undefined, role: (role as Role) || undefined, page, limit: 10 }), placeholderData: keepPreviousData });
  const upd = useMutation({ mutationFn: (v: { id: string; banned?: boolean; role?: Role }) => api.admin.updateUser(v.id, { banned: v.banned, role: v.role }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); push(t('adm.reviewed')); }, onError: (e) => push(errMessage(e, t), 'err') });
  // A role select changes the account's power the moment it moves, and a stray arrow key moves it.
  // Ask first, and put the select back where it was when the answer is no.
  // The question is asked in the page, not through window.confirm: that one shows its buttons in the
  // browser's language, so an Arabic admin read the question with English OK / Cancel, and it cannot
  // be read or focused like the rest of the page.
  const [tick, setTick] = useState(0);
  const [ask, setAsk] = useState<{ id: string; text: string; role?: Role; banned?: boolean } | null>(null);
  const changeRole = (u: { id: string; name: string; role: Role }, role: Role) => {
    if (role === u.role) return;
    setAsk({ id: u.id, role, text: `${t('adm.confirmRole')} ${u.name}: ${roleLabel(t, u.role)} → ${roleLabel(t, role)}?` });
  };
  const changeBan = (u: { id: string; name: string; banned: boolean }) => {
    setAsk({ id: u.id, banned: !u.banned, text: `${u.banned ? t('adm.confirmActivate') : t('adm.confirmSuspend')} ${u.name}?` });
  };
  // A refused role change puts the menu back where it was; the tick remounts it.
  const answer = (yes: boolean) => {
    const a = ask; setAsk(null);
    if (!a) return;
    if (!yes) { if (a.role) setTick((n) => n + 1); return; }
    upd.mutate(a.role ? { id: a.id, role: a.role } : { id: a.id, banned: a.banned });
  };
  const askBlock = (u: { id: string }) => ask?.id !== u.id ? null : (
    <span role="group" aria-label={t('adm.confirmLabel')} data-testid="admin-confirm" onKeyDown={(e) => { if (e.key === 'Escape') answer(false); }} className="basis-full inline-flex flex-wrap items-center gap-2 text-xs">
      <span>{ask.text}</span>
      <button className="btn-clay py-1 px-2" data-testid="admin-confirm-yes" disabled={upd.isPending} onClick={() => answer(true)}>{t('common.confirm')}</button>
      <button className="btn-ghost" data-testid="admin-confirm-cancel" onClick={() => answer(false)}>{t('common.cancel')}</button>
    </span>
  );
  return (
    <section aria-label={t('adm.users')}><div className="flex flex-wrap gap-4 mb-6 items-end"><div className="flex-1 min-w-[200px]"><label className="label" htmlFor="uq">{t('search.q')}</label><input id="uq" className="field" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div><select aria-label={t('adm.role')} className="field !w-auto" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}><option value="">{t('adm.all')}</option>{ROLES.map((r) => <option key={r} value={r}>{roleLabel(t, r)}</option>)}</select></div>
      {error ? <ErrorState error={error} onRetry={() => refetch()} /> : isLoading ? <Skeleton className="h-48" /> : !data?.data.length ? <EmptyState title={t('adm.empty')} /> : <><ul className="md:hidden divide-y divide-line border-y border-line" data-testid="user-cards">{data.data.map((u) => <li key={u.id} className="py-4 space-y-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-medium">{u.name}</p><p className="text-sm text-graphite break-all" dir="ltr">{u.email}</p></div><span className={`chip shrink-0 ${u.banned ? 'border-red-700 text-red-700' : 'border-sage text-sage'}`}>{u.banned ? t('adm.banned') : t('adm.active')}</span></div><div className="flex items-center gap-3"><select key={`m-${u.id}-${tick}`} aria-label={`${t('adm.role')} ${u.name}`} className="field !py-2 !w-auto flex-1" value={u.role} disabled={u.id === me?.id || upd.isPending} onChange={(e) => changeRole(u, e.target.value as Role)} data-testid={`user-role-${u.id}`}>{ROLES.map((r) => <option key={r} value={r}>{roleLabel(t, r)}</option>)}</select><button className="btn-line min-h-[44px]" disabled={u.id === me?.id || upd.isPending} onClick={() => changeBan(u)}>{u.banned ? t('adm.activate') : t('adm.suspend')}</button></div>{askBlock(u)}{u.id === me?.id && <p className="text-xs text-graphite" data-testid="self-row-note">{t('adm.selfNote')}</p>}</li>)}</ul><div className="hidden md:block overflow-x-auto"><table className="w-full min-w-[620px] text-sm" data-testid="user-table"><thead><tr className="kicker !text-graphite border-b border-ink">{[t('adm.name'), t('auth.email'), t('adm.role'), t('adm.status'), ''].map((h, i) => <th key={i} className="text-start py-2 pe-3">{h}</th>)}</tr></thead><tbody>{data.data.map((u) => <tr key={u.id} className="border-b border-line"><td className="py-3 pe-3 font-medium">{u.name}</td><td className="pe-3" dir="ltr">{u.email}</td><td className="pe-3"><select key={`d-${u.id}-${tick}`} aria-label={`${t('adm.role')} ${u.name}`} className="field !py-1 !w-auto" value={u.role} disabled={u.id === me?.id || upd.isPending} onChange={(e) => changeRole(u, e.target.value as Role)} data-testid={`user-role-${u.id}`}>{ROLES.map((r) => <option key={r} value={r}>{roleLabel(t, r)}</option>)}</select></td><td className="pe-3"><span className={`chip ${u.banned ? 'border-red-700 text-red-700' : 'border-sage text-sage'}`}>{u.banned ? t('adm.banned') : t('adm.active')}</span></td><td className="text-end"><button className="btn-ghost" disabled={u.id === me?.id || upd.isPending} onClick={() => changeBan(u)}>{u.banned ? t('adm.activate') : t('adm.suspend')}</button>{askBlock(u)}{u.id === me?.id && <p className="text-xs text-graphite mt-1" data-testid="self-row-note">{t('adm.selfNote')}</p>}</td></tr>)}</tbody></table></div><Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onPage={setPage} /></>}</section>
  );
}
function Admin() {
  const { t, fmt } = useI18n(); const [tabRaw, setTabRaw] = useUrlParam('tab', 'overview');
  const TAB_KEYS = ['overview', 'listings', 'users'] as const;
  const tab = (TAB_KEYS as readonly string[]).includes(tabRaw) ? (tabRaw as (typeof TAB_KEYS)[number]) : 'overview';
  const setTab = (k: (typeof TAB_KEYS)[number]) => { clearUrlPage(); setTabRaw(k); };
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: api.admin.stats });
  return (
    <div className="container-x py-12"><p className="kicker">{t('nav.admin')}</p><h1 className="h-display text-5xl md:text-6xl mt-2 mb-8">{t('adm.title')}</h1>
      <div className="flex gap-2 mb-10 border-b border-line pb-4" role="tablist">{([['overview', t('adm.stats')], ['listings', t('adm.queue')], ['users', t('adm.users')]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} data-testid={`tab-${k}`} className={tab === k ? 'btn-ink py-2' : 'btn-ghost'} onClick={() => setTab(k)}>{l}{k === 'listings' && stats.data && stats.data.pendingReviews > 0 && <span className="ms-2 bg-clay text-paper text-[10px] px-1.5">{stats.data.pendingReviews}</span>}</button>)}</div>
      {tab === 'overview' && (stats.error ? <ErrorState error={stats.error} onRetry={() => stats.refetch()} /> : !stats.data ? <Skeleton className="h-40" /> : <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-10"><Stat label={t('adm.users')} value={fmt(stats.data.users.total)} sub={`${fmt(stats.data.users.owners)} ${t('adm.owner')}`} /><Stat label={t('adm.properties')} value={fmt(stats.data.properties.total)} /><Stat label={t('adm.pending')} value={fmt(stats.data.pendingReviews)} /><Stat label={t('status.approved')} value={fmt(stats.data.properties.byStatus.APPROVED ?? 0)} /></div>)}
      {tab === 'listings' && <Listings />}{tab === 'users' && <Users />}
    </div>
  );
}
export default function Page() { return <Guard roles={['ADMIN']}><Admin /></Guard>; }
