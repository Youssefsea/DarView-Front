import { describe, it, expect, vi, beforeEach } from 'vitest';
import { request, setAccessToken, ApiError, resolveMedia, API_ORIGIN } from '@/lib/api/client';
const json = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });
beforeEach(() => { setAccessToken(null); vi.restoreAllMocks(); });
describe('api client', () => {
  it('sends bearer token and parses JSON', async () => {
    setAccessToken('tok'); const f = vi.fn().mockResolvedValue(json(200, { ok: 1 })); vi.stubGlobal('fetch', f);
    expect(await request('/x')).toEqual({ ok: 1 }); expect((f.mock.calls[0][1] as RequestInit).headers).toMatchObject({ authorization: 'Bearer tok' });
  });
  it('maps error envelope to ApiError with details', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(422, { error: { code: 'VALIDATION', message: 'bad', details: { f: 'x' } } })));
    await expect(request('/x')).rejects.toMatchObject({ status: 422, code: 'VALIDATION', details: { f: 'x' } });
  });
  it('refreshes once on 401 (including /auth/me) and retries', async () => {
    const f = vi.fn().mockResolvedValueOnce(json(401, { error: { code: 'UNAUTHORIZED', message: 'x' } })).mockResolvedValueOnce(json(200, { accessToken: 'new', user: {} })).mockResolvedValueOnce(json(200, { user: { id: 1 } }));
    vi.stubGlobal('fetch', f); expect(await request('/auth/me')).toEqual({ user: { id: 1 } }); expect(f).toHaveBeenCalledTimes(3); expect(String(f.mock.calls[1][0])).toContain('/auth/refresh');
  });
  it('does not refresh on failed login', async () => {
    const f = vi.fn().mockResolvedValue(json(401, { error: { code: 'INVALID_CREDENTIALS', message: 'no' } })); vi.stubGlobal('fetch', f);
    await expect(request('/auth/login', { method: 'POST', body: {} })).rejects.toBeInstanceOf(ApiError); expect(f).toHaveBeenCalledTimes(1);
  });
  it('network failure becomes ApiError NETWORK', async () => { vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('x'))); await expect(request('/x')).rejects.toMatchObject({ code: 'NETWORK' }); });
});

describe('resolveMedia', () => {
  it('prefixes /uploads paths with the API origin, deeply, and leaves other values alone', () => {
    const out = resolveMedia({ images: [{ url: '/uploads/a.png', order: 1 }], tour: { scenes: [{ panoramaUrl: '/uploads/p.png', name: '/uploadsX' }] }, ok: true, n: null, ext: 'https://x.test/uploads/z.png' });
    expect(out.images[0].url).toBe(API_ORIGIN + '/uploads/a.png');
    expect(out.tour.scenes[0].panoramaUrl).toBe(API_ORIGIN + '/uploads/p.png');
    expect(out.tour.scenes[0].name).toBe('/uploadsX');
    expect(out.ok).toBe(true); expect(out.n).toBeNull(); expect(out.ext).toBe('https://x.test/uploads/z.png');
  });
});
