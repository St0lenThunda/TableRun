<script setup lang="ts">
/**
 * @file BarTvDisplay.vue
 * @description Full-screen kiosk display for overhead bar TVs and venue projectors.
 * Provides high-contrast active table scoreboards, On-Deck queues, and live clock.
 */

import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useBracketStore } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import { useDisplayStore } from '../../stores/displayStore';
import { useSponsorStore } from '../../stores/sponsorStore';
import { usePayoutStore } from '../../stores/payoutStore';
import { useChampsLeagueStore } from '../../packages/champs-league';
import { buildTournamentVictorySummary } from '../../engine/payout/victorySummary';
import TvChampionSpotlight from './TvChampionSpotlight.vue';
import { useTvViewport } from '../../composables/useTvViewport';
import { useStickRuntime } from '../../composables/useStickRuntime';
import TvTableCard from './TvTableCard.vue';
import TvOnDeckQueue from './TvOnDeckQueue.vue';
import TvSponsorTicker from './TvSponsorTicker.vue';
import TvPairingScreen from './TvPairingScreen.vue';
import TvShowcaseCarousel from './TvShowcaseCarousel.vue';
import TvLeagueScoreboard from './TvLeagueScoreboard.vue';
import TvCarouselPagination from './TvCarouselPagination.vue';
import { useTvTableCarousel } from '../../composables/useTvTableCarousel';
import { fetchRemoteTournamentState } from '../../services/syncService';
import type { Match } from '../../types/bracket';
import {
  Maximize,
  Minimize,
  ArrowLeft,
  Trophy,
  Clock,
  Sparkles,
  Tv,
  Activity,
  Shield,
  Columns,
  LayoutGrid,
  Info,
} from 'lucide-vue-next';

const bracketStore = useBracketStore();
const tableStore = useTableStore();
const displayStore = useDisplayStore();
const sponsorStore = useSponsorStore();
const payoutStore = usePayoutStore();
const champsStore = useChampsLeagueStore();
const isSpotlightDismissed = ref(false);
const victorySummary = computed(() =>
  buildTournamentVictorySummary({
    tournament: bracketStore.activeTournament,
    matches: bracketStore.matches,
    players: bracketStore.players,
    payoutSummary: payoutStore.summary,
  }),
);
const { isCompactTv, is4kTv } = useTvViewport();
const stick = useStickRuntime();
const carousel = useTvTableCarousel(computed(() => tableStore.tables));

// Live Real-Time Clock
const currentTime = ref('');
let clockIntervalId: number | null = null;

function updateClock() {
  const now = new Date();
  currentTime.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

const isPairingViewOpen = ref(false);

function handleTvKeyDown(e: KeyboardEvent) {
  // Toggle diagnostics modal when pressing 'D' on keyboard or TV remote
  if (e.key === 'd' || e.key === 'D') {
    displayStore.toggleDiagnostics();
  }
  // Toggle bottom commercial ads marquee when pressing 'A' on keyboard or TV remote
  if (e.key === 'a' || e.key === 'A') {
    displayStore.toggleTvAds();
  }
  // Toggle broadcast feed between Tournament and League when pressing 'L'
  if (e.key === 'l' || e.key === 'L') {
    displayStore.toggleTvDisplayFeed();
  }
  // Toggle Pairing Screen when pressing 'P' on keyboard or TV remote
  if (e.key === 'p' || e.key === 'P') {
    isPairingViewOpen.value = !isPairingViewOpen.value;
  }
  // Toggle table layout between 2-Up Jumbo and All-Table Grid when pressing 'T'
  if (e.key === 't' || e.key === 'T') {
    displayStore.toggleTvTableLayout();
  }
  // Pause / resume 7-second carousel rotation when pressing Spacebar
  if (e.key === ' ') {
    e.preventDefault();
    displayStore.toggleTvRotationPause();
  }
  // Manual previous / next table cycling via arrow keys
  if (e.key === 'ArrowRight') {
    carousel.nextPage();
  } else if (e.key === 'ArrowLeft') {
    carousel.prevPage();
  }
}

onMounted(() => {
  updateClock();
  clockIntervalId = setInterval(updateClock, 1000) as unknown as number;
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleTvKeyDown);
  }
});

