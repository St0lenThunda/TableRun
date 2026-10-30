# Venue Advertising & Hyper-Local Sponsorship Architecture 🎱

> **Technical Specifications, Display Surfaces, and Commercial Monetization Strategy for Overhead Bar TV and Mobile Player Portal Sponsorships in TableRun.**  
> *The Anti-Programmatic Doctrine: Clean broadcast aesthetics, 100% offline resilience, and high-margin local cue-sports advertising.*

---

## 1. Core Philosophy: The Anti-Programmatic Doctrine

Traditional tournament and bracket software frequently attempts to monetize with 3rd-party programmatic ad networks (Google AdSense, Prebid, Taboola video popups, or interstitial mobile banners). 

In physical billiard halls and sports bars, **programmatic advertising fails catastrophically**:
1. **Network Fragility**: Pool rooms and basement bars frequently suffer from spotty Wi-Fi or zero mobile data connectivity. Third-party ad scripts block render trees, time out, and throw ugly broken image placeholders mid-tournament. TableRun is an **offline-first PWA** that requires zero external network pings during live gameplay.
2. **Degraded Venue Atmosphere**: An overhead bar TV displaying generic car insurance or mobile gaming ads looks cheap and breaks the premium broadcast experience. Bar owners will pull the HDMI plug if their TV looks like spam.
3. **Viewing Distance Incompatibility**: Standard web banner ads are designed for desktop monitors 18 inches away. They are completely illegible from 25 to 50 feet across a pool hall.
4. **Economic Inefficiency**: Programmatic web display ads pay fractions of a penny ($0.50 to $2.00 CPM). Running 500 impressions during a 5-hour tournament yields less than $0.15. In contrast, selling a direct monthly sponsorship slot to a local cue repairman yields **$50 to $100 physical cash**.

TableRun replaces programmatic spam with **Hyper-Local Venue & Tournament Direct Sponsorships** engineered for high-contrast visibility, local community relevance, and maximum cash capture for the software operator and venue.

---

## 2. The 3 Architectural Display Surfaces

TableRun provides three high-attention digital surfaces that reach players and spectators continuously throughout an event:

```
+───────────────────────────────────────────────────────────────────────────+
│ SURFACE 1: OVERHEAD BAR TV BROADCAST KIOSK (#display)                     │
│  - 4K / 1080p Ultra-High-Contrast Layout for 20–50 ft viewing             │
│  - Header Title Sponsorship ("The Miller Lite 9-Ball Classic")            │
│  - Idle Table Card Sponsor Takeovers & Bottom Ticker Rotation             │
│  - Audience: 30 to 100 captive players and spectators for 4–6 hours       │
+───────────────────────────────────────────────────────────────────────────+
                                      │
                                      ▼
+───────────────────────────────────────────────────────────────────────────+
│ SURFACE 2: MOBILE PLAYER PORTAL (#player)                                 │
│  - Accessed instantly via Tabletop QR Code scan (no app download)         │
│  - "Presented By" Hero Sponsor Card beneath Player Match Finder           │
│  - In-Venue Food, Drink & Cue Repair Specials with tap-to-call links      │
│  - Audience: Every player checking their next match and rack scores       │
+───────────────────────────────────────────────────────────────────────────+
                                      │
                                      ▼
+───────────────────────────────────────────────────────────────────────────+
│ SURFACE 3: PRIZE PURSE "ADDED MONEY" INTEGRATION                          │
│  - Natively tracked inside Payout Ledger (addedMoney field)               │
│  - Printed on physical payout envelopes, settlement slips, and receipts   │
│  - Builds tournament prestige and attracts larger tournament fields       │
+───────────────────────────────────────────────────────────────────────────+
```

---

### Surface 1: Overhead Bar TV Broadcast Kiosk ([`BarTvDisplay.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue))

The overhead TV display is the visual centerpiece of the pool hall during tournament night.

#### Advertising Placements & Formats
1. **Tournament Title Co-Branding (Top Header)**:
   - Positioned in the header next to the format badges (e.g., `DOUBLE ELIMINATION`, `8-BALL`, `RACE TO 3`).
   - Format: `[Tournament Name] — Presented by [Sponsor Name / Logo]`.
   - Visible permanently across the entire 4–6 hour duration of the event.
2. **Sponsor Grid Cards in Active Tables**:
   - In [`BarTvDisplay.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue), table cards render in an auto-fit CSS grid (`tv-tables-grid`).
   - When a room has available grid slots (e.g., 6 tables active on an 8-card responsive layout), TableRun fills remaining slots with high-contrast **Sponsor Spotlight Cards** featuring full-bleed business logos, service descriptions, and phone numbers.
3. **On-Deck Queue Lower Ticker**:
   - Rendered below [`TvOnDeckQueue.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/TvOnDeckQueue.vue) as a subtle horizontal ticker cycling through sponsor slogans every 15 seconds.

