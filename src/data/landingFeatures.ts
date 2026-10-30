/**
 * @file landingFeatures.ts
 * @description Single Source of Truth (SSOT) data registry for the TableRun Landing Page
 * progressive disclosure sections:
 *   1. Persona/Domain Category Tabs (Approach 1)
 *   2. Compact Expandable Feature Cards (Approach 3)
 *   3. Under-the-Hood Technical Specification Matrix (Approach 4)
 *
 * ARCHITECTURAL INVARIANT:
 * All entries in this module represent customer-facing Tournament, League, Financial,
 * and Venue Broadcast capabilities. Internal operator capabilities (#owner / #admin,
 * warehouse stock, batch minting, kill codes, and dead-man's leases) MUST NEVER be
 * added to this file.
 */

/**
 * Identifier for the four primary customer-facing capability domains, plus 'all'.
 */
export type LandingCategoryId = 'tournaments' | 'league' | 'financials' | 'ecosystem' | 'all'

/**
 * Accent color palette tokens supported by the landing page glassmorphic cards.
 */
export type LandingAccentColor = 'cyan' | 'emerald' | 'purple' | 'amber'

/**
 * Quick action identifier that a revealed feature card can emit to the parent view.
 */
export type LandingFeatureAction = 'create-tournament' | 'launch-demo' | 'open-league'

/**
 * Metadata for each top-level category pill tab in the Feature Grid.
 */
export interface LandingCategoryTab {
  /** Unique category slug */
  id: LandingCategoryId
  /** Full desktop label */
  label: string
  /** Compact mobile label */
  shortLabel: string
  /** Subtitle shown beneath the category switcher when active */
  description: string
  /** Visual accent color token */
  accentColor: LandingAccentColor
  /** Icon key mapped in LandingFeatureGrid.vue */
  iconKey: 'swords' | 'trophy' | 'wallet' | 'tv' | 'sparkles'
}

/**
 * Represents a single progressively-disclosed feature card on the landing page.
 * The surface displays only `title`, `tagline`, and `summary` (1 sentence).
 * Expanding the native `<details>` disclosure reveals `bulletPoints`, `rulebookNote`, and `cta`.
 */
export interface LandingFeatureItem {
  /** Unique feature ID */
  id: string
  /** Parent domain category */
  category: Exclude<LandingCategoryId, 'all'>
  /** Feature headline */
  title: string
  /** Short technical sub-headline */
  tagline: string
  /** Concise 1-sentence hook visible when collapsed */
  summary: string
  /** Detailed capability bullets hidden until the user expands the card */
  bulletPoints: string[]
  /** Deep-dive architectural or rulebook callout shown inside the expanded drawer */
  rulebookNote: string
  /** Lucide icon identifier */
  iconKey:
    | 'swords'
    | 'grid'
    | 'timer'
    | 'trophy'
    | 'users'
    | 'banknote'
    | 'calculator'
    | 'scale'
    | 'gavel'
    | 'tv'
    | 'smartphone'
    | 'qr-code'
  /** Upper-right pill badge text */
  badgeText: string
  /** Visual theme color */
  badgeColor: LandingAccentColor
  /** Optional interactive CTA button inside the expanded drawer */
  cta?: {
    label: string
    action: LandingFeatureAction
  }
}

/**
 * Represents one collapsible module in the "Full System Specifications & Rulebook Matrix"
 * accordion drawer (Approach 4).
 */
export interface LandingSpecModule {
  /** Unique module ID */
  id: string
  /** Monospace module index (e.g. 'MOD-01') */
  code: string
  /** Specification domain title */
  title: string
  /** Concise summary shown in the collapsed accordion row */
  subtitle: string
  /** Category pill text */
  badge: string
  /** Accent color token */
  accentColor: LandingAccentColor
  /** Technical key-value specifications revealed when opened */
  specs: Array<{
    label: string
    detail: string
  }>
}

/**
 * Category tabs for filtering the feature matrix without overwhelming the user.
 */
export const LANDING_CATEGORY_TABS: LandingCategoryTab[] = [
  {
    id: 'tournaments',
    label: 'Tournaments & Pace',
    shortLabel: 'Tournaments',
    description: 'True double elimination brackets, zero-downtime table dispatch, and regulation shot clocks.',
    accentColor: 'cyan',
    iconKey: 'swords',
  },
  {
    id: 'league',
    label: 'League Night Suite',
    shortLabel: 'Leagues',
    description: '14-week multi-format leagues, dual-captain mobile scorecards, and all-cash dues accounting.',
    accentColor: 'amber',
    iconKey: 'trophy',
  },
  {
    id: 'financials',
    label: 'Payouts & Calcutta',
    shortLabel: 'Payouts',
    description: 'Bill-rounded cash purses, late-night Hot-Seat chop math, and live 50% buy-back Calcutta auctions.',
    accentColor: 'emerald',
    iconKey: 'wallet',
  },
  {
    id: 'ecosystem',
    label: 'TVs & Phone Pager',
    shortLabel: 'TV & Phones',
    description: '6-digit wireless Bar TV pairing, repeating haptic player pagers, sponsor banners, and QR coasters.',
    accentColor: 'purple',
    iconKey: 'tv',
  },
  {
    id: 'all',
    label: 'All Capabilities (12)',
    shortLabel: 'All (12)',
    description: 'Complete overview of all 12 tournament, league, financial, and venue broadcast modules.',
    accentColor: 'cyan',
    iconKey: 'sparkles',
  },
]

