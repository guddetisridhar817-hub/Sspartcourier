# Sspart Courier & Home Services — Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Ownership**: Every document in `/sspart_bookings/{bookingId}` MUST have `ownerUid == request.auth.uid` on creation, and `ownerUid` is strictly immutable after creation. Every document in `/sspart_partners/{userId}` MUST use deterministic phone-keyed ID `rider_<10-digit-phone>` (`uid == userId`) on creation, preventing duplicate registrations and account overwrites.
2. **Verified Customer & Admin Auth + Direct APK Partner Credential Auth**:
   - Customer booking creation, cancellation, rating, and Customer Care Admin approvals require a verified Firebase Auth user (`request.auth != null && request.auth.token.email_verified == true`).
   - Delivery Partners register and log in directly inside the Android WebView APK using Mobile Number (or Partner ID `SSP-XXXX`) and a password hashed with salted PBKDF2-SHA256 (`pbkdf2$<saltHex>$<hashHex>`), with no plaintext password stored.
3. **PII Isolation**:
   - Customer bookings (`/sspart_bookings/{bookingId}`) contain customer PII (`customer`, `phone`, `address`). `get` and `list` access is restricted to the booking owner (`ownerUid == request.auth.uid`), the assigned Care-approved delivery partner who claimed that specific courier order, or a verified Customer Care Admin (`isAdmin()`).
   - Pending courier dispatch orders (`/sspart_courier_dispatch/{dispatchId}`) expose only non-PII locality route summaries (`pickupLocality`, `dropLocality`, `distanceKm`, `estimatedAmount`, `itemSummary`) while `status == 'pending'`.
   - Partner directory queries (`allow list` on `/sspart_partners`) are restricted to `isBootstrappedAdmin()` for full lists or `limit <= 1` for single-rider login lookup.
4. **Atomic Dispatch Synchronization**: Creating a `/sspart_courier_dispatch/{dispatchId}` document requires a matching `/sspart_bookings/{dispatchId}` document created atomically in the same batch (`existsAfter` / `getAfter`). Claiming or completing a courier dispatch requires atomic batch updates across both collections.
5. **Initial & Terminal State Integrity**:
   - Newly created bookings and dispatches MUST start with `status == 'pending'` and no rating or partner assignment fields.
   - Newly registered delivery partners MUST start with `status == 'pending'` and a valid `passwordHash`; self-approval is strictly blocked. Only `isAdmin()` (Customer Care) can update partner `status` to `'approved'` or `'rejected'`.
   - Once a booking reaches a terminal state (`'completed'` or `'cancelled'`), operational status updates are locked (only the booking owner can submit a one-time rating on `'completed'`).
   - Only Care-approved delivery partners (`/sspart_partners/{partnerDocId}` with `status in ['approved', 'active']`) can claim a `'pending'` courier order (matching their exact `partnerId`, `name`, and `phone`) or mark their own `'accepted'` courier order `'completed'`.
6. **Server Timestamps & Strict Schema**: `createdAt` (immutable) and `updatedAt` MUST equal `request.time`. Shadow fields are blocked via `keys().hasAll(...) && keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Booking Create**: `{ ...validBooking }` with `auth: null` -> `PERMISSION_DENIED`.
2. **Unverified Email Create**: `{ ...validBooking }` with `auth.token.email_verified: false` -> `PERMISSION_DENIED`.
3. **Partner Self-Approval on Registration**: `{ ...validPartner, status: "approved" }` on create -> `PERMISSION_DENIED`.
4. **Status Shortcutting on Create**: `{ ...validBooking, status: "accepted" }` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: `{ ...validBooking, isAdminApproved: true }` -> `PERMISSION_DENIED`.
6. **Plaintext Password / Missing Hash on Partner Create**: `{ ...validPartner, passwordHash: "123456" }` -> `PERMISSION_DENIED`.
7. **Path ID Poisoning**: `sspart_bookings/${"a".repeat(200)}` or non-deterministic `sspart_partners/bad_id` -> `PERMISSION_DENIED`.
8. **Oversized String Value Poisoning**: `{ ...validBooking, address: "x".repeat(500) }` -> `PERMISSION_DENIED`.
9. **Blanket Collection List on PII Bookings or Partners**: `getDocs(collection(db, "sspart_bookings"))` without scope filter or `getDocs(collection(db, "sspart_partners"))` with `limit > 1` by non-admin -> `PERMISSION_DENIED`.
10. **Pending/Unapproved Rider Claiming Courier Dispatch**: Rider with `status == "pending"` attempts to accept `/sspart_courier_dispatch/{id}` or spoof another partner's `SSP-XXXX` ID -> `PERMISSION_DENIED`.
11. **Terminal State Mutation**: Owner or partner tries to reopen or cancel a `"completed"` booking -> `PERMISSION_DENIED`.
12. **Orphan Dispatch Creation / Non-Admin Partner Approval**: Creating `/sspart_courier_dispatch/{id}` without atomic `/sspart_bookings/{id}` write, or non-admin updating `/sspart_partners/{id}.status` -> `PERMISSION_DENIED`.
