import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowRight,
  LocateFixed,
  MapPin,
  Package,
  Search,
  X,
} from 'lucide-react';
import { CourierDeliveryMode, Language } from '../types';
import {
  calculateCourierFare,
  HYDERABAD_LOCALITIES,
  HYDERABAD_LOCALITY_COORDS,
  TRANSLATIONS,
} from '../data/sspartData';
import {
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
} from '../utils/geo';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

const LEAFLET_DEFAULT_CENTER: LatLngLiteral = { lat: 17.385, lng: 78.4867 };

export interface RouteSelection {
  pickupLabel: string;
  dropLabel: string;
  pickupCoord: LatLngLiteral;
  dropCoord: LatLngLiteral;
  distanceKm: number;
  durationMins: number | null;
  fareInr: number;
  courierMode: CourierDeliveryMode;
}

interface HyderabadRouteMapProps {
  lang: Language;
  onRouteChange?: (route: RouteSelection) => void;
  onLiveLocationUpdate?: (info: {
    address: string;
    lat: number;
    lng: number;
  }) => void;
  onBookCourierRoute: (route: RouteSelection) => void;
  onNotify?: (message: string) => void;
}

interface NominatimAddress {
  house_number?: string;
  house_name?: string;
  building?: string;
  amenity?: string;
  road?: string;
  pedestrian?: string;
  footway?: string;
  residential?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  hamlet?: string;
  locality?: string;
  city_district?: string;
  village?: string;
  town?: string;
  city?: string;
  state_district?: string;
  county?: string;
  state?: string;
  postcode?: string;
}

interface NominatimReverseResponse {
  display_name?: string;
  address?: NominatimAddress;
}

interface NominatimSearchItem {
  display_name: string;
  lat: string;
  lon: string;
  address?: NominatimAddress;
}

interface AddressSuggestionItem {
  label: string;
  coord: LatLngLiteral;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatNominatimAddress(data: {
  display_name?: string;
  address?: NominatimAddress;
}): string | null {
  const addr = data.address;
  if (addr) {
    const landmark = (addr.amenity || addr.building || addr.house_name || '').trim();
    const street = [
      addr.house_number,
      addr.road || addr.pedestrian || addr.footway || addr.residential,
    ]
      .filter(Boolean)
      .join(' ')
      .trim();
    const neighbourhood = (
      addr.neighbourhood ||
      addr.quarter ||
      addr.locality ||
      addr.hamlet ||
      ''
    ).trim();
    const area = (
      addr.suburb ||
      addr.city_district ||
      addr.village ||
      addr.town ||
      ''
    ).trim();
    const cityBase = (
      addr.city ||
      addr.town ||
      addr.village ||
      addr.state_district ||
      addr.county ||
      ''
    ).trim();
    const cityWithPin =
      cityBase && addr.postcode
        ? `${cityBase} ${addr.postcode}`
        : cityBase || (addr.postcode || '').trim();

    const parts: string[] = [];
    for (const candidate of [landmark, street, neighbourhood, area, cityWithPin]) {
      if (
        candidate &&
        !parts.some(
          (existing) => existing.toLowerCase() === candidate.toLowerCase()
        )
      ) {
        parts.push(candidate);
      }
    }

    if (parts.length > 0) {
      return parts.slice(0, 5).join(', ');
    }
  }

  if (data.display_name && data.display_name.trim()) {
    const cleaned = data.display_name
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s.toLowerCase() !== 'india');
    if (cleaned.length > 0) {
      return cleaned.slice(0, 4).join(', ');
    }
  }
  return null;
}

function findNearestLocalityLabel(pos: LatLngLiteral): string | null {
  let closestName: string | null = null;
  let closestKm = Infinity;
  for (const [locality, coord] of Object.entries(HYDERABAD_LOCALITY_COORDS)) {
    const dist = calculateDistanceKm(pos.lat, pos.lng, coord.lat, coord.lng);
    if (dist < closestKm) {
      closestKm = dist;
      closestName = locality;
    }
  }
  if (closestName && closestKm <= 5) {
    return `${closestName}, Hyderabad`;
  }
  return null;
}

