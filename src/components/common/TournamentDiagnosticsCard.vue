<script setup lang="ts">
/**
 * @file TournamentDiagnosticsCard.vue
 * @description Auto-attached tournament diagnostics card for support and feedback reports.
 * Formats live tournament state into structured telemetry for instant troubleshooting.
 */

import { ref } from 'vue';
import { Cpu, ChevronDown, ChevronUp } from 'lucide-vue-next';
import { useAppI18n, formatDisciplineLabel } from '../../i18n';

const { t } = useAppI18n();

defineProps<{
  diagnostics: {
    tournamentId: string;
    tournamentName: string;
    format: string;
    discipline: string;
    defaultRaceTo: string | number;
    handicapType: string;
    status: string;
    playerCount: number;
    completedMatches: number;
    totalPlayableMatches: number;
    progressPercent: string;
    readyQueueCount: number;
    activeTablesInMatch: string[];
    totalTables: number;
    userRole: string;
    clientTimestamp: string;
    userAgent: string;
    onlineStatus: string;
  };
}>();

const includeTelemetry = defineModel<boolean>('includeTelemetry', { default: true });
const isExpanded = ref(false);
</script>

<template>
  <div class="telemetry-card">
    <div class="telemetry-header">
      <label class="telemetry-toggle-label">
        <input v-model="includeTelemetry" type="checkbox" class="telemetry-checkbox" />
        <Cpu :size="14" class="telemetry-icon" />
        <span class="telemetry-title">{{ t('commonModals.diagnostics.attachLabel') }}</span>
      </label>
      <button
        type="button"
        class="telemetry-expand-btn"
        @click="isExpanded = !isExpanded"
      >
        <span>{{ isExpanded ? t('commonModals.diagnostics.hideDetails') : t('commonModals.diagnostics.viewDetails') }}</span>
        <ChevronUp v-if="isExpanded" :size="13" />
        <ChevronDown v-else :size="13" />
      </button>
    </div>

    <!-- Collapsible Telemetry Details -->
    <div v-if="isExpanded && includeTelemetry" class="telemetry-preview">
      <div class="telemetry-grid">
        <div class="telemetry-item">
          <span class="t-label">{{ t('commonModals.diagnostics.tournament') }}</span>
          <span class="t-val">{{ diagnostics.tournamentName }}</span>
        </div>
        <div class="telemetry-item">
          <span class="t-label">{{ t('commonModals.diagnostics.formatGame') }}</span>
          <span class="t-val">{{ diagnostics.format }} • {{ formatDisciplineLabel(diagnostics.discipline, t) }} ({{ t('commonModals.diagnostics.raceLabel', { race: diagnostics.defaultRaceTo }) }})</span>
        </div>
        <div class="telemetry-item">
          <span class="t-label">{{ t('commonModals.diagnostics.handicap') }}</span>
          <span class="t-val">{{ diagnostics.handicapType }}</span>
        </div>
        <div class="telemetry-item">
          <span class="t-label">{{ t('commonModals.diagnostics.progress') }}</span>
          <span class="t-val">{{ t('commonModals.diagnostics.matchesCount', { completed: diagnostics.completedMatches, total: diagnostics.totalPlayableMatches, percent: diagnostics.progressPercent }) }}</span>
        </div>
        <div class="telemetry-item">
          <span class="t-label">{{ t('commonModals.diagnostics.tables') }}</span>
          <span class="t-val">{{ t('commonModals.diagnostics.tablesSummary', { total: diagnostics.totalTables, active: diagnostics.activeTablesInMatch.length }) }}</span>
        </div>
        <div class="telemetry-item">
          <span class="t-label">{{ t('commonModals.diagnostics.roleStatus') }}</span>
          <span class="t-val">{{ diagnostics.userRole }} • {{ diagnostics.onlineStatus }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.telemetry-card {
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.telemetry-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.telemetry-toggle-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
  cursor: pointer;
}

.telemetry-checkbox {
  accent-color: #06b6d4;
  cursor: pointer;
}

.telemetry-icon {
  color: #06b6d4;
}

.telemetry-expand-btn {
  background: transparent;
  border: none;
  color: #38bdf8;
  font-size: 11px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
}

.telemetry-preview {
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.telemetry-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px 12px;
  font-size: 11px;
}

.telemetry-item {
  display: flex;
  gap: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.t-label {
  color: #64748b;
  font-weight: 500;
}

.t-val {
  color: #cbd5e1;
  font-family: monospace;
}
</style>
