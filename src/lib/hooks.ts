'use client';
import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api/endpoints';
import { ApiError } from './api/client';
import type { Paginated, PropertyCard, User } from './api/types';
import { useToasts } from '@/stores/ui';
import { useI18n } from './i18n';

export function useMe() {
  return useQuery<User | null>({
    queryKey: ['me'], staleTime: 60_000, retry: false,
    queryFn: async () => { try { return await api.auth.me(); } catch (e) { if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return null; throw e; } },
  });
}
/** Where the sign-in screen should send someone back to: the page they are on, so a heart pressed on
 *  a listing or a guarded page opened from a bookmark does not end on the home page. The login screen
 *  already refuses a `next` that is not a path on this site. Read from the address after mount rather
 *  than useSearchParams, which needs a Suspense boundary in the static demo export. */
const AUTH_PATHS = ['/login', '/register', '/reset-password', '/verify-email'];
export function useLoginHref() {
  const pathname = usePathname();
  const [href, setHref] = useState('/login');
  useEffect(() => {
    const here = window.location.pathname + window.location.search;
    if (here && here !== '/' && !AUTH_PATHS.some((p) => here.startsWith(p))) {
      setHref(`/login?next=${encodeURIComponent(here)}`);
    } else setHref('/login');
  }, [pathname]);
  return href;
}
export function useFavorites(enabled: boolean) { return useQuery<PropertyCard[]>({ queryKey: ['favorites'], queryFn: () => api.favorites.list().then((r) => r.data), enabled }); }
/** Every saved id, so a card's heart is right however many homes are saved. */
export function useFavoriteIds(enabled: boolean) { return useQuery<string[]>({ queryKey: ['favorite-ids'], queryFn: () => api.favorites.ids(), enabled, staleTime: 30_000 }); }
export function useFavoritesPage(enabled: boolean, page: number) { return useQuery<Paginated<PropertyCard>>({ queryKey: ['favorites-page', page], queryFn: () => api.favorites.page(page), enabled }); }
export function useToggleFavorite() {
  const qc = useQueryClient(); const push = useToasts((s) => s.push); const { t } = useI18n();
  return useMutation({
    mutationFn: async ({ id, on }: { id: string; on: boolean }) => (on ? api.favorites.add(id) : api.favorites.remove(id)),
    onMutate: async ({ id, on }) => {
      await qc.cancelQueries({ queryKey: ['favorites'] });
      const prev = qc.getQueryData<PropertyCard[]>(['favorites']);
      if (prev && !on) qc.setQueryData(['favorites'], prev.filter((p) => p.id !== id));
      return { prev, id, on };
    },
    onError: (e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(['favorites'], ctx.prev); push(e instanceof ApiError && e.status === 401 ? t('p.loginToSave') : t('common.error'), 'err'); },
    onSettled: () => { qc.invalidateQueries({ queryKey: ['favorites'] }); qc.invalidateQueries({ queryKey: ['favorite-ids'] }); qc.invalidateQueries({ queryKey: ['favorites-page'] }); },
  });
}
/** A page number that lives in the address, so a reload, a bookmark or a shared link lands on the
 *  page it names. Every paged list in the app uses this shape now: search, reviews, saved homes,
 *  the owner dashboard, the notification feed and the admin queue. */
export function useUrlPage(): [number, (p: number) => void] {
  const [page, setPage] = useState(1);
  useEffect(() => {
    const p = Math.floor(Number(new URLSearchParams(window.location.search).get('page')));
    if (Number.isFinite(p) && p > 1) setPage(p);
  }, []);
  const go = useCallback((p: number) => {
    setPage(p);
    const u = new URL(window.location.href);
    if (p > 1) u.searchParams.set('page', String(p)); else u.searchParams.delete('page');
    window.history.replaceState(null, '', u.toString());
  }, []);
  return [page, go];
}
/** A short value that lives in the address: a tab, a queue status, a filter. Read once on mount and
 *  written on every change, so a reload, a bookmark or a shared link lands on the view it names.
 *  The admin page kept its tab, queue status and user search in local state, so none of that survived
 *  a reload even though every other list in the app already carried its state in the address. */
export function useUrlParam(key: string, initial = ''): [string, (v: string) => void] {
  const [val, setVal] = useState(initial);
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get(key);
    if (v != null) setVal(v);
  }, [key]);
  const go = useCallback((v: string) => {
    setVal(v);
    const u = new URL(window.location.href);
    if (v && v !== initial) u.searchParams.set(key, v); else u.searchParams.delete(key);
    window.history.replaceState(null, '', u.toString());
  }, [key, initial]);
  return [val, go];
}
/** Drop the page number from the address, for a view change that makes the old page meaningless. */
export function clearUrlPage() {
  const u = new URL(window.location.href);
  u.searchParams.delete('page');
  window.history.replaceState(null, '', u.toString());
}
/** When an action empties the page you are on, step back to the last page that still has rows.
 *  Without this, deleting the last item of the last page left an empty page under a count that
 *  still said the list had items, and the pager was gone with it, so there was no way back. */
export function useClampPage(page: number, totalPages: number, setPage: (p: number) => void) {
  useEffect(() => { if (totalPages > 0 && page > totalPages) setPage(totalPages); }, [page, totalPages, setPage]);
}
export function errMessage(e: unknown, t: (k: any) => string): string {
  if (e instanceof ApiError) { if (e.code === 'NETWORK' || e.status === 0) return t('auth.network'); if (e.status === 503) return t('auth.network'); if (e.status === 401) return t('auth.needLogin'); if (e.status === 403) return /suspended/i.test(e.message) ? t('auth.suspended') : t('auth.forbidden'); if (e.status === 422 && /at most \d+ photos/.test(e.message)) return t('ed.maxPhotos'); if (e.status === 422 && /at most \d+ panoramas/.test(e.message)) return t('ed.maxPanos'); if (e.status === 422 && /at most \d+ hotspots/.test(e.message)) return t('ed.maxHotspots'); if (e.status === 422 && /at most \d+ scenes/.test(e.message)) return t('ed.maxScenes'); if (e.status === 404) return t('err.notFound'); if (e.status === 409) return t('err.conflict'); if (e.status === 413) return t('err.tooLarge'); if (e.status === 415) return t('err.badType'); if (e.status === 429) return t('err.rate'); if (e.status === 422) return t('err.invalid'); return t('common.error'); }
  return t('common.error');
}