/**
 * Full 12-card customer-facing feature catalog (3 cards per domain).
 * Surface copy is strictly capped to 1 concise sentence so users can scan in seconds
 * and expand individual cards for deep technical bullets.
 */
export const LANDING_FEATURES: LandingFeatureItem[] = [
  // ── 1. TOURNAMENTS & PACE ──────────────────────────────────────────────────
  {
    id: 'brackets',
    category: 'tournaments',
    title: 'Dynamic Elimination Brackets',
    tagline: 'True Double & Single Elimination DAG',
    summary:
      'Run 4 to 128+ player brackets with canonical binary-fold seeding, crossover loser routing, and automatic Grand Finals resets.',
    bulletPoints: [
      'Canonical binary-fold seeding pairs top seeds against lowest seeds automatically',
      'Cross-bracket loser drop-down inverted by round to prevent early rematches',
      'Automatic Grand Finals Reset (GF-RESET) triggers when the Losers finalist wins Set 1',
      'FargoRate & APA skill-level handicap race calculators built into match setup',
    ],
    rulebookNote:
      'Power-of-2 padding (4, 8, 16, 32, 64, 128) automatically awards Round 1 BYEs to top seeds.',
    iconKey: 'swords',
    badgeText: 'CORE ENGINE',
    badgeColor: 'cyan',
    cta: {
      label: 'Create Elimination Bracket',
      action: 'create-tournament',
    },
  },
  {
    id: 'table-dock',
    category: 'tournaments',
    title: 'Intelligent Table Allocation',
    tagline: 'Zero-Downtime Venue Dispatch Dock',
    summary:
      'Automatically pairs waiting READY matches to open 7ft, 8ft, or 9ft tables the millisecond a match concludes.',
    bulletPoints: [
      'Physical table registry with 7ft Valley, 8ft, and 9ft Diamond/Gold Crown specs',
      'Real-time state machine: AVAILABLE, IN_MATCH, WARMUP, RESERVED, and MAINTENANCE',
      'Two-way drag-and-drop: drag matches onto tables or drag table pills onto bracket cards',
      'Table Quick-View popover for modal-free rack increments (+ / -) and elapsed match timers',
    ],
    rulebookNote:
      'Finalizing a match automatically liberates the assigned table and dispatches the highest-priority waiting match.',
    iconKey: 'grid',
    badgeText: 'AUTOMATION',
    badgeColor: 'emerald',
    cta: {
      label: 'Create Venue Bracket',
      action: 'create-tournament',
    },
  },
  {
    id: 'shot-clock',
    category: 'tournaments',
    title: 'BCA & WPA Regulation Shot Clock',
    tagline: 'Audio-Visual Match Pace Timer (#clock)',
    summary:
      'Keep tournament nights on schedule with a regulation 30s/35s/40s shot clock, 60s break timer, and synthesized sports horns.',
    bulletPoints: [
      'Official BCA and WPA timing presets with one-tap +25s / +30s player extension banks',
      'Web Audio API synthesizer generates 10s ticks, 5s urgent beeps, and dual 160Hz+220Hz horns',
      'High-contrast color transitions: Emerald (>10s), Amber Warning (≤10s), Pulsing Red (≤5s)',
      'Thumb-friendly poolside controls plus desktop hotkeys (Space, R, B, E)',
    ],
    rulebookNote:
      'Runs 100% offline via client-side Web Audio oscillators—zero external MP3 assets required.',
    iconKey: 'timer',
    badgeText: 'PACE CONTROL',
    badgeColor: 'cyan',
  },

  // ── 2. LEAGUE NIGHT SUITE ──────────────────────────────────────────────────
  {
    id: 'league-kits',
    category: 'league',
    title: 'Multi-Format League Engine',
    tagline: '3-Player, 5-Player & Scotch Doubles Kits',
    summary:
      'Run full 14-week seasons with plug-and-play rule kits, automated round-robin schedules, and live team standings.',
    bulletPoints: [
      'Turnkey rule kits: 5v5 (25-game matrix), 3v3 Speed (9-game), and Scotch Doubles (10-game)',
      '10-Point Must and BCA/APA handicap scoring systems with break-and-run & 8-on-the-break tracking',
      'Automated 14-week round-robin schedule generator with home/away table assignments',
      'Instant season leaderboard sorting by points, match win %, and total rack differential',
    ],
    rulebookNote:
      'Custom Rule Builder lets bars configure custom roster sizes, game discipline (8/9/10-Ball), and tie-breakers.',
    iconKey: 'trophy',
    badgeText: 'LEAGUE SUITE',
    badgeColor: 'amber',
    cta: {
      label: 'Open League Night Suite',
      action: 'open-league',
    },
  },
  {
    id: 'dual-captain',
    category: 'league',
    title: 'Dual-Captain Mobile Governance',
    tagline: 'First-to-Login Captaincy & Mutual Sign-Off',
    summary:
      'Home and Away captains score racks from their own phones with live cross-device sync and digital signature attestation.',
    bulletPoints: [
      'First-to-login captaincy claim with seamless "Changing of the Guard" co-captain handoff',
      '5×5 interactive rack matrix highlights the current on-table matchup and auto-advances rounds',
      'One-handed thumb scoring drawer records winner, break-and-run, and table runouts in 2 taps',
      'Dual-captain attestation requires both Home and Away sign-off before locking weekly sheets',
    ],
    rulebookNote:
      'Eliminates paper scoresheet disputes and illegible handwriting at the end of league night.',
    iconKey: 'users',
    badgeText: 'CAPTAIN SYNC',
    badgeColor: 'cyan',
    cta: {
      label: 'Launch League Scoreboard',
      action: 'open-league',
    },
  },
  {
    id: 'league-dues',
    category: 'league',
    title: 'All-Cash League Dues Ledger',
    tagline: 'Weekly Envelope & Player Fee Accounting',
    summary:
      'Track weekly team envelopes, individual player dues, green fees, and prepaid credits down to the exact dollar.',
    bulletPoints: [
      'Supports Cash Envelopes, Individual Cash, and prepaid credit carry-overs (negative balance credit)',
      'Itemizes sanction fees, player start fees, weekly team dues, and prize fund accumulations',
      'Full audit trail with void-and-adjust protection so captains and operators see identical balances',
      'Live season prize pot counter updates on Bar TVs as weekly envelopes are verified',
    ],
    rulebookNote:
      'Built specifically for cash-first pool halls—no forced credit card processing or per-player transaction fees.',
    iconKey: 'banknote',
    badgeText: 'CASH LEDGER',
    badgeColor: 'emerald',
  },

  // ── 3. PAYOUTS & CALCUTTA ──────────────────────────────────────────────────
  {
    id: 'purse-ledger',
    category: 'financials',
    title: 'Automated Purse & Bill Rounding',
    tagline: 'Cash-Ready Envelope Math',
    summary:
      'Calculate gross entry pots, house green fees, and Top 2/4/8/16 payout curves rounded cleanly to $1, $5, or $10 bills.',
    bulletPoints: [
      'Combines player entry fees + venue added money while deducting green fees and TD admin cuts',
      'Auto-scales payout depth (Top 2, Top 4, Top 8, Top 16) based on registered field size',
      'Cash bill rounding ($1, $5, or $10 denominations) so directors never need $1 coins or change',
      'Breakage balancing absorbs rounding remainders into 1st place for a 100% balanced purse',
    ],
    rulebookNote:
      'Automatically extracts 1st, 2nd, 3rd, 4th, and 5th–6th finishers directly from the live bracket tree.',
    iconKey: 'calculator',
    badgeText: 'FINANCIALS',
    badgeColor: 'emerald',
    cta: {
      label: 'Create Tournament Purse',
      action: 'create-tournament',
    },
  },
  {
    id: 'chop-calculator',
    category: 'financials',
    title: 'Late-Night Prize Split ("Chop") Engine',
    tagline: 'Equal vs. Hot-Seat Weighted Equity',
    summary:
      'When finalists agree to split the pot at 1:00 AM, compute fair 50/50 or undefeated Hot-Seat weighted payouts in one tap.',
    bulletPoints: [
      'Equal Split mode divides remaining prize tiers evenly across surviving finalists',
      'Position-Weighted Double Elimination mode awards ~62% / 38% equity to the undefeated Hot-Seat player',
      'Accounts for the mathematical advantage of the One-Loss finalist needing to win two sets',
      'Tactile "Mark Paid" envelope checkmarks track physical cash handoffs during awards',
    ],
    rulebookNote:
      'Stops 2:00 AM bar arguments over how much extra the undefeated Hot-Seat finalist deserves in a chop.',
    iconKey: 'scale',
    badgeText: 'CHOP MATH',
    badgeColor: 'amber',
  },
  {
    id: 'calcutta-auction',
    category: 'financials',
    title: 'Calcutta Auction & 50% Buy-Back',
    tagline: 'Live Auctioneer Block (#calcutta)',
    summary:
      'Run high-energy player auctions with one-tap bid increments, bidder attribution, and traditional 50% player buy-back equity.',
    bulletPoints: [
      'Live auctioneer lot card displays player seed, FargoRate/skill rating, and active high bid',
      'Tactile bid steppers (+$5, +$10, +$25, +$50, +$100) plus custom bid entry and SOLD/PASS hotkeys',
      'One-tap 50% Player Buy-Back toggle records when a competitor buys half their lot from the winning bidder',
      'Automatically splits final Calcutta payouts between winning bidders and buy-back players after house cut',
    ],
    rulebookNote:
      'Supports configurable 0%–20% venue/charity deduction before calculating net bidder and player payouts.',
    iconKey: 'gavel',
    badgeText: 'CALCUTTA',
    badgeColor: 'purple',
  },

  // ── 4. TVs & PHONE PAGER ECOSYSTEM ─────────────────────────────────────────
  {
    id: 'bar-tv-kiosk',
    category: 'ecosystem',
    title: 'Overhead Bar TV Kiosk & 6-Digit Pairing',
    tagline: 'Zero-Scroll Broadcast Scoreboard (#display)',
    summary:
      'Pair any wall TV or streaming stick in 10 seconds using a 6-digit code—featuring 2-up side-by-side scoreboards and On-Deck queues.',
    bulletPoints: [
      '6-digit wireless TV Rendezvous code pairs overhead screens from the director tablet without typing URLs',
      'Adaptive 720p / 1080p / 4K resolution scaling with Title-Safe overscan insets for bar TV bezels',
      'Zero-scroll 2-up side-by-side table layout for League Night plus rotating bracket & queue showcase',
      'Cold-boot auto-reconnect resumes the venue channel automatically if bar power flickers',
    ],
    rulebookNote:
      'High-contrast dark glassmorphic tokens engineered specifically for dim pool halls with glaring table lamps.',
    iconKey: 'tv',
    badgeText: 'BROADCAST',
    badgeColor: 'purple',
  },
  {
    id: 'haptic-pager',
    category: 'ecosystem',
    title: 'Mobile Portal & Haptic Digital Pager',
    tagline: 'Continuous Table-Call Vibration (#player)',
    summary:
      'Players scan a QR code with zero app install; when called to a table, their phone buzzes every 2.2s until they confirm.',
    bulletPoints: [
      'Instant "Find Your Match" search filters live table assignments, race targets, and bracket paths',
      'Repeating 2.2s vibration motor + sub-bass impulse cuts through loud jukeboxes and bar noise',
      'Mandatory confirmation lifecycle: buzzing continues until the player taps [ I\'M ON MY WAY ]',
      '60-second automatic safety ceiling prevents battery drain on unattended phones; 100% read-only spectator guard',
    ],
    rulebookNote:
      'Works right inside mobile Safari and Chrome with zero App Store download or user account signup.',
    iconKey: 'smartphone',
    badgeText: 'DIGITAL PAGER',
    badgeColor: 'amber',
  },
  {
    id: 'sponsor-print',
    category: 'ecosystem',
    title: 'Sponsor Marquee & QR Print Studio',
    tagline: 'Venue Monetization & Table Collateral',
    summary:
      'Turn overhead TVs into local sponsor billboards and print custom QR table tents and beer coasters in one click.',
    bulletPoints: [
      '3D rotating sponsor marquee on #display showcases local businesses, drink specials, and pro shops',
      'Permanent venue vanity slugs (?channel=champs-billiards) ensure printed QR codes never expire',
      'Built-in Print Studio generates print-ready table tents and 4-inch bar coasters with optical QR decals',
      '3-tier hybrid sync (BroadcastChannel, SSE push, and delta polling) keeps every screen in lockstep',
    ],
    rulebookNote:
      'Print QR coasters once per venue—every future tournament and league night automatically routes to the live room.',
    iconKey: 'qr-code',
    badgeText: 'VENUE MEDIA',
    badgeColor: 'cyan',
  },
]

