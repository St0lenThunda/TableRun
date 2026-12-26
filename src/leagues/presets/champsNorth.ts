/**
 * @file champsNorth.ts
 * @description Optional Champ's North Sanctuary league preset bundle.
 * Isolates Champ's specific 7-team directory and 14-week schedule metadata from core engine code.
 */

import type { LeaguePresetBundle } from '../types';
import { CHAMPS_TEAM_DIRECTORY, getChampsSeasonSchedule } from '../../packages/champs-league/engine/champsScheduleEngine';

export const CHAMPS_NORTH_PRESET: LeaguePresetBundle = {
  id: 'champs-north-thursday-8ball',
  name: "Champ's 8-Ball Thursday League",
  kitId: 'champs-8ball-10pt',
  defaultChannel: 'champs-billiards-8ball',
  teamDirectory: { ...CHAMPS_TEAM_DIRECTORY },
  seasonWeeks: 14,
};

export { getChampsSeasonSchedule as loadChampsNorthSchedule };
