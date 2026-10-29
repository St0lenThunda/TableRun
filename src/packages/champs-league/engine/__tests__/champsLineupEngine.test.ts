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
  executeMidMatchSubstitution,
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

  describe('executeMidMatchSubstitution (The Logan & Bud Scenario)', () => {
    it('preserves prior completed rounds with Bud while substituting Logan starting Round 3', () => {
      // Away team starts with Tony (6), Kyle (6), and Bud (8)
      const initialAway: LeagueTeam = {
        name: 'Alpha Cues',
        players: [
          { id: 'a1', name: 'Tony', handicap: 6 },
          { id: 'a2', name: 'Kyle', handicap: 6 },
          { id: 'a3', name: 'Bud', handicap: 8, isSub: true },
        ],
      };

      // Home team has 22 total handicap (7 + 8 + 7)
      // Away team has 20 total handicap (6 + 6 + 8) -> Difference is 2 -> Away gets +2 per round initially
      let sheet = createDefaultChampMatchSheet(homeTeam, initialAway);

      // Score Round 1 and Round 2 with Bud
      sheet.rounds[0].matchups[2].awayScore = 8;
      sheet.rounds[0].matchups[2].homeScore = 10;
      sheet.rounds[1].matchups[2].awayScore = 10;
      sheet.rounds[1].matchups[2].homeScore = 7;

      // In Round 3, Logan arrives! Relieve Bud with Logan (Handicap 7)
      const incomingLogan: LeaguePlayer = {
        id: 'a-logan',
        name: 'Logan',
        handicap: 7,
      };

      const updatedSheet = executeMidMatchSubstitution(
        sheet,
        'away',
        2, // Slot 3
        incomingLogan,
        3, // Starting Round 3
        'Logan arrived late to relieve Bud',
      );

      // 1. Verify Round 1 & Round 2 preserve Bud in their awayLineupSnapshot
      expect(updatedSheet.rounds[0].awayLineupSnapshot).toBeDefined();
      expect(updatedSheet.rounds[0].awayLineupSnapshot![2].name).toBe('Bud');
      expect(updatedSheet.rounds[0].awayLineupSnapshot![2].handicap).toBe(8);

      expect(updatedSheet.rounds[1].awayLineupSnapshot).toBeDefined();
      expect(updatedSheet.rounds[1].awayLineupSnapshot![2].name).toBe('Bud');
      expect(updatedSheet.rounds[1].awayLineupSnapshot![2].handicap).toBe(8);

      // 2. Verify Round 3 & Round 4 feature Logan in their awayLineupSnapshot
      expect(updatedSheet.rounds[2].awayLineupSnapshot).toBeDefined();
      expect(updatedSheet.rounds[2].awayLineupSnapshot![2].name).toBe('Logan');
      expect(updatedSheet.rounds[2].awayLineupSnapshot![2].handicap).toBe(7);

      expect(updatedSheet.rounds[3].awayLineupSnapshot).toBeDefined();
      expect(updatedSheet.rounds[3].awayLineupSnapshot![2].name).toBe('Logan');
      expect(updatedSheet.rounds[3].awayLineupSnapshot![2].handicap).toBe(7);

      // 3. Verify prior round scores are intact
      expect(updatedSheet.rounds[0].matchups[2].awayScore).toBe(8);
      expect(updatedSheet.rounds[1].matchups[2].awayScore).toBe(10);

      // 4. Verify handicap calculation:
      // Rounds 1-2: Home (22) vs Away (20) -> Away receives +2
      expect(updatedSheet.rounds[0].awayHandicapPoints).toBe(2);
      expect(updatedSheet.rounds[1].awayHandicapPoints).toBe(2);

      // Rounds 3-4: Home (22) vs Away with Logan (6 + 6 + 7 = 19) -> Difference is 3 -> Away receives +3!
      expect(updatedSheet.rounds[2].awayHandicapPoints).toBe(3);
      expect(updatedSheet.rounds[3].awayHandicapPoints).toBe(3);

      // 5. Verify audit log entry
      expect(updatedSheet.lineupAuditLog).toBeDefined();
      const lastAudit = updatedSheet.lineupAuditLog![updatedSheet.lineupAuditLog!.length - 1];
      expect(lastAudit.summary).toContain('Logan (Hdcp 7) subbed in for Bud starting Round 3');
    });
  });
});
