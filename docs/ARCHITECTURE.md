# Architecture

## Design system
Editorial look: paper / ink / clay palette, Fraunces (display), Hanken Grotesk (Latin UI), IBM Plex Sans Arabic. Tokens live in `tailwind.config.ts` and `src/app/globals.css`. Shared components: Field, States (loading/empty/error), StatusBadge, PropertyCard, Pagination, Toasts, Charts.

## i18n
`src/lib/i18n/dict.ts` holds typed `en` and `ar` dictionaries. Locale is stored in cookie `dv_locale`, read server-side in the root layout to set `lang` and `dir`. API text fields are `LocalizedString {ar,en}`. A unit test enforces key parity and that every `t('...')` literal exists.

## Auth
Access JWT is kept in memory only and sent as `Authorization: Bearer`. The refresh token is the httpOnly cookie `darview_rt`; `request()` calls `POST /auth/refresh` once (single-flight) on a 401 and retries. Login, register, refresh and logout never trigger a refresh. Role guards (`Guard`) protect `/dashboard` (OWNER) and `/admin` (ADMIN). The API must allow the web origin with credentials.

## API client
`src/lib/api/client.ts` base `NEXT_PUBLIC_API_URL`, `ApiError {status, code, message, details}`, Accept-Language. `endpoints.ts` groups auth, properties, tours, favorites, compare, ai, admin. Contact details come from `GET /properties/:id/contact` only when the user clicks reveal, because each call counts as an inquiry.

## 360 viewer
`PanoViewer` renders an equirectangular texture on an inside-facing sphere. Custom pointer/touch/wheel/pinch/keyboard controls, inertia, autorotate, fov clamp, DOM-overlay hotspots projected every frame, crossfade between scenes, texture downscale on mobile, load/error/retry, WebGL and context-loss handling. Edit mode supports click-to-place and drag-to-move hotspots. Convention: yaw 0 is the image centre, yaw grows to the right. The viewer uses degrees; the API uses radians (adapters in `src/lib/pano.ts`). Uploads must be roughly 2:1 and at most 25 MB.

## Tour editor
Each action is saved immediately through the granular scene/hotspot endpoints (no batch save). Start room is the lowest-order scene (`startSceneId`).

## Known gaps
- Never run against the real backend; only against `tools/mock-api` (contract v1.0.1).
- 360 viewer verified only in headless Chrome (software WebGL) and touch emulation, not on real GPUs or phones.
- No gyroscope control. Map tiles load from OpenStreetMap's public tile server (tile.openstreetmap.org, attribution shown), so they need internet; fine for low traffic per the OSM tile policy. For production traffic set `NEXT_PUBLIC_MAP_TILES` (and `NEXT_PUBLIC_MAP_ATTRIBUTION`) to a keyed provider.
- Mock panoramas are synthetic renders, not photographs.
- Arabic strings were written without a native-speaker review.

## Visual style and motion (v2, "Sky Blue")
Tokens: paper #F4F8FC, ink #10233B, accent blue #1F6FEB; Plus Jakarta Sans (display), Hanken Grotesk, IBM Plex Sans Arabic. Rounded corners, white inputs.
Motion (all off under prefers-reduced-motion): route transition (colour wipe + content rise, `app/template.tsx`, RTL-aware), scroll reveals with stagger (`components/ScrollFx.tsx`, IntersectionObserver), hero float and parallax, card lift and image zoom, button press, heart pop, toast slide, skeleton shimmer, hotspot pulse. Implemented with CSS and IntersectionObserver, no animation library.
