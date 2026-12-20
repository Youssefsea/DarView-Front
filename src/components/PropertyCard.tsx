'use client';
import Link from 'next/link';
import type { PropertyCard as Card } from '@/lib/api/types';
import { useI18n } from '@/lib/i18n';
import { cityLabel } from '@/lib/labels';
import { FavButton, CompareButton } from './PropertyActions';
import { StatusBadge } from './StatusBadge';

export function Price({ p, className = '' }: { p: Pick<Card, 'price' | 'purpose' | 'currency'>; className?: string }) {
  const { t, fmt } = useI18n();
  return <span className={className}>{fmt(p.price)} <span className="text-[.6em] tracking-wider text-graphite">{p.currency === 'EGP' ? t('common.egp') : p.currency}{p.purpose === 'RENT' ? ` ${t('p.perMonth')}` : ''}</span></span>;
}
export function PropertyCard({ p, size = 'md', showStatus = false, index = 0, href }: { p: Card; size?: 'md' | 'lg'; showStatus?: boolean; index?: number; href?: string }) {
  const { t, pick, fmt } = useI18n();
  const title = pick(p.title.en, p.title.ar);
  return (
    <article className="group" style={{ ["--d" as string]: `${Math.min(index, 8) * 60}ms` }} data-testid="property-card">
      <Link href={href ?? `/properties/${p.id}`} className="block">
        <div className={`relative overflow-hidden bg-bone rounded-[20px] ${size === 'lg' ? 'aspect-[4/3] md:aspect-[5/4]' : 'aspect-[4/3]'}`}>
          {p.coverImageUrl ? <img src={p.coverImageUrl} alt={title} loading="lazy" className="size-full object-cover transition duration-[900ms] ease-out group-hover:scale-[1.04]" /> : <div className="size-full grid place-items-center text-stone text-sm">{t('p.noImages')}</div>}
          <div className="absolute top-3 start-3 flex gap-2">
            {p.hasTour && <span className="chip bg-ink text-paper border-ink">{t('p.tour')}</span>}
            {showStatus && <StatusBadge status={p.status} />}
          </div>
          {p.status === 'APPROVED' && <div className="absolute top-3 end-3 flex gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition"><CompareButton id={p.id} /><FavButton id={p.id} /></div>}
        </div>
        <div className="pt-4">
          <p className="kicker">{[p.district, cityLabel(t, p.city)].filter(Boolean).join(', ')}</p>
          <h3 className={`font-display mt-1 leading-tight ${size === 'lg' ? 'text-3xl' : 'text-xl'}`}>{title}</h3>
          <p className="text-sm text-graphite mt-2">{/* fmt, like the area beside them: on the Arabic site the card printed rooms and bathrooms in
              Latin digits next to an Arabic-digit area, two numbering systems on one line. */}
          {fmt(p.rooms)} {t('p.beds')} · {fmt(p.bathrooms)} {t('p.baths')} · {fmt(p.area)} {t('p.area')}</p>
          <p className="font-display text-xl mt-2"><Price p={p} /></p>
        </div>
      </Link>
    </article>
  );
}
export function CardSkeleton() { return <div><div className="skeleton aspect-[4/3]" /><div className="skeleton h-3 w-1/3 mt-4" /><div className="skeleton h-5 w-3/4 mt-3" /><div className="skeleton h-4 w-1/2 mt-3" /></div>; }
