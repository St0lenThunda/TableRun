/**
 * @file useChampsSession.test.ts
 * @description Comprehensive Vitest unit tests for the Champs League device session composable,
 * captain responsibility warning, and player routing.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useChampsSession } from '../useChampsSession';
import { useChampsLeagueStore } from '../../stores/champsLeagueStore';

describe('useChampsSession Composable', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    // Clear localStorage mockup
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
    const session = useChampsSession();
    session.clearSession();
  });

  it('initializes with no session by default', () => {
    const session = useChampsSession();
    expect(session.hasSession.value).toBe(false);
    expect(session.isCaptain.value).toBe(false);
    expect(session.isPlayer.value).toBe(false);
    expect(session.sessionTeam.value).toBeNull();
    expect(session.sessionPlayerName.value).toBe('');
  });

  it('correctly reports captain establishment for home and away teams', () => {
    const store = useChampsLeagueStore();
    const session = useChampsSession();

    // Default sheet has unclaimed captains
    expect(session.isTeamCaptainEstablished('home')).toBe(false);
    expect(session.isTeamCaptainEstablished('away')).toBe(false);
    expect(session.getTeamCaptainName('home')).toBeNull();

    // Claim home captain
    session.claimCaptainSession('home', 'Travis', 'h1');
    expect(session.isTeamCaptainEstablished('home')).toBe(true);
    expect(session.getTeamCaptainName('home')).toBe('Travis');
    expect(session.isTeamCaptainEstablished('away')).toBe(false);
    expect(store.activeSheet.homeCaptain?.name).toBe('Travis');
  });

  it('grants CAPTAIN role when player accepts captain responsibility', () => {
    const session = useChampsSession();

    session.claimCaptainSession('home', 'Michael', 'h2');

    expect(session.hasSession.value).toBe(true);
    expect(session.isCaptain.value).toBe(true);
    expect(session.isPlayer.value).toBe(false);
    expect(session.sessionTeam.value).toBe('home');
    expect(session.sessionPlayerName.value).toBe('Michael');
  });

  it('grants PLAYER role when teammate joins after captain is established', () => {
    const session = useChampsSession();

    // Player joins as regular teammate
    session.joinAsPlayerSession('home', 'Matt', 'h3');

    expect(session.hasSession.value).toBe(true);
    expect(session.isCaptain.value).toBe(false);
    expect(session.isPlayer.value).toBe(true);
    expect(session.sessionTeam.value).toBe('home');
    expect(session.sessionPlayerName.value).toBe('Matt');
  });

  it('allows clearing session to switch teams or re-pick profile', () => {
    const session = useChampsSession();

    session.claimCaptainSession('away', 'Tony', 'a1');
    expect(session.isCaptain.value).toBe(true);

    // Switch team/clear session
    session.clearSession();

    expect(session.hasSession.value).toBe(false);
    expect(session.isCaptain.value).toBe(false);
    expect(session.isPlayer.value).toBe(false);
    expect(session.isTeamPickerOpen.value).toBe(true);
  });

  it('auto-populates the match lineup and opponent when a league team is chosen', () => {
    const store = useChampsLeagueStore();
    const session = useChampsSession();

    const side = session.selectLeagueTeamAndPopulate('Da Pooligans');
    expect(['home', 'away']).toContain(side);

    const chosenTeam = side === 'home' ? store.activeSheet.homeTeam : store.activeSheet.awayTeam;
    expect(chosenTeam.name).toBe('Da Pooligans');
    expect(chosenTeam.players).toHaveLength(3);
    expect(chosenTeam.players[0].handicap).toBeGreaterThan(0);

    // Selecting a team already on the active sheet preserves existing captain state
    session.claimCaptainSession(side, chosenTeam.players[0].name, chosenTeam.players[0].id);
    const sameSide = session.selectLeagueTeamAndPopulate('Da Pooligans');
    expect(sameSide).toBe(side);
    expect(session.isTeamCaptainEstablished(side)).toBe(true);
  });

  it('binds fixtureId and tableNumber to captain session and protects other tables in spectator mode', async () => {
    const store = useChampsLeagueStore();
    const session = useChampsSession();

    // Start a fixture on Table 1
    await store.switchActiveFixture('W10-T1');
    expect(store.activeSheet.fixtureId).toBe('W10-T1');

    // Claim captain on Table 1
    session.claimCaptainSession('home', 'Paul', 'p1', 'W10-T1', 1);

    expect(session.isCaptain.value).toBe(true);
    expect(session.isViewingOwnTable.value).toBe(true);
    expect(session.myCaptainFixtureId.value).toBe('W10-T1');
    expect(session.myCaptainTableNumber.value).toBe(1);

    // Now switch to Table 3 to inspect competitors' scores
    await store.switchActiveFixture('W10-T3');
    expect(store.activeSheet.fixtureId).toBe('W10-T3');

    // On Table 3, this device is NOT the captain (protects against accidental edits)
    expect(session.isCaptain.value).toBe(false);
    expect(session.isCaptainOfAnyFixture.value).toBe(true);
    expect(session.isViewingOwnTable.value).toBe(false);

    // Switch back to Table 1 -> Captain privileges restored
    await store.switchActiveFixture('W10-T1');
    expect(session.isCaptain.value).toBe(true);
    expect(session.isViewingOwnTable.value).toBe(true);
  });

  it('correctly reports view mode roles across all lifecycle states', async () => {
    const store = useChampsLeagueStore();
    const session = useChampsSession();

    // 1. Initial State: Unassigned Spectator
    expect(session.hasSession.value).toBe(false);
    expect(session.isCaptain.value).toBe(false);
    expect(session.isPlayer.value).toBe(false);

    // 2. Player View
    session.joinAsPlayerSession('away', 'Dave', 'd1');
    expect(session.hasSession.value).toBe(true);
    expect(session.isPlayer.value).toBe(true);
    expect(session.isCaptain.value).toBe(false);

    // 3. Captain on Own Table
    await store.switchActiveFixture('W10-T2');
    session.claimCaptainSession('home', 'Captain Bob', 'cb1', 'W10-T2', 2);
    expect(session.isCaptain.value).toBe(true);
    expect(session.isViewingOwnTable.value).toBe(true);

    // 4. Cross-Table Spectator
    await store.switchActiveFixture('W10-T1');
    expect(session.isCaptain.value).toBe(false);
    expect(session.isViewingOwnTable.value).toBe(false);
    expect(session.myCaptainTableNumber.value).toBe(2);

    // 5. Historical Archive View
    await store.viewHistoricalScoresheet('W9-T1');
    expect(store.isHistoricalView).toBe(true);
    store.exitHistoricalView();
    expect(store.isHistoricalView).toBe(false);
  });

  it('exposes explicit device operator semantic aliases (deviceOperatorName, deviceRole, claimedTeamSide)', () => {
    const session = useChampsSession();

    expect(session.deviceOperatorName.value).toBe('');
    expect(session.deviceRole.value).toBeNull();
    expect(session.claimedTeamSide.value).toBeNull();

    session.claimCaptainSession('home', 'Captain Dave', 'p-dave');

    expect(session.deviceOperatorName.value).toBe('Captain Dave');
    expect(session.deviceRole.value).toBe('CAPTAIN');
    expect(session.claimedTeamSide.value).toBe('home');

    // Also test player join
    session.joinAsPlayerSession('away', 'Player Alice', 'p-alice');
    expect(session.deviceOperatorName.value).toBe('Player Alice');
    expect(session.deviceRole.value).toBe('PLAYER');
    expect(session.claimedTeamSide.value).toBe('away');
  });

  it('keeps team picker open when closePicker is set to false during captain or player claim', () => {
    const session = useChampsSession();
    session.openTeamPicker();
    expect(session.isTeamPickerOpen.value).toBe(true);

    // Step 1: Captain accepts warning, binding session while keeping picker open for Lineup Hub
    session.claimCaptainSession('home', 'Coach Dave', 'p-coach', 'W10-T1', 1, false);

    expect(session.hasSession.value).toBe(true);
    expect(session.isCaptain.value).toBe(true);
    expect(session.isTeamPickerOpen.value).toBe(true);

    // Now test default closePicker = true closes modal
    session.claimCaptainSession('home', 'Coach Dave', 'p-coach', 'W10-T1', 1, true);
    expect(session.isTeamPickerOpen.value).toBe(false);

    // Player join with closePicker = false
    session.openTeamPicker();
    session.joinAsPlayerSession('away', 'Spectator Sam', 'p-sam', 'W10-T1', 1, false);
    expect(session.isTeamPickerOpen.value).toBe(true);
  });
});
