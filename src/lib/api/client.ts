import type { AuthResponse, ErrorCode, ErrorResponse } from './types';
/**
 * In production the browser must call the API through this frontend's own
 * origin. next.config.mjs rewrites /api/* and /uploads/* to the backend.
 * Calling the backend's separate vercel.app origin directly makes the
 * refresh cookie third-party, and browsers may drop it on page reload even
 * when it is SameSite=None; Secure.
 *
 * Local development can still point straight at a local backend with
 * NEXT_PUBLIC_API_ORIGIN=http://localhost:4000.
 */
const configuredApiOrigin = (process.env.NEXT_PUBLIC_API_ORIGIN || '')
  .replace(/\/$/, '')
  .replace(/\/api\/v1$/, '');
export const API_ORIGIN =
  process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_DEMO !== '1'
    ? ''
    : configuredApiOrigin || 'http://localhost:4000';
export const API_BASE = `${API_ORIGIN}/api/v1`;

export class ApiError extends Error {
  status: number; code: ErrorCode | 'NETWORK'; details?: Record<string, string[]>;
  constructor(status: number, code: ErrorCode | 'NETWORK', message: string, details?: Record<string, string[]>) { super(message); this.status = status; this.code = code; this.details = details; }
  field(name: string) { return this.details?.[name]?.[0]; }
}

// Access token lives in memory only (never localStorage). The refresh token is an httpOnly cookie managed by the API.
// `epoch` increments on every explicit login/logout so a refresh that was
// already in flight cannot resurrect a logged-out session or wipe a fresh one.
let accessToken: string | null = null;
let epoch = 0;
export const setAccessToken = (t: string | null) => { accessToken = t; };
export const getAccessToken = () => accessToken;
/** Call on explicit login/logout: invalidates any in-flight refresh result. */
export const bumpSessionEpoch = () => { epoch++; };

type SessionEvent = { type: 'login' | 'logout'; userId?: string };
let channel: BroadcastChannel | null = null;
const listeners = new Set<(e: SessionEvent) => void>();
function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    channel = new BroadcastChannel('darview-session');
    channel.onmessage = (m: MessageEvent<SessionEvent>) => listeners.forEach((fn) => fn(m.data));
  }
  return channel;
}
/** Tell other tabs the identity changed; they clear caches and refetch `me`. */
export function broadcastSession(e: SessionEvent) {
  try { getChannel()?.postMessage(e); } catch { /* older browser */ }
  try { localStorage.setItem('dv_session_event', JSON.stringify({ ...e, at: Date.now() })); } catch { /* private mode */ }
}
export function onSessionEvent(fn: (e: SessionEvent) => void): () => void {
  listeners.add(fn);
  getChannel();
  const onStorage = (ev: StorageEvent) => {
    if (ev.key !== 'dv_session_event' || !ev.newValue) return;
    try { fn(JSON.parse(ev.newValue) as SessionEvent); } catch { /* ignore */ }
  };
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => { listeners.delete(fn); if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage); };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function doRefresh(myEpoch: number): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include' });
    } catch {
      // Network blip: keep any current token, retry briefly.
      if (attempt < 2) { await sleep(400 * (attempt + 1)); continue; }
      return false;
    }
    if (res.ok) {
      const data = (await res.json()) as AuthResponse;
      if (epoch === myEpoch) accessToken = data.accessToken;
      return epoch === myEpoch;
    }
    if (res.status === 401 && attempt === 0) {
      // Another tab may have just rotated the cookie; ours was the loser.
      // The cookie now holds the winner's token — retry once with it.
      await sleep(350);
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      if (attempt < 2) { await sleep(600 * (attempt + 1)); continue; }
      return false; // transient: do not clear a possibly-valid token
    }
    // 401/403 after retry: session really is gone.
    if (epoch === myEpoch) accessToken = null;
    return false;
  }
  return false;
}

let refreshing: Promise<boolean> | null = null;
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    const myEpoch = epoch;
    try {
      // Serialize refresh across tabs so two tabs never rotate the same
      // cookie concurrently (the loser would look like token reuse).
      const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
      if (locks) return await locks.request('darview-refresh', () => doRefresh(myEpoch));
      return await doRefresh(myEpoch);
    } finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}
const lang = () => (typeof document !== 'undefined' && /dv_locale=ar/.test(document.cookie) ? 'ar' : typeof document !== 'undefined' ? 'en' : 'ar');

/** Uploaded files are returned as /uploads/x.png. In production the frontend
 * rewrites that path to the backend, so it stays on the frontend origin. */
export function resolveMedia<T>(v: T): T {
  if (typeof v === 'string') return (v.startsWith('/uploads/') ? API_ORIGIN + v : v) as T;
  if (Array.isArray(v)) return v.map(resolveMedia) as T;
  if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v)) o[k] = resolveMedia(x); return o as T; }
  return v;
}

export interface ReqInit { method?: string; body?: unknown; query?: object; form?: FormData; signal?: AbortSignal; noRefresh?: boolean }
export async function request<T>(path: string, init: ReqInit = {}): Promise<T> {
  const url = new URL(
    API_BASE + path,
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
  );
  for (const [k, v] of Object.entries(init.query ?? {})) if (v !== undefined && v !== '' && v !== null) url.searchParams.set(k, String(v));
  const send = () => {
    const headers: Record<string, string> = { 'accept-language': lang() };
    if (accessToken) headers.authorization = `Bearer ${accessToken}`;
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    return fetch(url, { method: init.method ?? 'GET', credentials: 'include', signal: init.signal, headers, body: init.form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined) });
  };
  let res: Response;
  try { res = await send(); } catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new ApiError(0, 'NETWORK', 'network'); }
  if (res.status === 401 && !init.noRefresh && !/^\/auth\/(login|register|refresh|logout)/.test(path)) {
    if (await refreshSession()) { try { res = await send(); } catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new ApiError(0, 'NETWORK', 'network'); } }
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text(); let data: unknown;
  try { data = text ? JSON.parse(text) : undefined; } catch { /* non-JSON body */ }
  if (!res.ok) { const e = (data as ErrorResponse | undefined)?.error; throw new ApiError(res.status, e?.code ?? 'INTERNAL_ERROR', e?.message ?? res.statusText, e?.details); }
  return resolveMedia(data) as T;
}
