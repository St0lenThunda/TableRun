# 05 · Admin, Owner Fleet & Security (`#owner` / `#admin`)

**Previous:** [04 · Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md) · [Manual Index](./README.md) · **Next:** [06 · Swarm Simulator & Diagnostics](./06-swarm-simulator-and-diagnostics.md) · **Quick Card:** [Owner Sticks Field Card](./field-card-owner-sticks.md) ([HTML](./field-card-owner-sticks.html))

> **Scope Separation Notice:** Sections `1`–`4` cover **Daily Venue & Fleet Operations** (venue entitlements, batch minting, tap-to-claim, remote stick management, and emergency offline codes). Section `5` (**`Admin-Only Operations & Fleet Security`**) isolates sensitive back-office governance: Spectator Leakage isolation, Master PIN management, and JSON backup/restore.

![Owner Fleet Hardware & Stock Console](./assets/screenshots/05-owner-fleet-hardware.png)

---

## 1. Access Control & Venue League Entitlement (`#owner` / `#admin`)

### Route Aliases & 4-Digit PIN Gate
- Both **`#owner`** and **`#admin`** mount `OwnerAdminView.vue` behind `OwnerPinModal`.
- Enter your **`<4-digit PIN>`** on the keypad (auto-submits on the 4th digit and stores unlock state in `sessionStorage`). Tap **`Lock Session`** when stepping away.
  > **PIN Length Compatibility Note:** `OwnerPinModal` stops accepting input at **4 digits**, whereas the PIN-change input in `Security & Backup` allows up to 8 characters (`maxlength="8"`). **Always keep your Master PIN to 4 digits** so it unlocks `OwnerPinModal` cleanly.

### 4 Back-Office Tabs
1. **`Venues & CRM`** — Venue status, league entitlement toggle, table inventory, and onboarding.
2. **`Hardware & Stock`** — Batch stick minting, printable QR labels, live presence, and remote/offline lock controls.
3. **`Commercial & Billing`** — Revenue ledger (`SaaS`, `Hardware Kit`, `TD Admin`, `League Admin`, `Ad Splits`).
4. **`Security & Backup`** — Master PIN governance, Zero Spectator Leakage notice, JSON backup/restore (Admin-Only section below).

### Venue League Entitlement Gate (`#league`)
`evaluateVenueLeagueEntitlement` controls access to `#league`:
- **Owner Bypass**: An unlocked Owner session can always open `#league`.
- **Sanctuary Exemption**: **Champ's North Sanctuary** (`champs-billiards` / `champs-north`) carries permanent **`★ Champ's North Sanctuary Exempt`** status.
- **Commercial Venues**: Require **`League Enabled (Paid)`** **AND** subscription status **`ACTIVE`**, **`TRIAL`**, or **`LIFETIME`**. Venues marked **`DUE`** or **`PAST_DUE`** are blocked when navigating to `#league` or `?channel=<slug>#league`.

---

## 2. Batch Stick Minting (`TR-STICK-###`) & Printable Box QR Labels

1. **Batch Mint (`Hardware & Stock → Batch Mint`)**:
   - Choose **`1` to `20`** sticks (`MAX_BATCH_MINT = 20`, default `5`) and **`Unit cost each ($)`** (default `$20`), then click **`Mint <N> Stick(s)`**.
   - Generates sequential **`TR-STICK-###`** serials above your highest existing suffix and a fresh 128-bit cryptographic **`<stickKey>`** per stick.
2. **Print Box Labels (`Print Labels` → `OwnerStickLabelSheet`)**:
   - Generates a **3-column** dashed print grid (`window.print()`) with `300px` `M`-level QR codes encoding:
     `/?stick=TR-STICK-###&k=<stickKey>#display` (*"Scan once to activate"*).
3. **First-Boot Stick Flash**:
   - Open the box QR URL once on the stick's kiosk browser (`#display`). The stick writes its identity and `<stickKey>` into `localStorage`, strips `stick` and `k` from the URL bar, starts `30s` check-ins, and flips status in `Hardware & Stock` to **`✓ Flashed & Ready`**.
   - **Keep printed box QR sheets in secure operator custody**—anyone with the `<stickKey>` URL can clone or derive offline codes.

---

## 3. On-Site Tap-to-Claim & Daily Fleet Operations

### On-Site Tap-to-Claim (`StickClaimScreen` → `OwnerStickClaimModal`)
1. Plug the flashed stick into a venue TV on `#display`. While unassigned, it renders **`Scan to Set Up This Screen`** with a QR linking `/?claim=TR-STICK-###` + `#owner` (plus a fallback link **`Use classic 6-digit pairing instead`**).
2. Scan the TV QR with the operator's phone → unlock `<4-digit PIN>` → `OwnerStickClaimModal` opens automatically (`?claim=` is stripped from the phone URL).
3. Configure:
   - **Venue**
   - **Screen name** (defaults to `"<Venue> Overhead TV"`)
   - **Feed**: `Auto` / `Tourney` / `League`
   - **TV overscan**: `Minimal` (`2.5%`) / `Safe` (`5.0%`) / `Auto` / `None` (`0%`)
4. Tap **`Assign & Beam to Stick`**. Configuration beams via `/api/sync/stick-control` and applies on the TV within **`<=30s`**. *(Note: Assigning to a `PAST_DUE` venue automatically sets `Auto-renew: OFF`.)*

