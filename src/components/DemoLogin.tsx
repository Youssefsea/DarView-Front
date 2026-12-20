'use client';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { roleLabel } from '@/lib/labels';
// The quick-login panel is the first thing a visitor reads on /login in the demo, and every word of
// it was hard-coded English - "Demo quick login", "Buyer", the sentence explaining what each account
// can do - on a page whose form above it was fully translated. It now reads in the page's language,
// and the three account names reuse the role labels the rest of the site already shows.
const ACCTS = [['BUYER', 'buyer@darview.test', '/'], ['OWNER', 'owner@darview.test', '/dashboard'], ['ADMIN', 'admin@darview.test', '/admin']] as const;
export function DemoLogin() {
  const { t } = useI18n();
  const router = useRouter(); const qc = useQueryClient(); const [busy, setBusy] = useState('');
  const go = async (email: string, to: string) => { setBusy(email); try { const u = await api.auth.login({ email, password: 'Password1' }); void qc.cancelQueries({ queryKey: ['me'] }); qc.setQueryData(['me'], u); router.push(to); } finally { setBusy(''); } };
  return (
    <div className="container-x max-w-md pb-16" data-testid="demo-login">
      <div className="rounded-2xl border border-clay/30 bg-white p-5">
        <p className="kicker mb-3">{t('demo.quick')}</p>
        <div className="grid grid-cols-3 gap-2">
          {ACCTS.map(([role, e, to]) => <button key={e} className="btn-line py-2.5" disabled={!!busy} onClick={() => go(e, to)}>{busy === e ? '...' : roleLabel(t, role)}</button>)}
        </div>
        <p className="text-xs text-graphite mt-3">{t('demo.hint')}</p>
      </div>
    </div>
  );
}
