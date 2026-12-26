<script setup lang="ts">
/**
 * @file TvDiagnosticModal.vue
 * @description Real-time diagnostic telemetry modal for the 4K Bar TV Signage Kiosk.
 * Displays channel slugs, live SSE/polling sync status, active tournament & bracket metrics,
 * hardware display specs, TV language override, and local Dexie cache health.
 */

import { ref, watch, onMounted, onUnmounted } from 'vue';
import { useTvDiagnostics } from '../../composables/useTvDiagnostics';
import { useTvViewport } from '../../composables/useTvViewport';
import { useDisplayStore } from '../../stores/displayStore';
import { formatDisciplineLabel, formatMatchFormatLabel, useAppI18n } from '../../i18n';
import { purgeAllDevData } from '../../utils/devPurge';
import ConfirmModal from '../common/ConfirmModal.vue';
import LanguageSelector from '../common/LanguageSelector.vue';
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

const { t, locale } = useAppI18n();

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
            <h2 id="diag-title" class="diag-title">{{ t('display.diagTitle') }}</h2>
            <p class="diag-subtitle">{{ t('display.diagSubtitle') }}</p>
          </div>
        </div>

        <div class="header-right">
          <div class="status-pill" :class="connectionStatus.variant">
            <span class="status-dot"></span>
            <span class="status-text">{{ connectionStatus.label }}</span>
          </div>

          <button type="button" class="btn-close" :aria-label="t('display.closeDiagnostics')" @click="emit('close')">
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
            <h3 class="card-title">{{ t('display.channelSyncRelay') }}</h3>
            <button
              type="button"
              class="btn-icon-refresh"
              :class="{ spinning: isRefreshing }"
              :title="t('display.forceResyncTitle')"
              @click="forceResync"
            >
              <RefreshCw :size="14" />
              <span>{{ t('display.forceResync') }}</span>
            </button>
          </div>

          <div class="info-grid">
            <div class="info-item">
              <span class="info-label">{{ t('display.channelSlug') }}</span>
              <div class="slug-pill-wrapper">
                <span class="slug-value">{{ activeSlug }}</span>
                <span class="slug-badge" :class="slugSource === 'URL_QUERY' ? 'badge-url' : 'badge-storage'">
                  {{ slugSource === 'URL_QUERY' ? t('display.urlQuerySource') : t('display.localStorageSource') }}
                </span>
              </div>
            </div>

            <div class="info-item">
              <span class="info-label">{{ t('display.hostLanAddress') }}</span>
              <span class="info-value font-mono">{{ networkIp }}</span>
            </div>

            <div class="info-item">
              <span class="info-label">{{ t('display.syncConnectionMode') }}</span>
              <span class="info-value" :class="syncTelemetry.hasSseConnection ? 'text-success' : 'text-info'">
                {{ syncTelemetry.hasSseConnection ? t('display.sseStreamPush') : t('display.httpDeltaPoller') }}
              </span>
            </div>

            <div class="info-item">
              <span class="info-label">{{ t('display.lastStateUpdate') }}</span>
              <span class="info-value font-mono">
                {{
                  syncTelemetry.lastKnownTimestamp
                    ? new Date(syncTelemetry.lastKnownTimestamp).toLocaleTimeString(locale === 'es' ? 'es-ES' : undefined)
                    : t('display.noUpdatesYet')
                }}
              </span>
            </div>
          </div>
        </section>

        <!-- Grid 2: Active Tournament & Bracket State -->
        <section class="diag-card tournament-card">
          <div class="card-title-row">
            <div class="card-icon"><Trophy :size="16" /></div>
            <h3 class="card-title">{{ t('display.activeTournamentBracket') }}</h3>
            <span v-if="tournamentSummary.hasActiveTournament" class="badge-active">{{ t('display.statusActiveUpper') }}</span>
            <span v-else class="badge-idle">{{ t('display.statusIdleUpper') }}</span>
          </div>

          <div class="info-grid">
            <div class="info-item full-width">
              <span class="info-label">{{ t('display.tournamentNameLabel') }}</span>
              <span class="info-value font-bold">{{ tournamentSummary.name }}</span>
            </div>

            <div class="info-item">
              <span class="info-label">{{ t('display.disciplineGameLabel') }}</span>
              <span class="info-value">
                {{
                  tournamentSummary.hasActiveTournament
                    ? formatDisciplineLabel(tournamentSummary.discipline, t)
                    : tournamentSummary.discipline
                }}
              </span>
            </div>

            <div class="info-item">
              <span class="info-label">{{ t('display.formatRaceLabel') }}</span>
              <span class="info-value">
                {{
                  tournamentSummary.hasActiveTournament
                    ? t('display.formatWithRace', {
                        format: formatMatchFormatLabel(tournamentSummary.format, t),
                        race: t('common.raceTo', { count: tournamentSummary.raceTo }),
                      })
                    : tournamentSummary.format
                }}
              </span>
            </div>

            <div class="info-item">
              <span class="info-label">{{ t('display.bracketProgressLabel') }}</span>
              <div class="progress-box">
                <div class="progress-bar-bg">
                  <div class="progress-bar-fill" :style="{ width: `${tournamentSummary.progressPercent}%` }"></div>
                </div>
                <span class="progress-percent font-mono">{{ tournamentSummary.progressPercent }}%</span>
              </div>
            </div>

            <div class="info-item">
              <span class="info-label">{{ t('display.matchStatsLabel') }}</span>
              <span class="info-value">
                {{
                  t('display.matchStatsSummary', {
                    completed: tournamentSummary.completedMatches,
                    total: tournamentSummary.totalMatches,
                    live: tournamentSummary.inProgressMatches,
                    queued: tournamentSummary.readyQueueCount,
                  })
                }}
              </span>
            </div>

            <div class="info-item">
              <span class="info-label">{{ t('display.registeredRoster') }}</span>
              <span class="info-value">{{ t('display.playersCount', { count: tournamentSummary.totalPlayers }) }}</span>
            </div>

            <div v-if="tournamentSummary.champion" class="info-item">
              <span class="info-label">{{ t('display.tournamentChampion') }}</span>
              <span class="info-value text-amber font-bold">🏆 {{ tournamentSummary.champion }}</span>
            </div>
          </div>
        </section>

        <!-- Grid 3: Venue Table Allocations & Display Hardware -->
        <div class="dual-grid">
          <section class="diag-card">
            <div class="card-title-row">
              <div class="card-icon"><Layers :size="16" /></div>
              <h3 class="card-title">{{ t('display.tableAllocationShelf') }}</h3>
            </div>
            <div class="metrics-row">
              <div class="metric-block">
                <span class="metric-num">{{ tableSummary.total }}</span>
                <span class="metric-lbl">{{ t('display.totalLabel') }}</span>
              </div>
              <div class="metric-block text-success">
                <span class="metric-num">{{ tableSummary.active }}</span>
                <span class="metric-lbl">{{ t('display.inPlayLabel') }}</span>
              </div>
              <div class="metric-block text-cyan">
                <span class="metric-num">{{ tableSummary.open }}</span>
                <span class="metric-lbl">{{ t('display.availableLabel') }}</span>
              </div>
            </div>
          </section>

          <section class="diag-card">
            <div class="card-title-row">
              <div class="card-icon"><Monitor :size="16" /></div>
              <h3 class="card-title">{{ t('display.displayViewport') }}</h3>
            </div>
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">{{ t('display.tvTierLabel') }}</span>
                <span class="info-value font-bold" :class="resolutionTier === 'COMPACT_720P' ? 'text-amber' : resolutionTier === 'ULTRA_4K' ? 'text-cyan' : 'text-success'">
                  {{
                    resolutionTier === 'COMPACT_720P'
                      ? t('display.tierCompact720')
                      : resolutionTier === 'ULTRA_4K'
                        ? t('display.tierUltra4k')
                        : t('display.tierFhd1080')
                  }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ t('display.cssViewport') }}</span>
                <span class="info-value font-mono">{{ displayEnvironment.viewport }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ t('display.hardwareRenderBuffer') }}</span>
                <span class="info-value font-mono">
                  {{
                    t('display.dprLabel', {
                      width: telemetry.physicalWidth,
                      height: telemetry.physicalHeight,
                      dpr: telemetry.devicePixelRatio,
                    })
                  }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ t('display.displayModeLabel') }}</span>
                <span class="info-value">
                  {{ displayEnvironment.isFullscreen ? t('display.nativeFullscreen') : t('display.windowedBrowser') }}
                </span>
              </div>
              <div class="info-item full-width">
                <span class="info-label">{{ t('common.tvLanguage') }}</span>
                <div style="margin-top: 4px;">
                  <LanguageSelector scope="display" compact />
                </div>
              </div>
            </div>

            <!-- Interactive Overscan Safe Zone Selector -->
            <div class="overscan-control-group">
              <span class="overscan-title">{{ t('display.overscanTitle') }}</span>
              <div class="overscan-buttons">
                <button
                  type="button"
                  class="btn-overscan"
                  :class="{ 'is-active': displayStore.tvOverscanMode === 'AUTO' }"
                  :title="t('display.overscanAutoTitle')"
                  @click="displayStore.setTvOverscanMode('AUTO')"
                >
                  {{ t('display.overscanAuto') }}
                </button>
                <button
                  type="button"
                  class="btn-overscan"
                  :class="{ 'is-active': displayStore.tvOverscanMode === 'NONE' }"
                  :title="t('display.overscanNoneTitle')"
                  @click="displayStore.setTvOverscanMode('NONE')"
                >
                  {{ t('display.overscanNone') }}
                </button>
                <button
                  type="button"
                  class="btn-overscan"
                  :class="{ 'is-active': displayStore.tvOverscanMode === 'MINIMAL' }"
                  :title="t('display.overscanMinimalTitle')"
                  @click="displayStore.setTvOverscanMode('MINIMAL')"
                >
                  {{ t('display.overscanMinimal') }}
                </button>
                <button
                  type="button"
                  class="btn-overscan"
                  :class="{ 'is-active': displayStore.tvOverscanMode === 'SAFE' }"
                  :title="t('display.overscanSafeTitle')"
                  @click="displayStore.setTvOverscanMode('SAFE')"
                >
                  {{ t('display.overscanSafe') }}
                </button>
              </div>
            </div>
          </section>
        </div>

        <!-- Grid 4: Local Dexie Cache Storage -->
        <section class="diag-card">
          <div class="card-title-row">
            <div class="card-icon"><HardDrive :size="16" /></div>
            <h3 class="card-title">{{ t('display.localStorageHealth') }}</h3>
            <button
              type="button"
              class="btn-icon-purge"
              :title="t('display.purgeDevDataTitle')"
              :disabled="isPurging"
              @click="isPurgeModalOpen = true"
            >
              <Trash2 :size="13" />
              <span>{{ t('display.purgeDevData') }}</span>
            </button>
          </div>
          <div class="cache-pills">
            <div class="cache-pill">
              <span class="cache-label">{{ t('display.tournamentsLabel') }}</span>
              <span class="cache-count font-mono">{{ dexieCounts.tournaments }}</span>
            </div>
            <div class="cache-pill">
              <span class="cache-label">{{ t('display.matchesLabel') }}</span>
              <span class="cache-count font-mono">{{ dexieCounts.matches }}</span>
            </div>
            <div class="cache-pill">
              <span class="cache-label">{{ t('common.players') }}</span>
              <span class="cache-count font-mono">{{ dexieCounts.players }}</span>
            </div>
            <div class="cache-pill">
              <span class="cache-label">{{ t('common.tables') }}</span>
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
            <span>{{ t('display.copyFullJson') }}</span>
          </button>
          <span v-if="copyFeedback" class="copy-alert">
            <Check :size="14" class="text-success" />
            <span>{{ copyFeedback }}</span>
          </span>
        </div>

        <div class="footer-right">
          <button type="button" class="btn-footer btn-unlink" :title="t('display.unlinkTitle')" @click="unlinkScreenChannel">
            <span>{{ t('display.unlinkRePair') }}</span>
          </button>
          <button type="button" class="btn-footer btn-primary" @click="emit('close')">
            <span>{{ t('display.closeEsc') }}</span>
          </button>
        </div>
      </footer>
    </div>

    <!-- Confirmation Modal for Dev Data Purge -->
    <ConfirmModal
      :is-open="isPurgeModalOpen"
      :title="t('display.purgeConfirmTitle')"
      :message="t('display.purgeConfirmMsg')"
      :confirm-text="t('display.purgeConfirmBtn')"
      :cancel-text="t('common.cancel')"
      :is-destructive="true"
      @confirm="handlePurgeData"
      @cancel="isPurgeModalOpen = false"
    />
  </div>
</template>

<style scoped>
@import './tvDiagnostics.css';
</style>
