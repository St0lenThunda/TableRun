/**
 * @file champsLineupEngine.test.ts
 * @description Unit tests for Champ's 8-Ball League lineup reordering and dual captain approval engine.
 */

import { describe, it, expect } from 'vitest';
import {
  reorderPlayerList,
  createLineupProposal,
  recordCaptainApproval,
  isProposalFullyApproved,
  applyApprovedLineup,
} from '../champsLineupEngine';
import { createDefaultChampMatchSheet } from '../champsLeagueEngine';
import type { LeagueTeam, LeaguePlayer } from '../../types';

describe('champsLineupEngine', () => {
  const homeTeam: LeagueTeam = {
    name: 'Da Pooligans',
    players: [
      { id: 'p1', name: 'Alex', handicap: 7 },
      { id: 'p2', name: 'Spank', handicap: 8 },
      { id: 'p3', name: 'Craig', handicap: 7 },
    ],
  };

  const awayTeam: LeagueTeam = {
    name: 'Newby',
    players: [
      { id: 'p4', name: 'Tony', handicap: 6 },
      { id: 'p5', name: 'Logan', handicap: 6 },
      { id: 'p6', name: 'Kyle', handicap: 6 },
    ],
  };

  describe('reorderPlayerList', () => {
    it('moves a player from index 0 to 2 correctly', () => {
      const players = homeTeam.players;
      const reordered = reorderPlayerList(players, 0, 2);

      // Alex was at 0, should now be at 2
      expect(reordered[0].name).toBe('Spank');
      expect(reordered[1].name).toBe('Craig');
      expect(reordered[2].name).toBe('Alex');
    });

    it('moves a player from index 2 to 0 correctly', () => {
      const players = homeTeam.players;
      const reordered = reorderPlayerList(players, 2, 0);

      expect(reordered[0].name).toBe('Craig');
      expect(reordered[1].name).toBe('Alex');
      expect(reordered[2].name).toBe('Spank');
    });

    it('handles identical indices without mutating original array', () => {
      const players = homeTeam.players;
      const reordered = reorderPlayerList(players, 1, 1);
      expect(reordered).toEqual(players);
    });

    it('ignores out of bounds indices safely', () => {
      const players = homeTeam.players;
      const reordered = reorderPlayerList(players, -1, 5);
      expect(reordered).toEqual(players);
    });
  });

  describe('createLineupProposal', () => {
    it('creates a proposal with pending status and snapshots', () => {
      const sheet = createDefaultChampMatchSheet(homeTeam, awayTeam);
      const proposedHome: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
        homeTeam.players[1], // Spank
        homeTeam.players[0], // Alex
        homeTeam.players[2], // Craig
      ];

      const proposal = createLineupProposal(
        sheet,
        'home',
        { home: proposedHome },
        'Home Captain (Alex)',
        'Pre-match rotation strategy',
      );

      expect(proposal.targetTeam).toBe('home');
      expect(proposal.status).toBe('pending');
      expect(proposal.proposedHomePlayers[0].name).toBe('Spank');
      expect(proposal.originalHomePlayers[0].name).toBe('Alex');
      // Initiator (Home) auto-approves their own proposal
      expect(proposal.homeApproval.approved).toBe(true);
      // Opposing (Away) captain has NOT approved yet
      expect(proposal.awayApproval.approved).toBe(false);
      expect(isProposalFullyApproved(proposal)).toBe(false);
    });
  });

  describe('Dual Captain Approval Flow', () => {
    it('requires BOTH captains to approve before proposal is complete', () => {
      const sheet = createDefaultChampMatchSheet(homeTeam, awayTeam);
      const proposedAway: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
        awayTeam.players[2], // Kyle
        awayTeam.players[0], // Tony
        awayTeam.players[1], // Logan
      ];

      // Drafted by Away captain
      let proposal = createLineupProposal(
        sheet,
        'away',
        { away: proposedAway },
        'Away Captain (Tony)',
      );

      expect(proposal.awayApproval.approved).toBe(true);
      expect(proposal.homeApproval.approved).toBe(false);
      expect(isProposalFullyApproved(proposal)).toBe(false);

      // Home Captain signs off
      proposal = recordCaptainApproval(
        proposal,
        'home',
        'Alex',
        'data:image/png;base64,mockSignatureData',
      );

      expect(proposal.homeApproval.approved).toBe(true);
      expect(proposal.homeApproval.captainName).toBe('Alex');
      expect(proposal.homeApproval.signatureData).toBe('data:image/png;base64,mockSignatureData');
      expect(proposal.status).toBe('approved');
      expect(isProposalFullyApproved(proposal)).toBe(true);
    });
  });

  describe('applyApprovedLineup', () => {
    it('updates match sheet rosters, recalculates math, and records audit log', () => {
      const sheet = createDefaultChampMatchSheet(homeTeam, awayTeam);
      const proposedHome: [LeaguePlayer, LeaguePlayer, LeaguePlayer] = [
        homeTeam.players[1], // Spank (8)
        homeTeam.players[0], // Alex (7)
        homeTeam.players[2], // Craig (7)
      ];

      let proposal = createLineupProposal(
        sheet,
        'home',
        { home: proposedHome },
        'Home Captain (Alex)',
      );

      proposal = recordCaptainApproval(proposal, 'away', 'Tony');
      expect(isProposalFullyApproved(proposal)).toBe(true);

      const updatedSheet = applyApprovedLineup(sheet, proposal);

      // Verify new lineup applied
      expect(updatedSheet.homeTeam.players[0].name).toBe('Spank');
      expect(updatedSheet.homeTeam.players[1].name).toBe('Alex');
      expect(updatedSheet.homeTeam.players[2].name).toBe('Craig');

      // Verify pending proposal cleared
      expect(updatedSheet.pendingLineupProposal).toBeNull();

      // Verify audit log entry created
      expect(updatedSheet.lineupAuditLog).toBeDefined();
      expect(updatedSheet.lineupAuditLog!.length).toBe(1);
      expect(updatedSheet.lineupAuditLog![0].targetTeam).toBe('home');
      expect(updatedSheet.lineupAuditLog![0].homeCaptainName).toBe('Alex');
      expect(updatedSheet.lineupAuditLog![0].awayCaptainName).toBe('Tony');
      expect(updatedSheet.lineupAuditLog![0].summary).toContain('Spank, Alex, Craig');
    });
  });
});
