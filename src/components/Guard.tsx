'use client';
import Link from 'next/link';
import { useMe, useLoginHref } from '@/lib/hooks';
import { useI18n } from '@/lib/i18n';
import { Spinner, ErrorState } from './ui/States';
import type { Role } from '@/lib/api/types';
export function Guard({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { data: me, isLoading, error, refetch } = useMe(); const { t } = useI18n(); const loginHref = useLoginHref();
  if (isLoading) return <div className="container-x py-24"><Spinner /></div>;
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  // These two screens are pages like any other: each needs a heading to orient a screen reader, and
  // the not-allowed one needs somewhere to go instead of being a dead end.
  if (!me) return <div className="container-x py-28 text-center"><h1 className="h-display text-4xl md:text-5xl mb-6">{t('auth.needLogin')}</h1><Link href={loginHref} className="btn-ink" data-testid="guard-signin">{t('nav.login')}</Link></div>;
  if (roles && !roles.includes(me.role)) return <div className="container-x py-28 text-center"><h1 className="h-display text-4xl md:text-5xl">{t('auth.forbidden')}</h1><p className="text-graphite mt-4">{t('auth.forbiddenHint')}</p><Link href="/properties" className="btn-ink mt-8 inline-flex">{t('home.all')}</Link></div>;
  return <>{children}</>;
}
