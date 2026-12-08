'use client';
import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
// A dead address is where a visitor is most lost, and the only action here was a button labelled
// "DarView" - a name that says nothing about where it goes - with no way to browse homes at all.
export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="container-x py-32 text-center">
      <p className="font-display text-8xl font-light text-clay">404</p>
      <p className="font-display text-3xl mt-4">{t('common.notFound')}</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link className="btn-ink" href="/" data-testid="not-found-home">{t('notFound.home')}</Link>
        <Link className="btn-line" href="/properties" data-testid="not-found-browse">{t('home.all')}</Link>
      </div>
    </div>
  );
}
