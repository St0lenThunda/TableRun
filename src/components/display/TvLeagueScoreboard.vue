<script setup lang="ts">
/**
 * @file TvLeagueScoreboard.vue
 * @description Master Overhead Bar TV Scoreboard view for Champ's League Night.
 * Displays live division team battle points, active 3-table rack scorecards,
 * next round on-deck queues, and rolling division standings.
 */

import { computed } from 'vue';
import { useChampsLeagueStore } from '../../packages/champs-league/stores/champsLeagueStore';
import { useTableStore } from '../../stores/tableStore';
import { useDisplayStore } from '../../stores/displayStore';
import TvShowcaseCarousel from './TvShowcaseCarousel.vue';
import TvTournamentQrDock from './TvTournamentQrDock.vue';
import type { LeagueRound } from '../../packages/champs-league/types';
import {
  Shield,
  Trophy,
  Zap,
  Target,
  ArrowRight,
  Sparkles,
} from 'lucide-vue-next';

import './tvLeagueScoreboard.css';

const leagueStore = useChampsLeagueStore();
const tableStore = useTableStore();
const displayStore = useDisplayStore();

const sheet = computed(() => leagueStore.activeSheet);

/**
 * Determines the currently active round.
 * Scans through Rounds 1..4 and selects the first round that contains unplayed racks.
 * If all 4 rounds are scored, selects Round 4.
 */
const activeRound = computed<LeagueRound>(() => {
  const rounds = sheet.value.rounds;
  for (const round of rounds) {
    const hasUnfinished = round.matchups.some(
      (m) => m.homeScore === null || m.awayScore === null
    );
    if (hasUnfinished) {
      return round;
    }
  }
  return rounds[rounds.length - 1];
});

/**
 * Scheduled matchups for the next upcoming round (if any).
 */
const nextRound = computed<LeagueRound | null>(() => {
  const currentNum = activeRound.value.roundNumber;
  if (currentNum < 4) {
    return sheet.value.rounds[currentNum];
  }
  return null;
});

/**
 * Returns the human-readable table label from the venue table inventory.
 */
function getTableLabel(rackIndex: number): string {
  if (tableStore.tables && tableStore.tables[rackIndex]) {
    return tableStore.tables[rackIndex].name;
  }
  return `Table ${rackIndex + 1}`;
}

/**
 * Computes the handicap differential announcement string.
 */
const hcpDiffSummary = computed<string | null>(() => {
  const homeHcp = sheet.value.homeTotalHandicap;
  const awayHcp = sheet.value.awayTotalHandicap;
  const diff = Math.abs(homeHcp - awayHcp);
  if (diff === 0) return null;

  const receivingTeam = homeHcp < awayHcp ? sheet.value.homeTeam.name : sheet.value.awayTeam.name;
  const cappedBonus = Math.min(diff, 3);
  return `+${cappedBonus} Hcp Differential per round to ${receivingTeam}`;
});

/**
 * Returns player name and handicap from home or away team.
 */
function getShooterInfo(team: 'home' | 'away', playerIndex: number) {
  const target = team === 'home' ? sheet.value.homeTeam : sheet.value.awayTeam;
  const p = target.players[playerIndex];
  return {
    name: p?.name ?? (team === 'home' ? `Home #${playerIndex + 1}` : `Away #${playerIndex + 1}`),
    handicap: p?.handicap ?? 7,
  };
}
</script>

