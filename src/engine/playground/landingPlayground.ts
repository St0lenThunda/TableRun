/**
 * @file landingPlayground.ts
 * @description Pure TypeScript engine powering the Landing Page Interactive Micro-Playground
 * (Option 5). Keeps 100% of tournament purse rounding, Hot-Seat chop math, auto-assign
 * queue rotation, and League Night 10-Point Must calculations out of Vue `.vue` components.
 */

import { calculatePayoutPurse, calculateChop } from '../payout/payoutCalculator'

/**
 * Identifiers for the 5 interactive playground modes in the hero section.
 */
export type PlaygroundModeId = 'bracket' | 'payouts' | 'pager' | 'league' | 'roi'

/**
 * Metadata for each mode switcher pill at the top of the playground widget.
 */
export interface PlaygroundModeTab {
  id: PlaygroundModeId
  label: string
  shortLabel: string
  badge: string
  accentColor: 'cyan' | 'emerald' | 'amber' | 'purple'
}

/**
 * Represents a queued match in the Live Table & Auto-Assign playground mode.
 */
export interface PlaygroundMatchup {
  id: string
  stageLabel: string
  tableLabel: string
  raceTo: number
  p1Name: string
  p1Initials: string
  p1Sub: string
  p1InitialScore: number
  p2Name: string
  p2Initials: string
  p2Sub: string
  p2InitialScore: number
}

/**
 * Result of computing the Purse & Chop Calculator playground view.
 */
export interface PlaygroundPayoutSnapshot {
  playerCount: number
  entryFee: number
  addedMoney: number
  greenFeeTotal: number
  netPrizePurse: number
  tiers: Array<{
    placeLabel: string
    payoutPerPlayer: number
    percentageLabel: string
  }>
  equalChopEach: number
  hotSeatWinnersAmount: number
  hotSeatLosersAmount: number
}

/**
 * Represents a single game row in the League Night mini-matrix playground.
 */
export type MiniLeagueOutcome = 'HOME' | 'AWAY' | 'HOME_ERO'

export interface MiniLeagueGame {
  gameNumber: number
  homePlayer: string
  homeSkill: number
  awayPlayer: string
  awaySkill: number
  outcome: MiniLeagueOutcome
}

/**
 * Computed team totals for the League Night mini-matrix playground.
 */
export interface MiniLeagueSummary {
  homeRacks: number
  awayRacks: number
  eroCount: number
  homeTenPointScore: number
  awayTenPointScore: number
  leadingTeamLabel: string
}

/**
 * Computed Venue Bar Tab, Table Green Fee, and Local Sponsor ROI snapshot
 * mirroring `Bar Owner Tournament ROI & Dwell Time Calculator.md`.
 */
export interface VenueRoiSnapshot {
  playerCount: number
  spectatorCount: number
  totalPatrons: number
  avgDrinkPrice: number
  sponsorSlots: number
  beverageRing: number
  kitchenRing: number
  tableGreenFeeRevenue: number
  weeklySponsorRevenue: number
  perNightTotalLift: number
  monthlyTotalLift: number
  annualTotalLift: number
}

/**
 * Mode switcher tabs for the Hero Interactive Playground.
 */
export const PLAYGROUND_MODES: PlaygroundModeTab[] = [
  {
    id: 'bracket',
    label: 'Live Table & Auto-Assign',
    shortLabel: 'Auto-Assign',
    badge: 'LIVE TABLE',
    accentColor: 'cyan',
  },
  {
    id: 'payouts',
    label: 'Purse & Chop Calculator',
    shortLabel: 'Purse & Chop',
    badge: '$5 ROUNDED',
    accentColor: 'emerald',
  },
  {
    id: 'pager',
    label: 'Player Haptic Pager',
    shortLabel: 'Haptic Pager',
    badge: '2.2s BUZZ',
    accentColor: 'amber',
  },
  {
    id: 'league',
    label: 'League Night Matrix',
    shortLabel: 'League Matrix',
    badge: 'DUAL CAPTAIN',
    accentColor: 'purple',
  },
  {
    id: 'roi',
    label: 'Bar Tab & Sponsor ROI',
    shortLabel: 'Venue ROI',
    badge: 'BAR OWNERS',
    accentColor: 'emerald',
  },
]