/**
 * 7-module technical specification matrix mirroring `docs/vault/02 - Product/Feature Set & Specifications.md`.
 * Rendered inside `LandingSpecsAccordion.vue` for directors who want to inspect every rulebook detail.
 */
export const LANDING_SPEC_MODULES: LandingSpecModule[] = [
  {
    id: 'spec-elimination',
    code: 'MOD-01',
    title: 'Core Elimination & Bracket Engine',
    subtitle: 'Single & True Double Elimination DAG, Binary Fold Seeding, Power-of-2 Padding',
    badge: 'BRACKET MATH',
    accentColor: 'cyan',
    specs: [
      {
        label: 'Supported Formats',
        detail: 'Single Elimination (4–128+ players) & True Double Elimination with Winners/Losers crossover and automatic Grand Finals Reset (GF-RESET).',
      },
      {
        label: 'Binary Fold Seeding',
        detail: 'Canonical fold pairs top seeds against lowest seeds (Seed 1 vs 16, Seed 2 vs 15) and distributes Round 1 BYEs to top seeds.',
      },
      {
        label: 'Loser Crossover Routing',
        detail: 'Inverts drop-down indexing on even Losers rounds to prevent premature rematches from Winners Round 1.',
      },
      {
        label: 'Handicap Race Scales',
        detail: 'Pure TypeScript race-to calculators for BCA, APA skill levels, and FargoRate point differentials across 8-Ball, 9-Ball, and 10-Ball.',
      },
    ],
  },
  {
    id: 'spec-tables',
    code: 'MOD-02',
    title: 'Table Allocation & Physical Venue Dock',
    subtitle: '7ft/8ft/9ft Table Registry, Priority Ready Queue, Two-Way Drag-and-Drop',
    badge: 'DISPATCH ENGINE',
    accentColor: 'emerald',
    specs: [
      {
        label: 'Table Sizing & States',
        detail: 'Tracks 7ft Valley bar boxes, 8ft tables, and 9ft Diamond/Gold Crown tables across AVAILABLE, IN_MATCH, WARMUP, RESERVED, and MAINTENANCE states.',
      },
      {
        label: 'Continuous Auto-Assign',
        detail: 'Event-driven liberation queue immediately pairs the highest-priority READY match when an active table finishes.',
      },
      {
        label: 'Two-Way Drag & Drop',
        detail: 'Native HTML5 drag-and-drop supports dragging match cards onto table slots or dragging table pills onto bracket matches.',
      },
      {
        label: 'Quick-View Popover',
        detail: 'Modal-free inspection tray with live rack steppers (+ / -), race target guard, and elapsed match timer.',
      },
    ],
  },
  {
    id: 'spec-display',
    code: 'MOD-03',
    title: 'Fullscreen Bar TV Signage Kiosk (#display)',
    subtitle: '1080p/4K Adaptive Scaling, Title-Safe Overscan, 6-Digit Rendezvous Pairing',
    badge: 'TV SIGNAGE',
    accentColor: 'purple',
    specs: [
      {
        label: '6-Digit Wireless Pairing',
        detail: '10-minute rendezvous pairing code binds any Smart TV, Fire TV, or Google TV browser to the venue channel without typing URLs.',
      },
      {
        label: 'Adaptive Viewport & Overscan',
        detail: 'Auto-detects 720p, 1080p, and 4K displays with configurable Title-Safe bezel insets (AUTO, MINIMAL, SAFE, NONE).',
      },
      {
        label: 'Broadcast Layouts',
        detail: 'Zero-scroll 2-up side-by-side table view for League Night, live active table cards, On-Deck / In-The-Hole ribbons, and 3D sponsor rotator.',
      },
      {
        label: 'Permanent Vanity Slugs',
        detail: 'Branded room slugs (?channel=<venue-slug>) allow permanent QR coasters and instant cold-boot TV reconnection.',
      },
    ],
  },
  {
    id: 'spec-player',
    code: 'MOD-04',
    title: 'Mobile Player Portal & Repeating Haptic Pager (#player)',
    subtitle: 'Zero-Install Browser Portal, 2.2s Vibration Loop, Read-Only Spectator Isolation',
    badge: 'MOBILE PAGER',
    accentColor: 'amber',
    specs: [
      {
        label: 'Digital Pager Alert Loop',
        detail: 'Commands Android Web Vibration API and iOS hybrid sub-bass audio impulses every 2.2 seconds when a player is called to a table.',
      },
      {
        label: 'Mandatory Confirmation',
        detail: 'Alert continues until the player taps [ I\'M ON MY WAY (CONFIRM) ] or hits the 60-second automatic battery safety ceiling.',
      },
      {
        label: 'Find Your Match Directory',
        detail: 'Instant auto-filtering player search displaying assigned table number, current rack score, and upcoming bracket path.',
      },
      {
        label: 'Zero-Trust Spectator Guard',
        detail: 'Public snapshot isolation guarantees mobile spectators can never alter scores, drag tables, or reset brackets.',
      },
    ],
  },
  {
    id: 'spec-clock',
    code: 'MOD-05',
    title: 'Shot Clock & Referee Synthesizer (#clock)',
    subtitle: 'WPA/BCA 30s–40s Timers, 60s Break Countdown, Web Audio Dual-Horn Synthesizer',
    badge: 'REFEREE CLOCK',
    accentColor: 'cyan',
    specs: [
      {
        label: 'Regulation Presets',
        detail: '30s / 35s / 40s shot timers, 60s break countdown, and one-tap +25s / +30s player extension bank tracking.',
      },
      {
        label: 'Synthesized Audio Engine',
        detail: 'Zero-asset Web Audio API synthesizer generates 10s ticks, 5s countdown beeps, extension chimes, and 160Hz+220Hz sports horns.',
      },
      {
        label: 'High-Contrast Alert States',
        detail: 'Full-screen visual color transitions: Emerald (>10s), Amber Warning (≤10s), and Pulsing Red Critical (≤5s).',
      },
    ],
  },
  {
    id: 'spec-financials',
    code: 'MOD-06',
    title: 'Tournament Financials, Bill Rounding & Chop Calculator',
    subtitle: 'Top 2/4/8/16 Curves, $1/$5/$10 Bill Rounding, 62%/38% Hot-Seat Equity Split',
    badge: 'PURSE ENGINE',
    accentColor: 'emerald',
    specs: [
      {
        label: 'Purse & Fee Accounting',
        detail: 'Computes Gross Entry Pot + Added Money minus Venue Green Fees and Director Admin % deductions.',
      },
      {
        label: 'Denomination Rounding',
        detail: 'Rounds every payout tier to physical $1, $5, or $10 bills and absorbs remainder breakage into 1st place for exact 100% balance.',
      },
      {
        label: 'Late-Night Chop Calculator',
        detail: 'Supports Equal N-Way splits and Position-Weighted Double Elimination splits (~62% Hot-Seat / 38% One-Loss challenger).',
      },
      {
        label: 'Calcutta Auction (#calcutta)',
        detail: 'One-tap bid increments (+$5 to +$100), 50% player buy-back equity split, and 0%–20% house/charity cut.',
      },
    ],
  },
  {
    id: 'spec-league',
    code: 'MOD-07',
    title: 'Champ\'s 8-Ball & Multi-Format League Suite (#league)',
    subtitle: '3v3 / 5v5 / Scotch Doubles Rule Kits, Dual-Captain Sign-Off, All-Cash Dues Ledger',
    badge: 'LEAGUE ENGINE',
    accentColor: 'amber',
    specs: [
      {
        label: 'Plug-and-Play Rule Kits',
        detail: 'Ships with 5-Player (25-game matrix), 3-Player Speed (9-game), Scotch Doubles (10-game), and a Custom Rule Kit Builder.',
      },
      {
        label: 'Dual-Captain Attestation',
        detail: 'First-to-login captain claim, co-captain handoff, thumb rack drawer, and required Home + Away digital signature lock.',
      },
      {
        label: 'All-Cash Dues Ledger',
        detail: 'Tracks weekly team cash envelopes, individual player start/sanction fees, prepaid credits, and void audit logs.',
      },
      {
        label: 'Offline-First Persistence',
        detail: '100% local IndexedDB (Dexie.js) Single Source of Truth with defensive real-time Netlify Blob + SSE delta sync.',
      },
    ],
  },
]

