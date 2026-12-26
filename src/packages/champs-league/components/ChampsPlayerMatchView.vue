<script setup lang="ts">
/**
 * @file ChampsPlayerMatchView.vue
 * @description Dedicated #player style layout for league teammates and spectators.
 *
 * Implements:
 * 1. Current State of the Match: Live battle score, active round, break assignment,
 *    and rack-by-rack live status.
 * 2. Whole Current Scoresheet Inspection: 1-tap toggle into the official 4-round
 *    paper matrix in read-only / spectator mode.
 * 3. Identity and Captain status awareness.
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import { buildPlayerScheduledRacks, isMatchingShooterName } from './champsPlayerMatchHelpers';
import ChampsMatrixView from './ChampsMatrixView.vue';
import { User, ShieldCheck, FileSpreadsheet, ArrowLeft, RefreshCw } from 'lucide-vue-next';
import './champsPlayerMatch.css';

const emit = defineEmits<{ (e: 'open-team-picker'): void }>();

const { t } = useAppI18n();
const store = useChampsLeagueStore();
const { sessionPlayerName, sessionTeam, getTeamCaptainName } = useChampsSession();

// Mode: 'card' (Live State cards) vs 'matrix' (Whole Scoresheet)
const displayMode = ref<'card' | 'matrix'>('card');

const sheet = computed(() => store.activeSheet);

const handicapDiff = computed(() =>
  Math.abs(sheet.value.homeTotalHandicap - sheet.value.awayTotalHandicap),
);

/** Active round in progress (first round with an unfinished rack, or round 4) */
const activeRoundIndex = computed<number>(() => {
  const index = sheet.value.rounds.findIndex((r) =>
    r.matchups.some((m) => m.homeScore === null || m.awayScore === null),
  );
  return index !== -1 ? index : 3;
});

const activeRound = computed(() => sheet.value.rounds[activeRoundIndex.value]);

/** Captain of player's team */
const myTeamCaptainName = computed(() => {
  if (!sessionTeam.value) return null;
  return getTeamCaptainName(sessionTeam.value);
});

function isMyShooter(name?: string): boolean {
  return isMatchingShooterName(name, sessionPlayerName.value);
}

const myScheduledRacks = computed(() =>
  buildPlayerScheduledRacks(
    sheet.value,
    sessionPlayerName.value,
    activeRoundIndex.value,
    t('league.champs.playerMatch.opponentFallback'),
  ),
);

function toggleViewScoresheet(): void {
  displayMode.value = displayMode.value === 'card' ? 'matrix' : 'card';
}
</script>

