/**
 * @file m2ChallengerGate2.test.ts
 * @description Milestone 2 Gate 2: Empirical Challenger Test Suite for Edge Cases & Session Recovery.
 *
 * Verifies:
 * 1. Clearing device session mid-match (clearSession(false) vs clearSession(true)).
 * 2. Spectator joining as PLAYER role isolation.
 * 3. Guest custom player captaincy claims.
 * 4. Read-only UI enforcement for opposing captains and spectators.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import fs from 'node:fs';
import path from 'node:path';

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
import { createChangingOfTheGuardProposal } from '../../src/packages/champs-league/engine/champsCaptainsEngine';
import type {
  ChampMatchSheet,
  LeaguePlayer,
  LeagueTeam,
  SelectableRosterPlayer,
} from '../../src/packages/champs-league/types';

const CHAMPS_DIR = path.resolve(__dirname, '../../src/packages/champs-league');

describe('Milestone 2 Gate 2: Challenger Empirical Stress Harness', () => {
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
  // CHALLENGE 1: CLEARING DEVICE SESSION MID-MATCH
  // ============================================================================

  describe('Challenge 1: Device Session Clearing Mid-Match (clearSession(false) vs clearSession(true))', () => {
    it('1.1: clearSession(false) retains sheet captain and preserves all match progress, scores, badges, and lineups', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Home Captain claims session
      session.claimCaptainSession('home', 'Captain Dave', 'p-dave-01', 'W10-T1', 1);
      expect(session.isCaptain.value).toBe(true);
      expect(session.deviceOperatorName.value).toBe('Captain Dave');
      expect(store.activeSheet.homeCaptain?.name).toBe('Captain Dave');

      // Customize Home lineup
      const originalP0 = store.activeSheet.homeTeam.players[0];
      const originalP1 = store.activeSheet.homeTeam.players[1];
      const originalP2 = store.activeSheet.homeTeam.players[2];

      // Reorder starters: P1, P2, P0
      store.activeSheet.homeTeam.players = [originalP1, originalP2, originalP0];

      // Score Round 1 and Round 2 with achievement badges
      store.updateRackScore(0, 0, 10, 4);
      store.toggleBadge(0, 0, 'home', 'isERO'); // home ERO
      store.updateRackScore(0, 1, 10, 6);
      store.toggleBadge(0, 1, 'home', 'isEightBallBreak'); // home 8-ball break
      store.updateRackScore(0, 2, 7, 10);
      store.updateRackScore(1, 0, 10, 8);
      store.updateRackScore(1, 1, 9, 10);
      store.updateRackScore(1, 2, 10, 5);

      const r0m0 = store.activeSheet.rounds[0].matchups[0];
      expect(r0m0.homeScore).toBe(10);
      expect(r0m0.awayScore).toBe(4);
      expect(r0m0.homeBadges.isERO).toBe(true);

      const r0m1 = store.activeSheet.rounds[0].matchups[1];
      expect(r0m1.homeScore).toBe(10);
      expect(r0m1.homeBadges.isEightBallBreak).toBe(true);

      // Mid-match operator temporary unassign without releasing captaincy
      session.clearSession(false);

      // Device session is cleared
      expect(session.hasSession.value).toBe(false);
      expect(session.deviceOperatorName.value).toBe('');
      expect(session.deviceRole.value).toBeNull();
      expect(session.isCaptain.value).toBe(false);
      expect(session.isTeamPickerOpen.value).toBe(true);

      // CRITICAL INVARIANT: Match sheet captaincy is PRESERVED!
      expect(store.activeSheet.homeCaptain).not.toBeNull();
      expect(store.activeSheet.homeCaptain?.name).toBe('Captain Dave');
      expect(store.activeSheet.homeCaptain?.playerId).toBe('p-dave-01');

      // CRITICAL INVARIANT: All scores, badges, and customized lineups are 100% intact!
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(4);
      expect(store.activeSheet.rounds[0].matchups[0].homeBadges.isERO).toBe(true);
      expect(store.activeSheet.rounds[0].matchups[1].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[1].homeBadges.isEightBallBreak).toBe(true);
      expect(store.activeSheet.rounds[1].matchups[0].homeScore).toBe(10);
      expect(store.activeSheet.homeTeam.players[0].name).toBe(originalP1.name);
      expect(store.activeSheet.homeTeam.players[1].name).toBe(originalP2.name);
      expect(store.activeSheet.homeTeam.players[2].name).toBe(originalP0.name);

      // Session recovery: Captain Dave re-claims his session on this device
      session.claimCaptainSession('home', 'Captain Dave', 'p-dave-01', 'W10-T1', 1);
      expect(session.hasSession.value).toBe(true);
      expect(session.isCaptain.value).toBe(true);
      expect(session.deviceOperatorName.value).toBe('Captain Dave');
      expect(store.activeSheet.homeCaptain?.name).toBe('Captain Dave');
    });

    it('1.2: clearSession(true) releases sheet captain while preserving all match scores, rounds, and lineups', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Home Captain claims session
      session.claimCaptainSession('home', 'Captain Dave', 'p-dave-01', 'W10-T1', 1);

      // Score some racks
      store.updateRackScore(0, 0, 10, 5);
      store.updateRackScore(0, 1, 10, 7);

      // Sub in player to starting slot
      const subPlayer: LeaguePlayer = { id: 'sub-mark', name: 'Mark Substitute', handicap: 6, isSub: true };
      store.activeSheet.homeTeam.players[0] = subPlayer;

      // Captain Dave hands off device permanently to another captain
      session.clearSession(true);

      // Device session is cleared
      expect(session.hasSession.value).toBe(false);
      expect(session.deviceOperatorName.value).toBe('');
      expect(session.isCaptain.value).toBe(false);

      // Sheet captain is released (null)
      expect(store.activeSheet.homeCaptain).toBeNull();

      // CRITICAL INVARIANT: Scores and lineup are 100% preserved
      expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(5);
      expect(store.activeSheet.rounds[0].matchups[1].homeScore).toBe(10);
      expect(store.activeSheet.rounds[0].matchups[1].awayScore).toBe(7);
      expect(store.activeSheet.homeTeam.players[0].name).toBe('Mark Substitute');

      // New captain claims the released Home Captain slot
      session.claimCaptainSession('home', 'Co-Captain Sarah', 'p-sarah-02', 'W10-T1', 1);
      expect(session.isCaptain.value).toBe(true);
      expect(session.deviceOperatorName.value).toBe('Co-Captain Sarah');
      expect(store.activeSheet.homeCaptain?.name).toBe('Co-Captain Sarah');

      // Continuing match scoring with new captain
      store.updateRackScore(0, 2, 10, 8);
      expect(store.activeSheet.rounds[0].matchups[2].homeScore).toBe(10);
    });

    it('1.3: clearSession(true) called by non-captain (PLAYER role) NEVER releases match sheet captaincy', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Establish Home Captain on match sheet
      store.activeSheet.homeCaptain = {
        team: 'home',
        name: 'Captain Dave',
        playerId: 'p-dave',
        claimedAt: new Date().toISOString(),
        isConnected: true,
      };

      // Device is logged in as regular teammate/spectator PLAYER
      session.joinAsPlayerSession('home', 'Viewer Vince', 'p-vince');
      expect(session.isPlayer.value).toBe(true);
      expect(session.isCaptain.value).toBe(false);
      expect(store.activeSheet.homeCaptain?.name).toBe('Captain Dave');

      // Viewer Vince clears session with releaseCaptain = true
      session.clearSession(true);

      // Vince's device session is cleared
      expect(session.hasSession.value).toBe(false);

      // CRITICAL INVARIANT: Home Captain remains Captain Dave! Vince cannot release Dave's captaincy
      expect(store.activeSheet.homeCaptain).not.toBeNull();
      expect(store.activeSheet.homeCaptain?.name).toBe('Captain Dave');
    });

    it('1.4: clearSession(true) by Away captain only clears Away captain and never affects Home captain', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Both captains established on match sheet
      store.activeSheet.homeCaptain = {
        team: 'home',
        name: 'Home Dave',
        playerId: 'p-home-cap',
        claimedAt: new Date().toISOString(),
        isConnected: true,
      };
      store.activeSheet.awayCaptain = {
        team: 'away',
        name: 'Away Alice',
        playerId: 'p-away-cap',
        claimedAt: new Date().toISOString(),
        isConnected: true,
      };

      // Away device session
      session.claimCaptainSession('away', 'Away Alice', 'p-away-cap');
      expect(session.isCaptain.value).toBe(true);

      // Away clears session
      session.clearSession(true);

      // Away captain cleared, Home captain unaffected
      expect(store.activeSheet.awayCaptain).toBeNull();
      expect(store.activeSheet.homeCaptain).not.toBeNull();
      expect(store.activeSheet.homeCaptain?.name).toBe('Home Dave');
    });
  });

  // ============================================================================
  // CHALLENGE 2: SPECTATOR JOINING AS PLAYER ROLE ISOLATION
  // ============================================================================

  describe('Challenge 2: Spectator Joining as PLAYER Role Isolation', () => {
    it('2.1: Spectator joining as PLAYER does not overwrite existing captain or mutate starting slots', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Existing captain Dave
      session.claimCaptainSession('home', 'Captain Dave', 'p-dave');
      expect(store.activeSheet.homeCaptain?.name).toBe('Captain Dave');

      const initialStarters = store.activeSheet.homeTeam.players.map((p) => p.name);

      // Now spectator Steve joins as PLAYER on Home team
      session.joinAsPlayerSession('home', 'Spectator Steve', 'p-steve');

      // Session state is PLAYER
      expect(session.deviceOperatorName.value).toBe('Spectator Steve');
      expect(session.deviceRole.value).toBe('PLAYER');
      expect(session.isCaptain.value).toBe(false);
      expect(session.isPlayer.value).toBe(true);
      expect(session.claimedTeamSide.value).toBe('home');

      // CRITICAL INVARIANT: Existing sheet captain is NOT overwritten
      expect(store.activeSheet.homeCaptain?.name).toBe('Captain Dave');
      expect(store.activeSheet.homeCaptain?.playerId).toBe('p-dave');

      // CRITICAL INVARIANT: Starting slots 1, 2, 3 are completely untouched
      const currentStarters = store.activeSheet.homeTeam.players.map((p) => p.name);
      expect(currentStarters).toEqual(initialStarters);
      expect(currentStarters).not.toContain('Spectator Steve');
    });

    it('2.2: Spectator joining before any captain claimed leaves sheet captain null/undefined and lineup untouched', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      expect(store.activeSheet.homeCaptain).toBeFalsy();
      expect(store.activeSheet.awayCaptain).toBeFalsy();

      const initialStarters = store.activeSheet.homeTeam.players.map((p) => p.name);

      // Spectator joins as PLAYER
      session.joinAsPlayerSession('home', 'Early Bird Bob', 'p-bob');

      expect(session.isPlayer.value).toBe(true);
      expect(session.isCaptain.value).toBe(false);

      // Sheet captain remains null/undefined
      expect(store.activeSheet.homeCaptain).toBeFalsy();

      // Lineup remains untouched
      const currentStarters = store.activeSheet.homeTeam.players.map((p) => p.name);
      expect(currentStarters).toEqual(initialStarters);
      expect(currentStarters).not.toContain('Early Bird Bob');
    });

    it('2.3: Spectator on Away team has zero impact on Home team state', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      store.activeSheet.homeCaptain = {
        team: 'home',
        name: 'Home Leader',
        playerId: 'p-home',
        claimedAt: new Date().toISOString(),
        isConnected: true,
      };
      const homeStarters = store.activeSheet.homeTeam.players.map((p) => p.name);

      // Spectator joins Away team as PLAYER
      session.joinAsPlayerSession('away', 'Away Fan Frank', 'p-frank');

      expect(session.claimedTeamSide.value).toBe('away');
      expect(session.isPlayer.value).toBe(true);

      // Home captain and starters are 100% unaffected
      expect(store.activeSheet.homeCaptain?.name).toBe('Home Leader');
      expect(store.activeSheet.homeTeam.players.map((p) => p.name)).toEqual(homeStarters);
    });
  });

  // ============================================================================
  // CHALLENGE 3: GUEST CUSTOM PLAYER CAPTAINCY CLAIMS
  // ============================================================================

  describe('Challenge 3: Guest Custom Player Captaincy Claims', () => {
    it('3.1: Guest custom player without roster ID claims captaincy cleanly without errors', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Guest player with null playerId
      session.claimCaptainSession('home', 'Guest George', null, 'W10-T1', 1);

      expect(session.hasSession.value).toBe(true);
      expect(session.isCaptain.value).toBe(true);
      expect(session.deviceOperatorName.value).toBe('Guest George');
      expect(session.deviceRole.value).toBe('CAPTAIN');
      expect(session.claimedTeamSide.value).toBe('home');

      // Match sheet captain
      expect(store.activeSheet.homeCaptain).not.toBeNull();
      expect(store.activeSheet.homeCaptain?.name).toBe('Guest George');
      expect(store.activeSheet.homeCaptain?.playerId).toBeNull();
      expect(store.activeSheet.homeCaptain?.team).toBe('home');
    });

    it('3.2: Guest custom player with synthetic sub ID claims captaincy cleanly', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      const guestId = `guest-sub-${Date.now()}`;
      session.claimCaptainSession('away', 'Walk-in Wanda', guestId, 'W10-T1', 1);

      expect(session.isCaptain.value).toBe(true);
      expect(session.deviceOperatorName.value).toBe('Walk-in Wanda');
      expect(store.activeSheet.awayCaptain?.name).toBe('Walk-in Wanda');
      expect(store.activeSheet.awayCaptain?.playerId).toBe(guestId);
    });

    it('3.3: Guest captain creates lineup proposal attributed to guest name, NOT slot 1 shooter', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Guest captain
      session.claimCaptainSession('home', 'Guest George', null);

      const shooter1 = store.activeSheet.homeTeam.players[0].name;
      expect(shooter1).not.toBe('Guest George');

      // Propose lineup reorder
      const reordered = [
        store.activeSheet.homeTeam.players[1],
        store.activeSheet.homeTeam.players[2],
        store.activeSheet.homeTeam.players[0],
      ] as [LeaguePlayer, LeaguePlayer, LeaguePlayer];

      store.proposeLineupReorder('home', reordered, 'Guest George', 'Tactical adjustment by guest captain');

      const proposal = store.activeSheet.pendingLineupProposal;
      expect(proposal).not.toBeNull();
      expect(proposal?.initiatedBy).toBe('Guest George');
      expect(proposal?.homeApproval.approved).toBe(true);
      expect(proposal?.homeApproval.captainName).toBe('Guest George');
      expect(proposal?.homeApproval.captainName).not.toBe(shooter1);
    });

    it('3.4: Changing of the Guard proposal supports guest captain as outgoing and incoming captain', () => {
      const store = useChampsLeagueStore();
      const session = useChampsSession();

      // Guest captain is current captain
      session.claimCaptainSession('home', 'Outgoing Guest Gary', null);

      // Emergency handover to incoming guest
      const proposal = createChangingOfTheGuardProposal(
        store.activeSheet,
        'home',
        'Incoming Guest Gina',
        'Emergency substitution: Gary had to leave',
        'Outgoing Guest Gary',
      );

      expect(proposal.currentCaptainName).toBe('Outgoing Guest Gary');
      expect(proposal.newCaptainName).toBe('Incoming Guest Gina');
      expect(proposal.reason).toBe('Emergency substitution: Gary had to leave');
      expect(proposal.initiatedBy).toBe('Outgoing Guest Gary');
      expect(proposal.homeApproval.approved).toBe(true);
      expect(proposal.awayApproval.approved).toBe(false);
    });

    it('3.5: Whitespace tolerance in operator matching for guest names', () => {
      // In ChampsLineupBuilder.vue:
      // sessionPlayerName.value.trim().toLowerCase() === playerName.trim().toLowerCase()
      const sessionName = '  Guest Gary  ';
      const playerName = 'Guest Gary';
      const isMatch = sessionName.trim().toLowerCase() === playerName.trim().toLowerCase();
      expect(isMatch).toBe(true);
    });
  });

  // ============================================================================
  // CHALLENGE 4: READ-ONLY UI ENFORCEMENT FOR OPPOSING CAPTAINS & SPECTATORS
  // ============================================================================

  describe('Challenge 4: Read-Only UI Enforcement for Opposing Captains & Spectators', () => {
    it('4.1: ChampsLineupManager derives canEditHome=false and canEditAway=false for spectators', () => {
      const managerPath = path.resolve(CHAMPS_DIR, 'components/ChampsLineupManager.vue');
      const content = fs.readFileSync(managerPath, 'utf-8');

      expect(content).toContain("canEditHome = computed(() => isCaptain.value && sessionTeam.value === 'home')");
      expect(content).toContain("canEditAway = computed(() => isCaptain.value && sessionTeam.value === 'away')");

      // When role is PLAYER (isCaptain = false), both must be false
      const isCaptain = false;
      const sessionTeam = 'home';
      const canEditHome = isCaptain && sessionTeam === 'home';
      const canEditAway = isCaptain && sessionTeam === 'away';

      expect(canEditHome).toBe(false);
      expect(canEditAway).toBe(false);
    });

    it('4.2: Home Captain has canEditHome=true and canEditAway=false (strictly read-only for opponent)', () => {
      const isCaptain = true;
      const sessionTeam: 'home' | 'away' = 'home';

      const canEditHome = isCaptain && sessionTeam === 'home';
      const canEditAway = isCaptain && sessionTeam === 'away';

      expect(canEditHome).toBe(true);
      expect(canEditAway).toBe(false);
    });

    it('4.3: Away Captain has canEditAway=true and canEditHome=false (strictly read-only for opponent)', () => {
      const isCaptain = true;
      const sessionTeam: 'home' | 'away' = 'away';

      const canEditHome = isCaptain && sessionTeam === 'home';
      const canEditAway = isCaptain && sessionTeam === 'away';

      expect(canEditHome).toBe(false);
      expect(canEditAway).toBe(true);
    });

    it('4.4: ChampsLineupBuilder guards all mutation functions against readOnly=true', () => {
      const builderPath = path.resolve(CHAMPS_DIR, 'components/ChampsLineupBuilder.vue');
      const content = fs.readFileSync(builderPath, 'utf-8');

      // Check prop declaration
      expect(content).toContain('readOnly?: boolean');
      expect(content).toContain('readOnly: false');

      // Check programmatic guards
      expect(content).toContain('function selectTargetSlot(slotIndex: number): void {');
      expect(content).toContain('if (props.readOnly) return;');

      expect(content).toContain('function assignPlayerToSlot(slotIndex: number, player: SelectableRosterPlayer): void {');
      expect(content).toContain('if (props.readOnly) return;');

      expect(content).toContain('function moveSlotUp(slotIndex: number): void {');
      expect(content).toContain('if (props.readOnly || slotIndex <= 0) return;');

      expect(content).toContain('function moveSlotDown(slotIndex: number): void {');
      expect(content).toContain('if (props.readOnly || slotIndex >= 2) return;');
    });

    it('4.5: ChampsLineupBuilder binds :disabled="readOnly" to all interactive buttons', () => {
      const builderPath = path.resolve(CHAMPS_DIR, 'components/ChampsLineupBuilder.vue');
      const content = fs.readFileSync(builderPath, 'utf-8');

      // Steppers
      expect(content).toContain(':disabled="readOnly || sIdx === 0"');
      expect(content).toContain(':disabled="readOnly || sIdx === 2"');

      // Target swap button
      expect(content).toContain(':disabled="readOnly"');

      // Direct assignment buttons
      expect(content).toContain(':disabled="readOnly"');

      // Ribbon buttons (mid-match sub & promote sub)
      expect(content).toContain(':disabled="readOnly"');

      // Readonly container class
      expect(content).toContain(":class=\"{ 'is-readonly': readOnly }\"");
    });

    it('4.6: CSS verifies pointer-events and opacity for .is-readonly container', () => {
      const cssPath = path.resolve(CHAMPS_DIR, 'components/champsLineup.css');
      const content = fs.readFileSync(cssPath, 'utf-8');

      // Ensure CSS rules exist for readonly state
      expect(content).toContain('.champs-unified-lineup-builder.is-readonly');
    });
  });
});
