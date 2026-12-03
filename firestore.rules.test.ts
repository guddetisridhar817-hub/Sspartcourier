/**
 * Phase 0: Dirty Dozen Firestore Security Rules Verification Spec
 * Documents the 12 adversarial cases enforced by firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'create' | 'get' | 'list' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Invalid Customer Client UID on Booking Create',
    operation: 'create',
    path: 'sspart_bookings/bk_001',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidClientUid enforces ^cust_[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 2,
    name: 'Partner Self-Approval on Registration',
    operation: 'create',
    path: 'sspart_partners/rider_9876543210',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().status must equal "pending" on partner creation',
  },
  {
    id: 3,
    name: 'Status Shortcutting on Create',
    operation: 'create',
    path: 'sspart_bookings/bk_003',
    expected: 'PERMISSION_DENIED',
    reason: 'New bookings must start with status == "pending"',
  },
  {
    id: 4,
    name: 'Shadow / Ghost Field Injection',
    operation: 'create',
    path: 'sspart_bookings/bk_004',
    expected: 'PERMISSION_DENIED',
    reason: 'data.keys().hasOnly(...) rejects unapproved properties',
  },
  {
    id: 5,
    name: 'Plaintext Password or Client Timestamp Forgery on Partner Create',
    operation: 'create',
    path: 'sspart_partners/rider_9876543211',
    expected: 'PERMISSION_DENIED',
    reason: 'passwordHash must match pbkdf2$salt$hash and timestamps must equal request.time',
  },
  {
    id: 6,
    name: 'Path ID Poisoning',
    operation: 'create',
    path: 'sspart_bookings/invalid$$id_over_128_chars',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId(bookingId) enforces regex and <= 128 length',
  },
  {
    id: 7,
    name: 'Oversized String Value Poisoning',
    operation: 'create',
    path: 'sspart_bookings/bk_007',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidBooking enforces strict .size() limits on all strings',
  },
  {
    id: 8,
    name: 'Unbounded Collection List Query',
    operation: 'list',
    path: 'sspart_bookings',
    expected: 'PERMISSION_DENIED',
    reason: 'All collection list queries are capped at request.query.limit <= 100',
  },
  {
    id: 9,
    name: 'Pending / Unapproved Rider Claiming Courier Dispatch',
    operation: 'update',
    path: 'sspart_courier_dispatch/bk_009',
    expected: 'PERMISSION_DENIED',
    reason: 'Only Care-approved partners (status in ["approved", "active"]) matching their exact partnerId/name/phone can accept pending dispatches',
  },
  {
    id: 10,
    name: 'Mutating Terminal Completed Booking',
    operation: 'update',
    path: 'sspart_bookings/bk_010',
    expected: 'PERMISSION_DENIED',
    reason: 'Terminal status ("completed" | "cancelled") locks operational updates',
  },
  {
    id: 11,
    name: 'Orphan Dispatch Creation',
    operation: 'create',
    path: 'sspart_courier_dispatch/bk_011',
    expected: 'PERMISSION_DENIED',
    reason: 'Dispatch creation requires atomic batch creation of matching sspart_bookings/{id}',
  },
  {
    id: 12,
    name: 'Credential or Identity Tampering on Partner Approval or GPS Update',
    operation: 'update',
    path: 'sspart_partners/rider_9876543210',
    expected: 'PERMISSION_DENIED',
    reason: 'Partner updates may only modify ["status", "updatedAt"] or (for approved riders) ["isOnline", "lat", "lng", "lastLocationAt", "updatedAt"], and cannot mutate passwordHash, partnerId, phone, or bikeNumber',
  },
];
