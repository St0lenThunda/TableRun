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
import { useLeagueStore } from '../../stores/leagueStore'
import { useTvPairing } from '../../composables/useTvPairing'
import { useAppI18n } from '../../i18n'
import DirectorOverflowDemoSection from './DirectorOverflowDemoSection.vue'
import type { BracketFormat, GameDiscipline } from '../../types/bracket'
import {
  MoreVertical, Tv, RotateCcw, Lock,
  Download, Wifi, WifiOff, CheckCircle2, QrCode, HelpCircle,
  Zap, Sparkles, Plus, Timer, Dices, DollarSign,
  Gavel, FileSpreadsheet, Printer, FileText, Activity,
  X, Sliders,
} from 'lucide-vue-next'

const emit = defineEmits<{
  (e: 'selectPreset', format: BracketFormat, count: number, discipline: GameDiscipline): void
  (e: 'openReset'): void
}>()

const { t } = useAppI18n()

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
const champsLeagueStore = useLeagueStore()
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
      :title="t('bracket.overflow.moreOptionsTitle')"
      :aria-label="t('bracket.overflow.moreOptions')"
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
        :aria-label="t('bracket.overflow.directorOptions')"
      >
        <!-- Mobile Bottom Sheet Header (rendered only on mobile viewports) -->
        <div v-if="displayStore.isMobileViewport" class="mobile-sheet-header">
          <div class="mobile-sheet-handle" />
          <div class="mobile-sheet-title-row">
            <span class="mobile-sheet-title">{{ t('bracket.overflow.directorOptions') }}</span>
            <button
              type="button"
              class="btn-close-sheet"
              :title="t('bracket.overflow.closeMenu')"
              :aria-label="t('bracket.overflow.closeMenu')"
              @click="isOpen = false"
            >
              <X :size="16" />
            </button>
          </div>
        </div>

        <!-- Group 1: Operations & Match Play -->
        <div class="dropdown-header">{{ t('bracket.overflow.opsGroup') }}</div>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.newTournamentTitle')" @click="openNewTournament">
        <Plus :size="13" class="text-cyan" />
        <span>{{ t('bracket.overflow.newTournament') }}</span>
      </button>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.shotClockTitle')" @click="openShotClock">
        <Timer :size="13" class="text-cyan" />
        <span>{{ t('bracket.overflow.shotClock') }}</span>
      </button>

      <button
        v-if="bracketStore.completedMatchesCount === 0 && bracketStore.matches.length > 0"
        type="button"
        class="dropdown-item"
        :title="t('bracket.overflow.reviewDrawTitle')"
        @click="openPreFlightReview"
      >
        <Sliders :size="13" class="text-cyan" />
        <span>{{ t('bracket.overflow.reviewDraw') }}</span>
      </button>

      <button
        v-if="bracketStore.completedMatchesCount === 0 && bracketStore.matches.length > 0"
        type="button"
        class="dropdown-item"
        :title="t('bracket.overflow.shuffleDrawTitle')"
        @click="triggerShuffle"
      >
        <Dices :size="13" class="text-amber" />
        <span>{{ t('bracket.overflow.shuffleDraw') }}</span>
      </button>

      <button
        type="button"
        class="dropdown-item"
        :title="t('bracket.overflow.autoAssignTitle')"
        @click="tableStore.setAutoAssign(!tableStore.autoAssignEnabled)"
      >
        <Zap :size="13" :class="tableStore.autoAssignEnabled ? 'text-emerald' : 'text-amber'" />
        <span>{{ t('bracket.overflow.autoAssign', { state: tableStore.autoAssignEnabled ? t('common.on') : t('common.off') }) }}</span>
      </button>

      <div class="dropdown-divider"></div>

      <!-- Group 2: Displays & Audience -->
      <div class="dropdown-header">{{ t('bracket.overflow.displaysGroup') }}</div>

      <button
        type="button"
        class="dropdown-item prominent-cta"
        :title="t('bracket.overflow.pairTvTitle')"
        @click="openPairModal(); isOpen = false"
      >
        <span class="prominent-cta-left">
          <Tv :size="14" class="text-emerald" />
          <span>{{ t('bracket.overflow.pairTv') }}</span>
        </span>
        <span class="cta-badge">{{ t('bracket.overflow.pairBadge') }}</span>
      </button>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.tvViewTitle')" @click="openTvMode">
        <Tv :size="13" class="text-cyan" />
        <span>{{ t('bracket.overflow.tvView') }}</span>
      </button>

      <!-- TV Ads Marquee Toggle (Matches #player showcase) -->
      <button
        type="button"
        class="dropdown-item"
        :title="displayStore.isTvAdsVisible ? t('bracket.overflow.tvAdsHideTitle') : t('bracket.overflow.tvAdsShowTitle')"
        @click="displayStore.toggleTvAds()"
      >
        <Sparkles :size="13" :class="displayStore.isTvAdsVisible ? 'text-amber' : 'text-slate'" />
        <span>{{ t('bracket.overflow.tvAds', { state: displayStore.isTvAdsVisible ? t('common.on') : t('common.off') }) }}</span>
      </button>

      <button
        type="button"
        class="dropdown-item"
        :title="t('bracket.overflow.diagnosticsTitle')"
        @click="openDiagnostics"
      >
        <Activity :size="13" class="text-cyan" />
        <span>{{ t('bracket.overflow.diagnostics') }}</span>
      </button>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.qrCodeTitle')" @click="openQrModal">
        <QrCode :size="13" class="text-purple" />
        <span>{{ t('bracket.overflow.qrCode') }}</span>
      </button>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.sponsorsTitle')" @click="openSponsorManager">
        <Sparkles :size="13" class="text-cyan" />
        <span>{{ t('bracket.overflow.sponsors') }}</span>
      </button>

      <div class="dropdown-divider"></div>

      <!-- Group 3: Financial & League Tools -->
      <div class="dropdown-header">{{ t('bracket.overflow.financesGroup') }}</div>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.potManagerTitle')" @click="openPayoutLedger">
        <DollarSign :size="13" class="text-emerald" />
        <span>{{ t('bracket.overflow.potManager') }}</span>
      </button>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.calcuttaTitle')" @click="openCalcutta">
        <Gavel :size="13" class="text-amber" />
        <span>{{ t('bracket.overflow.calcutta') }}</span>
      </button>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.leagueSheetTitle')" @click="openChampsLeague">
        <FileSpreadsheet :size="13" class="text-emerald" />
        <span>{{ t('bracket.overflow.leagueSheet') }}</span>
      </button>

      <div class="dropdown-divider"></div>

      <!-- Group 4: Printable Collateral -->
      <div class="dropdown-header">{{ t('bracket.overflow.printGroup') }}</div>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.tableTentsTitle')" @click="openTableTents">
        <Printer :size="13" class="text-amber" />
        <span>{{ t('bracket.overflow.tableTents') }}</span>
      </button>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.tdScriptsTitle')" @click="openDirectorScripts">
        <FileText :size="13" class="text-emerald" />
        <span>{{ t('bracket.overflow.tdScripts') }}</span>
      </button>

      <div class="dropdown-divider"></div>

      <!-- Group 5: Consolidated Demo & Testing Suite -->
      <DirectorOverflowDemoSection
        @select-preset="triggerPreset"
        @load-league-demo="handleLoadLeagueDemo"
      />

      <div class="dropdown-divider"></div>

      <!-- Group 6: System & Support -->
      <div class="dropdown-header">{{ t('bracket.overflow.systemGroup') }}</div>

      <button
        v-if="pwaStore.isInstallable && !pwaStore.isInstalled"
        type="button"
        class="dropdown-item install-cta"
        :title="t('bracket.overflow.installAppTitle')"
        @click="handleInstallApp"
      >
        <Download :size="13" class="text-cyan" />
        <span>{{ t('bracket.overflow.installApp') }}</span>
      </button>
      <div v-else-if="pwaStore.isInstalled" class="dropdown-item db-info">
        <CheckCircle2 :size="13" class="text-emerald" />
        <span>{{ t('bracket.overflow.installedMode') }}</span>
      </div>

      <button
        type="button"
        class="dropdown-item db-info"
        :title="t('bracket.overflow.toggleNetworkTitle')"
        @click="toggleSimulatedNetwork"
      >
        <Wifi v-if="pwaStore.isOnline" :size="13" class="text-emerald" />
        <WifiOff v-else :size="13" class="text-amber" />
        <span v-if="pwaStore.isOnline">{{ t('bracket.overflow.onlineDexie') }}</span>
        <span v-else class="text-amber">{{ t('bracket.overflow.offlineDexie') }}</span>
      </button>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.appInfoTitle')" @click="openLandingPage">
        <Sparkles :size="13" class="text-cyan" />
        <span>{{ t('bracket.overflow.appInfo') }}</span>
      </button>

      <button type="button" class="dropdown-item" :title="t('bracket.overflow.helpSupportTitle')" @click="openHelpModal">
        <HelpCircle :size="13" class="text-cyan" />
        <span>{{ t('bracket.overflow.helpSupport') }}</span>
      </button>

      <div class="dropdown-divider"></div>

      <!-- Group 7: Danger Zone -->
      <div class="danger-zone-wrapper">
        <button
          type="button"
          class="dropdown-item danger"
          :title="bracketStore.isCurrentDeviceCreator ? t('bracket.overflow.resetTitle') : t('bracket.overflow.resetLockedTitle')"
          @click="triggerReset"
        >
          <RotateCcw v-if="bracketStore.isCurrentDeviceCreator" :size="13" />
          <Lock v-else :size="13" class="text-amber" />
          <span>{{ bracketStore.isCurrentDeviceCreator ? t('bracket.overflow.resetTourney') : t('bracket.overflow.resetCreatorOnly') }}</span>
        </button>
      </div>
    </div>
  </Teleport>
</div>
</template>

<style scoped>
@import './directorOverflow.css';
</style>
