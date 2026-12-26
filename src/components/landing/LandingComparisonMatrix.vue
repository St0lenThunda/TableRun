<script setup lang="ts">
/**
 * @file LandingComparisonMatrix.vue
 * @description Head-to-head Competitive Comparison Matrix comparing TableRun against
 * the most popular alternatives in pool halls and sports bars (Challonge, DigitalPool,
 * and Paper Wall Charts).
 *
 * Implements the `responsive-table` modern web guidance pattern:
 * - Semantic `<table>`, `<caption>`, `<thead>`, `<tbody>`, and `<th scope="col|row">`
 * - Focusable scroll wrapper (`tabindex="0" role="region" aria-labelledby="..."`)
 * - Container query (`container-type: inline-size`) transforming to stacked cards on
 *   narrow viewports (`@container (width < 760px)`) with injected `::before` labels.
 */

import { computed } from 'vue'
import { CheckCircle2, AlertTriangle, XCircle, Sparkles } from 'lucide-vue-next'
import { LANDING_COMPARISON_ROWS, type ComparisonCellStatus } from '../../data/landingFeatures'
import { useAppI18n } from '../../i18n'
import { localizeComparisonRow } from './landingI18n'

const { t } = useAppI18n()

const localizedRows = computed(() =>
  LANDING_COMPARISON_ROWS.map((row) => localizeComparisonRow(row, t))
)

const tableStyleVars = computed(() => ({
  '--label-2': JSON.stringify(t('landing.compare.brand')),
  '--label-3': JSON.stringify(t('landing.compare.challonge')),
  '--label-4': JSON.stringify(t('landing.compare.digitalPool')),
  '--label-5': JSON.stringify(t('landing.compare.paperCharts')),
}))

const STATUS_ICON_MAP: Record<ComparisonCellStatus, any> = {
  win: CheckCircle2,
  partial: AlertTriangle,
  miss: XCircle,
}
</script>

