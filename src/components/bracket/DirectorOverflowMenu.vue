<script setup lang="ts">
/**
 * @file DirectorOverflowMenu.vue
 * @description Compact overflow menu for director actions: demo presets, PWA installation,
 * network connectivity diagnostic, TV mode, and tournament reset.
 * Structured into clean logical groupings with separators.
 */

import { ref, onMounted, onUnmounted } from 'vue'
import { useBracketStore } from '../../stores/bracketStore'
import { useDisplayStore } from '../../stores/displayStore'
import { usePwaStore } from '../../stores/pwaStore'
import { useQrStore } from '../../stores/qrStore'
import { useTableStore } from '../../stores/tableStore'
import { useHelpStore } from '../../stores/helpStore'
import { usePayoutStore } from '../../stores/payoutStore'
import { useCalcuttaStore } from '../../stores/calcuttaStore'
import { useSponsorStore } from '../../stores/sponsorStore'
import { useSetupStore } from '../../stores/setupStore'
import { useShotClockStore } from '../../stores/shotClockStore'
import { useChampsLeagueStore } from '../../packages/champs-league'
import { useTvPairing } from '../../composables/useTvPairing'
import type { BracketFormat, GameDiscipline } from '../../types/bracket'
import {
  MoreVertical, Swords, Layers, Trophy, Tv, RotateCcw, Lock,
  Download, Wifi, WifiOff, CheckCircle2, QrCode, HelpCircle,
  Users, Zap, Sparkles, Plus, Timer, Dices, DollarSign,
  Gavel, FileSpreadsheet, Printer, FileText, Activity,
  ChevronDown, ChevronRight, X, Sliders,
} from 'lucide-vue-next'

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

