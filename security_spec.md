# 101Financial Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Multi-Tenant Isolation**: Every document lives under `/users/{userId}`, `/users/{userId}/transactions/{transactionId}`, or `/users/{userId}/bills/{billId}`. Only the verified authenticated Google user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true` may read or mutate their own documents.
2. **No Directory Enumeration (PII Protection)**: Listing `/users` is strictly denied (`allow list: if false`) so no user can discover another user's email, name, or config.
3. **Master Gate Integrity**: Any document under `/users/{userId}/transactions/{transactionId}` or `/users/{userId}/bills/{billId}` cannot be created or updated unless the parent `/users/{userId}` document exists and its `uid == request.auth.uid`.
4. **Immutable Ownership & Temporal Integrity**: `uid` and `createdAt` are immutable after document creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Bounded Types & Anti-Poisoning**: Document IDs must match `^[a-zA-Z0-9_\-]+$` (<= 128 chars). Strings, numbers, maps, and arrays enforce strict size and range bounds. Ghost/shadow fields are rejected via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. "Dirty Dozen" Malicious Payloads (All Expected: PERMISSION_DENIED)
1. **Cross-User Read (`get /users/victim_uid`)**: Authenticated as `attacker_uid` -> DENIED.
2. **PII Directory Scrape (`list /users`)**: Authenticated as any user -> DENIED.
3. **Identity Spoofing on User Create (`create /users/attacker_uid` with `{ uid: "victim_uid" }`)**: DENIED by `data.uid == request.auth.uid`.
4. **Unverified Email Write (`create /users/uid` with `email_verified: false`)**: DENIED by `request.auth.token.email_verified == true`.
5. **Shadow / Ghost Field Injection (`create /users/uid` with extra `isAdmin: true`)**: DENIED by `keys().hasOnly(...)`.
6. **Privilege / Immutable Timestamp Tampering (`update /users/uid` changing `createdAt` or `uid`)**: DENIED by `affectedKeys().hasOnly(...)` and `incoming().uid == existing().uid`.
7. **Cross-User Transaction Write (`create /users/victim_uid/transactions/tx1` as `attacker_uid`)**: DENIED by `isVerifiedOwner(userId)` and `hasValidParentUser(userId)`.
8. **Orphan Transaction Without Parent Profile (`create /users/uid/transactions/tx1` before `/users/uid` exists)**: DENIED by `hasValidParentUser(userId)`.
9. **ID Poisoning (`create /users/uid/transactions/../../bad!id`)**: DENIED by `isValidId(transactionId)`.
10. **Negative or Overflow Amount (`create /users/uid/transactions/tx1` with `{ amount: -50000 }`)**: DENIED by `data.amount > 0`.
11. **Malformed Date / 1MB Note Payload (`create /users/uid/transactions/tx1` with `{ date: "invalid", note: "..." }`)**: DENIED by date regex and `note.size() <= 250`.
12. **Unscoped List Query (`list /users/uid/transactions` without `.where('uid', '==', uid)` or cross-tenant)**: DENIED by `isVerifiedOwner(userId) && resource.data.uid == request.auth.uid`.
