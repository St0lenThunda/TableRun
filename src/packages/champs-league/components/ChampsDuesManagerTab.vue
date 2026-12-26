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
import { useAppI18n } from '../../../i18n';
import { useChampsDuesStore } from '../stores/champsDuesStore';
import ChampsDuesEntryForm from './ChampsDuesEntryForm.vue';
import ChampsDuesHistoryTable from './ChampsDuesHistoryTable.vue';
import { DollarSign, AlertCircle, Receipt, Sparkles } from 'lucide-vue-next';

const { t } = useAppI18n();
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
          <span class="metric-label">{{ t('league.champs.dues.totalCashOnHand') }}</span>
          <DollarSign class="w-4 h-4 text-emerald-400" />
        </div>
        <div class="metric-value font-mono text-emerald-300">
          ${{ duesStore.divisionSummary.totalCollected.toFixed(2) }}
        </div>
        <span class="metric-sub">{{ t('league.champs.dues.startPlusMatch') }}</span>
      </div>

      <div class="metric-card prepaid-card">
        <div class="metric-top">
          <span class="metric-label">{{ t('league.champs.dues.divisionPrizePot') }}</span>
          <Sparkles class="w-4 h-4 text-sky-400" />
        </div>
        <div class="metric-value font-mono text-sky-300">
          ${{ duesStore.divisionSummary.divisionPotTotal.toFixed(2) }}
        </div>
        <span class="metric-sub">{{ t('league.champs.dues.afterTableFees') }}</span>
      </div>

      <div class="metric-card owing-card">
        <div class="metric-top">
          <span class="metric-label">{{ t('league.champs.dues.totalInArrears') }}</span>
          <AlertCircle class="w-4 h-4 text-amber-400" />
        </div>
        <div
          class="metric-value font-mono"
          :class="duesStore.divisionSummary.totalOwed > 0 ? 'text-amber-400' : 'text-slate-400'"
        >
          ${{ duesStore.divisionSummary.totalOwed.toFixed(2) }}
        </div>
        <span class="metric-sub">{{ duesStore.divisionSummary.totalOwed === 0 ? t('league.champs.dues.allTeamsPaid') : t('league.champs.dues.unpaidCashDues') }}</span>
      </div>

      <div class="metric-card rate-card">
        <div class="metric-top">
          <span class="metric-label">{{ t('league.champs.dues.weeklyEnvelope') }}</span>
          <Receipt class="w-4 h-4 text-slate-400" />
        </div>
        <div class="metric-value font-mono text-white">
          ${{ duesStore.weeklyTeamRate.toFixed(2) }}
        </div>
        <span class="metric-sub">{{ t('league.champs.dues.weeklyFormula') }}</span>
      </div>
    </div>

    <!-- Official Fee Schedule Strip -->
    <div class="fee-schedule-strip">
      <div class="strip-item">
        <span class="strip-label">{{ t('league.champs.dues.leagueStartLabel') }}</span>
        <span class="strip-value font-mono text-amber-300">{{ t('league.champs.dues.leagueStartVal') }}</span>
      </div>
      <div class="strip-dot">·</div>
      <div class="strip-item">
        <span class="strip-label">{{ t('league.champs.dues.subFirstLabel') }}</span>
        <span class="strip-value font-mono text-sky-300">{{ t('league.champs.dues.subFirstVal') }}</span>
      </div>
      <div class="strip-dot">·</div>
      <div class="strip-item">
        <span class="strip-label">{{ t('league.champs.dues.playerNightLabel') }}</span>
        <span class="strip-value font-mono text-emerald-300">{{ t('league.champs.dues.playerNightVal') }}</span>
      </div>
      <div class="strip-dot">·</div>
      <div class="strip-item">
        <span class="strip-label">{{ t('league.champs.dues.tableFeeLabel') }}</span>
        <span class="strip-value font-mono text-slate-300">{{ t('league.champs.dues.tableFeeVal') }}</span>
      </div>
      <div class="strip-dot">·</div>
      <div class="strip-item">
        <span class="strip-label">{{ t('league.champs.dues.weeklyEnvLabel') }}</span>
        <span class="strip-value font-mono font-bold text-white">{{ t('league.champs.dues.weeklyEnvVal') }}</span>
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
            <span>{{ t('league.champs.dues.ledgerTitle', { week: duesStore.currentWeek }) }}</span>
          </h4>
          <span class="text-xs text-emerald-400 font-semibold bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-500/20">
            {{ t('league.champs.dues.allCashBadge') }}
          </span>
        </div>

        <div class="table-scroll-wrapper">
          <table class="dues-table">
            <thead>
              <tr>
                <th>{{ t('league.champs.dues.colTeam') }}</th>
                <th class="text-right">{{ t('league.champs.dues.colExpected') }}</th>
                <th class="text-right">{{ t('league.champs.dues.colCollected') }}</th>
                <th class="text-right">{{ t('league.champs.dues.colOwesCredit') }}</th>
                <th class="text-center">{{ t('league.champs.dues.colAction') }}</th>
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
                    {{ acc.status === 'OWING' ? t('league.champs.dues.statusOwing') : acc.status === 'PREPAID' ? t('league.champs.dues.statusPrepaid') : t('league.champs.dues.statusPaid') }}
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
                    :title="t('league.champs.dues.quickPayTitle')"
                    @click="handleQuickPay(acc.teamNumber)"
                  >
                    {{ t('league.champs.dues.quickPayBtn') }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="ledger-footnote">
          {{ t('league.champs.dues.ledgerFootnote', { week: duesStore.currentWeek }) }}
        </div>
      </div>
    </div>

    <!-- SUB-COMPONENT 2: Payment History & Audit Log -->
    <ChampsDuesHistoryTable />
  </div>
</template>

<style scoped src="./champsDuesManagerTab.css"></style>
