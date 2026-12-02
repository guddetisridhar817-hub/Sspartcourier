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
    name: 'UID Spoofing on Create',
    operation: 'create',
    path: 'sspart_bookings/bk_003',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().ownerUid must equal request.auth.uid',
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
    path: 'sspart_bookings/bk_006',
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
    name: 'Blanket Collection List by Non-Admin',
    operation: 'list',
    path: 'sspart_bookings',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list checks resource.data.ownerUid == request.auth.uid unless isAdmin()',
  },
  {
    id: 10,
    name: 'Customer Self-Accepting Booking',
    operation: 'update',
    path: 'sspart_bookings/bk_010',
    expected: 'PERMISSION_DENIED',
    reason: 'Non-admin owner update can only transition status to "cancelled"',
  },
  {
    id: 11,
    name: 'Mutating Terminal Completed Booking',
    operation: 'update',
    path: 'sspart_bookings/bk_011',
    expected: 'PERMISSION_DENIED',
    reason: 'Terminal status ("completed" | "cancelled") locks non-admin updates',
  },
  {
    id: 12,
    name: 'Admin Directory Privilege Escalation',
    operation: 'create',
    path: 'admins/attacker_uid',
    expected: 'PERMISSION_DENIED',
    reason: 'Only existing bootstrapped admin can manage /admins/{userId}',
  },
];
