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
import { useBracketStore } from '../../../../stores/bracketStore';
import { autoPopulateMatchSheet } from '../../engine/champsRosterPopulationEngine';
import { resetCanonicalHistoricalCache } from '../../engine/champsHistoricalSheetsEngine';
import {
  CHAMPS_LEAGUE_DEFAULT_CHANNEL,
  CHAMPS_LEAGUE_SHARED_SECRET,
  getActiveChannelId,
  getChannelSecret,
  setLeagueModeChannelActive,
} from '../../../../services/syncChannel';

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

  it('populates explicit date matchup for Newby\'s Week 11 and merges + notifies when opponent captain logs in', () => {
    const store = useChampsLeagueStore();
    const bracketStore = useBracketStore();
    const session = useChampsSession();

    const side = session.selectLeagueTeamAndPopulate("Newby's", '2026-11-12');
    expect(side).toBe('home');
    expect(store.activeSheet.fixtureId).toBe('W11-T1');
    expect(store.activeSheet.date).toBe('2026-11-12');
    expect(store.activeSheet.homeTeam.players.map((p) => p.name)).toEqual(['Paul', 'Mike S.', 'Dan']);

    const revBefore = store.activeSheet.revision || 0;
    session.claimCaptainSession('home', 'Paul', '1-p1', 'W11-T1', 1);
    expect((store.activeSheet.revision || 0)).toBeGreaterThan(revBefore);
    expect(store.activeSheet.homeCaptain?.name).toBe('Paul');

    // Simulate Opponent Away Captain logging in from second device without homeCaptain populated
    const remoteSheet = autoPopulateMatchSheet("Newby's", 'Alpha Cues', '2026-11-12');
    remoteSheet.awayCaptain = {
      team: 'away',
      name: 'Tony',
      playerId: '7-tony',
      claimedAt: new Date().toISOString(),
      isConnected: true,
    };
    remoteSheet.updatedAt = Date.now() + 1000;
    remoteSheet.revision = (store.activeSheet.revision || 0) + 1;

    store.syncRemoteSheet(remoteSheet);

    expect(store.activeSheet.homeCaptain?.name).toBe('Paul');
    expect(store.activeSheet.awayCaptain?.name).toBe('Tony');
    expect(bracketStore.notificationMessage).toContain('Away Captain Tony');
    expect(bracketStore.notificationMessage).toContain('logged in!');
  });

  it('converges #league devices onto shared channel/secret, bumps revision synchronously on lineup edits, and merges co-captain lineups', () => {
    setLeagueModeChannelActive(true);
    expect(getActiveChannelId()).toBe(CHAMPS_LEAGUE_DEFAULT_CHANNEL);
    expect(getChannelSecret(CHAMPS_LEAGUE_DEFAULT_CHANNEL)).toBe(CHAMPS_LEAGUE_SHARED_SECRET);

    const store = useChampsLeagueStore();
    const session = useChampsSession();
    session.selectLeagueTeamAndPopulate("Newby's", '2026-11-12');
    session.claimCaptainSession('home', 'Paul', '1-p1', 'W11-T1', 1);

    const revBeforeSub = store.activeSheet.revision || 0;
    // Lineup edit via substitutePlayer bumps revision and stamps homeSideUpdatedAt synchronously (before 60ms broadcast)
    store.substitutePlayer('home', 0, { id: '1-dan', name: 'Dan', handicap: 8, isSub: false });
    expect((store.activeSheet.revision || 0)).toBeGreaterThan(revBeforeSub);
    expect(store.activeSheet.homeSideUpdatedAt).toBeGreaterThan(0);

    // Remote Samsung S25 sends Away captain + customized Away lineup (without knowing about Paul's swap or homeCaptain)
    const remoteS25 = autoPopulateMatchSheet("Newby's", 'Alpha Cues', '2026-11-12');
    remoteS25.awayCaptain = {
      team: 'away',
      name: 'Tony',
      playerId: '7-tony',
      claimedAt: new Date().toISOString(),
      isConnected: true,
    };
    remoteS25.awayTeam.players = [
      { id: 'sub-bud', name: 'Bud', handicap: 8, isSub: true },
      { id: '7-kyle', name: 'Kyle', handicap: 7 },
      { id: '7-tony', name: 'Tony', handicap: 6 },
    ];
    remoteS25.awaySideUpdatedAt = Date.now() + 5000;
    remoteS25.updatedAt = Date.now() + 5000;
    remoteS25.revision = 1;

    store.syncRemoteSheet(remoteS25);

    // Both Home Captain's swap (Dan at Slot 1) AND Away Captain's swap (Bud at Slot 1 + Tony captain) survive!
    expect(store.activeSheet.homeCaptain?.name).toBe('Paul');
    expect(store.activeSheet.awayCaptain?.name).toBe('Tony');
    expect(store.activeSheet.homeTeam.players[0].name).toBe('Dan');
    expect(store.activeSheet.awayTeam.players[0].name).toBe('Bud');
    setLeagueModeChannelActive(false);
  });

  it('infers opponent scores from single-team entry (<10 -> 10, 10 -> 0) and auto-fills rounds', () => {
    const store = useChampsLeagueStore();
    store.resetSheet();

    // Enter only Home team's rack scores (null on Away)
    store.updateRackScore(0, 0, 6, null);
    expect(store.activeSheet.rounds[0].matchups[0].homeScore).toBe(6);
    expect(store.activeSheet.rounds[0].matchups[0].awayScore).toBe(10);

    store.updateRackScore(0, 1, 10, null);
    expect(store.activeSheet.rounds[0].matchups[1].homeScore).toBe(10);
    expect(store.activeSheet.rounds[0].matchups[1].awayScore).toBe(0);

    // Explicit loser score on Away is preserved if Home wins 10
    store.updateRackScore(0, 2, null, 7);
    expect(store.activeSheet.rounds[0].matchups[2].homeScore).toBe(10);
    expect(store.activeSheet.rounds[0].matchups[2].awayScore).toBe(7);
  });

  it('unlocks past scoresheet for editing, updates liveSheets, and propagates to subsequent device login', async () => {
    const store = useChampsLeagueStore();

    // Open historical Week 3 fixture
    const opened = await store.viewHistoricalScoresheet('W3-T1');
    expect(opened).toBe(true);
    expect(store.isHistoricalView).toBe(true);
    expect(store.isScorebookEditUnlocked).toBe(false);

    // Unlock scorebook editing
    store.unlockSheetForEditing();
    expect(store.isScorebookEditUnlocked).toBe(true);
    expect(store.isHistoricalView).toBe(false);
    expect(store.activeSheet.id).toBe('sheet-W3-T1');

    // Update past rack score (Home scored 7, opponent auto-fills 10)
    store.updateRackScore(0, 0, 7, null);
    store.flushPersistImmediately();

    const editedSheet = JSON.parse(JSON.stringify(store.liveSheets['W3-T1']));
    expect(editedSheet.rounds[0].matchups[0].homeScore).toBe(7);
    expect(editedSheet.rounds[0].matchups[0].awayScore).toBe(10);

    // Subsequent phone login initializes fresh store and receives liveChampsSheets sync
    setActivePinia(createPinia());
    const phone2Store = useChampsLeagueStore();
    phone2Store.syncRemoteSheet(editedSheet);

    const viewedOnPhone2 = await phone2Store.viewHistoricalScoresheet('W3-T1');
    expect(viewedOnPhone2).toBe(true);
    expect(phone2Store.activeSheet.rounds[0].matchups[0].homeScore).toBe(7);
    expect(phone2Store.activeSheet.rounds[0].matchups[0].awayScore).toBe(10);
    resetCanonicalHistoricalCache();
  });

  it('propagates lineup substitutions and approved lineup proposals across two phones even with clock skew', () => {
    // Phone 1 claims Home Captain and edits Home lineup after receiving a future-clocked remote snapshot
    const phone1Store = useChampsLeagueStore();
    const phone1Session = useChampsSession();
    phone1Session.selectLeagueTeamAndPopulate("Newby's", '2026-11-12');
    phone1Session.claimCaptainSession('home', 'Paul', '1-p1', 'W11-T1', 1);

    // Simulate Phone 2 having a clock 60s ahead and touching homeSideUpdatedAt (e.g. auto-fill)
    const futureSnapshot = JSON.parse(JSON.stringify(phone1Store.activeSheet));
    futureSnapshot.awayCaptain = {
      team: 'away',
      name: 'Tony',
      playerId: '7-tony',
      claimedAt: new Date().toISOString(),
      isConnected: true,
    };
    futureSnapshot.homeSideUpdatedAt = Date.now() + 60_000;
    futureSnapshot.awaySideUpdatedAt = Date.now() + 60_000;
    futureSnapshot.updatedAt = Date.now() + 60_000;
    futureSnapshot.revision = (phone1Store.activeSheet.revision || 0) + 1;
    phone1Store.syncRemoteSheet(futureSnapshot);

    // Phone 1 substitutes a player into Slot 1; monotonic side timestamp must advance past +60s
    const tsBefore = phone1Store.activeSheet.homeSideUpdatedAt || 0;
    phone1Store.substitutePlayer('home', 0, { id: '1-bill', name: 'Bill', handicap: 6, isSub: false });
    expect(phone1Store.activeSheet.homeSideUpdatedAt).toBeGreaterThan(tsBefore);
    const afterSubSnapshot = JSON.parse(JSON.stringify(phone1Store.activeSheet));

    // Phone 2 receives Phone 1's substitution even though Phone 2's local sheet had +60s timestamps
    setActivePinia(createPinia());
    const phone2Store = useChampsLeagueStore();
    phone2Store.syncRemoteSheet(futureSnapshot);
    phone2Store.syncRemoteSheet(afterSubSnapshot);
    expect(phone2Store.activeSheet.homeTeam.players[0].name).toBe('Bill');

    // Dual-captain approved lineup proposal also advances homeSideUpdatedAt and syncs to Phone 2
    const reordered: [typeof phone1Store.activeSheet.homeTeam.players[0], typeof phone1Store.activeSheet.homeTeam.players[1], typeof phone1Store.activeSheet.homeTeam.players[2]] = [
      phone1Store.activeSheet.homeTeam.players[1],
      phone1Store.activeSheet.homeTeam.players[0],
      phone1Store.activeSheet.homeTeam.players[2],
    ];
    const tsBeforeProposal = phone1Store.activeSheet.homeSideUpdatedAt || 0;
    phone1Store.proposeLineupReorder('home', reordered, 'Paul', 'Swap slots');
    const approved = phone1Store.approveLineup('away', 'Tony');
    expect(approved).toBe(true);
    expect(phone1Store.activeSheet.homeSideUpdatedAt).toBeGreaterThan(tsBeforeProposal);

    const afterApprovalSnapshot = JSON.parse(JSON.stringify(phone1Store.activeSheet));
    phone2Store.syncRemoteSheet(afterApprovalSnapshot);
    expect(phone2Store.activeSheet.homeTeam.players[0].name).toBe(reordered[0].name);
  });
});
