<script setup lang="ts">
/**
 * @file TournamentControls.vue
 * @description Unified Master Director Header for TableRun.
 * Integrates brand identity, tournament metadata, sub-bracket navigation,
 * table allocation shelf toggles, and director actions into a single 52px bar.
 */

import { ref, computed } from 'vue';
import { useBracketStore } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import { useShotClockStore } from '../../stores/shotClockStore';
import { useDisplayStore } from '../../stores/displayStore';
import { useQrStore } from '../../stores/qrStore';
import { useSetupStore } from '../../stores/setupStore';
import type { BracketFormat, GameDiscipline } from '../../types/bracket';
import ResetTournamentModal from './ResetTournamentModal.vue';
import DirectorOverflowMenu from './DirectorOverflowMenu.vue';
import EventHubDropdown from './EventHubDropdown.vue';
import { hapticKeyTap } from '../../utils/hapticFeedback';
import {
  Trophy,
  Swords,
  ShieldAlert,
  Plus,
  Dices,
  Zap,
  Grid,
  Timer,
  Tv,
  QrCode,
  LayoutGrid,
  GitBranch,
  Layers,
} from 'lucide-vue-next';

const bracketStore = useBracketStore();
const tableStore = useTableStore();
const shotClockStore = useShotClockStore();
const displayStore = useDisplayStore();
const qrStore = useQrStore();
const setupStore = useSetupStore();

const isResetModalOpen = ref(false);

/** Can only shuffle draw if tournament has not completed any matches */
const canShuffle = computed(() => {
  return bracketStore.completedMatchesCount === 0 && bracketStore.matches.length > 0;
});

function handlePreset(format: BracketFormat, count: number, discipline: GameDiscipline) {
  bracketStore.initDemoTournament(format, count, discipline, 3);
}

function handleBrandClick(): void {
  hapticKeyTap();
  displayStore.toggleMobileMenu();
}

async function handleAutoAssign() {
  await tableStore.autoAssignReadyMatches();
}
</script>

