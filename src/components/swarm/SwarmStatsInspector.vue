<!--
  ⚡ ASTP • Another Stolen Thunda Product
  File: src/components/swarm/SwarmStatsInspector.vue
  Description: Modal/Drawer drill-down inspector for Swarm entities (Agent, Table, Format, Monte Carlo).
  Adheres strictly to Anti-God Component Rule (< 400 lines), Zero Component Math, and Poolside Touch Ergonomics (>=44x44px).
-->
<script setup lang="ts">
import { computed } from 'vue';
import { useSwarmStore, type InspectorTab } from '../../stores/swarmStore';
import { createSimulationContext } from '../../engine/swarm/core/simulationContext';
import { createTableEntity } from '../../engine/swarm/environment/tableEntity';
import { createPlayerAgent } from '../../engine/swarm/agents';
import {
  X,
  User,
  LayoutGrid,
  Trophy,
  BarChart3,
  Zap,
  Activity,
  Flame,
  Clock,
} from 'lucide-vue-next';
import {
  formatFargoTier,
  formatUsd,
  formatDurationMs,
  formatPercentage,
  formatStaminaStatus,
  formatTiltStatus,
} from './swarmFormatting';
import './swarmStatsInspector.css';

const store = useSwarmStore();

const isOpen = computed<boolean>(() => store.isInspectorOpen);
const currentTab = computed<InspectorTab>(() => store.selectedInspectorTab);

// Inspected agent snapshot (selected or first available)
const inspectedAgent = computed(() => {
  if (!store.selectedEntityId && store.activeAgents.length > 0) {
    return store.activeAgents[0];
  }
  return store.activeAgents.find((a) => a.id === store.selectedEntityId) ?? store.activeAgents[0] ?? null;
});

// Inspected table snapshot (selected or first available)
const inspectedTable = computed(() => {
  if (!store.selectedEntityId && store.activeTables.length > 0) {
    return store.activeTables[0];
  }
  return store.activeTables.find((t) => t.id === store.selectedEntityId) ?? store.activeTables[0] ?? null;
});

// Active Monte Carlo summary from reactive SSOT store
const mcSummary = computed(() => store.monteCarloResults);

/**
 * Switches the active drawer tab.
 *
 * @param tab - Target tab
 */
function switchTab(tab: InspectorTab): void {
  store.selectedInspectorTab = tab;
}

/**
 * Closes the inspector drawer.
 */
function handleClose(): void {
  store.closeInspector();
}

