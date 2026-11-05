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
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import ChampsMatrixView from './ChampsMatrixView.vue';
import {
  User,
  ShieldCheck,
  FileSpreadsheet,
  ArrowLeft,
  RefreshCw,
} from 'lucide-vue-next';
import './champsPlayerMatch.css';

const emit = defineEmits<{
  (e: 'open-team-picker'): void;
}>();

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

/**
 * Checks whether a shooter name matches the currently logged-in device player.
 *
 * @param name - Shooter display name from the lineup
 */
function isMyShooter(name?: string): boolean {
  if (!name || !sessionPlayerName.value) return false;
  return name.trim().toLowerCase() === sessionPlayerName.value.trim().toLowerCase();
}

/**
 * Computes the logged-in player's personal 4-round schedule for tonight's match.
 * Gives teammates on #player immediate visibility into who they play next and who breaks.
 */
const myScheduledRacks = computed(() => {
  if (!sessionPlayerName.value) return [];
  const results: Array<{
    roundNumber: number;
    rackNumber: number;
    opponentName: string;
    opponentHandicap: number;
    iBreak: boolean;
    myScore: number | null;
    opponentScore: number | null;
    isCurrentRound: boolean;
  }> = [];

  sheet.value.rounds.forEach((r, rIdx) => {
    r.matchups.forEach((m, rackIdx) => {
      const homeShooter = sheet.value.homeTeam.players[m.homePlayerIndex];
      const awayShooter = sheet.value.awayTeam.players[m.awayPlayerIndex];

      if (isMyShooter(homeShooter?.name)) {
        results.push({
          roundNumber: r.roundNumber,
          rackNumber: rackIdx + 1,
          opponentName: awayShooter?.name || 'Opponent',
          opponentHandicap: awayShooter?.handicap || 7,
          iBreak: r.homeBreaks,
          myScore: m.homeScore,
          opponentScore: m.awayScore,
          isCurrentRound: rIdx === activeRoundIndex.value,
        });
      } else if (isMyShooter(awayShooter?.name)) {
        results.push({
          roundNumber: r.roundNumber,
          rackNumber: rackIdx + 1,
          opponentName: homeShooter?.name || 'Opponent',
          opponentHandicap: homeShooter?.handicap || 7,
          iBreak: !r.homeBreaks,
          myScore: m.awayScore,
          opponentScore: m.homeScore,
          isCurrentRound: rIdx === activeRoundIndex.value,
        });
      }
    });
  });

  return results;
});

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
          <span class="player-name-line">{{ sessionPlayerName || 'Team Player' }}</span>
          <span class="player-role-line">
            {{ sessionTeam === 'home' ? sheet.homeTeam.name : sheet.awayTeam.name }} • Player
          </span>
        </div>
      </div>

      <div class="top-bar-right-actions">
        <!-- Captain Indicator -->
        <div v-if="myTeamCaptainName" class="captain-status-badge">
          <ShieldCheck :size="13" class="text-emerald-400" />
          <span>Captain: {{ myTeamCaptainName }}</span>
        </div>

        <!-- Switch Profile / Re-pick Team -->
        <button
          type="button"
          class="btn-switch-profile"
          title="Switch Team or Player Profile"
          @click="emit('open-team-picker')"
        >
          <RefreshCw :size="12" />
          <span>Switch Team</span>
        </button>

        <!-- Toggle Whole Scoresheet Button -->
        <button
          type="button"
          class="btn-toggle-scoresheet"
          :class="{ active: displayMode === 'matrix' }"
          @click="toggleViewScoresheet"
        >
          <FileSpreadsheet :size="13" />
          <span>{{ displayMode === 'card' ? 'View Whole Scoresheet' : 'Live Match View' }}</span>
        </button>
      </div>
    </div>

    <!-- VIEW 1: Whole Scoresheet Matrix View (Read-Only Spectator) -->
    <div v-if="displayMode === 'matrix'" class="player-matrix-container">
      <div class="spectator-matrix-banner">
        <div class="banner-left">
          <FileSpreadsheet :size="16" class="text-amber-400" />
          <span>Viewing Official 4-Round Scoresheet (Spectator Mode)</span>
        </div>
        <button
          type="button"
          class="btn-return-card-view"
          @click="displayMode = 'card'"
        >
          <ArrowLeft :size="13" />
          <span>Back to Live Match State</span>
        </button>
      </div>

      <ChampsMatrixView :read-only="true" @open-team-picker="emit('open-team-picker')" />
    </div>

    <!-- VIEW 2: #player Live Match State Card View -->
    <div v-else class="player-card-body">
      <!-- Live Battle Scoreboard Card -->
      <div class="live-battle-card">
        <div class="battle-team home">
          <span class="team-label">HOME</span>
          <h3 class="team-name">{{ sheet.homeTeam.name }}</h3>
          <span class="team-hdcp">Team Hdcp: {{ sheet.homeTotalHandicap }}</span>
          <div class="team-big-score">{{ sheet.totalMatchPoints.home }}</div>
          <span class="team-rounds-won">{{ sheet.totalRoundWins.home }} Rounds Won</span>
        </div>

        <div class="battle-vs-divider">
          <span class="vs-text">VS</span>
          <div class="match-race-tag">4 Rounds</div>
        </div>

        <div class="battle-team away">
          <span class="team-label">AWAY</span>
          <h3 class="team-name">{{ sheet.awayTeam.name }}</h3>
          <span class="team-hdcp">Team Hdcp: {{ sheet.awayTotalHandicap }}</span>
          <div class="team-big-score">{{ sheet.totalMatchPoints.away }}</div>
          <span class="team-rounds-won">{{ sheet.totalRoundWins.away }} Rounds Won</span>
        </div>
      </div>

      <!-- Handicap Differential Alert Banner -->
      <div v-if="handicapDiff > 0" class="handicap-bonus-banner">
        <span>Handicap Differential:</span>
        <strong>
          {{ sheet.homeTotalHandicap > sheet.awayTotalHandicap ? sheet.awayTeam.name : sheet.homeTeam.name }}
          receives +{{ handicapDiff }} bonus points per round
        </strong>
      </div>

      <!-- Active Round Focus Card -->
      <div class="active-round-card">
        <div class="round-card-header">
          <div class="round-header-left">
            <span class="round-live-dot"></span>
            <span class="round-badge">ROUND {{ activeRound.roundNumber }} OF 4</span>
            <span class="round-break-info">
              Break Shot: <strong>{{ activeRound.homeBreaks ? sheet.homeTeam.name : sheet.awayTeam.name }}</strong>
            </span>
          </div>

          <div class="round-score-pill">
            Round Pts: {{ activeRound.homeTotalRoundPoints }} - {{ activeRound.awayTotalRoundPoints }}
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
                  YOU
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
              <span class="rack-num-tag">Rack {{ rackIdx + 1 }}</span>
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
                  YOU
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
        <h4 class="section-title">Your Matchups Tonight ({{ sessionPlayerName }})</h4>
        <div class="my-racks-grid">
          <div
            v-for="item in myScheduledRacks"
            :key="`my-rack-${item.roundNumber}-${item.rackNumber}`"
            class="my-rack-card"
            :class="{ active: item.isCurrentRound }"
          >
            <div class="my-rack-top">
              <span class="my-rack-round">R{{ item.roundNumber }} • Rack {{ item.rackNumber }}</span>
              <span class="my-rack-role" :class="{ breaking: item.iBreak }">
                {{ item.iBreak ? 'You Break' : 'You Rack' }}
              </span>
            </div>
            <div class="my-rack-vs">
              vs <strong>{{ item.opponentName }}</strong> (Hdcp {{ item.opponentHandicap }})
            </div>
            <div class="my-rack-score">
              <template v-if="item.myScore !== null && item.opponentScore !== null">
                <span :class="{ 'score-win': item.myScore > item.opponentScore }">
                  {{ item.myScore }} - {{ item.opponentScore }}
                </span>
              </template>
              <span v-else class="pending-tag">
                {{ item.isCurrentRound ? 'Up Now' : 'Upcoming' }}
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
          <span>View Whole Official 4-Round Scoresheet</span>
        </button>
      </div>

      <!-- Quick 4-Round Summary Grid -->
      <div class="rounds-overview-section">
        <h4 class="section-title">Match Rounds Overview</h4>
        <div class="rounds-cards-grid">
          <div
            v-for="r in sheet.rounds"
            :key="`round-overview-${r.roundNumber}`"
            class="round-overview-card"
            :class="{ active: r.roundNumber === activeRound.roundNumber }"
          >
            <div class="overview-round-head">
              <span class="ov-title">Round {{ r.roundNumber }}</span>
              <span class="ov-break">Break: {{ r.homeBreaks ? 'Home' : 'Away' }}</span>
            </div>
            <div class="ov-scores-line">
              <span class="ov-home-score">{{ r.homeTotalRoundPoints }}</span>
              <span class="ov-vs">-</span>
              <span class="ov-away-score">{{ r.awayTotalRoundPoints }}</span>
            </div>
            <div class="ov-winner-tag">
              <span v-if="r.winner === 'home'" class="winner-pill home">{{ sheet.homeTeam.name }} Won</span>
              <span v-else-if="r.winner === 'away'" class="winner-pill away">{{ sheet.awayTeam.name }} Won</span>
              <span v-else-if="r.winner === 'tie'" class="winner-pill tie">Tied Round</span>
              <span v-else class="winner-pill pending">In Progress</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
