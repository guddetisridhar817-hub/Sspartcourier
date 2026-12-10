import { useEffect, useMemo, useRef } from 'react';
import { ExternalLink, LocateFixed, Navigation } from 'lucide-react';
import { HYDERABAD_CENTER, PARTNER_TRANSLATIONS } from '../data/sspartData';
import type { CourierDispatchOrder, Language } from '../types';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPinUrl,
  resolveHyderabadCoords,
} from '../utils/geo';

interface LeafletMapLike {
  remove: () => void;
  setView: (center: [number, number], zoom: number) => void;
  fitBounds: (
    bounds: Array<[number, number]>,
    options?: { padding?: [number, number]; maxZoom?: number }
  ) => void;
}

interface PartnerLiveHeroMapProps {
  lang: Language;
  riderCoords: { lat: number; lng: number } | null;
  activeOrder?: CourierDispatchOrder | null;
  activeCustomerAddress?: string;
  isPickedUp?: boolean;
  onRequestGps?: () => void;
  heightClassName?: string;
}

export function PartnerLiveHeroMap({
  lang,
  riderCoords,
  activeOrder = null,
  activeCustomerAddress,
  isPickedUp = false,
  onRequestGps,
  heightClassName = 'h-72 sm:h-80',
}: PartnerLiveHeroMapProps) {
  const t = PARTNER_TRANSLATIONS[lang];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMapLike | null>(null);

  const centerCoords = riderCoords ?? HYDERABAD_CENTER;

  const orderRoute = useMemo(() => {
    if (!activeOrder) return null;
    const pickupCoords =
      typeof activeOrder.pickupLat === 'number' &&
      typeof activeOrder.pickupLng === 'number'
        ? { lat: activeOrder.pickupLat, lng: activeOrder.pickupLng }
        : resolveHyderabadCoords(activeOrder.pickupLocality);
    const dropCoords =
      typeof activeOrder.dropLat === 'number' &&
      typeof activeOrder.dropLng === 'number'
        ? { lat: activeOrder.dropLat, lng: activeOrder.dropLng }
        : resolveHyderabadCoords(activeOrder.dropLocality);
    return {
      pickupCoords,
      dropCoords,
      pickupLocality: activeOrder.pickupLocality,
      dropLocality: activeOrder.dropLocality,
      orderNumber: activeOrder.orderNumber,
    };
  }, [activeOrder]);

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

    if (orderRoute) {
      const points: Array<[number, number]> = [
        [orderRoute.pickupCoords.lat, orderRoute.pickupCoords.lng],
        [orderRoute.dropCoords.lat, orderRoute.dropCoords.lng],
      ];

      if (riderCoords) {
        points.unshift([riderCoords.lat, riderCoords.lng]);
        L.polyline(
          [
            [riderCoords.lat, riderCoords.lng],
            [orderRoute.pickupCoords.lat, orderRoute.pickupCoords.lng],
          ],
          { color: '#38bdf8', weight: 3, dashArray: '6 6' }
        ).addTo(map);

        L.circleMarker([riderCoords.lat, riderCoords.lng], {
          radius: 9,
          color: '#ffffff',
          weight: 2.5,
          fillColor: '#1D6FB8',
          fillOpacity: 1,
        })
          .addTo(map)
          .bindTooltip(lang === 'te' ? 'మీరు (Rider GPS)' : 'Rider (Live GPS)');
      }

      L.polyline(
        [
          [orderRoute.pickupCoords.lat, orderRoute.pickupCoords.lng],
          [orderRoute.dropCoords.lat, orderRoute.dropCoords.lng],
        ],
        { color: '#EA580C', weight: 4 }
      ).addTo(map);

      L.circleMarker(
        [orderRoute.pickupCoords.lat, orderRoute.pickupCoords.lng],
        {
          radius: 8,
          color: '#ffffff',
          weight: 2,
          fillColor: '#059669',
          fillOpacity: 1,
        }
      )
        .addTo(map)
        .bindTooltip(
          `${lang === 'te' ? 'పికప్' : 'Pickup'}: ${orderRoute.pickupLocality}`
        );

      L.circleMarker([orderRoute.dropCoords.lat, orderRoute.dropCoords.lng], {
        radius: 9,
        color: '#ffffff',
        weight: 2,
        fillColor: '#DC2626',
        fillOpacity: 1,
      })
        .addTo(map)
        .bindTooltip(
          `${lang === 'te' ? 'డ్రాప్' : 'Drop'}: ${orderRoute.dropLocality}`
        );

      map.fitBounds(points, { padding: [36, 48], maxZoom: 14 });
    } else {
      map.setView([centerCoords.lat, centerCoords.lng], riderCoords ? 15 : 12);

      // Soft outer halo around rider/city pin
      L.circleMarker([centerCoords.lat, centerCoords.lng], {
        radius: 18,
        color: '#38bdf8',
        weight: 1.5,
        fillColor: '#1D6FB8',
        fillOpacity: 0.2,
      }).addTo(map);

      L.circleMarker([centerCoords.lat, centerCoords.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2.5,
        fillColor: riderCoords ? '#1D6FB8' : '#EA580C',
        fillOpacity: 1,
      })
        .addTo(map)
        .bindTooltip(
          riderCoords
            ? lang === 'te'
              ? 'మీ లైవ్ GPS లొకేషన్'
              : 'Your Live GPS Location'
            : lang === 'te'
            ? 'హైదరాబాద్ డిస్పాచ్ సెంటర్'
            : 'Hyderabad Dispatch Hub'
        );
    }

    mapRef.current = map;

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [
    centerCoords.lat,
    centerCoords.lng,
    riderCoords?.lat,
    riderCoords?.lng,
    orderRoute,
    lang,
  ]);

  // Google Maps Navigation Link:
  // - When an active or incoming order is present: Turn-by-Turn Google Maps Directions directly to Pickup first, then Drop once picked up
  // - When no booking is selected yet: Google Maps centered on the rider's current GPS location
  const googleMapsUrl = useMemo(() => {
    if (activeOrder && orderRoute) {
      const hasDropCoords =
        typeof activeOrder.dropLat === 'number' &&
        typeof activeOrder.dropLng === 'number';
      const hasPickupCoords =
        typeof activeOrder.pickupLat === 'number' &&
        typeof activeOrder.pickupLng === 'number';

      const pickupTarget = hasPickupCoords
        ? orderRoute.pickupCoords
        : activeOrder.pickupAddress?.trim()
        ? `${activeOrder.pickupAddress.trim()}, Hyderabad`
        : `${activeOrder.pickupLocality}, Hyderabad`;

      const dropTarget = hasDropCoords
        ? orderRoute.dropCoords
        : activeOrder.dropAddress?.trim()
        ? `${activeOrder.dropAddress.trim()}, Hyderabad`
        : activeCustomerAddress?.trim()
        ? `${activeCustomerAddress.trim()}, Hyderabad`
        : `${activeOrder.dropLocality}, Hyderabad`;

      const destination = isPickedUp ? dropTarget : pickupTarget;

      return buildGoogleMapsDirectionsUrl(riderCoords, destination);
    }

    return buildGoogleMapsPinUrl(centerCoords.lat, centerCoords.lng);
  }, [
    activeOrder,
    orderRoute,
    isPickedUp,
    activeCustomerAddress,
    riderCoords,
    centerCoords.lat,
    centerCoords.lng,
  ]);

  return (
    <div
      className={`relative w-full ${heightClassName} rounded-2xl overflow-hidden border border-white/15 bg-slate-900 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]`}
    >
      {/* Interactive Leaflet Map */}
      <div ref={containerRef} className="w-full h-full z-10" />

      {/* Top Overlay: Live Order / GPS Label + My GPS Re-center Button */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-[450] flex items-center justify-between gap-2">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-slate-950/85 backdrop-blur-md border border-white/15 px-3 py-1.5 text-[11px] font-bold text-white shadow-md max-w-[75%] truncate">
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full shrink-0 ${
              orderRoute
                ? 'bg-[#fb923c]'
                : riderCoords
                ? 'bg-emerald-400'
                : 'bg-sky-400'
            }`}
          />
          <span className="truncate">
            {orderRoute
              ? `#ORD-${orderRoute.orderNumber} · ${orderRoute.pickupLocality} → ${orderRoute.dropLocality}`
              : riderCoords
              ? lang === 'te'
                ? t.liveMapGpsActiveLabel
                : 'Hyderabad · Live Map (GPS)'
              : lang === 'te'
              ? 'హైదరాబాద్ · లైవ్ మ్యాప్'
              : 'Hyderabad · Live Map'}
          </span>
        </div>

        {onRequestGps && (
          <button
            type="button"
            onClick={onRequestGps}
            title={t.liveMapCenterBtnLabel}
            className="pointer-events-auto min-h-[34px] px-2.5 rounded-full bg-slate-950/85 hover:bg-slate-900 active:scale-95 backdrop-blur-md border border-white/20 text-[11px] font-bold text-white inline-flex items-center gap-1 shadow-md transition-all cursor-pointer shrink-0"
          >
            <LocateFixed className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="hidden sm:inline">{t.liveMapCenterBtnLabel}</span>
          </button>
        )}
      </div>

      {/* Bottom Overlay: Bold Prominent RED Google Maps Navigation Button */}
      <div className="absolute bottom-3 left-3 right-3 z-[450]">
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#b91c1c] active:scale-[0.985] text-white font-extrabold text-xs sm:text-sm shadow-[0_12px_28px_-6px_rgba(220,38,38,0.75)] ring-1 ring-white/25 transition-all duration-150 inline-flex items-center justify-center gap-2"
        >
          <Navigation className="w-4 h-4 shrink-0" />
          <span className="truncate">{t.startNavigationBtn}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-90" />
        </a>
      </div>
    </div>
  );
}
