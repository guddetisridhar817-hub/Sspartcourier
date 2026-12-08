import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  type FieldValue,
  type Firestore,
} from 'firebase/firestore';
import type { CourierDeliveryMode, ServiceCategory } from './types';

// Hardcoded Firebase config for direct Android WebView / APK & web initialization (no process.env dependency)
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBuL_dFWdKRAMxx4RBMPLvQ3XlDqMWdao0',
  authDomain: 'resounding-computer-0bpf3.firebaseapp.com',
  projectId: 'resounding-computer-0bpf3',
  storageBucket: 'resounding-computer-0bpf3.firebasestorage.app',
  messagingSenderId: '699953541020',
  appId: '1:699953541020:web:b3008aad33fd54b086e259',
  measurementId: '',
  firestoreDatabaseId:
    'ai-studio-ssparthomeservic-90d45f37-3b59-4a90-8a34-31b195462a4f',
} as const;

const app = getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);

function createFirestoreInstance(): Firestore {
  try {
    // experimentalForceLongPolling ensures reliable real-time Firestore sync inside Android WebView APKs
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      FIREBASE_CONFIG.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, FIREBASE_CONFIG.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);

export const SSPART_BOOKINGS_COLLECTION = 'sspart_bookings';
export const SSPART_PARTNERS_COLLECTION = 'sspart_partners';
export const SSPART_COURIER_DISPATCH_COLLECTION = 'sspart_courier_dispatch';
export const CUSTOMERS_COLLECTION = 'customers';
export const CURRENT_BOOKING_EPOCH = 2;

// Blueprint-synchronized validation boundaries (matches firebase-blueprint.json & firestore.rules verbatim)
export const BOOKING_SCHEMA_LIMITS = {
  ownerUidPattern: /^cust_[a-zA-Z0-9_\-]+$/,
  ownerUidMax: 128,
  serviceIdPattern: /^[a-zA-Z0-9_\-]+$/,
  serviceIdMax: 40,
  serviceTitleMax: 120,
  customerMax: 100,
  emailMax: 160,
  phonePattern: /^[0-9]{10,15}$/,
  phoneMax: 15,
  addressMax: 400,
  localityMax: 120,
  notesMax: 400,
  timeSlotMax: 40,
  createdAtLabelMax: 60,
} as const;

export const PARTNER_SCHEMA_LIMITS = {
  uidPattern: /^rider_[0-9]{10}$/,
  uidMax: 128,
  partnerIdPattern: /^SSP-[0-9]{4}$/,
  nameMax: 100,
  phonePattern: /^[0-9]{10,15}$/,
  areaMax: 120,
  bikeNumberMax: 30,
  passwordHashPattern: /^pbkdf2\$[0-9a-f]{32}\$[0-9a-f]{64}$/,
  passwordHashMax: 140,
} as const;

export const COURIER_DISPATCH_SCHEMA_LIMITS = {
  localityMax: 120,
  itemSummaryMax: 200,
  createdAtLabelMax: 60,
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const user = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await enableNetwork(db);
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface NewFirestoreBookingInput {
  orderNumber: number;
  serviceId: string;
  serviceTe: string;
  serviceEn: string;
  customer: string;
  phone: string;
  address: string;
  pickupLocality?: string;
  dropLocality?: string;
  pickupLat?: number;
  pickupLng?: number;
  dropLat?: number;
  dropLng?: number;
  pickupOtp?: string;
  courierMode?: CourierDeliveryMode;
  distanceKm?: number;
  estimatedAmount: number;
  timeSlot: string;
  notes?: string;
  type: ServiceCategory;
  createdAtLabel: string;
}

export interface FirestoreBookingWriteDoc {
  orderNumber: number;
  ownerUid: string;
  serviceId: string;
  serviceTe: string;
  serviceEn: string;
  customer: string;
  phone: string;
  address: string;
  pickupLocality?: string;
  dropLocality?: string;
  pickupLat?: number;
  pickupLng?: number;
  dropLat?: number;
  dropLng?: number;
  pickupOtp?: string;
  courierMode?: CourierDeliveryMode;
  distanceKm?: number;
  estimatedAmount: number;
  timeSlot: string;
  notes?: string;
  type: ServiceCategory;
  status: 'pending';
  createdAtLabel: string;
  createdAt: FieldValue;
  updatedAt: FieldValue;
  bookingEpoch: number;
}

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function buildValidatedFirestoreBooking(
  input: NewFirestoreBookingInput,
  ownerUid: string
): FirestoreBookingWriteDoc {
  const cleanedPhone = input.phone.replace(/\D/g, '').slice(-10);
  if (!BOOKING_SCHEMA_LIMITS.phonePattern.test(cleanedPhone)) {
    throw new Error('Invalid customer phone number format.');
  }
  if (!BOOKING_SCHEMA_LIMITS.serviceIdPattern.test(input.serviceId)) {
    throw new Error('Invalid service identifier.');
  }
  const cleanOwnerUid = clampString(ownerUid, BOOKING_SCHEMA_LIMITS.ownerUidMax);
  if (!BOOKING_SCHEMA_LIMITS.ownerUidPattern.test(cleanOwnerUid)) {
    throw new Error('Invalid customer device identifier.');
  }

  const docData: FirestoreBookingWriteDoc = {
    orderNumber: Math.max(1000, Math.min(99999999, Math.round(input.orderNumber))),
    ownerUid: cleanOwnerUid,
    serviceId: clampString(input.serviceId, BOOKING_SCHEMA_LIMITS.serviceIdMax),
    serviceTe: clampString(input.serviceTe, BOOKING_SCHEMA_LIMITS.serviceTitleMax) || 'Service',
    serviceEn: clampString(input.serviceEn, BOOKING_SCHEMA_LIMITS.serviceTitleMax) || 'Service',
    customer: clampString(input.customer, BOOKING_SCHEMA_LIMITS.customerMax) || 'Customer',
    phone: cleanedPhone,
    address: clampString(input.address, BOOKING_SCHEMA_LIMITS.addressMax) || 'Hyderabad',
    estimatedAmount: Math.max(0, Math.min(100000, Math.round(input.estimatedAmount))),
    timeSlot: clampString(input.timeSlot, BOOKING_SCHEMA_LIMITS.timeSlotMax) || 'asap',
    type: input.type,
    status: 'pending',
    createdAtLabel: clampString(
      input.createdAtLabel,
      BOOKING_SCHEMA_LIMITS.createdAtLabelMax
    ),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    bookingEpoch: CURRENT_BOOKING_EPOCH,
  };

  if (input.pickupLocality?.trim()) {
    docData.pickupLocality = clampString(
      input.pickupLocality,
      BOOKING_SCHEMA_LIMITS.localityMax
    );
  }
  if (input.dropLocality?.trim()) {
    docData.dropLocality = clampString(
      input.dropLocality,
      BOOKING_SCHEMA_LIMITS.localityMax
    );
  }
  if (
    typeof input.pickupLat === 'number' &&
    !Number.isNaN(input.pickupLat) &&
    input.pickupLat >= -90 &&
    input.pickupLat <= 90
  ) {
    docData.pickupLat = Number(input.pickupLat.toFixed(6));
  }
  if (
    typeof input.pickupLng === 'number' &&
    !Number.isNaN(input.pickupLng) &&
    input.pickupLng >= -180 &&
    input.pickupLng <= 180
  ) {
    docData.pickupLng = Number(input.pickupLng.toFixed(6));
  }
  if (
    typeof input.dropLat === 'number' &&
    !Number.isNaN(input.dropLat) &&
    input.dropLat >= -90 &&
    input.dropLat <= 90
  ) {
    docData.dropLat = Number(input.dropLat.toFixed(6));
  }
  if (
    typeof input.dropLng === 'number' &&
    !Number.isNaN(input.dropLng) &&
    input.dropLng >= -180 &&
    input.dropLng <= 180
  ) {
    docData.dropLng = Number(input.dropLng.toFixed(6));
  }
  if (input.pickupOtp && /^[0-9]{4}$/.test(input.pickupOtp.trim())) {
    docData.pickupOtp = input.pickupOtp.trim();
  }
  if (input.courierMode) {
    docData.courierMode = input.courierMode;
  }
  if (typeof input.distanceKm === 'number' && !Number.isNaN(input.distanceKm)) {
    docData.distanceKm = Math.max(
      1,
      Math.min(200, Math.round(input.distanceKm * 10) / 10)
    );
  }
  if (input.notes?.trim()) {
    docData.notes = clampString(input.notes, BOOKING_SCHEMA_LIMITS.notesMax);
  }

  return docData;
}

export interface NewPartnerInput {
  partnerId: string;
  name: string;
  phone: string;
  area: string;
  bikeNumber: string;
  passwordHash: string;
}

export interface FirestorePartnerWriteDoc {
  uid: string;
  partnerId: string;
  name: string;
  phone: string;
  area: string;
  bikeNumber: string;
  passwordHash: string;
  status: 'pending';
  createdAt: FieldValue;
  updatedAt: FieldValue;
}

export function buildValidatedPartnerDoc(
  input: NewPartnerInput
): FirestorePartnerWriteDoc {
  const cleanedPhone = input.phone.replace(/\D/g, '').slice(-10);
  if (!PARTNER_SCHEMA_LIMITS.phonePattern.test(cleanedPhone) || cleanedPhone.length !== 10) {
    throw new Error('Invalid 10-digit WhatsApp phone number.');
  }
  const deterministicUid = `rider_${cleanedPhone}`;
  if (!PARTNER_SCHEMA_LIMITS.uidPattern.test(deterministicUid)) {
    throw new Error('Invalid partner identifier.');
  }
  const cleanPartnerId = input.partnerId.trim().toUpperCase();
  if (!PARTNER_SCHEMA_LIMITS.partnerIdPattern.test(cleanPartnerId)) {
    throw new Error('Invalid Partner ID format.');
  }
  const cleanBike = clampString(
    input.bikeNumber.toUpperCase(),
    PARTNER_SCHEMA_LIMITS.bikeNumberMax
  );
  if (cleanBike.length < 2) {
    throw new Error('Please enter a valid vehicle number.');
  }
  const cleanName = clampString(input.name, PARTNER_SCHEMA_LIMITS.nameMax);
  const cleanArea = clampString(input.area, PARTNER_SCHEMA_LIMITS.areaMax);
  if (!cleanName || !cleanArea) {
    throw new Error('Name and Hyderabad area are required.');
  }
  if (!PARTNER_SCHEMA_LIMITS.passwordHashPattern.test(input.passwordHash)) {
    throw new Error('Invalid password credential digest.');
  }

  return {
    uid: deterministicUid,
    partnerId: cleanPartnerId,
    name: cleanName,
    phone: cleanedPhone,
    area: cleanArea,
    bikeNumber: cleanBike,
    passwordHash: input.passwordHash,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export interface FirestoreCourierDispatchWriteDoc {
  orderNumber: number;
  bookingId: string;
  ownerUid: string;
  pickupLocality: string;
  dropLocality: string;
  pickupLat?: number;
  pickupLng?: number;
  dropLat?: number;
  dropLng?: number;
  courierMode: CourierDeliveryMode;
  distanceKm: number;
  estimatedAmount: number;
  itemSummary?: string;
  status: 'pending';
  createdAtLabel: string;
  createdAt: FieldValue;
  updatedAt: FieldValue;
  bookingEpoch: number;
}

export function buildValidatedCourierDispatchDoc(
  bookingId: string,
  input: NewFirestoreBookingInput,
  ownerUid: string
): FirestoreCourierDispatchWriteDoc {
  const cleanOwnerUid = clampString(ownerUid, BOOKING_SCHEMA_LIMITS.ownerUidMax);
  if (!BOOKING_SCHEMA_LIMITS.ownerUidPattern.test(cleanOwnerUid)) {
    throw new Error('Invalid customer device identifier.');
  }

  const pickup = clampString(
    input.pickupLocality || 'Hyderabad Pickup',
    COURIER_DISPATCH_SCHEMA_LIMITS.localityMax
  ) || 'Hyderabad Pickup';
  const drop = clampString(
    input.dropLocality || 'Hyderabad Drop',
    COURIER_DISPATCH_SCHEMA_LIMITS.localityMax
  ) || 'Hyderabad Drop';
  const dispatchDoc: FirestoreCourierDispatchWriteDoc = {
    orderNumber: Math.max(1000, Math.min(99999999, Math.round(input.orderNumber))),
    bookingId: clampString(bookingId, BOOKING_SCHEMA_LIMITS.ownerUidMax),
    ownerUid: cleanOwnerUid,
    pickupLocality: pickup,
    dropLocality: drop,
    courierMode: input.courierMode || 'SpotDelivery',
    distanceKm:
      typeof input.distanceKm === 'number' && !Number.isNaN(input.distanceKm)
        ? Math.max(1, Math.min(200, Math.round(input.distanceKm * 10) / 10))
        : 3,
    estimatedAmount: Math.max(30, Math.min(100000, Math.round(input.estimatedAmount))),
    status: 'pending',
    createdAtLabel: clampString(
      input.createdAtLabel,
      COURIER_DISPATCH_SCHEMA_LIMITS.createdAtLabelMax
    ),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    bookingEpoch: CURRENT_BOOKING_EPOCH,
  };

  if (
    typeof input.pickupLat === 'number' &&
    !Number.isNaN(input.pickupLat) &&
    input.pickupLat >= -90 &&
    input.pickupLat <= 90
  ) {
    dispatchDoc.pickupLat = Number(input.pickupLat.toFixed(6));
  }
  if (
    typeof input.pickupLng === 'number' &&
    !Number.isNaN(input.pickupLng) &&
    input.pickupLng >= -180 &&
    input.pickupLng <= 180
  ) {
    dispatchDoc.pickupLng = Number(input.pickupLng.toFixed(6));
  }
  if (
    typeof input.dropLat === 'number' &&
    !Number.isNaN(input.dropLat) &&
    input.dropLat >= -90 &&
    input.dropLat <= 90
  ) {
    dispatchDoc.dropLat = Number(input.dropLat.toFixed(6));
  }
  if (
    typeof input.dropLng === 'number' &&
    !Number.isNaN(input.dropLng) &&
    input.dropLng >= -180 &&
    input.dropLng <= 180
  ) {
    dispatchDoc.dropLng = Number(input.dropLng.toFixed(6));
  }

  if (input.notes?.trim()) {
    dispatchDoc.itemSummary = clampString(
      input.notes,
      COURIER_DISPATCH_SCHEMA_LIMITS.itemSummaryMax
    );
  }

  return dispatchDoc;
}

export type CustomerEventSource =
  | 'app_open'
  | 'gps'
  | 'login'
  | 'profile'
  | 'booking';

export interface UpsertCustomerInput {
  docId: string;
  name?: string;
  phone?: string;
  email?: string;
  location?: string;
  pickupAddress?: string;
  lat?: number;
  lng?: number;
  source?: CustomerEventSource;
  createdAtLabel?: string;
}

const customerUpsertQueues = new Map<string, Promise<void>>();

export async function upsertCustomerDirectoryRecord(
  input: UpsertCustomerInput
): Promise<void> {
  const cleanDocId = input.docId.trim().slice(0, 128);
  if (!/^[a-zA-Z0-9_\-]+$/.test(cleanDocId)) return;

  const previousTask = customerUpsertQueues.get(cleanDocId) ?? Promise.resolve();
  const nextTask = previousTask
    .catch(() => undefined)
    .then(() => performCustomerDirectoryUpsert(cleanDocId, input));
  customerUpsertQueues.set(cleanDocId, nextTask);
  return nextTask;
}

function isGenericCityFallback(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized === '' || normalized === 'hyderabad';
}

async function performCustomerDirectoryUpsert(
  cleanDocId: string,
  input: UpsertCustomerInput
): Promise<void> {
  const cleanName = clampString(input.name ?? '', BOOKING_SCHEMA_LIMITS.customerMax);
  const rawDigits = (input.phone ?? '').replace(/\D/g, '');
  const cleanPhone =
    rawDigits.length >= 10 ? rawDigits.slice(-10) : '';
  const cleanEmail = clampString(
    input.email ?? '',
    BOOKING_SCHEMA_LIMITS.emailMax
  );
  const cleanLocation = clampString(
    input.location ?? input.pickupAddress ?? '',
    BOOKING_SCHEMA_LIMITS.addressMax
  );
  const cleanPickupAddress = clampString(
    input.pickupAddress ?? input.location ?? '',
    BOOKING_SCHEMA_LIMITS.addressMax
  );
  const formattedNowLabel = new Date().toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const cleanLabel = clampString(
    input.createdAtLabel || formattedNowLabel,
    BOOKING_SCHEMA_LIMITS.createdAtLabelMax
  );

  const hasValidLat =
    typeof input.lat === 'number' &&
    !Number.isNaN(input.lat) &&
    input.lat >= -90 &&
    input.lat <= 90;
  const hasValidLng =
    typeof input.lng === 'number' &&
    !Number.isNaN(input.lng) &&
    input.lng >= -180 &&
    input.lng <= 180;

  try {
    const customerRef = doc(db, CUSTOMERS_COLLECTION, cleanDocId);
    const snap = await getDoc(customerRef);

    if (!snap.exists()) {
      const createDoc: Record<string, unknown> = {
        uid: cleanDocId,
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        location: cleanLocation || 'Hyderabad',
        pickupAddress: cleanPickupAddress || 'Hyderabad',
        source: input.source ?? 'app_open',
        createdAtLabel: cleanLabel,
        lastActive: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (hasValidLat) createDoc.lat = Number(input.lat!.toFixed(6));
      if (hasValidLng) createDoc.lng = Number(input.lng!.toFixed(6));
      await setDoc(customerRef, createDoc);
    } else {
      const existingData = snap.data() as Record<string, unknown>;
      const existingName =
        typeof existingData.name === 'string'
          ? clampString(existingData.name, BOOKING_SCHEMA_LIMITS.customerMax)
          : '';
      const rawExistingPhone =
        typeof existingData.phone === 'string'
          ? existingData.phone.replace(/\D/g, '')
          : '';
      const existingPhone =
        rawExistingPhone.length >= 10 && rawExistingPhone.length <= 15
          ? rawExistingPhone
          : '';
      const existingEmail =
        typeof existingData.email === 'string'
          ? clampString(existingData.email, BOOKING_SCHEMA_LIMITS.emailMax)
          : '';
      const existingLocation =
        typeof existingData.location === 'string'
          ? clampString(existingData.location, BOOKING_SCHEMA_LIMITS.addressMax)
          : '';
      const existingPickup =
        typeof existingData.pickupAddress === 'string'
          ? clampString(existingData.pickupAddress, BOOKING_SCHEMA_LIMITS.addressMax)
          : '';
      const existingCreatedAtLabel =
        typeof existingData.createdAtLabel === 'string'
          ? clampString(
              existingData.createdAtLabel,
              BOOKING_SCHEMA_LIMITS.createdAtLabelMax
            )
          : '';

      const resolvedLocation =
        cleanLocation &&
        (!isGenericCityFallback(cleanLocation) || isGenericCityFallback(existingLocation))
          ? cleanLocation
          : existingLocation || 'Hyderabad';
      const resolvedPickup =
        cleanPickupAddress &&
        (!isGenericCityFallback(cleanPickupAddress) ||
          isGenericCityFallback(existingPickup))
          ? cleanPickupAddress
          : existingPickup || 'Hyderabad';

      const isFirstRegistrationTransition =
        !existingPhone &&
        Boolean(cleanPhone || cleanName || cleanEmail) &&
        (input.source === 'login' ||
          input.source === 'profile' ||
          input.source === 'booking');

      const updateDocPayload: Record<string, unknown> = {
        name: cleanName || existingName,
        phone: cleanPhone || existingPhone,
        email: cleanEmail || existingEmail,
        location: resolvedLocation,
        pickupAddress: resolvedPickup,
        source: input.source ?? 'app_open',
        createdAtLabel:
          isFirstRegistrationTransition || !existingCreatedAtLabel
            ? cleanLabel
            : existingCreatedAtLabel,
        lastActive: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (hasValidLat) updateDocPayload.lat = Number(input.lat!.toFixed(6));
      if (hasValidLng) updateDocPayload.lng = Number(input.lng!.toFixed(6));
      await updateDoc(customerRef, updateDocPayload);
    }
  } catch (err) {
    // Non-fatal background directory sync
    console.warn('Customer directory sync skipped:', err);
  }
}

