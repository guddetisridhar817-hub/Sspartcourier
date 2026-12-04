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
  ArrowRight,
  Bike,
  Compass,
  LocateFixed,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { CourierDeliveryMode, Language } from '../types';
import {
  calculateCourierFare,
  HYDERABAD_CENTER,
  HYDERABAD_LOCALITIES,
  HYDERABAD_LOCALITY_COORDS,
  TRANSLATIONS,
} from '../data/sspartData';
import { calculateDistanceKm } from '../utils/geo';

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

interface NominatimReverseResponse {
  display_name?: string;
  address?: {
    house_number?: string;
    road?: string;
    pedestrian?: string;
    footway?: string;
    residential?: string;
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    city_district?: string;
    village?: string;
    town?: string;
    city?: string;
    state_district?: string;
    county?: string;
    state?: string;
  };
}

function formatNominatimAddress(data: NominatimReverseResponse): string | null {
  const addr = data.address;
  if (addr) {
    const street = [
      addr.house_number,
      addr.road || addr.pedestrian || addr.footway || addr.residential,
    ]
      .filter(Boolean)
      .join(' ')
      .trim();
    const area = (
      addr.neighbourhood ||
      addr.suburb ||
      addr.quarter ||
      addr.city_district ||
      addr.village ||
      addr.town ||
      ''
    ).trim();
    const city = (
      addr.city ||
      addr.town ||
      addr.village ||
      addr.state_district ||
      addr.county ||
      ''
    ).trim();
    const state = (addr.state || '').trim();

    const parts: string[] = [];
    for (const candidate of [street, area, city, state]) {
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
      return parts.join(', ');
    }
  }

  if (data.display_name && data.display_name.trim()) {
    return data.display_name.trim();
  }
  return null;
}

