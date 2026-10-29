# Commercial League Packages & Venue Custom Rule Kits

## Executive Summary: The Commercial Opportunity
TableRun is engineered as an offline-first, turn-key tournament and league management platform designed to be packaged and sold directly to:
1. **Billiard Halls & Pool Rooms**: Replacing physical clipboards, lost paper scoresheets, and manual handicap arithmetic.
2. **Sports Bars & Hospitality Venues**: Turning unused bar TVs into live broadcast scoreboards and monetizing weeknight leagues.
3. **Independent League Operators & Operators**: Eliminating end-of-season data entry, disputed scores, and cash envelope discrepancies.

---

## 1. The "Venue Kit" Package Model

When selling TableRun to a venue or league operator, they receive a **Turn-Key Physical + Digital Kit**:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   TableRun Commercial Venue Kit                        │
├────────────────────────────────┬───────────────────────────────────────┤
│ PHYSICAL ARTIFACTS             │ DIGITAL INFRASTRUCTURE                │
├────────────────────────────────┼───────────────────────────────────────┤
│ • Laminated Table QR Decals    │ • Dedicated Venue Vanity Slug (#vanity)│
│   (e.g. "Table 1 - Scan to     │ • Pre-Configured LeagueRuleKit        │
│   Score or Spectate")          │ • Offline-First Dexie Local Storage   │
│ • Countertop Director Placard  │ • TV Bro / onn. Google TV Kiosk Setup │
│   with PIN claim QR code       │ • Cash Envelope Accounting Ledger     │
│ • Welcome Packet with Captain  │ • 14-Week Division Schedule Engine    │
│   Responsibility Guides        │ • Real-Time Cloud Sync (Netlify Blobs)│
└────────────────────────────────┴───────────────────────────────────────┘
```

---

## 2. Supported League Rule Kits

TableRun decouples venue rules from software code through declarative **`LeagueRuleKit`** strategy configurations. 

### Kit Archetype 1: Champ's 8-Ball League (Default)
- **Roster**: 3 players per team ($6$ shooters total per match).
- **Match Structure**: 4 rounds of 3 racks ($12$ total games).
- **Scoring**: VNEA/BCA 10-Point Must scoring (winner receives 10, opponent receives balls pocketed $0 - 9$).
- **Break Pattern**: Home breaks Rounds 1 & 3; Away breaks Rounds 2 & 4.
- **Handicap System**: Aggregate team handicap differential divided across rounds, capped at $3$ points per round.
- **Dues**: \$20 weekly team fee + \$35 new player start fee.
- **Badges**: `10-0` (Skunk), `ERO` (Earned Run Out), `8OB` (8-Ball on Break).

### Kit Archetype 2: 5-Player Divisional League (APA-Style)
- **Roster**: 5 players per team ($10$ shooters total per match).
- **Match Structure**: 5 individual matches played to race targets based on player skill levels (SL 2 to 7).
- **Handicap Cap**: The "23-Rule" — the sum of the 5 players' skill levels cannot exceed $23$.
- **Scoring**: Win/Loss match points ($3 - 0$ or $2 - 1$) plus individual rack tallies.
- **Dues**: \$40 weekly team envelope.

### Kit Archetype 3: 2-Player Scotch Doubles
- **Roster**: 2 players per team (partners shoot alternate shots).
- **Match Structure**: 6 rounds of alternating breaks.
- **Scoring**: Race to $4$ or $5$ racks with FargoRate handicap spotting.
- **Ideal For**: Weekend cash tournaments, summer leagues, or venues with fewer pool tables.

---

## 3. Venue Onboarding Workflow (Zero Code Deployment)

Onboarding a new commercial venue requires zero application re-compilation. The operator or venue director follows four steps:

### Step 1: Define Venue Configuration (`venueKit.json`)
The operator defines the venue's table inventory, table names, and logo:
```json
{
  "venueId": "corner-pocket-erie",
  "venueName": "Corner Pocket Billiards",
  "tables": ["Table 1 (9ft Diamond)", "Table 2 (9ft Diamond)", "Table 3 (Valley 7ft)"],
  "currency": "$",
  "weeklyDues": 20,
  "playerRegistrationFee": 35
}
```

### Step 2: Select the LeagueRuleKit
Select the matching rule template (`champs-8ball`, `standard-5man`, or `scotch-doubles`) and customize handicap differential caps or break rotation.

### Step 3: Deploy the Venue Vanity URL
The venue is assigned a dedicated vanity slug (per [ADR-009](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/03%20-%20Technical%20Architecture/ADR-009%20Permanent%20Venue%20Vanity%20Slugs,%20Physical%20Print%20Collateral%20&%20Resilient%20Player%20Pairing.md)):
`tablerun.com/?venue=corner-pocket-erie#league`

### Step 4: Pair Bar TVs
The venue mounts a \$20 onn. Google TV stick to their overhead screens, installs the TV Bro browser, and navigates to:
`tablerun.com/?channel=corner-pocket-erie#display`
The TV connects via local Server-Sent Events (SSE) or adaptive delta polling, immediately mirroring active league matches with zero latency.

---

## 4. Cash Envelope & Financial Accounting Procedures

In commercial bar leagues, cash is still king. Operators collect physical cash envelopes at the end of league night. TableRun's built-in Dues Manager (`ChampsDuesManagerTab.vue`, `champsDuesStore.ts`) enforces complete ledger integrity:

1. **Weekly Team Dues Logging**:
   - Each envelope is logged with payment method (`CASH_ENVELOPE`, `CASH`, `CHECK`, `VENMO`).
   - The system tracks weekly team balances (\$20 expected).
2. **Negative Credit Convention**:
   - If a team pays \$100 upfront for 5 weeks, the sheet reflects a **negative balance** (`-$80`), which physical sheet operators recognize as a credit buffer.
3. **Player Start Fees**:
   - Tracks sanction fees and new player start dues (\$35).
4. **Void & Adjustment Audit Trail**:
   - Any payment void requires an explicit reason code and logs the timestamp and operator name to eliminate cash drawer disputes.

---

## 5. Next Evolution: Multi-Division & TV League Mirroring

As part of the roadmap established in [ADR-013](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/03%20-%20Technical%20Architecture/ADR-013%20Plug-and-Play%20LeagueRuleKit%20Architecture%20&%20White-Label%20Commercial%20Kits.md):
- **Multi-Division Support**: Supporting venues running Monday 8-Ball, Tuesday 9-Ball, and Thursday Masters simultaneously.
- **TV League Scoreboard Mode**: Broadcasting the 4-round divisional matrix live on venue TVs with ambient focus glow on the active round's table.