function openPreFlightReview() {
  bracketStore.openPreFlightReview()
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

function openDiagnostics() {
  displayStore.openDiagnostics()
  isOpen.value = false
}

// Consolidated Demo Suite expandable accordion state
const isDemoSuiteExpanded = ref(sponsorStore.isDemoMode)

function handleLoadLeagueDemo() {
  champsLeagueStore.loadDemoSheet()
  champsLeagueStore.openModal()
  isOpen.value = false
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && isOpen.value) {
    isOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})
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

    <Teleport to="body" :disabled="!displayStore.isMobileViewport">
      <!-- Backdrop for closing dropdown or mobile sheet on outside click/tap -->
      <div v-if="isOpen" class="overflow-backdrop" @click="isOpen = false" />

      <div
        v-if="isOpen"
        class="overflow-dropdown"
        role="menu"
        aria-label="Director Options"
      >
        <!-- Mobile Bottom Sheet Header (rendered only on mobile viewports) -->
        <div v-if="displayStore.isMobileViewport" class="mobile-sheet-header">
          <div class="mobile-sheet-handle" />
          <div class="mobile-sheet-title-row">
            <span class="mobile-sheet-title">Director Options</span>
            <button
              type="button"
              class="btn-close-sheet"
              title="Close menu"
              aria-label="Close menu"
              @click="isOpen = false"
            >
              <X :size="16" />
            </button>
          </div>
        </div>

        <!-- Group 1: Operations & Match Play -->
        <div class="dropdown-header">OPERATIONS & MATCH PLAY</div>

      <button type="button" class="dropdown-item" title="Create New Tournament / Custom Roster" @click="openNewTournament">
        <Plus :size="13" class="text-cyan" />
        <span>New Tournament...</span>
      </button>

      <button type="button" class="dropdown-item" title="Open Match Shot Clock Referee [Space, R, B, E]" @click="openShotClock">
        <Timer :size="13" class="text-cyan" />
        <span>Match Shot Clock...</span>
      </button>

      <button
        v-if="bracketStore.completedMatchesCount === 0 && bracketStore.matches.length > 0"
        type="button"
        class="dropdown-item"
        title="Review Round 1 Draw, swap competitor slots, and edit roster"
        @click="openPreFlightReview"
      >
        <Sliders :size="13" class="text-cyan" />
        <span>Review & Swap Draw...</span>
      </button>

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

      <button
        type="button"
        class="dropdown-item"
        title="Automatically put the next ready match on a table as soon as one frees up"
        @click="tableStore.setAutoAssign(!tableStore.autoAssignEnabled)"
      >
        <Zap :size="13" :class="tableStore.autoAssignEnabled ? 'text-emerald' : 'text-amber'" />
        <span>Auto-Assign Tables: {{ tableStore.autoAssignEnabled ? 'ON' : 'OFF' }}</span>
      </button>

      <div class="dropdown-divider"></div>

      <!-- Group 2: Displays & Audience -->
      <div class="dropdown-header">DISPLAYS & AUDIENCE</div>

      <button
        type="button"
        class="dropdown-item prominent-cta"
        title="Pair an overhead Bar TV Screen using a 6-digit code"
        @click="openPairModal(); isOpen = false"
      >
        <span class="prominent-cta-left">
          <Tv :size="14" class="text-emerald" />
          <span>Pair Bar TV Screen...</span>
        </span>
        <span class="cta-badge">PAIR</span>
      </button>

      <button type="button" class="dropdown-item" title="Open Fullscreen Bar TV Signage View (#display)" @click="openTvMode">
        <Tv :size="13" class="text-cyan" />
        <span>Bar TV Signage View</span>
      </button>

      <!-- TV Ads Marquee Toggle (Matches #player showcase) -->
      <button
        type="button"
        class="dropdown-item"
        :title="displayStore.isTvAdsVisible ? 'Hide bottom commercial ads marquee on Bar TV' : 'Show bottom commercial ads marquee on Bar TV'"
        @click="displayStore.toggleTvAds()"
      >
        <Sparkles :size="13" :class="displayStore.isTvAdsVisible ? 'text-amber' : 'text-slate'" />
        <span>TV Ads Marquee: {{ displayStore.isTvAdsVisible ? 'ON' : 'OFF' }}</span>
      </button>

      <button
        type="button"
        class="dropdown-item"
        title="View live TV display telemetry, channel slug, and database cache diagnostics"
        @click="openDiagnostics"
      >
        <Activity :size="13" class="text-cyan" />
        <span>Display Telemetry & Diagnostics...</span>
      </button>

      <button type="button" class="dropdown-item" title="Share Player Phone Bracket QR Code (#player)" @click="openQrModal">
        <QrCode :size="13" class="text-purple" />
        <span>Player Phone QR Code</span>
      </button>

      <button type="button" class="dropdown-item" title="Configure venue sponsors, ad assets, and display zones" @click="openSponsorManager">
        <Sparkles :size="13" class="text-cyan" />
        <span>Sponsors & Ad Assets...</span>
      </button>

      <div class="dropdown-divider"></div>

      <!-- Group 3: Financial & League Tools -->
      <div class="dropdown-header">FINANCES & LEAGUE</div>

      <button type="button" class="dropdown-item" title="Open Tournament Financial & Payout Ledger" @click="openPayoutLedger">
        <DollarSign :size="13" class="text-emerald" />
        <span>Financial & Payout Ledger...</span>
      </button>

      <button type="button" class="dropdown-item" title="Open Calcutta Auction Block & Payout Ledger" @click="openCalcutta">
        <Gavel :size="13" class="text-amber" />
        <span>Calcutta Player Auction...</span>
      </button>

      <button type="button" class="dropdown-item" title="Open Champ's 8-Ball League 3-Player 4-Round Score Sheet" @click="openChampsLeague">
        <FileSpreadsheet :size="13" class="text-emerald" />
        <span>League Score Sheet (Champ's)...</span>
      </button>

      <div class="dropdown-divider"></div>

      <!-- Group 4: Printable Collateral -->
      <div class="dropdown-header">PRINTABLE COLLATERAL</div>

      <button type="button" class="dropdown-item" title="Print 4x6 Acrylic Table Tents, Foldables & Beer Coasters" @click="openTableTents">
        <Printer :size="13" class="text-amber" />
        <span>Print Table Tents & Coasters...</span>
      </button>

      <button type="button" class="dropdown-item" title="Print Tournament Director Script Binder & Microphone Announcements" @click="openDirectorScripts">
        <FileText :size="13" class="text-emerald" />
        <span>Director Scripts & Announcements...</span>
      </button>

      <div class="dropdown-divider"></div>

      <!-- Group 5: Consolidated Demo & Testing Suite (Toggleable Section) -->
      <div
        class="dropdown-header demo-accordion-header"
        title="Click to expand or collapse demo presets and test features"
        @click="isDemoSuiteExpanded = !isDemoSuiteExpanded"
      >
        <div class="demo-header-left">
          <Sparkles :size="11" class="text-amber" />
          <span>DEMO & TEST SUITE</span>
        </div>
        <div class="demo-accordion-pill">
          <span>{{ isDemoSuiteExpanded ? 'HIDE' : 'SHOW' }}</span>
          <ChevronDown v-if="isDemoSuiteExpanded" :size="11" />
          <ChevronRight v-else :size="11" />
        </div>
      </div>

      <template v-if="isDemoSuiteExpanded">
        <!-- Master Demo Sponsors & Ad Overlays Toggle -->
        <button
          type="button"
          class="dropdown-item demo-item"
          :title="sponsorStore.isDemoMode ? 'Turn Demo Features OFF' : 'Turn Demo Features ON (Pre-populates demo sponsors and TV overlays)'"
          @click="sponsorStore.toggleDemoMode()"
        >
          <Sparkles :size="13" :class="sponsorStore.isDemoMode ? 'text-amber' : 'text-slate'" />
          <span>Demo Sponsors & Ads: {{ sponsorStore.isDemoMode ? 'ON' : 'OFF' }}</span>
        </button>

        <!-- Champ's League Photo Score Sheet Demo -->
        <button
          type="button"
          class="dropdown-item demo-item"
          title="Populate official Champ's League 4-round match sheet demo"
          @click="handleLoadLeagueDemo"
        >
          <FileSpreadsheet :size="13" class="text-emerald" />
          <span>Champ's League Demo Sheet</span>
        </button>

        <!-- Bracket Presets -->
        <button
          type="button"
          class="dropdown-item demo-item"
          title="Load standard 30-player tournament with defaults (8-Ball, Race to 3, Flat Race)"
          @click="triggerPreset('DOUBLE_ELIMINATION', 30, '8-BALL')"
        >
          <Users :size="13" class="text-cyan" />
          <span>30-Player Double Elim (Defaults)</span>
        </button>

        <button type="button" class="dropdown-item demo-item" @click="triggerPreset('DOUBLE_ELIMINATION', 16, '8-BALL')">
          <Layers :size="13" class="text-cyan" />
          <span>16-Player Double Elim (8-Ball)</span>
        </button>

        <button type="button" class="dropdown-item demo-item" @click="triggerPreset('DOUBLE_ELIMINATION', 8, '8-BALL')">
          <Swords :size="13" class="text-cyan" />
          <span>8-Player Double Elim (8-Ball)</span>
        </button>

        <button type="button" class="dropdown-item demo-item" @click="triggerPreset('SINGLE_ELIMINATION', 8, '8-BALL')">
          <Trophy :size="13" class="text-cyan" />
          <span>8-Player Single Elim (8-Ball)</span>
        </button>
      </template>

      <div class="dropdown-divider"></div>

      <!-- Group 6: System & Support -->
      <div class="dropdown-header">SYSTEM & SUPPORT</div>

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

      <button type="button" class="dropdown-item" title="View TableRun App Info, Guides & Features" @click="openLandingPage">
        <Sparkles :size="13" class="text-cyan" />
        <span>App Info & Overview</span>
      </button>

      <button type="button" class="dropdown-item" title="Help, Support & Suggestions (Report issue or suggest a feature)" @click="openHelpModal">
        <HelpCircle :size="13" class="text-cyan" />
        <span>Help & Support...</span>
      </button>

      <div class="dropdown-divider"></div>

      <!-- Group 7: Danger Zone -->
      <div class="danger-zone-wrapper">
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
  </Teleport>
</div>
</template>

<style scoped>
@import './directorOverflow.css';
</style>