/**
 * Status tier for competitive comparison cells.
 * - 'win': Full native capability (TableRun advantage)
 * - 'partial': Basic / incomplete / manual workaround required
 * - 'miss': Missing / unsupported capability
 */
export type ComparisonCellStatus = 'win' | 'partial' | 'miss'

/**
 * Single platform cell inside a competitive comparison row.
 */
export interface ComparisonCell {
  /** Status badge coloring ('win' | 'partial' | 'miss') */
  status: ComparisonCellStatus
  /** Short headline summary (e.g., '100% Local-First PWA') */
  headline: string
  /** Concise operational note explaining the real-world impact */
  detail: string
}

/**
 * Row in the Competitive Comparison Matrix comparing TableRun against
 * Challonge, DigitalPool, and Paper Wall Charts.
 */
export interface LandingComparisonRow {
  /** Unique row ID */
  id: string
  /** Operational capability name */
  feature: string
  /** Short category tag */
  categoryTag: string
  /** TableRun capability cell */
  tableRun: ComparisonCell
  /** Challonge capability cell */
  challonge: ComparisonCell
  /** DigitalPool capability cell */
  digitalPool: ComparisonCell
  /** Paper Wall Charts capability cell */
  paperCharts: ComparisonCell
}

/**
 * Competitive comparison matrix data mirroring `docs/vault/05 - Sales & Outreach/Battle Cards & Pitch Decks/TableRun vs Challonge & DigitalPool Battle Card.md`.
 * Strictly excludes internal `#owner` operator tools.
 */
