<script setup lang="ts">
/**
 * @file App.vue
 * @description Root application shell for TableRun.
 * Hosts the unified master director header, floating table allocation shelf,
 * edge-to-edge interactive bracket elimination tree, Bar TV signage, Mobile Player portal,
 * and PWA status alerts.
 */

import { ref, onMounted } from 'vue'
import { useBracketStore } from './stores/bracketStore'
import { useTableStore } from './stores/tableStore'
import { useDisplayStore } from './stores/displayStore'
import { useSetupStore } from './stores/setupStore'
import { initSyncService, fetchRemoteTournamentState } from './services/syncService'
import SwarmPlaygroundView from './components/swarm/SwarmPlaygroundView.vue'

import TournamentControls from './components/bracket/TournamentControls.vue'
import TableAssignmentDock from './components/bracket/TableAssignmentDock.vue'
import BracketTree from './components/bracket/BracketTree.vue'
import ShotClockModal from './components/bracket/ShotClockModal.vue'
import TableAssignmentPromptModal from './components/bracket/TableAssignmentPromptModal.vue'
import BarTvDisplay from './components/display/BarTvDisplay.vue'
import PlayerPortalView from './components/player/PlayerPortalView.vue'
import LandingPageView from './components/landing/LandingPageView.vue'
import TournamentSetupModal from './components/setup/TournamentSetupModal.vue'
import QrShareModal from './components/common/QrShareModal.vue'
import PwaStatusBanner from './components/common/PwaStatusBanner.vue'
import HelpSupportModal from './components/common/HelpSupportModal.vue'
import PayoutLedgerModal from './components/payout/PayoutLedgerModal.vue'
import CalcuttaAuctionModal from './components/calcutta/CalcuttaAuctionModal.vue'
import SponsorManagerModal from './components/sponsor/SponsorManagerModal.vue'
import MobileNavDrawer from './components/common/MobileNavDrawer.vue'
import TvPairingModal from './components/common/TvPairingModal.vue'
import TvDiagnosticModal from './components/display/TvDiagnosticModal.vue'
import MobileDirectorFloorView from './components/bracket/MobileDirectorFloorView.vue'
import ScoreModal from './components/bracket/ScoreModal.vue'
import PreFlightDrawModal from './components/bracket/PreFlightDrawModal.vue'
import OwnerAdminView from './components/owner/OwnerAdminView.vue'
import StickGuardOverlay from './components/display/StickGuardOverlay.vue'
import { Check, X } from 'lucide-vue-next'
import { ChampsLeagueModal } from './packages/champs-league'
import { useLeagueStore } from './stores/leagueStore'
import LeagueSetupModal from './components/league/LeagueSetupModal.vue'
import { useTvPairing } from './composables/useTvPairing'
import { initStickRuntime } from './composables/useStickRuntime'
import { useOwnerStore } from './stores/ownerStore'
import { parseClaimParam } from './engine/license/licenseGuard'
import { useAppI18n } from './i18n'

const { t } = useAppI18n()

const bracketStore = useBracketStore()
const tableStore = useTableStore()
const displayStore = useDisplayStore()
const setupStore = useSetupStore()
const champsLeagueStore = useLeagueStore()
const ownerStore = useOwnerStore()

// Swarm simulation route mode tracking
const isSwarmMode = ref(typeof window !== 'undefined' && window.location.hash.startsWith('#swarm'))

function syncSwarmRoute(): void {
  if (typeof window !== 'undefined') {
    isSwarmMode.value = window.location.hash.startsWith('#swarm')
  }
}

function handleExitSwarm(): void {
  isSwarmMode.value = false
  if (typeof window !== 'undefined') {
    window.location.hash = bracketStore.activeTournament ? '#bracket' : '#landing'
  }
}

