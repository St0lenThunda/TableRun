# Tournament Financials, Payouts & Calcutta Auctions

> **TableRun Financial Engine Architecture & Operational Guidelines**  
> *Governing gross prize pools, deductions, physical bill rounding, DAG placement extraction, Calcutta auctions, and late-night chop negotiations.*

---

## 1. Executive Summary

Competitive cue-sports tournaments differ fundamentally from online esports or digital brackets: **payouts are disbursed in physical cash bills on the night of the event inside a pool hall**. 

TableRun provides a production-grade, dual-engine financial ledger:
1. **The Tournament Payout Ledger**: Calculates gross entry fees, sponsor added money, venue green fees, and administrative cuts, distributing the net purse across industry-standard percentage curves (Top 2, Top 4, Top 8, Top 16) with bill denomination rounding and exact breakage resolution.
2. **The Calcutta Auction Ledger**: Governs the time-honored cue-sports tradition of player auctions, supporting live auctioneer bidding, tracking the 50% player buy-back equity rule, and mapping tournament finishes to winning bidders and competitors.
3. **The Late-Night Chop Calculator**: Enables fair, mathematically sound cash divisions (Equal vs Position-Weighted Double Elimination) when surviving finalists agree to split the pot instead of grinding into the early morning hours.

---

## 2. Tournament Financial Formulae

### 2.1 Gross & Net Prize Purse

$$\text{Gross Entry Pot} = N_{\text{players}} \times \text{Entry Fee}$$

$$\text{Total Deductions} = (N_{\text{players}} \times \text{Green Fee}) + \left\lfloor \frac{\text{Gross Entry Pot} \times \text{Admin}\%}{100} \right\rfloor$$

$$\text{Net Prize Purse} = \max(0, \text{Gross Entry Pot} + \text{Added Cash} - \text{Total Deductions})$$

### 2.2 Physical Bill Rounding & Breakage Balancing

In cash tournaments, handing out coins or odd singles (e.g., $63.33) creates change bottlenecks at the tournament desk. TableRun rounds individual payouts to physical bill increments:
- **$1 Exact**: Mathematical dollar rounding.
- **$5 Bills**: Standard bar tournament payout denomination.
- **$10 Bills**: Fast cash payout denomination for large tournaments.

To prevent rounding drift from unbalancing the envelope:
$$\text{Breakage Delta} = \text{Net Prize Purse} - \sum \text{Rounded Tiers}$$
$$\text{1st Place Payout} = \text{1st Place Rounded} + \text{Breakage Delta}$$

> **Key Rule**: The sum of distributed prizes **always matches the Net Prize Purse down to the exact dollar**, absorbing any remainder into 1st place.

---

## 3. Standard Payout Distribution Curves

| Schedule Depth | 1st Place | 2nd Place | 3rd Place | 4th Place | 5th / 6th | 7th / 8th | 9th – 12th |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Top 2** ($\le 8$ players) | 65% | 35% | — | — | — | — | — |
| **Top 3** | 50% | 30% | 20% | — | — | — | — |
| **Top 4** ($9–16$ players) | 50% | 25% | 15% | 10% | — | — | — |
| **Top 8** ($17–32$ players) | 40% | 25% | 15% | 10% | 5% each | — | — |
| **Top 16** ($> 32$ players) | 35% | 20% | 12% | 8% | 5% each | 3% each | 2.25% each |

---

## 4. The Calcutta Auction & The 50% Rule

### 4.1 What is a Calcutta?
A **Calcutta** is an open-cry auction held before tournament matches commence. Competitors (or teams) are placed on the auction block and sold to the highest bidder in the room. Winning bidders receive cash payouts if their purchased player finishes in the money.

### 4.2 The Player Buy-Back Right (50% Rule)
Under standard pool hall Calcutta rules:
- The player being auctioned has the **irrevocable right to purchase back up to 50% of themselves** from the winning bidder at half the closing bid price.
- If Player A is won by Bidder B for $100, Player A pays $50 to Bidder B on the spot.
- If Player A places in the money, the Calcutta payout is split:
  $$\text{Player Payout} = \text{Tier Payout} \times 0.5$$
  $$\text{Bidder Payout} = \text{Tier Payout} - \text{Player Payout}$$

---

## 5. Late-Night Chop / Split Mechanics

When tournament matches extend past 1:00 AM, players often request a **Chop** rather than playing finals:

1. **Equal Split (50/50 or N-Way)**:
   - Divides the remaining prize pool equally across all surviving finalists.
   - Any odd remainder is absorbed by the #1 seed or hot seat player.
2. **Position-Weighted Split (Double Elimination Hot Seat Advantage)**:
   - In Double Elimination, the undefeated Hot Seat winner holds a massive equity advantage (the challenger from the Losers bracket must defeat them in two consecutive sets: `GF-1` and `GF-RESET`).
   - Formula:
     $$\text{Challenger Payout} = \text{Remaining Purse} \times 0.38$$
     $$\text{Undefeated Winner Payout} = \text{Remaining Purse} - \text{Challenger Payout} \quad (\approx 62\%)$$

---

## 6. Architecture & Implementation References

- Types: [`src/types/payout.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/types/payout.ts), [`src/types/calcutta.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/types/calcutta.ts)
- Pure Engines: [`src/engine/payout/payoutCalculator.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/payout/payoutCalculator.ts), [`src/engine/calcutta/calcuttaCalculator.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/calcutta/calcuttaCalculator.ts)
- State Stores: [`src/stores/payoutStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/payoutStore.ts), [`src/stores/calcuttaStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/calcuttaStore.ts)
- UI Components:
  - [`src/components/payout/PayoutLedgerModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/payout/PayoutLedgerModal.vue)
  - [`src/components/calcutta/CalcuttaAuctionModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/calcutta/CalcuttaAuctionModal.vue)
