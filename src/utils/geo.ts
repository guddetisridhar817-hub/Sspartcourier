import {
  HYDERABAD_CENTER,
  HYDERABAD_LOCALITY_COORDS,
} from '../data/sspartData';

const EXTRA_AREA_ALIASES: Record<string, { lat: number; lng: number }> = {
  వనస్థలీపురం: HYDERABAD_LOCALITY_COORDS.Vanasthalipuram,
  'ఎల్బీ నగర్': HYDERABAD_LOCALITY_COORDS['LB Nagar'],
  'ఎల్ బి నగర్': HYDERABAD_LOCALITY_COORDS['LB Nagar'],
  అమీర్‌పేట్: HYDERABAD_LOCALITY_COORDS.Ameerpet,
  దిల్‌సుఖ్‌నగర్: HYDERABAD_LOCALITY_COORDS.Dilsukhnagar,
  మాదాపూర్: HYDERABAD_LOCALITY_COORDS.Madhapur,
  కూకట్‌పల్లి: HYDERABAD_LOCALITY_COORDS.Kukatpally,
  సికింద్రాబాద్: HYDERABAD_LOCALITY_COORDS.Secunderabad,
  గచ్చిబౌలి: HYDERABAD_LOCALITY_COORDS.Gachibowli,
  ఉప్పల్: HYDERABAD_LOCALITY_COORDS.Uppal,
  'జూబ్లీ హిల్స్': HYDERABAD_LOCALITY_COORDS['Jubilee Hills'],
  'బంజారా హిల్స్': HYDERABAD_LOCALITY_COORDS['Banjara Hills'],
  మియాపూర్: HYDERABAD_LOCALITY_COORDS.Miyapur,
  turkayamjal: { lat: 17.2775, lng: 78.5878 },
  తుర్కయంజాల్: { lat: 17.2775, lng: 78.5878 },
  hayathnagar: { lat: 17.3266, lng: 78.6056 },
  హయత్‌నగర్: { lat: 17.3266, lng: 78.6056 },
  'hitec city': HYDERABAD_LOCALITY_COORDS.Madhapur,
  hitech: HYDERABAD_LOCALITY_COORDS.Madhapur,
  begumpet: { lat: 17.4436, lng: 78.4616 },
  abids: { lat: 17.3905, lng: 78.4774 },
  koti: { lat: 17.3834, lng: 78.4864 },
  mehdipatnam: { lat: 17.3958, lng: 78.4312 },
  shamshabad: { lat: 17.2544, lng: 78.4048 },
};

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function resolveHyderabadCoords(text?: string): {
  lat: number;
  lng: number;
} {
  if (!text) return HYDERABAD_CENTER;
  const normalized = text.trim().toLowerCase();
  if (!normalized) return HYDERABAD_CENTER;

  for (const [locality, coord] of Object.entries(HYDERABAD_LOCALITY_COORDS)) {
    if (normalized.includes(locality.toLowerCase())) {
      return coord;
    }
  }

  for (const [alias, coord] of Object.entries(EXTRA_AREA_ALIASES)) {
    if (normalized.includes(alias.toLowerCase())) {
      return coord;
    }
  }

  return HYDERABAD_CENTER;
}

export function generateFourDigitOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function buildGoogleMapsDirectionsUrl(
  origin: { lat: number; lng: number } | string | null | undefined,
  destination: { lat: number; lng: number } | string,
  waypoints?: Array<{ lat: number; lng: number } | string>
): string {
  const formatLoc = (loc: { lat: number; lng: number } | string): string => {
    if (typeof loc === 'string') return encodeURIComponent(loc);
    return `${loc.lat.toFixed(6)},${loc.lng.toFixed(6)}`;
  };

  const parts: string[] = ['api=1'];
  if (origin) {
    parts.push(`origin=${formatLoc(origin)}`);
  }
  parts.push(`destination=${formatLoc(destination)}`);
  if (waypoints && waypoints.length > 0) {
    parts.push(`waypoints=${waypoints.map(formatLoc).join('%7C')}`);
  }
  parts.push('travelmode=driving');

  return `https://www.google.com/maps/dir/?${parts.join('&')}`;
}

export function buildGoogleMapsPinUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}