onMounted(async () => {
  syncSwarmRoute()
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', syncSwarmRoute)
  }
  displayStore.initDisplayRoute()

  initSyncService()
  // Self-aware stick boot: inert on phones/laptops, active only on provisioned media sticks
  initStickRuntime()
  await tableStore.initTables()

  // Tap-to-claim: a scanned stick QR opens `?claim=TR-STICK-005#owner`. Remember the stick so
  // the Owner Admin shell can open the claim sheet right after the Master PIN is entered.
  if (typeof window !== 'undefined') {
    const claimId = parseClaimParam(window.location.search)
    if (claimId) {
      ownerStore.requestStickClaim(claimId)
      const url = new URL(window.location.href)
      url.searchParams.delete('claim')
      history.replaceState(null, '', url.pathname + (url.search || '') + url.hash)
    }
  }

  // Auto-open Champ's League modal if URL contains #league and venue is entitled
  if (typeof window !== 'undefined') {
    const tryOpenLeagueFromHash = () => {
      if (window.location.hash.startsWith('#league-setup')) {
        champsLeagueStore.openSetupModal()
        return
      }
      if (!window.location.hash.startsWith('#league')) return
      if (ownerStore.isLeagueEntitled) {
        champsLeagueStore.openModal()
      } else {
        bracketStore.showNotification(t('app.leagueRequiresLicense'))
        history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    }
    tryOpenLeagueFromHash()
    window.addEventListener('hashchange', tryOpenLeagueFromHash)

    // Auto-pair TV screen if URL contains pair code parameter (from TV QR code scan)
    const urlParams = new URLSearchParams(window.location.search)
    let pairCode = urlParams.get('pair')
    if (!pairCode && window.location.hash.includes('pair=')) {
      const hashQuery = window.location.hash.split('?')[1] || window.location.hash.split('&')[1]
      if (hashQuery) {
        pairCode = new URLSearchParams(hashQuery).get('pair')
      }
    }
    if (pairCode) {
      const isLeagueQr =
        window.location.hash.startsWith('#league') ||
        window.location.search.toLowerCase().includes('feed=league')
      const { claimPairCode } = useTvPairing()
      claimPairCode(pairCode, undefined, isLeagueQr ? 'LEAGUE' : undefined).then((success) => {
        if (success) {
          bracketStore.notificationMessage = t('app.tvPairedSuccess', { code: pairCode })
          const url = new URL(window.location.href)
          const langParam = url.searchParams.get('lang')
          const cleanHash = window.location.hash.split('?')[0]
          const hashQueryRaw = window.location.hash.split('?')[1]
          const hashLang = hashQueryRaw ? new URLSearchParams(hashQueryRaw).get('lang') : null
          const preservedLang = langParam || hashLang
          const cleanSearch = preservedLang ? `?lang=${encodeURIComponent(preservedLang)}` : ''
          const cleanUrl = window.location.pathname + cleanSearch + (cleanHash || '')
          history.replaceState(null, '', cleanUrl)
        }
      })
    }
  }

  // 1. Try to restore active tournament from local Dexie database (retains state on page refresh)
  const restoredFromDb = await bracketStore.loadActiveTournament()

  // 2. If not stored locally, attempt to fetch active tournament from network host (for mobile phone viewers)
  if (!restoredFromDb && !bracketStore.activeTournament) {
    await fetchRemoteTournamentState()
    // If no tournament exists anywhere, the app cleanly shows the Landing Page with CTAs
  }

  // 3. If navigating directly to #bracket and still no active tournament exists, auto-seed demo Double Elimination
  if (!bracketStore.activeTournament && typeof window !== 'undefined' && window.location.hash === '#bracket') {
    await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '8-BALL', 3)
  }
})
</script>

