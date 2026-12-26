<script setup lang="ts">
/**
 * @file TvLeagueScoreboard.vue
 * @description Master Overhead Bar TV Scoreboard view for Champ's League Night.
 *
 * Displays ALL active league tables tonight simultaneously: each table card shows
 * the table number, competing Home vs Away teams, match points, current round,
 * the current active players shooting on that table, and the on-deck racks.
 */

import { computed } from 'vue';
import { useLeagueStore } from '../../stores/leagueStore';
import { useDisplayStore } from '../../stores/displayStore';
import { useAppI18n } from '../../i18n';
import { getChampsSeasonSchedule } from '../../packages/champs-league/engine/champsScheduleEngine';
import { computeScheduleCalendarStatus } from '../../packages/champs-league/engine/champsScheduleCalendarEngine';
import { autoPopulateMatchSheet } from '../../packages/champs-league/engine/champsRosterPopulationEngine';
import TvShowcaseCarousel from './TvShowcaseCarousel.vue';
import TvTournamentQrDock from './TvTournamentQrDock.vue';
import type { ChampMatchSheet, LeagueRound, LeagueRackMatchup } from '../../packages/champs-league/types';
import {
  Trophy,
  Zap,
  Target,
  Coffee,
} from 'lucide-vue-next';

import './tvLeagueScoreboard.css';

const { t } = useAppI18n();
const leagueStore = useLeagueStore();
const displayStore = useDisplayStore();

const targetWeek = computed(() => {
  const schedule = getChampsSeasonSchedule(leagueStore.venueTableCount);
  if (leagueStore.activeSheet.weekNumber) {
    const found = schedule.weeks.find((w) => w.weekNumber === leagueStore.activeSheet.weekNumber);
    if (found) return found;
  }
  const calendarStatus = computeScheduleCalendarStatus(schedule.weeks);
  return calendarStatus.activeWeek || schedule.weeks[0];
});

const activeFixtures = computed(() => {
  if (!targetWeek.value) return [];
  return targetWeek.value.fixtures.filter((f) => !f.isBye && f.tableNumber);
});

const byeFixture = computed(() => {
  if (!targetWeek.value) return null;
  return targetWeek.value.fixtures.find((f) => f.isBye) || null;
});

type CardStatusKey = 'LIVE' | 'FINAL' | 'READY' | 'SCHEDULED';

interface TableBoardCard {
  fixtureId: string;
  tableNumber: number;
  homeTeamName: string;
  awayTeamName: string;
  homeMatchPts: number;
  awayMatchPts: number;
  roundNumber: number;
  statusKey: CardStatusKey;
  statusLabel: string;
  currentMatchup: LeagueRackMatchup;
  currentRackNumber: number;
  onDeckMatchups: { rackNumber: number; homeName: string; awayName: string }[];
  homeCurrentName: string;
  homeCurrentHcp: number;
  awayCurrentName: string;
  awayCurrentHcp: number;
}

function resolveSheetForFixture(
  fixtureId: string,
  homeName: string,
  awayName: string,
  tableNumber: number,
  weekNumber: number
): ChampMatchSheet {
  if (leagueStore.activeSheet.fixtureId === fixtureId) return leagueStore.activeSheet;
  const live = leagueStore.liveSheets[fixtureId];
  if (live) return live;
  return autoPopulateMatchSheet(
    homeName,
    awayName,
    targetWeek.value?.date,
    undefined,
    undefined,
    fixtureId,
    weekNumber,
    tableNumber
  );
}

function resolveActiveRound(sheet: ChampMatchSheet): LeagueRound {
  for (const round of sheet.rounds) {
    if (round.matchups.some((m) => m.homeScore === null || m.awayScore === null)) {
      return round;
    }
  }
  return sheet.rounds[sheet.rounds.length - 1];
}

