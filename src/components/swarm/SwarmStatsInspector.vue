<!--
  ⚡ ASTP • Another Stolen Thunda Product
  File: src/components/swarm/SwarmStatsInspector.vue
  Description: Modal/Drawer drill-down inspector for Swarm entities (Agent, Table, Format, Monte Carlo).
  Adheres strictly to Anti-God Component Rule (< 400 lines), Zero Component Math, and Touch Ergonomics (>=44x44px).
-->
<script setup lang="ts">
import { computed } from 'vue';
import { useSwarmStore, type InspectorTab } from '../../stores/swarmStore';
import { createSimulationContext } from '../../engine/swarm/core/simulationContext';
import { createTableEntity } from '../../engine/swarm/environment/tableEntity';
import { createPlayerAgent } from '../../engine/swarm/agents';
import { useAppI18n } from '../../i18n';
import { X, User, LayoutGrid, Trophy, BarChart3, Zap, Activity, Flame, Clock } from 'lucide-vue-next';
import { formatFargoTier, formatUsd, formatDurationMs, formatPercentage, formatStaminaStatus, formatTiltStatus, formatSwarmRole, formatSwarmStatus } from './swarmFormatting';
import './swarmStatsInspector.css';

const { t } = useAppI18n();
const store = useSwarmStore();

const isOpen = computed<boolean>(() => store.isInspectorOpen);
const currentTab = computed<InspectorTab>(() => store.selectedInspectorTab);

const inspectedAgent = computed(() => {
  if (!store.selectedEntityId && store.activeAgents.length > 0) return store.activeAgents[0];
  return store.activeAgents.find((a) => a.id === store.selectedEntityId) ?? store.activeAgents[0] ?? null;
});

const inspectedTable = computed(() => {
  if (!store.selectedEntityId && store.activeTables.length > 0) return store.activeTables[0];
  return store.activeTables.find((t) => t.id === store.selectedEntityId) ?? store.activeTables[0] ?? null;
});

const mcSummary = computed(() => store.monteCarloResults);

function switchTab(tab: InspectorTab): void {
  store.selectedInspectorTab = tab;
}

function handleClose(): void {
  store.closeInspector();
}

function handleRunMonteCarlo(iterations: number): void {
  store.runMonteCarlo({
    iterations,
    setupContext: (_idx, seed) => {
      const ctx = createSimulationContext({ seed });
      for (let i = 1; i <= 4; i++) {
        ctx.registerTable(createTableEntity({ id: `tbl-${i}`, venueId: 'v-primary', tableNumber: i, size: '9ft' }));
      }
      ctx.registerAgent(createPlayerAgent('p1', 'Player 1', { fargoRate: 700 }));
      ctx.registerAgent(createPlayerAgent('p2', 'Player 2', { fargoRate: 650 }));
      ctx.scheduleAt('TOURNAMENT_SCHEDULE_ANNOUNCED', 'tbl-1', 1000, { seed });
      return ctx;
    },
  });
}
</script>

