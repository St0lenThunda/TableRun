<script setup lang="ts">
/**
 * @file TvDiagnosticModal.vue
 * @description Real-time diagnostic telemetry modal for the 4K Bar TV Signage Kiosk.
 * Displays channel slugs, live SSE/polling sync status, active tournament & bracket metrics,
 * hardware display specs, and local Dexie cache health.
 */

import { ref, watch, onMounted, onUnmounted } from 'vue';
import { useTvDiagnostics } from '../../composables/useTvDiagnostics';
import { useTvViewport } from '../../composables/useTvViewport';
import { useDisplayStore } from '../../stores/displayStore';
import { purgeAllDevData } from '../../utils/devPurge';
import ConfirmModal from '../common/ConfirmModal.vue';
import {
  Activity,
  RefreshCw,
  Copy,
  Check,
  Trophy,
  Layers,
  HardDrive,
  Monitor,
  X,
  Radio,
  Trash2,
} from 'lucide-vue-next';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const {
  activeSlug,
  slugSource,
  syncTelemetry,
  connectionStatus,
  networkIp,
  isRefreshing,
  copyFeedback,
  dexieCounts,
  tournamentSummary,
  tableSummary,
  displayEnvironment,
  forceResync,
  copyDiagnosticsReport,
  unlinkScreenChannel,
  startTelemetryMonitoring,
  stopTelemetryMonitoring,
} = useTvDiagnostics();

const displayStore = useDisplayStore();
const { telemetry, resolutionTier } = useTvViewport();

const isPurgeModalOpen = ref(false);
const isPurging = ref(false);

async function handlePurgeData(): Promise<void> {
  isPurging.value = true;
  await purgeAllDevData({ reload: true });
}

// Update telemetry when modal opens
watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      startTelemetryMonitoring();
    } else {
      stopTelemetryMonitoring();
    }
  }
);

function handleKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.isOpen) {
    emit('close');
  }
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeyDown);
  }
});

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeyDown);
  }
});
</script>