```
┌───────────────────────────────────────────────────────────────────────────┐
│ [8] TableRun | The Fast Freddy's 9-Ball Classic  [DOUBLE ELIM] [10:45 PM] │
├───────────────────────────────────────────────────────────────────────────┤
│ ┌───────────────┐ ┌───────────────┐ ┌───────────────┐ ┌─────────────────┐ │
│ │ TABLE 1       │ │ TABLE 2       │ │ TABLE 3       │ │ SPONSOR SPOT    │ │
│ │ Mike R.  3    │ │ Dave S.  1    │ │ Chris P. 4    │ │ BOB'S CUE REPAIR│ │
│ │ vs            │ │ vs            │ │ vs            │ │ Tips & Ferrules │ │
│ │ Alex T.  2    │ │ John K.  2    │ │ Sam L.   0    │ │ On-Site Tonight │ │
│ └───────────────┘ └───────────────┘ └───────────────┘ └─────────────────┘ │
├───────────────────────────────────────────────────────────────────────────┤
│ ON DECK: #1 Dan B. vs Ray M. | #2 Tim H. vs Leo V.                        │
│ >>> SUPPORT OUR SPONSORS: Fast Freddy's Custom Cues | Tony's Pizza <<<    │
└───────────────────────────────────────────────────────────────────────────┘
```

---

### Surface 2: Mobile Player Portal ([`PlayerPortalView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerPortalView.vue))

Players scan the tabletop QR placards using their mobile phone cameras to monitor match assignments. They load `#player` dozens of times an evening to check table calls and opponent names.

#### Advertising Placements & Formats
1. **Hero Sponsor Spotlight Card**:
   - Displayed immediately below [`PlayerFinderCard.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerFinderCard.vue).
   - High-contrast card with business logo, promo offer, and a direct tap-to-call or tap-to-website action button.
2. **In-Venue Food & Drink Specials**:
   - Drives revenue for the host venue:  
     *"Tournament Special: $5 Draft Pitchers & 20% off Wings — Show this screen to the bartender."*
3. **Footer Community Card**:
   - Persistent banner at the bottom of the match list promoting upcoming local cue-sports events or regional tournaments.

---

### Surface 3: Payout Ledger "Added Money" Integration ([`PayoutSetupTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/payout/tabs/PayoutSetupTab.vue))

In the cue-sports world, the highest-status sponsorship is **Added Money**:
- A local business or tournament promoter contributes **$100 to $500 cash** added directly to the player entry prize pool.
- TableRun's Payout Ledger natively models this in [`payoutCalculator.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/engine/payout/payoutCalculator.ts#L33):

$$\text{Gross Prize Pool} = (\text{Player Count} \times \text{Entry Fee}) + \text{Sponsor Added Money}$$

- The sponsor's name is highlighted on:
  1. The tournament setup summary card.
  2. The Bar TV champion celebration banner.
  3. The physical cash payout distribution envelopes handed to 1st, 2nd, and 3rd place finishers.

---

## 3. High-Affinity Sponsor Targets & Category Analysis

Local cue sports attract a dedicated demographic of players with substantial disposable income. Operators can target four primary business categories:

| Target Category | Business Needs & Motivation | Typical Sponsor Asset | Monthly Rate |
| :--- | :--- | :--- | :---: |
| **Local Cue Repairmen & Retippers** | **Highest Conversion**: Players frequently mushroom, crack, or pop cue tips during tournaments. An on-site retip technician earns $20–$40 per tip. | *"Cue Retipping & Shaft Cleaning On-Site Tonight — Text [Phone]"* | **$50 – $75 / mo** |
| **Custom Cue Builders & Case Retailers** | Pool players invest $500 to $3,000+ in custom cues, carbon fiber shafts, and leather cases. | High-res logo + QR code linking to custom cue gallery. | **$75 – $100 / mo** |
| **Late-Night Food Delivery & Food Trucks** | Tournaments run from 7:00 PM to midnight. Players get hungry and want food delivered directly to their table. | *"Tony's Pizza: Free delivery to [Venue Name] for TableRun players. Use code RUN10."* | **$75 – $100 / mo** |
| **Local Blue-Collar Trades (Auto, HVAC, Roofing)** | Pool leagues are populated by trade contractors and local business owners who support each other. | Professional business card layout with phone and license #. | **$50 – $75 / mo** |
| **Host Venue Specials (Free)** | Keeps the venue owner thrilled by directly increasing their food and bar ring. | Food & drink specials, upcoming karaoke nights, or next week's tournament. | **Included Free** |

---

## 4. Packaging, Pricing & Revenue Sharing

### Pricing Packages

