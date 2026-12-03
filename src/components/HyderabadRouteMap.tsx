/// <reference types="google.maps" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  MapMouseEvent,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bike,
  Compass,
  LocateFixed,
  MapPin,
  Navigation,
  Package,
  Phone,
  Route as RouteIcon,
  Zap,
} from 'lucide-react';
import { CourierDeliveryMode, Language } from '../types';
import {
  calculateCourierFare,
  CUSTOMER_CARE_PHONE,
  HYDERABAD_CENTER,
  HYDERABAD_LOCALITIES,
  HYDERABAD_LOCALITY_COORDS,
  TRANSLATIONS,
} from '../data/sspartData';

export interface RouteSelection {
  pickupLabel: string;
  dropLabel: string;
  pickupCoord: google.maps.LatLngLiteral;
  dropCoord: google.maps.LatLngLiteral;
  distanceKm: number;
  durationMins: number | null;
  fareInr: number;
  courierMode: CourierDeliveryMode;
}

interface HyderabadRouteMapProps {
  lang: Language;
  onRouteChange?: (route: RouteSelection) => void;
  onBookCourierRoute: (route: RouteSelection) => void;
}

interface RouteOverlayProps {
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
  onComputed: (
    distanceKm: number,
    durationMins: number,
    path: google.maps.LatLngLiteral[]
  ) => void;
  onError: (hasError: boolean) => void;
  onComputingChange: (loading: boolean) => void;
}

function isQuotaError(err: unknown): boolean {
  const anyErr = err as { message?: string; status?: number } | null;
  const msg = String(anyErr?.message || err || '');
  return (
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('429') ||
    anyErr?.status === 429
  );
}

