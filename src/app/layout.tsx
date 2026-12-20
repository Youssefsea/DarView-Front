import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import localFont from 'next/font/local';
import './globals.css';
import { Providers } from './providers';
import { Header } from '@/components/Header';
import { DemoBanner } from '@/components/DemoBanner';
import { ScrollFx } from '@/components/ScrollFx';
import { Footer } from '@/components/Footer';
import { dicts, type Locale } from '@/lib/i18n/dict';

// Self-hosted (src/fonts, from Google Fonts, OFL): builds need no network and cannot fail on a font fetch.
const display = localFont({ src: [{ path: '../fonts/plus-jakarta-sans.woff2', weight: '500 800', style: 'normal' }], variable: '--font-display', display: 'swap' });
const sans = localFont({ src: [{ path: '../fonts/hanken-grotesk.woff2', weight: '100 900', style: 'normal' }], variable: '--font-sans', display: 'swap' });
const arabic = localFont({
  src: [
    { path: '../fonts/ibm-plex-arabic-300.woff2', weight: '300', style: 'normal' },
    { path: '../fonts/ibm-plex-arabic-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/ibm-plex-arabic-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/ibm-plex-arabic-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/ibm-plex-arabic-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-arabic',
  display: 'swap',
});

export const metadata: Metadata = { title: { default: 'DarView', template: '%s · DarView' }, description: 'Real estate you can walk through. Verified listings with 360° virtual tours.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#F4F8FC' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const DEMO = process.env.NEXT_PUBLIC_DEMO === '1';
  const locale: Locale = DEMO ? 'en' : (await cookies()).get('dv_locale')?.value === 'ar' ? 'ar' : 'en';
  const skip = dicts[locale]['nav.skip'] ?? 'Skip to content';
  return (
    <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className={`${display.variable} ${sans.variable} ${arabic.variable}`}>
      <body>
        <Providers locale={locale}>
          {/* The skip link is the first thing a keyboard user meets, so it is named in the page's language,
              and the target takes focus: an anchor to an element that cannot hold focus scrolls the page
              and leaves focus where it was, which sent the next Tab back to the top of the header. */}
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-[100] focus:top-2 focus:start-2 focus:bg-ink focus:text-paper focus:px-4 focus:py-2" data-testid="skip-link">{skip}</a>
          {DEMO && <DemoBanner />}
          <Header />
          <main id="main" tabIndex={-1} className="min-h-[70vh] outline-none">{children}</main>
          <Footer />
          <ScrollFx />
        </Providers>
      </body>
    </html>
  );
}