```
┌────────────────────────────────────────────────────────────────────────┐
│  PACKAGE 1: Monthly Bar TV Carousel Slot                               │
│  - Price: $65 / month per sponsor                                      │
│  - Inventory: 4 non-competing slots per venue                          │
│  - Exposure: Rotates every 2 minutes across 4K Bar TV and Mobile PWA   │
│  - Total Gross: $260 / month per venue                                 │
├────────────────────────────────────────────────────────────────────────┤
│  PACKAGE 2: Title Event Sponsorship                                    │
│  - Price: $135 per tournament                                          │
│  - Breakdown: $90 added directly to prize purse + $45 retained         │
│  - Exposure: Permanent header branding on Bar TV + Payout Envelopes    │
├────────────────────────────────────────────────────────────────────────┤
│  PACKAGE 3: Tabletop QR Placard Sponsor                                │
│  - Price: $38 / month per table                                        │
│  - Exposure: Permanent logo printed directly on acrylic table tents    │
│  - Total Gross (6 tables): $228 / month                                │
└────────────────────────────────────────────────────────────────────────┘
```

### The Venue Partnership & Revenue Split
To gain permission to run sponsor ads on a pool room's TV, TableRun operators use a **50/50 Revenue Split** or **Software Barter Agreement**:

```
Total Sponsor Income (4 slots @ $65/mo):        $260 / month
Venue Cut (50% passive revenue to bar owner):  -$130 / month
TableRun Operator Net Profit:                   $130 / month (per venue)
```

**Alternative Barter**: Offer the venue owner **100% free use of TableRun Commercial Pro** in exchange for the exclusive right to sell and manage the sponsor slots on their Bar TV displays. The owner gets free software and higher bar tabs; you pocket $260/month recurring cash.

---

## 5. Technical Architecture & Offline-First Implementation

### Data Contract (`src/types/sponsor.ts`)
Sponsors are modeled as lightweight local entities associated with a venue or tournament:

```typescript
/**
 * @file sponsor.ts
 * @description Type definitions for TableRun local venue sponsorship slots.
 */

export type SponsorZone = 'TV_HEADER' | 'TV_GRID_CARD' | 'TV_TICKER' | 'PLAYER_PORTAL' | 'TABLE_STAND';

export interface VenueSponsor {
  id: string;
  venueId: string;
  businessName: string;
  tagline: string;
  contactInfo?: string;          // e.g., "(555) 234-5678"
  logoDataUrl?: string;          // Base64 PNG/SVG stored offline in Dexie/IndexedDB
  targetUrl?: string;           // Clickable URL for mobile player portal
  zone: SponsorZone;
  durationSeconds: number;       // e.g., 15s display duration
  isActive: boolean;
  addedMoneyContribution?: number; // Cash contributed to tournament purse ($)
}
```

### Technical Design Rules
1. **Zero External HTTP Image Calls**:
   - All sponsor logos uploaded by the director are converted to **Base64 Data URLs** or stored as local blobs in IndexedDB via Dexie.js.
   - When `#display` runs on a standalone Fire Stick or offline laptop, all images render instantly from browser memory with zero network delay.
2. **Carousel State in `displayStore.ts`**:
   - A reactive index (`currentSponsorIndex`) cycles through active sponsors on an automated interval timer (`setInterval`).
   - Clean CSS transitions (`opacity: 0` to `opacity: 1` over 400ms) prevent jarring screen flickers during live matches.
3. **No Telemetry or Ad Trackers**:
   - No tracking scripts, cookies, or fingerprinting scripts are loaded. The application remains 100% private, performant, and compliant with privacy standards.

---

## 6. Real-World Sales Scripts for Operators

### Script A: Pitching a Venue Owner on Display Sponsorships
*Use this during your post-tournament debrief with the bar manager or pool hall owner:*

> *"Hey [Manager Name], the tournament ran great tonight and finished before midnight. Notice how all the players kept watching the overhead TV to see their table calls?  
> That TV is prime real estate. We can put 4 rotating local sponsor slots on that screen—things like the cue repair guy down the street, the late-night pizza joint, and an auto shop.  
> We charge them $75 a month each, which brings in $300 a month. I'll split it 50/50 with you: that's $150 extra cash in your pocket every month just for leaving our tournament screen running, plus you get free ads on the screen for your own kitchen specials."*

---

### Script B: Pitching a Local Cue Maker / Repair Technician
*Approach local cue mechanics or billiards repairmen:*

> *"Hey [Name], I run the overhead Bar TV scoreboard at [Venue Name] for their Tuesday and Saturday pool tournaments. We have 40 to 60 pool players looking at that screen for 5 hours straight every week.  
> Players break tips and crack ferrules during tournaments all the time. I have a sponsor card slot on the main screen that displays your business, phone number, and services right while they're playing.  
> It's just $75 a month, which you'll make back from the very first cue repair or tip replacement you book. Can I put your logo on this Saturday's board?"*

---

## 7. Cross-References & Operational Playbooks

- [[Revenue Model]] — Product tiering, perpetual licensing, and offline license keys.
- [[Fast-Cash Monetization Playbook]] — The 7-day fast-cash sprint: TDaaS, Turnkey Venue Kits, and immediate cash capture.
- [[Tournament Financials, Payouts & Calcutta Auctions]] — Prize purse distribution curves, added money calculations, and Calcutta buy-back mechanics.
- [[Venue Hardware & Software Setup]] — Bar TV HDMI sticks, display configuration, and tabletop QR placard printing.