const tableCards = computed<TableBoardCard[]>(() => {
  const weekNum = targetWeek.value?.weekNumber || 1;
  return activeFixtures.value.map((f) => {
    const tableNumber = f.tableNumber || 1;
    const sheet = resolveSheetForFixture(f.id, f.homeTeamName, f.awayTeamName, tableNumber, weekNum);
    const round = resolveActiveRound(sheet);
    const activeIdx = round.matchups.findIndex((m) => m.homeScore === null || m.awayScore === null);
    const currentIdx = activeIdx === -1 ? round.matchups.length - 1 : activeIdx;
    const currentMatchup = round.matchups[currentIdx];

    const hasAnyScore = sheet.rounds.some((r) => r.matchups.some((m) => m.homeScore !== null || m.awayScore !== null));
    const isSyncedLive = leagueStore.activeSheet.fixtureId === f.id || Boolean(leagueStore.liveSheets[f.id]);
    const statusKey: CardStatusKey =
      sheet.status === 'signed' || sheet.status === 'completed'
        ? 'FINAL'
        : hasAnyScore
          ? 'LIVE'
          : isSyncedLive
            ? 'READY'
            : 'SCHEDULED';
    const statusLabel =
      statusKey === 'FINAL'
        ? t('display.statusFinal')
        : statusKey === 'LIVE'
          ? t('display.statusLive')
          : statusKey === 'READY'
            ? t('display.statusReady')
            : t('display.statusScheduled');

    const homePlayer = sheet.homeTeam.players[currentMatchup.homePlayerIndex];
    const awayPlayer = sheet.awayTeam.players[currentMatchup.awayPlayerIndex];

    const onDeckMatchups = round.matchups
      .map((m, idx) => ({ m, idx }))
      .filter(({ idx }) => idx > currentIdx)
      .map(({ m, idx }) => ({
        rackNumber: idx + 1,
        homeName:
          sheet.homeTeam.players[m.homePlayerIndex]?.name ??
          t('display.homeSlotFallback', { index: m.homePlayerIndex + 1 }),
        awayName:
          sheet.awayTeam.players[m.awayPlayerIndex]?.name ??
          t('display.awaySlotFallback', { index: m.awayPlayerIndex + 1 }),
      }));

    return {
      fixtureId: f.id,
      tableNumber,
      homeTeamName: sheet.homeTeam.name,
      awayTeamName: sheet.awayTeam.name,
      homeMatchPts: sheet.totalMatchPoints.home,
      awayMatchPts: sheet.totalMatchPoints.away,
      roundNumber: round.roundNumber,
      statusKey,
      statusLabel,
      currentMatchup,
      currentRackNumber: currentIdx + 1,
      onDeckMatchups,
      homeCurrentName:
        homePlayer?.name ?? t('display.homeSlotFallback', { index: currentMatchup.homePlayerIndex + 1 }),
      homeCurrentHcp: homePlayer?.handicap ?? 6,
      awayCurrentName:
        awayPlayer?.name ?? t('display.awaySlotFallback', { index: currentMatchup.awayPlayerIndex + 1 }),
      awayCurrentHcp: awayPlayer?.handicap ?? 6,
    };
  });
});
</script>

