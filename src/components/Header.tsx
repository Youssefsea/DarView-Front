'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Logo } from './Logo';
import { useI18n } from '@/lib/i18n';
import { useLoginHref, useMe } from '@/lib/hooks';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import { useCompare, useToasts } from '@/stores/ui';

export function Header() {
  const { t, locale, setLocale } = useI18n();
  const { data: me, isLoading: meLoading } = useMe(); const loginHref = useLoginHref();
  const qc = useQueryClient(); const router = useRouter(); const path = usePathname();
  const cmp = useCompare((s) => s.ids.length);
  const push = useToasts((s) => s.push);
  const [signingOut, setSigningOut] = useState(false);
  // The unread badge is the only sign an owner gets that a listing went live or was rejected,
  // so it rides along in the header and refreshes when the window regains focus. The app turns
  // focus refetching off globally, so this query turns it back on for itself: without that, an
  // owner who left the tab open kept seeing the count from before the news arrived.
  const { data: ntf } = useQuery({ queryKey: ['notifications', 'badge'], queryFn: () => api.notifications.list(1, 1), enabled: !!me, staleTime: 30_000, refetchOnWindowFocus: 'always' });
  const unread = ntf?.unreadCount ?? 0;
  const [open, setOpen] = useState(false); const menuBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!open) return; const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); menuBtn.current?.focus(); } }; document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey); }, [open]);
  if (path.startsWith('/tour/')) return null;
  const links: [string, string][] = [['/properties?purpose=SALE', t('nav.buy')], ['/properties?purpose=RENT', t('nav.rent')], ['/map', t('nav.map')], ['/favorites', t('nav.favorites')]];
  // "You are here": the main navigation marked nothing as the current page, so on /map the Map
  // link looked and announced exactly like Buy, Rent and Saved - no cue for a screen reader and no
  // anchor for anyone scanning the bar. Each link now names itself as the current page, query
  // included, so Buy and Rent do not both claim /properties. The query is read after mount because
  // useSearchParams would force a Suspense boundary on the static demo export.
  const [search, setSearch] = useState('');
  useEffect(() => { setSearch(window.location.search); }, [path]);
  const isCurrent = (h: string) => {
    const [p, q] = h.split('?');
    if (p !== path) return false;
    const have = new URLSearchParams(search);
    for (const [k, v] of new URLSearchParams(q ?? '')) if (have.get(k) !== v) return false;
    return true;
  };
  const cur = (h: string) => (isCurrent(h) ? 'page' as const : undefined);
  // A sign-out the server never confirmed is not a sign-out: the refresh cookie stays valid, so
  // clearing the screen and showing "Sign in" told the user they were out while the next reload
  // signed them back in - on a shared machine that hands the account to whoever sits down next.
  // The header now waits for the server and, when it fails, says so and stays signed in.
  const logout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try { await api.auth.logout(); } catch { setSigningOut(false); push(t('nav.logoutFailed')); return; }
    qc.clear(); qc.setQueryData(['me'], null); setOpen(false); router.push('/'); router.refresh(); setSigningOut(false);
  };
  const [verifySent, setVerifySent] = useState(false);
  return (
    <>
    <header className="sticky top-0 z-50 bg-paper/90 backdrop-blur border-b border-line">
      <div className="container-x flex h-16 items-center justify-between gap-6">
        <Link href="/" aria-label={t('nav.homeLink')}><Logo /></Link>
        <nav className="hidden lg:flex items-center gap-8 text-sm font-medium" aria-label={t('nav.primary')}>
          {links.map(([h, l]) => <Link key={h} href={h} aria-current={cur(h)} className="hover:text-clay transition-colors aria-[current=page]:text-clay">{l}</Link>)}
          <Link href="/compare" aria-current={cur('/compare')} className="hover:text-clay transition-colors aria-[current=page]:text-clay">{t('nav.compare')}{cmp > 0 && <sup className="ms-1 text-clay font-bold">{cmp}</sup>}</Link>
          {me && <Link href="/notifications" aria-current={cur('/notifications')} className="hover:text-clay transition-colors aria-[current=page]:text-clay" data-testid="nav-notifications">{t('nav.notifications')}{unread > 0 && <sup className="ms-1 text-clay font-bold">{unread}</sup>}</Link>}
          {me && me.role !== 'BUYER' && <Link href="/dashboard" aria-current={cur('/dashboard')} className="hover:text-clay transition-colors aria-[current=page]:text-clay">{t('nav.dashboard')}</Link>}
          {me?.role === 'ADMIN' && <Link href="/admin" aria-current={cur('/admin')} className="hover:text-clay transition-colors aria-[current=page]:text-clay">{t('nav.admin')}</Link>}
        </nav>
        <div className="hidden lg:flex items-center gap-3">
          <button onClick={() => setLocale(locale === 'en' ? 'ar' : 'en')} className="btn-ghost" aria-label={t('nav.switchLang')}>{t('nav.lang')}</button>
          {meLoading ? <span className="btn-ghost opacity-0" aria-hidden="true">{t('nav.login')}</span> : me ? (<><Link href="/profile" className="btn-ghost">{me.name.split(' ')[0]}</Link><button onClick={logout} disabled={signingOut} data-testid="nav-logout" className="btn-line py-2">{t('nav.logout')}</button></>) : (<><Link href={loginHref} className="btn-ghost">{t('nav.login')}</Link><Link href="/register" className="btn-ink py-2">{t('nav.register')}</Link></>)}
        </div>
        <button ref={menuBtn} className="lg:hidden btn-ghost min-h-[44px] min-w-[44px]" aria-expanded={open} aria-controls="mnav" onClick={() => setOpen(!open)} aria-label={t('nav.menu')}>
          <svg width="22" height="14" viewBox="0 0 22 14"><path d="M0 1h22M0 13h22" stroke="currentColor" strokeWidth="1.6"/></svg>
        </button>
      </div>
      {open && (
        <div id="mnav" className="lg:hidden border-t border-line bg-paper px-5 py-6 flex flex-col gap-4 text-lg font-display" onClick={() => setOpen(false)}>
          {links.map(([h, l]) => <Link key={h} href={h} aria-current={cur(h)}>{l}</Link>)}
          <Link href="/compare" aria-current={cur('/compare')}>{t('nav.compare')} {cmp > 0 && `(${cmp})`}</Link>
          {me && <Link href="/notifications" aria-current={cur('/notifications')} onClick={() => setOpen(false)}>{t('nav.notifications')}{unread > 0 ? ` (${unread})` : ''}</Link>}
          {me && me.role !== 'BUYER' && <Link href="/dashboard" aria-current={cur('/dashboard')}>{t('nav.dashboard')}</Link>}
          {me?.role === 'ADMIN' && <Link href="/admin" aria-current={cur('/admin')}>{t('nav.admin')}</Link>}
          <div className="rule pt-4 flex flex-wrap gap-3 font-sans text-sm" onClick={(e) => e.stopPropagation()}>
            <button className="btn-line" onClick={() => setLocale(locale === 'en' ? 'ar' : 'en')}>{t('nav.lang')}</button>
            {me ? (<><Link className="btn-line" href="/profile" onClick={() => setOpen(false)}>{t('nav.profile')}</Link><button className="btn-ink" onClick={logout} disabled={signingOut} data-testid="nav-logout-mobile">{t('nav.logout')}</button></>) : (<><Link className="btn-line" href={loginHref} onClick={() => setOpen(false)}>{t('nav.login')}</Link><Link className="btn-ink" href="/register" onClick={() => setOpen(false)}>{t('nav.register')}</Link></>)}
          </div>
        </div>
      )}
    </header>
    {me && !me.emailVerified && (
      <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-sm">
        <div className="container-x py-2 flex flex-wrap items-center gap-3">
          <span>{verifySent ? t('auth.verifySent') : t('auth.verifyBanner')}</span>
          {!verifySent && <button className="underline font-semibold" onClick={async () => { await api.auth.resendVerification(me.email).catch(() => {}); setVerifySent(true); }}>{t('auth.verifyResend')}</button>}
        </div>
      </div>
    )}
    </>
  );
}
