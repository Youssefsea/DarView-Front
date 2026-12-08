'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { useI18n } from '@/lib/i18n';
import { TextField } from './ui/Field';
import { validEmail } from '@/lib/utils';
import { errMessage } from '@/lib/hooks';

type State = 'loading' | 'success' | 'error' | 'no-token';

export function VerifyEmail() {
  const { t } = useI18n();
  const sp = useSearchParams();
  const token = sp.get('token');
  const [state, setState] = useState<State>(token ? 'loading' : 'no-token');
  const [err, setErr] = useState('');
  const [email, setEmail] = useState('');
  const [emailErr, setEmailErr] = useState<string | undefined>();
  const [resendBusy, setResendBusy] = useState(false);
  const [resent, setResent] = useState(false);
  // Guard the one-shot POST against React StrictMode double-invoking the effect in dev;
  // the token is single-use, so a duplicate call would wrongly report it as already used.
  const tried = useRef(false);

  useEffect(() => {
    if (!token || tried.current) return;
    tried.current = true;
    api.auth.verifyEmail(token)
      .then(() => setState('success'))
      .catch((e) => {
        // 422 = invalid or expired token (the backend's only failure for this call).
        setErr(e instanceof ApiError && e.status === 422 ? t('auth.verifyFailed') : errMessage(e, t));
        setState('error');
      });
  }, [token, t]);

  const resend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validEmail(email)) { setEmailErr(t('auth.invalidEmail')); return; }
    setEmailErr(undefined); setResendBusy(true);
    try { await api.auth.resendVerification(email); setResent(true); }
    catch (err) { setEmailErr(errMessage(err, t)); }
    finally { setResendBusy(false); }
  };

  return (
    <div className="container-x grid lg:grid-cols-2 gap-16 py-16 lg:py-24 items-start">
      <div className="hidden lg:block"><p className="kicker">DarView</p><h1 className="h-display text-7xl mt-4">{t('auth.verifyTitle')}</h1></div>
      <div className="max-w-md w-full space-y-6">
        <h1 className="h-display text-5xl lg:hidden">{t('auth.verifyTitle')}</h1>
        {state === 'loading' && <p role="status" className="text-graphite">{t('auth.verifyLoading')}</p>}
        {state === 'success' && (
          <>
            <p role="status" className="border border-green-700 text-green-800 bg-green-50 px-4 py-3 text-sm">{t('auth.verified')}</p>
            <p className="text-sm text-graphite">{t('auth.verifiedHint')}</p>
            <Link href="/login" className="btn-ink inline-block">{t('nav.login')}</Link>
          </>
        )}
        {(state === 'error' || state === 'no-token') && (
          <>
            <p role="alert" className="border border-red-700 text-red-800 bg-red-50 px-4 py-3 text-sm">{state === 'error' ? err : t('auth.verifyNoToken')}</p>
            {resent ? (
              <p role="status" className="border border-green-700 text-green-800 bg-green-50 px-4 py-3 text-sm">{t('auth.resent')}</p>
            ) : (
              <form onSubmit={resend} noValidate className="space-y-6" aria-label={t('auth.resendTitle')}>
                <h2 className="h-display text-2xl">{t('auth.resendTitle')}</h2>
                <p className="text-sm text-graphite">{t('auth.resendHint')}</p>
                <TextField label={t('auth.email')} type="email" autoComplete="email" value={email} maxLength={255} onChange={(e) => setEmail(e.target.value)} error={emailErr} dir="ltr" />
                <button className="btn-ink w-full" disabled={resendBusy} type="submit">{resendBusy ? t('common.loading') : t('auth.resendSubmit')}</button>
              </form>
            )}
            <p className="text-sm text-graphite"><Link className="text-clay font-semibold underline" href="/login">{t('nav.login')}</Link></p>
          </>
        )}
      </div>
    </div>
  );
}
