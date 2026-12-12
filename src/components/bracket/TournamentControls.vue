<script setup lang="ts">
/**
 * @file TournamentControls.vue
 * @description Unified Master Director Header for TableRun.
 * Integrates brand identity, tournament metadata, sub-bracket navigation,
 * table allocation shelf toggles, roster management, and director actions into a single 54px bar.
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
import RosterManagerModal from './RosterManagerModal.vue';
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
  Users,
} from 'lucide-vue-next';

const bracketStore = useBracketStore();
const tableStore = useTableStore();
const shotClockStore = useShotClockStore();
const displayStore = useDisplayStore();
const qrStore = useQrStore();
const setupStore = useSetupStore();

const isResetModalOpen = ref(false);
const isRosterModalOpen = ref(false);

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

          <span
            v-if="bracketStore.activeTournament?.status === 'COMPLETED'"
            class="badge completed-badge"
          >
            COMPLETED
          </span>
        </div>
      </div>
    </div>

    <!-- Center: Segmented Sub-Bracket Switcher (Desktop/Tablet) OR Floor / Tree Toggle (Mobile) -->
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

      <!-- 2. Roster Manager Button (ADR-018) -->
      <button
        type="button"
        class="btn-tool btn-roster tool-roster"
        :class="{ active: isRosterModalOpen }"
        title="Open Tournament Roster Manager (Substitutions & Corrections)"
        @click="isRosterModalOpen = true"
      >
        <Users :size="13" />
        <span class="btn-text">Roster</span>
      </button>

      <!-- 3. Match Tools: Shot Clock -->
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

      <!-- 4. Broadcast & Sharing (Connected Button Group) -->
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

      <!-- 5. Unified Event & Financial Suites Hub -->
      <div class="tool-suites">
        <EventHubDropdown />
      </div>

      <!-- 6. Conditional Shuffle Draw (Visible only before matches begin) -->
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

      <!-- 7. New Tournament Button -->
      <button
        type="button"
        class="btn-new tool-new"
        title="Create New Tournament / Custom Roster"
        @click="setupStore.openModal()"
      >
        <Plus :size="14" />
        <span class="btn-new-text">New</span>
      </button>

      <!-- 8. Compact Progress Pill -->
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

    <RosterManagerModal
      :is-open="isRosterModalOpen"
      @close="isRosterModalOpen = false"
    />
  </header>
</template>

<style scoped src="./tournamentControls.css"></style>
