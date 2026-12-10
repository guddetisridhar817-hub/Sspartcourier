import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentSnapshot,
} from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Languages,
  LogIn,
  LogOut,
  Phone,
  X,
} from 'lucide-react';
import { AppInfoRatesModal } from './components/AppInfoRatesModal';
import { DeliveryPartnerView } from './components/DeliveryPartnerView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PartnerPromoCarousel } from './components/PartnerPromoCarousel';
import { PartnerSplashModal } from './components/PartnerSplashModal';
import { SspartLogo } from './components/SspartLogo';
import { CUSTOMER_CARE_PHONE, PARTNER_TRANSLATIONS } from './data/sspartData';
import {
  BOOKINGS_COLLECTION,
  buildValidatedPartnerDoc,
  CURRENT_BOOKING_EPOCH,
  db,
  FRESH_START_CUTOFF_MS,
  isOfflineFirestoreError,
  isPermissionFirestoreError,
  logFirestoreError,
  OperationType,
  SSPART_BOOKINGS_COLLECTION,
  SSPART_COURIER_DISPATCH_COLLECTION,
  SSPART_PARTNERS_COLLECTION,
} from './firebase';
import type {
  Booking,
  BookingStatus,
  CourierDeliveryMode,
  CourierDispatchOrder,
  DeliveryPartner,
  Language,
} from './types';
import {
  playPartnerDutyRingtone,
  stopRiderDispatchRingtone,
  unlockAlertAudioAndNotifications,
} from './utils/bookingAlert';
import { calculateDistanceKm, resolveHyderabadCoords } from './utils/geo';
import {
  hashPartnerPassword,
  verifyPartnerPassword,
} from './utils/passwordCrypto';

