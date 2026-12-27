# Security Specification — Ular Tangga 3D

## Data Invariants
1. Users can only read and modify their own `/users/{userId}` document (`request.auth.uid == userId`).
2. Leaderboard documents `/leaderboard/{userId}` contain zero PII (no email, phone, or address) and can only be written by the owner `userId`.
3. Online game rooms `/rooms/{roomId}` enforce `roomId` matching `^[A-Z0-9]{6}$`, bounded `playerIds.size() <= 4`, and strict action-based updates (`join`, `start`, `move`, `leave`).
4. Finished rooms (`status == 'finished'`) are terminal-locked against further updates.
5. Timestamps (`createdAt`, `updatedAt`) are strictly checked against `request.time`.
6. Ghost/shadow fields are blocked on both `create` and `update` via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on User Create**: Creating `/users/alice` with `uid: "bob"`. -> Rejected.
2. **Oversized Display Name**: Writing `displayName` with 100 chars (max 32). -> Rejected.
3. **Shadow Field Injection**: Updating `/users/alice` with extra `isAdmin: true`. -> Rejected.
4. **Spoofed Leaderboard Entry**: Updating `/leaderboard/bob` while signed in as `alice`. -> Rejected.
5. **Invalid Elo Score Poisoning**: Setting `elo: 999999` or negative `elo: -50`. -> Rejected.
6. **Malformed Room ID**: Creating `/rooms/invalid_room_id_123456`. -> Rejected.
7. **Overcrowded Room**: Adding 5th player to `playerIds`. -> Rejected.
8. **Invalid Status Jump**: Creating room directly in `status: "finished"`. -> Rejected.
9. **Turn Hijack / Out-of-Turn Update**: Non-participant attempting to update `lastMove` in a room. -> Rejected.
10. **Terminal State Tampering**: Modifying `winnerId` after `status == 'finished'`. -> Rejected.
11. **Client Timestamp Forgery**: Creating a room with backdated `createdAt`. -> Rejected.
12. **Blanket Unscoped Query**: Listing `/users` collection. -> Rejected.