function RouteOverlay({
  origin,
  destination,
  onComputed,
  onError,
  onComputingChange,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!map || !routesLib) return;

    let cancelled = false;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    onError(false);
    onComputingChange(true);

    const request = {
      origin,
      destination,
      travelMode: 'DRIVING' as const,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    (routesLib.Route as any)
      .computeRoutes(request)
      .then(({ routes }: { routes: any[] }) => {
        if (cancelled) return;
        onComputingChange(false);

        if (!routes || routes.length === 0) {
          onError(true);
          return;
        }

        const primaryRoute = routes[0];
        let extractedPath: google.maps.LatLngLiteral[] = [];

        if (typeof primaryRoute.createPolylines === 'function') {
          const newPolylines: google.maps.Polyline[] = primaryRoute.createPolylines();
          newPolylines.forEach((polyline) => {
            polyline.setOptions({
              strokeColor: '#2563eb',
              strokeOpacity: 0.92,
              strokeWeight: 5,
            });
            polyline.setMap(map);
            const pathArr = polyline.getPath()?.getArray?.() ?? [];
            pathArr.forEach((pt) => {
              extractedPath.push({ lat: pt.lat(), lng: pt.lng() });
            });
          });
          polylinesRef.current = newPolylines;
        } else if (primaryRoute.path) {
          const fallbackPoly = new google.maps.Polyline({
            path: primaryRoute.path,
            geodesic: true,
            strokeColor: '#2563eb',
            strokeOpacity: 0.92,
            strokeWeight: 5,
            map,
          });
          polylinesRef.current = [fallbackPoly];
          const pathArr = fallbackPoly.getPath()?.getArray?.() ?? [];
          pathArr.forEach((pt) => {
            extractedPath.push({ lat: pt.lat(), lng: pt.lng() });
          });
        }

        if (extractedPath.length === 0) {
          extractedPath = [origin, destination];
        }

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }

        const meters = Number(primaryRoute.distanceMeters ?? 0);
        const millis = Number(primaryRoute.durationMillis ?? 0);
        const km = Math.max(1, Math.round((meters / 1000) * 10) / 10);
        const mins = Math.max(1, Math.round(millis / 60000));
        onComputed(km, mins, extractedPath);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        onComputingChange(false);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onError(true);
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [
    map,
    routesLib,
    origin.lat,
    origin.lng,
    destination.lat,
    destination.lng,
    onComputed,
    onError,
    onComputingChange,
  ]);

  return null;
}

export function HyderabadRouteMap({
  lang,
  onRouteChange,
  onBookCourierRoute,
}: HyderabadRouteMapProps) {
  const t = TRANSLATIONS[lang];
  const apiStatus = useApiLoadingStatus();
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const [pinMode, setPinMode] = useState<'pickup' | 'drop'>('drop');
  const [courierMode, setCourierMode] =
    useState<CourierDeliveryMode>('SpotDelivery');
  const [pickupLocality, setPickupLocality] = useState<string>('');
  const [pickupCoord, setPickupCoord] = useState<google.maps.LatLngLiteral | null>(
    null
  );
  const [dropCoord, setDropCoord] = useState<google.maps.LatLngLiteral | null>(
    null
  );
  const [pickupLabel, setPickupLabel] = useState<string>('');
  const [dropLabel, setDropLabel] = useState<string>('');
  const [dropInput, setDropInput] = useState<string>('');

  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [distanceInput, setDistanceInput] = useState<string>('');
  const [durationMins, setDurationMins] = useState<number | null>(null);
  const [routePath, setRoutePath] = useState<google.maps.LatLngLiteral[]>([]);
  const [isComputing, setIsComputing] = useState<boolean>(false);
  const [isSearchingDrop, setIsSearchingDrop] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<boolean>(false);
  const [dropAddressError, setDropAddressError] = useState<string | null>(null);
  const [locating, setLocating] = useState<boolean>(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [openInfo, setOpenInfo] = useState<'pickup' | 'drop' | null>(null);

  // Live courier tracking animation along the computed route
  const [isTracking, setIsTracking] = useState<boolean>(false);
  const [riderStepIdx, setRiderStepIdx] = useState<number>(0);

  const [pickupMarkerRef, pickupMarker] = useAdvancedMarkerRef();
  const [dropMarkerRef, dropMarker] = useAdvancedMarkerRef();

  const parsedDistanceInput = Number(distanceInput);
  const effectiveDistanceKm =
    distanceInput.trim() !== '' &&
    !Number.isNaN(parsedDistanceInput) &&
    parsedDistanceInput > 0
      ? Math.max(1, Math.min(200, Math.round(parsedDistanceInput * 10) / 10))
      : distanceKm > 0
      ? Math.max(1, Math.min(200, Math.round(distanceKm * 10) / 10))
      : 1;
  const fareInr = calculateCourierFare(effectiveDistanceKm, courierMode);

  useEffect(() => {
    onRouteChange?.({
      pickupLabel,
      dropLabel,
      pickupCoord: pickupCoord ?? HYDERABAD_CENTER,
      dropCoord: dropCoord ?? HYDERABAD_CENTER,
      distanceKm: distanceInput.trim() !== '' || distanceKm > 0 ? effectiveDistanceKm : 0,
      durationMins,
      fareInr,
      courierMode,
    });
  }, [
    pickupLabel,
    dropLabel,
    pickupCoord,
    dropCoord,
    distanceKm,
    distanceInput,
    effectiveDistanceKm,
    durationMins,
    fareInr,
    courierMode,
    onRouteChange,
  ]);

  // Animate courier rider along routePath when live tracking is active
  useEffect(() => {
    if (!isTracking || routePath.length < 2) return;

    const timer = window.setInterval(() => {
      setRiderStepIdx((prev) => (prev + 1) % routePath.length);
    }, 600);

    return () => window.clearInterval(timer);
  }, [isTracking, routePath]);

  // Fetch Places API (New) Autocomplete suggestions when typing drop address
  useEffect(() => {
    if (!placesLib || !showSuggestions) return;
    const trimmed = dropInput.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          locationBias: HYDERABAD_CENTER,
          includedRegionCodes: ['in'],
        });
        setSuggestions(res.suggestions ?? []);
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSuggestions([]);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [placesLib, dropInput, showSuggestions]);

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!suggestion.placePrediction) return;
    setShowSuggestions(false);
    setSuggestions([]);
    setDropAddressError(null);

    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location'],
      });
      sessionTokenRef.current = null;

      if (place.location) {
        const coord = {
          lat: place.location.lat(),
          lng: place.location.lng(),
        };
        const label =
          place.formattedAddress ||
          place.displayName ||
          suggestion.placePrediction.text.text;
        setDropCoord(coord);
        setDropLabel(label);
        setDropInput(label);
        setRiderStepIdx(0);
        setIsTracking(true);
      }
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setDropAddressError(t.invalidDropAddress);
    }
  };

  const handleUseLiveLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError(t.locationDeniedError);
      return;
    }

    setLocating(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const pos = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setPickupCoord(pos);
        setPickupLabel(t.gpsAutoSetLabel);
        setPickupLocality('');
        setLocating(false);
        if (map) {
          map.panTo(pos);
        }
      },
      () => {
        setLocating(false);
        setGeoError(t.locationDeniedError);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [map, t.gpsAutoSetLabel, t.locationDeniedError]);

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (!latLng) return;
      const coord = { lat: latLng.lat, lng: latLng.lng };
      const label = `${t.mapPinLabel} (${coord.lat.toFixed(3)}, ${coord.lng.toFixed(3)})`;

      if (pinMode === 'pickup') {
        setPickupCoord(coord);
        setPickupLabel(label);
        setPickupLocality('');
      } else {
        setDropCoord(coord);
        setDropLabel(label);
        setDropInput(label);
        setShowSuggestions(false);
      }
      setOpenInfo(null);
      setDropAddressError(null);
    },
    [pinMode, t.mapPinLabel]
  );

  const handlePickupLocalityChange = (loc: string) => {
    setPickupLocality(loc);
    setPickupLabel(loc);
    if (!loc) {
      setPickupCoord(null);
      return;
    }
    const coords = HYDERABAD_LOCALITY_COORDS[loc];
    if (coords) {
      setPickupCoord(coords);
      setGeoError(null);
    }
  };

  const handleCalculateRouteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = dropInput.trim();
    if (!query) {
      setDropAddressError(t.invalidDropAddress);
      return;
    }

    setDropAddressError(null);
    setShowSuggestions(false);

    // Check if query matches a known Hyderabad locality directly first
    const matchedLocality = HYDERABAD_LOCALITIES.find(
      (loc) =>
        query.toLowerCase() === loc.toLowerCase() ||
        query.toLowerCase() === `${loc.toLowerCase()}, hyderabad`
    );

    if (matchedLocality) {
      setDropCoord(HYDERABAD_LOCALITY_COORDS[matchedLocality]);
      setDropLabel(`${matchedLocality}, Hyderabad`);
      setRiderStepIdx(0);
      setIsTracking(true);
      return;
    }

    if (!placesLib) {
      setDropAddressError(t.mapsUnavailable);
      return;
    }

    setIsSearchingDrop(true);
    try {
      const textQuery = query.toLowerCase().includes('hyderabad')
        ? query
        : `${query}, Hyderabad`;

      const { places } = await placesLib.Place.searchByText({
        textQuery,
        fields: ['displayName', 'formattedAddress', 'location'],
        locationBias: HYDERABAD_CENTER,
        maxResultCount: 1,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...({ internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'] } as any),
      });

      const firstPlace = places?.[0];
      if (firstPlace?.location) {
        const coord = {
          lat: firstPlace.location.lat(),
          lng: firstPlace.location.lng(),
        };
        const resolvedLabel =
          firstPlace.formattedAddress || firstPlace.displayName || query;
        setDropCoord(coord);
        setDropLabel(resolvedLabel);
        setDropInput(resolvedLabel);
        setRiderStepIdx(0);
        setIsTracking(true);
      } else {
        setDropAddressError(t.invalidDropAddress);
      }
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setDropAddressError(t.invalidDropAddress);
    } finally {
      setIsSearchingDrop(false);
    }
  };

  const handleRouteComputed = useCallback(
    (km: number, mins: number, path: google.maps.LatLngLiteral[]) => {
      setDistanceKm(km);
      setDistanceInput(String(Math.max(1, Math.ceil(km))));
      setDurationMins(mins);
      setRoutePath(path);
      setRiderStepIdx(0);
    },
    []
  );

  const hasApiError =
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  const activeRiderCoord =
    isTracking && routePath.length > 0
      ? routePath[Math.min(riderStepIdx, routePath.length - 1)]
      : null;

  return (
    <section
      id="hyderabad-live-map"
      className="scroll-mt-20 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1D6FB8] mb-1">
            <Zap className="w-4 h-4 shrink-0" />
            <span>{t.instantBookingKicker}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            {t.spotDeliveryHubTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {t.hyderabadMapSub}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleUseLiveLocation}
            disabled={locating}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <LocateFixed className="w-4 h-4" />
            <span>{locating ? t.locatingLabel : t.useLiveLocation}</span>
          </button>

          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl"
            role="group"
            aria-label={t.tapMapHint}
          >
            <button
              type="button"
              onClick={() => setPinMode('pickup')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                pinMode === 'pickup'
                  ? 'bg-white text-blue-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.pinPickupMode}
            </button>
            <button
              type="button"
              onClick={() => setPinMode('drop')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                pinMode === 'drop'
                  ? 'bg-white text-orange-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.pinDropMode}
            </button>
          </div>
        </div>
      </div>

      {geoError && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {geoError}
        </div>
      )}

      {/* Map Viewport (explicit height prevents CF2 0x0 collapse) */}
      <div className="w-full h-[360px] sm:h-[420px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative">
        {hasApiError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-100">
            <Compass className="w-8 h-8 text-slate-400 mb-2" />
            <p className="text-sm font-semibold text-slate-800">{t.mapsUnavailable}</p>
            <p className="text-xs text-slate-500 mt-1">
              {pickupLabel} → {dropLabel}
            </p>
          </div>
        ) : (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={HYDERABAD_CENTER}
            defaultZoom={12}
            gestureHandling="greedy"
            onClick={handleMapClick}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            {pickupCoord && dropCoord && (
              <RouteOverlay
                origin={pickupCoord}
                destination={dropCoord}
                onComputed={handleRouteComputed}
                onError={setRouteError}
                onComputingChange={setIsComputing}
              />
            )}

            {/* Live Pickup Marker (Blue Dot) */}
            {pickupCoord && (
              <AdvancedMarker
                ref={pickupMarkerRef}
                position={pickupCoord}
                title={t.pickupPointLabel}
                onClick={() => setOpenInfo('pickup')}
              >
                <div className="w-5 h-5 rounded-full bg-blue-600 border-2 border-white shadow-md ring-4 ring-blue-500/30" />
              </AdvancedMarker>
            )}

            {/* Drop-off Marker (Red Dot) */}
            {dropCoord && (
              <AdvancedMarker
                ref={dropMarkerRef}
                position={dropCoord}
                title={t.dropPointLabel}
                onClick={() => setOpenInfo('drop')}
              >
                <div className="w-5 h-5 rounded-full bg-red-600 border-2 border-white shadow-md ring-4 ring-red-500/30" />
              </AdvancedMarker>
            )}

            {/* Active Courier Live Tracking Rider Marker */}
            {activeRiderCoord && (
              <AdvancedMarker
                position={activeRiderCoord}
                title={t.liveTrackingActive}
              >
                <div className="w-8 h-8 rounded-full bg-orange-600 text-white border-2 border-white shadow-lg flex items-center justify-center">
                  <Bike className="w-4 h-4" aria-hidden="true" />
                </div>
              </AdvancedMarker>
            )}

            {openInfo === 'pickup' && pickupMarker && (
              <InfoWindow
                anchor={pickupMarker}
                onCloseClick={() => setOpenInfo(null)}
              >
                <div className="text-xs text-slate-900 p-0.5">
                  <p className="font-bold text-blue-700">{t.pickupPointLabel}</p>
                  <p className="mt-0.5">{pickupLabel}</p>
                </div>
              </InfoWindow>
            )}

            {openInfo === 'drop' && dropMarker && (
              <InfoWindow
                anchor={dropMarker}
                onCloseClick={() => setOpenInfo(null)}
              >
                <div className="text-xs text-slate-900 p-0.5">
                  <p className="font-bold text-red-700">{t.dropPointLabel}</p>
                  <p className="mt-0.5">{dropLabel}</p>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        )}
      </div>

      {/* Bilingual Spot Delivery & Courier Route Form */}
      <form
        onSubmit={handleCalculateRouteSubmit}
        className="space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-[#1D6FB8] flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <label
                htmlFor="spot-service-type"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                {t.serviceTypeLabel}
              </label>
              <select
                id="spot-service-type"
                value={courierMode}
                onChange={(e) =>
                  setCourierMode(e.target.value as CourierDeliveryMode)
                }
                className="w-full h-10 px-2.5 rounded-lg bg-white border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
              >
                <option value="SpotDelivery">{t.spotDeliveryOption}</option>
                <option value="Courier">{t.standardCourierOption}</option>
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <label
                htmlFor="map-pickup-select"
                className="block text-[11px] font-semibold text-blue-800 mb-1"
              >
                {t.pickupGpsFieldLabel}
              </label>
              <select
                id="map-pickup-select"
                value={pickupLocality}
                onChange={(e) => handlePickupLocalityChange(e.target.value)}
                className="w-full h-10 px-2.5 rounded-lg bg-white border border-blue-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">
                  {pickupLabel || t.selectPickupPlaceholder}
                </option>
                {HYDERABAD_LOCALITIES.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-orange-50/60 border border-orange-200 flex items-center gap-3 relative">
            <div className="w-10 h-10 rounded-xl bg-white border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <label
                htmlFor="drop-address-input"
                className="block text-[11px] font-semibold text-orange-800 mb-1"
              >
                {t.dropAddressFieldLabel}
              </label>
              <input
                id="drop-address-input"
                type="text"
                value={dropInput}
                onChange={(e) => {
                  setDropInput(e.target.value);
                  setShowSuggestions(true);
                  setDropAddressError(null);
                }}
                onFocus={() => setShowSuggestions(true)}
                placeholder={t.spotDropPlaceholder}
                className="w-full h-10 px-2.5 rounded-lg bg-white border border-orange-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <ul
                role="listbox"
                className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto divide-y divide-slate-100"
              >
                {suggestions.map((sug, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => handleSelectSuggestion(sug)}
                      className="w-full text-left px-3.5 py-2.5 text-xs text-slate-800 hover:bg-orange-50 transition-colors"
                    >
                      {sug.placePrediction?.text.text}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {dropAddressError && (
          <p role="alert" className="text-xs font-medium text-rose-700">
            {dropAddressError}
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="submit"
            disabled={isSearchingDrop}
            className="min-h-[44px] flex-1 px-5 py-2.5 rounded-xl bg-[#1D6FB8] hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {isSearchingDrop ? t.searchingAddress : t.bookAndShowRouteBtn}
          </button>

          {isTracking && (
            <button
              type="button"
              onClick={() => setIsTracking(false)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {t.stopTracking}
            </button>
          )}
        </div>
      </form>

      {/* Live Route Telemetry, Editable Distance, Fare Box & Book Trigger */}
      <div className="pt-3 border-t border-slate-100 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2">
              <RouteIcon className="w-4 h-4 text-blue-700 shrink-0" />
              <span className="text-slate-600">{t.routeDistanceLabel}:</span>
              <span className="font-mono font-bold tabular-nums text-slate-900">
                {isComputing
                  ? t.calculatingRoute
                  : distanceInput.trim() !== '' || distanceKm > 0
                  ? `${(distanceKm > 0 ? distanceKm : effectiveDistanceKm).toFixed(1)} km`
                  : '--'}
              </span>
            </div>

            {durationMins !== null && !isComputing && (
              <div>
                <span className="text-slate-600">{t.routeDurationLabel}: </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {durationMins} min
                </span>
              </div>
            )}

            {isTracking && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <Bike className="w-3.5 h-3.5" />
                <span>{t.liveTrackingActive}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="spot-km-override"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              {t.distanceInputLabel}:
            </label>
            <input
              id="spot-km-override"
              type="number"
              min={1}
              max={200}
              step="0.1"
              value={distanceInput}
              placeholder={t.distancePlaceholder}
              onChange={(e) => {
                setDistanceInput(e.target.value);
                const val = Number(e.target.value);
                if (!Number.isNaN(val) && val > 0) {
                  setDistanceKm(Math.max(1, Math.min(200, Math.round(val * 10) / 10)));
                } else {
                  setDistanceKm(0);
                }
              }}
              className="w-36 h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono font-bold tabular-nums text-[#1D6FB8] placeholder:font-sans placeholder:font-normal placeholder:text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
            />
          </div>
        </div>

        {/* Live Fare Display Box (₹30 up to 3 km + ₹10/extra km) */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-800">
              {courierMode === 'Courier'
                ? t.courierPerKmChargeLabel
                : t.totalDeliveryChargeLabel}{' '}
              <span className="font-mono text-[#1D6FB8]">
                ({effectiveDistanceKm} km)
              </span>
            </p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {t.courierPerKmSub}
            </p>
          </div>
          <span className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums text-blue-900">
            ₹{fareInr}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              onBookCourierRoute({
                pickupLabel,
                dropLabel,
                pickupCoord: pickupCoord ?? HYDERABAD_CENTER,
                dropCoord: dropCoord ?? HYDERABAD_CENTER,
                distanceKm:
                  distanceInput.trim() !== '' || distanceKm > 0
                    ? effectiveDistanceKm
                    : 0,
                durationMins,
                fareInr,
                courierMode,
              })
            }
            className="min-h-[46px] flex-1 px-5 py-2.5 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
          >
            {courierMode === 'Courier'
              ? t.bookCourierBtnLabel
              : t.instantBookAtBtn}{' '}
            (₹{fareInr})
          </button>

          <a
            href={`tel:${CUSTOMER_CARE_PHONE}`}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span className="font-mono tabular-nums">
              {t.careCallLabel}: {CUSTOMER_CARE_PHONE}
            </span>
          </a>
        </div>
      </div>

      {routeError && (
        <p className="text-xs text-rose-700">{t.routeError}</p>
      )}
    </section>
  );
}
