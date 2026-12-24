# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every `/users/{userId}`, `/workspaces/{userId}`, and `/workspaces/{userId}/erp_modules/{moduleId}` document belongs exclusively to `userId == request.auth.uid` (or a verified bootstrapped/registered admin).
2. **Verified Identity**: All read and write operations require `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Immutable Audit Timestamps & Keys**: `createdAt` must equal `request.time` on creation and remain immutable on updates; `updatedAt` must equal `request.time` on every create/update. `uid`, `ownerId`, `workspaceId`, and `moduleId` are immutable after creation.
4. **Master Gate & Atomicity**: Subcollection `erp_modules` creation requires `existsAfter(/databases/$(database)/documents/workspaces/$(userId))` and matching `ownerId`; updates/gets verify parent `workspaces/{userId}` ownership and non-archived status.
5. **No Shadow Fields**: `data.keys().hasAll(...)` and `data.keys().hasOnly(...)` on creation plus `affectedKeys().hasOnly(...)` on updates prevent arbitrary field injection.

## 2. Adversarial ("Dirty Dozen") Payloads Rejected by Rules
1. **Unauthenticated read/write**: `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified email write**: `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-tenant workspace read**: User B attempts `get(/workspaces/UserA)` -> `PERMISSION_DENIED`.
4. **Cross-tenant module write**: User B attempts `set(/workspaces/UserA/erp_modules/ledger)` -> `PERMISSION_DENIED`.
5. **Identity spoofing on create**: User A creates `/workspaces/UserA` with `ownerId: "UserB"` -> `PERMISSION_DENIED`.
6. **Shadow field injection**: Payload includes `isAdmin: true` or `role: "superadmin"` -> `PERMISSION_DENIED`.
7. **Timestamp forgery on create**: Client supplies custom `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable field tampering on update**: Client attempts to change `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
9. **ID poisoning**: Document ID exceeds 128 chars or contains invalid characters (`../evil`) -> `PERMISSION_DENIED`.
10. **Invalid module enum**: Subcollection doc ID or `moduleId` set to `"arbitrary_module"` -> `PERMISSION_DENIED`.
11. **Terminal state bypass**: Attempt to update `erp_modules` when parent workspace `status == "archived"` -> `PERMISSION_DENIED`.
12. **Blanket list scraping**: Attempt `list` on `/users` or unauthenticated/cross-tenant `list` on `/workspaces/{other}/erp_modules` -> `PERMISSION_DENIED`.
