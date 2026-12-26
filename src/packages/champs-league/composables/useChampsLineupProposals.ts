/**
 * @file useChampsLineupProposals.ts
 * @description Composable Pillar managing dual-captain lineup reordering, pending proposals,
 * mutual sign-offs, and audit logging for Champ's 8-Ball League matches.
 *
 * Implements:
 * 1. Dual-captain lineup reorder governance (Home & Away captains must mutually approve).
 * 2. Pending proposal lifecycle: drafting, one-sided approval, mutual approval, rejection/cancellation.
 * 3. Automatic application of approved lineups to active match sheet via pure engine functions.
 * 4. Reactive computed audit trail for league integrity and scorecard transparency.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { computed, type ComputedRef, type WritableComputedRef } from 'vue';
import { t } from '../../../i18n';
import type {
  ChampMatchSheet,
  LeaguePlayer,
  LineupChangeProposal,
  LineupAuditLogEntry,
} from '../types';
import { isProposalFullyApproved, recordCaptainApproval, createLineupProposal, applyApprovedLineup } from '../engine/champsLineupEngine';
import { stampSideTimestamp } from '../engine/champsSyncEngine';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsLineupProposals');

/**
 * Public interface contract for the Champs Lineup Proposals composable.
 */
export interface ChampsLineupProposalsComposable {
  /** Active pending lineup change proposal, or null if lineups are locked */
  pendingLineupProposal: WritableComputedRef<LineupChangeProposal | null>;
  /** Audit log of approved lineup modifications for match integrity */
  lineupAuditLog: ComputedRef<LineupAuditLogEntry[]>;
  /** Drafts a new lineup reorder proposal awaiting dual-captain sign-off */
  proposeLineupReorder: (
    team: 'home' | 'away',
    newOrder: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    initiatedBy?: string,
    note?: string,
  ) => void;
  /** Signs off on the pending lineup proposal as either Home or Away captain */
  approveLineup: (
    captainRole: 'home' | 'away',
    captainName?: string,
    signatureData?: string,
  ) => boolean;
  /** Approves pending lineup proposal for both teams simultaneously on a shared device */
  approveBothLineups: (sharedSignerName?: string) => boolean;
  /** Cancels and discards the pending lineup change proposal */
  rejectLineupProposal: () => void;
  /** Manually resets proposal state (e.g. during sheet load/reset) */
  clearProposal: () => void;
  /** Sets proposal reference directly (e.g. on remote sheet load) */
  setProposal: (proposal: LineupChangeProposal | null) => void;
}

/**
 * Composable managing dual-captain lineup governance and approval workflow.
 *
 * @param activeSheetRef - Reactive reference to the Single Source of Truth match sheet
 * @param onCommit - Optional callback invoked whenever lineup proposals change (flush=true on final approval)
 * @returns ChampsLineupProposalsComposable
 */