<template>
  <div class="champs-player-container">
    <!-- Top Player Status Bar -->
    <div class="player-top-bar">
      <div class="player-identity-chip">
        <div class="player-avatar-circle">
          <User :size="14" />
        </div>
        <div class="player-info-text">
          <span class="player-name-line">{{ sessionPlayerName || t('league.champs.playerMatch.teamPlayerFallback') }}</span>
          <span class="player-role-line">
            {{ t('league.champs.playerMatch.playerSubline', { team: sessionTeam === 'home' ? sheet.homeTeam.name : sheet.awayTeam.name }) }}
          </span>
        </div>
      </div>

      <div class="top-bar-right-actions">
        <!-- Captain Indicator -->
        <div v-if="myTeamCaptainName" class="captain-status-badge">
          <ShieldCheck :size="13" class="text-emerald-400" />
          <span>{{ t('league.champs.playerMatch.captainLabel', { name: myTeamCaptainName }) }}</span>
        </div>

        <!-- Switch Profile / Re-pick Team -->
        <button
          type="button"
          class="btn-switch-profile"
          :title="t('league.champs.playerMatch.switchTeamTitle')"
          @click="emit('open-team-picker')"
        >
          <RefreshCw :size="12" />
          <span>{{ t('league.champs.playerMatch.switchTeam') }}</span>
        </button>

        <!-- Toggle Whole Scoresheet Button -->
        <button
          type="button"
          class="btn-toggle-scoresheet"
          :class="{ active: displayMode === 'matrix' }"
          @click="toggleViewScoresheet"
        >
          <FileSpreadsheet :size="13" />
          <span>{{ displayMode === 'card' ? t('league.champs.playerMatch.viewWholeSheet') : t('league.champs.playerMatch.liveMatchView') }}</span>
        </button>
      </div>
    </div>

    <!-- VIEW 1: Whole Scoresheet Matrix View (Read-Only Spectator) -->
    <div v-if="displayMode === 'matrix'" class="player-matrix-container">
      <div class="spectator-matrix-banner">
        <div class="banner-left">
          <FileSpreadsheet :size="16" class="text-amber-400" />
          <span>{{ t('league.champs.playerMatch.spectatorBanner') }}</span>
        </div>
        <button
          type="button"
          class="btn-return-card-view"
          @click="displayMode = 'card'"
        >
          <ArrowLeft :size="13" />
          <span>{{ t('league.champs.playerMatch.backToLiveState') }}</span>
        </button>
      </div>

      <ChampsMatrixView :read-only="true" @open-team-picker="emit('open-team-picker')" />
    </div>

    <!-- VIEW 2: #player Live Match State Card View -->
    <div v-else class="player-card-body">
      <!-- Live Battle Scoreboard Card -->
      <div class="live-battle-card">
        <div class="battle-team home">
          <span class="team-label">{{ t('league.champs.roles.homeUpper') }}</span>
          <h3 class="team-name">{{ sheet.homeTeam.name }}</h3>
          <span class="team-hdcp">{{ t('league.champs.playerMatch.teamHdcp', { hdcp: sheet.homeTotalHandicap }) }}</span>
          <div class="team-big-score">{{ sheet.totalMatchPoints.home }}</div>
          <span class="team-rounds-won">{{ t('league.champs.playerMatch.roundsWon', { count: sheet.totalRoundWins.home }) }}</span>
        </div>

        <div class="battle-vs-divider">
          <span class="vs-text">{{ t('common.vs') }}</span>
          <div class="match-race-tag">{{ t('league.champs.playerMatch.fourRounds') }}</div>
        </div>

        <div class="battle-team away">
          <span class="team-label">{{ t('league.champs.roles.awayUpper') }}</span>
          <h3 class="team-name">{{ sheet.awayTeam.name }}</h3>
          <span class="team-hdcp">{{ t('league.champs.playerMatch.teamHdcp', { hdcp: sheet.awayTotalHandicap }) }}</span>
          <div class="team-big-score">{{ sheet.totalMatchPoints.away }}</div>
          <span class="team-rounds-won">{{ t('league.champs.playerMatch.roundsWon', { count: sheet.totalRoundWins.away }) }}</span>
        </div>
      </div>

      <!-- Handicap Differential Alert Banner -->
      <div v-if="handicapDiff > 0" class="handicap-bonus-banner">
        <span>{{ t('league.champs.playerMatch.hdcpDiffLabel') }}</span>
        <strong>
          {{ t('league.champs.playerMatch.hdcpDiffDesc', { team: sheet.homeTotalHandicap > sheet.awayTotalHandicap ? sheet.awayTeam.name : sheet.homeTeam.name, diff: handicapDiff }) }}
        </strong>
      </div>

      <!-- Active Round Focus Card -->
      <div class="active-round-card">
        <div class="round-card-header">
          <div class="round-header-left">
            <span class="round-live-dot"></span>
            <span class="round-badge">{{ t('league.champs.playerMatch.roundOfFour', { round: activeRound.roundNumber }) }}</span>
            <span class="round-break-info">
              {{ t('league.champs.playerMatch.breakShot') }} <strong>{{ activeRound.homeBreaks ? sheet.homeTeam.name : sheet.awayTeam.name }}</strong>
            </span>
          </div>

          <div class="round-score-pill">
            {{ t('league.champs.playerMatch.roundPts', { home: activeRound.homeTotalRoundPoints, away: activeRound.awayTotalRoundPoints }) }}
          </div>
        </div>

        <!-- Racks in this Round -->
        <div class="round-matchups-list">
          <div
            v-for="(matchup, rackIdx) in activeRound.matchups"
            :key="`live-rack-${rackIdx}`"
            class="matchup-live-row"
            :class="{
              completed: matchup.homeScore !== null && matchup.awayScore !== null,
              'is-my-rack':
                isMyShooter(sheet.homeTeam.players[matchup.homePlayerIndex]?.name) ||
                isMyShooter(sheet.awayTeam.players[matchup.awayPlayerIndex]?.name),
            }"
          >
            <!-- Home Shooter -->
            <div class="shooter home">
              <div class="shooter-name-line">
                <span class="shooter-name">{{ sheet.homeTeam.players[matchup.homePlayerIndex]?.name }}</span>
                <span
                  v-if="isMyShooter(sheet.homeTeam.players[matchup.homePlayerIndex]?.name)"
                  class="you-pill-badge"
                >
                  {{ t('league.champs.playerMatch.youBadge') }}
                </span>
              </div>
              <span class="shooter-hdcp">({{ sheet.homeTeam.players[matchup.homePlayerIndex]?.handicap }})</span>
              <div v-if="matchup.homeBadges.isERO || matchup.homeBadges.isTenZero || matchup.homeBadges.isEightBallBreak" class="badges-row">
                <span v-if="matchup.homeBadges.isERO" class="badge-mini ero">ERO</span>
                <span v-if="matchup.homeBadges.isTenZero" class="badge-mini ten">10-0</span>
                <span v-if="matchup.homeBadges.isEightBallBreak" class="badge-mini eight">8OB</span>
              </div>
            </div>

            <!-- Score Pill -->
            <div class="rack-score-center">
              <span class="rack-num-tag">{{ t('league.champs.playerMatch.rackLabel', { rack: t('glossary.rack'), number: rackIdx + 1 }) }}</span>
              <div class="rack-score-display">
                <span :class="{ 'score-win': (matchup.homeScore || 0) > (matchup.awayScore || 0) }">
                  {{ matchup.homeScore !== null ? matchup.homeScore : '-' }}
                </span>
                <span class="score-dash">:</span>
                <span :class="{ 'score-win': (matchup.awayScore || 0) > (matchup.homeScore || 0) }">
                  {{ matchup.awayScore !== null ? matchup.awayScore : '-' }}
                </span>
              </div>
            </div>

            <!-- Away Shooter -->
            <div class="shooter away">
              <div class="shooter-name-line away">
                <span
                  v-if="isMyShooter(sheet.awayTeam.players[matchup.awayPlayerIndex]?.name)"
                  class="you-pill-badge"
                >
                  {{ t('league.champs.playerMatch.youBadge') }}
                </span>
                <span class="shooter-name">{{ sheet.awayTeam.players[matchup.awayPlayerIndex]?.name }}</span>
              </div>
              <span class="shooter-hdcp">({{ sheet.awayTeam.players[matchup.awayPlayerIndex]?.handicap }})</span>
              <div v-if="matchup.awayBadges.isERO || matchup.awayBadges.isTenZero || matchup.awayBadges.isEightBallBreak" class="badges-row">
                <span v-if="matchup.awayBadges.isERO" class="badge-mini ero">ERO</span>
                <span v-if="matchup.awayBadges.isTenZero" class="badge-mini ten">10-0</span>
                <span v-if="matchup.awayBadges.isEightBallBreak" class="badge-mini eight">8OB</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Personal Player Schedule Card (When Logged-In Shooter is in Lineup) -->
      <div v-if="myScheduledRacks.length > 0" class="my-racks-section">
        <h4 class="section-title">{{ t('league.champs.playerMatch.yourMatchups', { player: sessionPlayerName }) }}</h4>
        <div class="my-racks-grid">
          <div
            v-for="item in myScheduledRacks"
            :key="`my-rack-${item.roundNumber}-${item.rackNumber}`"
            class="my-rack-card"
            :class="{ active: item.isCurrentRound }"
          >
            <div class="my-rack-top">
              <span class="my-rack-round">{{ t('league.champs.playerMatch.roundRackBadge', { round: item.roundNumber, rack: t('glossary.rack'), number: item.rackNumber }) }}</span>
              <span class="my-rack-role" :class="{ breaking: item.iBreak }">
                {{ item.iBreak ? t('league.champs.playerMatch.youBreak') : t('league.champs.playerMatch.youRack', { rack: t('glossary.rack') }) }}
              </span>
            </div>
            <div class="my-rack-vs">
              {{ t('league.champs.playerMatch.vsPrefix') }} <strong>{{ item.opponentName }}</strong> {{ t('league.champs.playerMatch.hdcpParen', { hdcp: item.opponentHandicap }) }}
            </div>
            <div class="my-rack-score">
              <template v-if="item.myScore !== null && item.opponentScore !== null">
                <span :class="{ 'score-win': item.myScore > item.opponentScore }">
                  {{ item.myScore }} - {{ item.opponentScore }}
                </span>
              </template>
              <span v-else class="pending-tag">
                {{ item.isCurrentRound ? t('league.champs.playerMatch.upNow') : t('league.champs.playerMatch.upcoming') }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Floating Call-To-Action: View Whole Scoresheet -->
      <div class="player-bottom-cta">
        <button
          type="button"
          class="btn-large-view-scoresheet"
          @click="displayMode = 'matrix'"
        >
          <FileSpreadsheet :size="16" />
          <span>{{ t('league.champs.playerMatch.viewWholeCta') }}</span>
        </button>
      </div>

      <!-- Quick 4-Round Summary Grid -->
      <div class="rounds-overview-section">
        <h4 class="section-title">{{ t('league.champs.playerMatch.roundsOverview') }}</h4>
        <div class="rounds-cards-grid">
          <div
            v-for="r in sheet.rounds"
            :key="`round-overview-${r.roundNumber}`"
            class="round-overview-card"
            :class="{ active: r.roundNumber === activeRound.roundNumber }"
          >
            <div class="overview-round-head">
              <span class="ov-title">{{ t('league.champs.playerMatch.roundTitle', { round: r.roundNumber }) }}</span>
              <span class="ov-break">{{ t('league.champs.playerMatch.breakSide', { side: r.homeBreaks ? t('league.champs.roles.home') : t('league.champs.roles.away') }) }}</span>
            </div>
            <div class="ov-scores-line">
              <span class="ov-home-score">{{ r.homeTotalRoundPoints }}</span>
              <span class="ov-vs">-</span>
              <span class="ov-away-score">{{ r.awayTotalRoundPoints }}</span>
            </div>
            <div class="ov-winner-tag">
              <span v-if="r.winner === 'home'" class="winner-pill home">{{ t('league.champs.playerMatch.teamWon', { team: sheet.homeTeam.name }) }}</span>
              <span v-else-if="r.winner === 'away'" class="winner-pill away">{{ t('league.champs.playerMatch.teamWon', { team: sheet.awayTeam.name }) }}</span>
              <span v-else-if="r.winner === 'tie'" class="winner-pill tie">{{ t('league.champs.playerMatch.tiedRound') }}</span>
              <span v-else class="winner-pill pending">{{ t('league.champs.playerMatch.inProgress') }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