<template>
  <header class="unified-header">
    <!-- Left: Brand & Tournament Info -->
    <div class="header-left">
      <div
        class="brand-group"
        role="button"
        tabindex="0"
        title="Toggle Tournament Navigation Menu"
        @click="handleBrandClick"
      >
        <div class="ball-icon" :class="{ 'ball-rotating': displayStore.isMobileMenuOpen }">
          <span>8</span>
        </div>
        <span class="brand-name">TableRun</span>
      </div>

      <div class="header-divider"></div>

      <div class="tournament-info">
        <h1 class="tournament-title" :title="bracketStore.activeTournament?.name">
          {{ bracketStore.activeTournament?.name ?? 'TableRun Tournament' }}
        </h1>

        <div class="meta-badges">
          <span
            class="badge race-badge"
            :class="{ 'flat-race': bracketStore.activeTournament?.handicapType === 'NONE' }"
          >
            {{ bracketStore.activeTournament?.handicapType === 'NONE' ? '🍺 Flat Race to ' : '🎯 Race to ' }}
            {{ bracketStore.activeTournament?.defaultRaceTo ?? 3 }}
          </span>

          <span class="badge discipline-badge">
            {{ bracketStore.activeTournament?.discipline ?? '8-BALL' }}
          </span>

          <span
            v-if="bracketStore.activeTournament?.handicapType && bracketStore.activeTournament?.handicapType !== 'NONE'"
            class="badge handicap-badge"
          >
            {{ bracketStore.activeTournament?.handicapType === 'FARGO' ? 'Fargo' : 'APA' }}
          </span>
        </div>
      </div>
    </div>

    <!-- Center: Segmented Sub-Bracket Switcher (Desktop) OR Floor / Tree Toggle (Mobile) -->
    <div class="header-center">
      <div v-if="displayStore.isMobileViewport" class="mobile-mode-switcher">
        <button
          type="button"
          class="mobile-segment-btn"
          :class="{ active: displayStore.mobileDirectorMode === 'FLOOR' }"
          title="Switch to Mobile Floor Commander"
          @click="displayStore.setMobileDirectorMode('FLOOR')"
        >
          <LayoutGrid :size="12" />
          <span>Floor</span>
        </button>
        <button
          type="button"
          class="mobile-segment-btn"
          :class="{ active: displayStore.mobileDirectorMode === 'BRACKET' }"
          title="Switch to Visual Knockout Tree"
          @click="displayStore.setMobileDirectorMode('BRACKET')"
        >
          <GitBranch :size="12" />
          <span>Tree</span>
        </button>
      </div>

      <div
        v-else-if="bracketStore.activeTournament?.format === 'DOUBLE_ELIMINATION'"
        class="bracket-segmented-control"
      >
        <button
          type="button"
          class="segment-btn"
          :class="{ active: bracketStore.activeBracketTab === 'WINNERS' }"
          title="Winners Bracket"
          @click="bracketStore.activeBracketTab = 'WINNERS'"
        >
          <Swords :size="13" />
          <span class="tab-label">Winners</span>
          <span class="count-pill">{{ bracketStore.winnersRounds.length }}</span>
        </button>

        <button
          type="button"
          class="segment-btn"
          :class="{ active: bracketStore.activeBracketTab === 'BOTH' }"
          title="Simultaneous Dual Bracket (Both Winners & Losers)"
          @click="bracketStore.activeBracketTab = 'BOTH'"
        >
          <Layers :size="13" />
          <span class="tab-label">Both</span>
        </button>

        <button
          type="button"
          class="segment-btn"
          :class="{ active: bracketStore.activeBracketTab === 'LOSERS' }"
          title="Losers Bracket"
          @click="bracketStore.activeBracketTab = 'LOSERS'"
        >
          <ShieldAlert :size="13" />
          <span class="tab-label">Losers</span>
          <span class="count-pill">{{ bracketStore.losersRounds.length }}</span>
        </button>

        <button
          type="button"
          class="segment-btn segment-finals"
          :class="{ active: bracketStore.activeBracketTab === 'FINALS' }"
          title="Grand Finals Arena"
          @click="bracketStore.activeBracketTab = 'FINALS'"
        >
          <Trophy :size="13" />
          <span class="tab-label">Finals</span>
          <span v-if="bracketStore.champion" class="champion-dot"></span>
        </button>
      </div>

      <div v-else class="single-elim-label">
        <Trophy :size="14" class="trophy-gold" />
        <span class="single-elim-text">Knockout Bracket</span>
      </div>
    </div>

    <!-- Right: Streamlined Operational Controls -->
    <div class="header-right">
      <!-- 1. Table Management Group -->
      <div class="action-cluster tables-cluster">
        <button
          type="button"
          class="btn-table-shelf"
          :class="{ active: tableStore.isDockExpanded }"
          :title="tableStore.isDockExpanded ? 'Close Table Shelf' : 'Open Venue Table Allocator'"
          @click="tableStore.isDockExpanded = !tableStore.isDockExpanded"
        >
          <Grid :size="13" />
          <span class="table-shelf-text">{{ tableStore.openTableCount }} Open</span>
          <span v-if="bracketStore.readyQueue.length > 0" class="ready-dot" title="Ready matches waiting"></span>
        </button>

        <!-- Quick Auto-Assign: available as long as matches to be played exist -->
        <button
          v-if="bracketStore.readyQueue.length > 0"
          type="button"
          class="btn-quick-auto"
          :class="{ 'is-waiting': tableStore.openTableCount === 0 }"
          :disabled="tableStore.openTableCount === 0"
          :title="
            tableStore.openTableCount > 0
              ? `Instantly pair ${Math.min(bracketStore.readyQueue.length, tableStore.openTableCount)} ready matches to free tables`
              : `All ${tableStore.tables.length} tables in match (${bracketStore.readyQueue.length} matches waiting)`
          "
          @click="handleAutoAssign"
        >
          <Zap :size="12" />
          <span v-if="tableStore.openTableCount > 0" class="btn-auto-text">Auto ({{ Math.min(bracketStore.readyQueue.length, tableStore.openTableCount) }})</span>
          <span v-else class="btn-auto-text">Queued ({{ bracketStore.readyQueue.length }})</span>
        </button>
      </div>

      <!-- 2. Match Tools: Shot Clock -->
      <button
        type="button"
        class="btn-tool btn-timer tool-clock"
        :class="{ active: shotClockStore.isOpen }"
        title="Open Match Shot Clock [Space, R, B, E]"
        @click="shotClockStore.toggleClock()"
      >
        <Timer :size="13" />
        <span class="btn-text">Clock</span>
      </button>

      <!-- 3. Broadcast & Sharing (Connected Button Group) -->
      <div class="btn-group broadcast-group tool-broadcast">
        <button
          type="button"
          class="btn-group-item btn-tv"
          title="Switch to Fullscreen Bar TV Signage Mode (#display)"
          @click="displayStore.toggleTvMode(true)"
        >
          <Tv :size="13" />
          <span class="btn-text">TV</span>
        </button>

        <button
          type="button"
          class="btn-group-item btn-qr"
          :class="{ active: qrStore.isOpen }"
          title="Share Player Phone Bracket QR Code (#player)"
          @click="qrStore.openModal()"
        >
          <QrCode :size="13" />
          <span class="btn-text">QR</span>
        </button>
      </div>

      <!-- 4. Unified Event & Financial Suites Hub -->
      <div class="tool-suites">
        <EventHubDropdown />
      </div>

      <!-- 5. Conditional Shuffle Draw (Visible only before matches begin) -->
      <button
        v-if="canShuffle"
        type="button"
        class="btn-shuffle tool-shuffle"
        title="Randomize / Blind Draw (Shuffle players into bracket)"
        @click="bracketStore.shuffleTournamentDraw"
      >
        <Dices :size="13" />
        <span class="btn-text">Shuffle</span>
      </button>

      <!-- 6. New Tournament Button -->
      <button
        type="button"
        class="btn-new tool-new"
        title="Create New Tournament / Custom Roster"
        @click="setupStore.openModal()"
      >
        <Plus :size="14" />
        <span class="btn-new-text">New</span>
      </button>

      <!-- 7. Compact Progress Pill -->
      <div class="progress-pill tool-progress" title="Tournament Progression">
        <span class="progress-ratio">{{ bracketStore.completedMatchesCount }}/{{ bracketStore.playableMatchesTotal }}</span>
        <span class="progress-pct">{{ bracketStore.progressPercent }}%</span>
      </div>

      <!-- Overflow Menu (Presets, TV view, Reset) -->
      <DirectorOverflowMenu
        @select-preset="handlePreset"
        @open-reset="isResetModalOpen = true"
      />
    </div>

    <!-- Modals -->
    <ResetTournamentModal
      :is-open="isResetModalOpen"
      @close="isResetModalOpen = false"
    />
  </header>
