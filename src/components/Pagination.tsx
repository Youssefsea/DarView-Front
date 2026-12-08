'use client';
import { useI18n } from '@/lib/i18n';
export function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  const { t, fmt } = useI18n();
  if (totalPages <= 1) return null;
  return (
    <nav className="flex items-center justify-center gap-6 mt-14" aria-label={t('pg.nav')}>
      <button className="btn-line" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t('common.prev')}</button>
      <span className="text-sm text-graphite" aria-current="page">{t('common.page')} {fmt(page)} / {fmt(totalPages)}</span>
      <button className="btn-line" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>{t('common.next')}</button>
    </nav>
  );
}