<template>
  <div v-if="isOpen" class="diag-overlay" role="dialog" aria-modal="true" aria-labelledby="diag-title" @click.self="emit('close')">
    <div class="diag-modal">
      <!-- Modal Header -->
      <header class="diag-header">
        <div class="header-left">
          <div class="header-icon-badge">
            <Activity :size="20" class="pulse-icon" />
          </div>
          <div>
            <h2 id="diag-title" class="diag-title">Display Telemetry & Diagnostics</h2>
            <p class="diag-subtitle">Real-time health, sync relay, and bracket metadata for TV screens</p>
          </div>
        </div>

        <div class="header-right">
          <!-- Connection Status Pill -->
          <div class="status-pill" :class="connectionStatus.variant">
            <span class="status-dot"></span>
            <span class="status-text">{{ connectionStatus.label }}</span>
          </div>

          <!-- Close Button -->
          <button type="button" class="btn-close" aria-label="Close Diagnostics" @click="emit('close')">
            <X :size="18" />
          </button>
        </div>
      </header>

      <!-- Scrollable Diagnostic Body -->
      <main class="diag-body">
        <!-- Grid 1: Channel & Network Sync Relay -->
        <section class="diag-card network-card">
          <div class="card-title-row">
            <div class="card-icon"><Radio :size="16" /></div>
            <h3 class="card-title">Channel & Sync Relay</h3>
            <button
              type="button"
              class="btn-icon-refresh"
              :class="{ spinning: isRefreshing }"
              title="Force Re-Sync Tournament State"
              @click="forceResync"
            >
              <RefreshCw :size="14" />
              <span>Force Re-Sync</span>
            </button>
          </div>

          <div class="info-grid">
            <div class="info-item">
              <span class="info-label">Channel Slug</span>
              <div class="slug-pill-wrapper">
                <span class="slug-value">{{ activeSlug }}</span>
                <span class="slug-badge" :class="slugSource === 'URL_QUERY' ? 'badge-url' : 'badge-storage'">
                  {{ slugSource === 'URL_QUERY' ? '?channel= (URL)' : 'Local Storage' }}
                </span>
              </div>
            </div>

            <div class="info-item">
              <span class="info-label">Host LAN Address</span>
              <span class="info-value font-mono">{{ networkIp }}</span>
            </div>

            <div class="info-item">
              <span class="info-label">Sync Connection Mode</span>
              <span class="info-value" :class="syncTelemetry.hasSseConnection ? 'text-success' : 'text-info'">
                {{ syncTelemetry.hasSseConnection ? 'SSE Stream (Real-Time Push)' : 'HTTP Delta Poller (1.5s interval)' }}
              </span>
            </div>

            <div class="info-item">
              <span class="info-label">Last State Update</span>
              <span class="info-value font-mono">
                {{ syncTelemetry.lastKnownTimestamp ? new Date(syncTelemetry.lastKnownTimestamp).toLocaleTimeString() : 'No updates received yet' }}
              </span>
            </div>
          </div>
        </section>

        <!-- Grid 2: Active Tournament & Bracket State -->
        <section class="diag-card tournament-card">
          <div class="card-title-row">
            <div class="card-icon"><Trophy :size="16" /></div>
            <h3 class="card-title">Active Tournament & Bracket</h3>
            <span v-if="tournamentSummary.hasActiveTournament" class="badge-active">ACTIVE</span>
            <span v-else class="badge-idle">UNPAIRED / IDLE</span>
          </div>

          <div class="info-grid">
            <div class="info-item full-width">
              <span class="info-label">Tournament Name</span>
              <span class="info-value font-bold">{{ tournamentSummary.name }}</span>
            </div>

            <div class="info-item">
              <span class="info-label">Discipline / Game</span>
              <span class="info-value">{{ tournamentSummary.discipline }}</span>
            </div>

            <div class="info-item">
              <span class="info-label">Format / Race</span>
              <span class="info-value">{{ tournamentSummary.format }} (Race to {{ tournamentSummary.raceTo }})</span>
            </div>

            <div class="info-item">
              <span class="info-label">Bracket Progress</span>
              <div class="progress-box">
                <div class="progress-bar-bg">
                  <div class="progress-bar-fill" :style="{ width: `${tournamentSummary.progressPercent}%` }"></div>
                </div>
                <span class="progress-percent font-mono">{{ tournamentSummary.progressPercent }}%</span>
              </div>
            </div>

            <div class="info-item">
              <span class="info-label">Match Statistics</span>
              <span class="info-value">
                {{ tournamentSummary.completedMatches }} / {{ tournamentSummary.totalMatches }} Completed
                ({{ tournamentSummary.inProgressMatches }} Live, {{ tournamentSummary.readyQueueCount }} Queued)
              </span>
            </div>

            <div class="info-item">
              <span class="info-label">Registered Roster</span>
              <span class="info-value">{{ tournamentSummary.totalPlayers }} Players</span>
            </div>

            <div v-if="tournamentSummary.champion" class="info-item">
              <span class="info-label">Tournament Champion</span>
              <span class="info-value text-amber font-bold">🏆 {{ tournamentSummary.champion }}</span>
            </div>
          </div>
        </section>

        <!-- Grid 3: Venue Table Allocations & Display Hardware -->
        <div class="dual-grid">
          <!-- Tables Card -->
          <section class="diag-card">
            <div class="card-title-row">
              <div class="card-icon"><Layers :size="16" /></div>
              <h3 class="card-title">Table Allocation Shelf</h3>
            </div>
            <div class="metrics-row">
              <div class="metric-block">
                <span class="metric-num">{{ tableSummary.total }}</span>
                <span class="metric-lbl">Total</span>
              </div>
              <div class="metric-block text-success">
                <span class="metric-num">{{ tableSummary.active }}</span>
                <span class="metric-lbl">In Play</span>
              </div>
              <div class="metric-block text-cyan">
                <span class="metric-num">{{ tableSummary.open }}</span>
                <span class="metric-lbl">Available</span>
              </div>
            </div>
          </section>

          <!-- Display Hardware Card -->
          <section class="diag-card">
            <div class="card-title-row">
              <div class="card-icon"><Monitor :size="16" /></div>
              <h3 class="card-title">Display & Viewport</h3>
            </div>
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">TV Tier</span>
                <span class="info-value font-bold" :class="resolutionTier === 'COMPACT_720P' ? 'text-amber' : resolutionTier === 'ULTRA_4K' ? 'text-cyan' : 'text-success'">
                  {{ resolutionTier === 'COMPACT_720P' ? '720p HD Compact' : resolutionTier === 'ULTRA_4K' ? '4K UHD Stadium' : '1080p FHD Standard' }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">CSS Viewport</span>
                <span class="info-value font-mono">{{ displayEnvironment.viewport }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Hardware Render Buffer</span>
                <span class="info-value font-mono">{{ telemetry.physicalWidth }} × {{ telemetry.physicalHeight }} (DPR {{ telemetry.devicePixelRatio }}x)</span>
              </div>
              <div class="info-item">
                <span class="info-label">Display Mode</span>
                <span class="info-value">{{ displayEnvironment.isFullscreen ? 'Native Fullscreen' : 'Windowed / Browser' }}</span>
              </div>
            </div>

            <!-- Interactive Overscan Safe Zone Selector -->
            <div class="overscan-control-group">
              <span class="overscan-title">Overscan Safe Inset (Bezel Protection):</span>
              <div class="overscan-buttons">
                <button
                  type="button"
                  class="btn-overscan"
                  :class="{ 'is-active': displayStore.tvOverscanMode === 'AUTO' }"
                  title="Automatically enable 2.5% safe margin on TVs / 720p viewports"
                  @click="displayStore.setTvOverscanMode('AUTO')"
                >
                  Auto
                </button>
                <button
                  type="button"
                  class="btn-overscan"
                  :class="{ 'is-active': displayStore.tvOverscanMode === 'NONE' }"
                  title="0% margin (for 1:1 Pixel Match / Computer Monitors)"
                  @click="displayStore.setTvOverscanMode('NONE')"
                >
                  0% (Off)
                </button>
                <button
                  type="button"
                  class="btn-overscan"
                  :class="{ 'is-active': displayStore.tvOverscanMode === 'MINIMAL' }"
                  title="2.5% safe inset (covers standard HDMI overscan)"
                  @click="displayStore.setTvOverscanMode('MINIMAL')"
                >
                  2.5%
                </button>
                <button
                  type="button"
                  class="btn-overscan"
                  :class="{ 'is-active': displayStore.tvOverscanMode === 'SAFE' }"
                  title="5.0% SMPTE Title Safe Area (for heavily cropped TVs)"
                  @click="displayStore.setTvOverscanMode('SAFE')"
                >
                  5.0%
                </button>
              </div>
            </div>
          </section>
        </div>

        <!-- Grid 4: Local Dexie Cache Storage -->
        <section class="diag-card">
          <div class="card-title-row">
            <div class="card-icon"><HardDrive :size="16" /></div>
            <h3 class="card-title">Local-First Storage Health (IndexedDB)</h3>
            <button
              type="button"
              class="btn-icon-purge"
              title="Wipe IndexedDB and reset local development state"
              :disabled="isPurging"
              @click="isPurgeModalOpen = true"
            >
              <Trash2 :size="13" />
              <span>Purge Dev Data</span>
            </button>
          </div>
          <div class="cache-pills">
            <div class="cache-pill">
              <span class="cache-label">Tournaments</span>
              <span class="cache-count font-mono">{{ dexieCounts.tournaments }}</span>
            </div>
            <div class="cache-pill">
              <span class="cache-label">Matches</span>
              <span class="cache-count font-mono">{{ dexieCounts.matches }}</span>
            </div>
            <div class="cache-pill">
              <span class="cache-label">Players</span>
              <span class="cache-count font-mono">{{ dexieCounts.players }}</span>
            </div>
            <div class="cache-pill">
              <span class="cache-label">Tables</span>
              <span class="cache-count font-mono">{{ dexieCounts.tables }}</span>
            </div>
          </div>
        </section>
      </main>

      <!-- Modal Footer Action Bar -->
      <footer class="diag-footer">
        <div class="footer-left">
          <button type="button" class="btn-footer btn-copy" @click="copyDiagnosticsReport">
            <Copy :size="14" />
            <span>Copy Full JSON Report</span>
          </button>
          <span v-if="copyFeedback" class="copy-alert">
            <Check :size="14" class="text-success" />
            <span>{{ copyFeedback }}</span>
          </span>
        </div>

        <div class="footer-right">
          <button type="button" class="btn-footer btn-unlink" title="Disconnect and regenerate fresh channel slug" @click="unlinkScreenChannel">
            <span>Unlink / Re-Pair TV</span>
          </button>
          <button type="button" class="btn-footer btn-primary" @click="emit('close')">
            <span>Close (Esc)</span>
          </button>
        </div>
      </footer>
    </div>

    <!-- Confirmation Modal for Dev Data Purge -->
    <ConfirmModal
      :is-open="isPurgeModalOpen"
      title="Purge All Dev Data & Reset?"
      message="This will permanently wipe all local tournaments, league scoresheets, rosters, TV pairings, and cached data from this browser (IndexedDB + LocalStorage). This action cannot be undone."
      confirm-text="Wipe & Reset"
      cancel-text="Cancel"
      :is-destructive="true"
      @confirm="handlePurgeData"
      @cancel="isPurgeModalOpen = false"
    />
  </div>
</template>

<style scoped>
@import './tvDiagnostics.css';
</style>
