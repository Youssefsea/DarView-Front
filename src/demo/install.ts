// Demo mode only. Replaces window.fetch for API calls with an in-browser implementation of contract v1.0.1.
import { handler } from './mockServer';
import { API_ORIGIN } from '@/lib/api/client';

const KEY = 'dv_demo_rt';
const store = { get: () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } }, set: (v: string) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* storage blocked */ } } };
let cookie = store.get();
async function demoFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input.toString() : input.url);
  const headers: Record<string, string> = {};
  new Headers(init.headers).forEach((v, k) => { headers[k.toLowerCase()] = v; });
  let body: Uint8Array = new Uint8Array();
  if (init.body != null) {
    if (init.body instanceof FormData) { const r = new Request('http://x', { method: 'POST', body: init.body }); headers['content-type'] = r.headers.get('content-type') || ''; body = new Uint8Array(await r.arrayBuffer()); }
    else body = new TextEncoder().encode(String(init.body));
  }
  if (cookie) headers.cookie = cookie;
  const req = { url: url.pathname + url.search, method: (init.method || 'GET').toUpperCase(), headers, on(ev: string, cb: (d?: unknown) => void) { if (ev === 'data') cb(body); if (ev === 'end') cb(); } };
  return new Promise<Response>((resolve, reject) => {
    let status = 200; let hdrs: Record<string, string> = {}; 
    const res = { writeHead(s: number, h: Record<string, string>) { status = s; hdrs = h || {}; }, end(b?: string) {
      const sc = Object.entries(hdrs).find(([k]) => k.toLowerCase() === 'set-cookie')?.[1];
      if (sc) cookie = /Max-Age=0/.test(sc) ? '' : sc.split(';')[0]; store.set(cookie);
      resolve(new Response(status === 204 || b == null || b === '' ? null : b, { status, headers: { 'content-type': 'application/json' } }));
    } };
    (handler as (r: unknown, s: unknown) => Promise<void>)(req, res).catch(reject);
  });
}
const real = window.fetch.bind(window);
window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const u = typeof input === 'string' || input instanceof URL ? input.toString() : input.url;
  return u.startsWith(API_ORIGIN + '/api/v1') ? demoFetch(input, init) : real(input, init);
}) as typeof fetch;