export function useChampsLineupProposals(
  activeSheetRef: { value: ChampMatchSheet },
  onCommit?: (flush?: boolean) => void,
): ChampsLineupProposalsComposable {
  // Computed SSOT: directly bound to activeSheetRef.value.pendingLineupProposal
  // Eliminates desynchronization when consumers assign store.activeSheet = newSheet
  const pendingLineupProposal = computed<LineupChangeProposal | null>({
    get: () => activeSheetRef.value?.pendingLineupProposal || null,
    set: (val) => {
      if (activeSheetRef.value) {
        activeSheetRef.value.pendingLineupProposal = val;
      }
    },
  });

  // Computed audit trail of all approved modifications
  const lineupAuditLog = computed<LineupAuditLogEntry[]>(
    () => activeSheetRef.value?.lineupAuditLog || [],
  );

  /**
   * Drafts a new lineup reorder proposal, automatically recording the initiating captain's approval.
   *
   * @param team - Target team side ('home' or 'away')
   * @param newOrder - Reordered 3-player lineup tuple
   * @param initiatedBy - Name of the captain or director proposing the change
   * @param note - Optional justification or context for the change
   */
  function proposeLineupReorder(
    team: 'home' | 'away',
    newOrder: [LeaguePlayer, LeaguePlayer, LeaguePlayer],
    initiatedBy?: string,
    note?: string,
  ): void {
    const proposal = createLineupProposal(
      activeSheetRef.value,
      team,
      { [team]: newOrder },
      initiatedBy || (team === 'home' ? t('league.champs.roles.homeCaptain') : t('league.champs.roles.awayCaptain')),
      note,
    );

    // Auto-approve for the proposing captain
    if (team === 'home' && !proposal.homeApproval.approved) {
      proposal.homeApproval.approved = true;
      proposal.homeApproval.approvedAt = proposal.initiatedAt;
      if (initiatedBy) proposal.homeApproval.captainName = initiatedBy;
    } else if (team === 'away' && !proposal.awayApproval.approved) {
      proposal.awayApproval.approved = true;
      proposal.awayApproval.approvedAt = proposal.initiatedAt;
      if (initiatedBy) proposal.awayApproval.captainName = initiatedBy;
    }

    pendingLineupProposal.value = proposal;
    activeSheetRef.value.pendingLineupProposal = proposal;
    onCommit?.(false);
    logger.info(`Drafted lineup reorder proposal for ${team} team`);
  }

  /**
   * Signs off on the pending lineup proposal as either Home or Away captain.
   * If both captains have signed off, the new lineup is applied directly to the active sheet.
   *
   * @param captainRole - 'home' or 'away'
   * @param captainName - Optional signer name
   * @param signatureData - Optional digital signature SVG/PNG data
   * @returns boolean - True if both captains approved and lineup was applied; false if still pending
   */
  function approveLineup(
    captainRole: 'home' | 'away',
    captainName?: string,
    signatureData?: string,
  ): boolean {
    if (!pendingLineupProposal.value) return false;
    const currentProposal = pendingLineupProposal.value;
    const name =
      captainName ||
      (captainRole === 'home'
        ? activeSheetRef.value.homeCaptain?.name || activeSheetRef.value.homeTeam.players[0]?.name
        : activeSheetRef.value.awayCaptain?.name || activeSheetRef.value.awayTeam.players[0]?.name) ||
      t('league.champs.roles.captain');

    const updatedProposal = recordCaptainApproval(currentProposal, captainRole, name, signatureData);

    if (isProposalFullyApproved(updatedProposal)) {
      // Both captains approved: execute pure engine lineup reorder and clear proposal
      activeSheetRef.value = applyApprovedLineup(activeSheetRef.value, updatedProposal);
      stampSideTimestamp(activeSheetRef.value, updatedProposal.targetTeam);
      pendingLineupProposal.value = null;
      activeSheetRef.value.pendingLineupProposal = null;
      onCommit?.(true); // immediate persist on final approval commit
      logger.info('Lineup reorder approved by both captains and applied to match sheet');
      return true;
    }

    // Only one captain approved so far; update proposal state
    pendingLineupProposal.value = updatedProposal;
    activeSheetRef.value.pendingLineupProposal = updatedProposal;
    onCommit?.(false);
    logger.info(`Recorded ${captainRole} captain approval for lineup proposal`);
    return false;
  }

  /**
   * Approves the pending lineup proposal for both teams simultaneously on a shared device.
   *
   * @param sharedSignerName - Optional name of the tournament director or common signer
   * @returns boolean - True if finalized
   */
  function approveBothLineups(sharedSignerName?: string): boolean {
    if (!pendingLineupProposal.value) return false;
    const homeDone = approveLineup('home', sharedSignerName || activeSheetRef.value.homeCaptain?.name || t('league.champs.roles.homeCaptain'));
    if (homeDone) return true;
    return approveLineup('away', sharedSignerName || activeSheetRef.value.awayCaptain?.name || t('league.champs.roles.awayCaptain'));
  }

  /**
   * Cancels and discards the pending lineup change proposal without applying changes.
   */
  function rejectLineupProposal(): void {
    pendingLineupProposal.value = null;
    activeSheetRef.value.pendingLineupProposal = null;
    onCommit?.(false);
    logger.info('Pending lineup proposal cancelled and discarded');
  }

  /**
   * Clears internal proposal reference without triggering persistence.
   */
  function clearProposal(): void {
    if (activeSheetRef.value) {
      activeSheetRef.value.pendingLineupProposal = null;
    }
  }

  /**
   * Sets internal proposal reference directly (e.g. when loading remote sheets).
   *
   * @param proposal - Proposal object or null
   */
  function setProposal(proposal: LineupChangeProposal | null): void {
    if (activeSheetRef.value) {
      activeSheetRef.value.pendingLineupProposal = proposal;
    }
  }

  return {
    pendingLineupProposal,
    lineupAuditLog,
    proposeLineupReorder,
    approveLineup,
    approveBothLineups,
    rejectLineupProposal,
    clearProposal,
    setProposal,
  };
}
