import type { AuthResponse, ErrorCode, ErrorResponse } from './types';
/** Origin of the API (no /api/v1 suffix). Contract: openapi.yaml `servers[0]`. */
export const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '').replace(/\/api\/v1$/, '');
export const API_BASE = `${API_ORIGIN}/api/v1`;

export class ApiError extends Error {
  status: number; code: ErrorCode | 'NETWORK'; details?: Record<string, string[]>;
  constructor(status: number, code: ErrorCode | 'NETWORK', message: string, details?: Record<string, string[]>) { super(message); this.status = status; this.code = code; this.details = details; }
  field(name: string) { return this.details?.[name]?.[0]; }
}

// Access token lives in memory only (never localStorage). The refresh token is an httpOnly cookie managed by the API.
let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => { accessToken = t; };
export const getAccessToken = () => accessToken;

let refreshing: Promise<boolean> | null = null;
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include' });
      if (!res.ok) { accessToken = null; return false; }
      const data = (await res.json()) as AuthResponse; accessToken = data.accessToken; return true;
    } catch { return false; } finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}
const lang = () => (typeof document !== 'undefined' && /dv_locale=ar/.test(document.cookie) ? 'ar' : typeof document !== 'undefined' ? 'en' : 'ar');

/** The API returns uploaded files as origin-relative paths (/uploads/x.png). When the web app and the API run on different origins they must be absolutised, or every photo and panorama 404s on the web origin. */
export function resolveMedia<T>(v: T): T {
  if (typeof v === 'string') return (v.startsWith('/uploads/') ? API_ORIGIN + v : v) as T;
  if (Array.isArray(v)) return v.map(resolveMedia) as T;
  if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v)) o[k] = resolveMedia(x); return o as T; }
  return v;
}

export interface ReqInit { method?: string; body?: unknown; query?: object; form?: FormData; signal?: AbortSignal; noRefresh?: boolean }
export async function request<T>(path: string, init: ReqInit = {}): Promise<T> {
  const url = new URL(API_BASE + path);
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
