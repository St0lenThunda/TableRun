# TableRun — Dedicated Commercial Sales Package & Pitch Playbook 🎱

**Classification**: Commercial Strategy & Field Outreach  
**Status**: Active Production Standard  
**Companion Documents**:  
- [`Sales Presentation & Feature Guide.md`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/05%20-%20Sales%20&%20Outreach/Sales%20Presentation%20&%20Feature%20Guide.md)  
- [`Incumbent Tournament Director Outreach & Partnership Playbook.md`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/05%20-%20Sales%20&%20Outreach/Incumbent%20Tournament%20Director%20Outreach%20&%20Partnership%20Playbook.md)  
- [`Venue Advertising & Local Sponsorship Architecture.md`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/06%20-%20Pricing%20&%20Monetization/Venue%20Advertising%20&%20Local%20Sponsorship%20Architecture.md)  
- [`Fast-Cash Monetization Playbook.md`](file:///Users/thunda/Desktop/Development/TableRun/docs/vault/06%20-%20Pricing%20&%20Monetization/Fast-Cash%20Monetization%20Playbook.md)  

---

## 1. Executive Overview & Audience Segmentation

TableRun is not marketed with a generic "one-size-fits-all" SaaS pitch. In the cue-sports and tavern entertainment ecosystem, different stakeholders care about completely different economic outcomes:

```
                            ┌───────────────────────────────────┐
                            │    TABLERUN COMMERCIAL ENGINE     │
                            └─────────────────┬─────────────────┘
                                              │
         ┌──────────────────┬─────────────────┴──────────────────┬──────────────────┐
         ▼                  ▼                                    ▼                  ▼
┌──────────────────┐ ┌──────────────────┐               ┌──────────────────┐ ┌──────────────────┐
│   TAVERN & BAR   │ │  COMMERCIAL POOL │               │   INDEPENDENT    │ │  LOCAL SPONSORS  │
│      OWNERS      │ │      HALLS       │               │   DIRECTORS/TDS  │ │  & ADVERTISERS   │
├──────────────────┤ ├──────────────────┤               ├──────────────────┤ ├──────────────────┤
│ • Slow-night bar │ │ • Table turnover │               │ • Zero paper     │ │ • High-dwell 4K  │
│   tabs & draft   │   & hourly revenue │                 envelopes & math │   TV screen time   │
│ • Higher dwell   │ • Calcutta auction │               │ • Instant payouts│ │ • Direct phone   │
│   time on Tue/Thu│   payout accuracy  │                 & chop calc      │   banner placement │
│ • Hands-off TDaaS│ • Pro TV branding  │               │ • Unbiased clock │ │ • Exclusive cue- │
│   revenue share  │ • Roster retention │               │ • Cash ledger    │   sports audience  │
└──────────────────┘ └──────────────────┘               └──────────────────┘ └──────────────────┘
```

---

## 2. Audience 1: Tavern & Dive Bar Owners / General Managers

### 2.1 The Core Pain Points
- **Tuesday / Thursday Dead Zones**: Empty tables, idle bartenders, high overhead on off-peak nights.
- **Bracket Chaos & Customer Churn**: Paper clipboards create arguments; eliminated players leave immediately instead of staying to drink.
- **Wi-Fi Vulnerability**: Concrete basement bars cause cloud software to crash mid-tournament.

### 2.2 Feature Highlights
- **100% Offline-First (PWA & Dexie.js)**: Runs flawlessly with zero internet connection; no frozen brackets when bar Wi-Fi drops.
- **ESPN-Style Bar TV Signage Kiosk (`#display`)**: Turns any television or HDMI projector into a live venue scoreboard that keeps spectators drinking and cheering.
- **Mobile QR Phone Portals (`#player`)**: Players scan a beer-coaster QR code and track their match times; eliminates crowds swarming the bar to ask *"When do I play?"*
- **Sponsor & Ad Manager**: Generates $300–$600/month in extra high-margin revenue from neighborhood sponsors on venue TV screens.

### 2.3 Pricing Structures
| Model | Pricing | Billing Cadence | Best For |
|:---|:---:|:---:|:---|
| **Turnkey TDaaS (No Upfront Cost)** | **$0 upfront + 100% Bar Tab Retention** | Per Event | Bars wanting a turnkey weekly tournament run by an operator. |
| **Venue License (SaaS)** | **$42 / month** (or $185 / year) | Recurring Card | Venues running their own in-house weekly brackets (up to 8 tables). |
| **Sponsorship Split Tier** | **50% of local ad revenue** | Monthly Remittance | Venues co-monetizing Bar TVs with local business ads. |

### 2.4 Word-for-Word Pitch Script
> *"Hey [Name], I’ll be quick. How are your Tuesday and Thursday bar tabs looking right now? Most places in town take a hit on off-peak nights, but pool tournaments can pack 20 to 30 thirsty players through your door every single week.*  
>  
> *The problem with old-school tournaments is the chaos: clipboard arguments, bartenders getting yelled at, and players leaving the second they lose. We built TableRun specifically for taverns. It puts an ESPN-style live bracket onto your big screen TVs, lets players check their match calls on their phones via a simple QR code with zero app downloads, and runs 100% offline so basement Wi-Fi drops can never crash the tournament.*  
>  
> *We don't charge you a dime upfront. Let us run a pilot 8-ball tournament next Tuesday. You keep 100% of the bar ring, food, and draft sales. If your register doesn't jump by at least $400, you never hear from us again. Fair enough?"*

### 2.5 Objection Handling
- **"We already have APA / BCA league nights."**  
  *Response*: *"Leagues are great for committed players, but they leave your weekend and off-league nights empty. TableRun runs walk-in unrated tournaments and unassigned tables that capture the casual bar crowd who refuse to pay $35 sanctioning fees or travel to other bars."*
- **"Our Wi-Fi in the pool room is terrible."**  
  *Response*: *"That’s the exact reason we built TableRun. Every other bracket tool is in the cloud—if Wi-Fi drops, the tournament is lost. TableRun runs locally right inside the browser. You could pull the Wi-Fi plug from the wall and the tournament won't skip a beat."*

---

## 3. Audience 2: Commercial Pool Hall Operators & Room Managers

### 3.1 The Core Pain Points
- **Table Idle Time**: Minutes lost between matches while searching for players cost hundreds in hourly table rental fees.
- **Calcutta Math Headaches**: Manual spreadsheets for player auction bidding, buyback equity, and prize payout splits lead to payouts disputes.
- **Slow Matches Delaying Closing**: Matches stalling past 1:30 AM push staff overtime costs through the roof.

### 3.2 Feature Highlights
- **Interactive Venue Table Dock & Quick Auto-Assign (`TableQuickView.vue`)**: Drag-and-drop table allocations with continuous auto-pairing of ready matches the instant a table frees up.
- **Live Calcutta Auctioneer Block (`CalcuttaAuctionModal.vue`)**: Real-time bidding arena, 50% player buyback calculations, and automated buyer payout distributions.
- **Tournament Financial & Chop Ledger (`PayoutLedgerModal.vue`)**: Automatic payout distribution curves (Top 2 to Top 16) with bill rounding ($1, $5, $10) and 50/50 or ICM chop agreements.
- **Integrated WPA/BCA Shot Clock (`ShotClockWidget.vue`)**: Procedural audio alarms (660Hz warning, 880Hz countdown, 0s buzzer horn) to enforce pace of play and prevent midnight table gridlock.

### 3.3 Pricing Structures
| Model | Pricing | Billing Cadence | Best For |
|:---|:---:|:---:|:---|
| **Commercial Room License** | **$68 / month** (or $580 / year) | Recurring Card | 8–24 table dedicated pool halls running weekly brackets & Calcuttas. |
| **Weekend Event Pass** | **$18 / weekend event** | Per Tournament | Regional weekend open tournaments and state qualifiers (~$1.12/player). |
| **Enterprise Multi-Venue** | **$115 / month** | Annual Agreement | Operators with multiple rooms or franchise billiard centers. |

### 3.4 Word-for-Word Pitch Script
> *"Hey [Manager Name], running a 32-player double elimination bracket on a Saturday night is pure stress: searching for players who are outside smoking, doing Calcutta auction math on scrap paper, and trying to get matches wrapped up before staff overtime kicks in.*  
>  
> *TableRun gives your front desk complete control of the floor. Your open tables auto-pair with waiting matches the second a game ends, slashing table dead time by 15 minutes per round. It has a built-in Calcutta auctioneer block that tracks player bids, calculates the 50% player buyback automatically, and prints out the exact cash bills for payouts.*  
>  
> *And if a match crawls into a stall, your desk or referee can pop open our official 30-second WPA shot clock with two taps. Let me set up a 16-player demo tournament on your front desk tablet right now—takes 60 seconds."*

### 3.5 Objection Handling
- **"We use Challonge and it's free."**  
  *Response*: *"Challonge only does brackets; it has zero concept of your physical pool tables, no table auto-assign, no Calcutta player auction block, no chop agreements, and no WPA shot clock. Plus, Challonge plaster third-party ads on your screens instead of your own drink specials and venue sponsors."*
- **"Our tournament director does everything on paper and likes it that way."**  
  *Response*: *"We don't replace your TD—we give them superpowers. They still run the room, but now they don't have to shout over the jukebox or do late-night chop math in their head at 1:00 AM."*

---

## 4. Audience 3: Independent Tournament Directors & League Operators

### 4.1 The Core Pain Points
- **Unpaid Dues & Spreadsheet Hell**: Tracking regular player start fees ($35), substitute fees ($10), weekly match envelopes ($20), and table fees across 7–14 teams.
- **Pacing Disputes & Sharking**: Constant bickering between fast and slow shooters when no neutral referee is present.
- **Late-Night Chop Disputes**: Arguing over fair payout splits when the final two players want to split the pot at 2:00 AM.

### 4.2 Feature Highlights
- **Champ's League Operating Suite & Cash Ledger (`ChampsDuesManagerTab.vue`)**: Full division accounts ledger, 1-click cash envelope entry, individual shooter tracking, and historical audit trail.
- **Adjustable 3–5 Table Schedule Matrix (`ChampsScheduleEngine.ts`)**: Auto-balances matches across available venue tables while enforcing strict BYE rules (teams on BYE get zero table assignments).
- **10-Superlative Awards Cabinet (`ChampsSeasonAwardsModal.vue`)**: Automatically calculates Shooter of the Week, Top Gun MVP, The Sniper, Feat King, and Super-Sub of the Year.
- **Targeted On-Demand Shot Clock (`ShotClockModal.vue`)**: Deploys in 2 taps to any phone or tablet rail-side to resolve slow-play stalls objectively without referee bias.

### 4.3 Pricing Structures
| Model | Pricing | Billing Cadence | Best For |
|:---|:---:|:---:|:---|
| **League Operator Pack** | **$14 / team / season** ($3.50/player) | Per Season (12–16 wks) | League secretaries running 6–20 division teams. |
| **Independent TD Pro Pass** | **$24 / month** | Recurring Card | Traveling directors running tournaments at multiple venues. |
| **Per-Event Organizer Cut** | **$5–$10 taken from tournament admin fee** | Per Event | Cash-based tournament directors funded directly from entry fees. |

### 4.4 Word-for-Word Pitch Script
> *"Hey [Director Name], how many hours do you spend every week tracking paper envelopes, chasing down $10 sub fees, and building round-robin matrix schedules?*  
>  
> *TableRun was built with grassroots league secretaries. It handles your entire division dues ledger in cold hard cash—tracks regular $35 start fees, $10 first-time sub fees, and $20 weekly envelopes with 1-click entry and live team balances. It automatically builds your 14-week schedule, isolates teams on BYE so they never get assigned a table, and calculates all 10 season MVP superlatives automatically.*  
>  
> *On tournament nights, you get an automated payout calculator that breaks down exact cash envelopes and calculates late-night chops without arguing. It runs straight off your laptop or phone without needing Wi-Fi."*

---

## 5. Audience 4: Local Sponsors & Community Advertisers

### 5.1 The Core Pain Points
- **Wasted Ad Spend**: Traditional flyers and local newspaper ads get thrown away.
- **Capturing Hard-to-Reach Male / Blue-Collar Demographics**: Local auto repair shops, bail bonds, tattoo studios, and pizza joints struggle to find high-dwell, engaged local audiences.

### 5.2 Feature Highlights
- **4K Bar TV Signage Placement (`TvSponsorCard.vue`, `TvSponsorTicker.vue`)**: Dedicated high-contrast logo and full-card rotation directly on the tournament display that 30–80 people stare at for 4–6 consecutive hours.
- **Mobile Player Portal Banner (`PlayerSponsorBanner.vue`)**: Clickable promotional card rendered directly in the palm of every player checking their match time.
- **Offline Asset Resilience**: Logos and ad graphics are stored locally in the browser (`Dexie.js Base64`), guaranteeing 100% broadcast uptime with zero buffering.

### 5.3 Pricing Structures
| Sponsorship Tier | Price | Placement & Frequency | Best For |
|:---|:---:|:---|:---|
| **Title Tournament Sponsor** | **$135 / event** | Persistent Header Logo + 4K TV Interstitial Card every 60s + Mobile Banner | Anchor sponsor (e.g. Local Brewery, Auto Body) |
| **Monthly Season Sponsor** | **$220 / month** | Rotating Bar TV Signage Banner across all weekly tournament nights (4–5 events) | Local contractors, barbershops, bail bonds |
| **Local Business TV Slot** | **$65 / month** | Rotating Bar TV Carousel + Mobile Player Portal Banner | Cue repair, pizza joints, local trades |
| **Per-Table Digital Placard** | **$38 / month** | Assigned to specific table display (e.g., "Table 1 sponsored by X") | Local pizza shops, delivery services |

### 5.4 Word-for-Word Pitch Script
> *"Hey [Business Owner], where are you currently advertising to reach local guys in the [Neighborhood] area?*  
>  
> *Every Tuesday and Saturday, between 40 and 60 local residents spend 4 to 5 uninterrupted hours inside [Bar Name] playing in their competitive pool tournament. They aren't scrolling past ads on social media; their eyes are glued to the big screen TV monitoring their match calls and table assignments.*  
>  
> *We have an exclusive digital sponsorship spot on the tournament scoreboard TV and on every player's phone when they check their match. For just $150 a month, your business is featured as the official tournament sponsor in front of hundreds of high-dwell local customers every single week. We handle all the graphic setup—can I put your logo up for this Saturday’s bracket?"*

---

## 6. Brainstorming Additional Package Documents (/brainstorm)

To ensure this sales package functions as a turnkey commercial engine, we analyzed 5 high-impact supplementary documents across complexity, pros, cons, and system cost:

```mermaid
graph TD
    A[Sales Package Core] --> B[Doc 1: Bar Owner 1-Page ROI Cheat Sheet]
    A --> C[Doc 2: Turnkey TD-in-a-Box Agreement & Checklist]
    A --> D[Doc 3: Sponsor Media Kit & Rate Card 1-Pager]
    A --> E[Doc 4: Competitor Feature Matrix Card]
    A --> F[Doc 5: Table Tent Coaster Player Guide]
```

### Approach 1: Bar Owner 1-Page "Tournament ROI & Dwell Time Calculator"
- **Concept**: A laminated, high-impact physical 1-pager showing bar owners the exact draft beer, food ticket, and table fee math of running a weekly 24-player TableRun bracket.
- **Pros**: Speaks purely in dollars and cents; instantly overcomes the "I don't have time for pool tournaments" objection.
- **Cons**: Requires conservative local pricing benchmarks ($5–$7 draft beer averages).
- **System Cost**: **Low** (Static markdown/PDF artifact).

### Approach 2: Turnkey "Tournament Night in a Box" Operator Checklist & Agreement
- **Concept**: A ready-to-sign 1-page agreement between an independent TD and a venue owner defining cash splits, table reserves, TV HDMI hookup rights, and weekly schedule SOPs.
- **Pros**: Turns casual cue-sports enthusiasts into professional TableRun sales reps and tournament operators overnight.
- **Cons**: Must be drafted with clear liability boundaries regarding cash envelopes and bar property.
- **System Cost**: **Low** (Legal/operational template).

### Approach 3: Sponsor Media Kit & Rate Card 1-Sheet
- **Concept**: A professional visual 1-pager designed to be handed directly to neighborhood auto shops, tattoo parlors, and pizza joints displaying exact screenshots of 4K Bar TV signage zones and mobile banner dimensions.
- **Pros**: Dramatically accelerates ad sales; bar owners can hand it to their vendor reps (liquor distributors, food purveyors) to sell out sponsor slots.
- **Cons**: Needs clear visual asset guidelines (PNG/JPEG specs).
- **System Cost**: **Low** (Marketing collateral).

### Approach 4: "TableRun vs Challonge vs Paper" Side-by-Side Comparison Matrix
- **Concept**: A blunt, high-contrast battle card highlighting the critical operational failures of cloud tools (Wi-Fi dropouts, third-party ads, zero table tracking, no Calcutta math) compared to TableRun.
- **Pros**: The ultimate objection-killing weapon when speaking to tech-resistant or Challonge-habituated room managers.
- **Cons**: Must be updated as competitors update features.
- **System Cost**: **Low** (Quick-reference battle card).

### Approach 5: Table-Tent & Beer Coaster "Instant Player QR Guide"
- **Concept**: Printable 4x6 acrylic table-tent inserts and circular coaster templates with QR codes explaining: *"Scan to see your match time. No app. No password. Just pool."*
- **Pros**: Eliminates 100% of player onboarding friction; completely stops players from crowding the tournament desk.
- **Cons**: Requires initial venue printing or acrylic holders.
- **System Cost**: **Low** (Printable SVG/PDF asset).

---

## 7. Recommended Action Plan & Next Steps

1. **Deploy Document 1 (Bar Owner ROI Calculator)** & **Document 3 (Sponsor Media Kit)** into `docs/vault/05 - Sales & Outreach/`.
2. **Package the 4-Audience Sales Scripts** into portable quick-reference clipboards for field reps and traveling TDs.
3. **Printable Table-Tent Assets**: Generate downloadable high-resolution SVG table-tent templates for venues.
