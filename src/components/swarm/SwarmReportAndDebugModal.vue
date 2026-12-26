<script setup lang="ts">
/**
 * @file SwarmReportAndDebugModal.vue
 * @description Ending Report & Edge-Case Debugger modal for the Swarm Simulator (#swarm).
 * Gives plain-English summary metrics, JSON report export, edge-case event injection,
 * filtered event history inspection, and 1-tap snapshot checkpoint/rewind.
 */

import { ref, computed } from 'vue';
import { useSwarmStore } from '../../stores/swarmStore';
import {
  buildSwarmEndingReport,
  EDGE_CASE_PRESETS,
  type EdgeCasePreset,
} from '../../engine/swarm/swarmReportEngine';
import type { SimulationContextSnapshot } from '../../engine/swarm/core/contracts/context';
import { formatSwarmStatus } from './swarmFormatting';
import { useAppI18n } from '../../i18n';
import { X, FileBarChart, Bug, Download, Copy, RotateCcw, Bookmark, Zap } from 'lucide-vue-next';

const props = defineProps<{
  isOpen: boolean;
  initialTab?: 'REPORT' | 'DEBUG';
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { t } = useAppI18n();
const store = useSwarmStore();
const activeTab = ref<'REPORT' | 'DEBUG'>(props.initialTab || 'REPORT');
const eventFilter = ref<string>('ALL');
const copiedSeed = ref(false);
const savedCheckpoint = ref<SimulationContextSnapshot | null>(null);
const debugStatusMsg = ref<string>('');

const report = computed(() =>
  buildSwarmEndingReport(
    store.context,
    store.simulationFormat,
    store.simulationSeed,
    store.playbackState,
  ),
);

const filteredHistory = computed(() => {
  if (eventFilter.value === 'ALL') return report.value.recentHistory.slice(0, 50);
  return report.value.recentHistory
    .filter((e) => e.type === eventFilter.value)
    .slice(0, 50);
});

const eventTypes = computed(() => ['ALL', ...Object.keys(report.value.eventTypeCounts).sort()]);

async function copySeed(): Promise<void> {
  try {
    await navigator.clipboard.writeText(String(report.value.seed));
    copiedSeed.value = true;
    setTimeout(() => { copiedSeed.value = false; }, 1500);
  } catch {
    // Ignore clipboard error
  }
}

function downloadReportJson(): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([JSON.stringify(report.value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `swarm-report-${report.value.format}-seed-${report.value.seed}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function injectEdgeCase(preset: EdgeCasePreset): void {
  const ctx = store.context;
  if (!ctx) return;
  const targetId = store.activeTables[0]?.id || 'sim';
  ctx.scheduleAfter(1, {
    id: `edge_${preset.id}_${Date.now()}`,
    type: preset.eventType,
    targetId,
    sourceId: 'edge-debugger',
    payload: { ...preset.payload, tableId: targetId },
  });
  store.step(1);
  debugStatusMsg.value = t('swarm.report.injectedToast', { label: preset.label });
}

function saveCheckpoint(): void {
  if (!store.context) return;
  savedCheckpoint.value = store.context.createSnapshot({ label: 'debug-checkpoint' });
  debugStatusMsg.value = t('swarm.report.savedToast', { time: store.formattedVirtualClock });
}

function rewindCheckpoint(): void {
  if (!store.context || !savedCheckpoint.value) return;
  store.pause();
  store.context.restoreSnapshot(savedCheckpoint.value);
  debugStatusMsg.value = t('swarm.report.rewoundToast', { time: store.formattedVirtualClock });
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="swarm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="t('swarm.report.dialogAria')"
      @click.self="emit('close')"
    >
      <div class="swarm-modal-card">
        <header class="swarm-modal-header">
          <div>
            <h2 class="swarm-modal-title">{{ t('swarm.report.title') }}</h2>
            <p class="swarm-modal-sub">
              {{ t('swarm.report.subtitleFormat') }} <strong>{{ report.format }}</strong> · {{ t('swarm.report.subtitleSeed') }} <strong>{{ report.seed }}</strong>
            </p>
          </div>
          <button
            type="button"
            class="swarm-close-btn"
            :aria-label="t('swarm.report.closeAria')"
            @click="emit('close')"
          >
            <X :size="18" />
          </button>
        </header>

        <nav class="swarm-modal-tabs">
          <button
            type="button"
            class="swarm-tab-btn"
            :class="{ active: activeTab === 'REPORT' }"
            @click="activeTab = 'REPORT'"
          >
            <FileBarChart :size="16" /> {{ t('swarm.report.tabReport') }}
          </button>
          <button
            type="button"
            class="swarm-tab-btn"
            :class="{ active: activeTab === 'DEBUG' }"
            @click="activeTab = 'DEBUG'"
          >
            <Bug :size="16" /> {{ t('swarm.report.tabDebug') }}
          </button>
        </nav>

        <!-- TAB 1: ENDING REPORT -->
        <section v-if="activeTab === 'REPORT'" class="swarm-modal-body">
          <div class="report-kpi-grid">
            <div class="kpi-box">
              <span class="kpi-label">{{ t('swarm.report.status') }}</span>
              <strong class="kpi-value">{{ formatSwarmStatus(report.status, t) }}</strong>
            </div>
            <div class="kpi-box">
              <span class="kpi-label">{{ t('swarm.report.virtualTime') }}</span>
              <strong class="kpi-value">{{ report.virtualDurationLabel }}</strong>
            </div>
            <div class="kpi-box">
              <span class="kpi-label">{{ t('swarm.report.eventsProcessed') }}</span>
              <strong class="kpi-value">{{ t('swarm.report.eventsQueued', { processed: report.eventsProcessed, queued: report.pendingQueueCount }) }}</strong>
            </div>
            <div class="kpi-box">
              <span class="kpi-label">{{ t('swarm.report.matchesRacks', { racks: t('glossary.racks') }) }}</span>
              <strong class="kpi-value">{{ report.matchesCompleted }} / {{ report.racksSimulated }}</strong>
            </div>
            <div class="kpi-box">
              <span class="kpi-label">{{ t('swarm.report.tablesReady') }}</span>
              <strong class="kpi-value">{{ report.availableTableCount }} / {{ report.tableCount }}</strong>
            </div>
            <div class="kpi-box">
              <span class="kpi-label">{{ t('swarm.report.edgeIncidents') }}</span>
              <strong class="kpi-value">{{ report.disputesArbitrated + report.shotClockFouls + report.maintenanceCount }}</strong>
            </div>
          </div>

          <div class="report-section">
            <h3 class="section-title">{{ t('swarm.report.eventBreakdown') }}</h3>
            <div class="event-chips">
              <span v-for="(count, type) in report.eventTypeCounts" :key="type" class="event-chip">
                {{ type }}: <strong>{{ count }}</strong>
              </span>
              <span v-if="Object.keys(report.eventTypeCounts).length === 0" class="muted">
                {{ t('swarm.report.noEvents') }}
              </span>
            </div>
          </div>

          <div class="report-actions">
            <button type="button" class="action-btn secondary" @click="copySeed">
              <Copy :size="15" /> {{ copiedSeed ? t('swarm.report.seedCopied') : t('swarm.report.copySeed', { seed: report.seed }) }}
            </button>
            <button type="button" class="action-btn primary" @click="downloadReportJson">
              <Download :size="15" /> {{ t('swarm.report.exportJson') }}
            </button>
          </div>
        </section>

        <!-- TAB 2: EDGE-CASE DEBUGGER -->
        <section v-else class="swarm-modal-body">
          <div class="report-section">
            <h3 class="section-title">{{ t('swarm.report.injectTitle') }}</h3>
            <div class="edge-grid">
              <button
                v-for="preset in EDGE_CASE_PRESETS"
                :key="preset.id"
                type="button"
                class="edge-btn"
                @click="injectEdgeCase(preset)"
              >
                <span class="edge-head"><Zap :size="14" /> {{ preset.label }}</span>
                <span class="edge-desc">{{ preset.description }}</span>
              </button>
            </div>
          </div>

          <div class="report-section">
            <h3 class="section-title">{{ t('swarm.report.checkpointTitle') }}</h3>
            <div class="report-actions">
              <button type="button" class="action-btn secondary" @click="saveCheckpoint">
                <Bookmark :size="15" /> {{ t('swarm.report.saveCheckpoint') }}
              </button>
              <button
                type="button"
                class="action-btn secondary"
                :disabled="!savedCheckpoint"
                @click="rewindCheckpoint"
              >
                <RotateCcw :size="15" /> {{ t('swarm.report.rewindCheckpoint') }}
              </button>
            </div>
            <p v-if="debugStatusMsg" class="debug-toast">{{ debugStatusMsg }}</p>
          </div>

          <div class="report-section">
            <div class="history-head">
              <h3 class="section-title">{{ t('swarm.report.historyTitle') }}</h3>
              <select v-model="eventFilter" class="filter-select" :aria-label="t('swarm.report.filterAria')">
                <option v-for="t in eventTypes" :key="t" :value="t">{{ t }}</option>
              </select>
            </div>
            <div class="history-list">
              <div v-for="ev in filteredHistory" :key="ev.id" class="history-row">
                <span class="hist-ts">{{ ev.timestamp }}ms</span>
                <span class="hist-type">{{ ev.type }}</span>
                <code class="hist-payload">{{ JSON.stringify(ev.payload) }}</code>
              </div>
              <div v-if="filteredHistory.length === 0" class="muted">{{ t('swarm.report.noMatchingHistory') }}</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.swarm-modal-backdrop { position: fixed; inset: 0; z-index: 1300; background: rgba(5, 8, 16, 0.82); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; padding: 16px; }
.swarm-modal-card { width: 100%; max-width: 720px; max-height: 90vh; overflow-y: auto; background: #0f172a; border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 16px; color: #f8fafc; }
.swarm-modal-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid rgba(148, 163, 184, 0.2); }
.swarm-modal-title { margin: 0; font-size: 1.05rem; font-weight: 800; }
.swarm-modal-sub { margin: 2px 0 0; font-size: 0.78rem; color: #cbd5e1; }
.swarm-close-btn { min-width: 44px; min-height: 44px; border-radius: 10px; border: 1px solid rgba(148, 163, 184, 0.3); background: #1e293b; color: #f8fafc; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.swarm-modal-tabs { display: flex; gap: 8px; padding: 12px 20px; border-bottom: 1px solid rgba(148, 163, 184, 0.15); }
.swarm-tab-btn { min-height: 44px; padding: 0 16px; border-radius: 10px; border: 1px solid rgba(148, 163, 184, 0.25); background: #1e293b; color: #cbd5e1; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }
.swarm-tab-btn.active { background: #38bdf8; color: #0f172a; border-color: #38bdf8; }
.swarm-modal-body { padding: 16px 20px; display: flex; flex-direction: column; gap: 16px; }
.report-kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
.kpi-box { padding: 12px; border-radius: 10px; background: rgba(30, 41, 59, 0.7); border: 1px solid rgba(148, 163, 184, 0.2); display: flex; flex-direction: column; gap: 4px; }
.kpi-label { font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700; }
.kpi-value { font-size: 15px; color: #f8fafc; }
.report-section { display: flex; flex-direction: column; gap: 8px; }
.section-title { margin: 0; font-size: 12px; text-transform: uppercase; color: #93c5fd; font-weight: 800; }
.event-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.event-chip { padding: 4px 10px; border-radius: 999px; background: rgba(56, 189, 248, 0.14); border: 1px solid rgba(56, 189, 248, 0.3); font-size: 12px; }
.report-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.action-btn { min-height: 44px; padding: 0 16px; border-radius: 10px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }
.action-btn.primary { background: #38bdf8; color: #0f172a; border: 1px solid #38bdf8; }
.action-btn.secondary { background: #1e293b; color: #f8fafc; border: 1px solid rgba(148, 163, 184, 0.35); }
.action-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.edge-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; }
.edge-btn { min-height: 44px; padding: 10px 12px; text-align: left; border-radius: 10px; border: 1px solid rgba(245, 158, 11, 0.4); background: rgba(245, 158, 11, 0.1); color: #f8fafc; cursor: pointer; display: flex; flex-direction: column; gap: 4px; }
.edge-head { font-weight: 700; font-size: 13px; color: #fbbf24; display: inline-flex; align-items: center; gap: 6px; }
.edge-desc { font-size: 11px; color: #cbd5e1; }
.debug-toast { margin: 0; font-size: 12px; color: #34d399; font-weight: 600; }
.history-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.filter-select { min-height: 44px; padding: 0 10px; border-radius: 8px; background: #1e293b; color: #f8fafc; border: 1px solid rgba(148, 163, 184, 0.35); }
.history-list { max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; }
.history-row { display: grid; grid-template-columns: 70px 150px 1fr; gap: 8px; padding: 6px 10px; border-radius: 8px; background: rgba(30, 41, 59, 0.6); font-size: 12px; align-items: center; }
.hist-ts { color: #94a3b8; font-family: monospace; }
.hist-type { color: #7dd3fc; font-weight: 700; }
.hist-payload { color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.muted { font-size: 12px; color: #94a3b8; }
</style>
