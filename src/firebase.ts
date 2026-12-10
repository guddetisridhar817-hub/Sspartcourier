import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  type FieldValue,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const BOOKINGS_COLLECTION = 'bookings';
export const SSPART_BOOKINGS_COLLECTION = 'sspart_bookings';
export const SSPART_PARTNERS_COLLECTION = 'sspart_partners';
export const SSPART_COURIER_DISPATCH_COLLECTION = 'sspart_courier_dispatch';
export const CURRENT_BOOKING_EPOCH = 3;
export const FRESH_START_CUTOFF_MS = 1796817840000; // 2026-12-09T12:04:00.000Z fresh start cutoff

// Blueprint-synchronized validation boundaries (matches firebase-blueprint.json & firestore.rules verbatim)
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

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const user = auth.currentUser;
  return {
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
}

export function logFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return errInfo;
}

export function isOfflineFirestoreError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    code.includes('unavailable') ||
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('failed to get document') ||
    msg.includes('client is offline')
  );
}

export function isPermissionFirestoreError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    code.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('permission_denied')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = logFirestoreError(error, operationType, path);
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

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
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

