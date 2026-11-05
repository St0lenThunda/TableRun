/**
 * @file index.ts
 * @description Public API and Addon Package Manifest for Champ's 8-Ball League.
 *
 * Plug-and-Play Contract:
 * Provides a digital score sheet replacement for 3-player, 4-round round-robin 8-ball leagues
 * with automated 10-point scoring, handicap difference bonuses, achievement badges (10-0, ERO, 8OB),
 * and dual captain touch signatures.
 */

export * from './types';
export * from './engine/champsLeagueEngine';
export * from './engine/champsSeasonEngine';
export * from './engine/champsScheduleEngine';
export * from './engine/champsScheduleCalendarEngine';
export * from './engine/champsCaptainsEngine';
export * from './engine/champsRoundLineupEngine';
export * from './engine/champsLineupEngine';
export * from './engine/champsRosterPopulationEngine';
export * from './composables/useChampsCaptains';
export * from './composables/useChampsRoundLineups';
export * from './composables/useChampsSession';
export * from './stores/champsScoresheetStore';
export * from './stores/champsHistoricalStore';
export * from './stores/champsFixtureStore';
export * from './stores/champsLeagueStore';
export * from './stores/champsDuesStore';

export { default as ChampsLeagueModal } from './components/ChampsLeagueModal.vue';
export { default as ChampsMatrixView } from './components/ChampsMatrixView.vue';
export { default as ChampsQuickScoreDrawer } from './components/ChampsQuickScoreDrawer.vue';
export { default as ChampsSignaturePad } from './components/ChampsSignaturePad.vue';
export { default as ChampsCaptainStatusBar } from './components/ChampsCaptainStatusBar.vue';
export { default as ChampsChangingOfTheGuardModal } from './components/ChampsChangingOfTheGuardModal.vue';
export { default as ChampsRoundLineupAdjusterModal } from './components/ChampsRoundLineupAdjusterModal.vue';
export { default as ChampsNewSheetModal } from './components/ChampsNewSheetModal.vue';
export { default as ChampsTeamPickerModal } from './components/ChampsTeamPickerModal.vue';
export { default as ChampsTeamGrid } from './components/ChampsTeamGrid.vue';
export { default as ChampsLineupBuilder } from './components/ChampsLineupBuilder.vue';
export { default as ChampsLineupManager } from './components/ChampsLineupManager.vue';
export { default as ChampsMidMatchSubModal } from './components/ChampsMidMatchSubModal.vue';
export { default as ChampsPromoteSubModal } from './components/ChampsPromoteSubModal.vue';
export { default as ChampsPlayerMatchView } from './components/ChampsPlayerMatchView.vue';
export { default as ChampsSeasonStatsView } from './components/ChampsSeasonStatsView.vue';
export { default as ChampsSeasonStandingsTab } from './components/ChampsSeasonStandingsTab.vue';
export { default as ChampsSeasonScheduleTab } from './components/ChampsSeasonScheduleTab.vue';
export { default as ChampsScheduleCardsView } from './components/ChampsScheduleCardsView.vue';
export { default as ChampsScheduleMatrixView } from './components/ChampsScheduleMatrixView.vue';
export { default as ChampsTopShootersTab } from './components/ChampsTopShootersTab.vue';
export { default as ChampsTeamRostersTab } from './components/ChampsTeamRostersTab.vue';
export { default as ChampsAwardsShowcaseTab } from './components/ChampsAwardsShowcaseTab.vue';
export { default as ChampsDuesManagerTab } from './components/ChampsDuesManagerTab.vue';
export { default as ChampsDuesEntryForm } from './components/ChampsDuesEntryForm.vue';
export { default as ChampsDuesHistoryTable } from './components/ChampsDuesHistoryTable.vue';

/**
 * Package metadata for the Addon Manager
 */
export const CHAMPS_LEAGUE_ADDON_METADATA = {
  id: 'champs-8ball-league',
  name: "Champ's 8-Ball League Score Sheet",
  version: '1.0.0',
  description:
    '3-Player Team, 4-Round Round-Robin score sheet with 10-point scoring and automatic handicap differential.',
  author: 'TableRun Architecture Team',
  tags: ['billiards', 'league', 'scorecard', 'vnea', 'bca'],
};
