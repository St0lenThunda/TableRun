# 🎬 Feature Walkthrough: Tournament Payout Ledger & Calcutta Auction

> **Date**: 2026-10-23  
> **Milestone**: Phase 4 — Billiards League Specials & Financial Tools  
> **Status**: Verified & Shipped ✅  

---

## 🎯 Executive Summary

In amateur and regional cue-sports tournaments, financial operations are conducted in **physical cash bills on the night of the event inside a pool hall**. Managing cash entry pots, venue green fee deductions, physical bill change denominations ($1, $5, $10), high-stakes Calcutta player auctions, and late-night split agreements ("chops") on crumpled bar napkins leads to errors, delays, and disputes.

This release equips **TableRun** with a commercial-grade, dual-engine financial suite:
1. **💵 Tournament Financial & Payout Ledger**: Gross/Net prize purse math, green fee deductions, automated tiered distribution curves (Top 2, Top 4, Top 8, Top 16), physical cash bill rounding, exact breakage resolution to 1st place, and live cash disbursement checkmarks.
2. **🔨 Calcutta Player Auction Ledger (`#calcutta`)**: Live auctioneer block with FargoRate / seed displays, rapid bid increments (`+$5` to `+$100`), winning bidder attribution, the **standard pool hall 50% player buy-back equity rule**, and automated placement payouts.
3. **🤝 Late-Night Chop / Split Calculator**: One-click fair cash division algorithms for 50/50 Equal Chops and Position-Weighted Double Elimination Chops (awarding an equity premium to the undefeated Hot Seat champion).

---

## 📸 Visual Guided Tour

### 1. Live Tournament Payout Ledger
![Live Tournament Payout Ledger](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/17_payout_ledger_modal.png)

* **Envelope Balance Tracking**: Displays Total Prize Purse, Cash Disbursed, and live Envelope Balance in real time.
* **Direct Bracket Integration**: Connects to the bracket elimination DAG to automatically populate placed player names into prize tiers as matches conclude.
* **Physical Cash Handout Checkmarks**: Tournament directors can tap `Mark Paid` to log cash envelopes handed out during awards ceremonies.

---

### 2. Prize Purse Setup & Bill Rounding
![Prize Purse Setup & Bill Rounding](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/18_payout_setup_tab.png)

* **Gross vs. Net Accounting**: Configures player entry fees, sponsor added money, venue green fees ($/player), and director administrative deductions.
* **Cash Bill Denomination Selector**: Choose between `$1 Exact`, `$5 Bills`, or `$10 Bills` to match physical cash on hand.
* **Exact Breakage Resolution**: Any rounding delta is mathematically absorbed into 1st place so the sum of distributed cash perfectly reconciles with the net purse down to the exact dollar.

---

### 3. Late-Night Chop / Split Calculator
![Late-Night Chop / Split Calculator](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/19_payout_chop_tab.png)

* **Equal Split (50/50 or N-Way)**: Divides the remaining cash purse equally across all surviving finalists with physical bill rounding.
* **Position-Weighted Double Elimination Chop**: Recognizes the Hot Seat winner's massive mathematical advantage (the Losers finalist must win two consecutive sets) by awarding ~62% equity to the undefeated finalist and ~38% to the challenger.
* **1-Click Agreement Reversion**: Split agreements can be committed or reverted back to standard bracket payouts with a single tap.

---

### 4. Calcutta Auctioneer Block
![Calcutta Auctioneer Block](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/20_calcutta_auction_modal.png)

* **Tactile Auction Controls**: Current lot on the block displays competitor name, seed number, and FargoRate rating.
* **Rapid Increment Buttons**: Bid steppers (`+$5`, `+$10`, `+$25`, `+$50`, `+$100`) enable the auctioneer to keep pace with rapid room bidding.
* **50% Player Buy-Back Rule**: Checkbox automatically computes the player's buy-back cost (50% of winning bid) and records their equity in future prize payouts.

---

### 5. Auction Lot Roster & Bid Tracking
![Auction Lot Roster & Bid Tracking](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/21_calcutta_roster_tab.png)

* **Complete Roster Overview**: Filter by `All Lots`, `Sold`, `Upcoming`, or `Passed` lots.
* **Winning Bidder Attribution**: Inspect buyer names, winning bid amounts, and 50% buy-back status across the entire field.
* **Instant Jump to Block**: Tap `Block` next to any competitor to immediately load them onto the auction stage.

---

### 6. Calcutta Payout Ledger & Equity Splits
![Calcutta Payout Ledger & Equity Splits](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/22_calcutta_payouts_tab.png)

* **Purse & House Cut Accounting**: Tracks gross Calcutta pot, configurable house/charity cut %, and net Calcutta purse.
* **Bidder vs. Player Equity Breakdown**: Automatically splits tier payouts between the winning bidder and the competitor based on whether the 50% buy-back was exercised.
* **Disbursement Status**: Direct `Mark Paid` checkmarks for Calcutta cash payouts.

---

## 🏛️ Architectural Blueprint

- **Domain Types & Pure Engines**:
  - [`payout.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/types/payout.ts) & [`payoutCalculator.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/payout/payoutCalculator.ts): Pure calculation engine for purse math, bill rounding, breakage handling, and chop mechanics.
  - [`calcutta.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/types/calcutta.ts) & [`calcuttaCalculator.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/calcutta/calcuttaCalculator.ts): Pure calculation engine for Calcutta auction pots, house cuts, and 50% buy-back distributions.
- **Pinia State Stores (SSOT)**:
  - [`payoutStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/payoutStore.ts): Reactive financial store with local persistence (`tablerun_payout_config`).
  - [`calcuttaStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/calcuttaStore.ts): Reactive auction store with local persistence (`tablerun_calcutta_state`).
- **UI Components (< 500 Lines Modularity)**:
  - [`PayoutLedgerModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/payout/PayoutLedgerModal.vue) (255 lines) + tabs: [`PayoutLedgerTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/payout/tabs/PayoutLedgerTab.vue), [`PayoutSetupTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/payout/tabs/PayoutSetupTab.vue), [`PayoutChopTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/payout/tabs/PayoutChopTab.vue).
  - [`CalcuttaAuctionModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/calcutta/CalcuttaAuctionModal.vue) (246 lines) + tabs: [`CalcuttaAuctioneerTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/calcutta/tabs/CalcuttaAuctioneerTab.vue), [`BiddingArena.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/calcutta/tabs/BiddingArena.vue), [`CalcuttaRosterTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/calcutta/tabs/CalcuttaRosterTab.vue), [`CalcuttaPayoutsTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/calcutta/tabs/CalcuttaPayoutsTab.vue).
- **Director Controls Integration**:
  - [`TournamentControls.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue) (489 lines): Fast `[ 💵 Payouts ]` and `[ 🔨 Calcutta ]` top bar triggers.
  - [`DirectorOverflowMenu.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/DirectorOverflowMenu.vue) (400 lines): Overflow menu dropdown items.

---

## ✅ Verification & Quality Gates

- [x] **Unit Tests**: 114/114 passing across 16 test suites with 100% test coverage on pure calculation engines and stores.
- [x] **TypeScript Type Safety**: `vue-tsc -b` passed with 0 errors.
- [x] **Production Bundle**: `vite build` generated client assets and PWA service worker with 0 warnings.
- [x] **Anti-God Component Rule**: All 11 components strictly `< 500 lines`.
- [x] **Browser Verified**: Validated DOM rendering, bidding increments, and tab switching via Chrome DevTools MCP.