<template>
  <div class="app-layout">
    <!-- 0. Owner Admin Suite View (#owner / #admin) -->
    <OwnerAdminView v-if="displayStore.isOwnerMode" />

    <!-- 1. Full-Screen Bar TV Signage View (#display) -->
    <BarTvDisplay v-else-if="displayStore.isTvMode" />

    <!-- 2. Mobile Player Phone Portal View (#player) -->
    <PlayerPortalView v-else-if="displayStore.isPlayerMode" />

    <!-- 2.5 Autonomous Swarm Simulation Playground (#swarm) -->
    <SwarmPlaygroundView v-else-if="isSwarmMode" @exit="handleExitSwarm" />

    <!-- 3. Landing & App Info Page (#landing or when no tournament exists) -->
    <LandingPageView v-else-if="displayStore.isLandingMode || !bracketStore.activeTournament" />

    <!-- 4. Director Bracket Operations View -->
    <template v-else>
      <!-- Unified Master Director Header (52px) -->
      <TournamentControls />

      <!-- Floating Venue Table Shelf (Teleported on demand) -->
      <TableAssignmentDock />

      <!-- Main Content: Mobile Floor Commander (Phones) or Full Elimination Tree (Desktop / Tree Mode) -->
      <main class="main-content">
        <MobileDirectorFloorView
          v-if="displayStore.isMobileViewport && displayStore.mobileDirectorMode === 'FLOOR'"
        />
        <BracketTree v-else />
      </main>
    </template>

    <!-- Global Modals & Overlays -->
    <ScoreModal
      :is-open="bracketStore.isScoreModalOpen"
      :match="bracketStore.selectedMatch"
      @close="bracketStore.closeScoreModal"
      @submit="(payload) => bracketStore.submitMatchScore(payload.matchId, payload.score1, payload.score2)"
    />
    <TournamentSetupModal
      :is-open="setupStore.isOpen"
      @close="setupStore.closeModal"
    />
    <ShotClockModal />
    <QrShareModal />
    <PwaStatusBanner />
    <HelpSupportModal />
    <PayoutLedgerModal />
    <CalcuttaAuctionModal />
    <SponsorManagerModal />
    <ChampsLeagueModal />
    <LeagueSetupModal />
    <MobileNavDrawer />
    <TvPairingModal />
    <StickGuardOverlay />
    <TvDiagnosticModal
      :is-open="displayStore.isDiagnosticsOpen"
      @close="displayStore.closeDiagnostics"
    />
    <TableAssignmentPromptModal
      :is-open="tableStore.isPromptOpen"
      :table-id="tableStore.promptTableId"
      @close="tableStore.closePrompt"
    />
    <PreFlightDrawModal
      :is-open="bracketStore.isPreFlightReviewOpen"
      @close="bracketStore.closePreFlightReview"
    />

    <!-- Global Floating Toast Notification Bar -->
    <Transition name="toast-fade">
      <div
        v-if="bracketStore.notificationMessage"
        class="global-toast-bar"
        role="status"
        aria-live="polite"
        @click="bracketStore.clearNotification"
      >
        <div class="toast-content">
          <Check :size="15" class="toast-icon" />
          <span>{{ bracketStore.notificationMessage }}</span>
          <button
            type="button"
            class="toast-dismiss-btn"
            :aria-label="t('app.dismissNotification')"
            @click.stop="bracketStore.clearNotification"
          >
            <X :size="13" />
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.app-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  width: 100vw;
  background: #090d16;
  color: #f1f5f9;
  overflow: hidden;
}

.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

/* Global Floating Notification Toast */
.global-toast-bar {
  position: fixed;
  top: 60px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10000;
  max-width: calc(100vw - 32px);
  cursor: pointer;
  pointer-events: auto;
}

@media (min-width: 769px) {
  .global-toast-bar {
    top: auto;
    bottom: 24px;
  }
}

.toast-content {
  background: rgba(16, 185, 129, 0.22);
  border: 1px solid rgba(16, 185, 129, 0.45);
  color: #34d399;
  padding: 6px 12px 6px 16px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5), 0 0 15px rgba(16, 185, 129, 0.2);
  transition: transform 0.15s ease, background 0.15s ease;
}

.toast-content:hover {
  background: rgba(16, 185, 129, 0.32);
  transform: scale(1.02);
}

.toast-icon {
  color: #34d399;
  flex-shrink: 0;
}

.toast-dismiss-btn {
  background: none;
  border: none;
  color: rgba(52, 211, 153, 0.7);
  cursor: pointer;
  padding: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: all 0.15s ease;
  margin-left: 2px;
}

.toast-dismiss-btn:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.15);
}

.toast-fade-enter-active,
.toast-fade-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.toast-fade-enter-from,
.toast-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}
</style>