<template>
  <section id="compare" class="comparison-section">
    <div class="section-header">
      <div class="section-tag">{{ t('landing.compare.tag') }}</div>
      <h2 class="section-title">{{ t('landing.compare.title') }}</h2>
      <p class="section-desc">
        {{ t('landing.compare.desc') }}
      </p>
    </div>

    <!-- Accessible Scroll & Container Query Region -->
    <div
      tabindex="0"
      role="region"
      aria-labelledby="comparison-table-caption"
      class="comparison-table-wrapper"
    >
      <table class="comparison-table" :style="tableStyleVars">
        <caption id="comparison-table-caption" class="sr-only">
          {{ t('landing.compare.caption') }}
        </caption>
        <thead>
          <tr>
            <th scope="col" class="col-feature">{{ t('landing.compare.colCapability') }}</th>
            <th scope="col" class="col-tablerun">
              <div class="th-brand">
                <Sparkles :size="14" class="brand-sparkle" aria-hidden="true" />
                <span>{{ t('landing.compare.brand') }}</span>
                <span class="th-pill">{{ t('landing.compare.brandPill') }}</span>
              </div>
            </th>
            <th scope="col" class="col-competitor">{{ t('landing.compare.challonge') }}</th>
            <th scope="col" class="col-competitor">{{ t('landing.compare.digitalPool') }}</th>
            <th scope="col" class="col-competitor">{{ t('landing.compare.paperCharts') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in localizedRows" :key="row.id">
            <th scope="row" class="row-feature-th">
              <span class="row-category-tag">{{ row.categoryTag }}</span>
              <span class="row-feature-name">{{ row.feature }}</span>
            </th>

            <!-- TableRun (Highlighted Column) -->
            <td class="cell-tablerun" :class="`status-${row.tableRun.status}`">
              <div class="cell-content">
                <div class="cell-headline-row">
                  <component
                    :is="STATUS_ICON_MAP[row.tableRun.status]"
                    :size="15"
                    class="status-icon"
                    aria-hidden="true"
                  />
                  <strong class="cell-headline">{{ row.tableRun.headline }}</strong>
                </div>
                <span class="cell-detail">{{ row.tableRun.detail }}</span>
              </div>
            </td>

            <!-- Challonge -->
            <td class="cell-competitor" :class="`status-${row.challonge.status}`">
              <div class="cell-content">
                <div class="cell-headline-row">
                  <component
                    :is="STATUS_ICON_MAP[row.challonge.status]"
                    :size="14"
                    class="status-icon"
                    aria-hidden="true"
                  />
                  <strong class="cell-headline">{{ row.challonge.headline }}</strong>
                </div>
                <span class="cell-detail">{{ row.challonge.detail }}</span>
              </div>
            </td>

            <!-- DigitalPool -->
            <td class="cell-competitor" :class="`status-${row.digitalPool.status}`">
              <div class="cell-content">
                <div class="cell-headline-row">
                  <component
                    :is="STATUS_ICON_MAP[row.digitalPool.status]"
                    :size="14"
                    class="status-icon"
                    aria-hidden="true"
                  />
                  <strong class="cell-headline">{{ row.digitalPool.headline }}</strong>
                </div>
                <span class="cell-detail">{{ row.digitalPool.detail }}</span>
              </div>
            </td>

            <!-- Paper Wall Charts -->
            <td class="cell-competitor" :class="`status-${row.paperCharts.status}`">
              <div class="cell-content">
                <div class="cell-headline-row">
                  <component
                    :is="STATUS_ICON_MAP[row.paperCharts.status]"
                    :size="14"
                    class="status-icon"
                    aria-hidden="true"
                  />
                  <strong class="cell-headline">{{ row.paperCharts.headline }}</strong>
                </div>
                <span class="cell-detail">{{ row.paperCharts.detail }}</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.comparison-section {
  max-width: 1140px;
  margin: 0 auto;
  padding: 24px 24px 56px;
}

.section-header {
  text-align: center;
  max-width: 720px;
  margin: 0 auto 28px;
}

.section-tag {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
  color: #38bdf8;
  margin-bottom: 8px;
}

.section-title {
  font-size: clamp(24px, 3.5vw, 36px);
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: -0.6px;
  margin: 0 0 12px;
}

.section-desc {
  font-size: 15px;
  line-height: 1.6;
  color: #cbd5e1;
  margin: 0;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.comparison-table-wrapper {
  overflow: auto;
  max-inline-size: 100%;
  container-type: inline-size;
  border-radius: 18px;
  background: rgba(9, 13, 22, 0.9);
  border: 1px solid rgba(56, 189, 248, 0.28);
  box-shadow: 0 20px 48px -12px rgba(0, 0, 0, 0.8), 0 0 28px rgba(6, 182, 212, 0.1);
  backdrop-filter: blur(18px);
}

.comparison-table-wrapper:focus-visible {
  outline: 2px solid #38bdf8;
  outline-offset: 2px;
}

.comparison-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  text-align: left;
  --label-2: "TableRun";
  --label-3: "Challonge";
  --label-4: "DigitalPool";
  --label-5: "Paper Wall Charts";
}

/* Sticky Column Headers */
thead {
  position: sticky;
  inset-block-start: 0;
  z-index: 3;
}

thead th {
  padding: 16px 18px;
  font-size: 13px;
  font-weight: 800;
  color: #e2e8f0;
  background: #070b14;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  white-space: nowrap;
}

.col-tablerun {
  background: linear-gradient(180deg, rgba(6, 182, 212, 0.22), rgba(15, 23, 42, 0.98));
  border-inline: 1px solid rgba(56, 189, 248, 0.35);
  color: #ffffff;
}

.th-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.brand-sparkle {
  color: #38bdf8;
}

.th-pill {
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.7px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.45);
  color: #34d399;
}

/* Sticky Row Headers */
tbody th.row-feature-th {
  position: sticky;
  inset-inline-start: 0;
  z-index: 2;
  background: #0b111e;
  padding: 16px 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  border-inline-end: 1px solid rgba(255, 255, 255, 0.08);
  min-width: 210px;
}

.row-category-tag {
  display: block;
  font-family: var(--mono);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.8px;
  color: #38bdf8;
  margin-bottom: 4px;
}

.row-feature-name {
  display: block;
  font-size: 13.5px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.35;
}

tbody td {
  padding: 15px 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  vertical-align: top;
  min-width: 205px;
}

.cell-tablerun {
  background: rgba(6, 182, 212, 0.07);
  border-inline: 1px solid rgba(56, 189, 248, 0.25);
}

.cell-content {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.cell-headline-row {
  display: flex;
  align-items: center;
  gap: 7px;
}

.cell-headline {
  font-size: 13px;
  font-weight: 800;
  color: #f8fafc;
}

.cell-detail {
  font-size: 12px;
  line-height: 1.45;
  color: #cbd5e1;
}

.status-win .status-icon { color: #34d399; flex-shrink: 0; }
.status-win .cell-headline { color: #6ee7b7; }

.status-partial .status-icon { color: #fbbf24; flex-shrink: 0; }
.status-partial .cell-headline { color: #fde68a; }

.status-miss .status-icon { color: #f87171; flex-shrink: 0; }
.status-miss .cell-headline { color: #fca5a5; }

/* Container Query: Stacked Cards on Narrow Viewports (< 760px) */
@container (width < 760px) {
  .comparison-table,
  .comparison-table thead,
  .comparison-table tbody,
  .comparison-table tr,
  .comparison-table th,
  .comparison-table td {
    display: block;
    min-width: 0;
  }

  .comparison-table thead {
    display: none;
  }

  .comparison-table tbody tr {
    margin: 12px;
    border-radius: 14px;
    border: 1px solid rgba(56, 189, 248, 0.28);
    overflow: hidden;
    background: rgba(15, 23, 42, 0.85);
  }

  .comparison-table tbody th.row-feature-th {
    position: sticky;
    inset-block-start: 0;
    z-index: 2;
    background: #070c18;
    border-inline-end: none;
    border-bottom: 1px solid rgba(56, 189, 248, 0.25);
  }

  .comparison-table tbody td {
    border-inline: none;
    padding: 12px 16px;
  }

  .comparison-table tbody td::before {
    display: inline-block;
    font-family: var(--mono);
    font-size: 10.5px;
    font-weight: 900;
    letter-spacing: 0.7px;
    text-transform: uppercase;
    margin-bottom: 6px;
    padding: 2px 8px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.08);
    color: #e2e8f0;
  }

  .comparison-table tbody td:nth-child(2)::before {
    content: var(--label-2);
    background: rgba(6, 182, 212, 0.22);
    color: #38bdf8;
    border: 1px solid rgba(56, 189, 248, 0.4);
  }

  .comparison-table tbody td:nth-child(3)::before {
    content: var(--label-3);
  }

  .comparison-table tbody td:nth-child(4)::before {
    content: var(--label-4);
  }

  .comparison-table tbody td:nth-child(5)::before {
    content: var(--label-5);
  }
}
</style>

