<script setup lang="ts">
/**
 * @file App.vue
 * @description Root application shell for TableRun.
 * Hosts the unified master director header, floating table allocation shelf,
 * edge-to-edge interactive bracket elimination tree, Bar TV signage, Mobile Player portal,
 * and PWA status alerts.
 */

import { onMounted } from 'vue'
import { useBracketStore } from './stores/bracketStore'
import { useTableStore } from './stores/tableStore'
import { useDisplayStore } from './stores/displayStore'
import { useSetupStore } from './stores/setupStore'
import { initSyncService, fetchRemoteTournamentState } from './services/syncService'
import TournamentControls from './components/bracket/TournamentControls.vue'
import TableAssignmentDock from './components/bracket/TableAssignmentDock.vue'
import BracketTree from './components/bracket/BracketTree.vue'
import ShotClockModal from './components/bracket/ShotClockModal.vue'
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
import { ChampsLeagueModal, useChampsLeagueStore } from './packages/champs-league'

const bracketStore = useBracketStore()
const tableStore = useTableStore()
const displayStore = useDisplayStore()
const setupStore = useSetupStore()
const champsLeagueStore = useChampsLeagueStore()

onMounted(async () => {
  displayStore.initDisplayRoute()
  initSyncService()
  await tableStore.initTables()

  // Auto-open Champ's League modal if URL contains #league
  if (typeof window !== 'undefined') {
    if (window.location.hash === '#league') {
      champsLeagueStore.openModal()
    }
    window.addEventListener('hashchange', () => {
      if (window.location.hash === '#league') {
        champsLeagueStore.openModal()
      }
    })
  }

  // 1. Try to restore active tournament from local Dexie database (retains state on page refresh)
  const restoredFromDb = await bracketStore.loadActiveTournament()

  // 2. If not stored locally, attempt to fetch active tournament from network host (for mobile phone viewers)
  if (!restoredFromDb && !bracketStore.activeTournament) {
    await fetchRemoteTournamentState()
    // If no tournament exists anywhere, the app cleanly shows the Landing Page with CTAs
  }
})
</script>

<template>
  <div class="app-layout">
    <!-- 1. Full-Screen Bar TV Signage View (#display) -->
    <BarTvDisplay v-if="displayStore.isTvMode" />

    <!-- 2. Mobile Player Phone Portal View (#player) -->
    <PlayerPortalView v-else-if="displayStore.isPlayerMode" />

    <!-- 3. Landing & App Info Page (#landing or when no tournament exists) -->
    <LandingPageView v-else-if="displayStore.isLandingMode || !bracketStore.activeTournament" />

    <!-- 4. Director Bracket Operations View -->
    <template v-else>
      <!-- Unified Master Director Header (52px) -->
      <TournamentControls />

      <!-- Floating Venue Table Shelf (Teleported on demand) -->
      <TableAssignmentDock />

      <!-- Main Bracket Tree Canvas (Full viewport height) -->
      <main class="main-content">
        <BracketTree />
      </main>
    </template>

    <!-- Global Modals & Overlays -->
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
    <MobileNavDrawer />
    <TvPairingModal />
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
</style>
