/// <reference types="google.maps" />
import { useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Bike,
  Compass,
  ExternalLink,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Booking, DeliveryPartner, Language } from '../types';
import { HYDERABAD_CENTER, TRANSLATIONS } from '../data/sspartData';
import { db, SSPART_PARTNERS_COLLECTION } from '../firebase';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPinUrl,
  calculateDistanceKm,
  resolveHyderabadCoords,
} from '../utils/geo';

interface CustomerTrackingModalProps {
  booking: Booking | null;
  lang: Language;
  onClose: () => void;
}

function TrackingCameraFollower({
  riderCoord,
  pickupCoord,
  dropCoord,
}: {
  riderCoord: { lat: number; lng: number } | null;
  pickupCoord: { lat: number; lng: number };
  dropCoord: { lat: number; lng: number };
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps) return;
    const bounds = new google.maps.LatLngBounds();
    bounds.extend(pickupCoord);
    bounds.extend(dropCoord);
    if (riderCoord) {
      bounds.extend(riderCoord);
    }
    map.fitBounds(bounds, 48);
  }, [map, riderCoord, pickupCoord, dropCoord]);

  return null;
}

export function CustomerTrackingModal({
  booking,
  lang,
  onClose,
}: CustomerTrackingModalProps) {
  const t = TRANSLATIONS[lang];
  const apiStatus = useApiLoadingStatus();
  const [livePartner, setLivePartner] = useState<DeliveryPartner | null>(null);

  useEffect(() => {
    if (!booking?.acceptedByUid) {
      setLivePartner(null);
      return;
    }

    const partnerRef = doc(db, SSPART_PARTNERS_COLLECTION, booking.acceptedByUid);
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
          bikeNumber: typeof data.bikeNumber === 'string' ? data.bikeNumber : '',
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
    if (!booking) return HYDERABAD_CENTER;
    if (typeof booking.pickupLat === 'number' && typeof booking.pickupLng === 'number') {
      return { lat: booking.pickupLat, lng: booking.pickupLng };
    }
    return resolveHyderabadCoords(booking.pickupLocality || booking.address);
  }, [booking]);

  const dropCoord = useMemo(() => {
    if (!booking) return HYDERABAD_CENTER;
    if (typeof booking.dropLat === 'number' && typeof booking.dropLng === 'number') {
      return { lat: booking.dropLat, lng: booking.dropLng };
    }
    return resolveHyderabadCoords(booking.dropLocality || booking.address);
  }, [booking]);

  if (!booking) return null;

  const riderCoord =
    typeof livePartner?.lat === 'number' && typeof livePartner?.lng === 'number'
      ? { lat: livePartner.lat, lng: livePartner.lng }
      : null;

  const riderDistanceToPickupKm = riderCoord
    ? calculateDistanceKm(
        riderCoord.lat,
        riderCoord.lng,
        pickupCoord.lat,
        pickupCoord.lng
      )
    : null;

  const riderName = livePartner?.name || booking.acceptedByName || 'S Spot Rider';
  const partnerId = livePartner?.partnerId || booking.acceptedByPartnerId || 'SSP-RIDER';
  const bikeNumber =
    livePartner?.bikeNumber || booking.acceptedByBikeNumber || '—';
  const riderPhone = livePartner?.phone || booking.acceptedByPhone || '';

  const liveMapExternalUrl = riderCoord
    ? buildGoogleMapsDirectionsUrl(riderCoord, pickupCoord)
    : buildGoogleMapsPinUrl(pickupCoord.lat, pickupCoord.lng);

  const hasApiError =
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-tracking-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="px-5 py-4 bg-emerald-700 text-white flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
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
              <p className="text-xs text-emerald-100 mt-0.5">{t.trackingModalSub}</p>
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

          {/* Live Map showing moving rider marker */}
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

            <div className="w-full h-56 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative">
              {hasApiError ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                  <Compass className="w-7 h-7 text-slate-400 mb-1.5" />
                  <p className="text-xs font-semibold text-slate-700">
                    {t.mapsUnavailable}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {booking.pickupLocality || booking.address}
                  </p>
                </div>
              ) : (
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  defaultCenter={riderCoord || pickupCoord}
                  defaultZoom={13}
                  gestureHandling="greedy"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  style={{ width: '100%', height: '100%' }}
                >
                  <TrackingCameraFollower
                    riderCoord={riderCoord}
                    pickupCoord={pickupCoord}
                    dropCoord={dropCoord}
                  />

                  <AdvancedMarker
                    position={pickupCoord}
                    title={t.pickupPointLabel}
                  >
                    <div className="w-5 h-5 rounded-full bg-blue-600 border-2 border-white shadow-md ring-4 ring-blue-500/30" />
                  </AdvancedMarker>

                  <AdvancedMarker position={dropCoord} title={t.dropPointLabel}>
                    <div className="w-5 h-5 rounded-full bg-red-600 border-2 border-white shadow-md ring-4 ring-red-500/30" />
                  </AdvancedMarker>

                  {riderCoord && (
                    <AdvancedMarker position={riderCoord} title={riderName}>
                      <div className="w-9 h-9 rounded-full bg-orange-600 text-white border-2 border-white shadow-lg flex items-center justify-center ring-4 ring-orange-500/30">
                        <Bike className="w-5 h-5" aria-hidden="true" />
                      </div>
                    </AdvancedMarker>
                  )}
                </GoogleMap>
              )}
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
