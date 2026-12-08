'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { PropertyCard } from '@/lib/api/types';
import { useI18n } from '@/lib/i18n';

// Default: OpenStreetMap standard tiles (no key). Low-traffic use only, per https://operations.osmfoundation.org/policies/tiles/
// (no prefetching/bulk loading; attribution required). Swap in a keyed provider via NEXT_PUBLIC_MAP_TILES.
const TILES = process.env.NEXT_PUBLIC_MAP_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
export interface MapViewProps { items?: PropertyCard[]; onBounds?: (bbox: string) => void; onView?: (lat: number, lng: number, zoom: number) => void; selectedId?: string | null; onSelect?: (id: string) => void; pick?: { lat: number | null; lng: number | null; onPick: (lat: number, lng: number) => void }; className?: string; center?: [number, number]; zoom?: number }

export default function MapView({ items = [], onBounds, onView, selectedId, onSelect, pick, className = '', center = [30.05, 31.3], zoom = 10 }: MapViewProps) {
  const { t, pick: pk, fmt, locale } = useI18n();
  // A pin has room for a short price, not for six digits: millions carry up to two decimals. The
  // whole-number fmt() used to round that decimal away, so 14.5M was pinned "15M" and 1.75M "2M".
  const pinMoney = useMemo(() => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 2 }), [locale]);
  // A pin has room for a short price: millions keep up to two decimals, hundreds of thousands collapse to
  // "950K" instead of spelling out six digits beside a pin that reads "14.5M".
  const pinThousands = useMemo(() => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 0 }), [locale]);
  const pinLabel = (price: number) => (price >= 1e6 ? `${pinMoney.format(price / 1e6)}M` : price >= 1e5 ? `${pinThousands.format(price / 1e3)}K` : fmt(price));
  const el = useRef<HTMLDivElement>(null); const map = useRef<L.Map | null>(null); const layer = useRef<L.LayerGroup | null>(null); const pin = useRef<L.Marker | null>(null);
  const [tileErr, setTileErr] = useState(false);
  const cb = useRef({ onBounds, onSelect, pick, onView }); cb.current = { onBounds, onSelect, pick, onView };
  useEffect(() => {
    if (!el.current || map.current) return;
    // Leaflet's default zoom buttons are titled "Zoom in" / "Zoom out" in English, so the Arabic map
    // announced English buttons over Arabic labels. The control takes the titles from the page copy.
    const m = L.map(el.current, { center, zoom, zoomControl: false, attributionControl: true });
    L.control.zoom({ zoomInTitle: t('map.zoomIn'), zoomOutTitle: t('map.zoomOut') }).addTo(m);
    const tl = L.tileLayer(TILES, { maxZoom: 19, subdomains: 'abc', keepBuffer: 1, updateWhenIdle: true, attribution: TILE_ATTRIBUTION }).addTo(m);
    let errs = 0; tl.on('tileerror', () => { if (++errs > 3) setTileErr(true); }); tl.on('tileload', () => { errs = 0; setTileErr(false); });
    layer.current = L.layerGroup().addTo(m); map.current = m;
    // The viewport itself, so the page can put it in the address: a map you cannot come back to (or
    // send to anyone) is a map you have to find your place on again.
    const emit = () => {
      const b = m.getBounds(); cb.current.onBounds?.(`${b.getWest().toFixed(5)},${b.getSouth().toFixed(5)},${b.getEast().toFixed(5)},${b.getNorth().toFixed(5)}`);
      const c = m.getCenter(); cb.current.onView?.(+c.lat.toFixed(4), +c.lng.toFixed(4), m.getZoom());
    };
    m.on('moveend', emit); if (cb.current.onBounds) emit();
    m.on('click', (e: L.LeafletMouseEvent) => cb.current.pick?.onPick(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)));
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const g = layer.current; if (!g) return; g.clearLayers();
    for (const p of items) {
      if (p.lat == null || p.lng == null) continue;
      const sel = p.id === selectedId;
      const icon = L.divIcon({ className: '', html: `<div style="display:inline-block;background:${sel ? '#10233B' : '#1D68DE'};color:#F4F8FC;font:600 12px var(--font-sans),sans-serif;padding:5px 9px;border:2px solid #F4F8FC;box-shadow:0 0 0 1px #10233B;white-space:nowrap;transform:translate(-50%,-100%)">${pinLabel(p.price)}</div>`, iconSize: [0, 0] });
      L.marker([p.lat, p.lng], { icon, title: pk(p.title.en, p.title.ar), keyboard: true, zIndexOffset: sel ? 1000 : 0 }).on('click', () => cb.current.onSelect?.(p.id)).addTo(g);
    }
  }, [items, selectedId, pk, fmt, locale]);
  useEffect(() => {
    const m = map.current; if (!m || !pick) return;
    if (pick.lat != null && pick.lng != null) { const ll: [number, number] = [pick.lat, pick.lng]; if (!pin.current) pin.current = L.marker(ll, { title: t('form.location'), icon: L.divIcon({ className: '', html: '<div class="dv-pin"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(m); else pin.current.setLatLng(ll); if (!m.getBounds().contains(ll)) m.setView(ll, Math.max(m.getZoom(), 13)); }
  }, [pick, pick?.lat, pick?.lng]);
  useEffect(() => { const m = map.current; const p = items.find((x) => x.id === selectedId); if (m && p?.lat != null && p.lng != null && !m.getBounds().contains([p.lat, p.lng])) m.panTo([p.lat, p.lng]); }, [selectedId, items]);
  return (
    <div className={`relative ${className}`}>
      <div ref={el} className="absolute inset-0" role="region" aria-label={t('map.title')} data-testid="map" />
      {tileErr && <div role="alert" className="absolute bottom-3 start-3 z-[500] bg-ink text-paper text-xs px-3 py-2">{t('map.error')}</div>}
    </div>
  );
}
