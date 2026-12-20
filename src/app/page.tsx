'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/endpoints';
import { useI18n } from '@/lib/i18n';
import { cityLabel } from '@/lib/labels';
import { PropertyCard, CardSkeleton } from '@/components/PropertyCard';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { SEARCH_Q_MAX } from '@/lib/searchQuery';

export default function Home() {
  const { t, pick } = useI18n(); const router = useRouter(); const [q, setQ] = useState('');
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['home-featured'], queryFn: () => api.properties.list({ sort: 'newest', limit: 5 }) });
  const items = data?.data ?? []; const hero = items.find((p) => p.hasTour) ?? items[0];
  const go = (e: React.FormEvent) => { e.preventDefault(); router.push(`/properties${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`); };
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="container-x grid lg:grid-cols-12 gap-10 pt-12 pb-20 lg:pt-20 lg:pb-28 items-end">
          <div className="lg:col-span-7 relative z-10">
            <p className="kicker reveal">{t('home.kicker')}</p>
            <h1 className="h-display text-[clamp(2.8rem,7.2vw,6.6rem)] mt-5 reveal" style={{ animationDelay: '80ms' }}>{t('home.title')}</h1>
            <p className="mt-8 max-w-xl text-lg text-graphite reveal" style={{ animationDelay: '160ms' }}>{t('home.sub')}</p>
            <form onSubmit={go} role="search" className="mt-10 flex flex-col sm:flex-row sm:items-end gap-4 max-w-2xl reveal" style={{ animationDelay: '240ms' }}>
              <div className="flex-1"><label htmlFor="hq" className="label">{t('home.where')}</label><input id="hq" value={q} maxLength={SEARCH_Q_MAX} onChange={(e) => setQ(e.target.value)} className="field text-lg" placeholder={t('home.whereHint')} /></div>
              <button className="btn-ink h-12 px-8" type="submit">{t('home.search')}</button>
            </form>
          </div>
          <div className="lg:col-span-5 relative reveal hero-float" style={{ animationDelay: '200ms' }} data-parallax>
            <div className="absolute -top-4 -end-4 size-full border border-clay/30 rounded-[28px] hidden md:block" aria-hidden />
            <Link href={hero ? `/properties/${hero.id}` : '/properties'} className="relative block aspect-[4/5] bg-bone overflow-hidden rounded-[24px] group">
              {/* A skeleton is a promise that something is loading. With nothing listed, and with a home
                  that has no photo, nothing is loading - so the panel says what is actually there. */}
              {hero?.coverImageUrl ? <img src={hero.coverImageUrl} alt={pick(hero.title.en, hero.title.ar)} className="size-full object-cover transition duration-[1200ms] group-hover:scale-105" /> : <div className="size-full grid place-items-center bg-bone p-8 text-center"><p className="text-graphite text-sm max-w-xs" data-testid="hero-empty">{hero ? t('home.noPhoto') : t('home.empty')}</p></div>}
              {hero && <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-night/80 to-transparent p-5 text-paper"><p className="kicker !text-paper/70">{[hero.district, cityLabel(t, hero.city)].filter(Boolean).join(', ')}</p><p className="font-display text-2xl">{pick(hero.title.en, hero.title.ar)}</p>{hero.hasTour && <span className="chip mt-2 border-paper/60">{t('p.tour')}</span>}</div>}
            </Link>
          </div>
        </div>
      </section>

      <section className="container-x" aria-labelledby="feat">
        <div className="flex items-end justify-between rule pt-8 mb-10">
          <div><p className="kicker">{t('home.featuredSub')}</p><h2 id="feat" className="h-display text-4xl md:text-5xl mt-2">{t('home.featured')}</h2></div>
          <Link href="/properties" className="btn-ghost underline underline-offset-4">{t('home.all')}</Link>
        </div>
        {error ? <ErrorState error={error} onRetry={() => refetch()} /> : isLoading ? (
          <div className="grid md:grid-cols-12 gap-8"><div className="md:col-span-7"><CardSkeleton /></div><div className="md:col-span-5 grid gap-8"><CardSkeleton /></div></div>
        ) : items.length === 0 ? <EmptyState title={t('home.empty')} hint={t('home.emptyHint')} /> : (
          <div className="grid md:grid-cols-12 gap-x-8 gap-y-14">
            <div className="md:col-span-7"><PropertyCard p={items[0]} size="lg" /></div>
            <div className="md:col-span-5 grid gap-y-14 md:pt-24">{items.slice(1, 3).map((p, i) => <PropertyCard key={p.id} p={p} index={i + 1} />)}</div>
            {items.slice(3).map((p, i) => <div key={p.id} className="md:col-span-6 lg:col-span-4"><PropertyCard p={p} index={i + 3} /></div>)}
          </div>
        )}
      </section>

      <section className="container-x mt-28" aria-labelledby="how">
        <h2 id="how" className="kicker rule pt-8">{t('home.how')}</h2>
        <ol className="grid md:grid-cols-3 gap-10 mt-8">
          {(['1', '2', '3'] as const).map((n) => (
            <li key={n} className="relative ps-16"><span className="absolute start-0 -top-3 font-display text-6xl font-light text-clay/80" aria-hidden>{n}</span><h3 className="font-display text-2xl">{t(`home.how${n}t` as never)}</h3><p className="mt-2 text-graphite">{t(`home.how${n}d` as never)}</p></li>
          ))}
        </ol>
      </section>

      <section className="mt-28 bg-ink text-paper">
        <div className="container-x py-20 grid md:grid-cols-2 gap-10 items-center">
          <h2 className="h-display text-4xl md:text-6xl">{t('home.cta')}</h2>
          <div><p className="text-paper/70 max-w-md mb-8">{t('home.ctaSub')}</p><Link href="/register?role=OWNER" className="btn-clay">{t('nav.register')}</Link></div>
        </div>
      </section>
    </>
  );
}
