/**
 * DarView API — shared TypeScript types (v1.0.0)
 * Generated to match openapi.yaml exactly. Frontend and backend import these
 * (or keep a copy) so both sides speak the same shapes.
 *
 * Conventions:
 * - Translatable text is LocalizedString { ar, en }.
 * - Every list endpoint returns Paginated<T>.
 * - Every error response is ErrorResponse with a stable ErrorCode.
 * - Angles (yaw/pitch) are RADIANS. Yaw in [-PI, PI], pitch in [-PI/2, PI/2].
 * - Auth: Authorization: Bearer <accessToken> (15 min). Refresh token lives in
 *   an httpOnly cookie `darview_rt` (30 days); call POST /auth/refresh with
 *   credentials: 'include' to rotate.
 */

export type Role = 'BUYER' | 'OWNER' | 'ADMIN';
export type Purpose = 'SALE' | 'RENT';
export type PropertyType =
  | 'APARTMENT' | 'VILLA' | 'STUDIO' | 'DUPLEX'
  | 'PENTHOUSE' | 'OFFICE' | 'LAND' | 'COMMERCIAL';
export type PropertyStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';

export type ErrorCode =
  | 'VALIDATION_ERROR' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND'
  | 'CONFLICT' | 'RATE_LIMITED' | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE' | 'SERVICE_UNAVAILABLE' | 'INTERNAL_ERROR';

export interface LocalizedString { ar: string; en: string; }

export interface ErrorResponse {
  error: {
    code: ErrorCode;
    message: string;
    /** Field-level messages, present for VALIDATION_ERROR */
    details?: Record<string, string[]>;
  };
}

export interface Paginated<T> {
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  whatsapp: string | null;
  bio: string | null;
  avatarUrl: string | null;
  role: Role;
  banned: boolean;
  emailVerified: boolean;
  createdAt: string; // ISO date-time
}

