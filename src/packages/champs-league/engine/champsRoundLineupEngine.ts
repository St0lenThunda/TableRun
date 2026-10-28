/**
 * @file champsRoundLineupEngine.ts
 * @description Pure operational logic for per-round lineup adjustments in Champ's 8-Ball League.
 *
 * Implements:
 * 1. Round-by-round adjustable lineups: each round can have an adjustable lineup with
 *    the approval of both captains.
 * 2. Mutual consent: both Home and Away captains must sign off on any round lineup change.
 * 3. Immutable audit trail logging round-level roster modifications.
 */

import type {
  ChampMatchSheet,
  LeagueRackMatchup,
  RoundLineupProposal,
  LineupAuditLogEntry,
} from '../types';
import { recalculateMatchSheet } from './champsLeagueEngine';

/**
 * Creates a new round-specific lineup adjustment proposal in 'pending' status.
 *
 * @param sheet - Active match sheet
 * @param roundNumber - Round number to adjust (1, 2, 3, or 4)
 * @param proposedMatchups - The 3 proposed rack matchups with updated player indices
 * @param initiatedBy - The captain proposing the adjustment
 * @param note - Optional explanation (e.g. "Tactical matchup adjustment for Round 2")
 * @returns Fresh RoundLineupProposal awaiting dual captain approval
 */
export function createRoundLineupProposal(
  sheet: ChampMatchSheet,
  roundNumber: number,
  proposedMatchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup],
  initiatedBy: string = 'Team Captain',
  note?: string,
): RoundLineupProposal {
  const roundIndex = roundNumber - 1;
  const targetRound = sheet.rounds[roundIndex];

  if (!targetRound) {
    throw new Error(`Round ${roundNumber} does not exist on match sheet.`);
  }

  const nowIso = new Date().toISOString();

  // Snapshot original matchups before proposal
  const originalMatchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup] = [
    { ...targetRound.matchups[0] },
    { ...targetRound.matchups[1] },
    { ...targetRound.matchups[2] },
  ];

  const isHomeInitiated = initiatedBy.toLowerCase().includes('home');
  const isAwayInitiated = initiatedBy.toLowerCase().includes('away');

  return {
    id: `round-lineup-prop-${roundNumber}-${Date.now()}`,
    roundNumber,
    proposedMatchups: [...proposedMatchups] as [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup],
    originalMatchups,
    initiatedBy,
    initiatedAt: nowIso,
    homeApproval: {
      approved: isHomeInitiated,
      approvedAt: isHomeInitiated ? nowIso : null,
      captainName: sheet.homeCaptain?.name || sheet.homeTeam.players[0]?.name || 'Home Captain',
      signatureData: null,
    },
    awayApproval: {
      approved: isAwayInitiated,
      approvedAt: isAwayInitiated ? nowIso : null,
      captainName: sheet.awayCaptain?.name || sheet.awayTeam.players[0]?.name || 'Away Captain',
      signatureData: null,
    },
    status: 'pending',
    note,
  };
}

/**
 * Records an individual captain's approval for a round lineup proposal.
 *
 * @param proposal - Active pending round lineup proposal
 * @param captainRole - 'home' or 'away'
 * @param captainName - Name of the approving captain
 * @param signatureData - Optional digital signature
 * @returns Updated proposal with approval recorded
 */
export function recordRoundLineupApproval(
  proposal: RoundLineupProposal,
  captainRole: 'home' | 'away',
  captainName: string,
  signatureData?: string | null,
): RoundLineupProposal {
  const updated: RoundLineupProposal = {
    ...proposal,
    homeApproval: { ...proposal.homeApproval },
    awayApproval: { ...proposal.awayApproval },
  };

  const nowIso = new Date().toISOString();

  if (captainRole === 'home') {
    updated.homeApproval = {
      approved: true,
      approvedAt: nowIso,
      captainName,
      signatureData: signatureData || null,
    };
  } else {
    updated.awayApproval = {
      approved: true,
      approvedAt: nowIso,
      captainName,
      signatureData: signatureData || null,
    };
  }

  // If both captains have signed off, proposal is approved
  if (updated.homeApproval.approved && updated.awayApproval.approved) {
    updated.status = 'approved';
  }

  return updated;
}

/**
 * Checks whether both captains have approved the round lineup proposal.
 *
 * @param proposal - Proposal to evaluate
 * @returns True only if both home and away captains have approved
 */
export function isRoundLineupFullyApproved(
  proposal: RoundLineupProposal | null | undefined,
): boolean {
  if (!proposal) return false;
  return proposal.homeApproval.approved && proposal.awayApproval.approved;
}

/**
 * Applies an approved round lineup proposal to the match sheet.
 * Updates the matchups for that specific round, logs an audit entry, and recalculates totals.
 *
 * @param sheet - Active match sheet
 * @param proposal - Approved round proposal
 * @returns Recalculated match sheet with updated round matchups
 */
export function applyApprovedRoundLineup(
  sheet: ChampMatchSheet,
  proposal: RoundLineupProposal,
): ChampMatchSheet {
  const roundIndex = proposal.roundNumber - 1;
  const targetRound = sheet.rounds[roundIndex];

  if (!targetRound) return sheet;

  const now = new Date();
  const timeLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Update target round's matchups
  const updatedRounds = [...sheet.rounds] as [any, any, any, any];
  updatedRounds[roundIndex] = {
    ...targetRound,
    matchups: [...proposal.proposedMatchups],
  };

  const auditEntry: LineupAuditLogEntry = {
    id: `round-lineup-audit-${Date.now()}`,
    timestamp: now.toISOString(),
    timestampLabel: timeLabel,
    targetTeam: 'both',
    summary: `Round ${proposal.roundNumber} Lineup Adjusted: ${proposal.note || 'Custom player matchups'}`,
    homeCaptainName: proposal.homeApproval.captainName,
    awayCaptainName: proposal.awayApproval.captainName,
  };

  const updatedSheet: ChampMatchSheet = {
    ...sheet,
    rounds: updatedRounds,
    pendingRoundLineupProposal: null,
    lineupAuditLog: [...(sheet.lineupAuditLog || []), auditEntry],
  };

  return recalculateMatchSheet(updatedSheet);
}