/**
 * Rotating match queue used in Mode 1 (Live Table & Auto-Assign) to demonstrate
 * zero-downtime table liberation and automatic next-match dispatch.
 */
export const PLAYGROUND_MATCH_QUEUE: PlaygroundMatchup[] = [
  {
    id: 'm-1',
    stageLabel: 'Hot-Seat Finals • 9-Ball Open',
    tableLabel: 'Table 1 • Diamond 9ft',
    raceTo: 5,
    p1Name: 'Joshua Filler',
    p1Initials: 'JF',
    p1Sub: 'FargoRate 834 • Undefeated',
    p1InitialScore: 4,
    p2Name: 'Shane Van Boening',
    p2Initials: 'SV',
    p2Sub: 'FargoRate 828 • Undefeated',
    p2InitialScore: 3,
  },
  {
    id: 'm-2',
    stageLabel: 'Losers Semifinal • 9-Ball Open',
    tableLabel: 'Table 1 • Diamond 9ft (Auto-Assigned)',
    raceTo: 5,
    p1Name: 'Jayson Shaw',
    p1Initials: 'JS',
    p1Sub: 'FargoRate 826 • 1-Loss',
    p1InitialScore: 4,
    p2Name: 'Albin Ouschan',
    p2Initials: 'AO',
    p2Sub: 'FargoRate 817 • 1-Loss',
    p2InitialScore: 4,
  },
  {
    id: 'm-3',
    stageLabel: 'Losers Quarterfinal • 9-Ball Open',
    tableLabel: 'Table 1 • Diamond 9ft (Auto-Assigned)',
    raceTo: 5,
    p1Name: 'Fedor Gorst',
    p1Initials: 'FG',
    p1Sub: 'FargoRate 844 • 1-Loss',
    p1InitialScore: 4,
    p2Name: 'Eklent Kaçi',
    p2Initials: 'EK',
    p2Sub: 'FargoRate 831 • 1-Loss',
    p2InitialScore: 2,
  },
]

/**
 * Determines whether either competitor has reached the required race target.
 *
 * @param p1Score - Player 1 rack count
 * @param p2Score - Player 2 rack count
 * @param raceTo - Target racks to win
 * @returns True when one player has reached `raceTo`
 */
export function isMatchAtRaceTarget(
  p1Score: number,
  p2Score: number,
  raceTo: number
): boolean {
  return p1Score >= raceTo || p2Score >= raceTo
}

/**
 * Returns the next match index in the circular auto-assign demonstration queue.
 *
 * @param currentIndex - Current index in `PLAYGROUND_MATCH_QUEUE`
 * @returns Next valid index
 */
export function getNextQueueIndex(currentIndex: number): number {
  return (currentIndex + 1) % PLAYGROUND_MATCH_QUEUE.length
}

/**
 * Computes a complete Purse & Late-Night Chop snapshot using TableRun's production
 * `calculatePayoutPurse` and `calculateChop` engines.
 *
 * @param playerCount - Number of tournament entrants (e.g. 8, 16, 32, 64)
 * @param entryFee - Per-player entry fee in dollars (e.g. 20, 30, 50, 100)
 * @param addedMoney - House/sponsor added cash (defaults to $100)
 * @param greenFeePerPlayer - Venue table green fee per player (defaults to $5)
 * @returns Structured snapshot ready for presentational rendering
 */