export interface PublicUser {
  id: string;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  listingsCount: number;
  memberSince: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface PropertyCard {
  id: string;
  title: LocalizedString;
  price: number;
  currency: string; // ISO 4217, default EGP
  type: PropertyType;
  purpose: Purpose;
  area: number; // square meters
  rooms: number;
  bathrooms: number;
  city: string;
  district: string | null;
  coverImageUrl: string | null;
  status: PropertyStatus;
  hasTour: boolean;
  ratingAvg: number; // 0 when no reviews
  ratingCount: number;
  viewCount: number;
  favoriteCount: number;
  lat: number | null;
  lng: number | null;
  rejectionReason?: string | null;
  createdAt: string;
}

export interface Property extends PropertyCard {
  description: LocalizedString;
  address: string;
  floor: number | null;
  furnished: boolean;
  amenities: string[];
  images: PropertyImage[];
  panoramas: Panorama[];
  owner: PublicUser;
  rejectionReason: string | null;
  updatedAt: string;
}

export interface PropertyInput {
  title: LocalizedString;
  description: LocalizedString;
  type: PropertyType;
  purpose: Purpose;
  price: number; // > 0
  currency?: string;
  area: number; // > 0, sqm
  rooms: number;
  bathrooms: number;
  floor?: number | null;
  furnished?: boolean;
  amenities?: string[];
  city: string;
  district?: string | null;
  address: string;
  lat?: number | null;
  lng?: number | null;
}

export interface PropertyPatchInput extends Partial<PropertyInput> {}

export interface PropertyImage {
  id: string;
  url: string;
  order: number;
}

export interface Panorama {
  id: string;
  url: string;         // equirectangular, 2:1 aspect
  width: number;
  height: number;
  createdAt: string;
}

export interface Hotspot {
  id: string;
  yaw: number;         // radians
  pitch: number;       // radians
  label: LocalizedString;
  targetSceneId: string;
}

export interface TourScene {
  id: string;
  name: LocalizedString;
  order: number;
  panoramaId: string;
  panoramaUrl: string;
  initialYaw: number;  // radians
  initialPitch: number;
  hotspots: Hotspot[];
}

export interface Tour {
  id: string;
  propertyId: string;
  /** Scene the viewer opens on (server picks the lowest-order scene; null when empty) */
  startSceneId: string | null;
  scenes: TourScene[]; // ordered by `order`
}

export interface Review {
  id: string;
  rating: number; // 1..5
  comment: string | null;
  author: PublicUser;
  createdAt: string;
}

export interface Comparison {
  id: string;
  name: string | null;
  propertyIds: string[];
  createdAt: string;
}

/** mine/minePage: the caller's own review and the page it sits on, so a reader whose review has
 *  been pushed past the first page is not offered the review form again. */
export interface ReviewsPage extends Paginated<Review> { averageRating: number; mine?: Review | null; minePage?: number | null }

export interface NotificationsPage extends Paginated<AppNotification> { unreadCount: number }

export interface CompareResult {
  properties: Property[];
  best: CompareBest;
  /** Ids that are no longer visible (archived, deleted or unapproved); the client drops them. */
  missing?: string[];
}

export interface CompareBest {
  cheapest: number;        // index into the properties array
  largest: number;
  bestRated: number;
  bestPricePerSqm: number;
}

export type NotificationType =
  | 'LISTING_APPROVED' | 'LISTING_REJECTED' | 'NEW_REVIEW' | 'NEW_FAVORITE' | 'SYSTEM';

export interface AppNotification {
  id: string;
  type: NotificationType;
  /** Status of the listing the notification points at, as it is now (null when it is gone). */
  propertyStatus?: PropertyStatus | null;
  /** Whether this viewer can still open that listing's page. */
  propertyAvailable?: boolean | null;
  title: LocalizedString;
  body: LocalizedString;
  data: Record<string, unknown> | null; // e.g. { propertyId }
  readAt: string | null;
  createdAt: string;
}

export interface OwnerStats {
  totals: {
    listings: number;
    views: number;
    favorites: number;
    /** Contact-button reveals across all listings */
    inquiries: number;
    reviews: number;
  };
  perListing: Array<{
    propertyId: string;
    title: LocalizedString;
    status: PropertyStatus;
    views: number;
    favorites: number;
    inquiries: number;
    ratingAvg: number;
    ratingCount: number;
  }>;
  /** Last 30 days including today, oldest first */
  viewsByDay: Array<{ date: string; views: number; inquiries: number }>;
}

export interface AdminStats {
  users: { total: number; owners: number; newThisMonth: number };
  properties: { total: number; byStatus: Partial<Record<PropertyStatus, number>> };
  pendingReviews: number;
  recentProperties: PropertyCard[];
}

export interface SearchIntent {
  q: string;
  filters: Partial<PropertySearchParams>;
}

export interface RoomSuggestion {
  name: LocalizedString;
  confidence: number; // 0..1
}

export interface QualityFlag {
  code:
    | 'MISSING_PHOTOS' | 'FEW_PHOTOS' | 'THIN_DESCRIPTION' | 'NO_TOUR'
    | 'PRICE_OUTLIER' | 'MISSING_LOCATION' | 'MISSING_AMENITIES';
  severity: 'info' | 'warning' | 'critical';
  message: LocalizedString;
}

/* ---------- Request / query helper types ---------- */

export interface PropertySearchParams {
  q?: string;
  city?: string;
  district?: string;
  type?: PropertyType;
  purpose?: Purpose;
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
  maxArea?: number;
  rooms?: number;
  furnished?: boolean;
  /** Comma-separated amenity keys; all must match */
  amenities?: string;
  /** "minLng,minLat,maxLng,maxLat" map viewport */
  bbox?: string;
  /** "lng,lat,radiusKm" */
  near?: string;
  hasTour?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'area_desc' | 'rating';
  page?: number;
  limit?: number;
}

export interface RegisterInput {
  name: string;
  email: string;
  phone: string; // E.164
  password: string; // min 8, letter + digit
  role?: 'BUYER' | 'OWNER'; // ADMIN is never self-assignable
}

export interface LoginInput { email: string; password: string; }

export interface UpdateProfileInput {
  name?: string;
  phone?: string;
  whatsapp?: string | null; // null clears
  bio?: string | null;
  avatarUrl?: string | null;
}

export interface ContactInfo {
  phone: string;
  whatsapp: string;
  /** Ready https://wa.me/<number>?text=<prefilled> link, localized */
  whatsappUrl: string;
  ownerName: string;
}

export interface CreateSceneInput {
  name: LocalizedString;
  panoramaId: string;
  order?: number;
  initialYaw?: number;
  initialPitch?: number;
}

export interface CreateHotspotInput {
  yaw: number;
  pitch: number;
  label?: LocalizedString;
  targetSceneId: string;
}

/* ---------- Endpoint paths (single source of truth for the client) ---------- */

export const API = {
  auth: {
    register: '/api/v1/auth/register',
    login: '/api/v1/auth/login',
    refresh: '/api/v1/auth/refresh',
    logout: '/api/v1/auth/logout',
    me: '/api/v1/auth/me',
  },
  users: {
    me: '/api/v1/users/me',
    public: (id: string) => `/api/v1/users/${id}`,
  },
  properties: {
    list: '/api/v1/properties',
    create: '/api/v1/properties',
    mine: '/api/v1/properties/mine',
    ownerStats: '/api/v1/owner/stats',
    detail: (id: string) => `/api/v1/properties/${id}`,
    submit: (id: string) => `/api/v1/properties/${id}/submit`,
    contact: (id: string) => `/api/v1/properties/${id}/contact`,
    images: (id: string) => `/api/v1/properties/${id}/images`,
    reorderImages: (id: string) => `/api/v1/properties/${id}/images/reorder`,
    deleteImage: (id: string, imageId: string) => `/api/v1/properties/${id}/images/${imageId}`,
    panoramas: (id: string) => `/api/v1/properties/${id}/panoramas`,
    tour: (id: string) => `/api/v1/properties/${id}/tour`,
    tourScenes: (id: string) => `/api/v1/properties/${id}/tour/scenes`,
    reviews: (id: string) => `/api/v1/properties/${id}/reviews`,
  },
  tours: {
    scene: (sceneId: string) => `/api/v1/tours/scenes/${sceneId}`,
    hotspots: (sceneId: string) => `/api/v1/tours/scenes/${sceneId}/hotspots`,
    hotspot: (hotspotId: string) => `/api/v1/tours/hotspots/${hotspotId}`,
  },
  favorites: {
    list: '/api/v1/favorites',
    set: (propertyId: string) => `/api/v1/favorites/${propertyId}`, // PUT add, DELETE remove
  },
  compare: {
    get: '/api/v1/compare',
    saved: '/api/v1/comparisons',
    deleteSaved: (id: string) => `/api/v1/comparisons/${id}`,
  },
  reviews: {
    delete: (id: string) => `/api/v1/reviews/${id}`,
  },
  notifications: {
    list: '/api/v1/notifications',
    read: (id: string) => `/api/v1/notifications/${id}/read`,
    readAll: '/api/v1/notifications/read-all',
  },
  uploads: '/api/v1/uploads',
  admin: {
    stats: '/api/v1/admin/stats',
    users: '/api/v1/admin/users',
    user: (id: string) => `/api/v1/admin/users/${id}`,
    properties: '/api/v1/admin/properties',
    approve: (id: string) => `/api/v1/admin/properties/${id}/approve`,
    reject: (id: string) => `/api/v1/admin/properties/${id}/reject`,
  },
  ai: {
    search: '/api/v1/ai/search',
    roomRecognition: (panoramaId: string) => `/api/v1/ai/room-recognition/${panoramaId}`,
    tags: (propertyId: string) => `/api/v1/ai/properties/${propertyId}/tags`,
    qualityFlags: (propertyId: string) => `/api/v1/ai/properties/${propertyId}/quality-flags`,
  },
  health: '/api/v1/health',
} as const;
