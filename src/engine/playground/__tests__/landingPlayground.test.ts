import { describe, it, expect } from 'vitest'
import {
  PLAYGROUND_MODES,
  PLAYGROUND_MATCH_QUEUE,
  isMatchAtRaceTarget,
  getNextQueueIndex,
  buildPlaygroundPayoutSnapshot,
  createInitialMiniLeagueGames,
  cycleMiniLeagueOutcome,
  computeMiniLeagueStandings,
  calculateVenueRoiSnapshot,
} from '../landingPlayground'

describe('Landing Interactive Playground Engine (Option 5)', () => {
  it('defines all 5 interactive playground modes including Bar Owner ROI', () => {
    expect(PLAYGROUND_MODES.map((m) => m.id)).toEqual([
      'bracket',
      'payouts',
      'pager',
      'league',
      'roi',
    ])
  })

  it('detects race target completion and rotates the auto-assign match queue', () => {
    expect(isMatchAtRaceTarget(4, 3, 5)).toBe(false)
    expect(isMatchAtRaceTarget(5, 3, 5)).toBe(true)
    expect(isMatchAtRaceTarget(3, 5, 5)).toBe(true)

    expect(getNextQueueIndex(0)).toBe(1)
    expect(getNextQueueIndex(PLAYGROUND_MATCH_QUEUE.length - 1)).toBe(0)
  })

  it('computes $5-rounded prize purses and 62/38 Hot-Seat chop math accurately', () => {
    // 16 players * $30 = $480 gross + $100 added - (16 * $5 = $80 green fees) = $500 net purse
    const snap = buildPlaygroundPayoutSnapshot(16, 30, 100, 5)
    expect(snap.netPrizePurse).toBe(500)
    expect(snap.greenFeeTotal).toBe(80)
    expect(snap.tiers.length).toBe(4)

    // Sum of all rounded tiers equals net purse
    const tierSum = snap.tiers.reduce((acc, t) => acc + t.payoutPerPlayer, 0)
    expect(tierSum).toBe(500)

    // Hot-Seat chop awards more to the undefeated finalist than the 1-loss challenger
    expect(snap.hotSeatWinnersAmount).toBeGreaterThan(snap.hotSeatLosersAmount)
    expect(snap.hotSeatWinnersAmount + snap.hotSeatLosersAmount).toBe(
      snap.tiers[0]!.payoutPerPlayer + snap.tiers[1]!.payoutPerPlayer
    )
  })

  it('cycles league rack outcomes and computes 10-Point Must standings', () => {
    expect(cycleMiniLeagueOutcome('HOME')).toBe('AWAY')
    expect(cycleMiniLeagueOutcome('AWAY')).toBe('HOME_ERO')
    expect(cycleMiniLeagueOutcome('HOME_ERO')).toBe('HOME')

    const games = createInitialMiniLeagueGames()
    const summary = computeMiniLeagueStandings(games)
    expect(summary.homeRacks).toBe(3)
    expect(summary.awayRacks).toBe(1)
    expect(summary.eroCount).toBe(1)
    expect(summary.homeTenPointScore).toBeGreaterThan(summary.awayTenPointScore)
  })

  it('computes Bar Owner Tournament ROI & Dwell-Time projections accurately', () => {
    // 24 players + 8 spectators = 32 patrons; $6 avg drink; 4 TV sponsors
    const roi = calculateVenueRoiSnapshot(24, 6, 4)
    expect(roi.totalPatrons).toBe(32)
    expect(roi.beverageRing).toBe(614)
    expect(roi.kitchenRing).toBe(182)
    expect(roi.tableGreenFeeRevenue).toBe(120)
    expect(roi.weeklySponsorRevenue).toBe(150)
    expect(roi.perNightTotalLift).toBe(1066)
    expect(roi.monthlyTotalLift).toBe(4264)
    expect(roi.annualTotalLift).toBe(53300)
  })
})

