<script setup lang="ts">
/**
 * @file ChampsLeagueModal.vue
 * @description Master Dual-Pane Hybrid container for the Champ's 8-Ball League Addon.
 * Hosts the Full Sheet Matrix, Mobile Quick-Score Drawer, and Touch Signature Pad.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import { useTvPairing } from '../../../composables/useTvPairing';
import ChampsMatrixView from './ChampsMatrixView.vue';
import ChampsQuickScoreDrawer from './ChampsQuickScoreDrawer.vue';
import ChampsSignaturePad from './ChampsSignaturePad.vue';
import ChampsSeasonStatsView from './ChampsSeasonStatsView.vue';
import ChampsSeasonScheduleTab from './ChampsSeasonScheduleTab.vue';
import ChampsDuesManagerTab from './ChampsDuesManagerTab.vue';
import ChampsPlayerMatchView from './ChampsPlayerMatchView.vue';
import ChampsTeamPickerModal from './ChampsTeamPickerModal.vue';
import ChampsMultiTableLiveBar from './ChampsMultiTableLiveBar.vue';
import ChampsChannelPickerModal from './ChampsChannelPickerModal.vue';
import ConfirmModal from '../../../components/common/ConfirmModal.vue';
import OrnateFiligreeFrame from '../../../components/common/OrnateFiligreeFrame.vue';
import { getActiveChannelId } from '../../../services/syncChannel';
import type { LeagueScheduleFixture } from '../types';
import {
  X,
  Sparkles,
  RotateCcw,
  Printer,
  FileSpreadsheet,
  Trophy,
  Calendar,
  DollarSign,
  Users,
  Smartphone,
  Tv,
  LogOut,
  Radio,
} from 'lucide-vue-next';

const store = useChampsLeagueStore();
const { openPairModal } = useTvPairing();
const {
  hasSession,
  isCaptain,
  isPlayer,
  sessionPlayerName,
  isTeamPickerOpen,
  openTeamPicker,
  closeTeamPicker,
  clearSession,
} = useChampsSession();

const mainMode = ref<'scorecard' | 'schedule' | 'season' | 'dues'>('scorecard');
const activeSigningTeam = ref<'home' | 'away' | null>(null);
const showCaptainPlayerPreview = ref<boolean>(false);
const isResetModalOpen = ref<boolean>(false);
const isDemoConfirmOpen = ref<boolean>(false);
const isSignOutModalOpen = ref<boolean>(false);
const isChannelPickerOpen = ref<boolean>(false);
const activeRoomChannel = ref<string>(getActiveChannelId());

import './champsLeagueModal.css';

function openSignaturePad(team: 'home' | 'away'): void {
  activeSigningTeam.value = team;
}

function handleSaveSignature(dataUrl: string): void {
  if (activeSigningTeam.value) {
    store.signSheet(activeSigningTeam.value, dataUrl);
  }
  activeSigningTeam.value = null;
}

function handlePrint(): void {
  if (typeof window !== 'undefined') {
    window.print();
  }
}

async function handleSelectFixture(fixture: LeagueScheduleFixture, date: string): Promise<void> {
  if (fixture.isBye) return;
  const opened = await store.viewHistoricalScoresheet(fixture.id);
  if (!opened) {
    store.startNewScoresheet(fixture.homeTeamName, fixture.awayTeamName, date);
  }
  mainMode.value = 'scorecard';
}

function handleUnassignDevice(): void {
  isSignOutModalOpen.value = true;
}

function handleConfirmSignOut(): void {
  clearSession(true);
  isSignOutModalOpen.value = false;
}

function handleTriggerDemo(): void {
  const hasScoredRacks = store.activeSheet.rounds.some((r) =>
    r.matchups.some((m) => m.homeScore !== null || m.awayScore !== null)
  );
  if (hasScoredRacks) {
    isDemoConfirmOpen.value = true;
  } else {
    store.loadDemoSheet();
  }
}

function handleConfirmDemo(): void {
  store.loadDemoSheet();
  isDemoConfirmOpen.value = false;
}

function handleConfirmReset(): void {
  store.resetSheet();
  isResetModalOpen.value = false;
}

function handleCloseModal(): void {
  store.closeModal();
  if (typeof window !== 'undefined' && window.location.hash === '#league') {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}
</script>

<template>
  <div v-if="store.isOpen" class="champs-modal-backdrop" @click.self="handleCloseModal">
    <div class="champs-modal-dialog">
      <OrnateFiligreeFrame variant="subtle" />
      <!-- Top Bar: 2-Row Responsive Layout (Always Accessible Close Button) -->
      <div class="modal-top-bar">
        <!-- Row 1: Brand & Window Actions -->
        <div class="top-bar-header-row">
          <div class="title-cluster">
            <div class="brand-icon-pill">
              <FileSpreadsheet :size="18" />
            </div>
            <h2 class="main-title">Champ's 8-Ball League</h2>
          </div>

          <div class="modal-actions">
            <!-- Venue Room Channel Picker Button -->
            <button
              class="action-btn room-picker-btn"
              :title="`Active League Room: ${activeRoomChannel} (Tap to switch venue or event room)`"
              @click="isChannelPickerOpen = true"
            >
              <Radio :size="14" class="text-emerald-400" />
              <span>Room</span>
            </button>

            <!-- TV Screen Pairing Button -->
            <button
              class="action-btn tv-pair-btn"
              title="Pair an Overhead Bar TV Screen to this League Match"
              @click="openPairModal('LEAGUE')"
            >
              <Tv :size="14" class="text-emerald-400" />
              <span>Pair TV</span>
            </button>

            <!-- Team & Role Selector Pill Button -->
            <button
              class="action-btn team-picker-btn"
              :title="hasSession ? `${sessionPlayerName} (${isCaptain ? 'Captain' : 'Player'}) - Tap to switch` : 'Select your team & role'"
              @click="openTeamPicker"
            >
              <Users :size="14" class="text-sky-400" />
              <span>{{ hasSession ? (isCaptain ? '🛡️ Captain' : '👤 Player') : 'Pick Team' }}</span>
            </button>

            <!-- Unassign Device / Sign Out Button -->
            <button
              v-if="hasSession"
              class="action-btn unassign-device-btn"
              title="Sign out and unassign this device to start fresh"
              @click="handleUnassignDevice"
            >
              <LogOut :size="14" class="text-rose-400" />
              <span>Sign Out</span>
            </button>

            <!-- Captain Preview Toggle -->
            <button
              v-if="mainMode === 'scorecard' && isCaptain"
              class="action-btn preview-toggle-btn"
              :title="showCaptainPlayerPreview ? 'Return to Captain Scoring Matrix' : 'Preview Live Player View'"
              @click="showCaptainPlayerPreview = !showCaptainPlayerPreview"
            >
              <Smartphone :size="14" class="text-cyan-400" />
              <span>{{ showCaptainPlayerPreview ? 'Captain View' : 'Player View' }}</span>
            </button>

            <button
              v-if="mainMode === 'scorecard'"
              class="action-btn demo-btn"
              title="Load the real-world photo score sheet demo"
              @click="handleTriggerDemo"
            >
              <Sparkles :size="14" class="text-amber-300" />
              <span>Demo</span>
            </button>

            <button
              v-if="mainMode === 'scorecard'"
              class="action-btn btn-text-hide"
              title="Reset to blank match"
              @click="isResetModalOpen = true"
            >
              <RotateCcw :size="14" />
              <span>Reset</span>
            </button>

            <button
              class="action-btn btn-text-hide"
              title="Print or export PDF"
              @click="handlePrint"
            >
              <Printer :size="14" />
              <span>Print</span>
            </button>

            <button
              class="close-btn"
              title="Close League Suite"
              aria-label="Close"
              @click="handleCloseModal"
            >
              <X :size="20" />
            </button>
          </div>
        </div>

        <!-- Row 2: Horizontal Scrollable Segmented Pill Dock -->
        <div class="mode-toggles" role="tablist" aria-label="League Navigation Modes">
          <button
            type="button"
            role="tab"
            :aria-selected="mainMode === 'scorecard'"
            class="mode-btn"
            :class="{ active: mainMode === 'scorecard' }"
            @click="mainMode = 'scorecard'"
          >
            <FileSpreadsheet :size="15" />
            <span>Score Sheet</span>
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mainMode === 'schedule'"
            class="mode-btn"
            :class="{ active: mainMode === 'schedule' }"
            @click="mainMode = 'schedule'"
          >
            <Calendar :size="15" class="text-sky-400" />
            <span>14-Wk Schedule</span>
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mainMode === 'season'"
            class="mode-btn"
            :class="{ active: mainMode === 'season' }"
            @click="mainMode = 'season'"
          >
            <Trophy :size="15" class="text-amber-300" />
            <span>Standings & Honors</span>
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mainMode === 'dues'"
            class="mode-btn"
            :class="{ active: mainMode === 'dues' }"
            @click="mainMode = 'dues'"
          >
            <DollarSign :size="15" class="text-emerald-400" />
            <span>Dues & Cash</span>
          </button>
        </div>
      </div>

      <!-- Main Body Container -->
      <div class="modal-body">
        <!-- Mode 1: Match Score Sheet -->
        <template v-if="mainMode === 'scorecard'">
          <!-- Multi-Table Live Bar (Simultaneous play across 3 tables + BYE) -->
          <ChampsMultiTableLiveBar />

          <!-- If user is regular Player/Spectator (and not unlocked) OR Captain in preview mode, render #player layout -->
          <div v-if="(isPlayer && !store.isScorebookEditUnlocked) || showCaptainPlayerPreview" class="matrix-pane">
            <ChampsPlayerMatchView @open-team-picker="openTeamPicker" />
          </div>
          <!-- Otherwise (Captain, Unassigned, or Unlocked Scorebook Editor), render Full Matrix View -->
          <div v-else class="matrix-pane">
            <ChampsMatrixView
              @open-signature="openSignaturePad"
              @open-team-picker="openTeamPicker"
            />
          </div>
          <!-- Quick Score Drawer (Mobile & Quick-Tap Scoring for Captain or Unlocked Scorebook) -->
          <ChampsQuickScoreDrawer v-if="(!isPlayer || store.isScorebookEditUnlocked) && !showCaptainPlayerPreview && store.activeRackSelection" />
        </template>

        <!-- Mode 2: 14-Week Schedule & Table Matrix -->
        <template v-else-if="mainMode === 'schedule'">
          <div class="matrix-pane">
            <ChampsSeasonScheduleTab @select-fixture="handleSelectFixture" />
          </div>
        </template>

        <!-- Mode 3: Season Standings & Awards -->
        <template v-else-if="mainMode === 'season'">
          <div class="matrix-pane">
            <ChampsSeasonStatsView />
          </div>
        </template>

        <!-- Mode 4: Dues & Financials -->
        <template v-else>
          <div class="matrix-pane">
            <ChampsDuesManagerTab />
          </div>
        </template>

        <!-- Printout Brand Baseline -->
        <div class="print-branding-bar">
          <span>TableRun • ASTP - Another Stolen Thunda Product</span>
          <span>Official League Tournament System</span>
        </div>
      </div>

      <!-- Signature Capture Modal -->
      <ChampsSignaturePad
        v-if="activeSigningTeam"
        :team="activeSigningTeam"
        :team-name="activeSigningTeam === 'home' ? store.activeSheet.homeTeam.name : store.activeSheet.awayTeam.name"
        @save="handleSaveSignature"
        @cancel="activeSigningTeam = null"
      />

      <!-- Team Picker & Captain Responsibility Warning Modal -->
      <ChampsTeamPickerModal
        :is-open="isTeamPickerOpen || (!hasSession && store.isOpen && mainMode === 'scorecard')"
        @close="closeTeamPicker"
      />

      <!-- Reset Match Scoresheet Confirmation Modal -->
      <ConfirmModal
        :is-open="isResetModalOpen"
        title="Reset Match Scoresheet?"
        message="This will clear all rack scores, achievement badges, and captain signatures for the active match. Are you sure?"
        confirm-text="Reset Scoresheet"
        cancel-text="Keep Match"
        :is-destructive="true"
        @confirm="handleConfirmReset"
        @cancel="isResetModalOpen = false"
      />

      <!-- Load Demo Scoresheet Confirmation Modal -->
      <ConfirmModal
        :is-open="isDemoConfirmOpen"
        title="Load Demo Scoresheet?"
        message="You have live scores entered in the active match. Loading the demo will overwrite those racks. Continue?"
        confirm-text="Load Demo"
        cancel-text="Cancel"
        :is-destructive="true"
        @confirm="handleConfirmDemo"
        @cancel="isDemoConfirmOpen = false"
      />

      <!-- Unassign Device & Sign Out Confirmation Modal -->
      <ConfirmModal
        :is-open="isSignOutModalOpen"
        title="Unassign Device & Sign Out?"
        message="This will release your current captain or player session on this device. You can re-claim or switch teams afterward."
        confirm-text="Sign Out"
        cancel-text="Stay Connected"
        :is-destructive="true"
        @confirm="handleConfirmSignOut"
        @cancel="isSignOutModalOpen = false"
      />
      <!-- Venue League Room Channel Picker Modal -->
      <ChampsChannelPickerModal
        :is-open="isChannelPickerOpen"
        @close="isChannelPickerOpen = false"
        @channel-changed="(ch) => (activeRoomChannel = ch)"
      />
    </div>
  </div>
</template>

