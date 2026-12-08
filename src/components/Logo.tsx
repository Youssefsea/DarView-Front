export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`} aria-label="DarView">
      <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden><path d="M2 24V9L13 2l11 7v15" stroke="currentColor" strokeWidth="1.6"/><circle cx="13" cy="15" r="4.2" stroke="#1D68DE" strokeWidth="1.6"/><path d="M13 15h.01" stroke="#1D68DE" strokeWidth="3" strokeLinecap="round"/></svg>
      <span className="font-display text-[22px] tracking-tight leading-none" dir="ltr">Dar<span className={`italic ${className.includes('text-paper') ? 'text-[#6FA6F7]' : 'text-clay'}`}>View</span></span>
    </span>
  );
}
