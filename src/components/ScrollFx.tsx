'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
// Scroll reveals (IntersectionObserver) + light hero parallax. Disabled under prefers-reduced-motion.
export function ScrollFx() {
  const path = usePathname();
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    const scan = () => document.querySelectorAll<HTMLElement>('main h2, main .reveal-on, main article:not(.sr), main [data-sr]').forEach((el, i) => {
      if (el.dataset.fx) return; el.dataset.fx = '1';
      if (el.classList.contains('reveal')) return;
      el.classList.add('sr'); el.style.setProperty('--d', `${(i % 4) * 70}ms`); io.observe(el);
    });
    scan(); const mo = new MutationObserver(scan); mo.observe(document.querySelector('main')!, { childList: true, subtree: true });
    const par = document.querySelectorAll<HTMLElement>('[data-parallax]'); let raf = 0;
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => par.forEach((el) => { el.style.transform = `translateY(${Math.min(window.scrollY, 600) * 0.08}px)`; })); };
    if (par.length) window.addEventListener('scroll', onScroll, { passive: true });
    return () => { io.disconnect(); mo.disconnect(); window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [path]);
  return null;
}
