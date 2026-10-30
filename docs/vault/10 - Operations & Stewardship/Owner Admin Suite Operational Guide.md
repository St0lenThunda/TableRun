# TableRun Owner Admin Suite Operational Guide 🏢📺

> **Audience**: Internal TableRun Operators, Field Technicians, and Master Administrators (Strictly Internal — Never Included in Customer Sales, Cost, or Advertising Collateral)  
> **Location**: TableRun Back-Office Suite (`#owner` / `#admin`)  
> **Master Security**: 4-digit PIN barrier (default `9999`)  
> **Architectural References**: [[ADR-014 Multi-Venue CRM, Hardware Fleet Management & Offline Commercial Ledger (Owner Admin Suite)]], [[ADR-015 Self-Aware Media Sticks, Dead-Man's Lease & Tap-to-Claim Provisioning]], [[ADR-016 Progressive Disclosure Landing Page, Hero Playground & Venue League Entitlement Gate]]

---

## 1. Overview & Operational Scope

The **TableRun Owner Admin Suite** (`#owner` or `#admin`) is an internal, offline-first operator console designed exclusively for managing multiple venues, a fleet of streaming TV sticks (both in warehouse stock and deployed at venues), and offline accounting records.

> [!IMPORTANT]
> **Internal Operator Boundary**: All capabilities in `#owner` (warehouse stock tracking, batch stick minting, self-aware stick telemetry, remote suspend switches, 35-day dead-man's leases, and offline 6-digit kill/unlock/renewal codes) are **strictly internal operator governance tools**. They are never exposed to spectators or customers, never billed as add-on line items, and never included in customer-facing sales, pricing, or advertising materials.

Unlike public or spectator views (`#display`, `#player`), the Owner Admin Suite is **100% data-isolated**:
- **Local SSOT (`Dexie.js` v2)**: Records live in dedicated local IndexedDB tables (`venues`, `hardwareDevices`, `ownerFinancials`).
- **Zero Spectator Leakage**: Private CRM data, Wi-Fi passwords, stick cryptographic keys, and financial ledgers are completely omitted from spectator sync payloads (`syncService.ts`).
- **PIN-Guarded Session**: Protected by a customizable 4-digit Master Security PIN (`OwnerPinModal.vue`) with session isolation (`sessionStorage`) and instant lock controls.

---

## 2. Hardware Fleet & Warehouse Stock Management

TableRun tracks two lifecycle states for streaming hardware (`HardwareStockStatus`):
1. **Warehouse & Trunk Stock (`IN_STOCK`)**: Unassigned media sticks stored in the operator's warehouse or vehicle trunk (either `• Factory Sealed Box` or `✓ Flashed & Ready`).
2. **Deployed at Venue (`DEPLOYED`)**: Media sticks installed and active on overhead TVs at a specific venue.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       STREAMING HARDWARE LIFECYCLE                          │
├─────────────────────┬───────────────────────┬───────────────────────────────┤
│ 1. FACTORY SEALED   │ 2. FLASHED & READY    │ 3. DEPLOYED AT VENUE          │
│    (In Trunk/Stock) │    (Pre-Configured)   │    (Active Overhead TV)       │
├─────────────────────┼───────────────────────┼───────────────────────────────┤
│ • Minted via Batch  │ • Flashed at home via │ • Placed via Tap-to-Claim QR  │
│   Mint button       │   Box Sticker QR      │   or 1-click Deploy in #owner │
│ • Sequential serial │ • Self-reports res,   │ • 35-day dead-man's lease     │
│   & 128-bit key     │   version & boot #1   │ • Live presence dot (online)  │
│ • Printable QR box  │ • Ready in trunk for  │ • Overhead safe overscan mode │
│   label generated   │   bar installation    │ • Remote suspend & kill codes │
└─────────────────────┴───────────────────────┴───────────────────────────────┘
```

### 2.1. Rapid Batch Onboarding (15-Second Flashing)
1. Open `#owner` → **Hardware & Stock** (`OwnerHardwareTab.vue`) and click **`Batch Mint`**.
2. In `OwnerStickBatchModal.vue`, use the `-` / `+` steppers to choose the quantity (1 to 20 sticks).
3. Click **`Mint Sticks`**: `ownerStore.batchMintSticks()` scans existing serials, generates the next sequential `TR-STICK-###` tags, and mints a unique 128-bit `stickKey` per unit.
4. `OwnerStickLabelSheet.vue` opens automatically with a print-ready grid of QR stickers (`?stick=TR-STICK-005&k=<stickKey>#display`). Click **`Print Labels`** to print the sticker sheet (`@media print` isolates the label grid).
5. When unboxing a stick at home, open its kiosk browser (TV Bro) and scan or open the box label URL once:
   - `useStickRuntime.ts` persists the stick's identity (`stickId`, `stickKey`, `firstSeenAt`, `bootCount`) in `localStorage` and strips the secret key from the URL bar.
   - The stick sends its first heartbeat to `/api/sync/stick-checkin` reporting its viewport resolution (`1920x1080` or `3840x2160`), app version, and boot count.
   - When `#owner` polls `/api/sync/stick-status`, `applyStickReport()` automatically flips the stock unit from `• Factory Sealed Box` to **`✓ Flashed & Ready`**.

### 2.2. Ladder-Friendly QR Tap-to-Claim Installation (Option 5)
When installing an unassigned stock stick at a venue:
1. Plug the pre-flashed stick into the overhead TV's HDMI port.
2. Because the stick has no venue assignment yet (`needsClaim === true`), `StickGuardOverlay.vue` renders `StickClaimScreen.vue` with a large QR code encoding `?claim=TR-STICK-005#owner`.
3. Scan the TV screen with the operator's smartphone camera:
   - `App.vue` parses `?claim=TR-STICK-005`, calls `ownerStore.requestStickClaim('TR-STICK-005')`, and opens `#owner`.
   - After unlocking the Master PIN, `OwnerStickClaimModal.vue` opens automatically for `TR-STICK-005`.
4. Select the **Venue**, confirm or customize the **Screen Name** (e.g., *North Overhead TV*), pick the **Feed** (`AUTO`, `TOURNAMENT`, or `LEAGUE`), and select the **TV Overscan** preset (`MINIMAL`, `SAFE`, `AUTO`, `NONE`).
5. Tap **`Assign & Beam to Stick`**:
   - Updates local Dexie inventory (`status: 'DEPLOYED'`, `venueId`, `assignedScreen`) and arms the license lease (`assignStickToVenue`).
   - Pushes the control payload (`pushStickControl`) to `/api/sync/stick-control`.
   - On its next heartbeat (within 30s), the stick receives the assignment, switches its sync channel (`reconnectSyncChannel(venueSlug)`), applies the feed and overscan settings, and launches the live scoreboard — zero TV remote typing required.

### 2.3. Self-Aware Stick HUD (`StickHud.vue`)
On any provisioned stick running `#display`:
- Press **`I`** or **`INFO`** on the TV remote (or tap the invisible 64×48px top-left corner hotspot) to toggle the on-screen diagnostic HUD.
- Displays: Unit ID (`TR-STICK-###`), assigned Venue & Screen name, active Feed, License status (`ACTIVE`, `EXPIRES IN Xd`, or `LOCKED`), time since last check-in, and boot count.
- Includes the 6-digit service code keypad (`StickCodeEntry.vue`) and auto-closes after 20 seconds of inactivity.

---

## 3. Non-Payment Enforcement & Offline License Guard

TableRun provides a two-layer enforcement architecture (`src/engine/license/licenseGuard.ts`) that works both over the cloud relay and **100% offline** (if a venue unplugs its Wi-Fi router).

### 3.1. Layer 1: Over-The-Air Cloud Suspend
- In `#owner` → **Hardware & Stock**, click **`Codes & Lock`** on any stick card to open `OwnerStickSecurityModal.vue`.
- Click **`Suspend Stick (Remote Kill)`**: sets `suspended: true` and pushes to `/api/sync/stick-control`.
- On its next check-in (≤ 30s), the stick transitions to `LOCKED` (`reason: 'REMOTE_SUSPEND'`) and covers the display with `StickLockScreen.vue`.
- Clicking **`Reinstate Stick`** clears the remote suspension on the stick's next check-in.

### 3.2. Layer 2: 35-Day Dead-Man's Lease (`LEASE_DURATION_DAYS = 35`)
- Monthly venues are issued a 35-day local lease (`leaseExpiresAt = now + 35 days`) with `autoRenew: true`.
- Every online heartbeat while `autoRenew && !suspended` silently extends `leaseExpiresAt` to `now + 35 days`.
- If an account becomes delinquent (`PAST_DUE`) or the operator toggles **`Auto-renew: OFF`**, heartbeats stop extending the lease.
- If the venue unplugs Wi-Fi to block a remote suspend, the local clock on the stick still evaluates `evaluateLicense()` every 60 seconds:
  - Within 5 days of expiry (`LEASE_WARNING_DAYS = 5`), the HUD status shifts to `EXPIRING`.
  - Once `now >= leaseExpiresAt`, the stick locks itself offline (`reason: 'LEASE_EXPIRED'`).
- Perpetual (`LIFETIME`) venues use `leaseExpiresAt: null` (no time expiry), while remaining controllable via remote suspend or manual kill codes.

### 3.3. Deterministic 6-Digit Offline Service Codes (HMAC-SHA256)
In `OwnerStickSecurityModal.vue`, click **`Reveal`** to view the stick's three 6-digit codes for the current UTC billing month (`YYYY-MM`):

| Code Type | Purpose (`StickCodePurpose`) | Offline Effect on Stick (`applyCodePurpose`) |
| :--- | :--- | :--- |
| **Kill Code** | `KILL` | Immediately locks the stick (`lockedReason: 'KILL_CODE'`). Survives reboots and cannot be cleared by a normal relay heartbeat. |
| **Unlock Code** | `UNLOCK` | Clears `lockedReason` (`null`) while leaving `leaseExpiresAt` unchanged. |
| **Renewal Code** | `RENEW` | Clears `lockedReason` (`null`) **and** extends `leaseExpiresAt` by a full 35 days from the moment entered (`mergeLease` preserves offline renewals even if an older relay timestamp arrives later). |

- **Zero Server Round-Trip**: Codes are derived via `HMAC-SHA256(stickKey, "${purpose}|${YYYY-MM}")` and verified locally on the stick by `verifyStickCode()`.
- **Month-Boundary Grace**: `verifyStickCode()` accepts both `billingPeriod(now)` and `previousBillingPeriod(now)` so a code texted on the last night of a month still works the next morning.

---

## 4. Venue Profile CRM & Live Vanity Slug Sync

In `#owner` → **Venues & CRM** (`OwnerVenuesTab.vue`), operators manage:
- Facility name, street address, and primary contact details (GM/Owner name, phone, email).
- Venue Wi-Fi SSID and password (with 1-click clipboard copy).
- Physical table inventory (`VenueTableItem[]`: table number, name, size `7ft`/`8ft`/`9ft`/`10ft`, model, availability toggle).
- License tier, subscription status, and permanent broadcast vanity slug (`OwnerVenueLicenseCard.vue`).
- Per-venue **League Night Suite (`#league`)** entitlement toggle (`leagueEnabled`) with permanent **Champ's North Sanctuary Exemption** (`isChampsSanctuaryVenue`).

### 4.1. Per-Venue League Suite Entitlement & Champ's North Sanctuary (`OwnerVenueLicenseCard.vue`)
- **Champ's North Sanctuary Exemption**: The founding home venue (**Champ's Billiards**, `venue-champs-billiards` / `champs-billiards` / `champs-north`) is permanently entitled to the League Night Suite regardless of toggle state, displaying a **`★ Champ's North Sanctuary Exempt`** badge in `#owner`.
- **Commercial Venue Gatekeeper**: All newly created commercial venues default to `leagueEnabled: false` (`Tournament Only`). Operators can grant or revoke League Night Suite (`#league`) access with 1 click in `OwnerVenueLicenseCard.vue` (`✓ League Enabled` vs `• Tournament Only`) and save via **`Save Changes`**.
- **Landing & Route Enforcement (`ownerStore.isLeagueEntitled`)**: When a visitor's active channel/venue is unentitled, all interactive `League Night` / `League Suite` launch buttons on the Landing Page are hidden (while passive marketing/educational previews remain visible), and direct navigation to `#league` is blocked.

### 4.2. Instant Broadcast Channel Synchronization
When an operator edits a venue's **Broadcast Slug** and clicks **`Save Changes`** in `OwnerVenuesTab.vue`:
1. The slug is normalized (`cleanSlug`) and persisted to Dexie via `ownerStore.updateVenue()`.
2. `setOwnChannelId(cleanSlug)` updates localStorage (`tablerun_channel_id`) and dispatches `tablerun:channel-changed`.
3. `reconnectSyncChannel(cleanSlug)` updates the browser URL (`?channel=<cleanSlug>`), resets the active sync connection, and reconnects `BroadcastChannel` and SSE/polling to the new slug immediately.

---

## 5. Internal Ledger & Portable Offline Backups

- **Internal Financial Ledger (`OwnerFinancialsTab.vue`)**: Tracks operator transactions (`SAAS_SUBSCRIPTION`, `HARDWARE_KIT_SALE`, `TD_ADMIN_FEE`, `LEAGUE_ADMIN_FEE`, `AD_SPONSOR_SPLIT`, `OTHER`) across `CASH`, `CASH_ENVELOPE`, `CHECK`, `STRIPE`, `VENMO`, and `ZELLE`, with `PAID` / `PENDING` / `OVERDUE` / `VOID` statuses.
- **Portable JSON Backup & Restore (`OwnerSecurityTab.vue`)**:
  - **Export**: `ownerStore.exportOwnerBackup()` serializes all venues, hardware devices (including `stickKey` secrets and stock units), and financial records into a timestamped JSON file.
  - **Import**: `ownerStore.importOwnerBackup()` validates and restores the full snapshot into Pinia and Dexie v2 tables with zero cloud dependency.

