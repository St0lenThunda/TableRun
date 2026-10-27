# 📱 TableRun Walkthrough: Mobile Floor Commander, Venue Vanity Slugs & Auto-Dismiss Toast Architecture

**Date**: 2026-10-27  
**Version**: `v0.9.0`  
**Status**: Completed & Verified ✅  

---

## 🎯 Executive Summary

As pool hall tournament directors transition from desktop laptop stations to walking the floor with a smartphone in hand, traditional desktop elimination bracket interfaces break down:
1. Panning and zooming a 1,500px desktop SVG knockout tree on a 390px mobile screen is slow and disorienting.
2. Desktop HTML5 drag-and-drop (`dragstart`, `drop`) fails silently on mobile touchscreens, making manual table assignment impossible.
3. Tiny 17px steppers lead to mis-clicks while walking between tables.
4. Fixed notification banners and bottom-docked modals block navigation chrome.
5. Physical printed collateral (acrylic table tents and coasters) with generic URLs cause players to scan into an orphaned local state rather than the director's broadcast channel.

**TableRun v0.9.0** delivers a comprehensive operational overhaul:
* **Mobile Director Floor Commander (`MobileDirectorFloorView.vue`)**: A dedicated room-first dashboard for phones (`<768px`) tracking tables in play, open tables, and on-deck queues with 44px tactile steppers, hill-hill pulse alerts, and 1-tap table dispatch.
* **Mobile Bottom-Sheet Scorekeeper (`ScoreModal.vue`)**: Responsive bottom sheet with grab handle, 48px tactile buttons, and synthesized audio haptics.
* **Synchronous Auto-Dismiss Toast System (`bracketStore.ts`, `App.vue`)**: Synchronous 4-second auto-clear watcher and interactive dismiss button unblocking the screen.
* **ADR-009: Permanent Venue Vanity Slugs & Resilient Pairing**: Embeds custom channel slugs into physical print collateral and provides fallback pairing cards for disconnected mobile browsers.
* **TV Scoreboard Clutter Cleanup & Masked Pairing (`BarTvDisplay.vue`, `TvPairingModal.vue`)**: Pure tournament tables grid with commercial sponsors centered cleanly in the footer marquee, accompanied by a `###-###` strictly 6-digit numeric masked TV pairing dialog.

---

## 🏗️ Architectural Blueprints

```mermaid
graph TD
    subgraph "Mobile TD Device (< 768px)"
        TC["TournamentControls.vue\n[ 🏟️ Floor | 🌳 Tree ]"] --> MD["MobileDirectorFloorView.vue"]
        MD --> TC1["Active Table Cards\n44px Steppers + Hill-Hill"]
        MD --> TC2["Open Tables\n1-Tap Dispatch Drawer"]
        MD --> TC3["On-Deck Matches\nUpcoming Queue Cards"]
        MD --> SM["ScoreModal.vue\nMobile Bottom Sheet"]
    end

    subgraph "Global State & Reactive Notifications"
        BS["bracketStore.ts\nnotificationMessage (ref)"]
        BS -->|watch with flush: sync| TO["Auto-Dismiss Timer\n(4000ms Timeout)"]
        TO -->|Clears to null| GT["App.vue\n.global-toast-bar [✕]"]
    end

    subgraph "Overhead Kiosk & Physical Collateral"
        QR["QrShareModal.vue &\nprintable-table-tents.html"] -->|Embeds ?channel=slug| PP["Physical Table Tents & Coasters"]
        PP -->|Scan| PC["PlayerChannelConnectCard.vue\nResilient Reconnect Fallback"]
        TV["BarTvDisplay.vue\n4K Overhead Scoreboard"] -->|Tables Only| TG[".tv-tables-grid (No Sponsor Cards)"]
        TV -->|Bottom Marquee| SC["TvShowcaseCarousel.vue\nCommercial Ads & Honors"]
    end
```

---

## 🛠️ Detailed Changes by Domain

