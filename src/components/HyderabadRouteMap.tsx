import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowRight,
  Bike,
  LocateFixed,
  MapPin,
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
import { calculateDistanceKm } from '../utils/geo';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

const LEAFLET_DEFAULT_CENTER: LatLngLiteral = { lat: 17.3457, lng: 78.5522 };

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
  onBookCourierRoute: (route: RouteSelection) => void;
}

interface NominatimAddress {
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
    for (const candidate of [street, area, city]) {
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
      return parts.slice(0, 3).join(', ');
    }
  }

  if (data.display_name && data.display_name.trim()) {
    return data.display_name
      .split(',')
      .slice(0, 3)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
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
  onBookCourierRoute,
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
  const [geoError, setGeoError] = useState<string | null>(null);
  const liveInputRef = useRef<HTMLInputElement | null>(null);
  const previousLiveTextRef = useRef<string>('');

  const [counterpartCoord, setCounterpartCoord] =
    useState<LatLngLiteral | null>(null);
  const [counterpartLabel, setCounterpartLabel] = useState<string>('');
  const [addressInput, setAddressInput] = useState<string>('');
  const addressInputRef = useRef<HTMLInputElement | null>(null);

  const [suggestions, setSuggestions] = useState<AddressSuggestionItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [durationMins, setDurationMins] = useState<number | null>(null);
  const [routePath, setRoutePath] = useState<LatLngLiteral[]>([]);
  const [isComputing, setIsComputing] = useState<boolean>(false);
  const [isSearchingAddress, setIsSearchingAddress] = useState<boolean>(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [headerImgError, setHeaderImgError] = useState<boolean>(false);

  const [isTracking, setIsTracking] = useState<boolean>(false);
  const [riderStepIdx, setRiderStepIdx] = useState<number>(0);

  // Leaflet map & layer refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pickupMarkerRef = useRef<L.Marker | null>(null);
  const dropMarkerRef = useRef<L.Marker | null>(null);
  const riderMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const mapClickHandlerRef = useRef<(latlng: L.LatLng) => void>(() => {});
  const pickupDragHandlerRef = useRef<(latlng: L.LatLng) => void>(() => {});

  const resolveCoordsToReadableAddress = useCallback(
    async (pos: LatLngLiteral): Promise<string> => {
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
        // Fallback to local locality lookup if Nominatim is temporarily unreachable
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
          const pos: LatLngLiteral = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setLiveCoord(pos);
          setGpsActive(true);
          setGeoError(null);

          // Automatically pan & zoom the Leaflet map to the user's live GPS pin
          if (mapRef.current) {
            mapRef.current.flyTo([pos.lat, pos.lng], 16, { duration: 0.7 });
          }

          const readableAddress = await resolveCoordsToReadableAddress(pos);
          setLiveLocationText(readableAddress);
          setHasCustomLiveText(true);
          setLocating(false);
          pickupMarkerRef.current?.openPopup();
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

  // Keep latest map click & draggable pickup pin handlers wired cleanly
  useEffect(() => {
    mapClickHandlerRef.current = (latlng: L.LatLng) => {
      const coord: LatLngLiteral = { lat: latlng.lat, lng: latlng.lng };
      const initialLabel = `${t.mapPinLabel} (${coord.lat.toFixed(4)}, ${coord.lng.toFixed(4)})`;
      setCounterpartCoord(coord);
      setCounterpartLabel(initialLabel);
      setAddressInput(initialLabel);
      setShowSuggestions(false);
      setAddressError(null);
      setRiderStepIdx(0);
      setIsTracking(true);

      void resolveCoordsToReadableAddress(coord).then((readable) => {
        setCounterpartLabel(readable);
        setAddressInput(readable);
      });
    };

    pickupDragHandlerRef.current = (latlng: L.LatLng) => {
      const coord: LatLngLiteral = { lat: latlng.lat, lng: latlng.lng };
      if (directionMode === 'sending') {
        setLiveCoord(coord);
        setGpsActive(true);
        setGeoError(null);
        setLocating(true);
        setLiveLocationText(t.fetchingLocationLabel);
        void resolveCoordsToReadableAddress(coord).then((readable) => {
          setLiveLocationText(readable);
          setHasCustomLiveText(true);
          setLocating(false);
          pickupMarkerRef.current?.openPopup();
        });
      } else {
        setCounterpartCoord(coord);
        setAddressError(null);
        setCounterpartLabel(t.fetchingLocationLabel);
        setAddressInput(t.fetchingLocationLabel);
        void resolveCoordsToReadableAddress(coord).then((readable) => {
          setCounterpartLabel(readable);
          setAddressInput(readable);
          pickupMarkerRef.current?.openPopup();
        });
      }
    };
  }, [
    directionMode,
    resolveCoordsToReadableAddress,
    t.fetchingLocationLabel,
    t.mapPinLabel,
  ]);

  // Initialize free OpenStreetMap Leaflet map centered on Hyderabad (17.3457, 78.5522)
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [LEAFLET_DEFAULT_CENTER.lat, LEAFLET_DEFAULT_CENTER.lng],
      zoom: 14,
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

    // Ensure tiles render cleanly after responsive grid layout settles
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(container);
    window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      resizeObserver.disconnect();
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
        dropMarkerRef.current = L.marker([dropCoord.lat, dropCoord.lng], {
          icon: createPinIcon('red'),
        })
          .addTo(map)
          .bindPopup(popupHtml);
      } else {
        dropMarkerRef.current.setLatLng([dropCoord.lat, dropCoord.lng]);
        dropMarkerRef.current.setPopupContent(popupHtml);
      }
    } else if (dropMarkerRef.current) {
      dropMarkerRef.current.remove();
      dropMarkerRef.current = null;
    }
  }, [
    pickupCoord,
    dropCoord,
    pickupLabel,
    dropLabel,
    t.pickupPointLabel,
    t.dropPointLabel,
  ]);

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

      const bounds = L.latLngBounds(latLngs);
      if (bounds.isValid()) {
        mapRef.current.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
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

  // Autocomplete search using Hyderabad localities + OpenStreetMap Nominatim
  useEffect(() => {
    if (!showSuggestions) return;
    const trimmed = addressInput.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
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

    if (trimmed.length < 3) {
      setSuggestions(localMatches);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const q = lower.includes('hyderabad') ? trimmed : `${trimmed}, Hyderabad`;
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          q
        )}&countrycodes=in&limit=5&addressdetails=1&viewbox=78.15,17.65,78.80,17.15`;
        const res = await fetch(url, {
          headers: { Accept: 'application/json' },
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

        const combined: AddressSuggestionItem[] = [...localMatches];
        for (const remote of remoteMatches) {
          if (
            !combined.some(
              (c) => c.label.toLowerCase() === remote.label.toLowerCase()
            )
          ) {
            combined.push(remote);
          }
        }
        setSuggestions(combined.slice(0, 6));
      } catch {
        if (!cancelled) {
          setSuggestions(localMatches);
        }
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [addressInput, showSuggestions]);

  const handleSelectSuggestion = (sug: AddressSuggestionItem) => {
    setShowSuggestions(false);
    setSuggestions([]);
    setAddressError(null);
    setCounterpartCoord(sug.coord);
    setCounterpartLabel(sug.label);
    setAddressInput(sug.label);
    setRiderStepIdx(0);
    setIsTracking(true);
  };

  const resolveTypedAddress = async (
    query: string
  ): Promise<{ coord: LatLngLiteral; label: string } | null> => {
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

    try {
      const q = query.toLowerCase().includes('hyderabad')
        ? query
        : `${query}, Hyderabad`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        q
      )}&countrycodes=in&limit=1&addressdetails=1`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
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
      // Fall back cleanly if Nominatim search fails
    }

    return { coord: LEAFLET_DEFAULT_CENTER, label: query };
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
            <li key={`${sug.label}-${idx}`}>
              <button
                type="button"
                onClick={() => handleSelectSuggestion(sug)}
                className="w-full text-left px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 hover:bg-blue-50 transition-colors flex items-start gap-2"
              >
                <MapPin className="w-4 h-4 text-[#1D6FB8] shrink-0 mt-0.5" />
                <span>{sug.label}</span>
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

            {/* 2 & 3. Editable Live Location Input + Recipient's Address Search */}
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

      {/* Right: Free Interactive OpenStreetMap via Leaflet.js */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xs flex flex-col isolate relative z-0">
        <div
          id="live-osm-map"
          ref={mapContainerRef}
          className="w-full h-[300px] sm:h-[380px] lg:h-full lg:min-h-[480px] bg-slate-100"
        />
      </div>
    </section>
  );
}
