'use client';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';
import { useI18n } from '@/lib/i18n';
export function Footer() {
  const { t } = useI18n(); const path = usePathname();
  if (path.startsWith('/tour/')) return null;
  return (
    <footer className="bg-night text-paper mt-24">
      <div className="container-x py-16 grid gap-10 md:grid-cols-[1.4fr_1fr]">
        <div><Logo className="text-paper" /><p className="font-display text-3xl font-light mt-6 max-w-md leading-tight">{t('footer.tag')}</p></div>
        <p className="text-paper/70 text-sm self-end md:text-end">{t('footer.note')}</p>
      </div>
    </footer>
  );
}
