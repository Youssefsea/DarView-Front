import { request, setAccessToken, bumpSessionEpoch, broadcastSession, refreshSession } from './client';
import type * as T from './types';

const form = (field: string, files: File[]) => { const f = new FormData(); for (const file of files) f.append(field, file); return f; };
export const api = {
  auth: {
    me: () => request<{ user: T.User }>('/auth/me').then((r) => r.user),
    login: async (b: T.LoginInput) => { const r = await request<T.AuthResponse>('/auth/login', { method: 'POST', body: b }); bumpSessionEpoch(); setAccessToken(r.accessToken); broadcastSession({ type: 'login', userId: r.user.id }); return r.user; },
    register: async (b: T.RegisterInput) => { const r = await request<T.AuthResponse>('/auth/register', { method: 'POST', body: b }); bumpSessionEpoch(); setAccessToken(r.accessToken); broadcastSession({ type: 'login', userId: r.user.id }); return r.user; },
    logout: async () => {
      // Let any in-flight refresh settle first so its rotated cookie cannot
      // land after the logout response and resurrect the session.
      await refreshSession().catch(() => false);
      bumpSessionEpoch();
      try { await request<void>('/auth/logout', { method: 'POST', noRefresh: true }); }
      finally { setAccessToken(null); broadcastSession({ type: 'logout' }); }
    },
    // Email verification: the link in the registration email points at /verify-email?token=...
    // Token is single-use, 24h. Success is 200 { message }; invalid/expired is 422.
    verifyEmail: (token: string) => request<{ message: string }>('/auth/verify-email', { method: 'POST', body: { token } }),
    // Always answers 200, never reveals whether the email exists or is already verified.
    resendVerification: (email: string) => request<{ message: string }>('/auth/resend-verification', { method: 'POST', body: { email } }),
    // Password reset: the link in the reset email points at /reset-password?token=<redacted>
    // Token is single-use, 1h. forgot-password always answers 200 and never reveals
    // whether the email exists; reset-password answers 422 on an invalid/expired token.
    forgotPassword: (email: string) => request<{ message: string }>('/auth/forgot-password', { method: 'POST', body: { email } }),
    resetPassword: (token: string, password: string) => request<{ message: string }>('/auth/reset-password', { method: 'POST', body: { token, password } }),
    updateProfile: (b: T.UpdateProfileInput) => request<{ user: T.User }>('/users/me', { method: 'PATCH', body: b }).then((r) => r.user),
  },
  properties: {
    list: (q: T.PropertySearchParams, signal?: AbortSignal) => request<T.Paginated<T.PropertyCard>>('/properties', { query: q, signal }),
    ownerStats: () => request<T.OwnerStats>('/owner/stats'),
    mine: (q: { status?: T.PropertyStatus; page?: number; limit?: number } = {}) => request<T.Paginated<T.PropertyCard>>('/properties/mine', { query: q }),
    get: (id: string) => request<{ property: T.Property; isFavorite?: boolean }>(`/properties/${id}`),
    create: (b: T.PropertyInput) => request<{ property: T.Property }>('/properties', { method: 'POST', body: b }).then((r) => r.property),
    update: (id: string, b: T.PropertyPatchInput) => request<{ property: T.Property }>(`/properties/${id}`, { method: 'PATCH', body: b }).then((r) => r.property),
    remove: (id: string) => request<void>(`/properties/${id}`, { method: 'DELETE' }),
    archive: (id: string) => request<void>(`/properties/${id}/archive`, { method: 'POST' }),
    restore: (id: string) => request<void>(`/properties/${id}/restore`, { method: 'POST' }),
    deletePanorama: (id: string, panoramaId: string) => request<void>(`/properties/${id}/panoramas/${panoramaId}`, { method: 'DELETE' }),
    submit: (id: string) => request<{ property: T.Property }>(`/properties/${id}/submit`, { method: 'POST' }).then((r) => r.property),
    contact: (id: string) => request<T.ContactInfo>(`/properties/${id}/contact`),
    // Server accepts at most 10 files per request; chunk larger selections.
    addImages: async (id: string, files: File[]) => {
      const out: T.PropertyImage[] = [];
      for (let i = 0; i < files.length; i += 10) {
        const r = await request<{ images: T.PropertyImage[] }>(`/properties/${id}/images`, { method: 'POST', form: form('files', files.slice(i, i + 10)) });
        out.push(...r.images);
      }
      return out;
    },
    reorderImages: (id: string, imageIds: string[]) => request<{ images: T.PropertyImage[] }>(`/properties/${id}/images/reorder`, { method: 'PATCH', body: { imageIds } }).then((r) => r.images),
    deleteImage: (id: string, imageId: string) => request<void>(`/properties/${id}/images/${imageId}`, { method: 'DELETE' }),
    uploadPanorama: (id: string, file: File) => request<{ panorama: T.Panorama }>(`/properties/${id}/panoramas`, { method: 'POST', form: form('file', [file]) }).then((r) => r.panorama),
  },
  tours: {
    get: (propertyId: string) => request<{ tour: T.Tour }>(`/properties/${propertyId}/tour`).then((r) => r.tour),
    // The editor needs the owner's tour in any status: the public payload only exists for an
    // approved listing, which made a draft look like it had no rooms.
    getForEditor: (propertyId: string) => request<{ tour: T.Tour }>(`/properties/${propertyId}/tour/manage`).then((r) => r.tour),
    addScene: (propertyId: string, b: T.CreateSceneInput) => request<{ scene: T.TourScene }>(`/properties/${propertyId}/tour/scenes`, { method: 'POST', body: b }).then((r) => r.scene),
    updateScene: (sceneId: string, b: Partial<T.CreateSceneInput>) => request<{ scene: T.TourScene }>(`/tours/scenes/${sceneId}`, { method: 'PATCH', body: b }).then((r) => r.scene),
    deleteScene: (sceneId: string) => request<void>(`/tours/scenes/${sceneId}`, { method: 'DELETE' }),
    reorderScenes: (propertyId: string, sceneIds: string[]) => request<{ tour: T.Tour }>(`/properties/${propertyId}/tour/scenes/reorder`, { method: 'PATCH', body: { sceneIds } }).then((r) => r.tour),
    addHotspot: (sceneId: string, b: T.CreateHotspotInput) => request<{ hotspot: T.Hotspot }>(`/tours/scenes/${sceneId}/hotspots`, { method: 'POST', body: b }).then((r) => r.hotspot),
    updateHotspot: (id: string, b: Partial<T.CreateHotspotInput>) => request<{ hotspot: T.Hotspot }>(`/tours/hotspots/${id}`, { method: 'PATCH', body: b }).then((r) => r.hotspot),
    deleteHotspot: (id: string) => request<void>(`/tours/hotspots/${id}`, { method: 'DELETE' }),
  },
  favorites: {
    list: (page = 1) => request<T.Paginated<T.PropertyCard>>('/favorites', { query: { page, limit: 50 } }),
    // The saved list is paged like every other list; 50 at a time is only for the heart state.
    page: (page = 1, limit = 12) => request<T.Paginated<T.PropertyCard>>('/favorites', { query: { page, limit } }),
    ids: () => request<{ ids: string[] }>('/favorites/ids').then((r) => r.ids),
    add: (id: string) => request<{ isFavorite: boolean }>(`/favorites/${id}`, { method: 'PUT' }),
    remove: (id: string) => request<{ isFavorite: boolean }>(`/favorites/${id}`, { method: 'DELETE' }),
  },
  compare: {
    get: (ids: string[]) => request<T.CompareResult>('/compare', { query: { ids: ids.join(',') } }),
    savedList: () => request<{ comparisons: T.Comparison[] }>('/comparisons').then((r) => r.comparisons),
    save: (propertyIds: string[], name?: string) => request<{ comparison: T.Comparison }>('/comparisons', { method: 'POST', body: { propertyIds, name } }).then((r) => r.comparison),
    deleteSaved: (id: string) => request<void>(`/comparisons/${id}`, { method: 'DELETE' }),
  },
  reviews: {
    list: (propertyId: string, page = 1, limit = 10) => request<T.ReviewsPage>(`/properties/${propertyId}/reviews`, { query: { page, limit } }),
    create: (propertyId: string, b: { rating: number; comment?: string }) => request<{ review: T.Review }>(`/properties/${propertyId}/reviews`, { method: 'POST', body: b }).then((r) => r.review),
    remove: (reviewId: string) => request<void>(`/reviews/${reviewId}`, { method: 'DELETE' }),
  },
  notifications: {
    list: (page = 1, limit = 20) => request<T.NotificationsPage>('/notifications', { query: { page, limit } }),
    markRead: (id: string) => request<{ notification: T.AppNotification }>(`/notifications/${id}/read`, { method: 'PATCH' }),
    readAll: () => request<{ updated: number }>('/notifications/read-all', { method: 'POST' }),
  },
  ai: {
    search: (q: string) => request<T.Paginated<T.PropertyCard> & { parsed?: T.SearchIntent }>('/ai/search', { query: { q } }),
    qualityFlags: (id: string) => request<{ score: number; flags: T.QualityFlag[] }>(`/ai/properties/${id}/quality-flags`),
  },
  admin: {
    stats: () => request<T.AdminStats>('/admin/stats'),
    users: (q: { q?: string; role?: T.Role; page?: number; limit?: number } = {}) => request<T.Paginated<T.User>>('/admin/users', { query: q }),
    updateUser: (id: string, b: { role?: T.Role; banned?: boolean }) => request<{ user: T.User }>(`/admin/users/${id}`, { method: 'PATCH', body: b }).then((r) => r.user),
    properties: (q: { status?: T.PropertyStatus; page?: number; limit?: number } = {}) => request<T.Paginated<T.PropertyCard>>('/admin/properties', { query: q }),
    approve: (id: string) => request<{ property: T.Property }>(`/admin/properties/${id}/approve`, { method: 'POST' }).then((r) => r.property),
    reject: (id: string, reason: string) => request<{ property: T.Property }>(`/admin/properties/${id}/reject`, { method: 'POST', body: { reason } }).then((r) => r.property),
  },
};