export function buildPlaygroundPayoutSnapshot(
  playerCount: number,
  entryFee: number,
  addedMoney: number = 100,
  greenFeePerPlayer: number = 5
): PlaygroundPayoutSnapshot {
  const summary = calculatePayoutPurse(playerCount, {
    entryFee,
    addedMoney,
    venueGreenFeePerPlayer: greenFeePerPlayer,
    adminFeePercentage: 0,
    scheduleType: 'AUTO',
    roundToBill: 5,
  })

  // Top 2 combined pot (1st + 2nd place) is what finalists chop in the finals
  const firstTier = summary.tiers[0]?.payoutPerPlayer ?? 0
  const secondTier = summary.tiers[1]?.payoutPerPlayer ?? 0
  const finalsPot = firstTier + secondTier

  const equalChop = calculateChop(
    finalsPot,
    [
      { playerId: 'p1', playerName: 'Hot-Seat Finalist', bracketLife: 'WINNERS_CHAMP' },
      { playerId: 'p2', playerName: 'One-Loss Finalist', bracketLife: 'LOSERS_CHAMP' },
    ],
    'EQUAL',
    5
  )

  const weightedChop = calculateChop(
    finalsPot,
    [
      { playerId: 'p1', playerName: 'Hot-Seat Finalist', bracketLife: 'WINNERS_CHAMP' },
      { playerId: 'p2', playerName: 'One-Loss Finalist', bracketLife: 'LOSERS_CHAMP' },
    ],
    'POSITION_WEIGHTED',
    5
  )

  return {
    playerCount,
    entryFee,
    addedMoney,
    greenFeeTotal: summary.greenFeeDeductions,
    netPrizePurse: summary.netPrizePurse,
    tiers: summary.tiers.slice(0, 4).map((t) => ({
      placeLabel: t.placeLabel,
      payoutPerPlayer: t.payoutPerPlayer,
      percentageLabel: `${Math.round(t.percentage * 100)}%`,
    })),
    equalChopEach: equalChop.players[0]?.finalAmount ?? 0,
    hotSeatWinnersAmount: weightedChop.players[0]?.finalAmount ?? 0,
    hotSeatLosersAmount: weightedChop.players[1]?.finalAmount ?? 0,
  }
}

/**
 * Initial 4-rack sample for the League Night mini-matrix playground.
 */
export function createInitialMiniLeagueGames(): MiniLeagueGame[] {
  return [
    {
      gameNumber: 1,
      homePlayer: 'M. Dechaine',
      homeSkill: 7,
      awayPlayer: 'B. Thorpe',
      awaySkill: 7,
      outcome: 'HOME_ERO',
    },
    {
      gameNumber: 2,
      homePlayer: 'S. Wilkie',
      homeSkill: 6,
      awayPlayer: 'T. Robles',
      awaySkill: 6,
      outcome: 'AWAY',
    },
    {
      gameNumber: 3,
      homePlayer: 'J.Bergman',
      homeSkill: 7,
      awayPlayer: 'C. Deuel',
      awaySkill: 7,
      outcome: 'HOME',
    },
    {
      gameNumber: 4,
      homePlayer: 'A. Hopkins',
      homeSkill: 6,
      awayPlayer: 'R. Morris',
      awaySkill: 6,
      outcome: 'HOME',
    },
  ]
}

/**
 * Cycles a league rack outcome through HOME -> AWAY -> HOME_ERO when tapped.
 *
 * @param current - Current rack outcome
 * @returns Next rack outcome
 */
export function cycleMiniLeagueOutcome(current: MiniLeagueOutcome): MiniLeagueOutcome {
  if (current === 'HOME') return 'AWAY'
  if (current === 'AWAY') return 'HOME_ERO'
  return 'HOME'
}

/**
 * Computes rack totals, ERO counts, and 10-Point Must match points for the
 * League Night playground preview.
 *
 * @param games - Array of mini league games
 * @returns Computed summary
 */