export const LANDING_COMPARISON_ROWS: LandingComparisonRow[] = [
  {
    id: 'cmp-offline',
    feature: '100% Offline Bar Reliability',
    categoryTag: 'RESILIENCE',
    tableRun: {
      status: 'win',
      headline: '100% Local-First PWA',
      detail: 'Runs in browser via IndexedDB; pull the Wi-Fi cord and brackets keep running.',
    },
    challonge: {
      status: 'miss',
      headline: 'Cloud-Only (0% Offline)',
      detail: 'Freezes tournament if bar Wi-Fi drops on a busy Saturday night.',
    },
    digitalPool: {
      status: 'miss',
      headline: 'Cloud SaaS Required',
      detail: 'Stalls on score saves in basement pool halls with weak signal.',
    },
    paperCharts: {
      status: 'win',
      headline: '100% Offline',
      detail: 'Zero internet needed, but vulnerable to spilled drinks and marker errors.',
    },
  },
  {
    id: 'cmp-tables',
    feature: 'Automated Physical Table Dispatch',
    categoryTag: 'PACE OF PLAY',
    tableRun: {
      status: 'win',
      headline: 'Auto-Assign Table Dock',
      detail: 'Tracks 7ft/8ft/9ft tables and dispatches the next match the instant a table frees.',
    },
    challonge: {
      status: 'miss',
      headline: 'Zero Table Awareness',
      detail: 'Generic esports bracket; no concept of physical pool tables or table sizes.',
    },
    digitalPool: {
      status: 'partial',
      headline: 'Basic Table Tagging',
      detail: 'Requires manual director intervention between rounds.',
    },
    paperCharts: {
      status: 'miss',
      headline: 'Shouting Over Jukebox',
      detail: '10–15 minutes of dead table time per round hunting for players.',
    },
  },
  {
    id: 'cmp-tv',
    feature: 'Overhead Bar TV Scoreboard Kiosk',
    categoryTag: 'BROADCAST',
    tableRun: {
      status: 'win',
      headline: 'ESPN-Style #display Kiosk',
      detail: '2-table jumbo rotation, on-deck ribbon, and SMPTE Title-Safe overscan.',
    },
    challonge: {
      status: 'partial',
      headline: 'Tiny Web Bracket Tree',
      detail: 'Unreadable from 20 feet away; cluttered with browser chrome.',
    },
    digitalPool: {
      status: 'partial',
      headline: 'Desktop Web View',
      detail: 'Small typography not engineered for budget Smart TV sticks.',
    },
    paperCharts: {
      status: 'miss',
      headline: 'Poster Board on Wall',
      detail: '30 players crowd shoulder-to-shoulder around the director desk.',
    },
  },
  {
    id: 'cmp-pager',
    feature: 'Player Onboarding & Pocket Pager',
    categoryTag: 'PLAYER UX',
    tableRun: {
      status: 'win',
      headline: '0-Login QR + 2.2s Buzzer',
      detail: 'Scan table coaster QR; phone vibrates every 2.2s until player taps [I\'M ON MY WAY].',
    },
    challonge: {
      status: 'miss',
      headline: 'Account Login Required',
      detail: 'Visual-only web view; zero repeating pocket vibration for table calls.',
    },
    digitalPool: {
      status: 'partial',
      headline: 'Account / App Friction',
      detail: 'Single polite push notification easily missed in loud bars.',
    },
    paperCharts: {
      status: 'miss',
      headline: 'Walk to Wall Chart',
      detail: 'Players constantly interrupt the director asking "When do I play?"',
    },
  },
  {
    id: 'cmp-payouts',
    feature: 'Purse Rounding, Chops & Calcutta',
    categoryTag: 'FINANCIALS',
    tableRun: {
      status: 'win',
      headline: 'Built-In Purse + Calcutta',
      detail: '$1/$5/$10 bill rounding, 62%/38% Hot-Seat chop math, and 50% buy-back Calcutta.',
    },
    challonge: {
      status: 'miss',
      headline: 'No Purse or Calcutta Engine',
      detail: 'Requires separate spreadsheets and manual late-night calculator math.',
    },
    digitalPool: {
      status: 'partial',
      headline: 'Basic Payout Tiers',
      detail: 'No bill denomination rounding, ICM chop split, or live Calcutta block.',
    },
    paperCharts: {
      status: 'miss',
      headline: 'Scratch-Paper Math',
      detail: 'Frequent 1:00 AM rounding errors and payout disputes at the bar.',
    },
  },
  {
    id: 'cmp-clock',
    feature: 'WPA / BCA Shot Clock & League Suite',
    categoryTag: 'RULES & LEAGUE',
    tableRun: {
      status: 'win',
      headline: '30s Horn + Dual-Captain League',
      detail: 'Synthesized 160Hz+220Hz shot clock horn, 3v3/5v5/Scotch kits & cash dues ledger.',
    },
    challonge: {
      status: 'miss',
      headline: 'None',
      detail: 'No shot clock timer, cue-sports handicap scales, or team league scorecards.',
    },
    digitalPool: {
      status: 'partial',
      headline: 'Fargo Lookup Only',
      detail: 'No built-in acoustic shot clock or dual-captain cash envelope ledger.',
    },
    paperCharts: {
      status: 'miss',
      headline: 'Phone Stopwatch & Paper',
      detail: 'Manual paper score sheets and lost weekly cash envelopes.',
    },
  },
  {
    id: 'cmp-ads',
    feature: 'Venue TV Ad Control & Screen Cost',
    categoryTag: 'MONETIZATION',
    tableRun: {
      status: 'win',
      headline: '100% Venue-Owned ($0/TV)',
      detail: 'Unlimited TVs included; promote your own drink specials and local sponsors.',
    },
    challonge: {
      status: 'miss',
      headline: '3rd-Party Ad Spam',
      detail: 'Free tier plasters external betting/programmatic ads on your bar TVs.',
    },
    digitalPool: {
      status: 'partial',
      headline: 'Platform Branding',
      detail: 'Promotes external software brand instead of your bar\'s food & drink specials.',
    },
    paperCharts: {
      status: 'partial',
      headline: 'Zero Digital Signage',
      detail: 'Overhead TVs sit idle instead of driving high-margin beverage sales.',
    },
  },
]

