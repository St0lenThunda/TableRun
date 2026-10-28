/**
 * @file champsLineupEngine.ts
 * @description Pure operational logic and approval workflows for Champ's 8-Ball League lineups.
 *
 * In competitive cue-sports league play, the 3-player lineup order directly determines
 * who plays against whom in each of the 4 round-robin rounds.
 *
 * To prevent unfair tactical manipulation during a match, any lineup reordering
 * requires the mutual consent and explicit sign-off of BOTH team captains.
 */

import type {
  ChampMatchSheet,
  LeaguePlayer,
  LineupChangeProposal,
  LineupAuditLogEntry,
} from '../types';
import { recalculateMatchSheet } from './champsLeagueEngine';

/**
 * Creates a new lineup change proposal in 'pending' status.
 *
 * @param sheet - Active match sheet containing the current team rosters
 * @param targetTeam - Which team's lineup is being reordered ('home' | 'away' | 'both')
 * @param proposedPlayers - The reordered 3-player list for the target team
 * @param initiatedBy - The captain or user who drafted the reorder
 * @param note - Optional explanation (e.g. "Pre-match lineup setup")
 * @returns Fresh LineupChangeProposal awaiting dual captain signatures
 */
export function createLineupProposal(
  sheet: ChampMatchSheet,
  targetTeam: 'home' | 'away' | 'both',
  proposedPlayers: {
    home?: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
    away?: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
  },
  initiatedBy: string = 'Team Captain',
  note?: string,
): LineupChangeProposal {
  const nowIso = new Date().toISOString();

  // Snapshot original player lists
  const originalHome: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
    { ...sheet.homeTeam.players[0] },
    { ...sheet.homeTeam.players[1] },
    { ...sheet.homeTeam.players[2] },
  ];

  const originalAway: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
    { ...sheet.awayTeam.players[0] },
    { ...sheet.awayTeam.players[1] },
    { ...sheet.awayTeam.players[2] },
  ];

  const proposedHome = proposedPlayers.home ? [...proposedPlayers.home] as [LeaguePlayer, LeaguePlayer, LeaguePlayer] : originalHome;
  const proposedAway = proposedPlayers.away ? [...proposedPlayers.away] as [LeaguePlayer, LeaguePlayer, LeaguePlayer] : originalAway;

  // Determine who gets initial approval based on who initiated
  const isInitiatedByHome = initiatedBy.toLowerCase().includes('home');
  const isInitiatedByAway = initiatedBy.toLowerCase().includes('away');

  return {
    id: `lineup-prop-${Date.now()}`,
    targetTeam,
    proposedHomePlayers: proposedHome,
    proposedAwayPlayers: proposedAway,
    originalHomePlayers: originalHome,
    originalAwayPlayers: originalAway,
    initiatedBy,
    initiatedAt: nowIso,
    homeApproval: {
      approved: isInitiatedByHome,
      approvedAt: isInitiatedByHome ? nowIso : null,
      captainName: sheet.homeTeam.players[0]?.name || 'Home Captain',
      signatureData: null,
    },
    awayApproval: {
      approved: isInitiatedByAway,
      approvedAt: isInitiatedByAway ? nowIso : null,
      captainName: sheet.awayTeam.players[0]?.name || 'Away Captain',
      signatureData: null,
    },
    status: 'pending',
    note,
  };
}

/**
 * Records an individual captain's approval for a pending lineup proposal.
 *
 * @param proposal - The active pending proposal
 * @param captainRole - 'home' or 'away' captain granting approval
 * @param captainName - Name of the captain signing off
 * @param signatureData - Optional canvas signature data URL
 * @returns Updated proposal with the captain's approval recorded
 */
export function recordCaptainApproval(
  proposal: LineupChangeProposal,
  captainRole: 'home' | 'away',
  captainName: string,
  signatureData?: string | null,
): LineupChangeProposal {
  const updated: LineupChangeProposal = {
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

  // If both captains have signed off, mark proposal as approved
  if (updated.homeApproval.approved && updated.awayApproval.approved) {
    updated.status = 'approved';
  }

  return updated;
}

/**
 * Checks whether both team captains have explicitly approved the proposal.
 *
 * @param proposal - The proposal to evaluate
 * @returns True only if BOTH home and away captains have approved
 */
export function isProposalFullyApproved(proposal: LineupChangeProposal | null | undefined): boolean {
  if (!proposal) return false;
  return proposal.homeApproval.approved && proposal.awayApproval.approved;
}

/**
 * Applies a fully approved lineup proposal to the match sheet.
 * Updates team player orders, creates an audit log entry, and recalculates the sheet.
 *
 * @param sheet - Active match sheet
 * @param proposal - Approved proposal to execute
 * @returns Recalculated match sheet with new player orders in effect
 */
export function applyApprovedLineup(
  sheet: ChampMatchSheet,
  proposal: LineupChangeProposal,
): ChampMatchSheet {
  const updatedSheet: ChampMatchSheet = {
    ...sheet,
    homeTeam: {
      ...sheet.homeTeam,
      players: proposal.targetTeam === 'home' || proposal.targetTeam === 'both'
        ? [...proposal.proposedHomePlayers]
        : [...sheet.homeTeam.players],
    },
    awayTeam: {
      ...sheet.awayTeam,
      players: proposal.targetTeam === 'away' || proposal.targetTeam === 'both'
        ? [...proposal.proposedAwayPlayers]
        : [...sheet.awayTeam.players],
    },
    lineupAuditLog: [...(sheet.lineupAuditLog || [])],
  };

  // Generate audit summary description
  const now = new Date();
  const timeLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  let summary = '';
  if (proposal.targetTeam === 'home' || proposal.targetTeam === 'both') {
    const names = proposal.proposedHomePlayers.map(p => p.name).join(', ');
    summary += `Home: [${names}] `;
  }
  if (proposal.targetTeam === 'away' || proposal.targetTeam === 'both') {
    const names = proposal.proposedAwayPlayers.map(p => p.name).join(', ');
    summary += `Away: [${names}]`;
  }

  const auditEntry: LineupAuditLogEntry = {
    id: `audit-${Date.now()}`,
    timestamp: now.toISOString(),
    timestampLabel: timeLabel,
    targetTeam: proposal.targetTeam,
    summary: summary.trim(),
    homeCaptainName: proposal.homeApproval.captainName,
    awayCaptainName: proposal.awayApproval.captainName,
  };

  updatedSheet.lineupAuditLog!.push(auditEntry);
  updatedSheet.pendingLineupProposal = null;

  // Recalculate match sheet arithmetic with new player handicaps
  return recalculateMatchSheet(updatedSheet);
}

/**
 * Pure array reordering utility to move an element from one index to another.
 * Used for drag-and-drop or touch up/down arrow reordering.
 *
 * @param list - Original 3-player tuple
 * @param fromIndex - Source index (0, 1, or 2)
 * @param toIndex - Destination index (0, 1, or 2)
 * @returns New 3-player tuple with the item relocated
 */
export function reorderPlayerList(
  list: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
  fromIndex: number,
  toIndex: number,
): [LeaguePlayer, LeaguePlayer, LeaguePlayer] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex > 2 || toIndex > 2) {
    return [...list];
  }

  const result = [...list];
  const [removed] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, removed);

  return result as [LeaguePlayer, LeaguePlayer, LeaguePlayer];
}
