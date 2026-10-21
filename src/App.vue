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
import { initSyncService, fetchRemoteTournamentState } from './services/syncService'
import TournamentControls from './components/bracket/TournamentControls.vue'
import TableAssignmentDock from './components/bracket/TableAssignmentDock.vue'
import BracketTree from './components/bracket/BracketTree.vue'
import ShotClockModal from './components/bracket/ShotClockModal.vue'
import BarTvDisplay from './components/display/BarTvDisplay.vue'
import PlayerPortalView from './components/player/PlayerPortalView.vue'
import QrShareModal from './components/common/QrShareModal.vue'
import PwaStatusBanner from './components/common/PwaStatusBanner.vue'
import HelpSupportModal from './components/common/HelpSupportModal.vue'

const bracketStore = useBracketStore()
const tableStore = useTableStore()
const displayStore = useDisplayStore()

onMounted(async () => {
  displayStore.initDisplayRoute()
  initSyncService()
  await tableStore.initTables()

  // 1. Try to restore active tournament from local Dexie database (retains state on page refresh)
  const restoredFromDb = await bracketStore.loadActiveTournament()

  // 2. If not stored locally, attempt to fetch active tournament from network host (for mobile phone viewers)
  if (!restoredFromDb && !bracketStore.activeTournament) {
    const fetchedFromNetwork = await fetchRemoteTournamentState()
    if (!fetchedFromNetwork && !bracketStore.activeTournament) {
      // 3. Fallback to demo tournament only if no tournament exists anywhere
      await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '8-BALL', 3)
    }
  }
})
</script>

<template>
  <div class="app-layout">
    <!-- 1. Full-Screen Bar TV Signage View (#display) -->
    <BarTvDisplay v-if="displayStore.isTvMode" />

    <!-- 2. Mobile Player Phone Portal View (#player) -->
    <PlayerPortalView v-else-if="displayStore.isPlayerMode" />

    <!-- 3. Director Bracket Operations View -->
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
    <ShotClockModal />
    <QrShareModal />
    <PwaStatusBanner />
    <HelpSupportModal />
  </div>
</template>

<style scoped>
.app-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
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
