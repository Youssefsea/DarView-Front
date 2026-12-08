'use client';
import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { errMessage } from '@/lib/hooks';

export function Spinner({ label }: { label?: string }) {
  const { t } = useI18n();
  return <div role="status" className="flex items-center gap-3 text-graphite text-sm"><span className="size-4 rounded-full border-2 border-clay border-t-transparent animate-spin" />{label ?? t('common.loading')}</div>;
}
export function Skeleton({ className = '' }: { className?: string }) { return <div aria-hidden className={`skeleton ${className}`} />; }
export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: { href: string; label: string } }) {
  return (
    <div className="py-24 text-center max-w-md mx-auto" data-testid="empty-state">
      <div className="mx-auto mb-6 size-14 border border-ink/30 grid place-items-center"><span className="block size-5 border border-ink/50 rotate-45" /></div>
      <h3 className="font-display text-2xl">{title}</h3>
      {hint && <p className="text-graphite mt-2 text-sm">{hint}</p>}
      {action && <Link className="btn-ink mt-6" href={action.href}>{action.label}</Link>}
    </div>
  );
}
export function ErrorState({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="py-20 text-center max-w-md mx-auto" role="alert" data-testid="error-state">
      <h3 className="font-display text-2xl">{t('common.error')}</h3>
      <p className="text-graphite mt-2 text-sm">{errMessage(error, t)}</p>
      {onRetry && <button className="btn-line mt-6" onClick={onRetry}>{t('common.retry')}</button>}
    </div>
  );
}
