# Sspart Courier & Home Services — Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Ownership**: Every document in `/sspart_bookings/{bookingId}` MUST have `ownerUid == request.auth.uid` on creation, and `ownerUid` is strictly immutable after creation.
2. **Verified Authentication**: All read and write access to `/sspart_bookings/{bookingId}` requires a verified Firebase Auth user (`request.auth != null && request.auth.token.email_verified == true`).
3. **PII Isolation**: Bookings contain customer PII (`customer`, `phone`, `address`). `get` and `list` operations on `/sspart_bookings` are strictly limited to the document owner (`resource.data.ownerUid == request.auth.uid`) or a verified Customer Care Admin (`isAdmin()`).
4. **Initial & Terminal State Integrity**:
   - Newly created bookings MUST start with `status == 'pending'`.
   - Once a booking reaches a terminal state (`'completed'` or `'cancelled'`), non-admin updates are strictly rejected.
   - Regular owners can ONLY transition their own non-terminal booking to `status == 'cancelled'` (updating only `status` and `updatedAt`).
   - Only `isAdmin()` can transition bookings to `'accepted'` or `'completed'`, or modify operational states.
5. **Server Timestamps & Strict Schema**: Both `createdAt` (immutable) and `updatedAt` MUST equal `request.time` on creation, `updatedAt` MUST equal `request.time` on updates, and shadow/ghost fields are blocked via `keys().hasAll(...) && keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
6. **Path & Field Size Limits**: All document IDs (`bookingId`, `userId`) MUST satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and all strings enforce explicit `minLength`/`maxLength` boundaries.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: `{ ...validBooking }` with `auth: null` -> `PERMISSION_DENIED`.
2. **Unverified Email Create**: `{ ...validBooking }` with `auth.token.email_verified: false` -> `PERMISSION_DENIED`.
3. **UID Spoofing on Create**: `{ ...validBooking, ownerUid: "victim_uid" }` by `attacker_uid` -> `PERMISSION_DENIED`.
4. **Status Shortcutting on Create**: `{ ...validBooking, status: "accepted" }` -> `PERMISSION_DENIED`.
5. **Ghost / Shadow Field Injection**: `{ ...validBooking, isAdminApproved: true }` -> `PERMISSION_DENIED`.
6. **Timestamp Forgery on Create**: `{ ...validBooking, createdAt: "2020-01-01T00:00:00Z" }` (not `request.time`) -> `PERMISSION_DENIED`.
7. **ID Poisoning / Oversized Path ID**: `sspart_bookings/${"a".repeat(200)}` or invalid chars -> `PERMISSION_DENIED`.
8. **Value Poisoning / Oversized String**: `{ ...validBooking, address: "x".repeat(500) }` -> `PERMISSION_DENIED`.
9. **Cross-Tenant PII Read / Blanket List**: `getDoc` or `getDocs(collection(db, "sspart_bookings"))` without `where('ownerUid', '==', uid)` by non-admin -> `PERMISSION_DENIED`.
10. **Non-Admin Accepting Own Booking**: Owner updates `status` from `"pending"` to `"accepted"` -> `PERMISSION_DENIED`.
11. **Terminal State Mutation**: Owner tries to reopen or cancel a `"completed"` booking -> `PERMISSION_DENIED`.
12. **Immortal Field Mutation / Admin Privilege Escalation**: User tries to mutate `ownerUid` or `createdAt` on update, or write to `/admins/{uid}` -> `PERMISSION_DENIED`.
