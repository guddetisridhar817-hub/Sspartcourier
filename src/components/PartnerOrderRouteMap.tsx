import { useEffect, useRef } from 'react';
import { ExternalLink } from 'lucide-react';
import type { Language } from '../types';
import {
  buildGoogleMapsDirectionsUrl,
  resolveHyderabadCoords,
} from '../utils/geo';

interface LeafletMapLike {
  remove: () => void;
  fitBounds: (
    bounds: Array<[number, number]>,
    options?: { padding?: [number, number]; maxZoom?: number }
  ) => void;
}

interface PartnerOrderRouteMapProps {
  lang: Language;
  pickupLocality: string;
  dropLocality: string;
  pickupLat?: number;
  pickupLng?: number;
  dropLat?: number;
  dropLng?: number;
  riderCoords: { lat: number; lng: number } | null;
}

export function PartnerOrderRouteMap({
  lang,
  pickupLocality,
  dropLocality,
  pickupLat,
  pickupLng,
  dropLat,
  dropLng,
  riderCoords,
}: PartnerOrderRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMapLike | null>(null);

  const pickup =
    typeof pickupLat === 'number' && typeof pickupLng === 'number'
      ? { lat: pickupLat, lng: pickupLng }
      : resolveHyderabadCoords(pickupLocality);

  const drop =
    typeof dropLat === 'number' && typeof dropLng === 'number'
      ? { lat: dropLat, lng: dropLng }
      : resolveHyderabadCoords(dropLocality);

  useEffect(() => {
    const container = containerRef.current;
    const L = (
      window as Window & {
        L?: {
          map: (el: HTMLElement, opts?: Record<string, unknown>) => LeafletMapLike;
          tileLayer: (
            url: string,
            opts?: Record<string, unknown>
          ) => { addTo: (map: LeafletMapLike) => void };
          circleMarker: (
            latlng: [number, number],
            opts?: Record<string, unknown>
          ) => {
            addTo: (map: LeafletMapLike) => {
              bindTooltip: (text: string) => void;
            };
          };
          polyline: (
            pts: Array<[number, number]>,
            opts?: Record<string, unknown>
          ) => { addTo: (map: LeafletMapLike) => void };
        };
      }
    ).L;

    if (!container || !L) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(container, {
      zoomControl: true,
      attributionControl: false,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
    }).addTo(map);

    const points: Array<[number, number]> = [
      [pickup.lat, pickup.lng],
      [drop.lat, drop.lng],
    ];

    if (riderCoords) {
      points.unshift([riderCoords.lat, riderCoords.lng]);
      L.polyline(
        [
          [riderCoords.lat, riderCoords.lng],
          [pickup.lat, pickup.lng],
        ],
        { color: '#1D6FB8', weight: 3, dashArray: '6 6' }
      ).addTo(map);

      L.circleMarker([riderCoords.lat, riderCoords.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: '#1D6FB8',
        fillOpacity: 1,
      })
        .addTo(map)
        .bindTooltip(lang === 'te' ? 'మీరు (Rider)' : 'Rider');
    }

    L.polyline(
      [
        [pickup.lat, pickup.lng],
        [drop.lat, drop.lng],
      ],
      { color: '#EA580C', weight: 4 }
    ).addTo(map);

    L.circleMarker([pickup.lat, pickup.lng], {
      radius: 8,
      color: '#ffffff',
      weight: 2,
      fillColor: '#059669',
      fillOpacity: 1,
    })
      .addTo(map)
      .bindTooltip(`${lang === 'te' ? 'పికప్' : 'Pickup'}: ${pickupLocality}`);

    L.circleMarker([drop.lat, drop.lng], {
      radius: 8,
      color: '#ffffff',
      weight: 2,
      fillColor: '#EA580C',
      fillOpacity: 1,
    })
      .addTo(map)
      .bindTooltip(`${lang === 'te' ? 'డ్రాప్' : 'Drop'}: ${dropLocality}`);

    map.fitBounds(points, { padding: [28, 28], maxZoom: 14 });
    mapRef.current = map;

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [
    pickup.lat,
    pickup.lng,
    drop.lat,
    drop.lng,
    riderCoords?.lat,
    riderCoords?.lng,
    pickupLocality,
    dropLocality,
    lang,
  ]);

  const gmapsUrl = buildGoogleMapsDirectionsUrl(
    riderCoords ?? pickup,
    drop,
    [pickup]
  );

  return (
    <div className="space-y-2">
      <div className="h-44 w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
        <div ref={containerRef} className="w-full h-full z-10" />
      </div>
      <a
        href={gmapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
      >
        <span>
          {lang === 'te'
            ? 'Google Maps నావిగేషన్ తెరవండి'
            : 'Navigate in Google Maps'}
        </span>
        <ExternalLink className="w-3.5 h-3.5" />
      </a>
    </div>
  );
}