### Fleet Monitoring & Quick Toggles (`Hardware & Stock`)
- **Presence Badges**: **`ONLINE`** (`<90s` since check-in), **`Seen recently`** (`<15m`), **`OFFLINE`**, or **`Never checked in`**.
- **Per-Stick Quick Controls**: Cycle **`Feed:`** (`Auto`/`Tourney`/`League`), cycle **`Safe:`** overscan (`Minimal`/`Safe`/`Auto`/`None`), or tap **`To Stock`** to recall a stick back to warehouse inventory and return the TV to `StickClaimScreen`.
- **Commercial & Billing (`OwnerFinancialsTab`)**: Tracks venue SaaS renewals, hardware kit fees, TD/League admin revenue, and sponsor ad splits.

---

## 4. Remote Control & Offline HMAC-SHA256 Emergency Codes

Open **`Codes & Lock`** (`OwnerStickSecurityModal`) on any stick card for both online relay commands and zero-Wi-Fi emergency codes:

### Online Remote Controls (Applied Within `<=30s`)
- **`Suspend Stick (Remote Kill)`** / **`Reinstate Stick`**
- **`Auto-renew: ON` / `OFF`** (`ON` auto-extends `+35d` on check-in; `OFF` arms the 35-day dead-man's countdown)
- **`+35 days`** immediate lease extension

### Offline HMAC-SHA256 Emergency Codes (`###-###`)
Every stick derives 6-digit codes 100% locally with zero internet:
`HMAC-SHA256(<stickKey>, "<PURPOSE>|<YYYY-MM>")` (UTC) → first 4 bytes as big-endian `uint32 % 1,000,000` → zero-padded **`###-###`**. Sticks accept both the **current UTC month** and the **prior UTC month** (`previousBillingPeriod`) to eliminate midnight month-boundary lockouts.

| Purpose | Offline Effect on Stick | Critical Edge-Case Rule |
|---|---|---|
| **`KILL`** (`Kill code`) | Immediately locks stick (`KILL_CODE`), even offline | **Remote `Reinstate Stick` does NOT clear `KILL_CODE`** — you must enter **`UNLOCK`** or **`RENEW`** directly on the stick! |
| **`UNLOCK`** (`Unlock code`) | Clears lock without changing lease expiry | If the 35-day lease is already expired, the stick remains locked — use **`RENEW`** instead. |
| **`RENEW`** (`Renewal code`) | Clears lock **AND** grants **`+35 days`** offline | Protected by **`Math.max`** anti-rollback merge when Wi-Fi reconnects so stale server state cannot shorten an offline renewal. |

### Phone-Read Workflow (Owner → Bar Staff)
1. **Owner (`#owner`)**: Open `Hardware & Stock` → **`Codes & Lock`** → tap **`Reveal`** (`Offline codes for YYYY-MM`), read the 6-digit **`###-###`** code aloud to bar staff, then tap **`Hide`**.
2. **Bar Staff (`#display`)**: If unlocked, press **`I` / `Info`** on the remote or tap the invisible **`64×48px` top-left corner** hotspot (if locked, the keypad is already visible). Enter the 6 digits and press **`Enter` / `✓`**.

---

## Admin-Only Operations & Fleet Security

> **Restricted Admin Boundary:** Everything in this section governs platform-level privacy, master credentials, and full-database backups. Do not share these procedures with general tournament directors or bar staff.

### 1. Zero Spectator Leakage Guarantee
`OwnerSecurityTab` enforces strict table isolation: **`venues`**, **`hardwareDevices`**, and **`ownerFinancials`** reside exclusively in local IndexedDB on the Owner device and are completely severed before `syncService.ts` publishes any tournament, player, or Bar TV broadcast state.

### 2. Master PIN Governance
- Use **`Change Master Owner PIN`** inside **`Security & Backup`** to replace the initial setup PIN immediately upon deployment.
- Keep the Master PIN to exactly **4 numeric digits** (`<4-digit PIN>`) so it matches the 4-digit auto-submit keypad in `OwnerPinModal`.
- Never write the Master PIN, `<stickKey>` box URLs, venue Wi-Fi passwords (`<wifi-password>`), door codes (`<door-code>`), or license keys (`<license-key>`) in public channels or printed table tents.

### 3. Portable JSON Backup & Restore
- **Backup**: Click **`Download Complete JSON Backup`** to export `tablerun-owner-backup-YYYY-MM-DD.json` containing venue CRM records, stick hardware inventory, and owner financials. Store backups offline in encrypted operator custody.
- **Restore**: Click **`Restore from JSON Backup`** to rehydrate a replacement Owner tablet/laptop in minutes.

### 4. Factory Reset & Dev Data Purge *(Complete Edition Pointer)*
The **`Factory Reset & Dev Data Purge`** card (**`Purge All Dev Data & Reset`** → `ConfirmModal` **`Wipe & Reset`**) is an internal administrative/lab reset tool that wipes all 10 Dexie tables, `localStorage`, and `sessionStorage`. Full documentation lives in **[06 · Swarm Simulator & Internal Diagnostics](./06-swarm-simulator-and-diagnostics.md#5-factory-reset--dev-data-purge-flows)**.

---

**Previous:** [04 · Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md) · **Next:** [06 · Swarm Simulator & Diagnostics](./06-swarm-simulator-and-diagnostics.md)
