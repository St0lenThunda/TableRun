/**
 * @file champsPlayerMatchHelpers.ts
 * @description Pure helper functions for computing a teammate's personal 4-round match schedule
 * inside ChampsPlayerMatchView.vue.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { ChampMatchSheet } from '../types';

/**
 * Represents a single scheduled rack assignment for the logged-in player.
 */
export interface PlayerScheduledRackItem {
  /** 1-indexed round number (1..4) */
  roundNumber: number;
  /** 1-indexed rack number within the round (1..3) */
  rackNumber: number;
  /** Opponent player display name */
  opponentName: string;
  /** Opponent numerical handicap */
  opponentHandicap: number;
  /** True when the logged-in player's team breaks in this round */
  iBreak: boolean;
  /** Logged-in player's recorded score or null */
  myScore: number | null;
  /** Opponent's recorded score or null */
  opponentScore: number | null;
  /** True when this rack belongs to the currently active round */
  isCurrentRound: boolean;
}

/**
 * Checks whether a shooter name matches the currently logged-in device player.
 *
 * @param name - Shooter display name from the lineup
 * @param sessionPlayerName - Current device operator name
 * @returns True if the normalized names match
 */
export function isMatchingShooterName(name: string | undefined, sessionPlayerName: string): boolean {
  if (!name || !sessionPlayerName) return false;
  return name.trim().toLowerCase() === sessionPlayerName.trim().toLowerCase();
}

/**
 * Computes the logged-in player's personal 4-round schedule for tonight's match.
 *
 * @param sheet - Active league match sheet
 * @param sessionPlayerName - Logged-in player's name
 * @param activeRoundIndex - 0-indexed active round
 * @param opponentFallback - Fallback label when opponent name is unavailable
 * @returns Array of scheduled rack entries for the player
 */
export function buildPlayerScheduledRacks(
  sheet: ChampMatchSheet,
  sessionPlayerName: string,
  activeRoundIndex: number,
  opponentFallback: string,
): PlayerScheduledRackItem[] {
  if (!sessionPlayerName) return [];
  const results: PlayerScheduledRackItem[] = [];

  sheet.rounds.forEach((r, rIdx) => {
    r.matchups.forEach((m, rackIdx) => {
      const homeShooter = sheet.homeTeam.players[m.homePlayerIndex];
      const awayShooter = sheet.awayTeam.players[m.awayPlayerIndex];

      if (isMatchingShooterName(homeShooter?.name, sessionPlayerName)) {
        results.push({
          roundNumber: r.roundNumber,
          rackNumber: rackIdx + 1,
          opponentName: awayShooter?.name || opponentFallback,
          opponentHandicap: awayShooter?.handicap || 7,
          iBreak: r.homeBreaks,
          myScore: m.homeScore,
          opponentScore: m.awayScore,
          isCurrentRound: rIdx === activeRoundIndex,
        });
      } else if (isMatchingShooterName(awayShooter?.name, sessionPlayerName)) {
        results.push({
          roundNumber: r.roundNumber,
          rackNumber: rackIdx + 1,
          opponentName: homeShooter?.name || opponentFallback,
          opponentHandicap: homeShooter?.handicap || 7,
          iBreak: !r.homeBreaks,
          myScore: m.awayScore,
          opponentScore: m.homeScore,
          isCurrentRound: rIdx === activeRoundIndex,
        });
      }
    });
  });

  return results;
}
