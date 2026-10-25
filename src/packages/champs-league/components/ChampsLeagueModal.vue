<script setup lang="ts">
/**
 * @file ChampsLeagueModal.vue
 * @description Master Dual-Pane Hybrid container for the Champ's 8-Ball League Addon.
 * Hosts the Full Sheet Matrix, Mobile Quick-Score Drawer, and Touch Signature Pad.
 */

import { ref } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import ChampsMatrixView from './ChampsMatrixView.vue';
import ChampsQuickScoreDrawer from './ChampsQuickScoreDrawer.vue';
import ChampsSignaturePad from './ChampsSignaturePad.vue';
import ChampsSeasonStatsView from './ChampsSeasonStatsView.vue';
import ChampsSeasonScheduleTab from './ChampsSeasonScheduleTab.vue';
import ChampsDuesManagerTab from './ChampsDuesManagerTab.vue';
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
} from 'lucide-vue-next';

const store = useChampsLeagueStore();

const mainMode = ref<'scorecard' | 'schedule' | 'season' | 'dues'>('scorecard');
const activeSigningTeam = ref<'home' | 'away' | null>(null);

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

function handleSelectFixture(fixture: LeagueScheduleFixture, date: string): void {
  if (fixture.isBye) return;
  store.activeSheet.homeTeam.name = fixture.homeTeamName;
  store.activeSheet.awayTeam.name = fixture.awayTeamName;
  store.activeSheet.date = date;
  mainMode.value = 'scorecard';
}
</script>

<template>
  <div v-if="store.isOpen" class="champs-modal-backdrop" @click.self="store.closeModal">
    <div class="champs-modal-dialog">
      <!-- Top Bar -->
      <div class="modal-top-bar">
        <div class="title-cluster">
          <FileSpreadsheet class="w-5 h-5 text-emerald-400" />
          <div class="titles">
            <h2 class="main-title">Champ's 8-Ball League Suite</h2>
            <div class="mode-toggles">
              <button
                class="mode-btn"
                :class="{ active: mainMode === 'scorecard' }"
                @click="mainMode = 'scorecard'"
              >
                <FileSpreadsheet class="w-3.5 h-3.5" />
                <span>Match Score Sheet</span>
              </button>
              <button
                class="mode-btn"
                :class="{ active: mainMode === 'schedule' }"
                @click="mainMode = 'schedule'"
              >
                <Calendar class="w-3.5 h-3.5 text-sky-400" />
                <span>14-Week Schedule</span>
              </button>
              <button
                class="mode-btn"
                :class="{ active: mainMode === 'season' }"
                @click="mainMode = 'season'"
              >
                <Trophy class="w-3.5 h-3.5 text-amber-300" />
                <span>Season Standings & Awards</span>
              </button>
              <button
                class="mode-btn"
                :class="{ active: mainMode === 'dues' }"
                @click="mainMode = 'dues'"
              >
                <DollarSign class="w-3.5 h-3.5 text-emerald-400" />
                <span>Dues & Financials</span>
              </button>
            </div>
          </div>
        </div>

        <div class="modal-actions">
          <button
            v-if="mainMode === 'scorecard'"
            class="action-btn demo-btn"
            title="Load the real-world photo score sheet demo"
            @click="store.loadDemoSheet"
          >
            <Sparkles class="w-3.5 h-3.5 text-amber-300" />
            <span>Load Match Demo</span>
          </button>

          <button
            v-if="mainMode === 'scorecard'"
            class="action-btn"
            title="Reset to blank match"
            @click="store.resetSheet"
          >
            <RotateCcw class="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            class="action-btn"
            title="Print or export PDF"
            @click="handlePrint"
          >
            <Printer class="w-3.5 h-3.5" />
            <span>Print</span>
          </button>

          <button
            class="close-btn"
            title="Close"
            @click="store.closeModal"
          >
            <X class="w-5 h-5" />
          </button>
        </div>
      </div>

      <!-- Main Body Container -->
      <div class="modal-body">
        <!-- Mode 1: Match Score Sheet -->
        <template v-if="mainMode === 'scorecard'">
          <div class="matrix-pane">
            <ChampsMatrixView @open-signature="openSignaturePad" />
          </div>
          <!-- Quick Score Drawer (Mobile & Quick-Tap Scoring) -->
          <ChampsQuickScoreDrawer v-if="store.activeRackSelection" />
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
          <span>TableRun - A StolenThunda Product</span>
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
    </div>
  </div>
</template>

<style scoped>
.champs-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 900;
  padding: 1rem;
}

.champs-modal-dialog {
  background: #090e17;
  border: 1px solid rgba(16, 185, 129, 0.3);
  border-radius: 12px;
  width: 100%;
  max-width: 960px;
  max-height: 92vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
}

.modal-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #020617;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding: 0.75rem 1.25rem;
  flex-shrink: 0;
}

.title-cluster {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.titles {
  display: flex;
  flex-direction: column;
}

.main-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: #f8fafc;
  margin: 0;
  line-height: 1.2;
}

.mode-toggles {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.25rem;
}

.mode-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  padding: 0.2rem 0.55rem;
  border-radius: 4px;
  font-size: 0.7rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.mode-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #f8fafc;
}

.mode-btn.active {
  background: #10b981;
  color: #022c22;
  border-color: #059669;
}

.modal-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1;
  padding: 0.35rem 0.7rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.action-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.demo-btn {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.4);
  color: #fde68a;
}

.demo-btn:hover {
  background: rgba(245, 158, 11, 0.25);
  color: #fff;
}

.close-btn {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 0.25rem;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.close-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.matrix-pane {
  padding: 1rem;
  overflow-y: auto;
}

.print-branding-bar {
  display: none;
}

@media print {
  .modal-top-bar,
  .quick-drawer,
  .close-btn {
    display: none !important;
  }
  .champs-modal-dialog {
    max-height: none !important;
    border: none !important;
    background: #fff !important;
    color: #000 !important;
  }
  .print-branding-bar {
    display: flex !important;
    justify-content: space-between;
    align-items: center;
    border-top: 1px dashed #94a3b8;
    padding-top: 8px;
    margin-top: 12px;
    font-size: 9px;
    font-weight: 800;
    color: #475569;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
}
</style>
