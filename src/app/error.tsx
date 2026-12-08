'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

// A render error used to end at Next's own screen: "Application error: a client-side exception has
// occurred", in English on both languages of the site, with no way back and no way to retry. This
// screen says what happened in the page's language and offers both.
// It reads the language from the cookie instead of the i18n provider on purpose: this is the screen
// that has to work when something else has already failed, so it cannot depend on that provider.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [ar, setAr] = useState(false);
  useEffect(() => {
    setAr(/(?:^|;\s*)dv_locale=ar/.test(document.cookie));
    // The digest is the only handle support has on a production error; keep it in the console.
    console.error('Page error', error?.digest ?? '', error?.message ?? '');
  }, [error]);
  return (
    <main className="container-x py-24 max-w-xl" data-testid="app-error">
      <p className="kicker">{ar ? 'دار فيو' : 'DarView'}</p>
      <h1 className="h-display text-4xl mt-3" tabIndex={-1}>{ar ? 'حدث خطأ ما' : 'Something went wrong'}</h1>
      <p className="text-graphite mt-4">
        {ar
          ? 'تعذّر عرض هذه الصفحة. إعادة المحاولة تحلّ الأمر غالباً، وإن تكرر فارجع إلى قائمة العقارات.'
          : 'This page could not be shown. Trying again usually fixes it; if it keeps happening, go back to the homes.'}
      </p>
      <div className="flex flex-wrap gap-3 mt-8">
        <button type="button" className="btn-ink" data-testid="app-error-retry" onClick={() => reset()}>{ar ? 'إعادة المحاولة' : 'Try again'}</button>
        <Link className="btn-line" href="/">{ar ? 'كل العقارات' : 'All homes'}</Link>
      </div>
    </main>
  );
}
