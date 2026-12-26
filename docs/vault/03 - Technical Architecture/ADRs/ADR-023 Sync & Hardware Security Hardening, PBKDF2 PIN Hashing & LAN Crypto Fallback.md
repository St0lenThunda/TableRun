# ADR-023: Sync & Hardware Security Hardening, PBKDF2 PIN Hashing & LAN Crypto Fallback

**Date**: 2026-12-10  
**Status**: Accepted  
**Related**: ADR-007, ADR-015, ADR-021  

## Context
TableRun exposes public serverless endpoints (`/api/sync/*`, `/api/stick/*`) for TV displays, director phones, and venue media sticks. Security review identified five critical/medium risks:
1. `handlePublish` skipped bearer verification when any request body contained `champsSheet` or `liveChampsSheets`.
2. Stick registration (`TR-STICK-*`) trusted first-caller registration without an owner secret, and `cloneDetection` was skipped when `deviceFp` was omitted.
3. Pairing rate limits used one global bucket instead of per-client IP buckets, and `pair-status` had no rate limit.
4. Blobs storage fell back to in-memory storage on errors, risking split-brain auth state; PINs used plain SHA-256 and `Math.random()`.
5. Non-HTTPS LAN dev URLs (`http://192.168.x.x:5173`) lack `crypto.randomUUID()`, causing blank-screen crashes on mobile browsers.

## Decision
1. **Strict League Auth Gate**: Restrict unauthenticated co-publishing strictly to `channel === 'champs-billiards-8ball'` and `type === 'STATE_UPDATE'`, rejecting `RESET_TOURNAMENT` and other channels with `403`.
2. **Owner-Authenticated Stick Control & Clone Gate**: Require `TABLERUN_OWNER_SECRET` for stick registration/control (fail closed if unset), and require matching `deviceFp` once `provisionedFp` is set.
3. **Per-Client Rate Limiting & Atomic Storage**: Key pairing and league publish rate limits by trusted Netlify client IP (`context.ip` or signed `x-nf-client-connection-ip`, ignoring spoofable `x-forwarded-for` and failing closed with `403` when absent), rate-limit `pair-status`, fail closed with `503` when Blobs storage is unavailable, and use atomic `storage.update` for PIN lockouts and league snapshot merges.
4. **Slow KDF, CSPRNG & League Audit Trail**: Hash channel PINs with PBKDF2 (`hashPinPbkdf2`), generate pairing PINs/IDs with Web Crypto (`crypto.getRandomValues`), provide a `getRandomValues`-based UUID fallback (`randomUuid`), validate league sheet shape (`<= 256 KB`, `30/min`), and record a 20-revision league audit buffer (`/api/sync/history`, owner-only `/api/sync/rollback`).

## Rationale
- Closing the league payload bypass prevents arbitrary channel overwrites and resets via leaked QR channel IDs.
- Fail-closed storage and atomic updates prevent race-condition PIN brute force and split-brain stick claims. Client-side PIN and stick-code backoff stored in `localStorage` remains a **deterrent, not DRM** (clearing storage resets client backoff, whereas server-side lockouts in `syncCore.ts` and `pairCore.ts` are authoritative).
- `randomUuid()` restores mobile LAN testing without weakening cryptographic randomness.

## Alternatives Considered

| Option | Pros | Cons | Cost |
| :--- | :--- | :--- | :--- |
| **Hardened stateless Blobs + PBKDF2 + IP limits** (Chosen) | Zero extra infra; works on Netlify Functions; closes all identified bypasses | Requires configuring `TABLERUN_OWNER_SECRET` in deployment env | Low |
| **Full user accounts + JWT OAuth** | Standard per-user RBAC | Breaks zero-login poolside QR workflow | High |

## Consequences
- **Positive**: Closes auth bypasses, stick hijacking, DoS pairing lockouts, and LAN blank screens.
- **Negative**: Environments without `TABLERUN_OWNER_SECRET` cannot mint/register new sticks until configured.

## Impact
- `server/syncCore.ts`
- `server/stickCore.ts`
- `netlify/functions/sync.ts`
- `src/utils/randomId.ts`
- `src/services/syncService.ts`
