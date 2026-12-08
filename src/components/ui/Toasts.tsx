'use client';
import { useToasts } from '@/stores/ui';
export function Toasts() {
  const { toasts, dismiss } = useToasts();
  return (
    <div className="fixed bottom-4 start-4 end-4 sm:end-auto z-[90] flex flex-col items-start gap-2 pointer-events-none" role="status" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} role={t.tone === 'err' ? 'alert' : undefined} onClick={() => dismiss(t.id)} className={`reveal pointer-events-auto text-start px-4 py-3 text-sm shadow-xl max-w-sm ${t.tone === 'ok' ? 'bg-ink text-paper' : 'bg-red-800 text-white'}`}>{t.text}</button>
      ))}
    </div>
  );
}
