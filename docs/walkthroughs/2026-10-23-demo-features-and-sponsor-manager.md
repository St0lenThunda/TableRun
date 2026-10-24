# 🎬 Feature Walkthrough: Demo Features & Sponsor Asset Manager

> **Date**: 2026-10-23  
> **Milestone**: Phase 4 — Venue Sponsorship & Demonstration Engine  
> **Status**: Verified & Shipped ✅  

---

## 🎯 Executive Summary

When demonstrating **TableRun** to venue owners, pool room general managers, and local commercial partners, software operators must be able to showcase a vibrant, live tournament atmosphere in seconds. Furthermore, operators need an intuitive interface to configure, upload, and rotate local business advertisements across the 4K Bar TV Signage Kiosk (`#display`) and Mobile Player Portal (`#player`) without relying on external programmatic ad networks.

This release introduces:
1. **⭐ Master Demo Features Toggle**: A centralized switch in the director header and overflow menu that instantly populates realistic, high-converting demo sponsors and activates simulated live tournament features.
2. **🏢 Sponsor & Ad Asset Input Interface (`SponsorManagerModal.vue`)**: A comprehensive management modal for adding custom sponsor logos (offline Base64), promo discount codes, phone contacts, web URLs, added money contributions, and display zone assignments.
3. **📺 4K Broadcast Sponsor Surfaces**:
   - **Header Title Billing**: E.g. `"TableRun 9-BALL Championship — Presented by Fast Freddy's Cue Repair"`.
   - **Table Grid Sponsor Card (`TvSponsorCard.vue`)**: Full-bleed high-contrast card with vector icons, service descriptions, and contact pills.
   - **Lower-Third Ticker Strip (`TvSponsorTicker.vue`)**: Automated 10-second cycling ticker displaying community and house drink/food specials.
4. **📱 Mobile Player Portal Banner (`PlayerSponsorBanner.vue`)**: Tap-to-call, tap-to-promo cards positioned beneath the player lookup bar on `#player`.

---

## 📸 Visual Guided Tour

### 1. Sponsor & Ad Asset Inventory
![Sponsor & Ad Asset Inventory](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/23_sponsor_manager_inventory.png)

* **Master Demo Switch**: Toggle Demo Mode ON/OFF directly from the modal header.
* **Asset Cards**: Displays business name, display zone pill (`ALL`, `TV_HEADER`, `TV_GRID_CARD`, `TV_TICKER`, `PLAYER_PORTAL`), contact info, promo codes, and cash added money contributions.
* **Instant Actions**: Fast toggles for activating/deactivating slots, one-click `Load Demo Presets`, `Preview TV`, and `Preview Portal`.

---

### 2. Custom Sponsor Input & Offline Asset Upload
![Custom Sponsor Input Form](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/24_sponsor_manager_form.png)

* **Offline Base64 Asset Storage**: Directors can upload PNG/SVG logos that convert to Base64 strings stored in local storage, guaranteeing 100% offline rendering on venue TVs.
* **Preset Icon Library**: Instant fallback icons (`Wrench`, `Pizza`, `Trophy`, `Beer`, `Car`, `Sparkles`) for rapid demo creation without external graphics files.
* **Granular Placement Targeting**: Assign sponsors to Bar TV headers, active table cards, bottom tickers, or mobile player views.

---

### 3. Overhead Bar TV Broadcast Signage Mode (`#display`)
![Bar TV Broadcast Signage Mode](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/25_bar_tv_sponsor_broadcast.png)

* **Title Co-Branding**: Broadcast header proudly displays the tournament title and title sponsor.
* **Active Table Grid Sponsor Card**: High-contrast card fills available table slots or dedicated sponsor intervals with business services, phone numbers, and added money badges.
* **Bottom Queue Ticker Strip**: Continuous horizontal ticker rotates through house food/drink specials and community partner discounts.

---

### 4. Mobile Player Portal Sponsor Banner (`#player`)
![Mobile Player Portal Sponsor Banner](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/26_player_portal_sponsor_banner.png)

* **High-Engagement Placement**: Positioned directly beneath "Find Your Match" where every player scans and checks their status.
* **Direct Call & Promo Actions**: Instant `(555) 234-5678` tap-to-call buttons and `Code: TIP10` discount badges.
* **Interactive Next Stepper**: Players and directors can tap `Next >` to cycle through active local promotions.

---

### 5. Director Header Quick Demo Toggle
![Director Header Quick Demo Toggle](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/27_director_header_demo_toggle.png)

* **Live Status Indicator**: When demo features are active, the header displays an illuminated `Demo ON` badge.
* **Instant Access**: One-click opening of the Sponsor & Ad Asset Manager from any director view.

---

## 🧪 Verification & Testing

* **Unit Testing**: Added [`sponsorStore.test.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/__tests__/sponsorStore.test.ts) covering initialization, localStorage persistence, zone filtering, demo presets, and rotation intervals (**6/6 tests passing**).
* **Test Suite Integrity**: Full Vitest test suite verified (**17/17 test files, 120/120 tests green**).
* **Type Safety**: Passed `npx tsc --noEmit` with **0 errors**.
* **Anti-God Component Verification**:
  - [`TournamentControls.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue): **459 lines** (safely below 500 lines).
  - [`DirectorOverflowMenu.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/DirectorOverflowMenu.vue): **430 lines** (below 500 lines).
  - [`SponsorManagerModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/sponsor/SponsorManagerModal.vue): **420 lines** (below 500 lines).
  - [`BarTvDisplay.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue): **405 lines**.
  - [`PlayerPortalView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerPortalView.vue): **468 lines** (below 500 lines).