### 1. Mobile Director Floor Commander ([`MobileDirectorFloorView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/MobileDirectorFloorView.vue), [`mobileFloorView.css`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/mobileFloorView.css))
* **Automatic Routing**: On viewports `< 768px`, TableRun defaults `#bracket` to the Floor Commander dashboard.
* **Room-First Visual Hierarchy**:
  * **Metric Capsules**: Instant count of `IN MATCH`, `OPEN TABLES`, and `ON DECK`.
  * **44px Tactile Rack Steppers**: Thumb-friendly `-` and `+` scoring steppers with Web Audio haptic feedback.
  * **Hill-Hill Warning Badges**: Pulsing emerald alert indicator when both competitors are 1 rack from victory.
  * **30-Second Shot Clock & Scorekeeper Triggers**: Direct 1-tap launcher for WPA shot clocks.
  * **1-Tap Match Dispatch Drawer**: Solves mobile HTML5 drag-and-drop touch failures. Available tables reveal ready matches in a 1-tap assignment drawer.
  * **Mode Switcher ([`TournamentControls.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue))**: Quick segmented pill (`[ 🏟️ Floor | 🌳 Tree ]`) allows directors to toggle back to the SVG bracket tree at any time.

### 2. Responsive Bottom Sheet Score Modal ([`ScoreModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/ScoreModal.vue), [`scoreModal.css`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/scoreModal.css))
* Refactored `ScoreModal.vue` from 481 down to 242 lines.
* Mobile slide-up bottom sheet with grab handle (`.mobile-sheet-handle`), rounded top corners (`24px 24px 0 0`), 48px tactile steppers, and stacked action buttons.

### 3. Synchronous Auto-Dismiss Toast Notifications ([`bracketStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts), [`App.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/App.vue))
* **Root Cause Fixed**: Auto-assign banners had no auto-clear timeout and had `pointer-events: none;`, getting permanently stuck on screen.
* **Synchronous Watcher**: `watch(notificationMessage, ..., { flush: 'sync' })` automatically clears toasts after 4,000ms.
* **Interactive Dismissal**: `.global-toast-bar` is now clickable with an explicit `[✕]` dismiss button.
* **Anti-God Threshold Compliance**: Extracted `buildTournamentModel` into [`rounds.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/bracket/rounds.ts), keeping `bracketStore.ts` strictly at 497 lines (< 500 threshold).

### 4. ADR-009: Permanent Venue Vanity Slugs & Resilient Pairing
* **Physical Print Collateral Slug Embedding**: `printable-table-tents.html` and `QrShareModal.vue` dynamically embed `?channel=${slug}` into target URLs and QR codes.
* **Vanity Slug Configuration**: Step 1 of the Setup Wizard allows venues to lock permanent custom slugs (e.g., `champs-billiards-8ball`).
* **Resilient Player Channel Fallback ([`PlayerChannelConnectCard.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerChannelConnectCard.vue))**: Renders a cyber glassmorphic connect card with monospace slug entry when an unhydrated channel is opened.
* **QR Camera Placard**: Channel slug displayed in crisp black retro monospace font at the top of the placard.

### 5. Bar TV Clean Scoreboard & Masked Pair Input ([`BarTvDisplay.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue), [`TvPairingModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/TvPairingModal.vue))
* **`###-###` Mask**: Blocks non-numeric keys and auto-formats as `575-226`. Submit disabled until exactly 6 digits are typed.
* **Cleaned Tables Grid**: Removed `TvSponsorCard.vue` from `.tv-tables-grid` and title sponsor from header, reserving active table slots exclusively for live matches. Commercial sponsors rotate in the bottom marquee.

---

## 🧪 Verification & Quality Gates

| Test Suite / Quality Gate | Result | Notes |
| :--- | :---: | :--- |
| **Unit Tests (`npm test`)** | **208 / 208 PASS** | 100% green across 30 test files |
| **Type Check (`npx vue-tsc -b`)** | **0 ERRORS** | Full strict TypeScript compiler pass |
| **Production Build (`npm run build`)** | **PASS** | Built in 714ms with Workbox PWA generation |
| **Anti-God Component Limit** | **PASS** | Every Vue and TS file strictly `< 500 lines` |
| **Browser Runtime Verification** | **PASS** | Tested in DevTools on 1280x720, 1920x1080, and 390x844 viewports |
