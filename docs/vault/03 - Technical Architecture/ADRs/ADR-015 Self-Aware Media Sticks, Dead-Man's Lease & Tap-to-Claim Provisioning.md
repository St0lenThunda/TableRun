# ADR-015: Self-Aware Media Sticks, Dead-Man's Lease & Tap-to-Claim Provisioning 📺⚡

> **Status**: Accepted  
> **Date**: 2026-10-30  
> **Author**: St0lenThunda / TableRun Engineering  
> **Context**: Internal operator fleet management for streaming hardware sticks, rapid batch onboarding, offline non-payment enforcement, and ladder-friendly bar installation without TV remotes (strictly internal operator infrastructure — never added to customer cost, sales, or advertising tiers).

---

## 1. Context & Problem Statement

As TableRun expands across multi-venue commercial networks and operators deploy turnkey HDMI hardware kits (Walmart onn. Google TV 4K, Fire TV sticks), operators encounter five operational pain points:

1. **Manual Inventory Typing Bottleneck**: Typing serial numbers, asset tags, hardware models, and pairing PINs one by one for 10–20 sticks in trunk inventory takes hours.
2. **"Dumb" Hardware Display Blindness**: When sticks run in kiosk mode on overhead bar TVs, operators and technicians cannot tell which physical stick is plugged into which screen, what resolution it is rendering (`1080p` vs `4K`), what software version it is running, or whether it is online.
3. **Wi-Fi Unplugging & Billing Evasion**: In SaaS billing models ($42–$68/mo), delinquent or non-paying venues can simply disconnect the venue Wi-Fi router to evade cloud kill switches, keeping the software running indefinitely for free.
4. **Ladder Ergonomics & Remote Typing Friction**: Installing or replacing a stick on an 11-foot sports bar ceiling requires balancing on a ladder while using a cheap plastic remote to type long venue URLs and Wi-Fi credentials into an on-screen browser.
5. **Offline-First Non-Payment Protection**: Operators need deterministic, 100% offline-verifiable authorization codes (KILL, UNLOCK, RENEWAL) that work without cloud dependencies or central server round-trips. Note: Client-side stick-code and PIN backoff stored in `localStorage` is a **deterrent, not DRM** — clearing browser storage resets client backoff, while server-side lockouts remain authoritative when online.

---

## 2. Decision: The Golden Combo + Tap-to-Claim Architecture

We implemented a unified, 5-tier architecture spanning the pure TypeScript engine (`licenseGuard.ts`), platform-agnostic relay core (`stickCore.ts`), self-aware stick runtime (`useStickRuntime.ts`), and operator suite:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    SELF-AWARE MEDIA STICK ARCHITECTURE                      │
├──────────────────┬──────────────────┬──────────────────┬────────────────────┤
│ 1. BATCH MINT &  │ 2. SELF-AWARE    │ 3. 35-DAY LEASE &│ 4. TAP-TO-CLAIM    │
│    BOX LABELS    │    HEARTBEAT HUD │    OFFLINE CODES │    PROVISIONING    │
├──────────────────┼──────────────────┼──────────────────┼────────────────────┤
│ • Batch mint 1-20│ • 30s telemetry  │ • 35-day dead-man│ • QR on unassigned │
│ • Next free tag  │ • Res & version  │ • Auto-renewing  │ • Mobile camera scan│
│ • Printable QR   │ • Remote 'I' HUD │ • Deterministic  │ • Beams venue &    │
│ • 15s flash prep │ • Live dot status│   HMAC-SHA256 PIN│   license lease    │
└──────────────────┴──────────────────┴──────────────────┴────────────────────┘
```

### 2.1. Approach 1: Batch Minting & First-Boot Auto-Enrollment
- **1-Tap Batch Minting**: Operators specify quantity (e.g. 5 sticks, unit cost $20) in `OwnerStickBatchModal.vue`. The store calls `batchMintSticks()`, which scans existing tags and assigns the next sequential `TR-STICK-###` serials and 128-bit cryptographic secrets.
- **Printable QR Box Sheet**: Renders an interactive, print-ready sticker sheet (`OwnerStickLabelSheet.vue`) embedding `?stick=TR-STICK-005&k=<key>#display`.
- **Zero-Typing Flash**: Technicians scan the box QR at home in the stick's browser. The stick stores its identity, pings `/api/sync/stick-checkin`, and automatically flips from `• Factory Sealed Box` to `✓ Flashed & Ready` in warehouse inventory.

### 2.2. Approach 2: Self-Aware Stick Runtime & Telemetry HUD
- **Autonomous Heartbeat**: Running `#display`, `useStickRuntime.ts` transmits a lightweight check-in payload every 30s reporting viewport resolution, app version, boot counter, and venue slug.
- **On-Screen Self-Aware HUD (`StickHud.vue`)**: Pressing `I` or `INFO` on the remote (or tapping the top-left 64×48px invisible touch hotspot) summons an on-screen HUD displaying unit serial, venue assignment, screen label, active feed, lease state, and last check-in age.
- **Fleet Presence Indicators**: The operator's inventory cards render real-time presence indicators: `🟢 ONLINE` (< 90s), `🟡 Seen recently` (< 15m), or `🔴 OFFLINE`.