/**
 * Dispatches a batch Monte Carlo sweep with specified iteration count.
 *
 * @param iterations - Number of iterations to execute
 */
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
        aria-label="Swarm Stats Inspector"
        @click.self="handleClose"
      >
        <aside class="swarm-inspector-card">
          <!-- Header Bar -->
          <header class="inspector-header">
            <div class="inspector-header-left">
              <span class="inspector-badge">⚡ ASTP • Swarm Inspector</span>
              <h2 class="inspector-title">Simulation Entity Telemetry</h2>
            </div>
            <button
              type="button"
              class="inspector-close-btn"
              aria-label="Close Inspector"
              @click="handleClose"
            >
              <X :size="20" />
            </button>
          </header>

          <!-- Navigation Segmented Tabs (>=44x44px touch targets) -->
          <nav class="inspector-tabs" role="tablist" aria-label="Inspector Views">
            <button
              type="button"
              role="tab"
              :aria-selected="currentTab === 'AGENT'"
              class="inspector-tab-btn"
              :class="{ 'inspector-tab-btn--active': currentTab === 'AGENT' }"
              @click="switchTab('AGENT')"
            ><User :size="16" /><span>Agent</span></button>
            <button
              type="button"
              role="tab"
              :aria-selected="currentTab === 'TABLE'"
              class="inspector-tab-btn"
              :class="{ 'inspector-tab-btn--active': currentTab === 'TABLE' }"
              @click="switchTab('TABLE')"
            ><LayoutGrid :size="16" /><span>Table</span></button>
            <button
              type="button"
              role="tab"
              :aria-selected="currentTab === 'FORMAT'"
              class="inspector-tab-btn"
              :class="{ 'inspector-tab-btn--active': currentTab === 'FORMAT' }"
              @click="switchTab('FORMAT')"
            ><Trophy :size="16" /><span>Format</span></button>
            <button
              type="button"
              role="tab"
              :aria-selected="currentTab === 'MONTE_CARLO'"
              class="inspector-tab-btn"
              :class="{ 'inspector-tab-btn--active': currentTab === 'MONTE_CARLO' }"
              @click="switchTab('MONTE_CARLO')"
            ><BarChart3 :size="16" /><span>Monte Carlo</span></button>
          </nav>

          <!-- Drawer Content Body -->
          <main class="inspector-body">
            <!-- 1. AGENT VIEW -->
            <section v-if="currentTab === 'AGENT'" class="view-agent">
              <div v-if="inspectedAgent" class="agent-profile-card">
                <div class="agent-profile-header">
                  <div class="agent-avatar">{{ inspectedAgent.name.charAt(0) }}</div>
                  <div class="agent-meta">
                    <h3 class="agent-name">{{ inspectedAgent.name }}</h3>
                    <span class="agent-role-pill">{{ inspectedAgent.role }} • {{ inspectedAgent.status }}</span>
                  </div>
                </div>

                <!-- FargoRate Rating Box -->
                <div class="stat-box fargo-box">
                  <div class="stat-label-group">
                    <span class="stat-label">FargoRate Rating</span>
                    <span class="tier-pill">{{ formatFargoTier(inspectedAgent.fargoRate ?? 500) }}</span>
                  </div>
                  <div class="fargo-score-display">{{ inspectedAgent.fargoRate ?? 500 }}</div>
                  <div class="fargo-subtext">APA Skill Level: {{ inspectedAgent.apaLevel ?? 5 }}</div>
                </div>

                <!-- Stamina Meter -->
                <div class="stat-box stamina-box">
                  <div class="stat-label-group">
                    <span class="stat-label"><Activity :size="14" /> Stamina Meter</span>
                    <span class="stat-value">{{ formatPercentage(inspectedAgent.stamina ?? 1) }}</span>
                  </div>
                  <div class="meter-bar-track">
                    <div
                      class="meter-bar-fill meter-bar-fill--stamina"
                      :style="{ width: `${Math.round((inspectedAgent.stamina ?? 1) * 100)}%` }"
                    ></div>
                  </div>
                  <span class="status-caption">{{ formatStaminaStatus(inspectedAgent.stamina ?? 1) }}</span>
                </div>

                <!-- Tilt Gauge -->
                <div class="stat-box tilt-box">
                  <div class="stat-label-group">
                    <span class="stat-label"><Flame :size="14" /> Psychological Tilt Gauge</span>
                    <span class="stat-value">{{ formatPercentage(inspectedAgent.tilt ?? 0) }}</span>
                  </div>
                  <div class="meter-bar-track">
                    <div
                      class="meter-bar-fill meter-bar-fill--tilt"
                      :style="{ width: `${Math.round((inspectedAgent.tilt ?? 0) * 100)}%` }"
                    ></div>
                  </div>
                  <span class="status-caption">{{ formatTiltStatus(inspectedAgent.tilt ?? 0) }}</span>
                </div>

                <!-- Shot Pace -->
                <div class="stat-row">
                  <div class="stat-tile">
                    <Clock :size="16" />
                    <span class="tile-val">{{ inspectedAgent.shotSpeedSec ?? 25 }}s</span>
                    <span class="tile-desc">Shot Deliberation</span>
                  </div>
                  <div class="stat-tile">
                    <Zap :size="16" />
                    <span class="tile-val">{{ inspectedAgent.currentTableId ? 'At Table' : 'Standby' }}</span>
                    <span class="tile-desc">Current Location</span>
                  </div>
                </div>
              </div>
              <div v-else class="inspector-empty-state">No agents currently registered in simulation.</div>
            </section>

            <!-- 2. TABLE VIEW -->
            <section v-else-if="currentTab === 'TABLE'" class="view-table">
              <div v-if="inspectedTable" class="table-details-card">
                <div class="table-card-head">
                  <h3 class="table-name">Table {{ inspectedTable.tableNumber }}</h3>
                  <span class="table-status-pill" :class="`table-status--${(inspectedTable.status ?? 'available').toLowerCase()}`">
                    {{ inspectedTable.status ?? 'AVAILABLE' }}
                  </span>
                </div>
                <div class="table-specs-row">
                  <span class="spec-tag">Dimensions: {{ inspectedTable.size }}</span>
                  <span class="spec-tag">Venue: {{ inspectedTable.venueId }}</span>
                </div>

                <!-- Cloth Wear Progress Bar -->
                <div class="stat-box">
                  <div class="stat-label-group">
                    <span class="stat-label">Cloth Degradation</span>
                    <span class="stat-value">{{ formatPercentage(inspectedTable.clothWear ?? 0) }}</span>
                  </div>
                  <div class="meter-bar-track">
                    <div
                      class="meter-bar-fill meter-bar-fill--cloth"
                      :style="{ width: `${Math.round((inspectedTable.clothWear ?? 0) * 100)}%` }"
                    ></div>
                  </div>
                  <span class="status-caption">Cloth Speed: {{ inspectedTable.clothSpeed ?? 0.95 }}</span>
                </div>

                <!-- Match In Progress -->
                <div class="match-info-card">
                  <h4 class="match-heading">Active Fixture</h4>
                  <div v-if="inspectedTable.currentMatchId" class="match-content">
                    <span class="match-id">Match ID: {{ inspectedTable.currentMatchId }}</span>
                  </div>
                  <div v-else class="match-empty">No active match currently assigned to Table {{ inspectedTable.tableNumber }}.</div>
                </div>
              </div>
              <div v-else class="inspector-empty-state">No tables currently registered in simulation.</div>
            </section>

            <!-- 3. FORMAT VIEW -->
            <section v-else-if="currentTab === 'FORMAT'" class="view-format">
              <div class="format-card">
                <div class="format-header">
                  <h3 class="format-title">{{ store.simulationFormat.toUpperCase() }}</h3>
                  <span class="format-pill">Rounds / Brackets Active</span>
                </div>

                <!-- Format Specific Render -->
                <div v-if="store.simulationFormat.includes('champs')" class="champs-scorecard-preview">
                  <h4>Champ's 8-Ball 12-Rack Match Sheet Preview</h4>
                  <div class="champs-grid">
                    <div v-for="r in 12" :key="r" class="rack-cell">
                      <span class="cell-num">R{{ r }}</span>
                      <span class="cell-pts">10 - 7</span>
                    </div>
                  </div>
                  <div class="feats-row">
                    <span class="feat-badge">🏆 ERO: 2</span>
                    <span class="feat-badge">🎯 10-0 Shutout: 1</span>
                    <span class="feat-badge">⚡ 8OB: 0</span>
                  </div>
                </div>

                <div v-else class="bracket-preview">
                  <h4>Knockout Elimination Tree Progression</h4>
                  <div class="bracket-tree-mock">
                    <div class="bracket-round">
                      <span class="round-label">Semifinals</span>
                      <div class="mock-match"><span>Match 1</span><span>W: P1</span></div>
                      <div class="mock-match"><span>Match 2</span><span>W: P3</span></div>
                    </div>
                    <div class="bracket-round">
                      <span class="round-label">Championship</span>
                      <div class="mock-match mock-match--gold"><span>Finals</span><span>P1 vs P3</span></div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <!-- 4. MONTE CARLO VIEW -->
            <section v-else-if="currentTab === 'MONTE_CARLO'" class="view-monte-carlo">
              <div v-if="mcSummary" class="mc-summary-card">
                <div class="mc-head">
                  <div class="mc-metric-pill">Runs: {{ mcSummary.successfulIterations }} / {{ mcSummary.totalIterations }}</div>
                  <div class="mc-time-pill">Wall-clock: {{ mcSummary.wallClockDurationMs }}ms</div>
                </div>

                <!-- 7-Point Distribution Table -->
                <div class="distribution-section">
                  <h4 class="section-title">Match Duration Distribution Curve (7-Point)</h4>
                  <table class="distribution-table">
                    <thead>
                      <tr><th>Min</th><th>Mean</th><th>Median</th><th>P90</th><th>P95</th><th>StdDev</th></tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.min) }}</td>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.mean) }}</td>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.median) }}</td>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.p90) }}</td>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.p95) }}</td>
                        <td>{{ formatDurationMs(mcSummary.durationCurves.matchDurationMs.stdDev) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <!-- Title Win Rates -->
                <div class="titles-section">
                  <h4 class="section-title">Player Championship Win %</h4>
                  <div class="title-bars">
                    <div v-for="(val, pid) in mcSummary.titleDistribution" :key="pid" class="title-bar-row">
                      <span class="bar-name">{{ pid }}</span>
                      <div class="bar-track">
                        <div class="bar-fill" :style="{ width: `${Math.round(val.percentage * 100)}%` }"></div>
                      </div>
                      <span class="bar-percent">{{ formatPercentage(val.percentage) }}</span>
                    </div>
                  </div>
                </div>

                <!-- Chop Frequencies -->
                <div class="chop-section">
                  <h4 class="section-title">Late-Night Chop Consensus</h4>
                  <div class="chop-stats">
                    <span class="stat-pill">Chop Rate: {{ formatPercentage(mcSummary.chopDistribution.chopFrequency) }}</span>
                    <span class="stat-pill">Total Chops: {{ mcSummary.chopDistribution.totalChops }}</span>
                    <span class="stat-pill">Avg Payout: {{ formatUsd(mcSummary.chopDistribution.averagePayoutUnderChop) }}</span>
                  </div>
                </div>
              </div>

              <!-- Empty State & Trigger -->
              <div v-else class="mc-empty-card">
                <BarChart3 :size="40" class="mc-empty-icon" />
                <h3 class="mc-empty-title">No Monte Carlo Sweep Executed</h3>
                <p class="mc-empty-desc">Run batch stochastic iterations to compute statistical title win rates, match duration curves, and purse chop allocations.</p>
                <div class="mc-trigger-actions">
                  <button type="button" class="mc-run-btn" :disabled="store.isLoading" @click="handleRunMonteCarlo(100)">
                    ⚡ Run 100 Iterations
                  </button>
                  <button type="button" class="mc-run-btn mc-run-btn--secondary" :disabled="store.isLoading" @click="handleRunMonteCarlo(1000)">
                    🚀 Run 1,000 Iterations
                  </button>
                </div>
              </div>
            </section>
          </main>

          <!-- Drawer Footer with ASTP Provenance -->
          <footer class="inspector-footer">
            <span class="astp-footer-badge">⚡ ASTP • Another Stolen Thunda Product</span>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>
