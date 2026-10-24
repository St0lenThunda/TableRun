<script setup lang="ts">
/**
 * @file ChampsDuesManagerTab.vue
 * @description League Dues Accounting & Entry Interface for Champ's 8-Ball League.
 * Integrates metrics, team and player dues entry, division ledger accounts, and audit history.
 *
 * Anti-God Component Rule: Decomposed into specialized sub-components:
 * - ChampsDuesEntryForm.vue (Team/Player dues entry with presets and payment channels)
 * - ChampsDuesHistoryTable.vue (Payment history, audit logs, and voiding)
 */

import { ref } from 'vue';
import { useChampsDuesStore } from '../stores/champsDuesStore';
import ChampsDuesEntryForm from './ChampsDuesEntryForm.vue';
import ChampsDuesHistoryTable from './ChampsDuesHistoryTable.vue';
import {
  DollarSign,
  AlertCircle,
  Receipt,
  Sparkles,
} from 'lucide-vue-next';

const duesStore = useChampsDuesStore();
const entryFormRef = ref<InstanceType<typeof ChampsDuesEntryForm> | null>(null);

/**
 * Load team into payment form directly from the ledger table.
 */
function handleQuickPay(teamNum: number): void {
  entryFormRef.value?.selectTeam(teamNum);
}
</script>

<template>
  <div class="dues-tab">
    <!-- Financial Metric Cards -->
    <div class="metrics-grid">
      <div class="metric-card collected-card">
        <div class="metric-top">
          <span class="metric-label">Total Cash on Hand</span>
          <DollarSign class="w-4 h-4 text-emerald-400" />
        </div>
        <div class="metric-value font-mono text-emerald-300">
          ${{ duesStore.divisionSummary.totalCollected.toFixed(2) }}
        </div>
        <span class="metric-sub">Start ($825) + Match Dues ($980)</span>
      </div>

      <div class="metric-card prepaid-card">
        <div class="metric-top">
          <span class="metric-label">Division Prize Pot</span>
          <Sparkles class="w-4 h-4 text-sky-400" />
        </div>
        <div class="metric-value font-mono text-sky-300">
          ${{ duesStore.divisionSummary.divisionPotTotal.toFixed(2) }}
        </div>
        <span class="metric-sub">After $245 Venue Table Fees</span>
      </div>

      <div class="metric-card owing-card">
        <div class="metric-top">
          <span class="metric-label">Total In Arrears</span>
          <AlertCircle class="w-4 h-4 text-amber-400" />
        </div>
        <div
          class="metric-value font-mono"
          :class="duesStore.divisionSummary.totalOwed > 0 ? 'text-amber-400' : 'text-slate-400'"
        >
          ${{ duesStore.divisionSummary.totalOwed.toFixed(2) }}
        </div>
        <span class="metric-sub">{{ duesStore.divisionSummary.totalOwed === 0 ? 'All 7 Teams Paid in Full' : 'Unpaid Cash Dues' }}</span>
      </div>

      <div class="metric-card rate-card">
        <div class="metric-top">
          <span class="metric-label">Weekly Envelope</span>
          <Receipt class="w-4 h-4 text-slate-400" />
        </div>
        <div class="metric-value font-mono text-white">
          ${{ duesStore.weeklyTeamRate.toFixed(2) }}
        </div>
        <span class="metric-sub">$15 Players (3x$5) + $5 Table</span>
      </div>
    </div>

    <!-- Official Fee Schedule Strip -->
    <div class="fee-schedule-strip">
      <div class="strip-item">
        <span class="strip-label">League Start:</span>
        <span class="strip-value font-mono text-amber-300">$35.00 / regular</span>
      </div>
      <div class="strip-dot">·</div>
      <div class="strip-item">
        <span class="strip-label">Sub 1st Play:</span>
        <span class="strip-value font-mono text-sky-300">$10.00 (not $35)</span>
      </div>
      <div class="strip-dot">·</div>
      <div class="strip-item">
        <span class="strip-label">Player Night:</span>
        <span class="strip-value font-mono text-emerald-300">$5.00 ($15 / team)</span>
      </div>
      <div class="strip-dot">·</div>
      <div class="strip-item">
        <span class="strip-label">Table Fee:</span>
        <span class="strip-value font-mono text-slate-300">$5.00 / match</span>
      </div>
      <div class="strip-dot">·</div>
      <div class="strip-item">
        <span class="strip-label">Weekly Envelope:</span>
        <span class="strip-value font-mono font-bold text-white">$20.00 total</span>
      </div>
    </div>

    <!-- Payment Entry & Ledger Grid -->
    <div class="dues-layout">
      <!-- SUB-COMPONENT 1: Record Dues Payment Form -->
      <ChampsDuesEntryForm ref="entryFormRef" />

      <!-- TABLE: Division Team Ledger -->
      <div class="ledger-table-card">
        <div class="ledger-header">
          <h4 class="form-title">
            <Receipt class="w-4 h-4 text-sky-400" />
            <span>Division Team Dues Accounts (Week {{ duesStore.currentWeek }})</span>
          </h4>
          <span class="text-xs text-emerald-400 font-semibold bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-500/20">
            💵 All Cash League
          </span>
        </div>

        <div class="table-scroll-wrapper">
          <table class="dues-table">
            <thead>
              <tr>
                <th>Team</th>
                <th class="text-right">Expected</th>
                <th class="text-right">Collected</th>
                <th class="text-right">Owes / Credit</th>
                <th class="text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="acc in duesStore.teamAccounts"
                :key="acc.teamNumber"
                :class="{ 'owing-row': acc.status === 'OWING', 'prepaid-row': acc.status === 'PREPAID' }"
              >
                <td class="team-col font-semibold">
                  <div class="text-white text-xs">#{{ acc.teamNumber }} {{ acc.teamName }}</div>
                  <span
                    class="status-pill"
                    :class="acc.status.toLowerCase()"
                  >
                    {{ acc.status }}
                  </span>
                </td>
                <td class="text-right font-mono text-slate-300 text-xs">
                  ${{ acc.expectedTotal.toFixed(2) }}
                </td>
                <td class="text-right font-mono text-emerald-300 text-xs font-bold">
                  ${{ acc.collectedTotal.toFixed(2) }}
                </td>
                <td class="text-right font-mono text-xs font-bold">
                  <span
                    v-if="acc.balanceOwed > 0"
                    class="text-amber-400"
                  >
                    ${{ acc.balanceOwed.toFixed(2) }}
                  </span>
                  <span
                    v-else-if="acc.balanceOwed < 0"
                    class="text-sky-400"
                  >
                    -${{ Math.abs(acc.balanceOwed).toFixed(2) }}*
                  </span>
                  <span
                    v-else
                    class="text-slate-400"
                  >
                    $0.00
                  </span>
                </td>
                <td class="text-center">
                  <button
                    type="button"
                    class="quick-pay-btn"
                    title="Pay dues for this team"
                    @click="handleQuickPay(acc.teamNumber)"
                  >
                    + Pay
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="ledger-footnote">
          * Negative balance indicates prepaid credit. Expected total calculated through current Week {{ duesStore.currentWeek }}.
        </div>
      </div>
    </div>

    <!-- SUB-COMPONENT 2: Payment History & Audit Log -->
    <ChampsDuesHistoryTable />
  </div>
