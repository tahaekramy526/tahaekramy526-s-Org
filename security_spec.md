# Enjaz Security Specification & Threat Model (Phase 0)

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every personal collection (`habits`, `habitLogs`, `habitCategories`, `tasks`, `goals`, `dailyReviews`, `notes`, `challenges`, `rewards`, `pointsLedger`, `notifications`, `pushSubscriptions`) lives under `/users/{userId}/...` and requires `isOwner(userId) && isVerifiedUser()`. Neither other users nor administrators may read or write a user's private content.
2. **Email Verification Gate**: All authenticated data operations require `request.auth.token.email_verified == true`. Unverified accounts are blocked by Firestore rules.
3. **Immutable Ownership & Timestamps**: `uid` and `createdAt` are immutable once written; `createdAt` on create and `updatedAt` on update must equal `request.time`.
4. **Role & Privilege Separation**: Users always create `/users/{userId}` with `role == 'user'` and cannot alter `role`. `/admins/{userId}` is read-only from client SDKs; `isAdmin()` checks `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified bootstrapped owner email (`tahaekramy526@gmail.com` with `email_verified == true`).
5. **Admin Privacy Boundary**: Administrators manage `/accountStatuses/{userId}` (aggregate counts + `active`/`suspended` status), `/globalSettings/{settingId}`, and `/securityLogs/{logId}` without ever accessing user notes, goals, habits, tasks, or PII.
6. **Terminal State Locking**: Once a `Goal` reaches `completed` or `cancelled`, or a `Challenge` reaches `completed` or `abandoned`, non-admin users cannot mutate it back without explicit restoration rules (or terminal lock on `completed`/`abandoned` challenge logs).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read/Write**: User B attempts `get`/`list`/`create` on `/users/userA/notes/note1`. Expected: `PERMISSION_DENIED`.
2. **Self-Promotion to Admin**: User A attempts `create` on `/users/userA` with `{ role: 'admin' }`. Expected: `PERMISSION_DENIED`.
3. **Role Escalation Update**: User A attempts `update` on `/users/userA` changing `role` from `'user'` to `'admin'`. Expected: `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: User A attempts `create` on `/users/userA/tasks/t1` with extra field `isAdminOverride: true`. Expected: `PERMISSION_DENIED`.
5. **Unverified Email Bypass**: Unverified user (`email_verified: false`) attempts `create` on `/users/userA/habits/h1`. Expected: `PERMISSION_DENIED`.
6. **Email Spoofing Admin**: User with `email: 'tahaekramy526@gmail.com'` and `email_verified: false` attempts `list` on `/accountStatuses`. Expected: `PERMISSION_DENIED`.
7. **Admin Writing `/admins`**: Any user attempts `set` on `/admins/attackerUid`. Expected: `PERMISSION_DENIED`.
8. **Admin Reading Private Notes**: Admin attempts `get` on `/users/userA/notes/note1`. Expected: `PERMISSION_DENIED`.
9. **ID Poisoning**: User A attempts `create` on `/users/userA/notes/invalid$id..with..dots` or 500-char ID. Expected: `PERMISSION_DENIED`.
10. **Payload Size Exhaustion**: User A attempts `create` on `/users/userA/notes/n1` with 100KB `content`. Expected: `PERMISSION_DENIED`.
11. **Timestamp Forgery**: User A attempts `create` on `/users/userA/tasks/t1` with client-forged `createdAt` instead of `request.time`. Expected: `PERMISSION_DENIED`.
12. **Account Status Self-Unsuspend**: Suspended user attempts `update` on `/accountStatuses/userA` changing `accountStatus` to `'active'`. Expected: `PERMISSION_DENIED`.
