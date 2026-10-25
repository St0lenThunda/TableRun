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
import TvTableCard from './TvTableCard.vue';
import TvOnDeckQueue from './TvOnDeckQueue.vue';
import TvSponsorCard from './TvSponsorCard.vue';
import TvSponsorTicker from './TvSponsorTicker.vue';
import TvPairingScreen from './TvPairingScreen.vue';
import TvDiagnosticModal from './TvDiagnosticModal.vue';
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
} from 'lucide-vue-next';

const bracketStore = useBracketStore();
const tableStore = useTableStore();
const displayStore = useDisplayStore();
const sponsorStore = useSponsorStore();

// Live Real-Time Clock & Sponsor Rotations
const currentTime = ref('');
let clockIntervalId: number | null = null;
let headerIntervalId: number | null = null;
let gridIntervalId: number | null = null;

function updateClock() {
  const now = new Date();
  currentTime.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

const isPairingViewOpen = ref(false);
const isDiagnosticsOpen = ref(false);

function handleTvKeyDown(e: KeyboardEvent) {
  // Toggle diagnostics modal when pressing 'D' on keyboard or TV remote
  if (e.key === 'd' || e.key === 'D') {
    isDiagnosticsOpen.value = !isDiagnosticsOpen.value;
  }
}

onMounted(() => {
  updateClock();
  clockIntervalId = setInterval(updateClock, 1000) as unknown as number;
  headerIntervalId = setInterval(() => { sponsorStore.rotateNext('TV_HEADER'); }, 12000) as unknown as number;
  gridIntervalId = setInterval(() => { sponsorStore.rotateNext('TV_GRID_CARD'); }, 14000) as unknown as number;
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleTvKeyDown);
  }
});

