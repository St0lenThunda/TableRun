<script setup lang="ts">
/**
 * @file DirectorOverflowMenu.vue
 * @description Compact overflow menu for director actions: demo presets, PWA installation,
 * network connectivity diagnostic, TV mode, and tournament reset.
 */

import { ref } from 'vue'
import { useBracketStore } from '../../stores/bracketStore'
import { useDisplayStore } from '../../stores/displayStore'
import { usePwaStore } from '../../stores/pwaStore'
import { useQrStore } from '../../stores/qrStore'
import { useTableStore } from '../../stores/tableStore'
import type { BracketFormat, GameDiscipline } from '../../types/bracket'
import {
  MoreVertical,
  Swords,
  Layers,
  Trophy,
  Tv,
  RotateCcw,
  Lock,
  Download,
  Wifi,
  WifiOff,
  CheckCircle2,
  QrCode,
  HelpCircle,
  Users,
  Zap,
  Sparkles,
  Plus,
  Timer,
  Dices,
} from 'lucide-vue-next'
import { useHelpStore } from '../../stores/helpStore'
import { usePayoutStore } from '../../stores/payoutStore'
import { useCalcuttaStore } from '../../stores/calcuttaStore'
import { useSponsorStore } from '../../stores/sponsorStore'
import { useSetupStore } from '../../stores/setupStore'
import { useShotClockStore } from '../../stores/shotClockStore'
import { useChampsLeagueStore } from '../../packages/champs-league'
import { useTvPairing } from '../../composables/useTvPairing'
import { DollarSign, Gavel, FileSpreadsheet, Printer, FileText } from 'lucide-vue-next'

const emit = defineEmits<{
  (e: 'selectPreset', format: BracketFormat, count: number, discipline: GameDiscipline): void
  (e: 'openReset'): void
}>()

const bracketStore = useBracketStore()
const displayStore = useDisplayStore()
const pwaStore = usePwaStore()
const qrStore = useQrStore()
const tableStore = useTableStore()
const helpStore = useHelpStore()
const payoutStore = usePayoutStore()
const calcuttaStore = useCalcuttaStore()
const sponsorStore = useSponsorStore()
const setupStore = useSetupStore()
const shotClockStore = useShotClockStore()
const champsLeagueStore = useChampsLeagueStore()
const { openPairModal } = useTvPairing()
const isOpen = ref(false)

function openNewTournament() {
  setupStore.openModal()
  isOpen.value = false
}

function openShotClock() {
  shotClockStore.toggleClock()
  isOpen.value = false
}

function triggerShuffle() {
  bracketStore.shuffleTournamentDraw()
  isOpen.value = false
}

function openPayoutLedger() {
  payoutStore.openModal()
  isOpen.value = false
}

function openCalcutta() {
  calcuttaStore.openModal()
  isOpen.value = false
}

function openChampsLeague() {
  champsLeagueStore.openModal()
  isOpen.value = false
}

function openSponsorManager() {
  sponsorStore.openManager()
  isOpen.value = false
}

function triggerPreset(format: BracketFormat, count: number, discipline: GameDiscipline) {
  emit('selectPreset', format, count, discipline)
  isOpen.value = false
}

function triggerReset() {
  emit('openReset')
  isOpen.value = false
}

function openTvMode() {
  displayStore.toggleTvMode(true)
  isOpen.value = false
}

function openQrModal() {
  qrStore.openModal()
  isOpen.value = false
}

async function handleInstallApp() {
  await pwaStore.promptInstall()
  isOpen.value = false
}

function toggleSimulatedNetwork() {
  if (pwaStore.isOnline) {
    window.dispatchEvent(new Event('offline'))
  } else {
    window.dispatchEvent(new Event('online'))
  }
}

function openHelpModal() {
  helpStore.openModal()
  isOpen.value = false
}

function openLandingPage() {
  displayStore.toggleLandingMode(true)
  isOpen.value = false
}

function openTableTents() {
  window.open('/templates/printable-table-tents.html', '_blank')
  isOpen.value = false
}

function openDirectorScripts() {
  window.open('/templates/printable-td-scripts.html', '_blank')
  isOpen.value = false
}
</script>

