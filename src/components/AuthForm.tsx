'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { useI18n } from '@/lib/i18n';
import { TextField, SelectField } from './ui/Field';
import { validEmail } from '@/lib/utils';
import { errMessage } from '@/lib/hooks';
import type { User } from '@/lib/api/types';

export function validateAuth(mode: 'login' | 'register', v: { name: string; email: string; phone: string; password: string }) {
  const e: Record<string, string> = {};
  if (mode === 'register' && v.name.trim().length < 2) e.name = 'auth.required';
  else if (mode === 'register' && v.name.trim().length > 80) e.name = 'form.tooLong';
  if (!validEmail(v.email)) e.email = 'auth.invalidEmail';
  else if (v.email.length > 255) e.email = 'form.tooLong';
  if (mode === 'register' && !/^\+\d{8,15}$/.test(v.phone)) e.phone = 'auth.badPhone';
  if (mode === 'register' ? !/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(v.password) : v.password.length < 1) e.password = mode === 'register' ? 'auth.minPass' : 'auth.required';
  return e;
}
export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useI18n(); const router = useRouter(); const sp = useSearchParams(); const qc = useQueryClient();
  const [v, setV] = useState({ name: '', email: '', phone: '+20', password: '', role: sp.get('role') === 'OWNER' ? 'OWNER' : 'BUYER' });
  const [errs, setErrs] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false); const [top, setTop] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setTop(''); const ve = validateAuth(mode, v); setErrs(ve); if (Object.keys(ve).length) return;
    setBusy(true);
    try {
      const u: User = mode === 'login' ? await api.auth.login({ email: v.email, password: v.password }) : await api.auth.register({ name: v.name.trim(), email: v.email, phone: v.phone, password: v.password, role: v.role as 'BUYER' | 'OWNER' });
      void qc.cancelQueries({ queryKey: ['me'] }); qc.setQueryData(['me'], u); qc.removeQueries({ queryKey: ['favorites'] });
      // "Sign in and we'll take you back where you were" must only go back into this site: a next of
      // "//example.com" starts with a slash but is another site, so a crafted sign-in link could land
      // a freshly signed-in visitor on someone else's page. Only a single-slash path is allowed.
      const next = sp.get('next');
      const back = next && /^\/(?!\/)/.test(next) ? next : null;
      router.push(back ?? (u.role === 'ADMIN' ? '/admin' : u.role === 'OWNER' ? '/dashboard' : '/')); router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 422 && err.details) setErrs(Object.fromEntries(Object.entries(err.details).map(([k, m]) => [k, m[0]])));
      else if (err instanceof ApiError && err.status === 409) setErrs({ email: t('auth.taken') });
      else if (err instanceof ApiError && err.status === 401) setTop(t('auth.badCreds'));
      else setTop(errMessage(err, t));
    } finally { setBusy(false); }
  };
  const msg = (k: string) => (errs[k] ? (/^(auth|form)\./.test(errs[k]) ? t(errs[k] as never) : errs[k]) : undefined);
  // Only a path inside this site is a destination; the same rule the sign-in redirect applies.
  const rawNext = sp.get('next');
  const keepNext = rawNext && /^\/(?!\/)/.test(rawNext) ? `?next=${encodeURIComponent(rawNext)}` : '';
  return (
    <div className="container-x grid lg:grid-cols-2 gap-16 py-16 lg:py-24 items-start">
      <div className="hidden lg:block"><p className="kicker">DarView</p><h1 className="h-display text-7xl mt-4">{mode === 'login' ? t('auth.loginTitle') : t('auth.registerTitle')}</h1></div>
      <form onSubmit={submit} noValidate className="max-w-md w-full space-y-6" aria-label={mode}>
        <h1 className="h-display text-5xl lg:hidden">{mode === 'login' ? t('auth.loginTitle') : t('auth.registerTitle')}</h1>
        {top && <p role="alert" className="border border-red-700 text-red-800 bg-red-50 px-4 py-3 text-sm" data-testid="form-error">{top}</p>}
        {mode === 'register' && <TextField label={t('auth.name')} autoComplete="name" value={v.name} maxLength={80} onChange={set('name')} error={msg('name')} />}
        <TextField label={t('auth.email')} type="email" autoComplete="email" value={v.email} maxLength={255} onChange={set('email')} error={msg('email')} dir="ltr" />
        {mode === 'register' && <TextField label={t('auth.phone')} type="tel" autoComplete="tel" value={v.phone} onChange={set('phone')} error={msg('phone')} dir="ltr" placeholder="+201001234567" />}
        <TextField label={t('auth.password')} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={v.password} onChange={set('password')} error={msg('password')} />
        {mode === 'register' && <SelectField label={t('auth.role')} value={v.role} onChange={set('role')}><option value="BUYER">{t('auth.roleUser')}</option><option value="OWNER">{t('auth.roleOwner')}</option></SelectField>}
        <button className="btn-ink w-full" disabled={busy} type="submit">{busy ? t('common.loading') : mode === 'login' ? t('auth.submitLogin') : t('auth.submitRegister')}</button>
        {mode === 'login' && <p className="text-sm text-graphite"><Link className="text-clay font-semibold underline" href="/reset-password">{t('auth.forgotTitle')}</Link></p>}
        {/* The two forms promised to take you back where you were, then dropped the destination at
            the link between them: whoever was sent to sign in and chose to register landed home. */}
        <p className="text-sm text-graphite">{mode === 'login' ? t('auth.noAccount') : t('auth.haveAccount')} <Link className="text-clay font-semibold underline" href={(mode === 'login' ? '/register' : '/login') + keepNext} data-testid="auth-switch">{mode === 'login' ? t('nav.register') : t('nav.login')}</Link></p>
      </form>
    </div>
  );
}