/**
 * Commercial pricing tier card definition mirroring `docs/vault/06 - Pricing & Monetization/Revenue Model.md`.
 * Uses precision cost-anchored pricing (never ending in `.99` or `9`).
 */
export interface LandingPricingTier {
  /** Unique tier ID */
  id: string
  /** Tier display title */
  name: string
  /** Badge pill text */
  badge: string
  /** Primary cost-anchored price label (e.g. '$0', '$18', '$24', '$42', '$385') */
  priceLabel: string
  /** Billing cadence description (e.g. 'Free Forever', 'per weekend event', '/ month') */
  cadenceLabel: string
  /** Optional secondary billing note (e.g. 'or $185 / yr • ~$1.12/player') */
  subPriceNote: string
  /** Target audience persona */
  audience: string
  /** Accent color token */
  accentColor: LandingAccentColor
  /** True for the highlighted anchor tier */
  isFeatured?: boolean
  /** Core included capabilities (4 concise bullets) */
  highlights: string[]
  /** Action identifier for the tier CTA button */
  ctaLabel: string
  /** Action type */
  ctaAction: 'create-tournament' | 'open-league' | 'scroll-compare'
}

/**
 * The 3 Anti-Subscription Pledges from `Revenue Model.md`.
 */
export interface LandingPricingPledge {
  id: string
  title: string
  detail: string
}

