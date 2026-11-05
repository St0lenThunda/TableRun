# Testing Multi-Display Real-Time Synchronization & Zero-Trace Cleanup Guide 🎱📺

> **Stewardship Target**: Engineering & QA Verification Guide  
> **Related Architecture**: [ADR-021: Local-First Dual-Transport State Replication](../03%20-%20Technical%20Architecture/ADRs/ADR-021%20Local-First%20Dual-Transport%20State%20Replication%20for%20Poolside%20Displays%20&%20TV%20Signage.md) • [ADR-020: League Multi-Matchup Governance](../03%20-%20Technical%20Architecture/ADRs/ADR-020%20League%20Multi-Matchup%20Simultaneous%20Governance%20&%20Historical%20Digital%20Binder.md)

---

## 1. Overview & Setup

TableRun features a **Dual-Transport State Replication Engine**:
- **Same Machine (0ms)**: Multiple browser windows or tabs on the same computer replicate state instantly using native `BroadcastChannel` with 0 bytes sent over the network.
- **Physical Devices (Wi-Fi/LAN/Cloud)**: Physical phones, tablets, and TV media sticks communicate via Server-Sent Events (SSE on LAN dev server) and Serverless Delta Polling (`@netlify/blobs` in production).

This guide explains how to spin up a sample multi-display tournament or league night on your development machine, verify real-time score updates across displays, and wipe the test fixtures completely with zero persistent development artifacts.

---

## 2. Multi-Window Parallel Testing (Side-by-Side Simulation)

To test live scoring and multi-screen synchronization on a single laptop:

### Step 1: Open the Director / Captain Scoring Console
Open your browser and navigate to:
```
http://localhost:5173/?channel=dev-test-1#league
```
- The `?channel=dev-test-1` query parameter binds this session to an isolated test channel.
- Tap **"Pick Team"** or **"Who's holding this device"** to assign your captain role (e.g. *Table 1: Triple D's*).
- Start a match or view the current week's scoresheet.

### Step 2: Open the Bar TV Signage Kiosk in a Second Window
In a second window positioned side-by-side, navigate to:
```
http://localhost:5173/?channel=dev-test-1&feed=league#display
```
- The `feed=league` parameter instructs the 4K Bar TV signage kiosk to display live Champ's League table tallies and division leaderboards.
- The `channel=dev-test-1` parameter connects this kiosk to the exact same broadcast stream as the Director window.

### Step 3: (Optional) Open the Mobile Player Spectator Portal
In a third window (or mobile device emulation in DevTools):
```
http://localhost:5173/?channel=dev-test-1#player
```
- Displays the read-only player bracket and active table schedule.

---

## 3. Live Scoring Verification

1. In the **Director / Captain Window**, click on any unplayed rack's `[+ Score]` button or tap a scored rack's `[✎ Edit]` button.
2. Record points (e.g. Home 10, Away 4 with an ERO feat toggle).
3. Confirm the rack score.
4. **Immediate Verification**:
   - The **Director Window** updates its team running total and minimized live tables strip (`🟢 Tables: [T1 10-4] ...`).
   - The **Bar TV Signage Window** immediately reflects the new score on the Table 1 scoreboard widget without requiring a page refresh.
   - The **Player Window** reflects the updated match totals.

---

## 4. Zero-Trace Development Cleanup (3 Options)

When your testing or feature verification is complete, use one of the following three zero-trace methods to ensure test data does not persist past development:

### Option A: Incognito / Private Window (Zero-Trace by Design)
- **Best For**: Rapid manual QA and smoke tests.
- **How It Works**: Open your test windows inside an **Incognito / Private Browsing** session.
- **Result**: All IndexedDB tables (`TableRunDB`), localStorage keys, and sessionStorage tokens are strictly held in volatile memory and permanently incinerated the moment the incognito window closes.

### Option B: In-App 1-Click "Purge Dev Data & Reset" (Recommended)
- **Best For**: Normal development sessions where you want to reset TableRun back to factory zero-state with a single tap.
- **Access Point 1 (TV Signage)**:
  1. On the Bar TV Display (`/#display`), press `d` or click the **Activity / Telemetry** icon in the bottom-right corner.
  2. In the modal, locate **Grid 4: Local-First Storage Health (IndexedDB)**.
  3. Click **`[🗑️ Purge Dev Data]`**.
  4. Confirm the glassmorphic prompt (`Wipe & Reset`).
- **Access Point 2 (Owner Admin Suite)**:
  1. Navigate to `/#admin` (or `/#owner`) and unlock using the Master PIN (default `9999`).
  2. Switch to the **⚙️ Security & Backup** tab.
  3. Click **`[🗑️ Purge All Dev Data & Reset]`**.
  4. Confirm the glassmorphic prompt.
- **Result**: TableRun wipes all 8 Dexie.js tables, clears all localStorage and sessionStorage, and cleanly reboots the app to default zero-state.

### Option C: Browser Console 1-Liner
- **Best For**: Automated test runners or terminal power users.
- Open the Chrome/Safari/Firefox DevTools Console (`F12` or `Cmd+Option+I`) and run:
  ```javascript
  await window.__tablerun_purge();
  ```
- To wipe while preserving non-TableRun storage keys:
  ```javascript
  await window.__tablerun_purge({ preserveNonTableRunKeys: true });
  ```

---

## 5. Verification & Troubleshooting Checklist

| Check | Expected Behavior | Remediation if Failing |
| :--- | :--- | :--- |
| **Channel Match** | Both windows share exact same `?channel=<id>` | Check URL query parameter in address bar |
| **Console Errors** | Zero unhandled exceptions or red errors | Check DevTools Console |
| **Storage Cleanliness** | Running `await window.__tablerun_purge()` returns `{ success: true }` | Check Dexie status in Application > Storage |
| **Type Check** | `npx tsc --noEmit` exits with code 0 | Run type check in terminal |
| **Unit Tests** | `npm run test:fast` passes 100% | Run fast test runner |
