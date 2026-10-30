# ADR-014: Multi-Venue CRM, Hardware Fleet Management & Offline Commercial Ledger (Owner Admin Suite) 🏢

> **Status**: Accepted  
> **Date**: 2026-10-29 (Updated 2026-10-30)  
> **Author**: St0lenThunda / TableRun Engineering  
> **Context**: Internal back-office operator tooling across multi-venue bar networks, hardware fleet inventory, and offline accounting (strictly internal — excluded from customer sales, cost, and advertising collateral).

---

## 1. Context & Problem Statement

TableRun began as an offline-first tournament bracket director and has evolved to include live Bar TV displays, mobile player scoreboards, and 14-week cue sports league management. However, scaling TableRun into a viable commercial enterprise introduces multi-venue operational challenges:
1. **Multi-Venue Facility Fragmentations**: Operating weekly tournaments across 4 to 8 different sports bars and pool halls requires tracking distinct facility profiles, contact managers, Wi-Fi credentials, table specifications, and permanent vanity broadcast slugs.
2. **Streaming Hardware Dongle Management**: Operators deploy budget streaming sticks (Walmart onn. Google TV 4K, Amazon Fire TV) running TV Bro or Silk browsers. Operators need a centralized inventory tracking assigned screens, pairing PINs, kiosk lockdown status, and default broadcast feeds.
3. **Commercial Financial Accounting**: Operators collect monthly software fees ($42–$68/mo), sell $385 Turnkey Hardware Kits, deduct weekly $3–$5 TD administrative cuts from entry pots, and share 50/50 or 75/25 TV sponsor ad revenues. An offline commercial ledger is needed that tracks cash, cash envelopes, checks, and digital settlements without cloud accounting software.
4. **Data Sovereignty & Zero Spectator Leakage**: Because players and spectators connect their personal smartphones to the tournament stream via `#player`, commercial contracts, facility Wi-Fi passwords, and revenue ledgers must **never leak** to public clients or sync channels.

---

## 2. Decision & Architecture

We introduce the **TableRun Owner Admin Suite** (`#owner` / `#admin`), an offline-first back-office management console governed by four architectural invariants:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       TABLERUN OWNER ADMIN SUITE (#owner)                    │
├──────────────────┬──────────────────┬──────────────────┬────────────────────┤
│   1. VENUE CRM   │   2. BILLING &   │   3. HARDWARE    │    4. DATA &       │
│                  │     LICENSING    │      FLEET       │     SECURITY       │
├──────────────────┼──────────────────┼──────────────────┼────────────────────┤
│ • Facility profiles│• Commercial tiers│ • Streaming stick│ • Master PIN lock  │
│ • Contact managers│ • Table caps     │   registry       │ • Isolated Dexie   │
│ • Table fleet inv│ • Invoices (Paid)│ • Assigned TVs   │ • Zero sync leakage│
│ • Wi-Fi credentials│• TD admin cuts  │ • Kiosk browser  │ • Portable JSON    │
│ • Vanity slug    │ • 50/50 ad splits│ • Safe-zone preset│ • Session timeout │
└──────────────────┴──────────────────┴──────────────────┴────────────────────┘
```

### 2.1. Invariant 1: Master PIN Barrier & Session Guard
Access to `/#owner` or `/#admin` is blocked behind an interactive 4-digit Master Security PIN (`OwnerPinModal.vue`).
- Factory default PIN: `9999` (persisted in `localStorage`, rotatable in Security settings).
- Unlocked state is held in reactive memory (`sessionStorage`) and cleared on session lock or tab close.
- Tactile on-screen keypad with haptic feedback and shake animation on invalid entry.

### 2.2. Invariant 2: Isolated Local SSOT (Dexie.js Version 2)
Commercial records are stored in dedicated tables within Dexie.js (`TableRunDB` version 2):
- `db.venues`: Venue profile, contact intel, Wi-Fi credentials, and physical table inventory.
- `db.hardwareDevices`: Hardware type (onn. 4K, Fire TV), assigned screen, MAC/IP, and pairing PIN.
- `db.ownerFinancials`: Offline transactions (SaaS, kit sales, TD fees, sponsor splits).
- **Public Severing**: Private administrative tables are completely omitted from Netlify Blob sync payloads and spectator `channelId` broadcast channels.

### 2.3. Invariant 3: Hardware Dongle Fleet Management
Provides operational profiles for physical streaming hardware:
- Maps devices to physical screens (*"Main Bar Overhead North"*, *"Diamond Arena Projector"*).
- Pre-configures display attributes: Default Feed (`TOURNAMENT` vs `LEAGUE`) and Title Safe overscan compensation mode (`AUTO`, `MINIMAL`, `SAFE`, `NONE`).
- Generates and rotates 6-digit display rendezvous pairing PINs.

### 2.4. Invariant 4: 100% Offline Portable JSON Backups
In alignment with TableRun's offline-first doctrine:
- Operators can download an unencrypted or encrypted JSON snapshot (`tablerun-owner-backup-<date>.json`) containing all venues, hardware, and financial records.
- 1-click restore overwrites or merges local database records without requiring an internet connection.

---

## 3. Structural Decomposition & Line Count Compliance

Adhering strictly to the Anti-God Component Rule ($< 500$ lines):

| Component / Store | Path | Line Count | Responsibility |
| :--- | :--- | :--- | :--- |
| `owner.ts` | `src/types/owner.ts` | 215 | Domain interfaces & type definitions |
| `ownerStore.ts` | `src/stores/ownerStore.ts` | 592 | State management, Dexie SSOT, PIN auth |
| `OwnerAdminView.vue` | `src/components/owner/OwnerAdminView.vue` | 148 | Top-level back-office container & tab strip |
| `OwnerPinModal.vue` | `src/components/owner/OwnerPinModal.vue` | 187 | Master PIN keypad challenge overlay |
| `OwnerVenuesTab.vue` | `src/components/owner/OwnerVenuesTab.vue` | 348 | Venue CRM & physical table fleet |
| `OwnerHardwareTab.vue`| `src/components/owner/OwnerHardwareTab.vue`| 264 | Streaming stick fleet & screen mapping |
| `OwnerFinancialsTab.vue`| `src/components/owner/OwnerFinancialsTab.vue`| 280 | Commercial ledger & revenue metrics |
| `OwnerSecurityTab.vue`| `src/components/owner/OwnerSecurityTab.vue` | 214 | PIN rotation & portable JSON backup |
| `ownerAdmin.css` | `src/components/owner/ownerAdmin.css` | 240 | High-contrast glassmorphic styling tokens |

---

## 4. Consequences & Benefits

- **Positive**: Enables operators to manage multi-venue commercial deployments, hardware inventories, and revenue collections directly inside the PWA without external CRM or accounting subscriptions.
- **Positive**: Strict data isolation guarantees that tournament players, spectators, and bar patrons on mobile `#player` portals can never view commercial contracts, Wi-Fi passwords, or billing ledgers.
- **Positive**: Complete 100% offline functionality preserves software operation even in low-connectivity tavern basements.