onUnmounted(() => {
  if (clockIntervalId !== null) clearInterval(clockIntervalId);
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleTvKeyDown);
  }
});

/** Finds the match associated with a specific table */
function getMatchForTable(matchId: string | null): Match | null {
  if (!matchId) return null;
  return bracketStore.matches.find((m) => m.id === matchId) ?? null;
}

const championName = computed(() => {
  if (!bracketStore.champion) return null;
  return bracketStore.champion.name;
});

/**
 * Evaluates whether the currently selected broadcast feed has active match content loaded.
 * In LEAGUE mode, checks `champsStore.activeSheet`; in TOURNAMENT mode, checks `bracketStore.activeTournament`.
 */
const hasActiveBroadcastContent = computed<boolean>(() => {
  if (displayStore.effectiveTvFeed === 'LEAGUE') {
    return !!champsStore.activeSheet;
  }
  return !!bracketStore.activeTournament;
});

/**
 * Handles pairing completion from TvPairingScreen.
 * Seamlessly transitions from the rendezvous pairing screen into the live 4K Bar TV scoreboard.
 *
 * In commercial pool halls, TV sticks (like onn. Google TV running TV Bro) often boot to the default
 * kiosk URL `tablerun.netlify.app/#display`. When the tournament director claims the TV's code on mobile,
 * this function:
 * 1. Confirms the pair visually for 800ms.
 * 2. If the active tournament or league sheet is already in memory, immediately drops the pairing overlay.
 * 3. If state is still in-flight over Netlify serverless Blobs, retries state fetches.
 * 4. As a guaranteed hard fallback for low-power Android WebViews, executes a clean location reload
 *    with `?channel=...&feed=league#display` so the cold-boot lifecycle re-hydrates IndexedDB cleanly.
 *
 * @param channel - The paired cue-sports channel slug
 */
async function handleScreenPaired(channel: string): Promise<void> {
  // Give the viewer a brief visual moment (800ms) to see the green success confirmation
  await new Promise((resolve) => setTimeout(resolve, 800));

  // Auto-switch feed to LEAGUE if no tournament is running and a league sheet is active
  if (!bracketStore.activeTournament && champsStore.activeSheet && displayStore.tvDisplayFeed === 'AUTO') {
    displayStore.setTvDisplayFeed('LEAGUE');
  }

  // Fast path: If the tournament or league snapshot is already in memory, reveal scoreboard instantly
  if (hasActiveBroadcastContent.value) {
    isPairingViewOpen.value = false;
    return;
  }

  // Adaptive polling: Attempt up to 3 quick state fetches (spaced 700ms apart)
  // to allow the director's device to finish publishing its snapshot to Netlify Blobs
  for (let attempt = 1; attempt <= 3; attempt++) {
    const restored = await fetchRemoteTournamentState();
    if (!bracketStore.activeTournament && champsStore.activeSheet && displayStore.tvDisplayFeed === 'AUTO') {
      displayStore.setTvDisplayFeed('LEAGUE');
    }
    if (restored || hasActiveBroadcastContent.value) {
      isPairingViewOpen.value = false;
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 700));
  }

  // Deterministic fallback for low-power TV sticks / TV Bro browser:
  // Force a clean document reload with the new channel query parameter so App.vue
  // runs its cold-boot lifecycle.
  if (typeof window !== 'undefined') {
    const isLeague = displayStore.effectiveTvFeed === 'LEAGUE';
    const feedQuery = isLeague ? '&feed=league' : '';
    const targetUrl = `${window.location.origin}${window.location.pathname}?channel=${encodeURIComponent(channel)}${feedQuery}#display`;
    if (window.location.href !== targetUrl) {
      window.location.replace(targetUrl);
    } else {
      window.location.reload();
    }
  }
}
</script>

