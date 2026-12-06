import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Bike,
  ExternalLink,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Booking, DeliveryPartner, Language } from '../types';
import { TRANSLATIONS } from '../data/sspartData';
import { db, SSPART_PARTNERS_COLLECTION } from '../firebase';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPinUrl,
  calculateDistanceKm,
  resolveHyderabadCoords,
} from '../utils/geo';

const TRACKING_DEFAULT_CENTER = { lat: 17.3457, lng: 78.5522 };

interface CustomerTrackingModalProps {
  booking: Booking | null;
  lang: Language;
  onClose: () => void;
}

function createPinIcon(color: 'blue' | 'red'): L.DivIcon {
  const bg = color === 'blue' ? '#2563EB' : '#DC2626';
  const ring =
    color === 'blue' ? 'rgba(37,99,235,0.28)' : 'rgba(220,38,38,0.28)';
  return L.divIcon({
    className: 'sspart-tracking-pin',
    html: `<div style="width:20px;height:20px;border-radius:9999px;background:${bg};border:3px solid #ffffff;box-shadow:0 0 0 5px ${ring},0 3px 8px rgba(15,23,42,0.35);"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

function createRiderIcon(): L.DivIcon {
  return L.divIcon({
    className: 'sspart-tracking-rider',
    html: `<div style="width:36px;height:36px;border-radius:9999px;background:#EA580C;color:#ffffff;border:2px solid #ffffff;box-shadow:0 0 0 5px rgba(234,88,12,0.28),0 4px 12px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

export function CustomerTrackingModal({
  booking,
  lang,
  onClose,
}: CustomerTrackingModalProps) {
  const t = TRANSLATIONS[lang];
  const [livePartner, setLivePartner] = useState<DeliveryPartner | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pickupMarkerRef = useRef<L.Marker | null>(null);
  const dropMarkerRef = useRef<L.Marker | null>(null);
  const riderMarkerRef = useRef<L.Marker | null>(null);
  const lineRef = useRef<L.Polyline | null>(null);

  useEffect(() => {
    if (!booking?.acceptedByUid) {
      setLivePartner(null);
      return;
    }

    const partnerRef = doc(
      db,
      SSPART_PARTNERS_COLLECTION,
      booking.acceptedByUid
    );
    const unsubscribe = onSnapshot(
      partnerRef,
      (snap) => {
        if (!snap.exists()) {
          setLivePartner(null);
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        setLivePartner({
          uid: typeof data.uid === 'string' ? data.uid : snap.id,
          partnerId: typeof data.partnerId === 'string' ? data.partnerId : '',
          name: typeof data.name === 'string' ? data.name : '',
          phone: typeof data.phone === 'string' ? data.phone : '',
          area: typeof data.area === 'string' ? data.area : '',
          bikeNumber:
            typeof data.bikeNumber === 'string' ? data.bikeNumber : '',
          status:
            data.status === 'approved' || data.status === 'active'
              ? 'approved'
              : data.status === 'rejected'
                ? 'rejected'
                : 'pending',
          isOnline: data.isOnline === true,
          lat: typeof data.lat === 'number' ? data.lat : undefined,
          lng: typeof data.lng === 'number' ? data.lng : undefined,
        });
      },
      () => {
        // Keep displaying booking-level rider info if live doc read transiently fails
      }
    );

    return () => unsubscribe();
  }, [booking?.acceptedByUid]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (booking) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [booking, onClose]);

  const pickupCoord = useMemo(() => {
    if (!booking) return TRACKING_DEFAULT_CENTER;
    if (
      typeof booking.pickupLat === 'number' &&
      typeof booking.pickupLng === 'number'
    ) {
      return { lat: booking.pickupLat, lng: booking.pickupLng };
    }
    return resolveHyderabadCoords(booking.pickupLocality || booking.address);
  }, [booking]);

  const dropCoord = useMemo(() => {
    if (!booking) return TRACKING_DEFAULT_CENTER;
    if (
      typeof booking.dropLat === 'number' &&
      typeof booking.dropLng === 'number'
    ) {
      return { lat: booking.dropLat, lng: booking.dropLng };
    }
    return resolveHyderabadCoords(booking.dropLocality || booking.address);
  }, [booking]);

  const riderCoord = useMemo(
    () =>
      typeof livePartner?.lat === 'number' &&
      typeof livePartner?.lng === 'number'
        ? { lat: livePartner.lat, lng: livePartner.lng }
        : null,
    [livePartner?.lat, livePartner?.lng]
  );

  // Initialize Leaflet tracking map once per booking modal open
  const bookingKey = booking?.docId || (booking ? String(booking.id) : '');
  useEffect(() => {
    if (!bookingKey) return;
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const initialCenter = pickupCoord || TRACKING_DEFAULT_CENTER;
    const map = L.map(container, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    const invalidate = () => {
      map.invalidateSize();
    };
    const resizeObserver = new ResizeObserver(invalidate);
    resizeObserver.observe(container);
    const t1 = window.setTimeout(invalidate, 60);
    const t2 = window.setTimeout(invalidate, 240);
    const t3 = window.setTimeout(invalidate, 550);

    return () => {
      resizeObserver.disconnect();
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      map.remove();
      mapRef.current = null;
      pickupMarkerRef.current = null;
      dropMarkerRef.current = null;
      riderMarkerRef.current = null;
      lineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingKey]);

  // Sync markers and fit bounds as rider moves
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !booking) return;

    if (!pickupMarkerRef.current) {
      pickupMarkerRef.current = L.marker([pickupCoord.lat, pickupCoord.lng], {
        icon: createPinIcon('blue'),
      }).addTo(map);
    } else {
      pickupMarkerRef.current.setLatLng([pickupCoord.lat, pickupCoord.lng]);
    }

    if (!dropMarkerRef.current) {
      dropMarkerRef.current = L.marker([dropCoord.lat, dropCoord.lng], {
        icon: createPinIcon('red'),
      }).addTo(map);
    } else {
      dropMarkerRef.current.setLatLng([dropCoord.lat, dropCoord.lng]);
    }

    if (riderCoord) {
      if (!riderMarkerRef.current) {
        riderMarkerRef.current = L.marker([riderCoord.lat, riderCoord.lng], {
          icon: createRiderIcon(),
          zIndexOffset: 500,
        }).addTo(map);
      } else {
        riderMarkerRef.current.setLatLng([riderCoord.lat, riderCoord.lng]);
      }
    } else if (riderMarkerRef.current) {
      riderMarkerRef.current.remove();
      riderMarkerRef.current = null;
    }

    if (lineRef.current) {
      lineRef.current.remove();
      lineRef.current = null;
    }

    const points: L.LatLngExpression[] = [
      ...(riderCoord
        ? [[riderCoord.lat, riderCoord.lng] as L.LatLngExpression]
        : []),
      [pickupCoord.lat, pickupCoord.lng],
      [dropCoord.lat, dropCoord.lng],
    ];
    lineRef.current = L.polyline(points, {
      color: '#1D6FB8',
      weight: 4,
      opacity: 0.85,
      dashArray: '6 6',
    }).addTo(map);

    map.invalidateSize();
    const bounds = L.latLngBounds(points);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    }
  }, [booking, pickupCoord, dropCoord, riderCoord]);

  if (!booking) return null;

  const riderDistanceToPickupKm = riderCoord
    ? calculateDistanceKm(
        riderCoord.lat,
        riderCoord.lng,
        pickupCoord.lat,
        pickupCoord.lng
      )
    : null;

  const riderName = livePartner?.name || booking.acceptedByName || 'S Spot Rider';
  const partnerId =
    livePartner?.partnerId || booking.acceptedByPartnerId || 'SSP-RIDER';
  const bikeNumber =
    livePartner?.bikeNumber || booking.acceptedByBikeNumber || '—';
  const riderPhone = livePartner?.phone || booking.acceptedByPhone || '';

  const liveMapExternalUrl = riderCoord
    ? buildGoogleMapsDirectionsUrl(riderCoord, pickupCoord)
    : buildGoogleMapsPinUrl(pickupCoord.lat, pickupCoord.lng);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-tracking-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-[0_24px_60px_-15px_rgba(15,23,42,0.4)] border border-slate-200/90 max-h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#059669] to-emerald-700 text-white flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shrink-0">
              <Bike className="w-6 h-6 text-white" />
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-lime-300 animate-pulse" />
                {t.trackingRiderOnWayBadge}
              </span>
              <h2
                id="customer-tracking-modal-title"
                className="text-base sm:text-lg font-bold tracking-tight mt-1 truncate"
              >
                {t.trackingModalTitle} (#SSP-{booking.id})
              </h2>
              <p className="text-xs text-emerald-100 mt-0.5">
                {t.trackingModalSub}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancelBtn}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* Rider Identity + 4-digit Pickup OTP */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {t.partnerAssignedLabel}
                  </p>
                  <p className="text-base font-extrabold text-slate-900">
                    {riderName}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-xs font-mono font-bold text-[#1D6FB8]">
                  {partnerId}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                  <span className="block text-[11px] text-slate-500">
                    {t.trackingBikeNumberLabel}
                  </span>
                  <span className="font-mono font-bold text-slate-900 uppercase">
                    {bikeNumber}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                  <span className="block text-[11px] text-slate-500">
                    {t.trackingDistanceAwayLabel}
                  </span>
                  <span className="font-mono font-bold text-emerald-700">
                    {riderDistanceToPickupKm !== null
                      ? `${riderDistanceToPickupKm} km`
                      : livePartner?.isOnline
                        ? 'GPS Active'
                        : 'Connecting...'}
                  </span>
                </div>
              </div>
            </div>

            {booking.pickupOtp ? (
              <div className="sm:col-span-5 p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 flex flex-col justify-center items-center text-center">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-900">
                  <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                  {t.trackingPickupOtpLabel}
                </span>
                <p className="mt-1 font-mono text-3xl font-black tracking-[0.25em] text-amber-950 pl-2">
                  {booking.pickupOtp}
                </p>
                <p className="mt-1 text-[11px] text-amber-900 leading-snug">
                  {t.trackingPickupOtpHint}
                </p>
              </div>
            ) : (
              <div className="sm:col-span-5 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col justify-center items-center text-center">
                <ShieldCheck className="w-6 h-6 text-emerald-700 mb-1" />
                <p className="text-xs font-bold text-emerald-900">
                  ₹{booking.estimatedAmount}
                </p>
                <p className="text-[11px] text-emerald-800 mt-0.5">
                  {booking.courierMode || 'SpotDelivery'}
                </p>
              </div>
            )}
          </div>

          {/* Live OpenStreetMap showing moving rider marker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-[#1D6FB8]" />
                <span>{t.trackingLiveMapTitle}</span>
              </h3>
              {!riderCoord && (
                <span className="text-[11px] text-amber-700 font-medium">
                  {t.trackingWaitingGpsNote}
                </span>
              )}
            </div>

            <div className="w-full h-56 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative isolate z-0">
              <div ref={mapContainerRef} className="w-full h-full" />
            </div>
          </div>

          {/* Route Summary */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs text-slate-700">
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                <strong>{t.partnerPickupLabel}:</strong>{' '}
                {booking.pickupLocality || booking.address}
              </span>
            </p>
            {booking.dropLocality && (
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>
                  <strong>{t.partnerDropLabel}:</strong> {booking.dropLocality}
                </span>
              </p>
            )}
          </div>

          {/* One-tap Call Rider & Open Live Map */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {riderPhone && (
              <a
                href={`tel:${riderPhone}`}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4" />
                <span>
                  {t.trackingCallRiderBtn} ({riderPhone})
                </span>
              </a>
            )}

            <a
              href={liveMapExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{t.trackingOpenLiveMapBtn}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
