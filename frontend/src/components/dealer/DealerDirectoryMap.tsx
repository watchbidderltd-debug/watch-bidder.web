'use client';

// Isolation boundary: everything Leaflet-specific lives in this one file. The
// only prop is a plain `DirectoryDealer[]` — the page imports no Leaflet types —
// so a later swap to Google Maps is a single-file rewrite. Loaded client-only
// (dynamic import, ssr:false) because Leaflet touches `window`.

import { useEffect } from 'react';
import Link from 'next/link';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, Store, ArrowRight } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import type { DirectoryDealer } from '@/lib/directory';

// UK-wide default view — first paint and whenever no dealers match. When we
// extend internationally, only this default (and the data) changes.
const UK_CENTER: [number, number] = [54.5, -2.5];
const UK_ZOOM = 6;

// Self-contained brand pin. Inline SVG sidesteps Leaflet's default marker asset
// paths (which break under the bundler) and needs no external image.
const PIN_SVG = (fill: string) =>
  `<svg width="100%" height="100%" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.373 0 0 5.373 0 12c0 8.4 10.05 18.6 11.3 19.83a1 1 0 0 0 1.4 0C13.95 30.6 24 20.4 24 12 24 5.373 18.627 0 12 0z" fill="${fill}" stroke="#fff" stroke-width="1"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>`;

const pinIcon = L.divIcon({
  className: '',
  html: PIN_SVG('#2984FF'),
  iconSize: [28, 36],
  iconAnchor: [14, 36],
  popupAnchor: [0, -34],
});

// Distinct, slightly larger orange pin for the viewing dealer ("you are here").
const selfPinIcon = L.divIcon({
  className: '',
  html: PIN_SVG('#E8772E'),
  iconSize: [34, 44],
  iconAnchor: [17, 44],
  popupAnchor: [0, -40],
});

// Frames the viewport to the current (possibly filtered) dealer set; falls back
// to the UK-wide view when nothing matches.
function FitBounds({ dealers }: { dealers: DirectoryDealer[] }) {
  const map = useMap();
  useEffect(() => {
    if (dealers.length === 0) {
      map.setView(UK_CENTER, UK_ZOOM);
      return;
    }
    const bounds = L.latLngBounds(
      dealers.map((d) => [d.latitude, d.longitude] as [number, number]),
    );
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
  }, [dealers, map]);
  return null;
}

export default function DealerDirectoryMap({
  dealers,
  className,
}: {
  dealers: DirectoryDealer[];
  className?: string;
}) {
  return (
    <MapContainer
      center={UK_CENTER}
      zoom={UK_ZOOM}
      scrollWheelZoom
      className={className}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds dealers={dealers} />
      {dealers.map((d) => (
        <Marker
          key={d.dealerId}
          position={[d.latitude, d.longitude]}
          icon={d.isSelf ? selfPinIcon : pinIcon}
        >
          <Popup>
            <div className="font-montserrat min-w-40">
              <p className="text-sm font-bold text-black leading-tight">
                {d.dealerName}
              </p>
              {d.dealerLocation && (
                <p className="mt-0.5 flex items-start gap-1 text-xs text-neutral-5">
                  <MapPin size={12} className="shrink-0 mt-0.5" />{' '}
                  {d.dealerLocation}
                </p>
              )}
              {d.isSelf ? (
                <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent-orange">
                  <MapPin size={12} /> You are here
                </p>
              ) : (
                <Link
                  href={`/dealer/inventory/browse?dealer=${d.dealerId}`}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <Store size={12} /> View storefront <ArrowRight size={12} />
                </Link>
              )}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