<template>
  <div class="bar-tv-root" :class="{ 'is-compact-tv': isCompactTv, 'is-4k-tv': is4kTv }">
    <!-- Top Broadcast Header Bar -->
    <header class="tv-header">
      <div class="tv-header-left">
        <div class="tv-brand">
          <div class="ball-icon"><span>8</span></div>
          <span class="brand-text">TableRun</span>
        </div>

        <div class="tv-v-divider"></div>

        <div class="tv-event-meta">
          <h2 class="tv-tournament-title" :title="bracketStore.activeTournament?.name">
            {{ bracketStore.activeTournament ? bracketStore.activeTournament.name : '4K Bar TV Signage Kiosk' }}
          </h2>
          <div class="tv-badges">
            <template v-if="bracketStore.activeTournament">
              <span class="tv-meta-tag format-tag">
                {{ bracketStore.activeTournament.format === 'DOUBLE_ELIMINATION' ? 'DOUBLE ELIMINATION' : 'KNOCKOUT' }}
              </span>
              <span class="tv-meta-tag discipline-tag">
                {{ bracketStore.activeTournament.discipline }}
              </span>
              <span class="tv-meta-tag race-tag">
                RACE TO {{ bracketStore.activeTournament.defaultRaceTo ?? 3 }}
              </span>
            </template>
            <template v-else>
              <span class="tv-meta-tag format-tag">PAIRING RENDEZVOUS</span>
              <span class="tv-meta-tag race-tag">LIVE KIOSK</span>
            </template>
          </div>
        </div>
      </div>

      <div class="tv-header-right">
        <!-- Live Real-Time Clock -->
        <div class="tv-live-clock">
          <Clock :size="15" class="clock-icon" />
          <span>{{ currentTime }}</span>
        </div>

        <!-- Toggleable 3D Commercial Ads Marquee Button -->
        <button
          type="button"
          class="tv-control-btn btn-ads"
          :class="{ 'is-active': displayStore.isTvAdsVisible }"
          :title="displayStore.isTvAdsVisible ? 'Hide Bottom Ads Marquee (Press A)' : 'Show Bottom Ads Marquee (Press A)'"
          @click="displayStore.toggleTvAds()"
        >
          <Sparkles :size="14" />
          <span class="btn-text">Ads: {{ displayStore.isTvAdsVisible ? 'ON' : 'OFF' }}</span>
        </button>

        <!-- Telemetry & Diagnostic Modal Trigger -->
        <button
          type="button"
          class="tv-control-btn btn-diag"
          title="Display Telemetry & Diagnostics (Press D)"
          @click="displayStore.openDiagnostics()"
        >
          <Activity :size="15" />
          <span class="btn-text">Diag</span>
        </button>

        <!-- Self-Aware Stick Info & Offline Code HUD Trigger -->
        <button
          v-if="stick.isStick.value"
          type="button"
          class="tv-control-btn"
          :class="{ 'is-active': stick.hudVisible.value }"
          title="Show Stick Status, Lease & Offline Codes (Press I)"
          @click="stick.toggleHud()"
        >
          <Info :size="15" />
          <span class="btn-text">Stick</span>
        </button>

        <!-- TV Screen Pairing Toggle -->
        <button
          type="button"
          class="tv-control-btn"
          title="Pair this Screen to a Tournament"
          @click="isPairingViewOpen = !isPairingViewOpen"
        >
          <Tv :size="15" />
          <span class="btn-text">{{ isPairingViewOpen ? 'Scoreboard' : 'Pair' }}</span>
        </button>

        <!-- Toggle between Tournament Bracket and League Night Broadcast Feeds -->
        <button
          type="button"
          class="tv-control-btn btn-feed"
          :class="{ 'is-league': displayStore.effectiveTvFeed === 'LEAGUE' }"
          :title="`Switch Display Feed (Press L) — Currently showing ${displayStore.effectiveTvFeed}`"
          @click="displayStore.toggleTvDisplayFeed()"
        >
          <Shield v-if="displayStore.effectiveTvFeed === 'LEAGUE'" :size="14" class="text-amber-400" />
          <Trophy v-else :size="14" class="text-sky-400" />
          <span class="btn-text">{{ displayStore.effectiveTvFeed === 'LEAGUE' ? 'League' : 'Tourney' }}</span>
        </button>

        <!-- Toggle 2-Up Jumbo vs All-Table Grid (Press T) -->
        <button
          v-if="displayStore.effectiveTvFeed !== 'LEAGUE'"
          type="button"
          class="tv-control-btn btn-layout"
          :title="displayStore.tvTableLayout === 'PAGED_2' ? 'Switch to All-Table Grid (Press T)' : 'Switch to 2-Up Jumbo (Press T)'"
          @click="displayStore.toggleTvTableLayout()"
        >
          <Columns v-if="displayStore.tvTableLayout === 'PAGED_2'" :size="14" />
          <LayoutGrid v-else :size="14" />
          <span class="btn-text">{{ displayStore.tvTableLayout === 'PAGED_2' ? '2-Up' : 'Grid' }}</span>
        </button>

        <!-- Fullscreen Toggle -->
        <button
          type="button"
          class="tv-control-btn"
          :title="displayStore.isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen (F11)'"
          @click="displayStore.toggleFullscreen"
        >
          <Minimize v-if="displayStore.isFullscreen" :size="16" />
          <Maximize v-else :size="16" />
        </button>

        <!-- Exit TV Mode Button: Return to Bracket View -->
        <button
          type="button"
          class="tv-control-btn btn-exit"
          title="Return to Bracket View"
          @click="displayStore.toggleTvMode(false)"
        >
          <ArrowLeft :size="15" />
          <span class="btn-text">Exit</span>
        </button>
      </div>
    </header>

    <!-- TV Pairing Screen (When not paired or user opens pairing) -->
    <TvPairingScreen
      v-if="!hasActiveBroadcastContent || isPairingViewOpen"
      @paired="handleScreenPaired"
    />

    <template v-else>
      <!-- LEAGUE NIGHT OVERHEAD SIGNAGE FEED -->
      <TvLeagueScoreboard v-if="displayStore.effectiveTvFeed === 'LEAGUE'" />

      <!-- TOURNAMENT BRACKET OVERHEAD SIGNAGE FEED -->
      <TvChampionSpotlight
        v-else-if="victorySummary.isCompleted && !isSpotlightDismissed"
        :summary="victorySummary"
        @dismiss="isSpotlightDismissed = true"
      />
      <template v-else>
        <!-- Optional Champion Announcement Banner -->
        <div v-if="championName" class="champion-banner">
          <Trophy :size="20" class="trophy-bounce" />
          <div class="champ-text-group">
            <span class="champ-sub">TOURNAMENT CHAMPION</span>
            <span class="champ-name">{{ championName }}</span>
          </div>
          <Sparkles :size="18" class="champ-sparkle" />
        </div>

        <!-- 2-Table Carousel Navigation & Countdown Bar -->
        <TvCarouselPagination
          :current-page="carousel.currentPage.value"
          :total-pages="carousel.totalPages.value"
          :table-range-label="carousel.tableRangeLabel.value"
          :rotation-progress="carousel.rotationProgress.value"
          :is-rotation-active="carousel.isRotationActive.value"
          @next="carousel.nextPage"
          @prev="carousel.prevPage"
          @go-to="carousel.goToPage"
        />

        <!-- Active Tables Container (2-Up Jumbo or All-Table Grid) -->
        <main
          class="tv-tables-container"
          :class="{
            'is-paged-2': displayStore.tvTableLayout === 'PAGED_2',
            'has-2-tables': carousel.visibleTables.value.length === 2
          }"
        >
          <Transition :name="`tv-slide-${carousel.pageDirection.value}`" mode="out-in">
            <div
              :key="displayStore.tvTableLayout === 'PAGED_2' ? carousel.currentPage.value : 'all'"
              :class="[
                displayStore.tvTableLayout === 'PAGED_2' ? 'tv-tables-paged-2' : 'tv-tables-grid',
                { 'has-2-tables': carousel.visibleTables.value.length === 2 }
              ]"
            >
              <TvTableCard
                v-for="table in carousel.visibleTables.value"
                :key="table.id"
                :table="table"
                :match="getMatchForTable(table.currentMatchId)"
                :handicap-type="bracketStore.activeTournament?.handicapType"
              />
            </div>
          </Transition>
        </main>

        <!-- Bottom On-Deck Queue Strip, Optional 3D Commercial Showcase Marquee & Sponsor Ticker -->
        <footer class="tv-footer">
          <TvOnDeckQueue :queued-matches="bracketStore.readyQueue" />
          <div v-if="displayStore.isTvAdsVisible" class="tv-bottom-ads-strip">
            <TvShowcaseCarousel />
          </div>
          <TvSponsorTicker v-else-if="sponsorStore.activeTickerSponsor" />
        </footer>
      </template>
    </template>
  </div>
</template>

<style scoped>
@import './barTvDisplay.css';
</style>
