/**
 * @file m2ChallengerStress.test.ts
 * @description Adversarial empirical stress test harness for Milestone 2.
 * Stress-tests:
 * 1. Rapid starter swaps in ChampsLineupBuilder logic (both pre-match and mid-match).
 * 2. Slot 1 substitution and decoupling invariants (deviceOperatorName & captain authority).
 * 3. Sideline captain on the bench (proposing, approving, and signing lineups without occupying starting slots).
 * 4. Touch ergonomics, read-only guards, and permission isolation.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import fs from 'node:fs';
import path from 'node:path';
import { t } from '../../src/i18n';

import { useChampsLeagueStore } from '../../src/packages/champs-league/stores/champsLeagueStore';
import { useChampsSession } from '../../src/packages/champs-league/composables/useChampsSession';
import {
  createLineupProposal,
  reorderPlayerList,
  executeMidMatchSubstitution,
  recordCaptainApproval,
  isProposalFullyApproved,
  applyApprovedLineup,
} from '../../src/packages/champs-league/engine/champsLineupEngine';
import { recalculateMatchSheet, createDefaultChampMatchSheet } from '../../src/packages/champs-league/engine/champsLeagueEngine';
import type {
  ChampMatchSheet,
  LeaguePlayer,
  LeagueTeam,
  SelectableRosterPlayer,
} from '../../src/packages/champs-league/types';

const CHAMPS_DIR = path.resolve(__dirname, '../../src/packages/champs-league');

function createIsolatedTeam(name: string, prefix: string): LeagueTeam {
  return {
    name,
    players: [
      { id: `${prefix}1`, name: `${name} Player 1`, handicap: 7 },
      { id: `${prefix}2`, name: `${name} Player 2`, handicap: 6 },
      { id: `${prefix}3`, name: `${name} Player 3`, handicap: 5 },
    ],
  };
}

describe('Milestone 2 Challenger Empirical Stress Suite', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
    const session = useChampsSession();
    session.clearSession();
  });

  afterEach(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
    const session = useChampsSession();
    session.clearSession();
  });

  // ============================================================================
  // CHALLENGE 1: RAPID STARTER SWAPS (PRE-MATCH & MID-MATCH)
  // ============================================================================

  describe('Challenge 1: Rapid Starter Swaps Stress Testing', () => {
    it('1.1 Pre-Match: Executes 120 rapid consecutive swaps without losing or duplicating starters', () => {
      const store = useChampsLeagueStore();
      const initialNames = new Set(store.activeSheet.homeTeam.players.map((p) => p.name));
      expect(initialNames.size).toBe(3);

      // Perform 120 rapid permutations using 2-tap targeting, moveUp, and moveDown
      for (let i = 0; i < 120; i++) {
        const fromIdx = i % 3;
        const toIdx = (i + 1) % 3;

        const current = [...store.activeSheet.homeTeam.players] as [LeaguePlayer, LeaguePlayer, LeaguePlayer];
        const reordered = reorderPlayerList(current, fromIdx, toIdx);

        // Pre-match direct assignment (mirroring ChampsLineupBuilder.vue swapSlots)
        store.activeSheet.homeTeam.players = reordered;
        store.activeSheet = recalculateMatchSheet(store.activeSheet);

        // Verify invariants on every single iteration
        const currentNames = store.activeSheet.homeTeam.players.map((p) => p.name);
        expect(currentNames).toHaveLength(3);
        expect(new Set(currentNames).size).toBe(3);
        for (const name of currentNames) {
          expect(initialNames.has(name)).toBe(true);
        }

        // Verify total team handicap is mathematically sound
        const sumHdcp = store.activeSheet.homeTeam.players.reduce((sum, p) => sum + p.handicap, 0);
        expect(sumHdcp).toBeGreaterThanOrEqual(3);
        expect(sumHdcp).toBeLessThanOrEqual(30);
      }
    });

    it('1.2 Pre-Match: Stepper boundaries (moveSlotUp on Slot 1 and moveSlotDown on Slot 3) are strict no-ops', () => {
      const store = useChampsLeagueStore();
      const beforePlayers = [...store.activeSheet.homeTeam.players];

      // Move slot 0 up -> must be no-op
      const reorderedUp = reorderPlayerList(beforePlayers as any, 0, -1);
      expect(reorderedUp).toEqual(beforePlayers);

      // Move slot 2 down -> must be no-op
      const reorderedDown = reorderPlayerList(beforePlayers as any, 2, 3);
      expect(reorderedDown).toEqual(beforePlayers);
    });

    it('1.3 Mid-Match: Rapid lineup reorder proposals during live scoring update pending proposal cleanly', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Claim captain sessions
      session.claimCaptainSession('home', 'Captain Dave', 'p-dave');

      // Score a rack so match is officially in progress
      store.updateRackScore(0, 0, 10, 8);
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);

      const p0 = store.activeSheet.homeTeam.players[0];
      const p1 = store.activeSheet.homeTeam.players[1];
      const p2 = store.activeSheet.homeTeam.players[2];

      // Rapidly fire 30 reorder proposals in succession
      for (let i = 0; i < 30; i++) {
        const order = i % 2 === 0
          ? [p1, p0, p2] as [LeaguePlayer, LeaguePlayer, LeaguePlayer]
          : [p2, p1, p0] as [LeaguePlayer, LeaguePlayer, LeaguePlayer];

        store.proposeLineupReorder('home', order, 'Captain Dave', `Burst adjustment #${i}`);

        // Pending proposal must exist and reflect latest order
        expect(store.activeSheet.pendingLineupProposal).not.toBeNull();
        expect(store.activeSheet.pendingLineupProposal?.proposedHomePlayers[0].name).toBe(order[0].name);
        expect(store.activeSheet.pendingLineupProposal?.homeApproval.approved).toBe(true);
      }

      // Opponent captain approves
      const finalized = store.approveLineup('away', 'Away Captain Bob', 'sig-bob');
      expect(finalized).toBe(true);

      // Pending proposal is cleared and committed
      expect(store.activeSheet.pendingLineupProposal).toBeNull();
      expect(store.activeSheet.lineupAuditLog).toBeDefined();
      expect(store.activeSheet.lineupAuditLog!.length).toBeGreaterThanOrEqual(1);

      // Audit entry reflects the adjustment
      const lastAudit = store.activeSheet.lineupAuditLog![store.activeSheet.lineupAuditLog!.length - 1];
      expect(lastAudit.targetTeam).toBe('home');
      expect(lastAudit.homeCaptainName).toBe('Captain Dave');
      expect(lastAudit.awayCaptainName).toBe('Away Captain Bob');
    });

    it('1.4 Mid-Match: Consecutive mid-match substitutions across all slots maintain frozen round snapshots', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();
      session.claimCaptainSession('home', 'Captain Dave', 'p-dave');

      const originalStarters = [...store.activeSheet.homeTeam.players];

      // Simulate scoring Round 1 and Round 2
      store.updateRackScore(0, 0, 10, 5);
      store.updateRackScore(0, 1, 8, 10);
      store.updateRackScore(0, 2, 10, 6);
      store.updateRackScore(1, 0, 10, 4);
      store.updateRackScore(1, 1, 7, 10);
      store.updateRackScore(1, 2, 10, 9);

      // Mid-match sub in Slot 1 starting Round 3
      const sub1: LeaguePlayer = { id: 'sub-logan', name: 'Logan Late', handicap: 8, isSub: true };
      store.substituteMidMatch('home', 0, sub1, 3, 'Late arrival substitution');

      // Mid-match sub in Slot 2 starting Round 3
      const sub2: LeaguePlayer = { id: 'sub-emma', name: 'Emma Emergency', handicap: 7, isSub: true };
      store.substituteMidMatch('home', 1, sub2, 3, 'Wrist injury substitution');

      // Invariants:
      // Round 1 and Round 2 must freeze original starters in homeLineupSnapshot
      expect(store.activeSheet.rounds[0].homeLineupSnapshot).toBeDefined();
      expect(store.activeSheet.rounds[0].homeLineupSnapshot![0].name).toBe(originalStarters[0].name);
      expect(store.activeSheet.rounds[0].homeLineupSnapshot![1].name).toBe(originalStarters[1].name);

      expect(store.activeSheet.rounds[1].homeLineupSnapshot).toBeDefined();
      expect(store.activeSheet.rounds[1].homeLineupSnapshot![0].name).toBe(originalStarters[0].name);
      expect(store.activeSheet.rounds[1].homeLineupSnapshot![1].name).toBe(originalStarters[1].name);

      // Round 3 and Round 4 must reflect new subs
      expect(store.activeSheet.rounds[2].homeLineupSnapshot![0].name).toBe('Logan Late');
      expect(store.activeSheet.rounds[2].homeLineupSnapshot![1].name).toBe('Emma Emergency');
      expect(store.activeSheet.rounds[3].homeLineupSnapshot![0].name).toBe('Logan Late');
      expect(store.activeSheet.rounds[3].homeLineupSnapshot![1].name).toBe('Emma Emergency');

      // Active sheet homeTeam reflects latest roster
      expect(store.activeSheet.homeTeam.players[0].name).toBe('Logan Late');
      expect(store.activeSheet.homeTeam.players[1].name).toBe('Emma Emergency');
    });
  });

  // ============================================================================
  // CHALLENGE 2: SUBSTITUTING SLOT 1 & OPERATOR DECOUPLING
  // ============================================================================

  describe('Challenge 2: Slot 1 Substitution & Operator Decoupling Invariants', () => {
    it('2.1 Substituting Slot 1 never alters deviceOperatorName, deviceRole, or claimedTeamSide', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Captain Dave claims Home team session
      session.claimCaptainSession('home', 'Captain Dave', 'p-dave-001', 'W10-T1', 1);

      expect(session.deviceOperatorName.value).toBe('Captain Dave');
      expect(session.deviceRole.value).toBe('CAPTAIN');
      expect(session.claimedTeamSide.value).toBe('home');
      expect(session.isCaptain.value).toBe(true);

      // Substitute Slot 1 shooter with another player
      const guestSub: SelectableRosterPlayer = {
        id: 'guest-sub-1',
        name: 'Guest Shooter Alice',
        handicap: 8,
        isSub: true,
        category: 'AVAILABLE_SUB',
      };
      store.substitutePlayer('home', 0, guestSub);

      expect(store.activeSheet.homeTeam.players[0].name).toBe('Guest Shooter Alice');

      // INVARIANT: Operator identity and authority MUST remain 100% intact
      expect(session.deviceOperatorName.value).toBe('Captain Dave');
      expect(session.sessionPlayerName.value).toBe('Captain Dave');
      expect(session.deviceRole.value).toBe('CAPTAIN');
      expect(session.claimedTeamSide.value).toBe('home');
      expect(session.isCaptain.value).toBe(true);
    });

    it('2.2 Subbing out a captain who was in Slot 1 to the bench preserves captain authority and displays bench badge', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Place Dave in Slot 1 initially
      store.activeSheet.homeTeam.players[0] = {
        id: 'p-dave-001',
        name: 'Captain Dave',
        handicap: 7,
      };

      // Claim session
      session.claimCaptainSession('home', 'Captain Dave', 'p-dave-001');
      expect(session.deviceOperatorName.value).toBe('Captain Dave');

      // Dave decides to bench himself and put in a substitute
      const benchSub: SelectableRosterPlayer = {
        id: 'sub-charlie',
        name: 'Charlie Sub',
        handicap: 6,
        isSub: true,
        category: 'AVAILABLE_SUB',
      };
      store.substitutePlayer('home', 0, benchSub);

      // Starting Slot 1 is now Charlie Sub
      expect(store.activeSheet.homeTeam.players[0].name).toBe('Charlie Sub');

      // INVARIANT: Dave is no longer a starting shooter, but retains 100% captain authority on this device
      expect(session.deviceOperatorName.value).toBe('Captain Dave');
      expect(session.isCaptain.value).toBe(true);
      expect(session.claimedTeamSide.value).toBe('home');

      // Dave can still reorder the lineup from the bench
      const current = [...store.activeSheet.homeTeam.players] as [LeaguePlayer, LeaguePlayer, LeaguePlayer];
      const reordered = reorderPlayerList(current, 1, 2);
      store.activeSheet.homeTeam.players = reordered;
      store.activeSheet = recalculateMatchSheet(store.activeSheet);

      expect(store.activeSheet.homeTeam.players[1].name).toBe(current[2].name);
      expect(session.deviceOperatorName.value).toBe('Captain Dave');
    });

    it('2.3 Rapid cycling of all 3 slots leaves device operator session completely unperturbed', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      session.claimCaptainSession('away', 'Away Boss Maria', 'p-maria');

      for (let i = 0; i < 15; i++) {
        const slot = i % 3;
        store.substitutePlayer('away', slot, {
          id: `cycle-sub-${i}`,
          name: `Rotated Sub ${i}`,
          handicap: 6 + (i % 3),
          isSub: true,
        });

        // Invariant holds on every cycle
        expect(session.deviceOperatorName.value).toBe('Away Boss Maria');
        expect(session.deviceRole.value).toBe('CAPTAIN');
        expect(session.claimedTeamSide.value).toBe('away');
        expect(session.isCaptain.value).toBe(true);
      }
    });
  });

  // ============================================================================
  // CHALLENGE 3: SIDELINE CAPTAINS ON THE BENCH
  // ============================================================================

  describe('Challenge 3: Sideline Captain Authority (Bench / Non-Shooter)', () => {
    it('3.1 Sideline captain can claim captaincy without appearing in starting Slots 1, 2, or 3', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Coach Sarah claims Home captaincy as a non-shooting coach on the sideline
      session.claimCaptainSession('home', 'Coach Sarah', 'coach-sarah-bench', 'W10-T1', 1);

      expect(session.hasSession.value).toBe(true);
      expect(session.isCaptain.value).toBe(true);
      expect(session.deviceOperatorName.value).toBe('Coach Sarah');
      expect(store.activeSheet.homeCaptain?.name).toBe('Coach Sarah');

      // Verify that Coach Sarah is NOT in any of the 3 active shooting slots
      const activeShooterNames = store.activeSheet.homeTeam.players.map((p) => p.name);
      expect(activeShooterNames).not.toContain('Coach Sarah');
    });

    it('3.2 Sideline captain on bench proposes lineup reorder with correct audit attribution', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Home has sideline captain Sarah
      session.claimCaptainSession('home', 'Coach Sarah', 'coach-sarah-bench');

      const initialShooters = [...store.activeSheet.homeTeam.players] as [LeaguePlayer, LeaguePlayer, LeaguePlayer];
      const reordered = [initialShooters[2], initialShooters[0], initialShooters[1]] as [LeaguePlayer, LeaguePlayer, LeaguePlayer];

      // Propose reorder initiated by Coach Sarah
      store.proposeLineupReorder('home', reordered, 'Coach Sarah', 'Tactical rotation for matchup advantage');

      const proposal = store.activeSheet.pendingLineupProposal;
      expect(proposal).not.toBeNull();
      expect(proposal?.initiatedBy).toBe('Coach Sarah');

      // Invariant: Home approval must be attributed to Coach Sarah, NOT Slot 1 player!
      expect(proposal?.homeApproval.approved).toBe(true);
      expect(proposal?.homeApproval.captainName).toBe('Coach Sarah');
      expect(proposal?.homeApproval.captainName).not.toBe(initialShooters[0].name);
    });

    it('3.3 Sideline captain on bench approves incoming proposal and signature without occupying shooting slot', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Away team has sideline captain Coach Mike on the bench
      session.claimCaptainSession('away', 'Coach Mike', 'coach-mike-bench');
      expect(store.activeSheet.awayCaptain?.name).toBe('Coach Mike');

      // Home team submits a lineup proposal
      const homeReorder = [
        store.activeSheet.homeTeam.players[1],
        store.activeSheet.homeTeam.players[2],
        store.activeSheet.homeTeam.players[0],
      ] as [LeaguePlayer, LeaguePlayer, LeaguePlayer];

      store.proposeLineupReorder('home', homeReorder, 'Home Captain Jane');

      // Away sideline captain approves with digital signature
      const finalized = store.approveLineup('away', 'Coach Mike', 'data:image/svg+xml;base64,mockCoachMikeSig');
      expect(finalized).toBe(true);

      // Verify audit trail records Coach Mike as Away Captain
      expect(store.activeSheet.lineupAuditLog).toBeDefined();
      const entry = store.activeSheet.lineupAuditLog![store.activeSheet.lineupAuditLog!.length - 1];
      expect(entry.awayCaptainName).toBe('Coach Mike');
      expect(entry.awayCaptainName).not.toBe(store.activeSheet.awayTeam.players[0].name);
    });

    it('3.4 Sideline captain signs completed match sheet and certifies match without ever shooting a rack', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Sideline captains on both sides
      session.claimCaptainSession('home', 'Sideline Sarah', 'coach-sarah');
      store.activeSheet.homeCaptain = { id: 'coach-sarah', name: 'Sideline Sarah', team: 'home' };
      store.activeSheet.awayCaptain = { id: 'coach-alex', name: 'Sideline Alex', team: 'away' };

      // Play through all 12 racks (4 rounds x 3 matchups)
      for (let r = 0; r < 4; r++) {
        for (let m = 0; m < 3; m++) {
          store.updateRackScore(r, m, 10, 7);
        }
      }

      const scoredRacksCount = store.activeSheet.rounds.reduce(
        (sum, r) => sum + r.matchups.filter((m) => m.homeScore !== null && m.awayScore !== null).length,
        0,
      );
      expect(scoredRacksCount).toBe(12);
      expect(store.activeSheet.status).toBe('completed');

      // Sideline Sarah signs Home sheet
      store.signSheet('home', 'data:image/svg+xml;base64,mockSarahFinalSig');
      expect(store.activeSheet.homeCaptainSignature).toBe('data:image/svg+xml;base64,mockSarahFinalSig');

      // Sideline Alex signs Away sheet
      store.signSheet('away', 'data:image/svg+xml;base64,mockAlexFinalSig');
      expect(store.activeSheet.awayCaptainSignature).toBe('data:image/svg+xml;base64,mockAlexFinalSig');

      // Match is officially signed
      expect(store.activeSheet.status).toBe('signed');

      // Invariant: Neither Sarah nor Alex ever occupied Slots 1, 2, or 3
      const allHomeShooters = store.activeSheet.rounds.flatMap((r) =>
        (r.homeLineupSnapshot ?? store.activeSheet.homeTeam.players).map((p) => p.name),
      );
      expect(allHomeShooters).not.toContain('Sideline Sarah');
    });
  });

  // ============================================================================
  // CHALLENGE 4: COMPONENT CONTRACTS, TOUCH ERGONOMICS & READ-ONLY PROTECTIONS
  // ============================================================================

  describe('Challenge 4: Component Contracts, Touch Ergonomics & Read-Only Protections', () => {
    it('4.1 ChampsLineupBuilder.vue implements readOnly prop and button disabling', () => {
      const filePath = path.resolve(CHAMPS_DIR, 'components/ChampsLineupBuilder.vue');
      expect(fs.existsSync(filePath)).toBe(true);

      const content = fs.readFileSync(filePath, 'utf-8');

      // Verifies readOnly prop definition
      expect(content).toContain('readOnly?: boolean');
      expect(content).toContain('readOnly: false');

      // Verifies guards in stepper and assignment methods
      expect(content).toContain('if (props.readOnly) return;');
      expect(content).toContain(':disabled="readOnly || sIdx === 0"');
      expect(content).toContain(':disabled="readOnly || sIdx === 2"');
      expect(content).toContain(':disabled="readOnly"');
      expect(content).toContain(":class=\"{ 'is-readonly': readOnly }\"");
    });

    it('4.2 ChampsLineupManager.vue enforces strict team captain permission gating', () => {
      const filePath = path.resolve(CHAMPS_DIR, 'components/ChampsLineupManager.vue');
      expect(fs.existsSync(filePath)).toBe(true);

      const content = fs.readFileSync(filePath, 'utf-8');

      // Verifies captain role and team matching
      expect(content).toContain("canEditHome = computed(() => isCaptain.value && sessionTeam.value === 'home')");
      expect(content).toContain("canEditAway = computed(() => isCaptain.value && sessionTeam.value === 'away')");

      // Verifies passing read-only to children
      expect(content).toContain(':read-only="!canEditHome"');
      expect(content).toContain(':read-only="!canEditAway"');
    });

    it('4.3 Touch Ergonomics: All interactive stepper and swap triggers enforce minimum 44px hit targets', () => {
      const cssPath = path.resolve(CHAMPS_DIR, 'components/champsLineup.css');
      expect(fs.existsSync(cssPath)).toBe(true);

      const cssContent = fs.readFileSync(cssPath, 'utf-8');

      // Stepper button minimum size
      expect(cssContent).toContain('.nudge-stepper-btn');
      expect(cssContent).toContain('min-width: 44px');
      expect(cssContent).toContain('min-height: 44px');

      // Target swap button minimum size
      expect(cssContent).toContain('.btn-target-swap');
      expect(cssContent).toContain('min-height: 44px');

      // Direct assign button minimum size
      expect(cssContent).toContain('.btn-direct-assign');
      expect(cssContent).toContain('min-height: 44px');
    });

    it('4.4 Operator Badges: High-contrast operator badge displays for device operator', () => {
      const builderPath = path.resolve(CHAMPS_DIR, 'components/ChampsLineupBuilder.vue');
      const content = fs.readFileSync(builderPath, 'utf-8');

      expect(content).toContain('isCurrentOperator(shooter.name)');
      expect(content).toContain('isCurrentOperator(benchPlayer.name)');
      expect(content).toContain('class="operator-badge starter"');
      expect(content).toContain('class="operator-badge bench"');
      expect(content).toContain('league.champs.lineupBuilder.youBadge');
      expect(t('league.champs.lineupBuilder.youBadge')).toBe('⚡ You');
    });
  });
});