/**
 * Objection-killing FAQ item for the progressive-disclosure FAQ drawer.
 */
export interface LandingFaqItem {
  id: string
  question: string
  categoryTag: string
  answer: string
  highlightNote: string
}

export const LANDING_PRICING_PLEDGES: LandingPricingPledge[] = [
  {
    id: 'pledge-no-hostage',
    title: 'Never Hostage a Bracket Mid-Match',
    detail:
      'Cloud apps lock your bracket when a free player limit is hit while 40 players wait. TableRun never interrupts a live tournament.',
  },
  {
    id: 'pledge-no-ads',
    title: 'Zero 3rd-Party Ads on Your TVs',
    detail:
      'Your overhead Bar TVs belong to your venue—promote your own draft specials, food menu, and local neighborhood sponsors.',
  },
  {
    id: 'pledge-precision',
    title: 'Cost-Anchored Pricing (No .99 Gimmicks)',
    detail:
      'Every tier is anchored to real per-table and hardware BOM math ($18, $24, $42, $185, $385)—never retail .99 impulse tricks.',
  },
]

export const LANDING_PRICING_TIERS: LandingPricingTier[] = [
  {
    id: 'tier-community',
    name: 'Community & Bar Starter',
    badge: 'FREE FOREVER',
    priceLabel: '$0',
    cadenceLabel: 'up to 16 players',
    subPriceNote: 'Or $18 Weekend Event Pass (128+ players)',
    audience: 'Casual tavern nights, small bar brackets & traveling TDs testing the room.',
    accentColor: 'cyan',
    highlights: [
      'Single & True Double Elimination (up to 16 players free)',
      '100% Offline PWA persistence via local IndexedDB',
      'Mobile Player QR Portal (#player) & 30s Shot Clock',
      '$18 Weekend Pass unlocks 128+ players, Chops & Calcutta',
    ],
    ctaLabel: 'Start Free Bracket',
    ctaAction: 'create-tournament',
  },
  {
    id: 'tier-director',
    name: 'Independent TD Pro',
    badge: 'TRAVELING DIRECTORS',
    priceLabel: '$24',
    cadenceLabel: '/ month',
    subPriceNote: 'Or $14 / team / season for League Operators',
    audience: 'Traveling Tournament Directors & grassroots league secretaries running multiple bars.',
    accentColor: 'emerald',
    highlights: [
      'Unlimited field sizes (up to 128+ players) & tables',
      'Continuous Auto-Assign Table Dock & Quick-View steppers',
      'Full $1/$5/$10 Bill Rounding, 62/38 Hot-Seat Chops & Calcutta',
      'Fullscreen 1080p/4K Bar TV Kiosk (#display) with 6-digit pairing',
    ],
    ctaLabel: 'Launch Director Workspace',
    ctaAction: 'create-tournament',
  },
  {
    id: 'tier-commercial',
    name: 'Commercial Room & League',
    badge: 'MOST POPULAR FOR VENUES',
    priceLabel: '$42',
    cadenceLabel: '/ month',
    subPriceNote: 'Or $185 / year • $68/mo for 8–24 Table Centers',
    audience: 'Pool halls, sports bars & taverns running weekly brackets and multi-week leagues.',
    accentColor: 'amber',
    isFeatured: true,
    highlights: [
      'Full Multi-Format League Suite (3v3, 5v5, Scotch Doubles)',
      'Dual-Captain mobile scorecards & All-Cash Dues Ledger',
      'Permanent Venue Vanity Slug (?channel=your-bar) & QR Coasters',
      '3D Bar TV Sponsor Marquee to monetize local neighborhood ads',
    ],
    ctaLabel: 'Explore Venue & League Suite',
    ctaAction: 'open-league',
  },
  {
    id: 'tier-turnkey-kit',
    name: 'Turnkey Venue Hardware Kit',
    badge: 'PLUG & PLAY HARDWARE',
    priceLabel: '$385',
    cadenceLabel: 'one-time kit',
    subPriceNote: 'Includes Perpetual Offline Venue License ($320 value)',
    audience: 'Premier pool rooms & bars wanting zero-setup HDMI scoreboard hardware out of the box.',
    accentColor: 'purple',
    highlights: [
      'Pre-configured 4K HDMI Streaming Stick (plug straight into Bar TV)',
      '10 Heavy-Duty Acrylic QR Table Stands & 4" Coaster Pack',
      'Perpetual lifetime offline venue token with zero monthly SaaS fee',
      'Cold-boot kiosk lockdown boots straight to your live scoreboard',
    ],
    ctaLabel: 'Compare Venue Capabilities',
    ctaAction: 'scroll-compare',
  },
]

