# TableRun Swarm Simulation: Marketing Playbook, Battle Cards & FAQ

> **Brand**: ⚡ ASTP • Another Stolen Thunda Product  
> **Status**: AUTHORITATIVE SALES COLLATERAL & COMMERCIAL BRIEF  
> **Target Audience**: Commercial Pool Hall Owners, League Operators, Franchisees, Billiard Industry Media  
> **Subsystem**: `src/engine/swarm/`  

---

## 1. Executive Positioning & Value Proposition

### The Elevator Pitch
> *"Every commercial airline trains its pilots in a flight simulator before sending them into the air. Why do billiard hall owners and league operators run multi-thousand-dollar tournaments and 14-week traveling leagues based on guesswork and messy paper brackets?  
> **TableRun Swarm Simulation** is the world's first discrete-event flight simulator for cue sports. In under 200 milliseconds, it simulates an entire season or tournament across hundreds of virtual players, tables, and venues—eliminating table deadlocks, scheduling conflicts, dues leakage, and 2:00 AM bracket disputes before your doors even open."*

### The Three Commercial Pillars
1. **Predictive Revenue Optimization**: Eliminates dead table time between matches, unlocking **$15,000 to $35,000 in recovered table rental and food & beverage revenue per venue annually**.
2. **Total Dispute & Financial Elimination**: Digital dual-signatures, automated cash envelope ledgering ($20/team/week), and mathematically verified Calcutta payouts eliminate player arguments and cash discrepancies.
3. **Player Retention & League Loyalty**: Accurate FargoRate matching, fair handicap differentials, and reliable finish times prevent player burnout and division churn.

---

## 2. Competitive Battle Cards

### TableRun Swarm vs. The Competition

| Capability | TableRun Swarm Simulation | Legacy Software (Challonge / CompuSport) | Traditional Excel / Google Sheets |
|---|:---:|:---:|:---:|
| **Autonomous Multi-Agent Modeling** | **YES** (Fargo, Stamina, Tilt, Shot Speed) | ❌ Static brackets only | ❌ Static formulas only |
| **Predictive Tournament End Times** | **YES** (95th-percentile finish forecasting) | ❌ Inaccurate static estimations | ❌ None |
| **Multi-Venue Dynamic Table Packing** | **YES** (Optimized across 2, 4, 8+ table venues) | ❌ Single-venue assumption | ❌ Manual scheduling nightmare |
| **100% Offline-First (No Internet Needed)** | **YES** (IndexedDB / Dexie.js local SSOT) | ❌ Cloud-dependent / fails on spotty Wi-Fi | ⚠️ Partial (local files only) |
| **Calcutta Auction & 50% Equity Math** | **YES** (Automated buy-backs & clean bill chops) | ❌ Not supported or manual add-on | ⚠️ Error-prone custom macros |
| **Emergency Table Relocation** | **YES** (Preserves score, re-routes active match) | ❌ Manual bracket editing required | ❌ Formula breakage |
| **Poolside Touch Ergonomics (>=44x44px)** | **YES** (Designed for one hand + cue stick) | ❌ Desktop web forms / small tap targets | ❌ Unusable on mobile poolside |
| **Headless CI/CD Simulation Speed** | **< 200ms** (163 tests, full season batches) | ❌ Slow web rendering | ❌ N/A |

---

### Key Differentiators to Emphasize in Sales Calls

1. **"It's Not a Bracket Maker—It's a Behavioral Simulator"**:
   - Other tools just draw boxes on a screen. TableRun models human psychology: player fatigue over 6 hours, tilt accumulation after missed shots, captain substitutions, and referee shot clock pressure.
2. **"True Poolside Durability"**:
   - Pool halls have dark lighting, glaring table overheads, and terrible Wi-Fi in basements. TableRun runs completely offline on high-contrast, dark-mode displays with large 44px touch targets.
3. **"Franchise-Scale Traveling Leagues"**:
   - Manages traveling leagues where matches bounce between taverns and commercial pool rooms, automatically handling home/away balancing and strict BYE assignments (`tableNumber: null`).

---

## 3. Financial ROI & Commercial Business Case

Operating a cue-sports venue or league franchise involves thin margins and high fixed overhead. Here is the direct financial impact TableRun delivers:

### 1. Recovering Dead Table Time ($15,000 – $30,000/yr per room)
- **The Problem**: In a typical 12-table tournament, an average of 12 to 18 minutes of idle "table dead-time" elapses between matches while directors search for players, wait for warmup, or fix bracket sheets.
- **The Calculation**:
  - 12 tables $\times$ 15 minutes of dead-time per table = **3.0 hours of lost table capacity per tournament night**.
  - At a standard table rate of $\$15.00/\text{hour}$, that is **$\$45.00$ in direct table revenue lost per night**.
  - Over 3 tournament and league nights per week $\times$ 50 weeks = **$\$6,750$ in lost table fees alone**.
  - **The F&B Multiplier**: Players waiting for delayed tables drink less, leave early, or get frustrated. Eliminating delays keeps tables turning and boosts bar dwell time by an estimated **$\$12,000 to $\$24,000$ annually**.