</template>

<style scoped>
.unified-header {
  height: 52px; background: rgba(10, 14, 24, 0.95); backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px); border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 max(12px, env(safe-area-inset-right, 12px)) 0 max(12px, env(safe-area-inset-left, 12px));
  position: sticky; top: 0; z-index: 100; box-sizing: border-box; user-select: none;
  gap: 8px; width: 100%; max-width: 100vw;
}

.header-left { display: flex; align-items: center; gap: 8px; min-width: 0; flex-shrink: 1; overflow: hidden; }
.brand-group { display: flex; align-items: center; gap: 7px; flex-shrink: 0; cursor: pointer; }
.ball-icon {
  width: 26px; height: 26px; border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #334155, #020617);
  border: 1px solid rgba(255, 255, 255, 0.2); display: flex; align-items: center;
  justify-content: center; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
  transition: transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s ease; flex-shrink: 0;
}
.ball-icon.ball-rotating { transform: rotate(360deg) scale(1.1); box-shadow: 0 0 14px rgba(56, 189, 248, 0.6), 0 2px 8px rgba(0, 0, 0, 0.8); }
.ball-icon span { font-family: var(--mono); font-size: 11px; font-weight: 900; color: #fff; }
.brand-name { font-weight: 800; font-size: 14.5px; letter-spacing: -0.3px; color: #f8fafc; white-space: nowrap; }
.header-divider { width: 1px; height: 18px; background: rgba(255, 255, 255, 0.1); flex-shrink: 0; }

.tournament-info { display: flex; align-items: center; gap: 6px; min-width: 0; overflow: hidden; white-space: nowrap; }
.tournament-title {
  margin: 0; font-size: 13.5px; font-weight: 700; color: #e2e8f0;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 180px; min-width: 0;
}
.meta-badges { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
.badge { font-size: 9.5px; font-weight: 700; padding: 1.5px 5.5px; border-radius: 5px; white-space: nowrap; }
.race-badge { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
.race-badge.flat-race { background: rgba(16, 185, 129, 0.15); color: #34d399; border-color: rgba(16, 185, 129, 0.3); }
.discipline-badge { background: rgba(6, 182, 212, 0.12); color: #38bdf8; border: 1px solid rgba(6, 182, 212, 0.25); }
.handicap-badge { background: rgba(139, 92, 246, 0.15); color: #c084fc; }

.header-center { display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.mobile-mode-switcher {
  display: flex; background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; padding: 2px; gap: 2px;
}
.mobile-segment-btn {
  background: transparent; border: none; color: #94a3b8; padding: 4px 8px;
  font-size: 11px; font-weight: 700; border-radius: 6px; cursor: pointer;
  display: flex; align-items: center; gap: 4px; transition: all 0.15s ease; white-space: nowrap;
}
.mobile-segment-btn:hover { color: #f1f5f9; background: rgba(255, 255, 255, 0.06); }
.mobile-segment-btn.active {
  background: rgba(6, 182, 212, 0.25); color: #38bdf8;
  border: 1px solid rgba(6, 182, 212, 0.45); box-shadow: 0 1px 4px rgba(6, 182, 212, 0.2);
}
.bracket-segmented-control {
  display: flex; background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 8px; padding: 2px; gap: 2px;
}
.segment-btn {
  background: transparent; border: none; color: #94a3b8; padding: 4.5px 9.5px;
  font-size: 11px; font-weight: 600; border-radius: 6px; cursor: pointer;
  display: flex; align-items: center; gap: 4px; transition: all 0.15s ease; white-space: nowrap;
}
.segment-btn:hover { color: #e2e8f0; background: rgba(255, 255, 255, 0.06); }
.segment-btn.active { background: rgba(6, 182, 212, 0.2); color: #38bdf8; border: 1px solid rgba(6, 182, 212, 0.4); }
.segment-finals.active { background: rgba(245, 158, 11, 0.2); color: #fbbf24; border-color: rgba(245, 158, 11, 0.4); }
.count-pill { font-size: 9.5px; background: rgba(255, 255, 255, 0.08); padding: 1px 4px; border-radius: 4px; }
.champion-dot { width: 6px; height: 6px; border-radius: 50%; background: #f59e0b; box-shadow: 0 0 6px #f59e0b; }
.single-elim-label { display: flex; align-items: center; gap: 6px; font-size: 11.5px; font-weight: 700; color: #f1f5f9; white-space: nowrap; }
.trophy-gold { color: #f59e0b; }

.header-right { display: flex; align-items: center; gap: 5px; flex-shrink: 0; margin-left: auto; }

/* 1. Table Management Action Cluster */
.action-cluster { display: flex; align-items: center; gap: 4px; }
.btn-table-shelf {
  background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1; padding: 5px 8px; font-size: 11px; font-weight: 600; border-radius: 7px;
  cursor: pointer; display: flex; align-items: center; gap: 4px; transition: all 0.15s ease; user-select: none; white-space: nowrap;
}
.btn-table-shelf:hover, .btn-table-shelf.active { background: rgba(6, 182, 212, 0.15); border-color: rgba(6, 182, 212, 0.4); color: #38bdf8; }
.ready-dot { width: 6px; height: 6px; border-radius: 50%; background: #10b981; box-shadow: 0 0 6px #10b981; }

.btn-quick-auto {
  background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.35); color: #34d399;
  padding: 5px 7px; font-size: 10.5px; font-weight: 700; border-radius: 7px; cursor: pointer;
  display: flex; align-items: center; gap: 3.5px; transition: all 0.15s ease; white-space: nowrap;
}
.btn-quick-auto:hover:not(:disabled) { background: rgba(16, 185, 129, 0.25); }
.btn-quick-auto.is-waiting { background: rgba(245, 158, 11, 0.1); border-color: rgba(245, 158, 11, 0.25); color: #fbbf24; opacity: 0.8; cursor: not-allowed; }

/* 2. Unified Tool & Utility Buttons */
.btn-tool {
  background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1; padding: 5px 8px; font-size: 11px; font-weight: 600; border-radius: 7px;
  cursor: pointer; display: flex; align-items: center; gap: 4px; transition: all 0.15s ease; user-select: none; white-space: nowrap;
}
.btn-tool:hover { background: rgba(255, 255, 255, 0.09); color: #f1f5f9; }
.btn-timer:hover, .btn-timer.active { background: rgba(6, 182, 212, 0.15); border-color: rgba(6, 182, 212, 0.4); color: #38bdf8; }

/* 3. Connected Button Group (Broadcast & Sharing) */
.btn-group { display: flex; align-items: center; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 7px; padding: 1px; }
.btn-group-item {
  background: transparent; border: none; color: #94a3b8; padding: 4px 7px;
  font-size: 11px; font-weight: 600; border-radius: 5px; cursor: pointer;
  display: flex; align-items: center; gap: 3.5px; transition: all 0.15s ease; white-space: nowrap;
}
.btn-group-item:hover { color: #f1f5f9; background: rgba(255, 255, 255, 0.06); }
.btn-tv:hover { color: #34d399; }
.btn-qr:hover, .btn-qr.active { color: #a78bfa; background: rgba(139, 92, 246, 0.15); }

/* 4. Conditional Shuffle Button */
.btn-shuffle {
  background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.3); color: #fbbf24;
  padding: 5px 8px; font-size: 11px; font-weight: 600; border-radius: 7px;
  cursor: pointer; display: flex; align-items: center; gap: 4px; transition: all 0.15s ease; white-space: nowrap;
}
.btn-shuffle:hover { background: rgba(245, 158, 11, 0.22); }

/* 5. Primary New Tournament Button */
.btn-new {
  background: linear-gradient(135deg, #0284c7, #06b6d4); border: none; color: #fff;
  padding: 5px 9px; font-size: 11px; font-weight: 700; border-radius: 7px;
  cursor: pointer; display: flex; align-items: center; gap: 3.5px; transition: all 0.15s ease; white-space: nowrap;
}
.btn-new:hover { box-shadow: 0 2px 10px rgba(6, 182, 212, 0.35); transform: translateY(-1px); }

/* 6. Progress Capsule */
.progress-pill {
  display: flex; align-items: center; gap: 4px; background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08); padding: 4px 6px; border-radius: 6px;
  font-family: var(--mono); font-size: 10px; white-space: nowrap;
}
.progress-ratio { color: #94a3b8; font-weight: 600; }
.progress-pct { color: #38bdf8; font-weight: 700; }

/* Responsive Breakpoints: Adaptive Collapsing & Safe Area Insets */
@media (max-width: 1200px) {
  .btn-text, .tool-progress { display: none; }
  .tournament-title { max-width: 130px; }
}

@media (max-width: 1040px), (max-height: 500px) {
  .meta-badges, .tool-broadcast, .tool-shuffle, .tool-progress, .btn-text { display: none; }
  .tournament-title { max-width: 110px; }
}

@media (max-width: 980px), (max-height: 500px) {
  .unified-header { gap: 6px; padding: 0 max(8px, env(safe-area-inset-right, 8px)) 0 max(8px, env(safe-area-inset-left, 8px)); }
  .brand-name, .header-divider, .tool-suites, .tool-clock, .tab-label, .single-elim-text, .btn-new .btn-new-text { display: none; }
  .tournament-title { max-width: 95px; font-size: 13px; }
  .segment-btn { padding: 4.5px 7px; gap: 3.5px; }
  .btn-new { padding: 5px 7px; }
  .header-right { gap: 4px; }
}

@media (max-width: 480px) {
  .tournament-title { max-width: 75px; font-size: 12px; }
  .segment-btn { padding: 4px 5.5px; }
  .count-pill { font-size: 8.5px; padding: 0.5px 3px; }
  .btn-table-shelf { padding: 5px 6.5px; }
  .btn-quick-auto { padding: 5px 6px; }
  .btn-quick-auto .btn-auto-text { display: none; }
  .header-right { gap: 3px; }
}
</style>
