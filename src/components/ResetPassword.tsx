'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { useI18n } from '@/lib/i18n';
import { TextField } from './ui/Field';
import { validEmail } from '@/lib/utils';
import { errMessage } from '@/lib/hooks';

type State = 'form' | 'success' | 'error' | 'no-token';

const PASS_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

export function ResetPassword() {
  const { t } = useI18n();
  const sp = useSearchParams();
  const token = sp.get('token');
  const [state, setState] = useState<State>(token ? 'form' : 'no-token');
  const [err, setErr] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passErr, setPassErr] = useState<string | undefined>();
  const [confirmErr, setConfirmErr] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  // Forgot-password request (no token, or the link expired).
  const [email, setEmail] = useState('');
  const [emailErr, setEmailErr] = useState<string | undefined>();
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    let bad = false;
    if (!PASS_RE.test(password)) { setPassErr(t('auth.minPass')); bad = true; } else setPassErr(undefined);
    if (confirm !== password) { setConfirmErr(t('auth.passwordMismatch')); bad = true; } else setConfirmErr(undefined);
    if (bad) return;
    setBusy(true);
    try {
      // Token is single-use, so the button stays disabled while the request
      // is in flight — a duplicate submit would wrongly burn the token.
      await api.auth.resetPassword(token, password);
      setState('success');
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) {
        setErr(t('auth.resetFailed'));
        setState('error');
      } else {
        // Network/5xx: token may be unconsumed — keep the form for retry.
        setErr(errMessage(e, t));
      }
    } finally {
      setBusy(false);
    }
  };

  const requestLink = async (e: React.FormEvent) => {
    e.preventDefault(); if (forgotBusy) return;
    if (!validEmail(email)) { setEmailErr(t('auth.invalidEmail')); return; }
    setEmailErr(undefined); setForgotBusy(true);
    try { await api.auth.forgotPassword(email); setForgotSent(true); }
    catch (err) { setEmailErr(errMessage(err, t)); }
    finally { setForgotBusy(false); }
  };

  return (
    <div className="container-x grid lg:grid-cols-2 gap-16 py-16 lg:py-24 items-start">
      <div className="hidden lg:block"><p className="kicker">DarView</p><h1 className="h-display text-7xl mt-4">{t('auth.resetTitle')}</h1></div>
      <div className="max-w-md w-full space-y-6">
        <h1 className="h-display text-5xl lg:hidden">{t('auth.resetTitle')}</h1>
        {state === 'success' && (
          <>
            <p role="status" className="border border-green-700 text-green-800 bg-green-50 px-4 py-3 text-sm">{t('auth.resetDone')}</p>
            <p className="text-sm text-graphite">{t('auth.resetDoneHint')}</p>
            <Link href="/login" className="btn-ink inline-block">{t('nav.login')}</Link>
          </>
        )}
        {state === 'form' && (
          <form onSubmit={submit} noValidate className="space-y-6" aria-label={t('auth.resetTitle')}>
            <TextField label={t('auth.newPassword')} type="password" autoComplete="new-password" value={password} maxLength={72} onChange={(e) => setPassword(e.target.value)} error={passErr} />
            <TextField label={t('auth.confirmPassword')} type="password" autoComplete="new-password" value={confirm} maxLength={72} onChange={(e) => setConfirm(e.target.value)} error={confirmErr} />
            <p className="text-sm text-graphite">{t('auth.minPass')}</p>
            <button className="btn-ink w-full" disabled={busy} type="submit">{busy ? t('common.loading') : t('auth.resetSubmit')}</button>
          </form>
        )}
        {(state === 'error' || state === 'no-token') && (
          <>
            <p role="alert" className="border border-red-700 text-red-800 bg-red-50 px-4 py-3 text-sm">{state === 'error' ? err : t('auth.resetNoToken')}</p>
            {forgotSent ? (
              <p role="status" className="border border-green-700 text-green-800 bg-green-50 px-4 py-3 text-sm">{t('auth.forgotSent')}</p>
            ) : (
              <form onSubmit={requestLink} noValidate className="space-y-6" aria-label={t('auth.forgotTitle')}>
                <h2 className="h-display text-2xl">{t('auth.forgotTitle')}</h2>
                <p className="text-sm text-graphite">{t('auth.forgotHint')}</p>
                <TextField label={t('auth.email')} type="email" autoComplete="email" value={email} maxLength={255} onChange={(e) => setEmail(e.target.value)} error={emailErr} dir="ltr" />
                <button className="btn-ink w-full" disabled={forgotBusy} type="submit">{forgotBusy ? t('common.loading') : t('auth.forgotSubmit')}</button>
              </form>
            )}
            <p className="text-sm text-graphite"><Link className="text-clay font-semibold underline" href="/login">{t('nav.login')}</Link></p>
          </>
        )}
      </div>
    </div>
  );
}
