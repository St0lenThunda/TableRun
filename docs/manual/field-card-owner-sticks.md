# TableRun — Owner Stick Provisioning & Emergency Offline Codes

> **Fleet Operator & Bar-Staff Quick Reference** • `#owner` / `#admin` • `#display` • [Printable 1-Page HTML Card (with QR Codes)](./field-card-owner-sticks.html)

---

## Quick Launch QR Targets

| Role / Surface | Canonical URL (Custom LAN/Host Supported) | Manual Reference |
|---|---|---|
| **Owner Fleet Admin (`#owner` / `#admin`)** | `https://tablerun.netlify.app/#owner` | [05 · Admin, Owner Fleet & Security](./05-admin-owner-fleet-and-security.md) |
| **Bar TV Kiosk (`#display`)** | `https://tablerun.netlify.app/#display` | [04 · Players, Haptics & Bar TVs](./04-players-haptics-and-bar-tvs.md) |

---

## 1. Owner Console (`#owner` / `#admin`) & League Entitlement

- **PIN Gate (`Owner Admin Suite`)**: Open `#owner` (or `#admin`) → **`Enter 4-digit Master Security PIN`** (`<4-digit PIN>`).
  - **4 Tabs**: **`Venues & CRM`** · **`Hardware & Stock`** · **`Commercial & Billing`** · **`Security & Backup`**. Tap **`Lock Session`** when done.
- **Venue League Entitlement (`#league`)**:
  - Commercial venues require **`League Enabled (Paid)`** **AND** subscription status **`ACTIVE`**, **`TRIAL`**, or **`LIFETIME`** (`DUE` and `PAST_DUE` are blocked from `#league`).
  - **Champ's North (`champs-billiards` / `champs-north`)** carries permanent **`Champ's North Sanctuary Exempt`** status.

---

## 2. Stick Lifecycle: Batch Mint → Flash → Tap-to-Claim

1. **Batch Mint (`Hardware & Stock`)**: Tap **`Batch Mint`** → select **`1–20`** sticks + unit cost → **`Mint <N> Stick(s)`**. Generates sequential **`TR-STICK-###`** serials + 128-bit **`<stickKey>`** secrets.
2. **Print Box QR Labels & First-Boot Flash**: Click **`Print Labels`** (3-column cut grid, error correction `M`). Each label encodes `/?stick=TR-STICK-###&k=<stickKey>#display` (*"Scan once to activate"*).
   - Open once on the stick's kiosk browser → saves identity to `localStorage`, strips `?stick=&k=` from the URL bar, starts **30s** check-ins + **60s** clock ticks, and automatically flips status to **`✓ Flashed & Ready`**.
3. **On-Site Tap-to-Claim**: Plug stick into Bar TV → screen shows **`Scan to Set Up This Screen`** (`/?claim=TR-STICK-###` + `#owner`).
   - Scan with phone → unlock `<4-digit PIN>` → choose **Venue**, **Screen name**, **Feed** (`Auto` / `Tourney` / `League`), **TV overscan** (`Minimal` / `Safe` / `Auto` / `None`) → **`Assign & Beam to Stick`** (applies within **≤ 30s**). *(`PAST_DUE` venues assign with `Auto-renew: OFF`.)*
4. **Classic 6-Digit Fallback**: Tap **`Use classic 6-digit pairing instead`** on TV → displays **`###-###`** (**`10m` TTL**, polls every `1.5s`) + `?pair=` QR. Director enters code in **`Pair Bar TV Screen`** (`Pair TV` in `#league` or `Pair Bar TV`).

---

## 3. 35-Day Dead-Man's Lease, Stick HUD & Remote Controls

- **35-Day Lease Rules**: **`35 days`** total (**31-day** billing month + **4-day** offline grace). Amber warning **`EXPIRES IN <n>d`** begins at **`< 5` days** remaining. **`LIFETIME`** kits never expire (still remotely suspendable). Online sticks with `Auto-renew: ON` reset `+35d` on every 30s check-in.
- **Remote Controls (`Codes & Lock`)**:
  - **`Suspend Stick (Remote Kill)`** / **`Reinstate Stick`**: locks or unlocks on next **≤ 30s** check-in.
  - **`Auto-renew: ON/OFF`**: `ON` auto-extends `+35d`; `OFF` arms the 35-day dead-man's switch.
  - **`+35 days`**: immediate lease extension pushed via relay.
  - **`To Stock`** (hardware card): recalls stick to warehouse & returns TV to Claim Screen. *(Use `Assign & Beam to Stick` or `Codes & Lock` to push config changes.)*
- **Stick HUD (On Bar TV)**: Press **`I` / `Info`** on the TV remote **OR** tap the invisible **64×48px top-left corner** hotspot. Auto-closes after **20s** idle. Shows `TR-STICK-###`, `Venue`, `Screen`, `Feed`, `License`, `Last check-in`, `Boot count`, and the 6-digit keypad.
- **Lock Screen (`TableRun Screen Locked`)**: Fullscreen cover across all routes — **`License Expired`** or **`Service Suspended`**.

---

## 4. Offline HMAC-SHA256 Emergency Codes & Phone-Read Flow

- **Algorithm**: 6-digit **`###-###`** code derived 100% offline via **`HMAC-SHA256(<stickKey>, "<PURPOSE>|<YYYY-MM>")`** (UTC), reading the first 4 bytes as big-endian `uint32 % 1,000,000`. Verifies **current + prior UTC `YYYY-MM`** month.

| Code Purpose | Offline Effect | Critical Edge-Case Rule |
|---|---|---|
| **`KILL`** (`Kill code`) | Locks stick immediately (`KILL_CODE`), even with Wi-Fi unplugged | **Remote `Reinstate Stick` does NOT clear `KILL_CODE`** — requires `UNLOCK` or `RENEW` on the stick! |
| **`UNLOCK`** (`Unlock code`) | Clears lock; **lease expiry unchanged** | If the 35-day lease is already expired, stick stays locked — use **`RENEW`** instead. |
| **`RENEW`** (`Renewal code`) | Clears lock **AND** grants **+35 days** offline | Protected by **`Math.max`** anti-rollback merge when Wi-Fi reconnects. |

- **Phone-Read Workflow (Operator → Bar Staff)**:
  1. **Operator (`#owner`)**: `Hardware & Stock` → **`Codes & Lock`** → **`Reveal`** (`Offline codes for YYYY-MM`) → read `###-###` aloud (tap **`Hide`** when done).
  2. **Bar Staff (`#display`)**: If unlocked, press **`I` / `Info`** or tap **64×48px top-left corner** (if locked, keypad is already on screen). Enter 6 digits via remote or touch → press **`Enter` / `✓`**.
- **Security Handling**: Never post `<4-digit PIN>`, `<stickKey>` box-label URLs, or revealed `###-###` codes publicly; keep printed box QR sheets in operator custody.

---

**Manual Index & Editions**: [Complete Edition Index](./README.md) · [Live-Ops Edition Index](./live-ops/README.md) · [Printable HTML Card](./field-card-owner-sticks.html) · *TableRun - A StolenThunda Product*
