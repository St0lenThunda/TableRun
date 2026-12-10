/**
 * @file champsCaptainsEngine.ts
 * @description Pure operational logic and dual-captain authorization engine for Champ's 8-Ball League.
 *
 * Implements:
 * 1. Dual-Captain connection & claim: The first 2 players to claim captain (Home & Away)
 *    take exclusive authoritative control of the scoresheet.
 * 2. "Changing of the Guard": If a captain must leave early, a replacement proposal is created.
 *    Critically, BOTH current captains must approve the handover before control is transferred.
 * 3. Immutable audit trail logging every captain replacement for match integrity.
 */

import type {
  ChampMatchSheet,
  LeagueCaptain,
  ChangingOfTheGuardProposal,
  GuardAuditLogEntry,
} from '../types';
import { nextSideTimestamp } from './champsSyncEngine';

/**
 * Claims the captaincy for either the Home or Away team.
 * The first player to claim each side assumes control of that team's scoresheet authority.
 *
 * @param sheet - Active match sheet
 * @param team - 'home' or 'away'
 * @param name - Display name of the claiming player
 * @param playerId - Optional player ID from team roster
 * @returns Updated match sheet with the captain registered
 */
export function claimCaptain(
  sheet: ChampMatchSheet,
  team: 'home' | 'away',
  name: string,
  playerId?: string | null,
): ChampMatchSheet {
  const captain: LeagueCaptain = {
    team,
    name: name.trim(),
    playerId: playerId || null,
    claimedAt: new Date().toISOString(),
    isConnected: true,
  };

  return {
    ...sheet,
    homeCaptain: team === 'home' ? captain : sheet.homeCaptain ?? null,
    awayCaptain: team === 'away' ? captain : sheet.awayCaptain ?? null,
    homeSideUpdatedAt: team === 'home' ? nextSideTimestamp(sheet.homeSideUpdatedAt) : sheet.homeSideUpdatedAt,
    awaySideUpdatedAt: team === 'away' ? nextSideTimestamp(sheet.awaySideUpdatedAt) : sheet.awaySideUpdatedAt,
  };
}

/**
 * Checks whether both team captains have connected and claimed control.
 *
 * @param sheet - Active match sheet
 * @returns True if both home and away captains have claimed control
 */
export function areBothCaptainsConnected(sheet: ChampMatchSheet): boolean {
  return Boolean(sheet.homeCaptain?.isConnected && sheet.awayCaptain?.isConnected);
}

/**
 * Creates a "Changing of the Guard" proposal to replace an outgoing captain.
 * Both current captains must sign off before the new captain takes over.
 *
 * @param sheet - Active match sheet
 * @param targetTeam - Which team's captain is stepping down ('home' or 'away')
 * @param newCaptainName - Name of the replacement captain
 * @param reason - Reason for replacement (e.g. "Has to go home early")
 * @param initiatedBy - Name of the person initiating the handover
 * @param newCaptainPlayerId - Optional roster ID of incoming captain
 * @returns Fresh ChangingOfTheGuardProposal awaiting dual captain approval
 */
export function createChangingOfTheGuardProposal(
  sheet: ChampMatchSheet,
  targetTeam: 'home' | 'away',
  newCaptainName: string,
  reason: string = 'Has to go home early',
  initiatedBy?: string,
  newCaptainPlayerId?: string | null,
): ChangingOfTheGuardProposal {
  const nowIso = new Date().toISOString();
  const currentCaptain = targetTeam === 'home'
    ? sheet.homeCaptain?.name || sheet.homeTeam.players[0]?.name || 'Home Captain'
    : sheet.awayCaptain?.name || sheet.awayTeam.players[0]?.name || 'Away Captain';

  const initiator = initiatedBy || currentCaptain;
  const isInitiatedByHome = targetTeam === 'home';
  const isInitiatedByAway = targetTeam === 'away';

  return {
    id: `guard-prop-${Date.now()}`,
    targetTeam,
    currentCaptainName: currentCaptain,
    newCaptainName: newCaptainName.trim(),
    newCaptainPlayerId: newCaptainPlayerId || null,
    reason: reason.trim(),
    initiatedBy: initiator,
    initiatedAt: nowIso,
    // The departing team's captain automatically approves upon initiating
    homeApproval: {
      approved: isInitiatedByHome,
      approvedAt: isInitiatedByHome ? nowIso : null,
      captainName: sheet.homeCaptain?.name || 'Home Captain',
      signatureData: null,
    },
    awayApproval: {
      approved: isInitiatedByAway,
      approvedAt: isInitiatedByAway ? nowIso : null,
      captainName: sheet.awayCaptain?.name || 'Away Captain',
      signatureData: null,
    },
    status: 'pending',
  };
}