<template>
  <Teleport to="body">
    <Transition name="inspector-slide">
      <div
        v-if="isOpen"
        class="swarm-inspector-overlay"
        role="dialog"
        aria-modal="true"
        :aria-label="t('swarm.inspector.dialogAria')"
        @click.self="handleClose"
      >
        <aside class="swarm-inspector-card">
          <header class="inspector-header">
            <div class="inspector-header-left">
              <span class="inspector-badge">{{ t('swarm.inspector.badge') }}</span>
              <h2 class="inspector-title">{{ t('swarm.inspector.title') }}</h2>
            </div>
            <button type="button" class="inspector-close-btn" :aria-label="t('swarm.inspector.closeAria')" @click="handleClose">
              <X :size="20" />
            </button>
          </header>

          <nav class="inspector-tabs" role="tablist" :aria-label="t('swarm.inspector.tabsAria')">
            <button type="button" role="tab" :aria-selected="currentTab === 'AGENT'" class="inspector-tab-btn" :class="{ 'inspector-tab-btn--active': currentTab === 'AGENT' }" @click="switchTab('AGENT')">
              <User :size="16" /><span>{{ t('swarm.inspector.tabAgent') }}</span>
            </button>
            <button type="button" role="tab" :aria-selected="currentTab === 'TABLE'" class="inspector-tab-btn" :class="{ 'inspector-tab-btn--active': currentTab === 'TABLE' }" @click="switchTab('TABLE')">
              <LayoutGrid :size="16" /><span>{{ t('swarm.inspector.tabTable') }}</span>
            </button>
            <button type="button" role="tab" :aria-selected="currentTab === 'FORMAT'" class="inspector-tab-btn" :class="{ 'inspector-tab-btn--active': currentTab === 'FORMAT' }" @click="switchTab('FORMAT')">
              <Trophy :size="16" /><span>{{ t('swarm.inspector.tabFormat') }}</span>
            </button>
            <button type="button" role="tab" :aria-selected="currentTab === 'MONTE_CARLO'" class="inspector-tab-btn" :class="{ 'inspector-tab-btn--active': currentTab === 'MONTE_CARLO' }" @click="switchTab('MONTE_CARLO')">
              <BarChart3 :size="16" /><span>{{ t('swarm.inspector.tabMonteCarlo') }}</span>
            </button>
          </nav>

          <main class="inspector-body">
            <!-- 1. AGENT VIEW -->
            <section v-if="currentTab === 'AGENT'" class="view-agent">
              <div v-if="inspectedAgent" class="agent-profile-card">
                <div class="agent-profile-header">
                  <div class="agent-avatar">{{ inspectedAgent.name.charAt(0) }}</div>
                  <div class="agent-meta">
                    <h3 class="agent-name">{{ inspectedAgent.name }}</h3>
                    <span class="agent-role-pill">{{ formatSwarmRole(inspectedAgent.role, t) }} • {{ formatSwarmStatus(inspectedAgent.status, t) }}</span>
                  </div>
                </div>

                <div class="stat-box fargo-box">
                  <div class="stat-label-group">
                    <span class="stat-label">{{ t('swarm.inspector.fargoLabel') }}</span>
                    <span class="tier-pill">{{ formatFargoTier(inspectedAgent.fargoRate ?? 500, t) }}</span>
                  </div>
                  <div class="fargo-score-display">{{ inspectedAgent.fargoRate ?? 500 }}</div>
                  <div class="fargo-subtext">{{ t('swarm.inspector.apaSkill', { level: inspectedAgent.apaLevel ?? 5 }) }}</div>
                </div>

                <div class="stat-box stamina-box">
                  <div class="stat-label-group">
                    <span class="stat-label"><Activity :size="14" /> {{ t('swarm.inspector.staminaMeter') }}</span>
                    <span class="stat-value">{{ formatPercentage(inspectedAgent.stamina ?? 1) }}</span>
                  </div>
                  <div class="meter-bar-track">
                    <div class="meter-bar-fill meter-bar-fill--stamina" :style="{ width: `${Math.round((inspectedAgent.stamina ?? 1) * 100)}%` }"></div>
                  </div>
                  <span class="status-caption">{{ formatStaminaStatus(inspectedAgent.stamina ?? 1, t) }}</span>
                </div>

                <div class="stat-box tilt-box">
                  <div class="stat-label-group">
                    <span class="stat-label"><Flame :size="14" /> {{ t('swarm.inspector.tiltGauge') }}</span>
                    <span class="stat-value">{{ formatPercentage(inspectedAgent.tilt ?? 0) }}</span>
                  </div>
                  <div class="meter-bar-track">
                    <div class="meter-bar-fill meter-bar-fill--tilt" :style="{ width: `${Math.round((inspectedAgent.tilt ?? 0) * 100)}%` }"></div>
                  </div>
                  <span class="status-caption">{{ formatTiltStatus(inspectedAgent.tilt ?? 0, t) }}</span>
                </div>

                <div class="stat-row">
                  <div class="stat-tile">
                    <Clock :size="16" />
                    <span class="tile-val">{{ inspectedAgent.shotSpeedSec ?? 25 }}s</span>
                    <span class="tile-desc">{{ t('swarm.inspector.shotDeliberation') }}</span>
                  </div>
                  <div class="stat-tile">
                    <Zap :size="16" />
                    <span class="tile-val">{{ inspectedAgent.currentTableId ? t('swarm.inspector.atTable') : t('swarm.inspector.standby') }}</span>
                    <span class="tile-desc">{{ t('swarm.inspector.currentLocation') }}</span>
                  </div>
                </div>
              </div>
              <div v-else class="inspector-empty-state">{{ t('swarm.inspector.noAgents') }}</div>
            </section>

            <!-- 2. TABLE VIEW -->
            <section v-else-if="currentTab === 'TABLE'" class="view-table">
              <div v-if="inspectedTable" class="table-details-card">
                <div class="table-card-head">
                  <h3 class="table-name">{{ t('swarm.inspector.tableTitle', { number: inspectedTable.tableNumber }) }}</h3>
                  <span class="table-status-pill" :class="`table-status--${(inspectedTable.status ?? 'available').toLowerCase()}`">
                    {{ formatSwarmStatus(inspectedTable.status ?? 'AVAILABLE', t) }}
                  </span>
                </div>
                <div class="table-specs-row">
                  <span class="spec-tag">{{ t('swarm.inspector.dimensions', { size: inspectedTable.size }) }}</span>
                  <span class="spec-tag">{{ t('swarm.inspector.venue', { venueId: inspectedTable.venueId }) }}</span>
                </div>

                <div class="stat-box">
                  <div class="stat-label-group">
                    <span class="stat-label">{{ t('swarm.inspector.clothDegradation') }}</span>
                    <span class="stat-value">{{ formatPercentage(inspectedTable.clothWear ?? 0) }}</span>
                  </div>
                  <div class="meter-bar-track">
                    <div class="meter-bar-fill meter-bar-fill--cloth" :style="{ width: `${Math.round((inspectedTable.clothWear ?? 0) * 100)}%` }"></div>
                  </div>
                  <span class="status-caption">{{ t('swarm.inspector.clothSpeed', { speed: inspectedTable.clothSpeed ?? 0.95 }) }}</span>
                </div>

                <div class="match-info-card">
                  <h4 class="match-heading">{{ t('swarm.inspector.activeFixture') }}</h4>
                  <div v-if="inspectedTable.currentMatchId" class="match-content">
                    <span class="match-id">{{ t('swarm.inspector.matchId', { id: inspectedTable.currentMatchId }) }}</span>
                  </div>
                  <div v-else class="match-empty">{{ t('swarm.inspector.noMatchAssigned', { number: inspectedTable.tableNumber }) }}</div>
                </div>
              </div>
              <div v-else class="inspector-empty-state">{{ t('swarm.inspector.noTables') }}</div>
            </section>

            <!-- 3. FORMAT VIEW -->
            <section v-else-if="currentTab === 'FORMAT'" class="view-format">
              <div class="format-card">
                <div class="format-header">
                  <h3 class="format-title">{{ store.simulationFormat.toUpperCase() }}</h3>
                  <span class="format-pill">{{ t('swarm.inspector.roundsBracketsActive') }}</span>
                </div>

                <div v-if="store.simulationFormat.includes('champs')" class="champs-scorecard-preview">
                  <h4>{{ t('swarm.inspector.champsPreviewTitle', { eightBall: t('glossary.eightBall'), rack: t('glossary.rack') }) }}</h4>
                  <div class="champs-grid">
                    <div v-for="r in 12" :key="r" class="rack-cell">
                      <span class="cell-num">{{ t('swarm.inspector.rackShort', { num: r }) }}</span>
                      <span class="cell-pts">10 - 7</span>
                    </div>
                  </div>
                  <div class="feats-row">
                    <span class="feat-badge">{{ t('swarm.inspector.eroBadge', { count: 2 }) }}</span>
                    <span class="feat-badge">{{ t('swarm.inspector.shutoutBadge', { count: 1 }) }}</span>
                    <span class="feat-badge">{{ t('swarm.inspector.eightObBadge', { count: 0 }) }}</span>
                  </div>
                </div>

                <div v-else class="bracket-preview">
                  <h4>{{ t('swarm.inspector.knockoutPreviewTitle') }}</h4>
                  <div class="bracket-tree-mock">
                    <div class="bracket-round">
                      <span class="round-label">{{ t('swarm.inspector.semifinals') }}</span>
                      <div class="mock-match"><span>{{ t('swarm.inspector.matchNum', { num: 1 }) }}</span><span>{{ t('swarm.inspector.winnerP1') }}</span></div>
                      <div class="mock-match"><span>{{ t('swarm.inspector.matchNum', { num: 2 }) }}</span><span>{{ t('swarm.inspector.winnerP3') }}</span></div>
                    </div>
                    <div class="bracket-round">
                      <span class="round-label">{{ t('swarm.inspector.championship') }}</span>
                      <div class="mock-match mock-match--gold"><span>{{ t('swarm.inspector.finals') }}</span><span>{{ t('swarm.inspector.finalsSample') }}</span></div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <!-- 4. MONTE CARLO VIEW -->
            <section v-else-if="currentTab === 'MONTE_CARLO'" class="view-monte-carlo">
              <div v-if="mcSummary" class="mc-summary-card">
                <div class="mc-head">
                  <div class="mc-metric-pill">{{ t('swarm.inspector.mcRuns', { success: mcSummary.successfulIterations, total: mcSummary.totalIterations }) }}</div>
                  <div class="mc-time-pill">{{ t('swarm.inspector.mcWallClock', { ms: mcSummary.wallClockDurationMs }) }}</div>
                </div>

                <div class="distribution-section">
                  <h4 class="section-title">{{ t('swarm.inspector.mcDurationTitle') }}</h4>
                  <table class="distribution-table">
                    <thead>
                      <tr>
                        <th>{{ t('swarm.inspector.mcMin') }}</th><th>{{ t('swarm.inspector.mcMean') }}</th><th>{{ t('swarm.inspector.mcMedian') }}</th>
                        <th>{{ t('swarm.inspector.mcP90') }}</th><th>{{ t('swarm.inspector.mcP95') }}</th><th>{{ t('swarm.inspector.mcStdDev') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.min, t) }}</td>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.mean, t) }}</td>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.median, t) }}</td>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.p90, t) }}</td>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.p95, t) }}</td>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.stdDev, t) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div class="titles-section">
                  <h4 class="section-title">{{ t('swarm.inspector.mcWinTitle') }}</h4>
                  <div class="title-bars">
                    <div v-for="(val, pid) in mcSummary.titleDistribution" :key="pid" class="title-bar-row">
                      <span class="bar-name">{{ pid }}</span>
                      <div class="bar-track"><div class="bar-fill" :style="{ width: `${Math.round(val.percentage * 100)}%` }"></div></div>
                      <span class="bar-percent">{{ formatPercentage(val.percentage) }}</span>
                    </div>
                  </div>
                </div>

                <div class="chop-section">
                  <h4 class="section-title">{{ t('swarm.inspector.mcChopTitle') }}</h4>
                  <div class="chop-stats">
                    <span class="stat-pill">{{ t('swarm.inspector.mcChopRate', { rate: formatPercentage(mcSummary.chopDistribution.chopFrequency) }) }}</span>
                    <span class="stat-pill">{{ t('swarm.inspector.mcTotalChops', { count: mcSummary.chopDistribution.totalChops }) }}</span>
                    <span class="stat-pill">{{ t('swarm.inspector.mcAvgPayout', { amount: formatUsd(mcSummary.chopDistribution.averagePayoutUnderChop) }) }}</span>
                  </div>
                </div>
              </div>

              <div v-else class="mc-empty-card">
                <BarChart3 :size="40" class="mc-empty-icon" />
                <h3 class="mc-empty-title">{{ t('swarm.inspector.mcEmptyTitle') }}</h3>
                <p class="mc-empty-desc">{{ t('swarm.inspector.mcEmptyDesc') }}</p>
                <div class="mc-trigger-actions">
                  <button type="button" class="mc-run-btn" :disabled="store.isLoading" @click="handleRunMonteCarlo(100)">{{ t('swarm.inspector.mcRun100') }}</button>
                  <button type="button" class="mc-run-btn mc-run-btn--secondary" :disabled="store.isLoading" @click="handleRunMonteCarlo(1000)">{{ t('swarm.inspector.mcRun1000') }}</button>
                </div>
              </div>
            </section>
          </main>

          <footer class="inspector-footer">
            <span class="astp-footer-badge">{{ t('swarm.inspector.footerBadge') }}</span>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>
