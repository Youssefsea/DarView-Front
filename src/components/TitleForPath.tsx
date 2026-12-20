'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import type { Key } from '@/lib/i18n/dict';

/** Which copy key names a page in the browser tab. */
function titleKey(path: string): Key | null {
  if (path === '/properties') return 'search.title';
  if (path.startsWith('/properties/')) return 'page.listing';
  if (path.startsWith('/tour/')) return 'page.tour';
  if (path === '/map') return 'nav.map';
  if (path === '/favorites') return 'fav.title';
  if (path === '/compare') return 'cmp.title';
  if (path === '/notifications') return 'ntf.title';
  if (path === '/profile') return 'profile.title';
  if (path === '/login') return 'auth.loginTitle';
  if (path === '/register') return 'auth.registerTitle';
  if (path === '/dashboard') return 'nav.dashboard';
  if (path === '/dashboard/listings/new') return 'dash.new';
  if (path.startsWith('/dashboard/listings/') && path.endsWith('/tour')) return 'dash.tourEdit';
  if (path.startsWith('/dashboard/listings/')) return 'dash.edit';
  if (path === '/admin') return 'nav.admin';
  return null;
}

/** The tab is the one place a page names itself that the app never translated: every page without a
 *  title of its own read "DarView", and /login read "login · DarView" on the Arabic site as well. */
export function TitleForPath() {
  const path = usePathname(); const { t, locale } = useI18n();
  useEffect(() => {
    const key = titleKey(path ?? '/');
    if (!key) return;
    const name = t(key);
    if (!name) return;
    const want = `${name} · DarView`;
    const set = () => { if (document.title !== want) document.title = want; };
    set();
    // The framework applies a route's own metadata after this effect runs, which put the layout's
    // default back ("DarView") on every page that has no metadata of its own. Watch the title element
    // and put the page's name back while this page is mounted; set() only writes when it differs, so
    // the observer settles after one pass.
    const el = document.querySelector('title');
    if (!el) return;
    const obs = new MutationObserver(set);
    obs.observe(el, { childList: true, characterData: true, subtree: true });
    return () => obs.disconnect();
  }, [path, locale, t]);
  return null;
}
