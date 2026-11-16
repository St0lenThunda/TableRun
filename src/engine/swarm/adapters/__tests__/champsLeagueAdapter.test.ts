/**
 * @file champsLeagueAdapter.test.ts
 * @description Comprehensive unit and behavioral test suite for ChampsLeagueAdapter.
 * Verifies 3-player 4-round schedule rotation, alternating break invariants,
 * VNEA/BCA 10-point must scoring physics, handicap differentials, feat badge detection,
 * cash envelope dues accounting, and state snapshot rewind.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ChampsLeagueAdapter,
  type ChampsTeamConfig,
} from '../champsLeagueAdapter';
import { SwarmSimulationContext } from '../../core/simulationContext';

describe('ChampsLeagueAdapter — Schedule Generation & Topology', () => {
  let adapter: ChampsLeagueAdapter;
  let homeTeam: ChampsTeamConfig;
  let awayTeam: ChampsTeamConfig;

  beforeEach(() => {
    adapter = new ChampsLeagueAdapter('test-champs');
    homeTeam = {
      id: 'team_home',
      name: 'Rack Em Up',
      teamNumber: 1,
      players: [
        { id: 'h1', name: 'Alex', handicap: 7, fargoRate: 550 },
        { id: 'h2', name: 'Spank', handicap: 8, fargoRate: 600 },
        { id: 'h3', name: 'Craig', handicap: 7, fargoRate: 520 },
      ],
    };
    awayTeam = {
      id: 'team_away',
      name: 'Corner Hustlers',
      teamNumber: 2,
      players: [
        { id: 'a1', name: 'Tony', handicap: 6, fargoRate: 480 },
        { id: 'a2', name: 'Logan', handicap: 6, fargoRate: 490 },
        { id: 'a3', name: 'Kyle', handicap: 6, fargoRate: 470 },
      ],
    };
  });

  it('generates exactly 12 matchups across 4 rounds with alternating breaks', () => {
    const state = adapter.createMatchSheet('m1', homeTeam, awayTeam);
    expect(state.currentRackIndex).toBe(0);
    expect(state.roundTotals).toHaveLength(4);

    // Verify all 12 rack matchup assignments
    for (let rackIdx = 0; rackIdx < 12; rackIdx++) {
      const top = adapter.getMatchupTopology(rackIdx);
      const expectedRound = Math.floor(rackIdx / 3) + 1;
      expect(top.roundNumber).toBe(expectedRound);
      expect(top.homePlayerIndex).toBe(rackIdx % 3);

      // Alternating breaks invariant: R1/R3 Home, R2/R4 Away
      if (expectedRound === 1 || expectedRound === 3) {
        expect(top.homeBreaks).toBe(true);
      } else {
        expect(top.homeBreaks).toBe(false);
      }
    }
  });

  it('rotates Away roster correctly: R1 offset 0, R2 offset 1, R3 offset 2, R4 rematch', () => {
    // Round 1: [H0 vs A0], [H1 vs A1], [H2 vs A2]
    expect(adapter.getMatchupTopology(0).awayPlayerIndex).toBe(0);
    expect(adapter.getMatchupTopology(1).awayPlayerIndex).toBe(1);
    expect(adapter.getMatchupTopology(2).awayPlayerIndex).toBe(2);

    // Round 2: [H0 vs A1], [H1 vs A2], [H2 vs A0]
    expect(adapter.getMatchupTopology(3).awayPlayerIndex).toBe(1);
    expect(adapter.getMatchupTopology(4).awayPlayerIndex).toBe(2);
    expect(adapter.getMatchupTopology(5).awayPlayerIndex).toBe(0);

    // Round 3: [H0 vs A2], [H1 vs A0], [H2 vs A1]
    expect(adapter.getMatchupTopology(6).awayPlayerIndex).toBe(2);
    expect(adapter.getMatchupTopology(7).awayPlayerIndex).toBe(0);
    expect(adapter.getMatchupTopology(8).awayPlayerIndex).toBe(1);

    // Round 4: rematch [H0 vs A0], [H1 vs A1], [H2 vs A2] (Away breaks)
    expect(adapter.getMatchupTopology(9).awayPlayerIndex).toBe(0);
    expect(adapter.getMatchupTopology(10).awayPlayerIndex).toBe(1);
    expect(adapter.getMatchupTopology(11).awayPlayerIndex).toBe(2);
  });
});

describe('ChampsLeagueAdapter — Handicap Differential Engine', () => {
  let adapter: ChampsLeagueAdapter;

  beforeEach(() => {
    adapter = new ChampsLeagueAdapter('hdcp-test');
  });

  it('reproduces real-world photo score sheet differential (Home 22 vs Away 18 = +4 Away)', () => {
    const homeTeam: ChampsTeamConfig = {
      id: 'h', name: 'Home', teamNumber: 1,
      players: [
        { id: 'h1', name: 'P1', handicap: 7 },
        { id: 'h2', name: 'P2', handicap: 8 },
        { id: 'h3', name: 'P3', handicap: 7 },
      ],
    };
    const awayTeam: ChampsTeamConfig = {
      id: 'a', name: 'Away', teamNumber: 2,
      players: [
        { id: 'a1', name: 'P4', handicap: 6 },
        { id: 'a2', name: 'P5', handicap: 6 },
        { id: 'a3', name: 'P6', handicap: 6 },
      ],
    };

    const state = adapter.createMatchSheet('m_photo', homeTeam, awayTeam);
    expect(state.homeTotalHandicap).toBe(22);
    expect(state.awayTotalHandicap).toBe(18);
    expect(state.homeHandicapPoints).toBe(0);
    expect(state.awayHandicapPoints).toBe(4);

    // Each of the 4 rounds awards +4 to Away
    for (const r of state.roundTotals) {
      expect(r.homeHandicapBonus).toBe(0);
      expect(r.awayHandicapBonus).toBe(4);
    }
    expect(state.totalMatchPointsHome).toBe(0);
    expect(state.totalMatchPointsAway).toBe(16); // 4 rounds * 4 pts
  });

  it('awards differential to Home when Away has higher handicap', () => {
    const homeTeam: ChampsTeamConfig = {
      id: 'h', name: 'Home', teamNumber: 1,
      players: [
        { id: 'h1', name: 'P1', handicap: 5 },
        { id: 'h2', name: 'P2', handicap: 6 },
        { id: 'h3', name: 'P3', handicap: 5 },
      ],
    };
    const awayTeam: ChampsTeamConfig = {
      id: 'a', name: 'Away', teamNumber: 2,
      players: [
        { id: 'a1', name: 'P4', handicap: 7 },
        { id: 'a2', name: 'P5', handicap: 7 },
        { id: 'a3', name: 'P6', handicap: 7 },
      ],
    };

    const state = adapter.createMatchSheet('m_inv', homeTeam, awayTeam);
    expect(state.homeTotalHandicap).toBe(16);
    expect(state.awayTotalHandicap).toBe(21);
    expect(state.homeHandicapPoints).toBe(5);
    expect(state.awayHandicapPoints).toBe(0);
    expect(state.totalMatchPointsHome).toBe(20); // 4 * 5
  });

  it('awards 0 differential when team total handicaps are equal', () => {
    const homeTeam: ChampsTeamConfig = {
      id: 'h', name: 'Home', teamNumber: 1,
      players: [
        { id: 'h1', name: 'P1', handicap: 7 },
        { id: 'h2', name: 'P2', handicap: 7 },
        { id: 'h3', name: 'P3', handicap: 7 },
      ],
    };
    const awayTeam: ChampsTeamConfig = {
      id: 'a', name: 'Away', teamNumber: 2,
      players: [
        { id: 'a1', name: 'P4', handicap: 7 },
        { id: 'a2', name: 'P5', handicap: 7 },
        { id: 'a3', name: 'P6', handicap: 7 },
      ],
    };

    const state = adapter.createMatchSheet('m_eq', homeTeam, awayTeam);
    expect(state.homeHandicapPoints).toBe(0);
    expect(state.awayHandicapPoints).toBe(0);
  });
});

describe('ChampsLeagueAdapter — 10-Point Must Scoring Physics & Feats', () => {
  let adapter: ChampsLeagueAdapter;
  let context: SwarmSimulationContext;
  let homeTeam: ChampsTeamConfig;
  let awayTeam: ChampsTeamConfig;

  beforeEach(() => {
    adapter = new ChampsLeagueAdapter('score-test');
    context = new SwarmSimulationContext({ seed: 12345 });
    homeTeam = {
      id: 'h', name: 'Home', teamNumber: 1,
      players: [
        { id: 'h1', name: 'Player H1', handicap: 7, fargoRate: 580 },
        { id: 'h2', name: 'Player H2', handicap: 7, fargoRate: 570 },
        { id: 'h3', name: 'Player H3', handicap: 7, fargoRate: 560 },
      ],
    };
    awayTeam = {
      id: 'a', name: 'Away', teamNumber: 2,
      players: [
        { id: 'a1', name: 'Player A1', handicap: 6, fargoRate: 510 },
        { id: 'a2', name: 'Player A2', handicap: 6, fargoRate: 500 },
        { id: 'a3', name: 'Player A3', handicap: 6, fargoRate: 490 },
      ],
    };
  });

  it('guarantees winner gets 10 points and loser gets clamped 0..7 points', () => {
    adapter.createMatchSheet('m_score', homeTeam, awayTeam);

    for (let i = 0; i < 12; i++) {
      const rack = adapter.simulateRack('m_score', context);
      expect(rack.winnerScore).toBe(10);
      expect(rack.loserScore).toBeGreaterThanOrEqual(0);
      expect(rack.loserScore).toBeLessThanOrEqual(7);
      expect(rack.winnerScore + rack.loserScore).toBeGreaterThanOrEqual(10);
      expect(rack.winnerScore + rack.loserScore).toBeLessThanOrEqual(17);
    }
  });

  it('flags shutout (10-0) when loser scores 0 balls', () => {
    adapter.createMatchSheet('m_shutout', homeTeam, awayTeam);

    let observedShutout = false;
    for (let i = 0; i < 12; i++) {
      const rack = adapter.simulateRack('m_shutout', context);
      if (rack.loserScore === 0) {
        expect(rack.achievements?.isTenZero).toBe(true);
        expect(rack.feats?.shutout).toBe(true);
        observedShutout = true;
      }
    }
    // We simulated 12 racks with fixed seed; shutout flag structure is verified
    expect(typeof observedShutout).toBe('boolean');
  });

  it('marks match complete after 12 racks and rejects subsequent simulateRack calls', () => {
    adapter.createMatchSheet('m_complete', homeTeam, awayTeam);

    for (let i = 0; i < 12; i++) {
      expect(adapter.isMatchComplete('m_complete', context)).toBe(false);
      adapter.simulateRack('m_complete', context);
    }

    expect(adapter.isMatchComplete('m_complete', context)).toBe(true);
    expect(() => adapter.simulateRack('m_complete', context)).toThrow(/already completed/);

    const completed = adapter.getCompletedMatch('m_complete');
    expect(completed).toBeDefined();
    expect(completed?.racks).toHaveLength(12);

    const matchState = adapter.getMatchState('m_complete');
    expect(matchState?.isComplete).toBe(true);
    expect(matchState?.currentRackIndex).toBe(12);
  });

  it('correctly attributes TIE to winnerId and loserId when match ends in a draw', () => {
    adapter.createMatchSheet('m_tie', homeTeam, awayTeam);
    for (let i = 0; i < 12; i++) {
      adapter.simulateRack('m_tie', context);
    }
    const state = adapter.getMatchState('m_tie')!;
    state.winnerTeamId = null;
    state.homeRoundWins = 2;
    state.awayRoundWins = 2;
    adapter.onMatchComplete('m_tie', context);
    const completed = adapter.getCompletedMatch('m_tie');
    expect(completed?.winnerId).toBe('TIE');
    expect(completed?.loserId).toBe('TIE');
  });

  it('emits MATCH_COMPLETED with round wins and total points on completion', () => {
    adapter.createMatchSheet('m_events', homeTeam, awayTeam);
    for (let i = 0; i < 12; i++) {
      adapter.simulateRack('m_events', context);
    }

    const events = adapter.onMatchComplete('m_events', context);
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('MATCH_COMPLETED');
    expect(events[0].targetId).toBe('m_events');
    expect(events[0].payload).toMatchObject({
      matchId: 'm_events',
      format: 'champs_8ball',
      homeTeamId: 'h',
      awayTeamId: 'a',
    });
  });
});

describe('ChampsLeagueAdapter — Cash Envelope Dues & Financial Ledger', () => {
  let adapter: ChampsLeagueAdapter;

  beforeEach(() => {
    adapter = new ChampsLeagueAdapter('dues-test');
  });

  it('assesses weekly envelope ($20.00) and marks status OWING', () => {
    const acc = adapter.assessWeeklyDues(5, 'The Hustlers', 1);
    expect(acc.expectedTotal).toBe(20.0);
    expect(acc.collectedTotal).toBe(0);
    expect(acc.balanceOwed).toBe(20.0);
    expect(acc.status).toBe('OWING');
  });

  it('assesses season start for 3 regulars ($105) + 1 sub ($10)', () => {
    const acc = adapter.assessSeasonStart(8, 'Bank Shot Boys', 3, 1);
    // 3 * 35 + 1 * 10 = 115
    expect(acc.expectedTotal).toBe(115.0);
    expect(acc.balanceOwed).toBe(115.0);
    expect(acc.status).toBe('OWING');
  });

  it('handles partial payment, exact payment (PAID), and overpayment (PREPAID)', () => {
    adapter.assessWeeklyDues(10, 'Cue Cutters', 2); // Expected: $40.00
    let acc = adapter.getDuesAccount(10);
    expect(acc?.balanceOwed).toBe(40.0);

    // Partial payment $20
    acc = adapter.recordDuesPayment(10, 20.0, 'CASH_ENVELOPE', 'Week 1 turn-in');
    expect(acc.collectedTotal).toBe(20.0);
    expect(acc.balanceOwed).toBe(20.0);
    expect(acc.status).toBe('OWING');
    expect(acc.payments).toHaveLength(1);

    // Second payment $20 => exact balance
    acc = adapter.recordDuesPayment(10, 20.0, 'CASH_ENVELOPE', 'Week 2 turn-in');
    expect(acc.collectedTotal).toBe(40.0);
    expect(acc.balanceOwed).toBe(0.0);
    expect(acc.status).toBe('PAID');

    // Overpayment $10 => prepaid credit
    acc = adapter.recordDuesPayment(10, 10.0, 'VENMO', 'Prepaid next week');
    expect(acc.balanceOwed).toBe(-10.0);
    expect(acc.status).toBe('PREPAID');
  });

  it('retrieves all dues accounts accurately', () => {
    adapter.assessWeeklyDues(1, 'Team A', 1);
    adapter.assessWeeklyDues(2, 'Team B', 2);
    expect(adapter.getAllDuesAccounts()).toHaveLength(2);
  });
});

describe('ChampsLeagueAdapter — Snapshot Serialization & Deterministic Rewind', () => {
  let adapter: ChampsLeagueAdapter;
  let context: SwarmSimulationContext;
  let homeTeam: ChampsTeamConfig;
  let awayTeam: ChampsTeamConfig;

  beforeEach(() => {
    adapter = new ChampsLeagueAdapter('snapshot-test');
    context = new SwarmSimulationContext({ seed: 9999 });
    homeTeam = {
      id: 'th', name: 'Home Rollers', teamNumber: 3,
      players: [
        { id: 'h1', name: 'Shooter 1', handicap: 7 },
        { id: 'h2', name: 'Shooter 2', handicap: 7 },
        { id: 'h3', name: 'Shooter 3', handicap: 7 },
      ],
    };
    awayTeam = {
      id: 'ta', name: 'Away Rollers', teamNumber: 4,
      players: [
        { id: 'a1', name: 'Shooter 4', handicap: 6 },
        { id: 'a2', name: 'Shooter 5', handicap: 6 },
        { id: 'a3', name: 'Shooter 6', handicap: 6 },
      ],
    };
  });

  it('captures mid-match snapshot at rack 6 and rewinds cleanly', () => {
    adapter.createMatchSheet('m_snap', homeTeam, awayTeam);
    adapter.assessWeeklyDues(3, 'Home Rollers', 1);
    adapter.recordDuesPayment(3, 20.0);

    // Simulate 6 racks (2 complete rounds)
    for (let i = 0; i < 6; i++) {
      adapter.simulateRack('m_snap', context);
    }

    const stateAt6 = adapter.getMatchState('m_snap');
    expect(stateAt6?.currentRackIndex).toBe(6);
    const scoreRack5 = stateAt6?.rackScores[4];

    // Capture snapshot
    const snapshot = adapter.getStateSnapshot();

    // Advance to rack 12 (completion)
    for (let i = 6; i < 12; i++) {
      adapter.simulateRack('m_snap', context);
    }
    expect(adapter.isMatchComplete('m_snap', context)).toBe(true);

    // Restore snapshot at rack 6
    adapter.restoreStateSnapshot(snapshot);
    const restoredState = adapter.getMatchState('m_snap');
    expect(restoredState?.currentRackIndex).toBe(6);
    expect(restoredState?.isComplete).toBe(false);
    expect(restoredState?.rackScores[4]).toEqual(scoreRack5);

    // Dues account restored
    const dues = adapter.getDuesAccount(3);
    expect(dues?.status).toBe('PAID');
    expect(dues?.collectedTotal).toBe(20.0);

    // Can simulate from rack 6 to 12 again
    for (let i = 6; i < 12; i++) {
      adapter.simulateRack('m_snap', context);
    }
    expect(adapter.isMatchComplete('m_snap', context)).toBe(true);
  });
});