function findNearestLocalityLabel(pos: google.maps.LatLngLiteral): string | null {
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
          const newPolylines: google.maps.Polyline[] =
            primaryRoute.createPolylines();
          newPolylines.forEach((polyline) => {
            polyline.setOptions({
              strokeColor: '#1D6FB8',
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
            strokeColor: '#1D6FB8',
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

  const [directionMode, setDirectionMode] = useState<'sending' | 'receiving'>(
    'sending'
  );
  const [liveCoord, setLiveCoord] = useState<google.maps.LatLngLiteral>(
    HYDERABAD_CENTER
  );
  const [liveLocationText, setLiveLocationText] = useState<string>('');
  const [hasCustomLiveText, setHasCustomLiveText] = useState<boolean>(false);
  const [gpsActive, setGpsActive] = useState<boolean>(false);
  const [locating, setLocating] = useState<boolean>(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const liveInputRef = useRef<HTMLInputElement | null>(null);
  const previousLiveTextRef = useRef<string>('');

  const [counterpartCoord, setCounterpartCoord] =
    useState<google.maps.LatLngLiteral | null>(null);
  const [counterpartLabel, setCounterpartLabel] = useState<string>('');
  const [addressInput, setAddressInput] = useState<string>('');
  const addressInputRef = useRef<HTMLInputElement | null>(null);

  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [durationMins, setDurationMins] = useState<number | null>(null);
  const [routePath, setRoutePath] = useState<google.maps.LatLngLiteral[]>([]);
  const [isComputing, setIsComputing] = useState<boolean>(false);
  const [isSearchingAddress, setIsSearchingAddress] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<boolean>(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [openInfo, setOpenInfo] = useState<'pickup' | 'drop' | null>(null);
  const [headerImgError, setHeaderImgError] = useState<boolean>(false);

  const [isTracking, setIsTracking] = useState<boolean>(false);
  const [riderStepIdx, setRiderStepIdx] = useState<number>(0);

  const [pickupMarkerRef, pickupMarker] = useAdvancedMarkerRef();
  const [dropMarkerRef, dropMarker] = useAdvancedMarkerRef();

  const resolveCoordsToReadableAddress = useCallback(
    async (pos: google.maps.LatLngLiteral): Promise<string> => {
      try {
        const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
          String(pos.lat)
        )}&lon=${encodeURIComponent(String(pos.lng))}&addressdetails=1`;
        const response = await fetch(nominatimUrl, {
          headers: {
            Accept: 'application/json',
          },
        });
        if (response.ok) {
          const data = (await response.json()) as NominatimReverseResponse;
          const formatted = formatNominatimAddress(data);
          if (formatted) {
            return formatted;
          }
        }
      } catch {
        // Fallback to Places / locality lookup if Nominatim is temporarily unreachable
      }

      if (placesLib) {
        try {
          const { places } = await placesLib.Place.searchNearby({
            locationRestriction: { center: pos, radius: 150 },
            fields: ['displayName', 'formattedAddress'],
            maxResultCount: 1,
            rankPreference: 'DISTANCE',
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ...({ internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'] } as any),
          });
          const nearest = places?.[0];
          const readable =
            nearest?.formattedAddress || nearest?.displayName || '';
          if (readable.trim()) {
            return readable.trim();
          }
        } catch (err) {
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
        }
      }

      const nearbyLocality = findNearestLocalityLabel(pos);
      if (nearbyLocality) {
        return nearbyLocality;
      }

      return `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}`;
    },
    [placesLib]
  );

  const detectLiveLocation = useCallback(
    (userTriggered: boolean) => {
      if (!navigator.geolocation) {
        setGpsActive(false);
        if (userTriggered) {
          setGeoError(t.gpsUnsupportedError);
        }
        return;
      }

      previousLiveTextRef.current =
        liveLocationText === t.fetchingLocationLabel ? '' : liveLocationText;
      setLocating(true);
      setLiveLocationText(t.fetchingLocationLabel);
      if (userTriggered) {
        setGeoError(null);
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const pos = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setLiveCoord(pos);
          setGpsActive(true);
          setGeoError(null);
          if (userTriggered && map) {
            map.panTo(pos);
          }

          const readableAddress = await resolveCoordsToReadableAddress(pos);
          setLiveLocationText(readableAddress);
          setHasCustomLiveText(true);
          setLocating(false);
        },
        (error) => {
          setLocating(false);
          setGpsActive(false);
          setLiveLocationText(previousLiveTextRef.current);
          if (!userTriggered) return;

          if (error.code === error.PERMISSION_DENIED) {
            setGeoError(t.locationDeniedError);
          } else if (error.code === error.POSITION_UNAVAILABLE) {
            setGeoError(t.gpsUnavailableError);
          } else if (error.code === error.TIMEOUT) {
            setGeoError(t.gpsTimeoutError);
          } else {
            setGeoError(t.locationDeniedError);
          }
          liveInputRef.current?.focus();
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: userTriggered ? 0 : 60000,
        }
      );
    },
    [
      liveLocationText,
      map,
      resolveCoordsToReadableAddress,
      t.fetchingLocationLabel,
      t.gpsTimeoutError,
      t.gpsUnavailableError,
      t.gpsUnsupportedError,
      t.locationDeniedError,
    ]
  );

  // Auto-populate address on mount only if geolocation permission is already granted
  useEffect(() => {
    if (!navigator.permissions?.query) return;
    let active = true;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (active && status.state === 'granted') {
          detectLiveLocation(false);
        }
      })
      .catch(() => {
        // Wait for explicit GPS button click
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isFetchingLocation =
    locating || liveLocationText.trim() === t.fetchingLocationLabel;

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

  // Compute fallback road estimate immediately whenever both coordinates are set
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
      pickupCoord: pickupCoord ?? HYDERABAD_CENTER,
      dropCoord: dropCoord ?? HYDERABAD_CENTER,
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

  useEffect(() => {
    if (!isTracking || routePath.length < 2) return;
    const timer = window.setInterval(() => {
      setRiderStepIdx((prev) => (prev + 1) % routePath.length);
    }, 600);
    return () => window.clearInterval(timer);
  }, [isTracking, routePath]);

  // Fetch Places API (New) Autocomplete suggestions when typing address
  useEffect(() => {
    if (!placesLib || !showSuggestions) return;
    const trimmed = addressInput.trim();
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
    }, 260);

    return () => window.clearTimeout(timer);
  }, [placesLib, addressInput, showSuggestions]);

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!suggestion.placePrediction) return;
    setShowSuggestions(false);
    setSuggestions([]);
    setAddressError(null);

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
        setCounterpartCoord(coord);
        setCounterpartLabel(label);
        setAddressInput(label);
        setRiderStepIdx(0);
        setIsTracking(true);
      }
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setAddressError(t.invalidDropAddress);
    }
  };

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (!latLng) return;
      const coord = { lat: latLng.lat, lng: latLng.lng };
      const label = `${t.mapPinLabel} (${coord.lat.toFixed(3)}, ${coord.lng.toFixed(3)})`;
      setCounterpartCoord(coord);
      setCounterpartLabel(label);
      setAddressInput(label);
      setShowSuggestions(false);
      setOpenInfo(null);
      setAddressError(null);
      setRiderStepIdx(0);
      setIsTracking(true);
    },
    [t.mapPinLabel]
  );

  const resolveTypedAddress = async (
    query: string
  ): Promise<{ coord: google.maps.LatLngLiteral; label: string } | null> => {
    const matchedLocality = HYDERABAD_LOCALITIES.find(
      (loc) =>
        query.toLowerCase() === loc.toLowerCase() ||
        query.toLowerCase() === `${loc.toLowerCase()}, hyderabad` ||
        query.toLowerCase().includes(loc.toLowerCase())
    );

    if (matchedLocality) {
      const coord = HYDERABAD_LOCALITY_COORDS[matchedLocality];
      return { coord, label: `${matchedLocality}, Hyderabad` };
    }

    if (!placesLib) {
      return { coord: HYDERABAD_CENTER, label: query };
    }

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
      const label =
        firstPlace.formattedAddress || firstPlace.displayName || query;
      return { coord, label };
    }

    return { coord: HYDERABAD_CENTER, label: query };
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = addressInput.trim();
    if (!query) {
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
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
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
        : resolvedCoord ?? HYDERABAD_CENTER;
    const finalDropCoord =
      directionMode === 'sending'
        ? resolvedCoord ?? HYDERABAD_CENTER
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

  const handleRouteComputed = useCallback(
    (km: number, mins: number, path: google.maps.LatLngLiteral[]) => {
      setDistanceKm(km);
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

  const liveLocationBox = (
    <div className="relative flex items-center">
      <input
        ref={liveInputRef}
        id="spot-live-location-input"
        type="text"
        value={liveLocationText}
        readOnly={locating}
        onChange={(e) => {
          setLiveLocationText(e.target.value);
          setHasCustomLiveText(true);
          setGpsActive(false);
          if (geoError) setGeoError(null);
        }}
        placeholder={
          directionMode === 'sending'
            ? t.pickupYourLocationValue
            : t.dropYourLocationValue
        }
        aria-label={
          directionMode === 'sending'
            ? t.pickupYourLocationValue
            : t.dropYourLocationValue
        }
        className={`w-full min-h-[48px] pl-3.5 pr-12 py-2.5 rounded-xl border text-sm font-medium placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D6FB8] focus:border-[#1D6FB8] ${
          locating
            ? 'bg-blue-50/40 border-blue-200 text-slate-600'
            : gpsActive
              ? 'bg-blue-50/50 border-blue-200 text-slate-900'
              : 'bg-white border-slate-300 text-slate-900'
        }`}
      />
      <button
        type="button"
        onClick={() => detectLiveLocation(true)}
        disabled={locating}
        title={t.useLiveLocation}
        aria-label={t.useLiveLocation}
        className={`absolute right-1.5 min-h-[38px] min-w-[38px] rounded-lg border flex items-center justify-center transition-colors shrink-0 disabled:opacity-60 cursor-pointer ${
          gpsActive
            ? 'bg-[#1D6FB8] border-[#1D6FB8] text-white hover:bg-[#1557b0]'
            : 'bg-white border-slate-200 hover:border-blue-300 text-[#1D6FB8]'
        }`}
      >
        <LocateFixed className={`w-4 h-4 ${locating ? 'animate-spin' : ''}`} />
      </button>
    </div>
  );

  const addressSearchBox = (
    <div className="relative">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
        <input
          ref={addressInputRef}
          id="spot-recipient-address"
          type="text"
          value={addressInput}
          onChange={(e) => {
            setAddressInput(e.target.value);
            setCounterpartCoord(null);
            setShowSuggestions(true);
            if (addressError) setAddressError(null);
          }}
          onFocus={() => setShowSuggestions(true)}
          placeholder={
            directionMode === 'sending'
              ? t.recipientsAddressPlaceholder
              : t.sendersAddressPlaceholder
          }
          aria-label={
            directionMode === 'sending'
              ? t.recipientsAddressPlaceholder
              : t.sendersAddressPlaceholder
          }
          className="w-full min-h-[48px] pl-10 pr-9 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8] focus:border-[#1D6FB8]"
        />
        {addressInput && (
          <button
            type="button"
            onClick={() => {
              setAddressInput('');
              setCounterpartCoord(null);
              setCounterpartLabel('');
              setDistanceKm(0);
              setDurationMins(null);
              setSuggestions([]);
              setIsTracking(false);
              addressInputRef.current?.focus();
            }}
            aria-label="Clear address"
            className="absolute right-2.5 w-7 h-7 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {showSuggestions && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto divide-y divide-slate-100"
        >
          {suggestions.map((sug, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => handleSelectSuggestion(sug)}
                className="w-full text-left px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 hover:bg-blue-50 transition-colors flex items-start gap-2"
              >
                <MapPin className="w-4 h-4 text-[#1D6FB8] shrink-0 mt-0.5" />
                <span>{sug.placePrediction?.text.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <section
      id="hyderabad-live-map"
      aria-label={t.spotDeliveryHubTitle}
      className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
    >
      {/* Left: Clean Illustrated Instant Spot Delivery Card */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xs flex flex-col">
        {/* Top Illustration with Curved White Bottom Edge */}
        <div className="relative w-full aspect-[16/9] bg-sky-50 overflow-hidden shrink-0">
          {!headerImgError ? (
            <img
              src="/assets/aistudio/1796373661989_e2b78981.png"
              alt="Sspart Instant Spot Delivery and Courier illustration"
              referrerPolicy="no-referrer"
              onError={() => setHeaderImgError(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-sky-100 via-blue-50 to-indigo-100 flex items-center justify-center p-6">
              <Bike className="w-12 h-12 text-[#1D6FB8]" />
            </div>
          )}
          <svg
            viewBox="0 0 1440 110"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute -bottom-px left-0 w-full h-7 sm:h-8 pointer-events-none"
          >
            <path
              d="M0,78 Q720,0 1440,78 L1440,110 L0,110 Z"
              fill="#ffffff"
            />
          </svg>
        </div>

        {/* Clean Card Body */}
        <form
          onSubmit={handleContinue}
          noValidate
          className="px-5 pb-5 pt-1 sm:px-6 sm:pb-6 flex-1 flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">
            <div className="text-center">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {t.spotDeliveryCardTitle}
              </h2>
            </div>

            {/* 1. Toggle Tabs: I'm sending / I'm receiving */}
            <div
              role="tablist"
              aria-label={t.spotDeliveryCardTitle}
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={directionMode === 'sending'}
                onClick={() => {
                  setDirectionMode('sending');
                  setAddressError(null);
                }}
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  directionMode === 'sending'
                    ? 'bg-white text-[#1D6FB8] shadow-xs'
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
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  directionMode === 'receiving'
                    ? 'bg-white text-[#1D6FB8] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.receivingTabLabel}
              </button>
            </div>

            {/* 2 & 3. Auto Live Location Input + Recipient's Address Search */}
            <div className="flex items-stretch gap-3">
              {/* Vertical Dot-to-Pin Route Connector */}
              <div
                aria-hidden="true"
                className="flex flex-col items-center justify-between py-4 shrink-0"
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

            {geoError && (
              <p
                role="alert"
                className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
              >
                {geoError}
              </p>
            )}

            {addressError && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {addressError}
              </p>
            )}

            {/* Upfront Distance & Fare Strip when route is populated */}
            {counterpartCoord && effectiveDistanceKm > 0 && (
              <div className="px-3.5 py-2.5 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center justify-between gap-3 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="font-mono font-bold tabular-nums text-[#1D6FB8]">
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
                <span className="font-mono text-base font-extrabold tabular-nums text-emerald-700">
                  ₹{fareInr}
                </span>
              </div>
            )}
          </div>

          {/* 4. Clean Bottom Continue Button */}
          <button
            type="submit"
            disabled={isSearchingAddress}
            className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D6FB8]"
          >
            <span>
              {isSearchingAddress ? t.searchingAddress : t.continueBtnLabel}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </form>
      </div>

      {/* Right: Live Hyderabad Route Map */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xs flex flex-col min-h-[320px] sm:min-h-[380px] lg:min-h-full">
        <div className="flex-1 w-full relative min-h-[320px]">
          {hasApiError ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-100">
              <Compass className="w-8 h-8 text-slate-400 mb-2" />
              <p className="text-sm font-semibold text-slate-800">
                {t.mapsUnavailable}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {pickupLabel} → {dropLabel || t.recipientsAddressPlaceholder}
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

        {routeError && (
          <p className="px-4 py-2 text-xs text-rose-700 bg-rose-50 border-t border-rose-100">
            {t.routeError}
          </p>
        )}
      </div>
    </section>
  );
}