### 2.3. Approach 3 & 4: Dead-Man's Lease & Deterministic Offline Codes
- **35-Day Dead-Man's Cryptographic Lease**: For monthly accounts, local license leases are valid for 35 days (31 days billing + 4 days grace). While online and in good standing, heartbeats automatically extend the lease by 35 days. If a non-payer disconnects Wi-Fi, the stick autonomously locks upon lease expiration (`StickLockScreen.vue`).
- **Over-The-Air Cloud Kill Switch**: Operators can toggle `Suspend Stick` in `OwnerStickSecurityModal.vue`. The relay sends `suspended: true`, immediately locking the stick on its next check-in.
- **Offline Deterministic 6-Digit Codes (`licenseGuard.ts`)**: Using HMAC-SHA256 over `purpose + YYYY-MM`, the engine derives 6-digit codes that rotate monthly:
  - `KILL`: Bricks the stick into lockout mode offline.
  - `UNLOCK`: Clears a lockout while keeping the existing lease.
  - `RENEW`: Clears locks and grants a fresh 35-day offline lease.
- Codes are verified 100% locally on the stick via `StickCodeEntry.vue`, accepting last month's codes during rollover windows.

### 2.4. Approach 5: Ladder-Friendly QR Tap-to-Claim Provisioning
- **Unassigned Screen QR (`StickClaimScreen.vue`)**: When an in-stock stick boots without venue assignment, it displays a high-contrast QR code pointing to `?claim=TR-STICK-005#owner`.
- **Zero-Remote Bar Handshake**: The technician climbs the ladder, plugs in the stick, and scans the TV with their phone. The phone opens `#owner`, presents `OwnerStickClaimModal.vue`, allows picking the venue and screen name, and beams the assignment to the relay.
- The stick picks up the assignment within seconds, connecting to the venue channel, setting the feed, and applying Title Safe overscan without touching the remote.

---

## 3. Structural Decomposition & Line Count Compliance

All components and engines adhere strictly to the Anti-God Component Rule ($< 500$ lines):

| Component / Engine | Path | Line Count | Responsibility |
| :--- | :--- | :---: | :--- |
| `stick.ts` | `src/types/stick.ts` | 98 | Wire & runtime type definitions (leaf module) |
| `licenseGuard.ts` | `src/engine/license/licenseGuard.ts` | 338 | Pure offline cryptographic lease & code engine |
| `licenseGuard.test.ts` | `src/engine/license/__tests__/licenseGuard.test.ts` | 170 | 20 unit tests for codes, leases, and presence |
| `stickCore.ts` | `server/stickCore.ts` | 231 | Platform-agnostic serverless & dev relay core |
| `stickCore.test.ts` | `server/__tests__/stickCore.test.ts` | 148 | 10 unit tests for relay checkin & control |
| `stickService.ts` | `src/services/stickService.ts` | 102 | Best-effort network client for stick relay |
| `useStickRuntime.ts` | `src/composables/useStickRuntime.ts` | 275 | Reactive stick singleton & self-awareness brain |
| `useOwnerStickSync.ts` | `src/composables/useOwnerStickSync.ts` | 86 | Owner-side polling & control push composable |
| `StickCodeEntry.vue` | `src/components/display/StickCodeEntry.vue` | 118 | 6-digit remote-friendly tactile code input |
| `StickLockScreen.vue` | `src/components/display/StickLockScreen.vue` | 51 | Suspended / expired fullscreen lockout overlay |
| `StickClaimScreen.vue` | `src/components/display/StickClaimScreen.vue` | 54 | Unassigned stick QR tap-to-claim screen |
| `StickHud.vue` | `src/components/display/StickHud.vue` | 128 | Remote INFO stick diagnostics & service HUD |
| `StickGuardOverlay.vue` | `src/components/display/StickGuardOverlay.vue` | 52 | Plug-and-play App shell overlay mount |
| `OwnerStickStatusStrip.vue` | `src/components/owner/OwnerStickStatusStrip.vue` | 89 | Card presence dot, telemetry & action bar |
| `OwnerStickBatchModal.vue` | `src/components/owner/OwnerStickBatchModal.vue` | 84 | Batch mint quantity stepper modal |
| `OwnerStickLabelSheet.vue` | `src/components/owner/OwnerStickLabelSheet.vue` | 83 | Printable QR sticker sheet overlay |
| `OwnerStickSecurityModal.vue` | `src/components/owner/OwnerStickSecurityModal.vue` | 158 | Remote suspend toggle & offline code viewer |
| `OwnerStickClaimModal.vue` | `src/components/owner/OwnerStickClaimModal.vue` | 134 | Scanned stick venue assignment sheet |
| `OwnerHardwareTab.vue` | `src/components/owner/OwnerHardwareTab.vue` | 483 | Warehouse stock & deployed fleet manager |

---

## 4. Verification & Testing

- **Engine & Relay Unit Tests**: 30 unit tests covering HMAC derivation, 35-day lease expiry, clock drift, TOFU key authentication, and brute-force protection.
- **Store & Runtime Tests**: 39 unit tests in `ownerStore.test.ts` and `useStickRuntime.test.ts` validating batch minting, report ingestion, tap-to-claim assignments, and offline code unlocks.
- **Full Test Suite**: 44 test suites (332 unit tests) passing with 0 failures (`npm run test:fast`).
- **Type Safety**: 0 TypeScript errors (`npx tsc --noEmit`).
- **Build Status**: Production bundle builds cleanly (`npm run build`).