/**
 * Records an individual captain's sign-off on a Changing of the Guard proposal.
 *
 * @param proposal - Active proposal
 * @param captainRole - 'home' or 'away'
 * @param captainName - Approving captain name
 * @param signatureData - Optional digital canvas signature
 * @returns Updated proposal with approval recorded
 */
export function recordGuardApproval(
  proposal: ChangingOfTheGuardProposal,
  captainRole: 'home' | 'away',
  captainName: string,
  signatureData?: string | null,
): ChangingOfTheGuardProposal {
  const updated: ChangingOfTheGuardProposal = {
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

  // If BOTH current captains have now approved, finalize status
  if (updated.homeApproval.approved && updated.awayApproval.approved) {
    updated.status = 'approved';
  }

  return updated;
}

/**
 * Evaluates whether a Changing of the Guard proposal has received dual-captain sign-off.
 *
 * @param proposal - Proposal to check
 * @returns True only if both home and away current captains approved
 */
export function isGuardProposalFullyApproved(
  proposal: ChangingOfTheGuardProposal | null | undefined,
): boolean {
  if (!proposal) return false;
  return proposal.homeApproval.approved && proposal.awayApproval.approved;
}

/**
 * Applies an approved Changing of the Guard to the match sheet.
 * Replaces the active captain and records a permanent audit entry.
 *
 * @param sheet - Active match sheet
 * @param proposal - Approved proposal to execute
 * @returns Updated match sheet with the new captain in control
 */
export function applyApprovedGuardChange(
  sheet: ChampMatchSheet,
  proposal: ChangingOfTheGuardProposal,
): ChampMatchSheet {
  const now = new Date();
  const timeLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const newCaptain: LeagueCaptain = {
    team: proposal.targetTeam,
    name: proposal.newCaptainName,
    playerId: proposal.newCaptainPlayerId || null,
    claimedAt: now.toISOString(),
    isConnected: true,
  };

  const auditEntry: GuardAuditLogEntry = {
    id: `guard-audit-${Date.now()}`,
    timestamp: now.toISOString(),
    timestampLabel: timeLabel,
    targetTeam: proposal.targetTeam,
    oldCaptainName: proposal.currentCaptainName,
    newCaptainName: proposal.newCaptainName,
    reason: proposal.reason,
    homeApprovedBy: proposal.homeApproval.captainName,
    awayApprovedBy: proposal.awayApproval.captainName,
  };

  return {
    ...sheet,
    homeCaptain: proposal.targetTeam === 'home' ? newCaptain : sheet.homeCaptain ?? null,
    awayCaptain: proposal.targetTeam === 'away' ? newCaptain : sheet.awayCaptain ?? null,
    homeSideUpdatedAt: proposal.targetTeam === 'home' ? nextSideTimestamp(sheet.homeSideUpdatedAt) : sheet.homeSideUpdatedAt,
    awaySideUpdatedAt: proposal.targetTeam === 'away' ? nextSideTimestamp(sheet.awaySideUpdatedAt) : sheet.awaySideUpdatedAt,
    pendingGuardProposal: null,
    guardAuditLog: [...(sheet.guardAuditLog || []), auditEntry],
  };
}
