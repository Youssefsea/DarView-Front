'use client';
import { useMe, useFavoriteIds, useToggleFavorite, useLoginHref } from '@/lib/hooks';
import { useCompare, useToasts } from '@/stores/ui';
import { useI18n } from '@/lib/i18n';
import { useRouter } from 'next/navigation';

export function FavButton({ id, className = '' }: { id: string; className?: string }) {
  const { data: me } = useMe(); const { data: favIds } = useFavoriteIds(!!me); const tog = useToggleFavorite(); const { t } = useI18n(); const router = useRouter(); const push = useToasts((s) => s.push); const loginHref = useLoginHref();
  const on = !!favIds?.includes(id);
  return (
    <button type="button" aria-pressed={on} aria-label={on ? t('p.saved') : t('p.save')} className={`size-10 grid place-items-center rounded-full bg-paper/90 hover:bg-paper hover:scale-110 transition ${className}`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (!me) { push(t('p.loginToSave'), 'err'); router.push(loginHref); return; } tog.mutate({ id, on: !on }); }}>
      <svg key={String(on)} className={on ? 'pop' : ''} width="18" height="18" viewBox="0 0 24 24" fill={on ? '#1D68DE' : 'none'} stroke={on ? '#1D68DE' : '#10233B'} strokeWidth="1.6"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z" /></svg>
    </button>
  );
}
export function CompareButton({ id, className = '', label = false }: { id: string; className?: string; label?: boolean }) {
  const ids = useCompare((s) => s.ids); const toggle = useCompare((s) => s.toggle); const { t } = useI18n(); const push = useToasts((s) => s.push);
  const on = ids.includes(id);
  return (
    <button type="button" aria-pressed={on} aria-label={on ? t('p.inCompare') : t('p.compare')} className={`${label ? 'btn-line' : 'size-10 grid place-items-center bg-paper/90 hover:bg-paper transition'} ${on ? 'text-clay' : ''} ${className}`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (toggle(id) === 'full') push(t('cmp.max'), 'err'); }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 7h12M12 3l4 4-4 4M20 17H8M12 13l-4 4 4 4" /></svg>{label && (on ? t('p.inCompare') : t('p.compare'))}
    </button>
  );
}
