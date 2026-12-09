# INSIGHT BRIDGE — Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **Strict Workspace Isolation**: Every project, dataset, datasetVersion, chunk, analysis, conversation, message, visualization, recommendation, decision, report, activity, and userSettings document carries an immutable `ownerId` matching `request.auth.uid` with `email_verified == true`.
2. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/{docId}` readable and writable only by `userId == request.auth.uid`.
3. **Referential Integrity**: Child records (`datasets`, `datasetVersions`, `analyses`, `conversations`, `messages`, `visualizations`, `recommendations`, `decisions`, `reports`, `activities`) verify on creation that the referenced `projectId` exists and is owned by `request.auth.uid`.
4. **Version & Decision Immutability**: `datasetVersions`, `chunks`, `decisions`, `messages`, and `activities` are append-only once created (`allow update: if false` for immutable history records; `datasetVersions` cannot be overwritten).
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation/update, and `createdAt` + `ownerId` + `projectId` remain immutable on updates.
6. **Path & Payload Bounds**: Every document ID path variable matches `^[a-zA-Z0-9_-]{1,128}$`, and every string and array field has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Fail with PERMISSION_DENIED)
1. Unauthenticated read/list on `/projects`.
2. Authenticated User B reading or listing User A's `/projects/{projectA}` or `/projects`.
3. Spoofed `ownerId`: User A creating `/projects/{id}` with `ownerId: "userB"`.
4. Unverified email: User with `email_verified: false` attempting to create `/projects/{id}`.
5. Shadow field injection: User A creating `/projects/{id}` with extra ghost field `isAdmin: true`.
6. Owner escalation on update: User A updating `/projects/{projectA}` to change `ownerId` or `createdAt`.
7. PII scraping: User B attempting `get` on `/users/{userA}/private/profile`.
8. Orphaned dataset: User A creating `/datasets/{id}` referencing a non-existent `projectId` or User B's `projectId`.
9. Resource exhaustion ID poisoning: User A creating `/projects/{1500_char_id}`.
10. Tampering with immutable version history: User A updating an existing `/datasetVersions/{versionId}`.
11. Backdated timestamp spoofing: User A creating `/projects/{id}` with client-forged `createdAt` not equal to `request.time`.
12. Unscoped list query: User B executing `getDocs(collection(db, 'reports'))` without filtering by `ownerId == userB`.
