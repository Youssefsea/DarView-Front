'use client';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { I18nProvider } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n/dict';
import { Toasts } from '@/components/ui/Toasts';
import { TitleForPath } from '@/components/TitleForPath';
import { getAccessToken, refreshSession, onSessionEvent, setAccessToken, bumpSessionEpoch } from '@/lib/api/client';

if (process.env.NEXT_PUBLIC_DEMO === '1' && typeof window !== 'undefined') { require('@/demo/install'); }

/** The access token lives in memory only, so a page reload drops it. Restore
 *  it once on load from the httpOnly refresh cookie, so a refresh does not
 *  flash a logged-out header while the 'me' query retries. refreshSession()
 *  dedupes concurrent calls, so this never double-refreshes with the 'me'
 *  query's own 401 retry. Skipped in the static demo build, which has no
 *  real backend session. */
function SessionRestore() {
  const qc = useQueryClient();
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_DEMO === '1') return;
    let cancelled = false;
    if (!getAccessToken()) {
      refreshSession().then((ok) => { if (ok && !cancelled) qc.invalidateQueries({ queryKey: ['me'] }); });
    }
    // Another tab signed in/out: drop this tab's token + private caches and
    // re-derive identity from the shared refresh cookie.
    const off = onSessionEvent(async (e) => {
      bumpSessionEpoch();
      setAccessToken(null);
      qc.clear();
      if (e.type === 'login') await refreshSession();
      qc.invalidateQueries({ queryKey: ['me'] });
    });
    // Returning to the tab / reconnecting: re-check identity instead of
    // showing a stale logged-out state after a transient refresh failure.
    const recheck = () => { if (document.visibilityState === 'visible') qc.invalidateQueries({ queryKey: ['me'] }); };
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('online', recheck);
    return () => { cancelled = true; off(); document.removeEventListener('visibilitychange', recheck); window.removeEventListener('online', recheck); };
  }, [qc]);
  return null;
}

export function Providers({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 30_000, retry: 1 } } }));
  return <QueryClientProvider client={qc}><SessionRestore /><I18nProvider locale={locale}><TitleForPath />{children}<Toasts /></I18nProvider></QueryClientProvider>;
}
