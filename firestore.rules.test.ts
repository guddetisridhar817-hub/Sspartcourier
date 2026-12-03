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
    name: 'Unauthenticated Booking Create',
    operation: 'create',
    path: 'sspart_bookings/bk_001',
    expected: 'PERMISSION_DENIED',
    reason: 'isVerifiedUser() requires request.auth != null',
  },
  {
    id: 2,
    name: 'Unverified Email Create',
    operation: 'create',
    path: 'sspart_bookings/bk_002',
    expected: 'PERMISSION_DENIED',
    reason: 'request.auth.token.email_verified must be true',
  },
  {
    id: 3,
    name: 'UID Spoofing on Partner Registration',
    operation: 'create',
    path: 'sspart_partners/victim_uid',
    expected: 'PERMISSION_DENIED',
    reason: 'userId == request.auth.uid and incoming().uid == request.auth.uid',
  },
  {
    id: 4,
    name: 'Status Shortcutting on Create',
    operation: 'create',
    path: 'sspart_bookings/bk_004',
    expected: 'PERMISSION_DENIED',
    reason: 'New bookings must start with status == "pending"',
  },
  {
    id: 5,
    name: 'Shadow / Ghost Field Injection',
    operation: 'create',
    path: 'sspart_bookings/bk_005',
    expected: 'PERMISSION_DENIED',
    reason: 'data.keys().hasOnly(...) rejects unapproved properties',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: 'sspart_partners/rider_006',
    expected: 'PERMISSION_DENIED',
    reason: 'createdAt and updatedAt must equal request.time',
  },
  {
    id: 7,
    name: 'Path ID Poisoning',
    operation: 'create',
    path: 'sspart_bookings/invalid$$id_over_128_chars',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId(bookingId) enforces regex and <= 128 length',
  },
  {
    id: 8,
    name: 'Oversized String Value Poisoning',
    operation: 'create',
    path: 'sspart_bookings/bk_008',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidBooking enforces strict .size() limits on all strings',
  },
  {
    id: 9,
    name: 'Blanket Collection List on PII Bookings',
    operation: 'list',
    path: 'sspart_bookings',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list requires ownerUid or acceptedByUid == request.auth.uid unless bootstrapped admin',
  },
  {
    id: 10,
    name: 'Unapproved or Unregistered Rider Claiming Courier Dispatch',
    operation: 'update',
    path: 'sspart_courier_dispatch/bk_010',
    expected: 'PERMISSION_DENIED',
    reason: 'Only Care-approved partners (status == "active") matching their own partnerId can accept pending dispatches',
  },
  {
    id: 11,
    name: 'Mutating Terminal Completed Booking',
    operation: 'update',
    path: 'sspart_bookings/bk_011',
    expected: 'PERMISSION_DENIED',
    reason: 'Terminal status ("completed" | "cancelled") locks operational updates',
  },
  {
    id: 12,
    name: 'Orphan Dispatch Create Without Matching Booking',
    operation: 'create',
    path: 'sspart_courier_dispatch/orphan_012',
    expected: 'PERMISSION_DENIED',
    reason: 'Dispatch creation enforces existsAfter/getAfter on sspart_bookings/{dispatchId}',
  },
];