<template>
  <div class="tv-league-root">
    <!-- 1. LIVE DIVISION TEAM BATTLE HEADER -->
    <header class="league-battle-header">
      <!-- Home Team Block -->
      <div class="team-battle-block is-home">
        <div class="team-score-numeral">{{ sheet.totalMatchPoints.home }}</div>
        <div class="team-info-col">
          <div class="team-role-pill">
            <Shield :size="12" />
            <span>Home Team</span>
          </div>
          <h1 class="team-name-lg" :title="sheet.homeTeam.name">{{ sheet.homeTeam.name }}</h1>
          <div class="team-wins-badge">
            <span>Rounds:</span>
            <strong>{{ sheet.totalRoundWins.home }} WINS</strong>
            <span v-if="sheet.homeTotalHandicap" class="text-xs text-sky-400">
              ({{ sheet.homeTotalHandicap }} Hcp)
            </span>
          </div>
        </div>
      </div>

      <!-- Center Battle Status -->
      <div class="battle-center-cluster">
        <div class="round-status-pill">
          <Zap :size="13" class="text-amber-400" />
          <span>Round {{ activeRound.roundNumber }} of 4</span>
        </div>
        <div class="vs-badge-lg">VS</div>
        <div class="break-indicator-pill">
          <span>{{ activeRound.homeBreaks ? 'Home Breaks' : 'Away Breaks' }}</span>
        </div>
        <div v-if="hcpDiffSummary" class="hcp-diff-banner">
          <Sparkles :size="12" />
          <span>{{ hcpDiffSummary }}</span>
        </div>
      </div>

      <!-- Away Team Block -->
      <div class="team-battle-block is-away">
        <div class="team-score-numeral">{{ sheet.totalMatchPoints.away }}</div>
        <div class="team-info-col">
          <div class="team-role-pill">
            <Shield :size="12" />
            <span>Away Team</span>
          </div>
          <h1 class="team-name-lg" :title="sheet.awayTeam.name">{{ sheet.awayTeam.name }}</h1>
          <div class="team-wins-badge">
            <span>Rounds:</span>
            <strong>{{ sheet.totalRoundWins.away }} WINS</strong>
            <span v-if="sheet.awayTotalHandicap" class="text-xs text-amber-400">
              ({{ sheet.awayTotalHandicap }} Hcp)
            </span>
          </div>
        </div>
      </div>
    </header>

    <!-- 2. ACTIVE 3-TABLE MATCHUPS GRID -->
    <main class="league-tables-grid">
      <div
        v-for="(matchup, idx) in activeRound.matchups"
        :key="matchup.id"
        class="table-match-card"
        :class="{ 'is-live': matchup.homeScore === null || matchup.awayScore === null }"
      >
        <!-- Table Card Header -->
        <div class="table-card-top">
          <div class="table-num-pill">
            <Target :size="13" />
            <span>{{ getTableLabel(idx) }}</span>
          </div>
          <div
            class="match-state-pill"
            :class="matchup.homeScore !== null && matchup.awayScore !== null ? 'complete' : 'live'"
          >
            <span v-if="matchup.homeScore !== null && matchup.awayScore !== null">Final</span>
            <span v-else>Live Rack</span>
          </div>
        </div>

        <!-- Competitors Stack -->
        <div class="competitors-stack">
          <!-- Home Competitor Row -->
          <div
            class="competitor-row"
            :class="{ 'is-winner': matchup.homeScore !== null && matchup.homeScore > (matchup.awayScore ?? -1) }"
          >
            <div class="shooter-profile">
              <div v-if="matchup.homeBreaks" class="break-ball-badge" title="Home Player Breaks">
                <span>B</span>
              </div>
              <div class="shooter-name-wrap">
                <span class="shooter-name">{{ getShooterInfo('home', matchup.homePlayerIndex).name }}</span>
                <span class="shooter-meta">Hcp {{ getShooterInfo('home', matchup.homePlayerIndex).handicap }} • {{ sheet.homeTeam.name }}</span>
              </div>
            </div>
            <div class="rack-score-box">
              {{ matchup.homeScore !== null ? matchup.homeScore : '—' }}
            </div>
          </div>

          <!-- Away Competitor Row -->
          <div
            class="competitor-row"
            :class="{ 'is-winner': matchup.awayScore !== null && matchup.awayScore > (matchup.homeScore ?? -1) }"
          >
            <div class="shooter-profile">
              <div v-if="!matchup.homeBreaks" class="break-ball-badge" title="Away Player Breaks">
                <span>B</span>
              </div>
              <div class="shooter-name-wrap">
                <span class="shooter-name">{{ getShooterInfo('away', matchup.awayPlayerIndex).name }}</span>
                <span class="shooter-meta">Hcp {{ getShooterInfo('away', matchup.awayPlayerIndex).handicap }} • {{ sheet.awayTeam.name }}</span>
              </div>
            </div>
            <div class="rack-score-box">
              {{ matchup.awayScore !== null ? matchup.awayScore : '—' }}
            </div>
          </div>
        </div>

        <!-- Achievement Badges Row -->
        <div class="card-badges-row">
          <span v-if="matchup.homeBadges.isERO || matchup.awayBadges.isERO" class="badge-pill-tv badge-ero">
            ⚡ ERO (Run Out)
          </span>
          <span v-if="matchup.homeBadges.isTenZero || matchup.awayBadges.isTenZero" class="badge-pill-tv badge-skunk">
            🎯 10-0 Skunk
          </span>
          <span v-if="matchup.homeBadges.isEightBallBreak || matchup.awayBadges.isEightBallBreak" class="badge-pill-tv badge-break">
            🎱 8 on Break
          </span>
        </div>
      </div>
    </main>

    <!-- 3. NEXT ROUND ON-DECK STRIP & PERMANENT QR CONNECT DOCK -->
    <div class="next-round-strip">
      <div v-if="nextRound" class="next-round-label">
        <ArrowRight :size="15" class="text-amber-400" />
        <span>Next Up: Round {{ nextRound.roundNumber }}</span>
      </div>
      <div v-if="nextRound" class="next-matchups-list">
        <div
          v-for="(matchup, mIdx) in nextRound.matchups"
          :key="matchup.id"
          class="next-matchup-pill"
        >
          <span class="h-shooter">{{ getShooterInfo('home', matchup.homePlayerIndex).name }}</span>
          <span class="vs">vs</span>
          <span class="a-shooter">{{ getShooterInfo('away', matchup.awayPlayerIndex).name }}</span>
          <span class="text-xs text-slate-500">({{ getTableLabel(mIdx) }})</span>
        </div>
      </div>
      <div v-else class="next-round-label">
        <Sparkles :size="15" class="text-emerald-400" />
        <span>All 4 Rounds Concluded • Live Match Finalizing</span>
      </div>

      <!-- Permanent TableRun QR Connect Portal -->
      <TvTournamentQrDock variant="compact" title="Connect to League Night" />
    </div>

    <!-- 4. BOTTOM 3D COMMERCIAL ADS OR LEAGUE HONORS MARQUEE -->
    <footer class="tv-footer">
      <div v-if="displayStore.isTvAdsVisible" class="tv-bottom-ads-strip">
        <TvShowcaseCarousel />
      </div>
      <div v-else class="league-footer-marquee">
        <div class="marquee-badge">
          <Trophy :size="12" />
          <span>Division Honors</span>
        </div>
        <div class="marquee-track">
          <div
            v-for="(team, rankIdx) in leagueStore.seasonStats.standings.slice(0, 6)"
            :key="team.teamName"
            class="standing-item"
          >
            <span class="standing-rank">#{{ rankIdx + 1 }}</span>
            <span>{{ team.teamName }}</span>
            <span class="standing-record">({{ team.roundPoints }} pts)</span>
            <span class="marquee-divider">•</span>
          </div>
          <div
            v-for="shooter in leagueStore.seasonStats.topShooters.slice(0, 4)"
            :key="shooter.playerName"
            class="standing-item"
          >
            <span class="text-amber-400 font-bold">⭐ Top Gun:</span>
            <span>{{ shooter.playerName }} ({{ shooter.teamName }})</span>
            <span class="standing-record">{{ shooter.pointsPerGame.toFixed(1) }} avg • {{ shooter.totalWins }} wins</span>
            <span class="marquee-divider">•</span>
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>
