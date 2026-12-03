# Sspart Courier & Home Services — Security Specification (Phase 0)

## 1. Data Invariants
1. **Direct Device & Rider Identifiers (Zero OAuth Redirects for Android WebView APK)**:
   - Every document in `/sspart_bookings/{bookingId}` MUST have a valid customer device identifier matching `^cust_[a-zA-Z0-9_\-]+$` on creation, and `ownerUid` is strictly immutable after creation.
   - Every document in `/sspart_partners/{userId}` MUST use deterministic phone-keyed ID `rider_<10-digit-phone>` (`uid == userId`) on creation, preventing duplicate registrations and account overwrites.
   - Delivery Partners register and log in directly inside the Android WebView APK using Mobile Number (or Partner ID `SSP-XXXX`) and a password hashed with salted PBKDF2-SHA256 (`pbkdf2$<saltHex>$<hashHex>`), with no plaintext password stored.
2. **Bounded Collection Queries**:
   - Collection `list` queries on `/sspart_bookings`, `/sspart_partners`, and `/sspart_courier_dispatch` are strictly bounded to `request.query.limit <= 100`.
   - Pending courier dispatch orders (`/sspart_courier_dispatch/{dispatchId}`) expose only non-PII locality route summaries (`pickupLocality`, `dropLocality`, `distanceKm`, `estimatedAmount`, `itemSummary`) while `status == 'pending'`.
3. **Atomic Dispatch Synchronization**: Creating a `/sspart_courier_dispatch/{dispatchId}` document requires a matching `/sspart_bookings/{dispatchId}` document created atomically in the same batch (`existsAfter` / `getAfter`). Claiming or completing a courier dispatch requires atomic batch updates across both collections.
4. **Initial & Terminal State Integrity**:
   - Newly created bookings and dispatches MUST start with `status == 'pending'` and no rating or partner assignment fields. Courier bookings include route coordinates (`pickupLat`/`Lng`, `dropLat`/`Lng`) and a 4-digit `pickupOtp` on `/sspart_bookings/{bookingId}` (kept isolated from `/sspart_courier_dispatch` prior to acceptance).
   - Newly registered delivery partners MUST start with `status == 'pending'`, `isOnline != true`, and a valid `passwordHash`; self-approval is strictly blocked (`incoming().status == 'pending'` enforced on create). Care approval updates can only modify `['status', 'updatedAt']` to `'approved'` or `'rejected'`, while approved partners (`status in ['approved', 'active']`) can only update `['isOnline', 'lat', 'lng', 'lastLocationAt', 'updatedAt']` with `lastLocationAt == request.time`, keeping `uid`, `partnerId`, `phone`, `name`, `area`, `bikeNumber`, and `passwordHash` immutable.
   - Once a booking reaches a terminal state (`'completed'` or `'cancelled'`), operational status updates are locked (only one-time rating submission on `'completed'` is allowed).
   - Only Care-approved delivery partners (`/sspart_partners/{partnerDocId}` with `status in ['approved', 'active']`) can claim a `'pending'` courier order (matching their exact `partnerId`, `name`, `phone`, and `bikeNumber`) or mark their own `'accepted'` courier order `'completed'`.
5. **Server Timestamps & Strict Schema**: `createdAt` (immutable) and `updatedAt` MUST equal `request.time`. Shadow fields are blocked via `keys().hasAll(...) && keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Invalid Customer Client UID**: `{ ...validBooking, ownerUid: "bad_uid" }` -> `PERMISSION_DENIED`.
2. **Partner Self-Approval on Registration**: `{ ...validPartner, status: "approved" }` on create -> `PERMISSION_DENIED`.
3. **Status Shortcutting on Create**: `{ ...validBooking, status: "accepted" }` -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: `{ ...validBooking, isAdminApproved: true }` -> `PERMISSION_DENIED`.
5. **Plaintext Password / Missing Hash on Partner Create**: `{ ...validPartner, passwordHash: "123456" }` -> `PERMISSION_DENIED`.
6. **Path ID Poisoning**: `sspart_bookings/${"a".repeat(200)}` or non-deterministic `sspart_partners/bad_id` -> `PERMISSION_DENIED`.
7. **Oversized String Value Poisoning**: `{ ...validBooking, address: "x".repeat(500) }` -> `PERMISSION_DENIED`.
8. **Unbounded Collection List**: `getDocs(collection(db, "sspart_bookings"))` without `limit(<= 100)` -> `PERMISSION_DENIED`.
9. **Pending/Unapproved Rider Claiming Courier Dispatch**: Rider with `status == "pending"` attempts to accept `/sspart_courier_dispatch/{id}` or spoof another partner's `SSP-XXXX` ID -> `PERMISSION_DENIED`.
10. **Terminal State Mutation**: Attempting to reopen or cancel a `"completed"` booking -> `PERMISSION_DENIED`.
11. **Orphan Dispatch Creation**: Creating `/sspart_courier_dispatch/{id}` without atomic `/sspart_bookings/{id}` write -> `PERMISSION_DENIED`.
12. **Credential Tampering on Partner Update**: Modifying `passwordHash`, `partnerId`, or `phone` during status update -> `PERMISSION_DENIED`.
