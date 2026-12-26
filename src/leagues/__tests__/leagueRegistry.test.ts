/**
 * @file leagueRegistry.test.ts
 * @description Unit tests for the pluggable LeagueRuleKit registry and Champ's North preset.
 *
 * Mocked Dependencies: None (pure in-memory registry).
 * Key Fixtures: Built-in cue-sports kits and a synthetic pub Darts 501 League kit.
 * Verified Invariants:
 * - Pre-registration of all 4 built-in LeagueRuleKit definitions.
 * - Runtime registration and lookup of third-party sport league kits.
 * - Clean isolation of the optional CHAMPS_NORTH_PRESET bundle.
 */

import { describe, it, expect } from 'vitest';
import {
  listLeagueKits,
  getLeagueKit,
  registerLeagueKit,
  hasLeagueKit,
  CHAMPS_NORTH_PRESET,
  type LeagueRuleKit,
} from '../index';

describe('LeagueRuleKit Registry & Presets', () => {
  it('pre-registers all 4 built-in league rule kits', () => {
    const kits = listLeagueKits();
    expect(kits.length).toBeGreaterThanOrEqual(4);
    expect(hasLeagueKit('champs-8ball-10pt')).toBe(true);
    expect(hasLeagueKit('bca-8ball-standard')).toBe(true);
    expect(hasLeagueKit('apa-8ball-points')).toBe(true);
    expect(hasLeagueKit('custom-league')).toBe(true);
  });

  it('registers a custom plug-and-play league kit (e.g. Darts 501 League)', () => {
    const dartsKit: LeagueRuleKit = {
      id: 'darts-501-pub-league',
      name: 'Pub Darts 501 League',
      shortLabel: '501 Darts',
      sportId: 'darts',
      discipline: '501',
      version: '1.0.0',
      description: 'Best-of-3 legs 501 straight-in double-out pub league.',
      roundsPerMatch: 4,
      playersPerLineup: 4,
      scoringModel: 'WIN_LOSS',
      handicapFormula: 'FLAT_SCRATCH',
      defaultSeasonWeeks: 12,
      tableRange: { min: 2, max: 6 },
      enforceByeNoTable: true,
      financials: {
        cashOnly: true,
        weeklyTeamFee: 20,
        playerStartFee: 20,
        subFirstPlayFee: 5,
        tableFee: 0,
      },
    };

    registerLeagueKit(dartsKit);
    expect(hasLeagueKit('darts-501-pub-league')).toBe(true);
    expect(getLeagueKit('darts-501-pub-league').sportId).toBe('darts');
  });

  it('exposes the optional Champ\'s North preset bundle cleanly', () => {
    expect(CHAMPS_NORTH_PRESET.kitId).toBe('champs-8ball-10pt');
    expect(CHAMPS_NORTH_PRESET.defaultChannel).toBe('champs-billiards-8ball');
    expect(Object.keys(CHAMPS_NORTH_PRESET.teamDirectory)).toHaveLength(7);
  });
});
