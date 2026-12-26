/**
 * @file builtInKits.ts
 * @description Built-in plug-and-play LeagueRuleKit definitions.
 * Champ's 8-Ball 10-Point Must is Kit #1 alongside BCA, APA, and Custom templates.
 */

import type { LeagueRuleKit } from '../types';
import { t as defaultTranslate, type MessageKey } from '../../i18n';

export const CHAMPS_8BALL_10PT_KIT: LeagueRuleKit = {
  id: 'champs-8ball-10pt',
  name: "Champ's 8-Ball (10-Point Must)",
  shortLabel: '10-Pt Must',
  sportId: 'billiards',
  discipline: '8-BALL',
  version: '1.0.0',
  description: '4-round 3v3 team format using 10-point must scoring, cumulative handicap differential, and all-cash weekly envelopes.',
  roundsPerMatch: 4,
  playersPerLineup: 3,
  scoringModel: '10_POINT_MUST',
  handicapFormula: 'TEAM_CUMULATIVE_DIFF',
  defaultSeasonWeeks: 14,
  tableRange: { min: 3, max: 8 },
  enforceByeNoTable: true,
  financials: {
    cashOnly: true,
    weeklyTeamFee: 20,
    playerStartFee: 35,
    subFirstPlayFee: 10,
    tableFee: 5,
  },
};

export const BCA_8BALL_STANDARD_KIT: LeagueRuleKit = {
  id: 'bca-8ball-standard',
  name: 'BCA 8-Ball (4-Player Team)',
  shortLabel: 'BCA 8-Ball',
  sportId: 'billiards',
  discipline: '8-BALL',
  version: '1.0.0',
  description: '4-round 4v4 BCA-style team match with 10-point ball scoring and team handicap differential.',
  roundsPerMatch: 4,
  playersPerLineup: 4,
  scoringModel: '10_POINT_MUST',
  handicapFormula: 'TEAM_CUMULATIVE_DIFF',
  defaultSeasonWeeks: 16,
  tableRange: { min: 2, max: 8 },
  enforceByeNoTable: true,
  financials: {
    cashOnly: true,
    weeklyTeamFee: 40,
    playerStartFee: 25,
    subFirstPlayFee: 10,
    tableFee: 10,
  },
};

export const APA_8BALL_POINTS_KIT: LeagueRuleKit = {
  id: 'apa-8ball-points',
  name: 'APA-Style 8-Ball (5-Match Race)',
  shortLabel: '5-Match Race',
  sportId: 'billiards',
  discipline: '8-BALL',
  version: '1.0.0',
  description: '5 individual skill-level races per night with per-rack race charts and team match points.',
  roundsPerMatch: 5,
  playersPerLineup: 5,
  scoringModel: 'RACE_POINTS',
  handicapFormula: 'PER_RACK_RACE',
  defaultSeasonWeeks: 16,
  tableRange: { min: 2, max: 8 },
  enforceByeNoTable: true,
  financials: {
    cashOnly: true,
    weeklyTeamFee: 45,
    playerStartFee: 30,
    subFirstPlayFee: 10,
    tableFee: 10,
  },
};

export const CUSTOM_LEAGUE_KIT: LeagueRuleKit = {
  id: 'custom-league',
  name: 'Custom Venue League',
  shortLabel: 'Custom',
  sportId: 'billiards',
  discipline: '8-BALL',
  version: '1.0.0',
  description: 'Flexible in-house bar league template with flat scratch or custom round/table counts.',
  roundsPerMatch: 3,
  playersPerLineup: 3,
  scoringModel: 'WIN_LOSS',
  handicapFormula: 'FLAT_SCRATCH',
  defaultSeasonWeeks: 10,
  tableRange: { min: 2, max: 8 },
  enforceByeNoTable: true,
  financials: {
    cashOnly: true,
    weeklyTeamFee: 20,
    playerStartFee: 20,
    subFirstPlayFee: 5,
    tableFee: 5,
  },
};

export const BUILT_IN_LEAGUE_KITS: LeagueRuleKit[] = [
  CHAMPS_8BALL_10PT_KIT,
  BCA_8BALL_STANDARD_KIT,
  APA_8BALL_POINTS_KIT,
  CUSTOM_LEAGUE_KIT,
];

const KIT_KEY_MAP = {
  'champs-8ball-10pt': 'champs8ball10pt',
  'bca-8ball-standard': 'bca8ballStandard',
  'apa-8ball-points': 'apa8ballPoints',
  'custom-league': 'customLeague',
} as const;

/**
 * Returns a localized copy of a built-in LeagueRuleKit using `league.kits.*` keys.
 *
 * @param kit - Source LeagueRuleKit definition
 * @param translate - Optional translation function
 * @returns LeagueRuleKit with localized `name`, `shortLabel`, and `description`
 */
export function getLocalizedLeagueKit(
  kit: LeagueRuleKit,
  translate: (key: MessageKey) => string = defaultTranslate,
): LeagueRuleKit {
  const key = KIT_KEY_MAP[kit.id as keyof typeof KIT_KEY_MAP];
  if (!key) return kit;
  return {
    ...kit,
    name: translate(`league.kits.${key}.name` as MessageKey),
    shortLabel: translate(`league.kits.${key}.shortLabel` as MessageKey),
    description: translate(`league.kits.${key}.description` as MessageKey),
  };
}