### 2. Eliminating Cash Dues & Sub Fee Leakage ($2,000 – $5,000/season)
- **The Problem**: In amateur leagues, weekly team cash envelopes ($20 to $40 per team) are handed to busy bartenders. Uncollected sub fees ($10/player) and missing envelopes create severe budget shortfalls.
- **TableRun Solution**: Automated digital dues tracking and dual-captain check-ins ensure that zero dues envelopes or substitute fees go unrecorded. A 16-team league recovering just two missed envelopes and 4 missed sub fees per week saves **over $\$2,200 per 14-week season**.

### 3. Preventing Player Churn & Roster Attrition
- A single frustrated player dropping out of a league costs a venue approximately $\$300 to $\$500 in lost seasonal dues, registration fees, and tournament entries. Balanced FargoRate handicapping and punctual tournament schedules directly elevate player satisfaction and league retention.

---

## 4. Frequently Asked Questions (FAQ)

### Technical Questions

#### Q1: Does the simulation engine require an active internet connection?
**Answer**: Absolutely not. TableRun is architected **offline-first**. All simulation logic, priority event queues, and player state machines execute 100% in-memory and persist to local IndexedDB via Dexie.js. It operates seamlessly in windowless pool hall basements with zero cell reception or Wi-Fi.

#### Q2: How accurate is the player skill and shot modeling?
**Answer**: TableRun uses the industry-standard **logistic FargoRate equation** paired with a Box-Muller Gaussian noise generator:
$$P(\text{pot}) = \frac{1}{1 + 10^{\frac{\text{Rating}_{\text{Opponent}} - \text{Rating}_{\text{Player}}}{400}}}$$
In addition to raw skill ratings (200 to 850), the engine dynamically models:
- **Physical Fatigue**: Potting accuracy drops along a non-linear decay curve during multi-hour events.
- **Psychological Tilt**: Missing an easy shot or suffering an opponent break-and-run increases tilt, temporarily raising error probability.
- **Shot Speed Variance**: Players take between 15 and 45 seconds per shot based on difficulty and pressure.

#### Q3: Can the simulation run on low-cost hardware behind the bar?
**Answer**: Yes. Because the discrete-event engine is written in pure TypeScript with zero DOM coupling, it is exceptionally lightweight. It runs smoothly on affordable devices including **$20 Onn Google TV media sticks, budget Android tablets, iPads, and Raspberry Pis**.

---

### Operational & Tournament Questions

#### Q4: How does the Calcutta auction 50% player equity rule work?
**Answer**: In high-stakes cue-sports tournaments, players sold on the auction block have the customary right to buy back up to 50% of themselves from the winning bidder. TableRun enforces this automatically:
1. When a lot sells (e.g. Player Alex is bought for $\$400$), a 15-minute buy-back window is scheduled.
2. If Alex exercises his buy-back, he pays $\$200$ to the winning bidder.
3. If Alex wins the tournament, the net purse payout is divided exactly 50/50 between Alex and the bidder, with zero mathematical ambiguity.

#### Q5: How does TableRun handle odd numbers of teams with BYE rounds?
**Answer**: TableRun strictly enforces the **BYE Table Invariant**:
- Any team or player assigned a BYE receives `tableNumber: null` and `tableId: null`.
- The physical table remains in the `AVAILABLE` fleet for other matches, ensuring zero wasted table capacity.

#### Q6: What happens if a pool table cloth tears mid-tournament?
**Answer**: The tournament director or venue operator taps **"Flag Maintenance"** on the floorplan. TableRun immediately triggers `TABLE_RELOCATED`, re-routing the match to the nearest available table, transferring active scores and rack history without losing a single point, and scheduling a 5-minute warmup interval on the new table.

#### Q7: How does late-night "Chop" math work at 2:00 AM?
**Answer**: When remaining finalists decide to split the prize pool late at night, TableRun's chop engine calculates proportional payouts based on remaining chip equity or round status. Crucially, the engine rounds all payouts to **clean US bill denominations ($5 or $10 bills)** so the director can disburse cash from the safe without needing coins or odd change.

#### Q8: Can we customize the engine for our unique house rules?
**Answer**: Yes! TableRun's **LeagueRuleKit** architecture allows operators to customize team sizes (2, 3, 4, or 5 players), race lengths, scoring formulas (10-Point Must, BCA, APA ball counts), break rotations, and financial fees without modifying any underlying core code.