export const LANDING_FAQ_ITEMS: LandingFaqItem[] = [
  {
    id: 'faq-wifi',
    question: 'What happens if our basement pool room loses Wi-Fi mid-tournament?',
    categoryTag: 'OFFLINE RESILIENCE',
    answer:
      'Your tournament never skips a beat. TableRun stores 100% of bracket trees, rack scores, table assignments, and payout ledgers locally inside your device browser (IndexedDB via Dexie.js).',
    highlightNote:
      'You can unplug the venue router mid-finals and continue scoring, auto-assigning tables, and calculating payouts with zero data loss.',
  },
  {
    id: 'faq-players',
    question: 'Do players need to download an app or create an account and password?',
    categoryTag: 'ZERO PLAYER FRICTION',
    answer:
      'Never. Players simply point their phone camera at a table-tent or beer-coaster QR code. The read-only #player portal opens instantly in mobile Safari or Chrome.',
    highlightNote:
      'When their match is called to a table, their phone vibrates every 2.2 seconds until they tap [ I\'M ON MY WAY (CONFIRM) ].',
  },
  {
    id: 'faq-tv-hardware',
    question: 'What hardware do we need to put the scoreboard on our overhead Bar TVs?',
    categoryTag: 'BAR TV SIGNAGE',
    answer:
      'Any Smart TV web browser, Fire TV Stick, Google TV 4K stick, or HDMI laptop works immediately. Open #display on the TV to reveal a 6-digit pairing code, then enter that code on your director phone or tablet.',
    highlightNote:
      'Want zero setup? Our $385 Turnkey Venue Hardware Kit ships with a pre-configured 4K HDMI stick and 10 QR table stands.',
  },
  {
    id: 'faq-league-rules',
    question: 'Can we run our own house league rules (BCA, APA, 10-Point Must, or Scotch Doubles)?',
    categoryTag: 'LEAGUE CUSTOMIZATION',
    answer:
      'Yes. The League Night Suite ships with plug-and-play rule kits for 5-Player (25-game matrix), 3-Player Speed (9-game), and Scotch Doubles, plus a Custom Rule Kit Builder.',
    highlightNote:
      'Includes dual-captain mobile sign-off and an All-Cash Dues Ledger for weekly team envelopes and green fees.',
  },
  {
    id: 'faq-ads',
    question: 'Will TableRun ever put third-party banner ads on our venue TVs?',
    categoryTag: 'VENUE OWNERSHIP',
    answer:
      'Never. Unlike free cloud brackets that plaster gambling and programmatic ads across your screens, TableRun gives your venue 100% control of the overhead TV showcase.',
    highlightNote:
      'Sell 4 local neighborhood sponsor slots at $150/mo each to generate $600/mo in passive bar revenue.',
  },
]


