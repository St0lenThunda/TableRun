# Walkthrough: Random Cue-Sports Channel Slugs & 6-Digit TV Rendezvous Pairing

**Date**: October 24, 2026  
**Objective**: Dual-solution implementation for frictionless tournament broadcast discovery on commercial bar televisions, projectors, and Amazon Fire Sticks.

---

## 1. Executive Summary

When running a billiards tournament in a commercial venue (e.g., sports bars, pool halls), manual entry of cryptic cryptographic IDs (such as `UoifdZWoNuayf2VFfb4Xug`) via an on-screen TV remote keyboard is frustrating, error-prone, and slow.

To solve this, TableRun now provides **two coordinated solutions**:
1. **Random Cue-Sports Channel Slugs**: Instead of cryptic Base64 hashes, channels default to randomized, human-readable pool hall passphrases (e.g. `chalk-break-run-42`, `gold-vector-snap-51`). Slugs are 100% lowercase, hyphen-delimited, and typed effortlessly on TV remotes without shifting to capital or symbol keyboards.
2. **6-Digit TV Rendezvous Pairing**: When a TV opens `#display` with no tournament active or when manually triggered, it presents a 4K broadcast screen showing a glowing 6-digit pairing code (e.g. `779 - 227`) and an instant-scan QR code. On their phone, the Director opens **Pair Bar TV**, enters the 6 digits, and the TV instantly claims the channel and mounts the live tournament scoreboard.

---

## 2. Solution 1: Random Cue-Sports Channel Slugs

Channel generation in [`src/utils/channelSlug.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/utils/channelSlug.ts) utilizes curated dictionaries of authentic cue-sports terminology combined with cryptographic randomness (`globalThis.crypto.getRandomValues`).

### Architecture & Format
```
[cue-adjective]-[cue-noun]-[cue-action]-[number 10-99]
Example: gold-vector-snap-51
```

- **Dictionary Depth**: 37 adjectives $\times$ 36 nouns $\times$ 36 actions $\times$ 90 numbers = **4,315,680 unique combinations**.
- **Backend Compatibility**: Adheres to `/^[A-Za-z0-9_-]{8,64}$/`, allowing zero-friction persistence across SQLite / Cloudflare KV and Netlify Functions.
- **TV Remote Friendly**: All lowercase characters, letters and numbers only, delimited by hyphens.

![Player Phone QR Modal with Random Cue-Sports Slug](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/57_qr_share_modal_random_slug.png)

---

## 3. Solution 2: 6-Digit TV Rendezvous Pairing Screen

Unpaired bar televisions and venue projectors running TableRun display [`TvPairingScreen.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/TvPairingScreen.vue).

### Key Features:
- **Ultra-Legible 6-Digit Code**: Rendered in a cyan-bordered, high-contrast container with grouped spacing (`779 - 227`) readable from 30+ feet across a busy venue.
- **Auto-Expiring Ephemeral Codes**: Codes are stored on the sync relay with a 10-minute TTL.
- **Real-Time Polling Engine**: The TV polls `/api/sync/pair-status?code=XXXXXX` every 3 seconds. The moment the Director claims the code, the TV automatically persists the channel to `localStorage`, updates the browser URL, and transitions to the live 4K scoreboard.
- **Zero-Typing Camera QR**: Bartenders or Directors can point their phone camera at the screen to pair instantly.
- **Demo Mode Fallback**: Provides a 1-tap shortcut to launch an 8-ball demo scoreboard for equipment testing before the bracket begins.

![Bar TV 4K Pairing Screen](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/55_bar_tv_pairing_screen.png)

---

## 4. Director Phone TV Pairing Modal

The Tournament Director can pair any screen from their phone via [`TvPairingModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/TvPairingModal.vue).

### Triggers:
1. **🎱 8-Ball Mobile Nav Drawer**: Tap the 8-Ball, select **Pair Bar TV**.
2. **Director Overflow Menu**: Click the three dots on the master bracket toolbar, select **Pair Bar TV Screen...**.
3. **QR Share Modal**: Click **Need to pair an overhead TV display? Use 6-Digit Screen Code &rarr;**.

![Director Phone TV Pairing Modal](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/56_director_tv_pairing_modal.png)

---

## 5. Architectural Integrity & Verification

| Metric / Check | Standard | Result | Notes |
| :--- | :--- | :--- | :--- |
| **Vitest Test Suite** | 100% Pass | **168 / 168 Passing** | 25 test files verified |
| **Type Safety** | `vue-tsc -b` | **Clean (0 errors)** | Zero TypeScript or lint errors |
| **Anti-God Component** | Max 500 lines | **All < 475 lines** | `TvPairingScreen.vue` (431), `BarTvDisplay.vue` (436) |
| **Production Build** | `vite build` | **519ms Clean Build** | PWA precache 17 entries |