export function computeMiniLeagueStandings(games: MiniLeagueGame[]): MiniLeagueSummary {
  let homeRacks = 0
  let awayRacks = 0
  let eroCount = 0

  for (const g of games) {
    if (g.outcome === 'HOME') {
      homeRacks++
    } else if (g.outcome === 'HOME_ERO') {
      homeRacks++
      eroCount++
    } else {
      awayRacks++
    }
  }

  // 10-Point Must system: Winning team earns 10 pts, losing team earns proportional pts (or 9-9 tie)
  let homeTenPointScore = 9
  let awayTenPointScore = 9
  let leadingTeamLabel = 'Tied Match (9–9 Pts)'

  if (homeRacks > awayRacks) {
    homeTenPointScore = 10 + eroCount
    awayTenPointScore = Math.max(4, 10 - (homeRacks - awayRacks) * 2)
    leadingTeamLabel = 'Home Leads (Cue Assassins)'
  } else if (awayRacks > homeRacks) {
    awayTenPointScore = 10
    homeTenPointScore = Math.max(4, 10 - (awayRacks - homeRacks) * 2) + eroCount
    leadingTeamLabel = 'Away Leads (Bank Shot Crew)'
  }

  return {
    homeRacks,
    awayRacks,
    eroCount,
    homeTenPointScore,
    awayTenPointScore,
    leadingTeamLabel,
  }
}

/**
 * Computes the Bar Owner Slow-Night Tournament ROI & Dwell-Time revenue projection
 * based on `Bar Owner Tournament ROI & Dwell Time Calculator.md`.
 *
 * Math Invariants:
 * - Total Patrons: `playerCount + Math.round(playerCount / 3)` (accompanying friends/spectators)
 * - Dwell Time: 4 continuous hours (~3.2 drinks per patron over the tournament)
 * - Kitchen Attachment: 40% of total patrons order food at $14 average ticket
 * - Table Green Fees: $5 per registered tournament player
 * - Local TV Sponsor Pro-Rata: Each sponsor slot at $150/mo contributes $37.50/week (rounded to nearest dollar)
 *
 * @param playerCount - Number of tournament players (e.g. 16, 24, 32)
 * @param avgDrinkPrice - Average draft/well drink price in dollars (e.g. 5, 6, 7)
 * @param sponsorSlots - Number of local Bar TV sponsors (e.g. 2, 4, 6)
 * @returns Complete per-night, monthly (4-week), and annual (50-week) venue lift breakdown
 */
export function calculateVenueRoiSnapshot(
  playerCount: number,
  avgDrinkPrice: number = 6,
  sponsorSlots: number = 4
): VenueRoiSnapshot {
  const spectatorCount = Math.round(playerCount / 3)
  const totalPatrons = playerCount + spectatorCount

  // 3.2 drinks per patron over a 4-hour tournament dwell window
  const beverageRing = Math.round(totalPatrons * 3.2 * avgDrinkPrice)

  // 40% food attachment at $14 average kitchen ticket
  const foodOrders = Math.round(totalPatrons * 0.4)
  const kitchenRing = foodOrders * 14

  // $5 per player venue green fee / table coin-op equivalent
  const tableGreenFeeRevenue = playerCount * 5

  // Each sponsor pays $150/mo ($37.50/week pro-rata)
  const weeklySponsorRevenue = Math.round((sponsorSlots * 150) / 4)

  const perNightTotalLift =
    beverageRing + kitchenRing + tableGreenFeeRevenue + weeklySponsorRevenue
  const monthlyTotalLift = perNightTotalLift * 4
  const annualTotalLift = perNightTotalLift * 50

  return {
    playerCount,
    spectatorCount,
    totalPatrons,
    avgDrinkPrice,
    sponsorSlots,
    beverageRing,
    kitchenRing,
    tableGreenFeeRevenue,
    weeklySponsorRevenue,
    perNightTotalLift,
    monthlyTotalLift,
    annualTotalLift,
  }
}