const STORAGE_KEYS = {
  lang: 'sspart_customer_lang_v1',
  partnerSession: 'sspart_partner_session_v2',
  partnerDocId: 'sspart_partner_doc_id_v1',
  pickedUpIds: 'sspart_partner_picked_up_v1',
  freshResetEpoch: 'sspart_fresh_reset_epoch_v3',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function removeFromStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function ensureFreshEpochStorage(): void {
  try {
    const targetEpoch = String(CURRENT_BOOKING_EPOCH);
    if (
      window.localStorage.getItem(STORAGE_KEYS.freshResetEpoch) !== targetEpoch
    ) {
      window.localStorage.removeItem(STORAGE_KEYS.pickedUpIds);
      window.localStorage.setItem(STORAGE_KEYS.freshResetEpoch, targetEpoch);
    }
  } catch {
    // ignore storage errors
  }
}

function isAfterFreshCutoff(item: { createdAtMs?: number }): boolean {
  return (item.createdAtMs ?? 0) >= FRESH_START_CUTOFF_MS;
}

function readFirstString(
  data: Record<string, unknown>,
  ...keys: string[]
): string {
  for (const key of keys) {
    const val = data[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

function readFirstNumber(
  data: Record<string, unknown>,
  ...keys: string[]
): number | undefined {
  for (const key of keys) {
    const val = data[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
    if (typeof val === 'string' && val.trim().length > 0) {
      const parsed = Number(val.replace(/[^0-9.-]/g, ''));
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return undefined;
}

function readCoordPair(
  data: Record<string, unknown>,
  latKey: string,
  lngKey: string,
  nestedKeys: string[]
): { lat?: number; lng?: number } {
  let lat = readFirstNumber(data, latKey);
  let lng = readFirstNumber(data, lngKey);
  if (lat !== undefined && lng !== undefined) {
    return { lat, lng };
  }
  for (const nestedKey of nestedKeys) {
    const nested = data[nestedKey];
    if (nested && typeof nested === 'object') {
      const obj = nested as Record<string, unknown>;
      lat = lat ?? readFirstNumber(obj, 'lat', 'latitude');
      lng = lng ?? readFirstNumber(obj, 'lng', 'lon', 'longitude');
    }
  }
  return { lat, lng };
}

function readTimestampMs(
  val: unknown,
  hasPendingWrites: boolean
): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (
    val &&
    typeof val === 'object' &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (
    val &&
    typeof val === 'object' &&
    typeof (val as { seconds?: unknown }).seconds === 'number'
  ) {
    return (val as { seconds: number }).seconds * 1000;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  if (typeof val === 'string' && val.trim().length > 0) {
    const parsed = Date.parse(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return hasPendingWrites ? Date.now() : 0;
}

function normalizeBookingStatus(raw: unknown): BookingStatus {
  if (typeof raw !== 'string') return 'pending';
  const s = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (s === 'pending' || s === 'new' || s === 'open' || s === 'requested' || s === 'created') {
    return 'pending';
  }
  if (s === 'searching_rider' || s === 'searching' || s === 'finding_rider') {
    return 'searching_rider';
  }
  if (s === 'accepted' || s === 'assigned' || s === 'rider_assigned' || s === 'confirmed') {
    return 'accepted';
  }
  if (s === 'picked_up' || s === 'pickedup' || s === 'in_transit' || s === 'on_the_way') {
    return 'picked_up';
  }
  if (s === 'delivered') return 'delivered';
  if (s === 'completed' || s === 'done') return 'completed';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  return 'pending';
}

function normalizeCourierMode(raw: unknown): CourierDeliveryMode | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (cleaned === 'spotdelivery' || cleaned === 'spot') return 'SpotDelivery';
  if (cleaned === 'samedaydelivery' || cleaned === 'sameday') {
    return 'SameDayDelivery';
  }
  if (cleaned === 'courier' || cleaned === 'parcel') return 'Courier';
  return undefined;
}

function deriveOrderNumber(
  data: Record<string, unknown>,
  docId: string
): number {
  const num = readFirstNumber(
    data,
    'orderNumber',
    'orderId',
    'bookingNumber',
    'bookingNo'
  );
  if (num !== undefined && num >= 100) {
    return Math.round(num);
  }
  let hash = 0;
  for (let i = 0; i < docId.length; i++) {
    hash = (hash * 31 + docId.charCodeAt(i)) % 9000;
  }
  return 1000 + Math.abs(hash);
}

function isDeliveryOrCourierBooking(booking: Booking): boolean {
  if (booking.type === 'courier') return true;
  if (booking.pickupLocality || booking.dropLocality) return true;
  const combined =
    `${booking.serviceId} ${booking.serviceEn} ${booking.serviceTe}`.toLowerCase();
  return (
    combined.includes('courier') ||
    combined.includes('delivery') ||
    combined.includes('parcel') ||
    combined.includes('spot') ||
    combined.includes('pickup') ||
    combined.includes('డెలివరీ') ||
    combined.includes('కొరియర్') ||
    combined.includes('పార్సెల్')
  );
}

function computeCourierFare(distanceKm: number, rawAmount?: number): number {
  if (typeof rawAmount === 'number' && rawAmount > 0) {
    return Math.round(rawAmount);
  }
  const km = Math.max(1, distanceKm);
  return km <= 3 ? 30 : Math.round(30 + (km - 3) * 8);
}

function parsePickupDropFromBooking(booking: Booking): {
  pickupLocality: string;
  dropLocality: string;
  pickupAddress: string;
  dropAddress: string;
} {
  const rawPickup = booking.pickupLocality?.trim() || '';
  const rawDrop = booking.dropLocality?.trim() || '';
  const rawPickupAddr = booking.pickupAddress?.trim() || '';
  const rawDropAddr = booking.dropAddress?.trim() || '';
  const rawAddress = booking.address?.trim() || '';

  if ((rawPickup || rawPickupAddr) && (rawDrop || rawDropAddr)) {
    return {
      pickupLocality: rawPickup || rawPickupAddr,
      dropLocality: rawDrop || rawDropAddr,
      pickupAddress: rawPickupAddr || rawAddress || rawPickup,
      dropAddress: rawDropAddr || rawDrop,
    };
  }

  const arrowParts = rawAddress
    .split(/\s*(?:→|->)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (arrowParts.length >= 2) {
    const pLoc = rawPickup || arrowParts[0];
    const dLoc = rawDrop || arrowParts.slice(1).join(' → ');
    return {
      pickupLocality: pLoc,
      dropLocality: dLoc,
      pickupAddress: rawPickupAddr || pLoc,
      dropAddress: rawDropAddr || dLoc,
    };
  }

  const pLoc = rawPickup || rawPickupAddr || rawAddress || 'Hyderabad Pickup';
  const dLoc = rawDrop || rawDropAddr || 'Hyderabad Drop';
  return {
    pickupLocality: pLoc,
    dropLocality: dLoc,
    pickupAddress: rawPickupAddr || rawAddress || pLoc,
    dropAddress: rawDropAddr || dLoc,
  };
}

function mapDocToBooking(
  snapshot: DocumentSnapshot,
  sourceCollection: 'bookings' | 'sspart_bookings' = 'sspart_bookings'
): Booking {
  const data = (snapshot.data() ?? {}) as Record<string, unknown>;
  const pickupLoc = readFirstString(
    data,
    'pickupLocality',
    'pickupArea',
    'pickupLocation',
    'pickup',
    'fromLocation',
    'fromArea',
    'from',
    'origin',
    'source'
  );
  const dropLoc = readFirstString(
    data,
    'dropLocality',
    'dropArea',
    'dropLocation',
    'drop',
    'toLocation',
    'toArea',
    'to',
    'destination'
  );
  const pickupAddr = readFirstString(
    data,
    'pickupAddress',
    'fromAddress',
    'pickupLocation',
    'pickup'
  );
  const dropAddr = readFirstString(
    data,
    'dropAddress',
    'toAddress',
    'receiverAddress',
    'dropLocation',
    'drop'
  );
  const rawAddress = readFirstString(data, 'address', 'fullAddress');
  const combinedAddress =
    rawAddress ||
    [pickupAddr || pickupLoc, dropAddr || dropLoc].filter(Boolean).join(' → ');

  const pickupCoords = readCoordPair(data, 'pickupLat', 'pickupLng', [
    'pickupCoords',
    'pickupCoordinates',
  ]);
  const dropCoords = readCoordPair(data, 'dropLat', 'dropLng', [
    'dropCoords',
    'dropCoordinates',
  ]);

  const serviceId =
    readFirstString(data, 'serviceId', 'service', 'serviceType', 'category') ||
    'spot-courier';
  const serviceEn = readFirstString(
    data,
    'serviceEn',
    'serviceName',
    'title',
    'parcelType',
    'packageType'
  );
  const serviceTe = readFirstString(data, 'serviceTe');
  const rawType = readFirstString(data, 'type', 'category', 'bookingType').toLowerCase();
  const hasRouteFields = Boolean(pickupLoc || pickupAddr) && Boolean(dropLoc || dropAddr);
  const looksLikeCourier =
    rawType === 'courier' ||
    rawType === 'parcel' ||
    rawType === 'delivery' ||
    hasRouteFields ||
    (sourceCollection === 'bookings' && rawType !== 'service');

  const baseNotes = readFirstString(
    data,
    'notes',
    'itemSummary',
    'parcelDetails',
    'packageDetails',
    'itemDescription',
    'item',
    'description',
    'instructions'
  );
  const receiverName = readFirstString(data, 'receiverName');
  const receiverPhone = readFirstString(data, 'receiverPhone', 'dropPhone');
  const receiverLine = [receiverName, receiverPhone].filter(Boolean).join(' · ');
  const notes =
    [baseNotes, receiverLine ? `Receiver: ${receiverLine}` : '']
      .filter(Boolean)
      .join(' | ') || undefined;

  const createdAtMs = readTimestampMs(
    data.createdAt ?? data.timestamp ?? data.created_at,
    snapshot.metadata.hasPendingWrites
  );
  const createdAtLabel =
    readFirstString(data, 'createdAtLabel', 'dateLabel') ||
    (createdAtMs > 0
      ? new Date(createdAtMs).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Today');

  return {
    id: deriveOrderNumber(data, snapshot.id),
    docId: snapshot.id,
    ownerUid: readFirstString(data, 'ownerUid', 'userId', 'customerId', 'uid') || undefined,
    serviceId,
    serviceTe,
    serviceEn,
    customer: readFirstString(
      data,
      'customer',
      'customerName',
      'senderName',
      'name',
      'userName',
      'contactName'
    ),
    phone: readFirstString(
      data,
      'phone',
      'customerPhone',
      'senderPhone',
      'mobile',
      'phoneNumber',
      'contactPhone'
    ),
    address: combinedAddress,
    pickupLocality: pickupLoc || pickupAddr || undefined,
    dropLocality: dropLoc || dropAddr || undefined,
    pickupAddress: pickupAddr || undefined,
    dropAddress: dropAddr || undefined,
    pickupLat: pickupCoords.lat,
    pickupLng: pickupCoords.lng,
    dropLat: dropCoords.lat,
    dropLng: dropCoords.lng,
    pickupOtp: readFirstString(data, 'pickupOtp', 'otp', 'verificationOtp') || undefined,
    courierMode: normalizeCourierMode(
      data.courierMode ?? data.deliveryMode ?? data.mode ?? data.serviceType
    ),
    distanceKm: readFirstNumber(data, 'distanceKm', 'distance', 'km', 'tripDistance'),
    estimatedAmount:
      readFirstNumber(
        data,
        'estimatedAmount',
        'fare',
        'totalFare',
        'amount',
        'totalAmount',
        'price',
        'cost',
        'deliveryFee'
      ) ?? 0,
    timeSlot: readFirstString(data, 'timeSlot', 'slot') || 'asap',
    notes,
    type: looksLikeCourier ? 'courier' : 'service',
    status: normalizeBookingStatus(data.status),
    createdAt: createdAtLabel,
    createdAtMs,
    acceptedByUid: readFirstString(data, 'acceptedByUid', 'riderUid') || undefined,
    acceptedByPartnerId:
      readFirstString(data, 'acceptedByPartnerId', 'riderId', 'partnerId') || undefined,
    acceptedByName: readFirstString(data, 'acceptedByName', 'riderName', 'partnerName') || undefined,
    acceptedByPhone:
      readFirstString(data, 'acceptedByPhone', 'riderPhone', 'partnerPhone') || undefined,
    acceptedByBikeNumber:
      readFirstString(data, 'acceptedByBikeNumber', 'riderBikeNumber', 'bikeNumber') || undefined,
    bookingEpoch: readFirstNumber(data, 'bookingEpoch'),
    sourceCollection,
  };
}

function mapDocToCourierDispatch(
  snapshot: DocumentSnapshot
): CourierDispatchOrder {
  const data = (snapshot.data() ?? {}) as Record<string, unknown>;
  const ts = data.createdAt instanceof Timestamp ? data.createdAt : null;
  const courierMode: CourierDeliveryMode =
    data.courierMode === 'Courier' || data.courierMode === 'SameDayDelivery'
      ? data.courierMode
      : 'SpotDelivery';

  return {
    docId: snapshot.id,
    bookingId:
      typeof data.bookingId === 'string' ? data.bookingId : snapshot.id,
    orderNumber: typeof data.orderNumber === 'number' ? data.orderNumber : 1001,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : '',
    pickupLocality:
      typeof data.pickupLocality === 'string' ? data.pickupLocality : '',
    dropLocality:
      typeof data.dropLocality === 'string' ? data.dropLocality : '',
    pickupLat: typeof data.pickupLat === 'number' ? data.pickupLat : undefined,
    pickupLng: typeof data.pickupLng === 'number' ? data.pickupLng : undefined,
    dropLat: typeof data.dropLat === 'number' ? data.dropLat : undefined,
    dropLng: typeof data.dropLng === 'number' ? data.dropLng : undefined,
    courierMode,
    distanceKm: typeof data.distanceKm === 'number' ? data.distanceKm : 3,
    estimatedAmount:
      typeof data.estimatedAmount === 'number' ? data.estimatedAmount : 30,
    itemSummary:
      typeof data.itemSummary === 'string' ? data.itemSummary : undefined,
    status: (typeof data.status === 'string'
      ? data.status
      : 'pending') as BookingStatus,
    createdAtLabel:
      typeof data.createdAtLabel === 'string' ? data.createdAtLabel : 'Today',
    acceptedByUid:
      typeof data.acceptedByUid === 'string' ? data.acceptedByUid : undefined,
    acceptedByPartnerId:
      typeof data.acceptedByPartnerId === 'string'
        ? data.acceptedByPartnerId
        : undefined,
    acceptedByName:
      typeof data.acceptedByName === 'string' ? data.acceptedByName : undefined,
    acceptedByPhone:
      typeof data.acceptedByPhone === 'string'
        ? data.acceptedByPhone
        : undefined,
    acceptedByBikeNumber:
      typeof data.acceptedByBikeNumber === 'string'
        ? data.acceptedByBikeNumber
        : undefined,
    createdAtMs: ts
      ? ts.toMillis()
      : snapshot.metadata.hasPendingWrites
      ? Date.now()
      : 0,
    bookingEpoch:
      typeof data.bookingEpoch === 'number' ? data.bookingEpoch : undefined,
  };
}

function mapDocToPartner(snapshot: DocumentSnapshot): DeliveryPartner {
  const data = (snapshot.data() ?? {}) as Record<string, unknown>;
  const rawStatus =
    typeof data.status === 'string' ? data.status.trim().toLowerCase() : 'pending';
  const normalizedStatus: DeliveryPartner['status'] =
    rawStatus === 'approved' || rawStatus === 'active'
      ? 'approved'
      : rawStatus === 'rejected'
      ? 'rejected'
      : 'pending';
  const createdTs = data.createdAt instanceof Timestamp ? data.createdAt : null;
  const locTs =
    data.lastLocationAt instanceof Timestamp ? data.lastLocationAt : null;

  return {
    uid: typeof data.uid === 'string' ? data.uid : snapshot.id,
    partnerId:
      typeof data.partnerId === 'string' ? data.partnerId : 'SSP-0000',
    name: typeof data.name === 'string' ? data.name : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    area: typeof data.area === 'string' ? data.area : 'Hyderabad',
    bikeNumber:
      typeof data.bikeNumber === 'string' ? data.bikeNumber : 'BIKE',
    status: normalizedStatus,
    isOnline: Boolean(data.isOnline),
    lat: typeof data.lat === 'number' ? data.lat : undefined,
    lng: typeof data.lng === 'number' ? data.lng : undefined,
    lastLocationAtMs: locTs ? locTs.toMillis() : undefined,
    createdAtMs: createdTs ? createdTs.toMillis() : undefined,
  };
}

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
}

export default function App() {
  const [lang, setLang] = useState<Language>(() =>
    loadFromStorage<Language>(STORAGE_KEYS.lang, 'te')
  );

  const [partnerProfile, setPartnerProfile] = useState<DeliveryPartner | null>(
    () =>
      loadFromStorage<DeliveryPartner | null>(STORAGE_KEYS.partnerSession, null)
  );
  const [partnerDocId, setPartnerDocId] = useState<string | null>(() => {
    const storedId = loadFromStorage<string | null>(
      STORAGE_KEYS.partnerDocId,
      null
    );
    if (storedId) return storedId;
    const storedProfile = loadFromStorage<DeliveryPartner | null>(
      STORAGE_KEYS.partnerSession,
      null
    );
    return storedProfile?.uid ?? null;
  });
  const [pickedUpBookingIds, setPickedUpBookingIds] = useState<string[]>(() => {
    ensureFreshEpochStorage();
    return loadFromStorage<string[]>(STORAGE_KEYS.pickedUpIds, []);
  });
  const [sharedBookings, setSharedBookings] = useState<Booking[]>([]);
  const [liveCourierBookings, setLiveCourierBookings] = useState<Booking[]>([]);
  const [rawCourierDispatches, setRawCourierDispatches] = useState<
    CourierDispatchOrder[]
  >([]);
  const [riderCoords, setRiderCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [alertsReady, setAlertsReady] = useState(() =>
    Boolean(
      loadFromStorage<DeliveryPartner | null>(
        STORAGE_KEYS.partnerSession,
        null
      )
    )
  );

  const wakeLockSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const lastGpsSyncMsRef = useRef<number>(0);

  const [toastState, setToastState] = useState<{
    message: string;
    variant: 'success' | 'error';
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [showWelcomeSplash, setShowWelcomeSplash] = useState<boolean>(() => {
    const storedProfile = loadFromStorage<DeliveryPartner | null>(
      STORAGE_KEYS.partnerSession,
      null
    );
    const storedDocId = loadFromStorage<string | null>(
      STORAGE_KEYS.partnerDocId,
      null
    );
    return !(storedProfile && (storedDocId || storedProfile.uid));
  });
  const [showAppInfoRates, setShowAppInfoRates] = useState(false);

  const pt = PARTNER_TRANSLATIONS[lang];

  const isPartnerLoggedIn = Boolean(partnerDocId && partnerProfile);
  const isPartnerApproved = Boolean(
    isPartnerLoggedIn && partnerProfile?.status === 'approved'
  );

  const allCourierBookings = useMemo<Booking[]>(() => {
    const byId = new Map<string, Booking>();
    for (const b of liveCourierBookings) {
      const key = b.docId || String(b.id);
      if (key) byId.set(key, b);
    }
    for (const b of sharedBookings) {
      const key = b.docId || String(b.id);
      if (!key) continue;
      const existing = byId.get(key);
      if (!existing) {
        byId.set(key, b);
      } else {
        byId.set(key, {
          ...existing,
          ...b,
          customer: b.customer || existing.customer,
          phone: b.phone || existing.phone,
          address: b.address || existing.address,
          pickupLocality: b.pickupLocality || existing.pickupLocality,
          dropLocality: b.dropLocality || existing.dropLocality,
          pickupAddress: b.pickupAddress || existing.pickupAddress,
          dropAddress: b.dropAddress || existing.dropAddress,
          distanceKm: b.distanceKm ?? existing.distanceKm,
          estimatedAmount: b.estimatedAmount || existing.estimatedAmount,
        });
      }
    }
    return Array.from(byId.values()).sort(
      (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
    );
  }, [sharedBookings, liveCourierBookings]);

  const courierDispatches = useMemo<CourierDispatchOrder[]>(() => {
    const dispatchByBookingId = new Map<string, CourierDispatchOrder>();
    for (const d of rawCourierDispatches) {
      dispatchByBookingId.set(d.bookingId || d.docId || '', d);
    }

    const merged: CourierDispatchOrder[] = [];
    const seenIds = new Set<string>();

    for (const b of allCourierBookings) {
      const bookingId = b.docId || String(b.id);
      if (!bookingId) continue;
      seenIds.add(bookingId);
      const paired = dispatchByBookingId.get(bookingId);
      const parsed = parsePickupDropFromBooking(b);

      const pickupLocality = paired?.pickupLocality || parsed.pickupLocality;
      const dropLocality = paired?.dropLocality || parsed.dropLocality;
      const pickupLat = b.pickupLat ?? paired?.pickupLat;
      const pickupLng = b.pickupLng ?? paired?.pickupLng;
      const dropLat = b.dropLat ?? paired?.dropLat;
      const dropLng = b.dropLng ?? paired?.dropLng;

      const pCoord =
        typeof pickupLat === 'number' && typeof pickupLng === 'number'
          ? { lat: pickupLat, lng: pickupLng }
          : resolveHyderabadCoords(pickupLocality);
      const dCoord =
        typeof dropLat === 'number' && typeof dropLng === 'number'
          ? { lat: dropLat, lng: dropLng }
          : resolveHyderabadCoords(dropLocality);
      const computedKm =
        pickupLocality !== dropLocality
          ? Math.max(
              1,
              calculateDistanceKm(pCoord.lat, pCoord.lng, dCoord.lat, dCoord.lng)
            )
          : 3;

      const distanceKm = b.distanceKm ?? paired?.distanceKm ?? computedKm;
      const estimatedAmount = computeCourierFare(
        distanceKm,
        b.estimatedAmount || paired?.estimatedAmount
      );

      merged.push({
        docId: paired?.docId || bookingId,
        bookingId,
        orderNumber: b.id || paired?.orderNumber || 1001,
        ownerUid: b.ownerUid || paired?.ownerUid || '',
        pickupLocality,
        dropLocality,
        pickupLat,
        pickupLng,
        dropLat,
        dropLng,
        courierMode: b.courierMode || paired?.courierMode || 'SpotDelivery',
        distanceKm,
        estimatedAmount,
        itemSummary:
          paired?.itemSummary ||
          b.notes ||
          b.serviceEn ||
          b.serviceTe ||
          undefined,
        customerName: b.customer || undefined,
        customerPhone: b.phone || undefined,
        pickupAddress: parsed.pickupAddress,
        dropAddress: parsed.dropAddress,
        pickupOtp: b.pickupOtp,
        status: b.status,
        createdAtLabel: b.createdAt || paired?.createdAtLabel || 'Today',
        acceptedByUid: b.acceptedByUid ?? paired?.acceptedByUid,
        acceptedByPartnerId:
          b.acceptedByPartnerId ?? paired?.acceptedByPartnerId,
        acceptedByName: b.acceptedByName ?? paired?.acceptedByName,
        acceptedByPhone: b.acceptedByPhone ?? paired?.acceptedByPhone,
        acceptedByBikeNumber:
          b.acceptedByBikeNumber ?? paired?.acceptedByBikeNumber,
        createdAtMs: b.createdAtMs ?? paired?.createdAtMs,
        bookingEpoch: b.bookingEpoch ?? paired?.bookingEpoch,
      });
    }

    for (const d of rawCourierDispatches) {
      const bookingId = d.bookingId || d.docId || '';
      if (!bookingId || seenIds.has(bookingId)) continue;
      merged.push({
        ...d,
        estimatedAmount: computeCourierFare(d.distanceKm, d.estimatedAmount),
      });
    }

    return merged.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  }, [allCourierBookings, rawCourierDispatches]);

  const acceptedBookings = useMemo(() => {
    if (!partnerProfile) return [];
    return allCourierBookings.filter(
      (b) =>
        b.acceptedByUid === partnerProfile.uid ||
        b.acceptedByPartnerId === partnerProfile.partnerId
    );
  }, [allCourierBookings, partnerProfile]);

  useEffect(() => {
    if (
      isPartnerApproved &&
      showWelcomeSplash &&
      courierDispatches.some(
        (d) => d.status === 'pending' || d.status === 'searching_rider'
      )
    ) {
      setShowWelcomeSplash(false);
    }
  }, [isPartnerApproved, showWelcomeSplash, courierDispatches]);

  const showToast = useCallback(
    (message: string, variant: 'success' | 'error' = 'success') => {
      setToastState({ message, variant });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToastState((curr) => (curr?.message === message ? null : curr));
      }, 4500);
    },
    []
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    saveToStorage(STORAGE_KEYS.lang, lang);
  }, [lang]);

  useEffect(() => {
    if (partnerDocId) {
      saveToStorage(STORAGE_KEYS.partnerDocId, partnerDocId);
    } else {
      removeFromStorage(STORAGE_KEYS.partnerDocId);
    }
  }, [partnerDocId]);

  useEffect(() => {
    if (partnerProfile) {
      saveToStorage(STORAGE_KEYS.partnerSession, partnerProfile);
    } else {
      removeFromStorage(STORAGE_KEYS.partnerSession);
    }
  }, [partnerProfile]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.pickedUpIds, pickedUpBookingIds);
  }, [pickedUpBookingIds]);

  // Alerts & Wake-Lock lifecycle for Delivery Partner duty
  const handleEnableAlerts = useCallback(() => {
    void unlockAlertAudioAndNotifications().then(() => {
      setAlertsReady(true);
    });
  }, []);

  useEffect(() => {
    if (!isPartnerApproved) return;
    setAlertsReady(true);
    const unlockOnGesture = () => {
      void unlockAlertAudioAndNotifications();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { once: true });
    window.addEventListener('keydown', unlockOnGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, [isPartnerApproved]);

  const acquireWakeLock = useCallback(async () => {
    if (!wakeLockSupported) return;
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (!nav.wakeLock) return;
      if (wakeLockRef.current && !wakeLockRef.current.released) {
        setWakeLockActive(true);
        return;
      }
      const sentinel = await nav.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener?.('release', () => {
        setWakeLockActive(false);
      });
    } catch {
      setWakeLockActive(false);
    }
  }, [wakeLockSupported]);

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockRef.current && !wakeLockRef.current.released) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // ignore
      }
    }
    wakeLockRef.current = null;
    setWakeLockActive(false);
  }, []);

  const handleToggleWakeLock = useCallback(() => {
    if (wakeLockActive) {
      void releaseWakeLock();
    } else {
      void acquireWakeLock();
    }
  }, [wakeLockActive, acquireWakeLock, releaseWakeLock]);

  useEffect(() => {
    if (!isPartnerApproved) {
      void releaseWakeLock();
      return;
    }
    void acquireWakeLock();
    const onVisChange = () => {
      if (document.visibilityState === 'visible' && isPartnerApproved) {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [isPartnerApproved, acquireWakeLock, releaseWakeLock]);

  // Real-time listener on Partner profile
  useEffect(() => {
    if (!partnerDocId) return;
    const isStandardRiderDoc = /^rider_[0-9]{10}$/.test(partnerDocId);

    if (isStandardRiderDoc) {
      const ref = doc(db, SSPART_PARTNERS_COLLECTION, partnerDocId);
      const unsub = onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            setPartnerDocId(null);
            setPartnerProfile(null);
            return;
          }
          setPartnerProfile(mapDocToPartner(snap));
        },
        (err) => {
          logFirestoreError(
            err,
            OperationType.GET,
            `${SSPART_PARTNERS_COLLECTION}/${partnerDocId}`
          );
          showToast(pt.partnerSyncWarningToast, 'error');
        }
      );
      return unsub;
    }

    const fallbackQuery = query(
      collection(db, SSPART_PARTNERS_COLLECTION),
      where('uid', '==', partnerDocId),
      limit(1)
    );
    const unsub = onSnapshot(
      fallbackQuery,
      (snap) => {
        if (snap.empty) {
          setPartnerDocId(null);
          setPartnerProfile(null);
          return;
        }
        setPartnerProfile(mapDocToPartner(snap.docs[0]));
      },
      (err) => {
        logFirestoreError(err, OperationType.LIST, SSPART_PARTNERS_COLLECTION);
        showToast(pt.partnerSyncWarningToast, 'error');
      }
    );
    return unsub;
  }, [partnerDocId, showToast, pt.partnerSyncWarningToast]);

  const handleRefreshPartnerStatus = useCallback(async () => {
    if (!partnerDocId) return;
    try {
      let snap: DocumentSnapshot | null = null;
      if (/^rider_[0-9]{10}$/.test(partnerDocId)) {
        const ref = doc(db, SSPART_PARTNERS_COLLECTION, partnerDocId);
        try {
          snap = await getDocFromServer(ref);
        } catch {
          snap = await getDoc(ref);
        }
      } else {
        const snapList = await getDocs(
          query(
            collection(db, SSPART_PARTNERS_COLLECTION),
            where('uid', '==', partnerDocId),
            limit(1)
          )
        );
        snap = snapList.docs[0] ?? null;
      }
      if (snap && snap.exists()) {
        const updated = mapDocToPartner(snap);
        setPartnerProfile(updated);
        showToast(
          updated.status === 'approved'
            ? `${pt.partnerWelcomePrefix} ${updated.name}!`
            : pt.partnerStatusRefreshedToast
        );
      }
    } catch (err) {
      logFirestoreError(err, OperationType.GET, SSPART_PARTNERS_COLLECTION);
      showToast(
        isOfflineFirestoreError(err)
          ? pt.partnerNetworkConnectionError
          : pt.partnerSyncWarningToast,
        'error'
      );
    }
  }, [
    partnerDocId,
    showToast,
    pt.partnerWelcomePrefix,
    pt.partnerStatusRefreshedToast,
    pt.partnerNetworkConnectionError,
    pt.partnerSyncWarningToast,
  ]);

  // Live Rider GPS watcher & Firestore coordinate sync (local GPS always active for map; Firestore sync when approved)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      return;
    }

    const pushGpsUpdate = async (lat: number, lng: number) => {
      if (!isPartnerApproved || !partnerDocId) return;
      const now = Date.now();
      if (now - lastGpsSyncMsRef.current < 15000) return;
      lastGpsSyncMsRef.current = now;
      try {
        await updateDoc(doc(db, SSPART_PARTNERS_COLLECTION, partnerDocId), {
          isOnline: true,
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          lastLocationAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore periodic telemetry failure
      }
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setRiderCoords(coords);
        void pushGpsUpdate(coords.lat, coords.lng);
      },
      () => {
        // Fallback manual selector / Hyderabad center remains available when GPS denied/blocked
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [isPartnerApproved, partnerDocId]);

  const handleRequestGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setRiderCoords(coords);
        if (partnerDocId && isPartnerApproved) {
          void updateDoc(doc(db, SSPART_PARTNERS_COLLECTION, partnerDocId), {
            isOnline: true,
            lat: Number(coords.lat.toFixed(6)),
            lng: Number(coords.lng.toFixed(6)),
            lastLocationAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => {
            // ignore manual sync error
          });
        }
      },
      () => {
        // ignore permission prompt dismissal
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  }, [partnerDocId, isPartnerApproved]);

  const handleSetManualLocation = useCallback(
    async (area: string) => {
      const coords = resolveHyderabadCoords(area);
      setRiderCoords(coords);
      if (!partnerDocId || !isPartnerApproved) return;
      try {
        await updateDoc(doc(db, SSPART_PARTNERS_COLLECTION, partnerDocId), {
          isOnline: true,
          lat: Number(coords.lat.toFixed(6)),
          lng: Number(coords.lng.toFixed(6)),
          lastLocationAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore manual sync errors
      }
    },
    [partnerDocId, isPartnerApproved]
  );

  // Real-time shared "bookings" collection listener (parcel orders from https://sspartcourier.vercel.app)
  useEffect(() => {
    if (!isPartnerApproved) {
      setSharedBookings([]);
      return;
    }

    const q = query(collection(db, BOOKINGS_COLLECTION), limit(100));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => mapDocToBooking(d, 'bookings'))
          .filter(isDeliveryOrCourierBooking)
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setSharedBookings(items);
      },
      (err) => {
        logFirestoreError(err, OperationType.LIST, BOOKINGS_COLLECTION);
        showToast(pt.partnerSyncWarningToast, 'error');
      }
    );

    return unsub;
  }, [isPartnerApproved, showToast, pt.partnerSyncWarningToast]);

  // Real-time Customer Bookings listener (live Delivery Boy / Courier / Parcel orders)
  useEffect(() => {
    if (!isPartnerApproved) {
      setLiveCourierBookings([]);
      return;
    }

    const q = query(
      collection(db, SSPART_BOOKINGS_COLLECTION),
      where('createdAt', '>=', Timestamp.fromMillis(FRESH_START_CUTOFF_MS)),
      limit(80)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => mapDocToBooking(d, 'sspart_bookings'))
          .filter(
            (b) => isAfterFreshCutoff(b) && isDeliveryOrCourierBooking(b)
          )
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setLiveCourierBookings(items);
      },
      (err) => {
        logFirestoreError(err, OperationType.LIST, SSPART_BOOKINGS_COLLECTION);
        showToast(pt.partnerSyncWarningToast, 'error');
      }
    );

    return unsub;
  }, [isPartnerApproved, showToast, pt.partnerSyncWarningToast]);

  // Real-time Courier Dispatch Board listener (paired metadata & coordinates)
  useEffect(() => {
    if (!isPartnerApproved) {
      setRawCourierDispatches([]);
      return;
    }

    const q = query(
      collection(db, SSPART_COURIER_DISPATCH_COLLECTION),
      where('createdAt', '>=', Timestamp.fromMillis(FRESH_START_CUTOFF_MS)),
      limit(80)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map(mapDocToCourierDispatch)
          .filter(isAfterFreshCutoff)
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setRawCourierDispatches(items);
      },
      (err) => {
        logFirestoreError(
          err,
          OperationType.LIST,
          SSPART_COURIER_DISPATCH_COLLECTION
        );
        showToast(pt.partnerSyncWarningToast, 'error');
      }
    );

    return unsub;
  }, [isPartnerApproved, showToast, pt.partnerSyncWarningToast]);

  // Delivery Partner Auth & Dispatch Handlers
  const handleRegisterPartner = async (input: {
    name: string;
    phone: string;
    area: string;
    bikeNumber: string;
    password: string;
  }): Promise<{ ok: boolean; partnerId?: string; message?: string }> => {
    const cleanPhone = input.phone.replace(/\D/g, '').slice(-10);
    const deterministicUid = `rider_${cleanPhone}`;

    try {
      const existingSnap = await getDoc(
        doc(db, SSPART_PARTNERS_COLLECTION, deterministicUid)
      );
      if (existingSnap.exists()) {
        return { ok: false, message: pt.partnerDuplicatePhoneError };
      }

      let generatedPartnerId = `SSP-${Math.floor(1000 + Math.random() * 9000)}`;
      const dupCheck = await getDocs(
        query(
          collection(db, SSPART_PARTNERS_COLLECTION),
          where('partnerId', '==', generatedPartnerId),
          limit(1)
        )
      );
      if (!dupCheck.empty) {
        generatedPartnerId = `SSP-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const passwordHash = await hashPartnerPassword(input.password);
      const partnerDoc = buildValidatedPartnerDoc({
        partnerId: generatedPartnerId,
        name: input.name,
        phone: cleanPhone,
        area: input.area,
        bikeNumber: input.bikeNumber,
        passwordHash,
      });

      await setDoc(
        doc(db, SSPART_PARTNERS_COLLECTION, deterministicUid),
        partnerDoc
      );

      const newProfile: DeliveryPartner = {
        uid: deterministicUid,
        partnerId: partnerDoc.partnerId,
        name: partnerDoc.name,
        phone: partnerDoc.phone,
        area: partnerDoc.area,
        bikeNumber: partnerDoc.bikeNumber,
        status: 'pending',
        isOnline: false,
        createdAtMs: Date.now(),
      };

      setPartnerDocId(deterministicUid);
      setPartnerProfile(newProfile);
      showToast(pt.partnerRegistrationPendingToast);
      return { ok: true, partnerId: partnerDoc.partnerId };
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, SSPART_PARTNERS_COLLECTION);
      if (isOfflineFirestoreError(err)) {
        return { ok: false, message: pt.partnerNetworkConnectionError };
      }
      if (isPermissionFirestoreError(err)) {
        return { ok: false, message: pt.partnerPermissionDeniedError };
      }
      const msg =
        err instanceof Error ? err.message : pt.partnerAcceptGenericErrorToast;
      return { ok: false, message: msg };
    }
  };

  const lookupPartnerByIdentifier = async (
    identifier: string
  ): Promise<DocumentSnapshot | null> => {
    const raw = identifier.trim();
    const digits = raw.replace(/\D/g, '');
    const sspMatch = /^ssp[\s\-_]*([0-9]{4})$/i.exec(raw);
    const bareFourDigits = /^([0-9]{4})$/.exec(raw);
    const normalizedPartnerId = sspMatch
      ? `SSP-${sspMatch[1]}`
      : bareFourDigits
      ? `SSP-${bareFourDigits[1]}`
      : raw.toUpperCase();
    const last10Phone = !sspMatch && digits.length >= 10 ? digits.slice(-10) : '';

    const pickPreferredSnap = (
      docs: DocumentSnapshot[]
    ): DocumentSnapshot | null => {
      if (docs.length === 0) return null;
      const withHashAndRiderId = docs.find((d) => {
        const dd = (d.data() ?? {}) as Record<string, unknown>;
        return (
          /^rider_[0-9]{10}$/.test(d.id) &&
          typeof dd.passwordHash === 'string' &&
          dd.passwordHash.length > 0
        );
      });
      if (withHashAndRiderId) return withHashAndRiderId;
      const withHash = docs.find((d) => {
        const dd = (d.data() ?? {}) as Record<string, unknown>;
        return typeof dd.passwordHash === 'string' && dd.passwordHash.length > 0;
      });
      return withHash ?? docs[0];
    };

    let matchedSnap: DocumentSnapshot | null = null;

    if (last10Phone) {
      const riderRef = doc(db, SSPART_PARTNERS_COLLECTION, `rider_${last10Phone}`);
      let directSnap: DocumentSnapshot;
      try {
        directSnap = await getDocFromServer(riderRef);
      } catch {
        directSnap = await getDoc(riderRef);
      }
      if (directSnap.exists()) {
        matchedSnap = directSnap;
      }
    }

    if (
      !matchedSnap &&
      (sspMatch || bareFourDigits || /^SSP-/.test(normalizedPartnerId))
    ) {
      const snapList = await getDocs(
        query(
          collection(db, SSPART_PARTNERS_COLLECTION),
          where('partnerId', '==', normalizedPartnerId),
          limit(5)
        )
      );
      matchedSnap = pickPreferredSnap(snapList.docs);
    }

    if (!matchedSnap && last10Phone) {
      const phoneSnapList = await getDocs(
        query(
          collection(db, SSPART_PARTNERS_COLLECTION),
          where('phone', '==', last10Phone),
          limit(5)
        )
      );
      matchedSnap = pickPreferredSnap(phoneSnapList.docs);
    }

    if (!matchedSnap && raw.length >= 4) {
      const rawList = await getDocs(
        query(
          collection(db, SSPART_PARTNERS_COLLECTION),
          where('partnerId', '==', raw.toUpperCase()),
          limit(5)
        )
      );
      matchedSnap = pickPreferredSnap(rawList.docs);
    }

    if (!matchedSnap || !matchedSnap.exists()) {
      return null;
    }

    const data = (matchedSnap.data() ?? {}) as Record<string, unknown>;
    const hasHash =
      typeof data.passwordHash === 'string' && data.passwordHash.trim().length > 0;
    if (
      (!hasHash || !/^rider_[0-9]{10}$/.test(matchedSnap.id)) &&
      typeof data.phone === 'string'
    ) {
      const legacyPhoneDigits = data.phone.replace(/\D/g, '').slice(-10);
      if (legacyPhoneDigits.length === 10) {
        const linkedSnap = await getDoc(
          doc(db, SSPART_PARTNERS_COLLECTION, `rider_${legacyPhoneDigits}`)
        );
        if (linkedSnap.exists()) {
          return linkedSnap;
        }
      }
    }

    return matchedSnap;
  };

  const handleLoginPartner = async (
    identifier: string,
    password: string
  ): Promise<{ ok: boolean; message?: string }> => {
    try {
      const matchedSnap = await lookupPartnerByIdentifier(identifier);

      if (!matchedSnap || !matchedSnap.exists()) {
        return { ok: false, message: pt.partnerAccountNotFoundError };
      }

      const data = (matchedSnap.data() ?? {}) as Record<string, unknown>;
      const storedHash =
        typeof data.passwordHash === 'string' ? data.passwordHash.trim() : '';

      if (!storedHash) {
        return { ok: false, message: pt.partnerLegacyNoPasswordError };
      }

      const validPassword = await verifyPartnerPassword(password, storedHash);
      if (!validPassword) {
        return { ok: false, message: pt.partnerWrongPasswordError };
      }

      const partner = mapDocToPartner(matchedSnap);
      setPartnerDocId(matchedSnap.id);
      setPartnerProfile(partner);
      setShowWelcomeSplash(false);

      try {
        handleEnableAlerts();
        playPartnerDutyRingtone('login');
      } catch {
        // never block dashboard entry
      }

      if (
        partner.status === 'approved' &&
        /^rider_[0-9]{10}$/.test(matchedSnap.id)
      ) {
        void updateDoc(doc(db, SSPART_PARTNERS_COLLECTION, matchedSnap.id), {
          isOnline: true,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`${pt.partnerWelcomePrefix} ${partner.name}!`);
      return { ok: true };
    } catch (err) {
      logFirestoreError(err, OperationType.GET, SSPART_PARTNERS_COLLECTION);
      if (isPermissionFirestoreError(err)) {
        return { ok: false, message: pt.partnerPermissionDeniedError };
      }
      return { ok: false, message: pt.partnerNetworkConnectionError };
    }
  };

  const handleResetPartnerPassword = async (
    identifier: string,
    newPassword: string
  ): Promise<{ ok: boolean; message?: string }> => {
    if (newPassword.length < 6) {
      return { ok: false, message: pt.partnerPasswordMinError };
    }

    try {
      const matchedSnap = await lookupPartnerByIdentifier(identifier);
      if (!matchedSnap || !matchedSnap.exists()) {
        return { ok: false, message: pt.partnerAccountNotFoundError };
      }

      if (!/^rider_[0-9]{10}$/.test(matchedSnap.id)) {
        return { ok: false, message: pt.partnerLegacyNoPasswordError };
      }

      const newPasswordHash = await hashPartnerPassword(newPassword);
      await updateDoc(doc(db, SSPART_PARTNERS_COLLECTION, matchedSnap.id), {
        passwordHash: newPasswordHash,
        updatedAt: serverTimestamp(),
      });

      showToast(pt.partnerResetSuccessToast);
      return { ok: true };
    } catch (err) {
      logFirestoreError(err, OperationType.UPDATE, SSPART_PARTNERS_COLLECTION);
      if (isPermissionFirestoreError(err)) {
        return { ok: false, message: pt.partnerPermissionDeniedError };
      }
      return { ok: false, message: pt.partnerNetworkConnectionError };
    }
  };

  const handlePartnerLogout = useCallback(() => {
    stopRiderDispatchRingtone();
    playPartnerDutyRingtone('logout');
    void releaseWakeLock();

    if (
      partnerDocId &&
      partnerProfile?.status === 'approved' &&
      /^rider_[0-9]{10}$/.test(partnerDocId)
    ) {
      void updateDoc(doc(db, SSPART_PARTNERS_COLLECTION, partnerDocId), {
        isOnline: false,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }

    setPartnerDocId(null);
    setPartnerProfile(null);
    setRiderCoords(null);
    setSharedBookings([]);
    setLiveCourierBookings([]);
    setRawCourierDispatches([]);
    setAlertsReady(false);
    showToast(pt.partnerLoggedOutToast);
  }, [
    partnerDocId,
    partnerProfile?.status,
    releaseWakeLock,
    showToast,
    pt.partnerLoggedOutToast,
  ]);

  const handleAcceptCourierDispatch = useCallback(
    async (dispatch: CourierDispatchOrder): Promise<boolean> => {
      if (
        !partnerDocId ||
        !partnerProfile ||
        partnerProfile.status !== 'approved'
      ) {
        showToast(pt.partnerAcceptPermissionErrorToast, 'error');
        return false;
      }

      const sharedBookingRef = doc(db, BOOKINGS_COLLECTION, dispatch.bookingId);
      const bookingRef = doc(db, SSPART_BOOKINGS_COLLECTION, dispatch.bookingId);
      const dispatchRef = doc(
        db,
        SSPART_COURIER_DISPATCH_COLLECTION,
        dispatch.docId || dispatch.bookingId
      );
      const partnerRef = doc(db, SSPART_PARTNERS_COLLECTION, partnerDocId);

      try {
        await runTransaction(db, async (tx) => {
          const [partnerSnap, sharedBookingSnap, bookingSnap, dispatchSnap] =
            await Promise.all([
              tx.get(partnerRef),
              tx.get(sharedBookingRef),
              tx.get(bookingRef),
              tx.get(dispatchRef),
            ]);

          if (!partnerSnap.exists()) {
            throw new Error('PARTNER_NOT_APPROVED');
          }
          const partnerData = partnerSnap.data() as Record<string, unknown>;
          const pStatus =
            typeof partnerData.status === 'string'
              ? partnerData.status.trim().toLowerCase()
              : '';
          if (pStatus !== 'approved' && pStatus !== 'active') {
            throw new Error('PARTNER_NOT_APPROVED');
          }

          if (
            !sharedBookingSnap.exists() &&
            !bookingSnap.exists() &&
            !dispatchSnap.exists()
          ) {
            throw new Error('ORDER_NOT_FOUND');
          }
          const sData = sharedBookingSnap.exists()
            ? (sharedBookingSnap.data() as Record<string, unknown>)
            : null;
          const bData = bookingSnap.exists()
            ? (bookingSnap.data() as Record<string, unknown>)
            : null;
          const dData = dispatchSnap.exists()
            ? (dispatchSnap.data() as Record<string, unknown>)
            : null;

          const isClaimableStatus = (s: unknown) => {
            const normalized = normalizeBookingStatus(s);
            return normalized === 'pending' || normalized === 'searching_rider';
          };
          if (
            (sData && !isClaimableStatus(sData.status)) ||
            (bData && !isClaimableStatus(bData.status)) ||
            (dData && !isClaimableStatus(dData.status))
          ) {
            throw new Error('ALREADY_CLAIMED');
          }

          const claimUpdate: Record<string, unknown> = {
            status: 'accepted',
            acceptedByUid: String(partnerData.uid || partnerDocId),
            acceptedByPartnerId: String(
              partnerData.partnerId || partnerProfile.partnerId
            ),
            acceptedByName: String(partnerData.name || partnerProfile.name),
            acceptedByPhone: String(partnerData.phone || partnerProfile.phone),
            updatedAt: serverTimestamp(),
          };

          const rawBike =
            typeof partnerData.bikeNumber === 'string'
              ? partnerData.bikeNumber.trim()
              : '';
          if (rawBike.length >= 2 && rawBike.length <= 30) {
            claimUpdate.acceptedByBikeNumber = rawBike;
          }

          if (sharedBookingSnap.exists()) {
            tx.update(sharedBookingRef, claimUpdate);
          }
          if (bookingSnap.exists()) {
            tx.update(bookingRef, claimUpdate);
          }
          if (dispatchSnap.exists()) {
            tx.update(dispatchRef, claimUpdate);
          }
        });

        showToast(pt.partnerAcceptedToast);
        return true;
      } catch (err) {
        logFirestoreError(
          err,
          OperationType.WRITE,
          BOOKINGS_COLLECTION
        );
        const message = err instanceof Error ? err.message : String(err);
        if (message.includes('ALREADY_CLAIMED')) {
          showToast(pt.partnerOrderAlreadyClaimedToast, 'error');
        } else if (
          message.includes('PARTNER_NOT_APPROVED') ||
          isPermissionFirestoreError(err)
        ) {
          showToast(pt.partnerAcceptPermissionErrorToast, 'error');
        } else if (isOfflineFirestoreError(err)) {
          showToast(pt.partnerAcceptNetworkErrorToast, 'error');
        } else {
          showToast(pt.partnerAcceptGenericErrorToast, 'error');
        }
        return false;
      }
    },
    [
      partnerDocId,
      partnerProfile,
      showToast,
      pt.partnerAcceptPermissionErrorToast,
      pt.partnerAcceptedToast,
      pt.partnerOrderAlreadyClaimedToast,
      pt.partnerAcceptNetworkErrorToast,
      pt.partnerAcceptGenericErrorToast,
    ]
  );

  const handleMarkPickedUp = useCallback(
    async (dispatch: CourierDispatchOrder) => {
      setPickedUpBookingIds((prev) =>
        prev.includes(dispatch.bookingId) ? prev : [...prev, dispatch.bookingId]
      );

      const sharedBookingRef = doc(db, BOOKINGS_COLLECTION, dispatch.bookingId);
      const bookingRef = doc(db, SSPART_BOOKINGS_COLLECTION, dispatch.bookingId);
      const dispatchRef = doc(
        db,
        SSPART_COURIER_DISPATCH_COLLECTION,
        dispatch.docId || dispatch.bookingId
      );

      try {
        await runTransaction(db, async (tx) => {
          const [sharedBookingSnap, bookingSnap, dispatchSnap] =
            await Promise.all([
              tx.get(sharedBookingRef),
              tx.get(bookingRef),
              tx.get(dispatchRef),
            ]);
          const updateData = {
            status: 'picked_up',
            updatedAt: serverTimestamp(),
          };
          if (sharedBookingSnap.exists()) {
            tx.update(sharedBookingRef, updateData);
          }
          if (bookingSnap.exists()) {
            tx.update(bookingRef, updateData);
          }
          if (dispatchSnap.exists()) {
            tx.update(dispatchRef, updateData);
          }
        });
        showToast(pt.partnerPickedUpToast);
      } catch (err) {
        logFirestoreError(
          err,
          OperationType.WRITE,
          BOOKINGS_COLLECTION
        );
        showToast(pt.partnerAcceptGenericErrorToast, 'error');
      }
    },
    [showToast, pt.partnerPickedUpToast, pt.partnerAcceptGenericErrorToast]
  );

  const handleCompleteCourierDispatch = useCallback(
    async (dispatch: CourierDispatchOrder) => {
      const sharedBookingRef = doc(db, BOOKINGS_COLLECTION, dispatch.bookingId);
      const bookingRef = doc(db, SSPART_BOOKINGS_COLLECTION, dispatch.bookingId);
      const dispatchRef = doc(
        db,
        SSPART_COURIER_DISPATCH_COLLECTION,
        dispatch.docId || dispatch.bookingId
      );

      try {
        await runTransaction(db, async (tx) => {
          const [sharedBookingSnap, bookingSnap, dispatchSnap] =
            await Promise.all([
              tx.get(sharedBookingRef),
              tx.get(bookingRef),
              tx.get(dispatchRef),
            ]);
          const updateData = {
            status: 'delivered',
            updatedAt: serverTimestamp(),
          };
          if (sharedBookingSnap.exists()) {
            tx.update(sharedBookingRef, updateData);
          }
          if (bookingSnap.exists()) {
            tx.update(bookingRef, updateData);
          }
          if (dispatchSnap.exists()) {
            tx.update(dispatchRef, updateData);
          }
        });

        showToast(pt.partnerCompletedToast);
      } catch (err) {
        logFirestoreError(
          err,
          OperationType.WRITE,
          BOOKINGS_COLLECTION
        );
        showToast(pt.partnerAcceptGenericErrorToast, 'error');
      }
    },
    [
      showToast,
      pt.partnerCompletedToast,
      pt.partnerAcceptGenericErrorToast,
    ]
  );

  const handleTopLoginShortcut = () => {
    setShowWelcomeSplash(false);
    const input = document.getElementById('partner-login-id');
    if (input) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => {
        input.focus();
      }, 250);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#f4f7fb] via-[#f6f8fc] to-[#eef2f8] text-slate-900 flex flex-col">
      {/* Top Bar: Brand Lockup + Customer Care 9491954341 + Prominent Login/Logout + Install & Language */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_1px_16px_rgba(15,23,42,0.05)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2.5 sm:gap-3 min-w-0 cursor-pointer text-left group"
            >
              <SspartLogo
                className="w-9 h-9 ring-1 ring-slate-200/90 shadow-sm transition-transform duration-150 group-active:scale-95"
                alt={pt.appName}
              />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold tracking-tight text-slate-900 truncate whitespace-nowrap">
                  {pt.footerText}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold text-slate-500">
                  <span className="truncate">{pt.headerSubline}</span>
                </div>
              </div>
            </button>

            <a
              href={`tel:${CUSTOMER_CARE_PHONE}`}
              className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 text-[11px] font-mono font-bold text-emerald-800 whitespace-nowrap shrink-0 transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                {pt.careCallLabel}: {CUSTOMER_CARE_PHONE}
              </span>
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Prominent Top Login / Logout Button */}
            {isPartnerLoggedIn ? (
              <button
                type="button"
                onClick={handlePartnerLogout}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer transition-all"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{pt.partnerDutyOffLogoutBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTopLoginShortcut}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-slate-900 to-[#1D6FB8] hover:brightness-110 active:scale-[0.98] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer transition-all"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>{pt.partnerLoginBtn}</span>
              </button>
            )}

            <PWAInstallButton lang={lang} />

            <button
              type="button"
              onClick={() => setShowAppInfoRates(true)}
              aria-label={pt.appInfoRatesBtn}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200/90 bg-white/90 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer tap-spring shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <Info className="w-3.5 h-3.5 text-[#1D6FB8] shrink-0" />
              <span className="hidden sm:inline">{pt.appInfoRatesBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'te' ? 'en' : 'te'))}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200/90 bg-white/90 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer tap-spring shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <Languages className="w-3.5 h-3.5 text-[#1D6FB8]" />
              <span>{pt.langToggle}</span>
            </button>
          </div>
        </div>

        {/* Mobile Customer Care Strip inside Top Header */}
        <div className="md:hidden border-t border-slate-100 px-4 py-1.5 flex items-center justify-between text-[11px] bg-slate-50/70">
          <span className="font-semibold text-slate-600 truncate">
            {pt.footerText}
          </span>
          <a
            href={`tel:${CUSTOMER_CARE_PHONE}`}
            className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 whitespace-nowrap shrink-0"
          >
            <Phone className="w-3 h-3 text-emerald-600" />
            <span>
              {pt.careCallLabel}: {CUSTOMER_CARE_PHONE}
            </span>
          </a>
        </div>
      </header>

      {/* Toast Notification */}
      {toastState && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-18 right-4 left-4 sm:left-auto sm:max-w-md z-[60] p-3.5 rounded-xl border shadow-lg text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
            toastState.variant === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {toastState.variant === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            )}
            <span className="break-words">{toastState.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastState(null)}
            aria-label="Dismiss"
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content: Top Promo Carousel + Single-Page Delivery Partner Portal */}
      <main className="flex-1 pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5">
          <PartnerPromoCarousel lang={lang} />
        </div>

        <DeliveryPartnerView
          lang={lang}
          isPartnerLoggedIn={isPartnerLoggedIn}
          partnerProfile={partnerProfile}
          onLoginPartner={handleLoginPartner}
          onRegisterPartner={handleRegisterPartner}
          onResetPartnerPassword={handleResetPartnerPassword}
          onPartnerLogout={handlePartnerLogout}
          onRefreshPartnerStatus={handleRefreshPartnerStatus}
          courierDispatches={courierDispatches}
          acceptedBookings={acceptedBookings}
          riderCoords={riderCoords}
          pickedUpBookingIds={pickedUpBookingIds}
          onAcceptDispatch={handleAcceptCourierDispatch}
          onMarkPickedUp={handleMarkPickedUp}
          onCompleteDispatch={handleCompleteCourierDispatch}
          alertsReady={alertsReady}
          onEnableAlerts={handleEnableAlerts}
          wakeLockSupported={wakeLockSupported}
          wakeLockActive={wakeLockActive}
          onToggleWakeLock={handleToggleWakeLock}
          onSetManualLocation={handleSetManualLocation}
          onRequestGps={handleRequestGps}
          onShowToast={showToast}
        />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <SspartLogo
              className="w-6 h-6 ring-1 ring-slate-200"
              alt={pt.appName}
            />
            <span>{pt.footerText}</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setShowAppInfoRates(true)}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-[#1D6FB8] cursor-pointer whitespace-nowrap"
            >
              <Info className="w-3.5 h-3.5 text-[#1D6FB8] shrink-0" />
              <span>{pt.appInfoRatesBtn}</span>
            </button>

            <a
              href={`tel:${CUSTOMER_CARE_PHONE}`}
              className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-800 hover:text-[#1D6FB8]"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {pt.careCallLabel}: {CUSTOMER_CARE_PHONE}
              </span>
            </a>
          </div>
        </div>
      </footer>

      <PartnerSplashModal
        open={showWelcomeSplash}
        lang={lang}
        isPartnerLoggedIn={isPartnerLoggedIn}
        onToggleLang={() => setLang((prev) => (prev === 'te' ? 'en' : 'te'))}
        onClose={() => setShowWelcomeSplash(false)}
      />

      <AppInfoRatesModal
        isOpen={showAppInfoRates}
        lang={lang}
        onClose={() => setShowAppInfoRates(false)}
      />

      <OfflineIndicator lang={lang} />
    </div>
  );
}
