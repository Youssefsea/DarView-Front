'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { dicts, isRtl, type Key, type Locale } from './dict';

interface Ctx { locale: Locale; dir: 'ltr' | 'rtl'; t: (k: Key) => string; setLocale: (l: Locale) => void; pick: (en?: string, ar?: string) => string; fmt: (n: number) => string; count: (n: number, base: string) => string }
const I18nCtx = createContext<Ctx | null>(null);
export function I18nProvider({ locale: initial, children }: { locale: Locale; children: React.ReactNode }) {
  const router = useRouter();
  const DEMO = process.env.NEXT_PUBLIC_DEMO === '1';
  // Demo (static export) has no server cookie access, so the locale lives in client state.
  const [locale, setLoc] = useState<Locale>(initial);
  useEffect(() => { if (DEMO) { const l = /dv_locale=ar/.test(document.cookie) ? 'ar' : 'en'; setLoc(l); } }, [DEMO]);
  useEffect(() => { if (DEMO) { document.documentElement.lang = locale; document.documentElement.dir = isRtl(locale) ? 'rtl' : 'ltr'; } }, [DEMO, locale]);
  const setLocale = useCallback((l: Locale) => { document.cookie = `dv_locale=${l}; path=/; max-age=31536000; samesite=lax`; if (DEMO) setLoc(l); else router.refresh(); }, [router, DEMO]);
  const value = useMemo<Ctx>(() => {
    const dict = dicts[locale] as Record<string, string>; const enDict = dicts.en as Record<string, string>;
    const fmt = (n: number) => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 0 }).format(n);
    // A count is one phrase: the number in the page's own digits and the noun in the form the
    // language uses for that number. Arabic pluralises 2-10 differently from 11 and up ("٣ نتائج"
    // but "١٣ نتيجة"), so a singular/plural switch written for English cannot pick the noun.
    const count = (n: number, base: string) => {
      const cat = n === 1 ? 'one' : locale === 'ar' && n >= 2 && n <= 10 ? 'few' : 'other';
      const noun = dict[`${base}.${cat}`] ?? dict[`${base}.other`] ?? enDict[`${base}.${cat}`] ?? enDict[`${base}.other`] ?? '';
      return `${fmt(n)} ${noun}`.trim();
    };
    return {
      locale, dir: isRtl(locale) ? 'rtl' : 'ltr', setLocale,
      t: (k) => dict[k] ?? enDict[k] ?? k,
      pick: (en, ar) => (locale === 'ar' ? ar || en || '' : en || ''),
      fmt, count,
    };
  }, [locale, setLocale]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}
export function useI18n() { const c = useContext(I18nCtx); if (!c) throw new Error('I18nProvider missing'); return c; }
