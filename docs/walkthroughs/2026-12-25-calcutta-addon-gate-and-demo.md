# 🎬 Feature Walkthrough: Calcutta Auction Addon Gate & Demo Mode
> **Date**: 2026-12-25 · **Milestone**: v0.28.0 · **Status**: Verified ✅

## 🎯 Summary
Gated the Calcutta Auction & Buyer Ledger as a separately purchased venue addon (`calcuttaEnabled`) so it is never unlocked for free. Added an isolated **Interactive Demo Mode** that seeds 6 sample player lots so directors can preview the full auction workflow without touching saved data.

- **Screencast Recording**: [calcutta_addon_demo.mp4](assets/calcutta_addon_demo.mp4) (`1280×800`)

## 📸 Tour

### 1. Separately Purchased Addon Gate
![Calcutta Addon Gate](assets/calcutta_1_gate.png)
*Opening **Calcutta Auction Block** without an active addon license displays the **SEPARATELY PURCHASED ADDON** gate with a 44×44px **Try Interactive Demo** trigger.*

### 2. Interactive Demo — Auctioneer Block
![Calcutta Demo Auctioneer Block](assets/calcutta_2_demo_auction.png)
*Clicking **Try Interactive Demo** activates the **INTERACTIVE DEMO** banner and opens the live Auctioneer Block with 6 seeded pros while keeping `localStorage` untouched.*

### 3. Interactive Demo — Auction Lots & Bids
![Calcutta Demo Auction Lots](assets/calcutta_3_demo_lots.png)
*Directors can inspect sold lots, 50% self-buyback equity, and live pot totals across all tabs before purchasing.*

### 4. Owner Admin Addon Activation (`#owner`)
![Owner Admin Calcutta Toggle](assets/calcutta_4_owner_unlock.png)
*In `#owner`, the **Calcutta Addon Purchased** button enables `calcuttaEnabled: true` on the active venue profile, unlocking live Calcutta operations.*

## 🏛️ Architecture
- **Pure Engine**: `evaluateVenueCalcuttaEntitlement` (`src/engine/license/licenseGuard.ts`) enforces `calcuttaEnabled === true` and an active subscription (`ACTIVE`, `TRIAL`, or `LIFETIME`), with operator `#owner` sessions always entitled.
- **Stores**: `useOwnerStore.isCalcuttaEntitled` bridges venue entitlement; `useCalcuttaStore.canOperate` & `toggleDemoMode` sandbox demo lots without writing to `localStorage`.
- **UI**: `CalcuttaAuctionModal.vue` (`365` lines) and `OwnerVenueLicenseCard.vue` (`220` lines) use custom glassmorphic controls (`>= 44×44px` hit targets).

## ✅ Gates
- [x] Tests: 1,497 passing · [x] vue-tsc: 0 errors · [x] Files < 500 lines · [x] Browser & screencast verified