onUnmounted(() => {
  if (clockIntervalId !== null) clearInterval(clockIntervalId);
  if (headerIntervalId !== null) clearInterval(headerIntervalId);
  if (gridIntervalId !== null) clearInterval(gridIntervalId);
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
 * Handles pairing completion from TvPairingScreen.
 * Closes the rendezvous screen and seamlessly launches the live 4K Bar TV scoreboard.
 */
function handleScreenPaired(channel: string) {
  setTimeout(() => {
    isPairingViewOpen.value = false;
    // Hard fallback: If bracketStore still lacks tournament after 2.5s, reload with channel param
    if (!bracketStore.activeTournament && typeof window !== 'undefined') {
      window.location.href = `${window.location.origin}${window.location.pathname}?channel=${encodeURIComponent(channel)}#display`;
    }
  }, 1200);
}
</script>

<template>
  <div class="bar-tv-root">
    <!-- Top Broadcast Header Bar -->
    <header class="tv-header">
      <div class="tv-header-left">
        <div class="tv-brand">
          <div class="ball-icon"><span>8</span></div>
          <span class="brand-text">TableRun</span>
        </div>

        <div class="tv-v-divider"></div>

        <div class="tv-event-meta">
          <h2 class="tv-tournament-title">
            {{ bracketStore.activeTournament?.name ?? 'TableRun Tournament' }}
            <span v-if="sponsorStore.activeHeaderSponsor" class="tv-title-sponsor">
              — Presented by {{ sponsorStore.activeHeaderSponsor.businessName }}
            </span>
          </h2>
          <div class="tv-badges">
            <span class="tv-meta-tag format-tag">
              {{ bracketStore.activeTournament?.format === 'DOUBLE_ELIMINATION' ? 'DOUBLE ELIMINATION' : 'KNOCKOUT' }}
            </span>
            <span class="tv-meta-tag discipline-tag">
              {{ bracketStore.activeTournament?.discipline ?? '8-BALL' }}
            </span>
            <span class="tv-meta-tag race-tag">
              RACE TO {{ bracketStore.activeTournament?.defaultRaceTo ?? 3 }}
            </span>
          </div>
        </div>
      </div>

      <div class="tv-header-right">
        <!-- Live Real-Time Clock -->
        <div class="tv-live-clock">
          <Clock :size="15" class="clock-icon" />
          <span>{{ currentTime }}</span>
        </div>

        <!-- Sponsor / Demo Manager Trigger -->
        <button
          type="button"
          class="tv-control-btn btn-sponsor"
          :class="{ 'is-demo': sponsorStore.isDemoMode }"
          :title="sponsorStore.isDemoMode ? 'Demo Mode Active — Click to manage sponsors' : 'Manage Venue Sponsors'"
          @click="sponsorStore.openManager()"
        >
          <Sparkles :size="14" />
          <span>{{ sponsorStore.isDemoMode ? 'Demo Mode' : 'Sponsors' }}</span>
        </button>

        <!-- Telemetry & Diagnostic Modal Trigger -->
        <button
          type="button"
          class="tv-control-btn btn-diag"
          title="Display Telemetry & Diagnostics (Press D)"
          @click="isDiagnosticsOpen = true"
        >
          <Activity :size="15" />
          <span>Diag</span>
        </button>

        <!-- TV Screen Pairing Toggle -->
        <button
          type="button"
          class="tv-control-btn"
          title="Pair this Screen to a Tournament"
          @click="isPairingViewOpen = !isPairingViewOpen"
        >
          <Tv :size="15" />
          <span>{{ isPairingViewOpen ? 'Scoreboard' : 'Pair' }}</span>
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

        <!-- Exit TV Mode Button: Only visible to authorized Directors (prevents TV Bro patrons from editing bracket) -->
        <button
          v-if="bracketStore.canEditMatches"
          type="button"
          class="tv-control-btn btn-exit"
          title="Return to Bracket View"
          @click="displayStore.toggleTvMode(false)"
        >
          <ArrowLeft :size="15" />
          <span>Bracket</span>
        </button>
      </div>
    </header>

    <!-- TV Pairing Screen (When not paired or user opens pairing) -->
    <TvPairingScreen
      v-if="!bracketStore.activeTournament || isPairingViewOpen"
      @paired="handleScreenPaired"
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

      <!-- Active Tables Grid (Scrollable if > 6 tables) -->
      <main class="tv-tables-container">
      <div class="tv-tables-grid">
        <TvTableCard
          v-for="table in tableStore.tables"
          :key="table.id"
          :table="table"
          :match="getMatchForTable(table.currentMatchId)"
          :handicap-type="bracketStore.activeTournament?.handicapType"
        />

        <!-- High-Contrast Sponsor Grid Card -->
        <TvSponsorCard
          v-if="sponsorStore.activeGridSponsor && (sponsorStore.isDemoMode || tableStore.openTableCount > 0)"
          :sponsor="sponsorStore.activeGridSponsor"
        />
      </div>
    </main>

    <!-- Bottom On-Deck Queue Strip & Sponsor Ticker -->
    <footer class="tv-footer">
      <TvOnDeckQueue :queued-matches="bracketStore.readyQueue" />
      <TvSponsorTicker v-if="sponsorStore.activeTickerSponsor" />
    </footer>
    </template>

    <!-- TV Diagnostic Telemetry Modal -->
    <TvDiagnosticModal
      :is-open="isDiagnosticsOpen"
      @close="isDiagnosticsOpen = false"
    />
  </div>
</template>

<style scoped>
.bar-tv-root {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100vw;
  background: radial-gradient(circle at top center, #0f172a 0%, #060913 100%);
  color: #f8fafc;
  overflow: hidden;
  user-select: none;
}

/* Header */
.tv-header {
  height: 64px;
  background: rgba(11, 16, 29, 0.98);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.6);
  padding: 0 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  z-index: 10;
}

.tv-header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.tv-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ball-icon {
  width: 28px;
  height: 28px;
  background: #000;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #fff;
  box-shadow: 0 0 10px rgba(255, 255, 255, 0.3);
}

.ball-icon span {
  font-size: 13px;
  font-weight: 900;
  color: #fff;
}

.brand-text {
  font-size: 18px;
  font-weight: 900;
  letter-spacing: -0.5px;
  background: linear-gradient(135deg, #38bdf8, #06b6d4);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.tv-v-divider {
  width: 1px;
  height: 28px;
  background: rgba(255, 255, 255, 0.15);
}

.tv-event-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tv-tournament-title {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #f1f5f9;
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.tv-title-sponsor {
  font-size: 13px;
  font-weight: 700;
  color: #38bdf8;
  letter-spacing: normal;
}

.tv-badges {
  display: flex;
  gap: 6px;
}

.tv-meta-tag {
  font-size: 10px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 4px;
}
.format-tag { background: rgba(6, 182, 212, 0.15); color: #38bdf8; border: 1px solid rgba(6, 182, 212, 0.3); }
.discipline-tag { background: rgba(255, 255, 255, 0.08); color: #e2e8f0; }
.race-tag { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }

.tv-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.tv-live-clock {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--mono);
  font-size: 16px;
  font-weight: 800;
  color: #38bdf8;
  background: rgba(6, 182, 212, 0.1);
  border: 1px solid rgba(6, 182, 212, 0.25);
  padding: 6px 12px;
  border-radius: 8px;
}

.tv-control-btn {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1;
  padding: 7px 12px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  transition: all 0.15s;
}

.tv-control-btn:hover {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}

.btn-sponsor {
  background: rgba(56, 189, 248, 0.1);
  border-color: rgba(56, 189, 248, 0.25);
  color: #38bdf8;
}

.btn-sponsor:hover {
  background: rgba(56, 189, 248, 0.2);
}

.btn-sponsor.is-demo {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(245, 158, 11, 0.4);
  color: #fbbf24;
  box-shadow: 0 0 10px rgba(245, 158, 11, 0.2);
}

.btn-exit {
  background: rgba(245, 158, 11, 0.15);
  border-color: rgba(245, 158, 11, 0.35);
  color: #fbbf24;
}
.btn-exit:hover {
  background: rgba(245, 158, 11, 0.28);
}

/* Champion Banner */
.champion-banner {
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.2) 0%, rgba(245, 158, 11, 0.05) 100%);
  border-bottom: 1px solid rgba(245, 158, 11, 0.35);
  padding: 8px 28px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.trophy-bounce {
  color: #fbbf24;
}

.champ-text-group {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.champ-sub {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.8px;
  color: #fbbf24;
}

.champ-name {
  font-size: 15px;
  font-weight: 800;
  color: #fff;
}

.champ-sparkle {
  color: #fbbf24;
}

/* Tables Area */
.tv-tables-container {
  flex: 1;
  padding: 24px 28px;
  overflow-y: auto;
}

.tv-tables-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 20px;
  max-width: 1600px;
  margin: 0 auto;
}

/* Footer Queue */
.tv-footer {
  flex-shrink: 0;
}
</style>
