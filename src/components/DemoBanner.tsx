'use client';
import { useI18n } from '@/lib/i18n';

// The demo keeps its session in localStorage, so reloading the page restored the visitor as
// whoever they had signed in as while every created listing vanished - and this banner said
// "Reloading resets everything" next to a button labelled "Reset demo". A reset now clears the
// demo's own storage first, which is what makes the promise true.
function resetDemo() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('dv_demo')) localStorage.removeItem(k);
  } catch { /* storage blocked */ }
  location.reload();
}

export function DemoBanner() {
  const { t } = useI18n();
  return (
    <div className="bg-clay text-white text-xs sm:text-sm text-center px-4 py-2 flex items-center justify-center gap-3 flex-wrap" role="status" data-testid="demo-banner">
      <span>{t('demo.body')}</span>
      <button className="underline underline-offset-2" onClick={resetDemo}>{t('demo.reset')}</button>
    </div>
  );
}