function createPinIcon(color: 'blue' | 'red'): L.DivIcon {
  const bg = color === 'blue' ? '#2563EB' : '#DC2626';
  const ring =
    color === 'blue' ? 'rgba(37,99,235,0.28)' : 'rgba(220,38,38,0.28)';
  return L.divIcon({
    className: 'sspart-leaflet-pin',
    html: `<div style="width:20px;height:20px;border-radius:9999px;background:${bg};border:3px solid #ffffff;box-shadow:0 0 0 5px ${ring},0 3px 8px rgba(15,23,42,0.35);"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -12],
  });
}

function createRiderIcon(): L.DivIcon {
  return L.divIcon({
    className: 'sspart-leaflet-rider',
    html: `<div style="width:32px;height:32px;border-radius:9999px;background:#EA580C;color:#ffffff;border:2px solid #ffffff;box-shadow:0 4px 12px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

export function HyderabadRouteMap({
  lang,
  onRouteChange,
  onLiveLocationUpdate,
  onBookCourierRoute,
  onNotify,
}: HyderabadRouteMapProps) {
  const t = TRANSLATIONS[lang];

  const [directionMode, setDirectionMode] = useState<'sending' | 'receiving'>(
    'sending'
  );
  const [liveCoord, setLiveCoord] = useState<LatLngLiteral>(
    LEAFLET_DEFAULT_CENTER
  );
  const [liveLocationText, setLiveLocationText] = useState<string>('');
  const [hasCustomLiveText, setHasCustomLiveText] = useState<boolean>(false);
  const [gpsActive, setGpsActive] = useState<boolean>(false);
  const [locating, setLocating] = useState<boolean>(false);
  const [geoFallback, setGeoFallback] = useState<boolean>(false);
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(
    null
  );
  const [isRefiningGps, setIsRefiningGps] = useState<boolean>(false);
  const liveInputRef = useRef<HTMLInputElement | null>(null);
  const lastSelectedLiveLabelRef = useRef<string>('');
  const lastSelectedAddressLabelRef = useRef<string>('');
  const isSelectingLiveSuggestionRef = useRef<boolean>(false);
  const isSelectingAddressSuggestionRef = useRef<boolean>(false);

  const [counterpartCoord, setCounterpartCoord] =
    useState<LatLngLiteral | null>(null);
  const [counterpartLabel, setCounterpartLabel] = useState<string>('');
  const [addressInput, setAddressInput] = useState<string>('');
  const addressInputRef = useRef<HTMLInputElement | null>(null);

  const [suggestions, setSuggestions] = useState<AddressSuggestionItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [liveSuggestions, setLiveSuggestions] = useState<AddressSuggestionItem[]>([]);
  const [showLiveSuggestions, setShowLiveSuggestions] = useState(false);

  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [durationMins, setDurationMins] = useState<number | null>(null);
  const [routePath, setRoutePath] = useState<LatLngLiteral[]>([]);
  const [isComputing, setIsComputing] = useState<boolean>(false);
  const [isSearchingAddress, setIsSearchingAddress] = useState<boolean>(false);
  const [addressError, setAddressError] = useState<string | null>(null);

  const [isTracking, setIsTracking] = useState<boolean>(false);
  const [riderStepIdx, setRiderStepIdx] = useState<number>(0);
  const [mapTapTarget, setMapTapTarget] = useState<'pickup' | 'drop'>('pickup');

  // Leaflet map & layer refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pickupMarkerRef = useRef<L.Marker | null>(null);
  const dropMarkerRef = useRef<L.Marker | null>(null);
  const riderMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const mapClickHandlerRef = useRef<(latlng: L.LatLng) => void>(() => {});
  const pickupDragHandlerRef = useRef<(latlng: L.LatLng) => void>(() => {});
  const dropDragHandlerRef = useRef<(latlng: L.LatLng) => void>(() => {});
  const hasTriggeredInitialGpsRef = useRef<boolean>(false);
  const watchIdRef = useRef<number | null>(null);
  const watchTimeoutRef = useRef<number | null>(null);
  const gpsSafetyTimerRef = useRef<number | null>(null);
  const gpsRequestIdRef = useRef<number>(0);
  const bestAccuracyRef = useRef<number>(Infinity);
  const hasUserEditedLiveRef = useRef<boolean>(false);
  const lastGeocodedPosRef = useRef<LatLngLiteral | null>(null);
  const onLiveLocationUpdateRef = useRef(onLiveLocationUpdate);
  const onNotifyRef = useRef(onNotify);
  const directionModeRef = useRef(directionMode);
  const liveCoordRef = useRef<LatLngLiteral>(liveCoord);
  const gpsActiveRef = useRef<boolean>(gpsActive);

  useEffect(() => {
    onNotifyRef.current = onNotify;
  }, [onNotify]);

  useEffect(() => {
    liveCoordRef.current = liveCoord;
  }, [liveCoord]);

  useEffect(() => {
    gpsActiveRef.current = gpsActive;
  }, [gpsActive]);

  const focusMapOnCoord = useCallback((coord: LatLngLiteral, zoom = 16) => {
    const map = mapRef.current;
    if (!map) return;
    map.invalidateSize();
    map.flyTo([coord.lat, coord.lng], zoom, { animate: true, duration: 0.65 });
    window.setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 180);
  }, []);

  useEffect(() => {
    onLiveLocationUpdateRef.current = onLiveLocationUpdate;
  }, [onLiveLocationUpdate]);

  useEffect(() => {
    directionModeRef.current = directionMode;
  }, [directionMode]);

  const stopGpsWatch = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (watchTimeoutRef.current !== null) {
      window.clearTimeout(watchTimeoutRef.current);
      watchTimeoutRef.current = null;
    }
    if (gpsSafetyTimerRef.current !== null) {
      window.clearTimeout(gpsSafetyTimerRef.current);
      gpsSafetyTimerRef.current = null;
    }
    setIsRefiningGps(false);
  }, []);

  useEffect(() => {
    return () => {
      stopGpsWatch();
    };
  }, [stopGpsWatch]);

  const resolveCoordsToReadableAddress = useCallback(
    async (pos: LatLngLiteral): Promise<string> => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 4500);
      try {
        const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
          String(pos.lat)
        )}&lon=${encodeURIComponent(String(pos.lng))}&zoom=18&addressdetails=1`;
        const response = await fetch(nominatimUrl, {
          headers: {
            Accept: 'application/json',
          },
          signal: controller.signal,
        });
        if (response.ok) {
          const data = (await response.json()) as NominatimReverseResponse;
          const formatted = formatNominatimAddress(data);
          if (formatted) {
            return formatted;
          }
        }
      } catch {
        // Try secondary client-side reverse geocoder if Nominatim is slow/unreachable
      } finally {
        window.clearTimeout(timeoutId);
      }

      const bdcController = new AbortController();
      const bdcTimeoutId = window.setTimeout(() => bdcController.abort(), 3500);
      try {
        const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
          String(pos.lat)
        )}&longitude=${encodeURIComponent(String(pos.lng))}&localityLanguage=en`;
        const bdcRes = await fetch(bdcUrl, { signal: bdcController.signal });
        if (bdcRes.ok) {
          const bdcData = (await bdcRes.json()) as {
            locality?: string;
            city?: string;
            principalSubdivision?: string;
          };
          const parts = [
            bdcData.locality,
            bdcData.city,
            bdcData.principalSubdivision,
          ]
            .map((v) => (v || '').trim())
            .filter(Boolean)
            .filter(
              (val, idx, arr) =>
                arr.findIndex((x) => x.toLowerCase() === val.toLowerCase()) === idx
            );
          if (parts.length > 0) {
            return parts.join(', ');
          }
        }
      } catch {
        // Fallback to local Hyderabad locality lookup
      } finally {
        window.clearTimeout(bdcTimeoutId);
      }

      const nearbyLocality = findNearestLocalityLabel(pos);
      if (nearbyLocality) {
        return nearbyLocality;
      }

      return `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}`;
    },
    []
  );

  const detectLiveLocation = useCallback(
    (userTriggered: boolean) => {
      const reqId = ++gpsRequestIdRef.current;
      stopGpsWatch();
      bestAccuracyRef.current = Infinity;
      lastGeocodedPosRef.current = null;
      hasUserEditedLiveRef.current = false;

      setLocating(true);
      setGeoFallback(false);
      setGpsAccuracyMeters(null);

      const finishWithFallback = (focusManualInput: boolean) => {
        if (reqId !== gpsRequestIdRef.current || hasUserEditedLiveRef.current) {
          return;
        }
        stopGpsWatch();
        setLiveCoord(LEAFLET_DEFAULT_CENTER);
        setGpsActive(false);
        setGeoFallback(true);
        setLocating(false);
        if (mapRef.current) {
          mapRef.current.invalidateSize();
          mapRef.current.setView(
            [LEAFLET_DEFAULT_CENTER.lat, LEAFLET_DEFAULT_CENTER.lng],
            14,
            { animate: true }
          );
        }
        if (focusManualInput) {
          hasUserEditedLiveRef.current = true;
          onNotifyRef.current?.(
            lang === 'te'
              ? 'హైదరాబాద్ ప్రాంతాన్ని టైప్ చేయండి లేదా మ్యాప్‌పై పిన్ పెట్టండి'
              : 'Type any Hyderabad area/colony or tap Drop Pin on Map'
          );
          window.setTimeout(() => {
            liveInputRef.current?.focus();
            setShowLiveSuggestions(true);
          }, 40);
        }
      };

      const isLocalhost =
        typeof window !== 'undefined' &&
        (window.location.hostname === 'localhost' ||
          window.location.hostname === '127.0.0.1');

      if (
        typeof window !== 'undefined' &&
        window.isSecureContext === false &&
        !isLocalhost
      ) {
        finishWithFallback(userTriggered);
        return;
      }

      if (
        typeof navigator === 'undefined' ||
        !('geolocation' in navigator) ||
        typeof navigator.geolocation.getCurrentPosition !== 'function'
      ) {
        finishWithFallback(userTriggered);
        return;
      }

      const startBackgroundRefinement = () => {
        if (
          reqId !== gpsRequestIdRef.current ||
          watchIdRef.current !== null ||
          typeof navigator === 'undefined' ||
          !('geolocation' in navigator)
        ) {
          return;
        }
        setIsRefiningGps(true);
        watchIdRef.current = navigator.geolocation.watchPosition(
          (refinedPos) => {
            if (reqId !== gpsRequestIdRef.current || hasUserEditedLiveRef.current) {
              stopGpsWatch();
              return;
            }
            handlePositionFix(refinedPos, false);
          },
          () => {
            stopGpsWatch();
          },
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0,
          }
        );
        watchTimeoutRef.current = window.setTimeout(() => {
          stopGpsWatch();
        }, 10000);
      };

      const handlePositionFix = (
        position: GeolocationPosition,
        allowRefinement: boolean
      ) => {
        if (reqId !== gpsRequestIdRef.current || hasUserEditedLiveRef.current) {
          stopGpsWatch();
          return;
        }

        if (gpsSafetyTimerRef.current !== null) {
          window.clearTimeout(gpsSafetyTimerRef.current);
          gpsSafetyTimerRef.current = null;
        }

        const pos: LatLngLiteral = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        const accuracy =
          typeof position.coords.accuracy === 'number' &&
          Number.isFinite(position.coords.accuracy)
            ? position.coords.accuracy
            : Infinity;

        const isFirstFix = bestAccuracyRef.current === Infinity;
        const isImprovedAccuracy = accuracy <= bestAccuracyRef.current;
        if (!isFirstFix && bestAccuracyRef.current < 50 && !isImprovedAccuracy) {
          return;
        }

        bestAccuracyRef.current = Math.min(bestAccuracyRef.current, accuracy);
        setLiveCoord(pos);
        setGpsActive(true);
        setGeoFallback(false);
        setGpsAccuracyMeters(
          Number.isFinite(accuracy) ? Math.round(accuracy) : null
        );

        // Immediately recalculate dimensions, smoothly pan Leaflet map, and update marker
        if (mapRef.current) {
          mapRef.current.invalidateSize();
          mapRef.current.flyTo([pos.lat, pos.lng], 16, {
            animate: true,
            duration: 0.65,
          });
          window.setTimeout(() => mapRef.current?.invalidateSize(), 180);
        }
        if (pickupMarkerRef.current && directionModeRef.current === 'sending') {
          pickupMarkerRef.current.setLatLng([pos.lat, pos.lng]);
        } else if (
          dropMarkerRef.current &&
          directionModeRef.current === 'receiving'
        ) {
          dropMarkerRef.current.setLatLng([pos.lat, pos.lng]);
        }

        if (accuracy < 50) {
          stopGpsWatch();
        } else if (allowRefinement && userTriggered) {
          startBackgroundRefinement();
        }

        const prevGeocode = lastGeocodedPosRef.current;
        const movedKm = prevGeocode
          ? calculateDistanceKm(
              prevGeocode.lat,
              prevGeocode.lng,
              pos.lat,
              pos.lng
            )
          : Infinity;

        if (!prevGeocode || movedKm >= 0.015) {
          lastGeocodedPosRef.current = pos;
          if (!prevGeocode) {
            setLiveLocationText(t.loadingAddressLabel);
          }
          void resolveCoordsToReadableAddress(pos).then((readableAddress) => {
            if (
              reqId !== gpsRequestIdRef.current ||
              hasUserEditedLiveRef.current
            ) {
              return;
            }
            lastSelectedLiveLabelRef.current = readableAddress;
            setLiveLocationText(readableAddress);
            setHasCustomLiveText(true);
            setLocating(false);
            if (directionModeRef.current === 'sending') {
              pickupMarkerRef.current?.openPopup();
              onLiveLocationUpdateRef.current?.({
                address: readableAddress,
                lat: pos.lat,
                lng: pos.lng,
              });
            } else {
              dropMarkerRef.current?.openPopup();
            }
          });
        } else {
          setLocating(false);
        }
      };

      // Safety timer ensures the button never remains frozen in a locating state
      gpsSafetyTimerRef.current = window.setTimeout(() => {
        if (reqId === gpsRequestIdRef.current && bestAccuracyRef.current === Infinity) {
          finishWithFallback(userTriggered);
        }
      }, 15500);

      // Two-stage lookup: try high accuracy first, then fast network/Wi-Fi fallback
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => handlePositionFix(pos, true),
          (err) => {
            if (reqId !== gpsRequestIdRef.current) return;
            if (err.code === 1) {
              finishWithFallback(userTriggered);
              return;
            }
            try {
              navigator.geolocation.getCurrentPosition(
                (fallbackPos) => handlePositionFix(fallbackPos, false),
                () => {
                  finishWithFallback(userTriggered);
                },
                {
                  enableHighAccuracy: false,
                  timeout: 7000,
                  maximumAge: 120000,
                }
              );
            } catch {
              finishWithFallback(userTriggered);
            }
          },
          {
            enableHighAccuracy: true,
            timeout: 8000,
            maximumAge: 30000,
          }
        );
      } catch {
        finishWithFallback(userTriggered);
      }
    },
    [lang, resolveCoordsToReadableAddress, stopGpsWatch, t.loadingAddressLabel]
  );

  // Automatically trigger GPS geolocation on page open and populate pickup address directly
  useEffect(() => {
    let cancelled = false;
    let initTimer: number | null = null;
    if (hasTriggeredInitialGpsRef.current) return;

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGeoFallback(true);
      return;
    }

    setLocating(true);

    const triggerInitialDetect = () => {
      if (cancelled || hasTriggeredInitialGpsRef.current) return;
      hasTriggeredInitialGpsRef.current = true;
      detectLiveLocation(false);
    };

    if (
      'permissions' in navigator &&
      typeof navigator.permissions?.query === 'function'
    ) {
      void navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (cancelled) return;
          if (status.state === 'denied') {
            setGeoFallback(true);
            setLocating(false);
          } else {
            triggerInitialDetect();
          }
        })
        .catch(() => {
          triggerInitialDetect();
        });
    } else {
      initTimer = window.setTimeout(triggerInitialDetect, 0);
    }

    return () => {
      cancelled = true;
      if (initTimer !== null) {
        window.clearTimeout(initTimer);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isFetchingLocation =
    locating ||
    liveLocationText.trim() === t.fetchingLocationLabel ||
    liveLocationText.trim() === t.loadingAddressLabel;

  const effectiveLiveLabel =
    (!isFetchingLocation && liveLocationText.trim()) ||
    (directionMode === 'sending'
      ? t.pickupYourLocationValue
      : t.dropYourLocationValue);

  const pickupLabel =
    directionMode === 'sending'
      ? effectiveLiveLabel
      : counterpartLabel || addressInput.trim();
  const dropLabel =
    directionMode === 'sending'
      ? counterpartLabel || addressInput.trim()
      : effectiveLiveLabel;

  const pickupCoord =
    directionMode === 'sending' ? liveCoord : counterpartCoord;
  const dropCoord = directionMode === 'sending' ? counterpartCoord : liveCoord;

  const googleMapsNavUrl =
    pickupCoord && dropCoord
      ? buildGoogleMapsDirectionsUrl(pickupCoord, dropCoord)
      : buildGoogleMapsDirectionsUrl(null, dropCoord || pickupCoord || liveCoord);

  // Fallback road estimate whenever both coordinates are set
  const fallbackDistanceKm =
    pickupCoord && dropCoord
      ? Math.max(
          1,
          Math.round(
            calculateDistanceKm(
              pickupCoord.lat,
              pickupCoord.lng,
              dropCoord.lat,
              dropCoord.lng
            ) *
              1.25 *
              10
          ) / 10
        )
      : 0;

  const effectiveDistanceKm =
    distanceKm > 0 ? distanceKm : fallbackDistanceKm;
  const fareInr =
    effectiveDistanceKm > 0
      ? calculateCourierFare(effectiveDistanceKm, 'SpotDelivery')
      : 30;

  useEffect(() => {
    onRouteChange?.({
      pickupLabel,
      dropLabel,
      pickupCoord: pickupCoord ?? LEAFLET_DEFAULT_CENTER,
      dropCoord: dropCoord ?? LEAFLET_DEFAULT_CENTER,
      distanceKm: effectiveDistanceKm,
      durationMins,
      fareInr,
      courierMode: 'SpotDelivery',
    });
  }, [
    pickupLabel,
    dropLabel,
    pickupCoord,
    dropCoord,
    effectiveDistanceKm,
    durationMins,
    fareInr,
    onRouteChange,
  ]);

  // Keep latest map click & draggable pickup/drop pin handlers wired cleanly to the single unified map
  useEffect(() => {
    const updatePickupFromCoord = (coord: LatLngLiteral) => {
      if (directionMode === 'sending') {
        hasUserEditedLiveRef.current = true;
        stopGpsWatch();
        setLiveCoord(coord);
        setGpsActive(true);
        setGeoFallback(false);
        setShowLiveSuggestions(false);
        setGpsAccuracyMeters(null);
        setLocating(true);
        setLiveLocationText(t.loadingAddressLabel);
        pickupMarkerRef.current?.setLatLng([coord.lat, coord.lng]);
        if (!counterpartCoord) {
          focusMapOnCoord(coord, Math.max(mapRef.current?.getZoom() ?? 16, 16));
        } else {
          mapRef.current?.panTo([coord.lat, coord.lng], {
            animate: true,
            duration: 0.45,
          });
        }
        void resolveCoordsToReadableAddress(coord).then((readable) => {
          lastSelectedLiveLabelRef.current = readable;
          setLiveLocationText(readable);
          setHasCustomLiveText(true);
          setLocating(false);
          pickupMarkerRef.current?.openPopup();
          onLiveLocationUpdateRef.current?.({
            address: readable,
            lat: coord.lat,
            lng: coord.lng,
          });
        });
      } else {
        setCounterpartCoord(coord);
        setAddressError(null);
        setShowSuggestions(false);
        setCounterpartLabel(t.loadingAddressLabel);
        setAddressInput(t.loadingAddressLabel);
        pickupMarkerRef.current?.setLatLng([coord.lat, coord.lng]);
        mapRef.current?.panTo([coord.lat, coord.lng], {
          animate: true,
          duration: 0.45,
        });
        void resolveCoordsToReadableAddress(coord).then((readable) => {
          setCounterpartLabel(readable);
          setAddressInput(readable);
          pickupMarkerRef.current?.openPopup();
        });
      }
    };

    const updateDropFromCoord = (coord: LatLngLiteral) => {
      if (directionMode === 'sending') {
        setCounterpartCoord(coord);
        setCounterpartLabel(t.loadingAddressLabel);
        setAddressInput(t.loadingAddressLabel);
        setShowSuggestions(false);
        setAddressError(null);
        setRiderStepIdx(0);
        setIsTracking(true);
        dropMarkerRef.current?.setLatLng([coord.lat, coord.lng]);
        mapRef.current?.panTo([coord.lat, coord.lng], {
          animate: true,
          duration: 0.45,
        });

        void resolveCoordsToReadableAddress(coord).then((readable) => {
          setCounterpartLabel(readable);
          setAddressInput(readable);
          dropMarkerRef.current?.openPopup();
        });
      } else {
        hasUserEditedLiveRef.current = true;
        stopGpsWatch();
        setLiveCoord(coord);
        setGpsActive(true);
        setGeoFallback(false);
        setShowLiveSuggestions(false);
        setLocating(true);
        setLiveLocationText(t.loadingAddressLabel);
        dropMarkerRef.current?.setLatLng([coord.lat, coord.lng]);
        if (!counterpartCoord) {
          focusMapOnCoord(coord, Math.max(mapRef.current?.getZoom() ?? 16, 16));
        } else {
          mapRef.current?.panTo([coord.lat, coord.lng], {
            animate: true,
            duration: 0.45,
          });
        }
        void resolveCoordsToReadableAddress(coord).then((readable) => {
          lastSelectedLiveLabelRef.current = readable;
          setLiveLocationText(readable);
          setHasCustomLiveText(true);
          setLocating(false);
          dropMarkerRef.current?.openPopup();
        });
      }
    };

    mapClickHandlerRef.current = (latlng: L.LatLng) => {
      const coord: LatLngLiteral = { lat: latlng.lat, lng: latlng.lng };
      if (mapTapTarget === 'pickup') {
        updatePickupFromCoord(coord);
      } else {
        updateDropFromCoord(coord);
      }
    };

    pickupDragHandlerRef.current = (latlng: L.LatLng) => {
      updatePickupFromCoord({ lat: latlng.lat, lng: latlng.lng });
    };

    dropDragHandlerRef.current = (latlng: L.LatLng) => {
      updateDropFromCoord({ lat: latlng.lat, lng: latlng.lng });
    };
  }, [
    counterpartCoord,
    directionMode,
    focusMapOnCoord,
    mapTapTarget,
    resolveCoordsToReadableAddress,
    stopGpsWatch,
    t.loadingAddressLabel,
  ]);

  // Initialize free OpenStreetMap Leaflet map centered on Hyderabad (17.3457, 78.5522)
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const initialCoord = liveCoordRef.current || LEAFLET_DEFAULT_CENTER;
    const initialZoom = gpsActiveRef.current ? 17 : 14;

    const map = L.map(container, {
      center: [initialCoord.lat, initialCoord.lng],
      zoom: initialZoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      mapClickHandlerRef.current(ev.latlng);
    });

    mapRef.current = map;

    const refreshMapDimensions = () => {
      map.invalidateSize();
    };

    // Recalculate dimensions on container resize, viewport intersection, visibility change, and initial layout settle
    const resizeObserver = new ResizeObserver(refreshMapDimensions);
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          refreshMapDimensions();
        }
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(container);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        window.setTimeout(refreshMapDimensions, 60);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('resize', refreshMapDimensions);

    const t1 = window.setTimeout(refreshMapDimensions, 50);
    const t2 = window.setTimeout(refreshMapDimensions, 250);
    const t3 = window.setTimeout(refreshMapDimensions, 650);

    return () => {
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', refreshMapDimensions);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      map.remove();
      mapRef.current = null;
      pickupMarkerRef.current = null;
      dropMarkerRef.current = null;
      riderMarkerRef.current = null;
      routePolylineRef.current = null;
    };
  }, []);

  // Sync Draggable Pickup & Drop pins on Leaflet map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickupCoord) {
      const popupHtml = `<div style="font-size:12px;line-height:1.35"><strong style="color:#1D6FB8">${escapeHtml(
        t.pickupPointLabel
      )}</strong><div style="margin-top:2px;color:#0f172a">${escapeHtml(
        pickupLabel
      )}</div></div>`;
      if (!pickupMarkerRef.current) {
        const marker = L.marker([pickupCoord.lat, pickupCoord.lng], {
          icon: createPinIcon('blue'),
          draggable: true,
        })
          .addTo(map)
          .bindPopup(popupHtml);
        marker.on('dragend', () => {
          pickupDragHandlerRef.current(marker.getLatLng());
        });
        marker.openPopup();
        pickupMarkerRef.current = marker;
      } else {
        pickupMarkerRef.current.setLatLng([pickupCoord.lat, pickupCoord.lng]);
        pickupMarkerRef.current.setPopupContent(popupHtml);
      }
    } else if (pickupMarkerRef.current) {
      pickupMarkerRef.current.remove();
      pickupMarkerRef.current = null;
    }

    if (dropCoord) {
      const popupHtml = `<div style="font-size:12px;line-height:1.35"><strong style="color:#DC2626">${escapeHtml(
        t.dropPointLabel
      )}</strong><div style="margin-top:2px;color:#0f172a">${escapeHtml(
        dropLabel
      )}</div></div>`;
      if (!dropMarkerRef.current) {
        const marker = L.marker([dropCoord.lat, dropCoord.lng], {
          icon: createPinIcon('red'),
          draggable: true,
        })
          .addTo(map)
          .bindPopup(popupHtml);
        marker.on('dragend', () => {
          dropDragHandlerRef.current(marker.getLatLng());
        });
        dropMarkerRef.current = marker;
      } else {
        dropMarkerRef.current.setLatLng([dropCoord.lat, dropCoord.lng]);
        dropMarkerRef.current.setPopupContent(popupHtml);
      }
    } else if (dropMarkerRef.current) {
      dropMarkerRef.current.remove();
      dropMarkerRef.current = null;
    }
    map.invalidateSize();
  }, [
    pickupCoord,
    dropCoord,
    pickupLabel,
    dropLabel,
    t.pickupPointLabel,
    t.dropPointLabel,
  ]);

  // Smoothly pan/zoom map & recalculate size whenever live coordinates update without an active 2-point route
  useEffect(() => {
    const map = mapRef.current;
    if (!map || counterpartCoord) return;
    map.invalidateSize();
    map.flyTo([liveCoord.lat, liveCoord.lng], gpsActive ? 17 : 15, {
      animate: true,
      duration: 0.65,
    });
  }, [liveCoord, gpsActive, counterpartCoord]);

  // Ensure Leaflet recalculates size whenever direction mode toggles
  useEffect(() => {
    const timer = window.setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [directionMode]);

  // Compute & draw driving route via free OpenStreetMap OSRM service (with geodesic fallback)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (routePolylineRef.current) {
      routePolylineRef.current.remove();
      routePolylineRef.current = null;
    }

    if (!pickupCoord || !dropCoord) {
      setDistanceKm(0);
      setDurationMins(null);
      setRoutePath([]);
      setIsComputing(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setIsComputing(true);

    const drawRoute = (
      path: LatLngLiteral[],
      km: number,
      mins: number | null,
      dashed: boolean
    ) => {
      if (cancelled || !mapRef.current) return;
      if (routePolylineRef.current) {
        routePolylineRef.current.remove();
      }
      const latLngs: L.LatLngExpression[] = path.map((pt) => [pt.lat, pt.lng]);
      const polyline = L.polyline(latLngs, {
        color: '#1D6FB8',
        weight: 5,
        opacity: 0.9,
        dashArray: dashed ? '8 8' : undefined,
      }).addTo(mapRef.current);
      routePolylineRef.current = polyline;

      mapRef.current.invalidateSize();
      const bounds = L.latLngBounds(latLngs);
      if (bounds.isValid()) {
        mapRef.current.fitBounds(bounds, { padding: [44, 44], maxZoom: 16 });
      }

      setDistanceKm(km);
      setDurationMins(mins);
      setRoutePath(path);
      setRiderStepIdx(0);
      setIsComputing(false);
    };

    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${pickupCoord.lng},${pickupCoord.lat};${dropCoord.lng},${dropCoord.lat}?overview=full&geometries=geojson`;

    fetch(osrmUrl, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('OSRM failed'))))
      .then((data) => {
        if (cancelled) return;
        const primary = data?.routes?.[0];
        const coords = primary?.geometry?.coordinates as
          | [number, number][]
          | undefined;
        if (!primary || !coords || coords.length < 2) {
          throw new Error('No OSRM route');
        }
        const path: LatLngLiteral[] = coords.map(([lng, lat]) => ({
          lat,
          lng,
        }));
        const km = Math.max(
          1,
          Math.round((Number(primary.distance || 0) / 1000) * 10) / 10
        );
        const mins = Math.max(
          1,
          Math.round(Number(primary.duration || 0) / 60)
        );
        drawRoute(path, km, mins, false);
      })
      .catch(() => {
        if (cancelled) return;
        const directKm = Math.max(
          1,
          Math.round(
            calculateDistanceKm(
              pickupCoord.lat,
              pickupCoord.lng,
              dropCoord.lat,
              dropCoord.lng
            ) *
              1.25 *
              10
          ) / 10
        );
        const estMins = Math.max(5, Math.round(directKm * 3.2));
        drawRoute([pickupCoord, dropCoord], directKm, estMins, true);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [pickupCoord, dropCoord]);

  // Animate simulated rider icon along active route
  useEffect(() => {
    if (!isTracking || routePath.length < 2) return;
    const timer = window.setInterval(() => {
      setRiderStepIdx((prev) => (prev + 1) % routePath.length);
    }, 600);
    return () => window.clearInterval(timer);
  }, [isTracking, routePath]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const riderCoord =
      isTracking && routePath.length > 0
        ? routePath[Math.min(riderStepIdx, routePath.length - 1)]
        : null;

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
  }, [isTracking, routePath, riderStepIdx]);

  // Instant autocomplete search using Hyderabad localities + OpenStreetMap Nominatim
  useEffect(() => {
    if (!showSuggestions) return;
    const trimmed = addressInput.trim();
    if (!trimmed) {
      setSuggestions(
        HYDERABAD_LOCALITIES.slice(0, 6).map((loc) => ({
          label: `${loc}, Hyderabad, Telangana`,
          coord: HYDERABAD_LOCALITY_COORDS[loc],
        }))
      );
      return;
    }

    const lower = trimmed.toLowerCase();
    const localMatches: AddressSuggestionItem[] = HYDERABAD_LOCALITIES.filter(
      (loc) => loc.toLowerCase().includes(lower)
    )
      .slice(0, 4)
      .map((loc) => ({
        label: `${loc}, Hyderabad, Telangana`,
        coord: HYDERABAD_LOCALITY_COORDS[loc],
      }));

    if (trimmed.length < 2) {
      setSuggestions(localMatches);
      return;
    }

    setSuggestions(localMatches);

    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const q = lower.includes('hyderabad') ? trimmed : `${trimmed}, Hyderabad`;
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          q
        )}&countrycodes=in&limit=6&addressdetails=1&viewbox=78.15,17.65,78.80,17.15`;
        const res = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Search failed');
        const items = (await res.json()) as NominatimSearchItem[];
        if (cancelled) return;

        const remoteMatches: AddressSuggestionItem[] = items
          .map((item) => {
            const lat = parseFloat(item.lat);
            const lng = parseFloat(item.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
            const formatted =
              formatNominatimAddress(item) || item.display_name;
            return {
              label: formatted,
              coord: { lat, lng },
            };
          })
          .filter((x): x is AddressSuggestionItem => x !== null);

        const combined: AddressSuggestionItem[] = [...remoteMatches];
        for (const local of localMatches) {
          if (
            !combined.some(
              (c) => c.label.toLowerCase() === local.label.toLowerCase()
            )
          ) {
            combined.push(local);
          }
        }
        setSuggestions(combined.slice(0, 6));
      } catch {
        if (!cancelled) {
          setSuggestions(localMatches);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [addressInput, showSuggestions]);

  // Instant autocomplete search for Pickup/Live box when manually edited or focused without GPS
  useEffect(() => {
    if (!showLiveSuggestions) return;
    const trimmed = liveLocationText.trim();
    if (
      trimmed === t.loadingAddressLabel ||
      trimmed === t.fetchingLocationLabel
    ) {
      setLiveSuggestions([]);
      return;
    }

    if (!trimmed) {
      setLiveSuggestions(
        HYDERABAD_LOCALITIES.slice(0, 6).map((loc) => ({
          label: `${loc}, Hyderabad, Telangana`,
          coord: HYDERABAD_LOCALITY_COORDS[loc],
        }))
      );
      return;
    }

    const lower = trimmed.toLowerCase();
    const localMatches: AddressSuggestionItem[] = HYDERABAD_LOCALITIES.filter(
      (loc) => loc.toLowerCase().includes(lower)
    )
      .slice(0, 4)
      .map((loc) => ({
        label: `${loc}, Hyderabad, Telangana`,
        coord: HYDERABAD_LOCALITY_COORDS[loc],
      }));

    if (trimmed.length < 2) {
      setLiveSuggestions(localMatches);
      return;
    }

    setLiveSuggestions(localMatches);

    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const q = lower.includes('hyderabad') ? trimmed : `${trimmed}, Hyderabad`;
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          q
        )}&countrycodes=in&limit=6&addressdetails=1&viewbox=78.15,17.65,78.80,17.15`;
        const res = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Search failed');
        const items = (await res.json()) as NominatimSearchItem[];
        if (cancelled) return;

        const remoteMatches: AddressSuggestionItem[] = items
          .map((item) => {
            const lat = parseFloat(item.lat);
            const lng = parseFloat(item.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
            const formatted =
              formatNominatimAddress(item) || item.display_name;
            return {
              label: formatted,
              coord: { lat, lng },
            };
          })
          .filter((x): x is AddressSuggestionItem => x !== null);

        const combined: AddressSuggestionItem[] = [...remoteMatches];
        for (const local of localMatches) {
          if (
            !combined.some(
              (c) => c.label.toLowerCase() === local.label.toLowerCase()
            )
          ) {
            combined.push(local);
          }
        }
        setLiveSuggestions(combined.slice(0, 6));
      } catch {
        if (!cancelled) {
          setLiveSuggestions(localMatches);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [
    liveLocationText,
    showLiveSuggestions,
    t.fetchingLocationLabel,
    t.loadingAddressLabel,
  ]);

  const handleSelectLiveSuggestion = (sug: AddressSuggestionItem) => {
    isSelectingLiveSuggestionRef.current = true;
    hasUserEditedLiveRef.current = true;
    lastSelectedLiveLabelRef.current = sug.label;
    stopGpsWatch();
    setShowLiveSuggestions(false);
    setLiveSuggestions([]);
    setLocating(false);
    setGpsActive(false);
    setGeoFallback(false);
    setLiveCoord(sug.coord);
    setLiveLocationText(sug.label);
    setHasCustomLiveText(true);
    focusMapOnCoord(sug.coord, 16);
    if (directionMode === 'sending') {
      pickupMarkerRef.current?.openPopup();
      onLiveLocationUpdateRef.current?.({
        address: sug.label,
        lat: sug.coord.lat,
        lng: sug.coord.lng,
      });
    } else {
      dropMarkerRef.current?.openPopup();
    }
    window.setTimeout(() => {
      isSelectingLiveSuggestionRef.current = false;
    }, 200);
  };

  const handleSelectSuggestion = (sug: AddressSuggestionItem) => {
    isSelectingAddressSuggestionRef.current = true;
    lastSelectedAddressLabelRef.current = sug.label;
    setShowSuggestions(false);
    setSuggestions([]);
    setAddressError(null);
    setCounterpartCoord(sug.coord);
    setCounterpartLabel(sug.label);
    setAddressInput(sug.label);
    setRiderStepIdx(0);
    setIsTracking(true);
    focusMapOnCoord(sug.coord, 16);
    if (directionMode === 'sending') {
      dropMarkerRef.current?.openPopup();
    } else {
      pickupMarkerRef.current?.openPopup();
    }
    window.setTimeout(() => {
      isSelectingAddressSuggestionRef.current = false;
    }, 200);
  };

  const resolveTypedAddress = async (
    query: string
  ): Promise<{ coord: LatLngLiteral; label: string } | null> => {
    const trimmedLower = query.trim().toLowerCase();
    const exactLocality = HYDERABAD_LOCALITIES.find(
      (loc) =>
        trimmedLower === loc.toLowerCase() ||
        trimmedLower === `${loc.toLowerCase()}, hyderabad` ||
        trimmedLower === `${loc.toLowerCase()}, hyderabad, telangana`
    );

    if (exactLocality) {
      const coord = HYDERABAD_LOCALITY_COORDS[exactLocality];
      return { coord, label: `${exactLocality}, Hyderabad, Telangana` };
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4500);
    try {
      const q = trimmedLower.includes('hyderabad')
        ? query
        : `${query}, Hyderabad`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        q
      )}&countrycodes=in&limit=1&addressdetails=1`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as NominatimSearchItem[];
        const first = data[0];
        if (first) {
          const lat = parseFloat(first.lat);
          const lng = parseFloat(first.lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            return {
              coord: { lat, lng },
              label: formatNominatimAddress(first) || first.display_name || query,
            };
          }
        }
      }
    } catch {
      // Fall back cleanly if Nominatim search fails or times out
    } finally {
      window.clearTimeout(timeoutId);
    }

    const fallbackLocality = HYDERABAD_LOCALITIES.find((loc) =>
      trimmedLower.includes(loc.toLowerCase())
    );
    if (fallbackLocality) {
      return {
        coord: HYDERABAD_LOCALITY_COORDS[fallbackLocality],
        label: query,
      };
    }

    return { coord: LEAFLET_DEFAULT_CENTER, label: query };
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = addressInput.trim();
    if (!query || query === t.loadingAddressLabel) {
      setAddressError(
        directionMode === 'sending' ? t.enterRecipientError : t.enterSenderError
      );
      addressInputRef.current?.focus();
      return;
    }

    setAddressError(null);
    setShowSuggestions(false);

    let resolvedCoord = counterpartCoord;
    let resolvedLabel = counterpartLabel || query;

    if (!resolvedCoord || resolvedLabel !== query) {
      setIsSearchingAddress(true);
      try {
        const res = await resolveTypedAddress(query);
        if (res) {
          resolvedCoord = res.coord;
          resolvedLabel = res.label;
          setCounterpartCoord(res.coord);
          setCounterpartLabel(res.label);
          setAddressInput(res.label);
          setRiderStepIdx(0);
          setIsTracking(true);
        }
      } finally {
        setIsSearchingAddress(false);
      }
    }

    let resolvedLiveCoord = liveCoord;
    const customLiveQuery = liveLocationText.trim();
    if (
      !gpsActive &&
      !isFetchingLocation &&
      hasCustomLiveText &&
      customLiveQuery &&
      customLiveQuery !== t.pickupYourLocationValue &&
      customLiveQuery !== t.dropYourLocationValue
    ) {
      try {
        const liveRes = await resolveTypedAddress(customLiveQuery);
        if (liveRes) {
          resolvedLiveCoord = liveRes.coord;
          setLiveCoord(liveRes.coord);
        }
      } catch {
        // Keep existing liveCoord fallback
      }
    }

    const finalPickupCoord =
      directionMode === 'sending'
        ? resolvedLiveCoord
        : resolvedCoord ?? LEAFLET_DEFAULT_CENTER;
    const finalDropCoord =
      directionMode === 'sending'
        ? resolvedCoord ?? LEAFLET_DEFAULT_CENTER
        : resolvedLiveCoord;

    const finalPickupLabel =
      directionMode === 'sending' ? effectiveLiveLabel : resolvedLabel;
    const finalDropLabel =
      directionMode === 'sending' ? resolvedLabel : effectiveLiveLabel;

    const computedKm =
      distanceKm > 0
        ? distanceKm
        : Math.max(
            1,
            Math.round(
              calculateDistanceKm(
                finalPickupCoord.lat,
                finalPickupCoord.lng,
                finalDropCoord.lat,
                finalDropCoord.lng
              ) *
                1.25 *
                10
            ) / 10
          );

    const computedFare = calculateCourierFare(computedKm, 'SpotDelivery');

    onBookCourierRoute({
      pickupLabel: finalPickupLabel,
      dropLabel: finalDropLabel,
      pickupCoord: finalPickupCoord,
      dropCoord: finalDropCoord,
      distanceKm: computedKm,
      durationMins,
      fareInr: computedFare,
      courierMode: 'SpotDelivery',
    });
  };

  const liveLocationBox = (
    <div className="relative focus-within:z-20 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={
            directionMode === 'sending'
              ? 'pickup-location-input'
              : 'drop-location-input'
          }
          className="block text-sm font-semibold text-slate-700"
        >
          {directionMode === 'sending' ? t.pickupPointLabel : t.dropPointLabel}
        </label>

        {(locating || isRefiningGps || (gpsActive && gpsAccuracyMeters !== null)) && (
          <span
            className={`text-[11px] font-medium ${
              locating
                ? 'text-[#2563EB] animate-pulse'
                : gpsAccuracyMeters !== null && gpsAccuracyMeters < 50
                  ? 'text-emerald-700'
                  : 'text-[#2563EB]'
            }`}
          >
            {locating
              ? t.fetchingLocationLabel
              : isRefiningGps
                ? t.gpsRefiningLabel
                : `${t.gpsAccuracyLockedLabel} (~${gpsAccuracyMeters}m)`}
          </span>
        )}
      </div>

      <div className="space-y-2">
        <div className="relative flex items-center">
          <input
            ref={liveInputRef}
            id={
              directionMode === 'sending'
                ? 'pickup-location-input'
                : 'drop-location-input'
            }
            type="text"
            value={liveLocationText}
            onFocus={() => {
              setMapTapTarget(directionMode === 'sending' ? 'pickup' : 'drop');
              if (!gpsActive || hasUserEditedLiveRef.current || geoFallback) {
                setShowLiveSuggestions(true);
              }
            }}
            onChange={(e) => {
              hasUserEditedLiveRef.current = true;
              lastSelectedLiveLabelRef.current = '';
              stopGpsWatch();
              setLocating(false);
              setLiveLocationText(e.target.value);
              setHasCustomLiveText(true);
              setShowLiveSuggestions(true);
              setGpsActive(false);
              setGpsAccuracyMeters(null);
              if (geoFallback) setGeoFallback(false);
            }}
            onBlur={() => {
              window.setTimeout(() => {
                setShowLiveSuggestions(false);
                if (isSelectingLiveSuggestionRef.current) return;
                const trimmed = liveLocationText.trim();
                if (
                  !gpsActive &&
                  !locating &&
                  hasCustomLiveText &&
                  trimmed.length >= 2 &&
                  trimmed !== lastSelectedLiveLabelRef.current &&
                  trimmed !== t.pickupYourLocationValue &&
                  trimmed !== t.dropYourLocationValue &&
                  trimmed !== t.loadingAddressLabel &&
                  trimmed !== t.fetchingLocationLabel
                ) {
                  void resolveTypedAddress(trimmed).then((res) => {
                    if (
                      res &&
                      !isSelectingLiveSuggestionRef.current &&
                      !lastSelectedLiveLabelRef.current
                    ) {
                      lastSelectedLiveLabelRef.current = res.label;
                      setLiveCoord(res.coord);
                      setLiveLocationText(res.label);
                      focusMapOnCoord(res.coord, 16);
                      if (directionMode === 'sending') {
                        onLiveLocationUpdateRef.current?.({
                          address: res.label,
                          lat: res.coord.lat,
                          lng: res.coord.lng,
                        });
                      }
                    }
                  });
                }
              }, 150);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const trimmed = liveLocationText.trim();
                if (trimmed.length >= 2) {
                  e.preventDefault();
                  setShowLiveSuggestions(false);
                  void resolveTypedAddress(trimmed).then((res) => {
                    if (res) {
                      lastSelectedLiveLabelRef.current = res.label;
                      setLiveCoord(res.coord);
                      setLiveLocationText(res.label);
                      setHasCustomLiveText(true);
                      focusMapOnCoord(res.coord, 16);
                      if (directionMode === 'sending') {
                        pickupMarkerRef.current?.openPopup();
                        onLiveLocationUpdateRef.current?.({
                          address: res.label,
                          lat: res.coord.lat,
                          lng: res.coord.lng,
                        });
                      } else {
                        dropMarkerRef.current?.openPopup();
                      }
                    }
                  });
                }
              }
            }}
            placeholder={
              locating
                ? t.fetchingLocationLabel
                : geoFallback
                  ? t.typeLocationOrMapPlaceholder
                  : directionMode === 'sending'
                    ? t.enterPickupOrGpsPlaceholder
                    : t.enterDropOrGpsPlaceholder
            }
            aria-label={
              directionMode === 'sending' ? t.pickupPointLabel : t.dropPointLabel
            }
            className={`w-full min-h-[48px] pl-3.5 py-3 rounded-2xl border text-sm font-medium placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] ${
              liveLocationText && !isFetchingLocation ? 'pr-20' : 'pr-11'
            } ${
              locating
                ? 'bg-blue-50/50 border-blue-200 text-slate-600'
                : gpsActive
                  ? 'bg-blue-50/60 border-blue-300 text-slate-900'
                  : 'bg-slate-50/90 border-slate-200 text-slate-900'
            }`}
          />
          {liveLocationText && !isFetchingLocation && (
            <button
              type="button"
              onClick={() => {
                hasUserEditedLiveRef.current = true;
                lastSelectedLiveLabelRef.current = '';
                stopGpsWatch();
                setLiveLocationText('');
                setHasCustomLiveText(false);
                setGpsActive(false);
                setGpsAccuracyMeters(null);
                setShowLiveSuggestions(true);
                liveInputRef.current?.focus();
              }}
              aria-label="Clear location"
              className="absolute right-11 w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMapTapTarget(directionMode === 'sending' ? 'pickup' : 'drop');
              setShowLiveSuggestions(false);
              detectLiveLocation(true);
            }}
            disabled={locating}
            title={t.useLiveLocation}
            aria-label={t.useLiveLocation}
            className={`absolute right-2 min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center transition-colors shrink-0 disabled:opacity-60 cursor-pointer tap-spring ${
              gpsActive
                ? 'bg-blue-50 text-[#2563EB] hover:bg-blue-100'
                : 'text-[#2563EB] hover:bg-blue-50'
            }`}
          >
            <LocateFixed className={`w-5 h-5 ${locating ? 'animate-spin' : ''}`} />
          </button>

          {showLiveSuggestions && liveSuggestions.length > 0 && (
            <ul
              role="listbox"
              className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-xl max-h-52 overflow-y-auto divide-y divide-slate-100"
            >
              {liveSuggestions.map((sug, idx) => (
                <li key={`live-${sug.label}-${idx}`}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectLiveSuggestion(sug);
                    }}
                    onClick={() => handleSelectLiveSuggestion(sug)}
                    className="w-full text-left px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 hover:bg-blue-50 transition-colors flex items-start gap-2 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                    <span>{sug.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMapTapTarget(directionMode === 'sending' ? 'pickup' : 'drop');
              setShowLiveSuggestions(false);
              detectLiveLocation(true);
            }}
            disabled={locating}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200/80 text-[#2563EB] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer tap-spring"
          >
            <LocateFixed className={`w-3.5 h-3.5 shrink-0 ${locating ? 'animate-spin' : ''}`} />
            <span>{locating ? t.locatingLabel : t.useLiveLocation}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const targetPin = directionMode === 'sending' ? 'pickup' : 'drop';
              setShowLiveSuggestions(false);
              setMapTapTarget(targetPin);
              focusMapOnCoord(liveCoord, Math.max(mapRef.current?.getZoom() ?? 15, 15));
              if (targetPin === 'pickup') {
                pickupMarkerRef.current?.openPopup();
              } else {
                dropMarkerRef.current?.openPopup();
              }
              mapContainerRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
              });
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer tap-spring"
          >
            <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <span>{t.dropPinOnMapBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );

  const addressSearchBox = (
    <div className="relative focus-within:z-20 space-y-2">
      <div>
        <label
          htmlFor={
            directionMode === 'sending'
              ? 'drop-location-input'
              : 'pickup-sender-input'
          }
          className="block text-sm font-semibold text-slate-700 mb-1.5"
        >
          {directionMode === 'sending'
            ? t.dropRecipientLabel
            : t.pickupSenderLabel}
        </label>
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
          <input
            ref={addressInputRef}
            id={
              directionMode === 'sending'
                ? 'drop-location-input'
                : 'pickup-sender-input'
            }
            type="text"
            value={addressInput}
            onChange={(e) => {
              lastSelectedAddressLabelRef.current = '';
              setAddressInput(e.target.value);
              setCounterpartCoord(null);
              setShowSuggestions(true);
              if (addressError) setAddressError(null);
            }}
            onFocus={() => {
              setShowSuggestions(true);
              setMapTapTarget(directionMode === 'sending' ? 'drop' : 'pickup');
            }}
            onBlur={() => {
              window.setTimeout(() => {
                setShowSuggestions(false);
                if (isSelectingAddressSuggestionRef.current) return;
                const trimmed = addressInput.trim();
                if (
                  !counterpartCoord &&
                  trimmed.length >= 2 &&
                  trimmed !== lastSelectedAddressLabelRef.current &&
                  trimmed !== t.loadingAddressLabel &&
                  trimmed !== t.fetchingLocationLabel
                ) {
                  void resolveTypedAddress(trimmed).then((res) => {
                    if (
                      res &&
                      !isSelectingAddressSuggestionRef.current &&
                      !lastSelectedAddressLabelRef.current
                    ) {
                      lastSelectedAddressLabelRef.current = res.label;
                      setCounterpartCoord(res.coord);
                      setCounterpartLabel(res.label);
                      setAddressInput(res.label);
                      setIsTracking(true);
                      focusMapOnCoord(res.coord, 16);
                    }
                  });
                }
              }, 150);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const trimmed = addressInput.trim();
                if (trimmed.length >= 2) {
                  e.preventDefault();
                  setShowSuggestions(false);
                  void resolveTypedAddress(trimmed).then((res) => {
                    if (res) {
                      lastSelectedAddressLabelRef.current = res.label;
                      setCounterpartCoord(res.coord);
                      setCounterpartLabel(res.label);
                      setAddressInput(res.label);
                      setRiderStepIdx(0);
                      setIsTracking(true);
                      focusMapOnCoord(res.coord, 16);
                      if (directionMode === 'sending') {
                        dropMarkerRef.current?.openPopup();
                      } else {
                        pickupMarkerRef.current?.openPopup();
                      }
                    }
                  });
                }
              }
            }}
            placeholder={
              directionMode === 'sending'
                ? t.searchDropOrMapPlaceholder
                : t.searchSenderOrMapPlaceholder
            }
            aria-label={
              directionMode === 'sending'
                ? t.dropRecipientLabel
                : t.pickupSenderLabel
            }
            className={`w-full min-h-[48px] pl-10 py-3 rounded-2xl bg-slate-50/90 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ea580c] focus:border-[#ea580c] transition-colors ${
              addressInput ? 'pr-20' : 'pr-12'
            }`}
          />
          {addressInput && (
            <button
              type="button"
              onClick={() => {
                lastSelectedAddressLabelRef.current = '';
                setAddressInput('');
                setCounterpartCoord(null);
                setCounterpartLabel('');
                setDistanceKm(0);
                setDurationMins(null);
                setSuggestions([]);
                setShowSuggestions(true);
                setIsTracking(false);
                focusMapOnCoord(liveCoord, gpsActive ? 16 : 15);
                addressInputRef.current?.focus();
              }}
              aria-label="Clear address"
              className="absolute right-11 w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const targetPin = directionMode === 'sending' ? 'drop' : 'pickup';
              setMapTapTarget(targetPin);
              focusMapOnCoord(counterpartCoord || liveCoord, 15);
              if (counterpartCoord) {
                if (targetPin === 'drop') {
                  dropMarkerRef.current?.openPopup();
                } else {
                  pickupMarkerRef.current?.openPopup();
                }
              }
              mapContainerRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
              });
            }}
            title={t.selectOnMapTitle}
            aria-label={t.selectOnMapTitle}
            className={`absolute right-2 min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center transition-colors shrink-0 cursor-pointer tap-spring ${
              mapTapTarget === (directionMode === 'sending' ? 'drop' : 'pickup')
                ? 'bg-orange-100 text-[#ea580c]'
                : 'text-[#ea580c] hover:bg-orange-50'
            }`}
          >
            <MapPin className="w-5 h-5" />
          </button>

          {showSuggestions && suggestions.length > 0 && (
            <ul
              role="listbox"
              className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-xl max-h-52 overflow-y-auto divide-y divide-slate-100"
            >
              {suggestions.map((sug, idx) => (
                <li key={`${sug.label}-${idx}`}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectSuggestion(sug);
                    }}
                    onClick={() => handleSelectSuggestion(sug)}
                    className="w-full text-left px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 hover:bg-blue-50 transition-colors flex items-start gap-2 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                    <span>{sug.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex items-center">
        <button
          type="button"
          onClick={() => {
            const targetPin = directionMode === 'sending' ? 'drop' : 'pickup';
            setShowSuggestions(false);
            setMapTapTarget(targetPin);
            focusMapOnCoord(counterpartCoord || liveCoord, 15);
            if (counterpartCoord) {
              if (targetPin === 'drop') {
                dropMarkerRef.current?.openPopup();
              } else {
                pickupMarkerRef.current?.openPopup();
              }
            }
            mapContainerRef.current?.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }}
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-orange-50/80 hover:bg-orange-100/80 border border-orange-200/80 text-[#ea580c] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer tap-spring"
        >
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>{t.dropPinOnMapBtn}</span>
        </button>
      </div>
    </div>
  );

  return (
    <section
      id="hyderabad-live-map"
      aria-label={t.spotDeliveryHubTitle}
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch"
    >
      {/* Left: Instant Spot Delivery Booking Form Card */}
      <div className="lg:col-span-5 bento-card overflow-visible flex flex-col">
        <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#2563EB] border border-blue-200/80 flex items-center justify-center shrink-0">
              <Package className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-tight truncate">
                {t.spotDeliveryCardTitle}
              </h2>
              <p className="text-[11px] font-medium text-slate-500">
                ₹30 (≤3 km) + ₹8/extra km · Hyderabad
              </p>
            </div>
          </div>
        </div>

        {/* Clean Card Body */}
        <form
          onSubmit={handleContinue}
          noValidate
          className="px-5 pb-5 pt-4 sm:px-6 sm:pb-6 flex-1 flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">

            {/* 1. Toggle Tabs: I'm sending / I'm receiving */}
            <div
              role="tablist"
              aria-label={t.spotDeliveryCardTitle}
              className="grid grid-cols-2 gap-1 p-1.5 rounded-2xl bg-slate-100/90 border border-slate-200/80"
            >
              <button
                type="button"
                role="tab"
                aria-selected={directionMode === 'sending'}
                onClick={() => {
                  setDirectionMode('sending');
                  setAddressError(null);
                }}
                className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer tap-spring ${
                  directionMode === 'sending'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.sendingTabLabel}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={directionMode === 'receiving'}
                onClick={() => {
                  setDirectionMode('receiving');
                  setAddressError(null);
                }}
                className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer tap-spring ${
                  directionMode === 'receiving'
                    ? 'bg-white text-[#2563EB] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.receivingTabLabel}
              </button>
            </div>

            {/* 2 & 3. Editable Live Location Input + Recipient's Address Search */}
            <div className="flex items-stretch gap-3">
              {/* Vertical Dot-to-Pin Route Connector */}
              <div
                aria-hidden="true"
                className="flex flex-col items-center justify-between shrink-0 pt-11 pb-5"
              >
                <span className="w-3 h-3 rounded-full bg-[#1D6FB8] ring-4 ring-blue-100" />
                <span className="w-0.5 flex-1 my-1.5 border-l-2 border-dashed border-slate-300" />
                <span className="w-3 h-3 rounded-full bg-[#EA580C] ring-4 ring-orange-100" />
              </div>

              <div className="flex-1 min-w-0 space-y-2.5">
                {directionMode === 'sending' ? (
                  <>
                    {liveLocationBox}
                    {addressSearchBox}
                  </>
                ) : (
                  <>
                    {addressSearchBox}
                    {liveLocationBox}
                  </>
                )}
              </div>
            </div>

            {addressError && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {addressError}
              </p>
            )}

            {/* Upfront Distance & Fare Strip when route is populated */}
            {counterpartCoord && effectiveDistanceKm > 0 && (
              <div className="px-4 py-3 rounded-2xl bg-blue-50/80 border border-blue-200/80 flex items-center justify-between gap-3 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="font-mono font-bold tabular-nums text-[#2563EB]">
                    {isComputing
                      ? t.calculatingRoute
                      : `${effectiveDistanceKm.toFixed(1)} km`}
                  </span>
                  {durationMins !== null && !isComputing && (
                    <span className="text-slate-500 font-mono tabular-nums">
                      · {durationMins} min
                    </span>
                  )}
                </div>
                <span className="font-mono text-base font-extrabold tabular-nums text-[#059669]">
                  ₹{fareInr}
                </span>
              </div>
            )}
          </div>

          {/* 4. Clean Bottom Continue Button */}
          <button
            type="submit"
            disabled={isSearchingAddress}
            className="w-full min-h-[50px] px-5 py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 shadow-[0_12px_24px_-8px_rgba(37,99,235,0.45)] transition-colors disabled:opacity-60 cursor-pointer tap-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <span>
              {isSearchingAddress ? t.searchingAddress : t.continueBtnLabel}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </form>
      </div>

      {/* Right: Free Interactive OpenStreetMap via Leaflet.js */}
      <div className="lg:col-span-7 bento-card overflow-hidden flex flex-col isolate relative z-0">
        <div className="px-4 py-3 bg-slate-50/90 backdrop-blur-md border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Map tap target"
            className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white border border-slate-200 shadow-2xs"
          >
            <button
              type="button"
              onClick={() => setMapTapTarget('pickup')}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer tap-spring ${
                mapTapTarget === 'pickup'
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-current shrink-0" />
              <span>{t.pickupPointLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => setMapTapTarget('drop')}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer tap-spring ${
                mapTapTarget === 'drop'
                  ? 'bg-[#EA580C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-current shrink-0" />
              <span>{t.dropPointLabel}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setMapTapTarget('pickup');
              detectLiveLocation(true);
            }}
            disabled={locating}
            className="min-h-[36px] px-3.5 py-1.5 rounded-2xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-[#2563EB] text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer tap-spring"
          >
            <LocateFixed
              className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`}
            />
            <span>{t.useLiveLocation}</span>
          </button>
        </div>

        <div className="relative w-full h-[300px] sm:h-[380px] lg:flex-1 lg:min-h-[440px] bg-slate-100">
          <div
            id="live-osm-map"
            ref={mapContainerRef}
            className="w-full h-full"
          />
          <div className="pointer-events-none absolute bottom-6 right-3 z-[450]">
            <a
              href={googleMapsNavUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pointer-events-auto min-h-[42px] px-4 py-2 rounded-2xl bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-[0_10px_26px_-6px_rgba(29,111,184,0.75)] ring-2 ring-white/90 transition-all cursor-pointer tap-spring whitespace-nowrap"
            >
              <span aria-hidden="true">🧭</span>
              <span>Navigate in Google Maps</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
