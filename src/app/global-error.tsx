'use client';

// The last resort: the root layout itself failed, so nothing here may depend on the app's providers,
// its stylesheet or its language context. Inline styles and both languages, no matter what broke.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#FBFAF7', color: '#111' }}>
        <main style={{ maxWidth: 560, margin: '0 auto', padding: '96px 24px' }} data-testid="app-error">
          <h1 style={{ fontSize: 32, margin: 0 }}>Something went wrong · حدث خطأ ما</h1>
          <p style={{ color: '#555', marginTop: 16, lineHeight: 1.6 }}>
            This page could not be shown. Trying again usually fixes it. · تعذّر عرض هذه الصفحة، وإعادة المحاولة تحلّ الأمر غالباً.
          </p>
          <button type="button" onClick={() => reset()} data-testid="app-error-retry"
            style={{ marginTop: 24, padding: '12px 20px', borderRadius: 10, border: 0, background: '#111', color: '#fff', fontSize: 15, cursor: 'pointer' }}>
            Try again · إعادة المحاولة
          </button>
          <p style={{ color: '#888', fontSize: 12, marginTop: 24 }}>{error?.digest ? `digest: ${error.digest}` : ''}</p>
        </main>
      </body>
    </html>
  );
}
