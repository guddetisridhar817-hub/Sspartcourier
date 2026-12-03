# Sspart Courier & Home Services — Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Ownership**: Every document in `/sspart_bookings/{bookingId}` MUST have `ownerUid == request.auth.uid` on creation, and `ownerUid` is strictly immutable after creation. Every document in `/sspart_partners/{userId}` MUST have `userId == request.auth.uid` and `uid == request.auth.uid` on creation.
2. **Verified Authentication**: All read and write access across `/sspart_bookings`, `/sspart_partners`, and `/sspart_courier_dispatch` requires a verified Firebase Auth user (`request.auth != null && request.auth.token.email_verified == true`).
3. **PII Isolation**:
   - Customer bookings (`/sspart_bookings/{bookingId}`) contain customer PII (`customer`, `phone`, `address`). `get` and `list` access is restricted to the booking owner (`ownerUid == request.auth.uid`), the assigned delivery partner who claimed that specific courier order (`acceptedByUid == request.auth.uid`), or a verified Customer Care Admin (`isAdmin()`).
   - Pending courier dispatch orders (`/sspart_courier_dispatch/{dispatchId}`) expose only non-PII locality route summaries (`pickupLocality`, `dropLocality`, `distanceKm`, `estimatedAmount`, `itemSummary`) while `status == 'pending'`.
4. **Atomic Dispatch Synchronization**: Creating a `/sspart_courier_dispatch/{dispatchId}` document requires a matching `/sspart_bookings/{dispatchId}` document created atomically in the same batch (`existsAfter` / `getAfter`). Claiming or completing a courier dispatch requires atomic batch updates across both collections.
5. **Initial & Terminal State Integrity**:
   - Newly created bookings and dispatches MUST start with `status == 'pending'` and no rating or partner assignment fields.
   - Newly registered delivery partners MUST start with `status == 'pending'` and cannot self-approve; only `isAdmin()` (Customer Care) can set partner `status` to `'active'` (approved) or `'rejected'`.
   - Once a booking reaches a terminal state (`'completed'` or `'cancelled'`), operational status updates are locked (only the booking owner can submit a one-time rating on `'completed'`).
   - Only approved active delivery partners (`/sspart_partners/{request.auth.uid}` with `status == 'active'`) can claim a `'pending'` courier order (matching their exact `partnerId`) or mark their own `'accepted'` courier order `'completed'`.
6. **Server Timestamps & Strict Schema**: `createdAt` (immutable) and `updatedAt` MUST equal `request.time`. Shadow fields are blocked via `keys().hasAll(...) && keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: `{ ...validBooking }` with `auth: null` -> `PERMISSION_DENIED`.
2. **Unverified Email Create**: `{ ...validBooking }` with `auth.token.email_verified: false` -> `PERMISSION_DENIED`.
3. **UID Spoofing on Create**: `{ ...validBooking, ownerUid: "victim_uid" }` by `attacker_uid` -> `PERMISSION_DENIED`.
4. **Status Shortcutting on Create**: `{ ...validBooking, status: "accepted" }` -> `PERMISSION_DENIED`.
5. **Ghost / Shadow Field Injection**: `{ ...validBooking, isAdminApproved: true }` -> `PERMISSION_DENIED`.
6. **Timestamp Forgery on Create**: `{ ...validBooking, createdAt: "2020-01-01T00:00:00Z" }` (not `request.time`) -> `PERMISSION_DENIED`.
7. **ID Poisoning / Oversized Path ID**: `sspart_bookings/${"a".repeat(200)}` or invalid chars -> `PERMISSION_DENIED`.
8. **Value Poisoning / Oversized String**: `{ ...validBooking, address: "x".repeat(500) }` -> `PERMISSION_DENIED`.
9. **Cross-Tenant PII Read / Blanket List**: `getDoc` or `getDocs(collection(db, "sspart_bookings"))` without `ownerUid` / `acceptedByUid` filter by non-admin -> `PERMISSION_DENIED`.
10. **Non-Partner Claiming Courier Dispatch**: Non-registered user attempts to accept `/sspart_courier_dispatch/{id}` or spoof another partner's `SSP-XXXX` ID -> `PERMISSION_DENIED`.
11. **Terminal State Mutation**: Owner or partner tries to reopen or cancel a `"completed"` booking -> `PERMISSION_DENIED`.
12. **Orphan Dispatch Creation / Admin Escalation**: Creating `/sspart_courier_dispatch/{id}` without atomic `/sspart_bookings/{id}` write, or writing `/admins/{uid}` by non-admin -> `PERMISSION_DENIED`.
