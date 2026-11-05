/**
 * @file champsLineupStore.test.ts
 * @description Store integration tests for Champ's League lineup drag-and-drop reordering
 * and dual captain approval lifecycle.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useChampsLeagueStore } from '../champsLeagueStore';
import type { LeaguePlayer } from '../../types';

describe('champsLeagueStore - Lineup Reordering & Dual Captain Approval', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('drafts a lineup reorder proposal without mutating active rosters immediately', () => {
    const store = useChampsLeagueStore();
    store.resetSheet();

    const originalSlot1 = store.activeSheet.homeTeam.players[0].name; // Alex
    const originalSlot2 = store.activeSheet.homeTeam.players[1].name; // Spank

    const reorderedHome: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
      store.activeSheet.homeTeam.players[1], // Spank
      store.activeSheet.homeTeam.players[0], // Alex
      store.activeSheet.homeTeam.players[2], // Craig
    ];

    store.proposeLineupReorder('home', reorderedHome, 'Home Captain');

    // Proposal is created
    expect(store.pendingLineupProposal).not.toBeNull();
    expect(store.pendingLineupProposal?.targetTeam).toBe('home');
    expect(store.pendingLineupProposal?.proposedHomePlayers[0].name).toBe(originalSlot2);

    // BUT active sheet homeTeam players have NOT changed yet!
    expect(store.activeSheet.homeTeam.players[0].name).toBe(originalSlot1);
  });

  it('requires BOTH captains to approve before committing the change to the sheet', () => {
    const store = useChampsLeagueStore();
    store.resetSheet();

    const originalSlot1 = store.activeSheet.homeTeam.players[0].name;
    const originalSlot2 = store.activeSheet.homeTeam.players[1].name;

    const reorderedHome: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
      store.activeSheet.homeTeam.players[1],
      store.activeSheet.homeTeam.players[0],
      store.activeSheet.homeTeam.players[2],
    ];

    store.proposeLineupReorder('home', reorderedHome, 'Home Captain');

    // Home captain approved when proposing; Away captain has NOT approved
    expect(store.pendingLineupProposal?.homeApproval.approved).toBe(true);
    expect(store.pendingLineupProposal?.awayApproval.approved).toBe(false);

    // Active sheet still unchanged
    expect(store.activeSheet.homeTeam.players[0].name).toBe(originalSlot1);

    // Away captain approves!
    const isCompleted = store.approveLineup('away', 'Tony');
    expect(isCompleted).toBe(true);

    // Proposal is finalized and cleared
    expect(store.pendingLineupProposal).toBeNull();

    // Active sheet now has the reordered lineup!
    expect(store.activeSheet.homeTeam.players[0].name).toBe(originalSlot2);
    expect(store.activeSheet.homeTeam.players[1].name).toBe(originalSlot1);

    // Audit log records the event
    expect(store.lineupAuditLog.length).toBe(1);
    expect(store.lineupAuditLog[0].targetTeam).toBe('home');
  });

  it('discards proposal cleanly when rejected or cancelled', () => {
    const store = useChampsLeagueStore();
    store.resetSheet();

    const originalSlot1 = store.activeSheet.homeTeam.players[0].name;

    const reorderedHome: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
      store.activeSheet.homeTeam.players[1],
      store.activeSheet.homeTeam.players[0],
      store.activeSheet.homeTeam.players[2],
    ];

    store.proposeLineupReorder('home', reorderedHome, 'Home Captain');
    expect(store.pendingLineupProposal).not.toBeNull();

    // Cancel / Reject
    store.rejectLineupProposal();

    expect(store.pendingLineupProposal).toBeNull();
    expect(store.activeSheet.homeTeam.players[0].name).toBe(originalSlot1);
  });

  it('allows single-device mutual approval via approveBothLineups', () => {
    const store = useChampsLeagueStore();
    store.resetSheet();

    const originalSlot1 = store.activeSheet.homeTeam.players[0].name;
    const originalSlot2 = store.activeSheet.homeTeam.players[1].name;

    const reorderedHome: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
      store.activeSheet.homeTeam.players[1],
      store.activeSheet.homeTeam.players[0],
      store.activeSheet.homeTeam.players[2],
    ];

    store.proposeLineupReorder('home', reorderedHome, 'Poolside Table TD');
    expect(store.pendingLineupProposal).not.toBeNull();

    // Mutual sign-off on shared device
    const finalized = store.approveBothLineups('Shared Captains Signoff');
    expect(finalized).toBe(true);

    // Proposal is finalized and applied to active sheet
    expect(store.pendingLineupProposal).toBeNull();
    expect(store.activeSheet.homeTeam.players[0].name).toBe(originalSlot2);
    expect(store.activeSheet.homeTeam.players[1].name).toBe(originalSlot1);
  });
});
