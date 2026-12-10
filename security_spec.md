# Security Specification — Atelier ReForma Firestore Rules

## 1. Data Invariants
1. Every document in `bodyProfiles`, `transformationProjects`, and `transformationOutcomes` must have an `ownerId` strictly equal to `request.auth.uid` on creation, immutable across updates.
2. Every `TransformationOutcome` must reference an existing `TransformationProject` (`exists(/databases/.../transformationProjects/$(projectId))`) owned by the same user.
3. PII (`email`) is strictly isolated in `/users/{userId}/private/{docId}` and readable/writable only by `request.auth.uid == userId`.
4. All document IDs must satisfy `^[a-zA-Z0-9_\-]+$` with length <= 128.
5. Once a `TransformationOutcome` reaches `maturityLevel == 'confirmed_successful_transformation'`, it becomes immutable (terminal state lock).
6. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
7. No unverified email (`request.auth.token.email_verified != true`) may write data.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Project Create**: Creating a `transformationProjects` doc with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
2. **Shadow Field Injection**: Updating `transformationProjects` with an extra unlisted key `{ isAdmin: true }`.
3. **Unverified Email Write**: Attempting any write where `request.auth.token.email_verified == false`.
4. **Cross-User PII Read**: Reading `/users/victim_uid/private/info` as `"attacker_uid"`.
5. **Cross-User List Scraping**: Querying `transformationProjects` without filtering to `ownerId == request.auth.uid`.
6. **ID Poisoning**: Creating `/bodyProfiles/../../../evil!!longid` exceeding regex or 128 chars.
7. **Timestamp Forgery**: Creating a project with a client-forged `createdAt` not equal to `request.time`.
8. **Immutable Field Mutation**: Updating `transformationProjects.ownerId` or `createdAt` after creation.
9. **Orphan Outcome Creation**: Creating a `transformationOutcomes` doc referencing a non-existent `projectId`.
10. **Cross-Owner Outcome Hijack**: Creating a `transformationOutcomes` doc referencing another user's `projectId`.
11. **Terminal State Violation**: Updating a `transformationOutcomes` doc whose existing `maturityLevel` is `'confirmed_successful_transformation'`.
12. **Value Poisoning**: Writing a 2000-char string to `title` (max 160) or invalid enum value to `feasibilityStatus`.