<template>
  <div class="tv-league-root">
    <!-- 1. LEAGUE NIGHT MULTI-TABLE HEADER -->
    <header class="league-battle-header" style="grid-template-columns: 1fr auto 1fr; padding: 12px 24px;">
      <div style="display: flex; align-items: center; gap: 12px;">
        <div class="round-status-pill">
          <Zap :size="14" class="text-amber-400" />
          <span>{{ leagueStore.activeSheet.leagueTitle || t('display.leagueHeaderDefault') }}</span>
        </div>
        <span style="font-size: 0.9rem; font-weight: 700; color: #94a3b8;">
          {{ t('display.weekDateLabel', { week: targetWeek?.weekNumber || 1, date: targetWeek?.date || t('display.tonight') }) }}
        </span>
      </div>

      <div class="vs-badge-lg" style="font-size: 1.05rem;">
        {{ t('display.activeTablesCount', { count: tableCards.length }) }}
      </div>

      <div style="display: flex; justify-content: flex-end; align-items: center; gap: 10px;">
        <div v-if="byeFixture" class="break-indicator-pill" style="display: inline-flex; align-items: center; gap: 6px;">
          <Coffee :size="13" class="text-amber-400" />
          <span>{{ t('display.byeLabel', { team: byeFixture.homeTeamName }) }}</span>
        </div>
      </div>
    </header>

    <!-- 2. ALL AVAILABLE TABLES & CURRENT PLAYERS -->
    <main class="league-tables-grid" :style="{ gridTemplateColumns: `repeat(${Math.min(Math.max(tableCards.length, 1), 3)}, minmax(0, 1fr))` }">
      <div
        v-for="card in tableCards"
        :key="card.fixtureId"
        class="table-match-card"
        :class="{ 'is-live': card.statusKey === 'LIVE' }"
      >
        <!-- Table Header -->
        <div class="table-card-top">
          <div class="table-num-pill">
            <Target :size="13" />
            <span>
              {{
                t('display.leagueTableHeader', {
                  table: card.tableNumber,
                  round: card.roundNumber,
                  rackWord: t('glossary.rack'),
                  rack: card.currentRackNumber,
                })
              }}
            </span>
          </div>
          <div
            class="match-state-pill"
            :class="card.statusKey === 'FINAL' ? 'complete' : card.statusKey === 'LIVE' ? 'live' : ''"
          >
            <span>{{ card.statusLabel }}</span>
          </div>
        </div>

        <!-- Team vs Team Score Strip -->
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px; border-radius: 10px; background: rgba(2, 6, 23, 0.72); border: 1px solid rgba(255, 255, 255, 0.08); margin-bottom: 10px;">
          <div style="min-width: 0; flex: 1;">
            <div style="font-size: 0.65rem; font-weight: 800; color: #38bdf8; text-transform: uppercase;">{{ t('display.homeLabel') }}</div>
            <div style="font-size: 0.98rem; font-weight: 800; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">{{ card.homeTeamName }}</div>
          </div>
          <div style="font-family: ui-monospace, monospace; font-size: 1.25rem; font-weight: 900; color: #34d399; white-space: nowrap;">
            {{ card.homeMatchPts }} - {{ card.awayMatchPts }}
          </div>
          <div style="min-width: 0; flex: 1; text-align: right;">
            <div style="font-size: 0.65rem; font-weight: 800; color: #fbbf24; text-transform: uppercase;">{{ t('display.awayLabel') }}</div>
            <div style="font-size: 0.98rem; font-weight: 800; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">{{ card.awayTeamName }}</div>
          </div>
        </div>

        <!-- Current Players Shooting on This Table -->
        <div class="competitors-stack">
          <div
            class="competitor-row"
            :class="{ 'is-winner': card.currentMatchup.homeScore !== null && card.currentMatchup.homeScore > (card.currentMatchup.awayScore ?? -1) }"
          >
            <div class="shooter-profile">
              <div v-if="card.currentMatchup.homeBreaks" class="break-ball-badge" :title="t('display.homeBreaksTitle')">
                <span>{{ t('display.breakBadge') }}</span>
              </div>
              <div class="shooter-name-wrap">
                <span class="shooter-name">{{ card.homeCurrentName }}</span>
                <span class="shooter-meta">{{ t('display.hcpMeta', { hcp: card.homeCurrentHcp, team: card.homeTeamName }) }}</span>
              </div>
            </div>
            <div class="rack-score-box">
              {{ card.currentMatchup.homeScore !== null ? card.currentMatchup.homeScore : '—' }}
            </div>
          </div>

          <div
            class="competitor-row"
            :class="{ 'is-winner': card.currentMatchup.awayScore !== null && card.currentMatchup.awayScore > (card.currentMatchup.homeScore ?? -1) }"
          >
            <div class="shooter-profile">
              <div v-if="!card.currentMatchup.homeBreaks" class="break-ball-badge" :title="t('display.awayBreaksTitle')">
                <span>{{ t('display.breakBadge') }}</span>
              </div>
              <div class="shooter-name-wrap">
                <span class="shooter-name">{{ card.awayCurrentName }}</span>
                <span class="shooter-meta">{{ t('display.hcpMeta', { hcp: card.awayCurrentHcp, team: card.awayTeamName }) }}</span>
              </div>
            </div>
            <div class="rack-score-box">
              {{ card.currentMatchup.awayScore !== null ? card.currentMatchup.awayScore : '—' }}
            </div>
          </div>
        </div>

        <!-- On-Deck Racks on This Shared Table -->
        <div v-if="card.onDeckMatchups.length" style="display: flex; flex-direction: column; gap: 4px; margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 0.78rem; color: #94a3b8;">
          <div v-for="up in card.onDeckMatchups" :key="up.rackNumber" style="display: flex; justify-content: space-between; gap: 6px;">
            <span style="color: #64748b; font-weight: 700;">{{ t('display.rackSlotLabel', { rackWord: t('glossary.rack'), rack: up.rackNumber }) }}</span>
            <span style="color: #cbd5e1;">{{ up.homeName }} <span style="color: #64748b;">{{ t('common.vs').toLowerCase() }}</span> {{ up.awayName }}</span>
          </div>
        </div>
      </div>
    </main>

    <!-- 3. PERMANENT QR CONNECT DOCK -->
    <div class="next-round-strip" style="justify-content: space-between;">
      <div class="next-round-label">
        <Target :size="15" class="text-cyan-400" />
        <span>{{ t('display.leagueStripHint', { count: tableCards.length }) }}</span>
      </div>
      <TvTournamentQrDock variant="compact" :title="t('display.qrDockLeagueTitle')" />
    </div>

    <!-- 4. BOTTOM 3D COMMERCIAL ADS OR LEAGUE HONORS MARQUEE -->
    <footer class="tv-footer">
      <div v-if="displayStore.isTvAdsVisible" class="tv-bottom-ads-strip">
        <TvShowcaseCarousel />
      </div>
      <div v-else class="league-footer-marquee">
        <div class="marquee-badge">
          <Trophy :size="12" />
          <span>{{ t('display.divisionHonors') }}</span>
        </div>
        <div class="marquee-track">
          <div
            v-for="(team, rankIdx) in leagueStore.seasonStats.standings.slice(0, 6)"
            :key="team.teamName"
            class="standing-item"
          >
            <span class="standing-rank">#{{ rankIdx + 1 }}</span>
            <span>{{ team.teamName }}</span>
            <span class="standing-record">({{ team.roundPoints }} {{ t('display.ptsUnit') }})</span>
            <span class="marquee-divider">•</span>
          </div>
          <div
            v-for="shooter in leagueStore.seasonStats.topShooters.slice(0, 4)"
            :key="shooter.playerName"
            class="standing-item"
          >
            <span class="text-amber-400 font-bold">{{ t('display.topGunLabel') }}</span>
            <span>{{ shooter.playerName }} ({{ shooter.teamName }})</span>
            <span class="standing-record">
              {{ t('display.topGunStats', { avg: shooter.pointsPerGame.toFixed(1), wins: shooter.totalWins }) }}
            </span>
            <span class="marquee-divider">•</span>
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>