<template>
  <div class="overflow-container">
    <button
      type="button"
      class="btn-overflow"
      title="More options (Presets, Reset, TV mode, PWA App)"
      aria-label="More options"
      @click="isOpen = !isOpen"
    >
      <MoreVertical :size="15" />
    </button>

    <div v-if="isOpen" class="overflow-dropdown">
      <div class="dropdown-header">DEMO PRESETS</div>
      <button
        type="button"
        class="dropdown-item"
        title="Load standard 30-player tournament with defaults (8-Ball, Race to 3, Flat Race)"
        @click="triggerPreset('DOUBLE_ELIMINATION', 30, '8-BALL')"
      >
        <Users :size="13" class="text-cyan" />
        <span>30-Player Double Elim (Defaults)</span>
      </button>
      <button
        type="button"
        class="dropdown-item"
        @click="triggerPreset('DOUBLE_ELIMINATION', 16, '8-BALL')"
      >
        <Layers :size="13" />
        <span>16-Player Double Elim (8-Ball)</span>
      </button>
      <button
        type="button"
        class="dropdown-item"
        @click="triggerPreset('DOUBLE_ELIMINATION', 8, '8-BALL')"
      >
        <Swords :size="13" />
        <span>8-Player Double Elim (8-Ball)</span>
      </button>
      <button
        type="button"
        class="dropdown-item"
        @click="triggerPreset('SINGLE_ELIMINATION', 8, '8-BALL')"
      >
        <Trophy :size="13" />
        <span>8-Player Single Elim (8-Ball)</span>
      </button>

      <div class="dropdown-divider"></div>

      <div class="dropdown-header">SYSTEM & TOOLS</div>

      <!-- Create New Tournament -->
      <button
        type="button"
        class="dropdown-item"
        title="Create New Tournament / Custom Roster"
        @click="openNewTournament"
      >
        <Plus :size="13" class="text-cyan" />
        <span>New Tournament...</span>
      </button>

      <!-- Match Shot Clock Referee Trigger -->
      <button
        type="button"
        class="dropdown-item"
        title="Open Match Shot Clock Referee [Space, R, B, E]"
        @click="openShotClock"
      >
        <Timer :size="13" class="text-cyan" />
        <span>Match Shot Clock...</span>
      </button>

      <!-- Conditional Shuffle Draw -->
      <button
        v-if="bracketStore.completedMatchesCount === 0 && bracketStore.matches.length > 0"
        type="button"
        class="dropdown-item"
        title="Randomize / Blind Draw (Shuffle players into bracket)"
        @click="triggerShuffle"
      >
        <Dices :size="13" class="text-amber" />
        <span>Shuffle Bracket Draw</span>
      </button>

      <!-- Financial & Payout Ledger Trigger -->
      <button
        type="button"
        class="dropdown-item"
        title="Open Tournament Financial & Payout Ledger"
        @click="openPayoutLedger"
      >
        <DollarSign :size="13" class="text-emerald" />
        <span>Financial & Payout Ledger...</span>
      </button>

      <!-- Calcutta Player Auction Trigger -->
      <button
        type="button"
        class="dropdown-item"
        title="Open Calcutta Auction Block & Payout Ledger"
        @click="openCalcutta"
      >
        <Gavel :size="13" class="text-amber" />
        <span>Calcutta Player Auction...</span>
      </button>

      <!-- Champ's 8-Ball League Digital Score Sheet -->
      <button
        type="button"
        class="dropdown-item"
        title="Open Champ's 8-Ball League 3-Player 4-Round Score Sheet"
        @click="openChampsLeague"
      >
        <FileSpreadsheet :size="13" class="text-emerald" />
        <span>League Score Sheet (Champ's)...</span>
      </button>

      <!-- Master Demo Features Switch -->
      <button
        type="button"
        class="dropdown-item"
        :title="sponsorStore.isDemoMode ? 'Turn Demo Features OFF' : 'Turn Demo Features ON (Pre-populates demo sponsors and TV overlays)'"
        @click="sponsorStore.toggleDemoMode()"
      >
        <Sparkles :size="13" :class="sponsorStore.isDemoMode ? 'text-amber' : 'text-cyan'" />
        <span>Demo Features: {{ sponsorStore.isDemoMode ? 'ON' : 'OFF' }}</span>
      </button>

      <!-- Sponsor & Ad Assets Manager -->
      <button
        type="button"
        class="dropdown-item"
        title="Configure venue sponsors, ad assets, and display zones"
        @click="openSponsorManager"
      >
        <Sparkles :size="13" class="text-cyan" />
        <span>Sponsors & Ad Assets...</span>
      </button>

      <!-- Auto-Assign master switch (default ON) -->
      <button
        type="button"
        class="dropdown-item"
        title="Automatically put the next ready match on a table as soon as one frees up"
        @click="tableStore.setAutoAssign(!tableStore.autoAssignEnabled)"
      >
        <Zap :size="13" :class="tableStore.autoAssignEnabled ? 'text-emerald' : 'text-amber'" />
        <span>Auto-Assign Tables: {{ tableStore.autoAssignEnabled ? 'ON' : 'OFF' }}</span>
      </button>

      <!-- Network Connectivity & Dexie DB Indicator (Click to toggle simulation) -->
      <button
        type="button"
        class="dropdown-item db-info"
        title="Click to toggle offline/online mode test"
        @click="toggleSimulatedNetwork"
      >
        <Wifi v-if="pwaStore.isOnline" :size="13" class="text-emerald" />
        <WifiOff v-else :size="13" class="text-amber" />
        <span v-if="pwaStore.isOnline">Online (IndexedDB Active)</span>
        <span v-else class="text-amber">Offline (Dexie Local Only)</span>
      </button>

      <!-- PWA Install Action -->
      <button
        v-if="pwaStore.isInstallable && !pwaStore.isInstalled"
        type="button"
        class="dropdown-item install-cta"
        title="Install TableRun as an offline home screen app"
        @click="handleInstallApp"
      >
        <Download :size="13" class="text-cyan" />
        <span>Install TableRun App</span>
      </button>
      <div v-else-if="pwaStore.isInstalled" class="dropdown-item db-info">
        <CheckCircle2 :size="13" class="text-emerald" />
        <span>Installed App Mode</span>
      </div>

      <!-- Bar TV Signage Trigger -->
      <button
        type="button"
        class="dropdown-item"
        title="Open Fullscreen Bar TV Signage View (#display)"
        @click="openTvMode"
      >
        <Tv :size="13" />
        <span>Bar TV Signage View</span>
      </button>

      <!-- Pair Bar TV Screen Trigger -->
      <button
        type="button"
        class="dropdown-item"
        title="Pair an overhead Bar TV Screen using a 6-digit code"
        @click="openPairModal(); isOpen = false"
      >
        <Tv :size="13" class="text-emerald" />
        <span>Pair Bar TV Screen...</span>
      </button>

      <!-- Player Phone QR Code Trigger -->
      <button
        type="button"
        class="dropdown-item"
        title="Share Player Phone Bracket QR Code (#player)"
        @click="openQrModal"
      >
        <QrCode :size="13" class="text-purple" />
        <span>Player Phone QR Code</span>
      </button>

      <!-- Printable Table Tents & Media Station -->
      <button
        type="button"
        class="dropdown-item"
        title="Print 4x6 Acrylic Table Tents, Foldables & Beer Coasters"
        @click="openTableTents"
      >
        <Printer :size="13" class="text-amber" />
        <span>Print Table Tents & Coasters...</span>
      </button>

      <!-- Tournament Director Scripts Binder -->
      <button
        type="button"
        class="dropdown-item"
        title="Print Tournament Director Script Binder & Microphone Announcements"
        @click="openDirectorScripts"
      >
        <FileText :size="13" class="text-emerald" />
        <span>Director Scripts & Announcements...</span>
      </button>

      <!-- Help, Support & Suggestions -->
      <button
        type="button"
        class="dropdown-item"
        title="Help, Support & Suggestions (Report issue or suggest a feature)"
        @click="openHelpModal"
      >
        <HelpCircle :size="13" class="text-cyan" />
        <span>Help & Support...</span>
      </button>

      <!-- App Info & Overview (Landing Page) -->
      <button
        type="button"
        class="dropdown-item"
        title="View TableRun App Info, Guides & Features"
        @click="openLandingPage"
      >
        <Sparkles :size="13" class="text-cyan" />
        <span>App Info & Overview</span>
      </button>

      <div class="dropdown-divider"></div>

      <button
        type="button"
        class="dropdown-item danger"
        :title="bracketStore.isCurrentDeviceCreator ? 'Reset current tournament bracket' : 'Creator authentication required to reset'"
        @click="triggerReset"
      >
        <RotateCcw v-if="bracketStore.isCurrentDeviceCreator" :size="13" />
        <Lock v-else :size="13" class="text-amber" />
        <span>{{ bracketStore.isCurrentDeviceCreator ? 'Reset Tournament...' : 'Reset (Creator Only)...' }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.overflow-container {
  position: relative;
}

.btn-overflow {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #94a3b8;
  padding: 6px 7px;
  border-radius: 7px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.btn-overflow:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
}

.overflow-dropdown {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 6px;
  background: rgba(15, 23, 42, 0.96);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 9px;
  padding: 6px;
  min-width: 220px;
  max-height: calc(100vh - 65px);
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.6);
  display: flex;
  flex-direction: column;
  gap: 3px;
  z-index: 200;
}

.dropdown-header { font-size: 9.5px; font-weight: 800; letter-spacing: 0.8px; color: #64748b; padding: 4px 8px; }
.dropdown-item {
  background: transparent; border: none; color: #cbd5e1; padding: 6px 8px;
  font-size: 11.5px; text-align: left; border-radius: 5px; cursor: pointer;
  display: flex; align-items: center; gap: 7px; transition: all 0.15s;
}
.dropdown-item:hover:not(.disabled):not(.db-info) { background: rgba(6, 182, 212, 0.15); color: #38bdf8; }
.dropdown-item.install-cta { background: rgba(6, 182, 212, 0.12); color: #38bdf8; font-weight: 600; }
.dropdown-item.install-cta:hover { background: rgba(6, 182, 212, 0.25); color: #ffffff; }
.dropdown-item.disabled { opacity: 0.5; cursor: not-allowed; }
.dropdown-item.db-info { color: #94a3b8; cursor: default; }
.dropdown-item.danger { color: #f87171; }
.dropdown-item.danger:hover { background: rgba(239, 68, 68, 0.15); }
.text-emerald { color: #10b981; }
.text-amber { color: #f59e0b; }
.text-cyan { color: #06b6d4; }
.text-purple { color: #a78bfa; }
.dropdown-divider { height: 1px; background: rgba(255, 255, 255, 0.06); margin: 3px 0; }
</style>