</template>

<style scoped>
.dues-tab {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 0.65rem;
}

.metric-card {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.metric-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.metric-label {
  font-size: 0.65rem;
  font-weight: 800;
  text-transform: uppercase;
  color: #94a3b8;
  letter-spacing: 0.05em;
}

.metric-value {
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.1;
}

.metric-sub {
  font-size: 0.65rem;
  color: #64748b;
}

.fee-schedule-strip {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  padding: 0.45rem 0.85rem;
  font-size: 0.72rem;
}

.strip-item {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.strip-label {
  color: #94a3b8;
  font-weight: 700;
  text-transform: uppercase;
  font-size: 0.65rem;
}

.strip-dot {
  color: #475569;
  font-weight: 800;
}

.dues-layout {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 1rem;
}

.ledger-table-card {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.ledger-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  padding-bottom: 0.5rem;
}

.form-title {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  font-weight: 800;
  color: #f1f5f9;
  margin: 0;
}

.table-scroll-wrapper {
  overflow-x: auto;
}

.dues-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.75rem;
}

.dues-table th {
  background: rgba(30, 41, 59, 0.9);
  color: #94a3b8;
  font-size: 0.65rem;
  font-weight: 800;
  text-transform: uppercase;
  padding: 0.45rem 0.6rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  text-align: left;
}

.dues-table td {
  padding: 0.45rem 0.6rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.status-pill {
  font-size: 0.55rem;
  font-weight: 900;
  padding: 0.05rem 0.3rem;
  border-radius: 3px;
  text-transform: uppercase;
}

.status-pill.paid {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
}

.status-pill.owing {
  background: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
}

.status-pill.prepaid {
  background: rgba(56, 189, 248, 0.2);
  color: #38bdf8;
}

.quick-pay-btn {
  background: rgba(56, 189, 248, 0.15);
  border: 1px solid rgba(56, 189, 248, 0.3);
  color: #38bdf8;
  font-size: 0.65rem;
  font-weight: 800;
  padding: 0.15rem 0.45rem;
  border-radius: 3px;
  cursor: pointer;
}

.quick-pay-btn:hover {
  background: #0284c7;
  color: #fff;
}

.ledger-footnote {
  font-size: 0.65rem;
  color: #64748b;
  font-style: italic;
  margin-top: 0.25rem;
}
</style>
