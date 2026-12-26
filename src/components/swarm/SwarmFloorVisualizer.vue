<script setup lang="ts">
/**
 * @file SwarmFloorVisualizer.vue
 * @description 2D pool hall overhead floorplan rendering physical tables across
 * the active venue fleet for TableRun Autonomous Swarm Simulation.
 *
 * Poolside Touch Ergonomics & Visual Features:
 * 1. 2D pool table overhead geometry with outer rails, 6 pocket cutouts, and status felt
 * 2. Visual table sizing footprints (7ft Bar Box, 8ft Pro, 9ft Tournament, 10ft Big Foot)
 * 3. Dynamic operational status coloring (AVAILABLE, IN_MATCH, WARMUP, RESERVED, MAINTENANCE)
 * 4. Cloth wear degradation progress bar (0-100%) and cloth speed index
 * 5. Live match score, active competitor cards, and shot clock countdown bar
 * 6. Venue ambiance HUD: Dynamic room capacity gauge and 45-85 dB acoustic meter
 * 7. 1-tap table selection to inspect active table/match (targets >= 44x44px)
 *
 * Adheres strictly to:
 * - Anti-God Component Rule (< 400 lines with externalized companion CSS)
 * - Pure Engine Architecture (Zero Component Math, UI purely presentational)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit contracts, strict types)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed } from 'vue';
import { useSwarmStore } from '../../stores/swarmStore';
import type { TableStatus } from '../../engine/swarm/core/types';
import { hapticKeyTap } from '../../utils/hapticFeedback';
import { useAppI18n } from '../../i18n';
import { formatTableSize } from './swarmFormatting';
import {
  Users, Volume2, Zap, Timer, CheckCircle, Radio, Activity, Bookmark, Wrench, Maximize2, AlertTriangle,
} from 'lucide-vue-next';
import './swarmFloorVisualizer.css';

/** Component Props */
const props = withDefaults(
  defineProps<{
    /** Selected table ID for two-way synchronization */
    modelValue?: string | null;
    /** Optional active venue filter ID for multi-venue setups */
    activeVenueId?: string | null;
  }>(),
  { modelValue: null, activeVenueId: null }
);

/** Component Emits */
const emit = defineEmits<{
  (e: 'update:modelValue', tableId: string | null): void;
  (e: 'select-table', tableId: string): void;
  (e: 'inspect-table', tableId: string): void;
}>();

const { t } = useAppI18n();
const swarmStore = useSwarmStore();

/** Selected venue tab filter for multi-venue halls */
const selectedVenueId = ref<string | null>(props.activeVenueId);

/** All venues in the active simulation fleet */
const venueFleet = computed(() => swarmStore.venueFleet);

/** Currently selected venue object */
const currentVenue = computed(() => {
  if (selectedVenueId.value) {
    return venueFleet.value.find((v) => v.id === selectedVenueId.value) ?? venueFleet.value[0] ?? null;
  }
  return venueFleet.value[0] ?? null;
});

/** Tables displayed on the floorplan, filtered by current venue */
const displayedTables = computed(() => {
  const all = swarmStore.activeTables;
  if (!currentVenue.value) return all;
  return all.filter((t) => t.venueId === currentVenue.value?.id);
});

/** Capacity occupancy percentage */
const capacityPercent = computed<number>(() => {
  if (!currentVenue.value || currentVenue.value.capacity <= 0) return 0;
  return Math.min(100, Math.round((currentVenue.value.currentOccupancy / currentVenue.value.capacity) * 100));
});

/** Qualitative acoustic level descriptor (45 to 85+ dB) */
const acousticDescriptor = computed<{ label: string; class: string }>(() => {
  const db = currentVenue.value?.ambientNoiseDb ?? 45;
  if (db < 55) return { label: t('swarm.floor.acousticQuiet'), class: 'acoustic-quiet' };
  if (db < 70) return { label: t('swarm.floor.acousticModerate'), class: 'acoustic-moderate' };
  if (db < 80) return { label: t('swarm.floor.acousticBoisterous'), class: 'acoustic-boisterous' };
  return { label: t('swarm.floor.acousticRoaring'), class: 'acoustic-roaring' };
});

/** Number of lit bars in the 5-segment VU meter */
const litAcousticBars = computed<number>(() => {
  const db = currentVenue.value?.ambientNoiseDb ?? 45;
  if (db <= 48) return 1;
  if (db <= 58) return 2;
  if (db <= 68) return 3;
  if (db <= 78) return 4;
  return 5;
});

/** Returns active players located at a specific table */
function getPlayersAtTable(tableId: string) {
  return swarmStore.activeAgents.filter((a) => a.currentTableId === tableId);
}

/** Translates normalized table operational status label */
function formatStatusLabel(status?: TableStatus): string {
  switch (getTableStatus(status)) {
    case 'IN_MATCH': return t('swarm.floor.status.inMatch');
    case 'WARMUP': return t('swarm.floor.status.warmup');
    case 'RESERVED': return t('swarm.floor.status.reserved');
    case 'MAINTENANCE': return t('swarm.floor.status.maintenance');
    default: return t('swarm.floor.status.available');
  }
}

/** Converts decimal cloth wear to an integer percentage (0 to 100) */
function getClothWearPercent(wear?: number): number {
  if (wear === undefined) return 100;
  return Math.max(0, Math.min(100, Math.round(wear * 100)));
}

/** Derives qualitative cloth wear health level for styling */
function getClothHealthClass(wear?: number): string {
  const pct = getClothWearPercent(wear);
  if (pct >= 60) return 'cloth-healthy';
  if (pct >= 30) return 'cloth-warning';
  return 'cloth-critical';
}

/** Resolves normalized table operational status with safe fallback */
function getTableStatus(status?: TableStatus): TableStatus {
  return status ?? 'AVAILABLE';
}

/** Handles 1-tap table selection */
function handleSelectTable(tableId: string): void {
  hapticKeyTap();
  emit('update:modelValue', tableId);
  emit('select-table', tableId);
}

/** Handles drill-down inspection trigger */
function handleInspectTable(tableId: string): void {
  hapticKeyTap();
  emit('inspect-table', tableId);
}
</script>

<template>
  <section class="swarm-floor-visualizer" :aria-label="t('swarm.floor.sectionAria')">
    <!-- 1. Header with Brand Badge & Simulation Clock -->
    <header class="floor-header">
      <div class="floor-title-group">
        <h2 class="floor-title">{{ t('swarm.floor.title') }}</h2>
        <div class="astp-badge" :title="t('swarm.deck.astpTitle')">
          <Zap :size="12" class="astp-bolt" aria-hidden="true" />
          <span class="astp-code">{{ t('swarm.deck.astpCode') }}</span>
          <span class="astp-divider" aria-hidden="true">•</span>
          <span class="astp-label">{{ t('swarm.deck.astpLabel') }}</span>
        </div>
      </div>

      <div class="floor-clock-chip">
        <span class="clock-label">{{ t('swarm.floor.virtualClock') }}</span>
        <span class="clock-value">{{ swarmStore.formattedVirtualClock }}</span>
      </div>
    </header>

    <!-- 2. Multi-Venue Navigation Tabs (if fleet has > 1 venue) -->
    <nav v-if="venueFleet.length > 1" class="venue-tabs-bar" :aria-label="t('swarm.floor.venueTabsAria')">
      <button
        v-for="venue in venueFleet"
        :key="venue.id"
        type="button"
        class="venue-tab-btn"
        :class="{ 'is-active': (currentVenue?.id ?? '') === venue.id }"
        @click="selectedVenueId = venue.id"
      >
        <span class="venue-tab-name">{{ venue.name }}</span>
        <span class="venue-tab-count">{{ t('swarm.floor.tablesCount', { count: venue.tableCount }) }}</span>
      </button>
    </nav>

    <!-- 3. Venue Ambiance HUD -->
    <div v-if="currentVenue" class="ambiance-hud-grid">
      <!-- Dynamic Room Capacity Gauge -->
      <div class="hud-card capacity-gauge-card">
        <div class="hud-card-header">
          <div class="hud-icon-wrap text-cyan"><Users :size="16" aria-hidden="true" /></div>
          <span class="hud-label">{{ t('swarm.floor.roomCapacity') }}</span>
        </div>
        <div class="hud-metric-row">
          <span class="hud-main-val">{{ currentVenue.currentOccupancy }} / {{ currentVenue.capacity }}</span>
          <span class="hud-percent-pill" :class="{ 'is-full': capacityPercent >= 90 }">{{ capacityPercent }}%</span>
        </div>
        <div class="hud-meter-track" role="progressbar" :aria-valuenow="capacityPercent" aria-valuemin="0" aria-valuemax="100">
          <div class="hud-meter-fill capacity-fill" :style="{ width: `${capacityPercent}%` }"></div>
        </div>
      </div>

      <!-- Ambient Acoustic Meter (45 to 85+ dB) -->
      <div class="hud-card acoustic-meter-card">
        <div class="hud-card-header">
          <div class="hud-icon-wrap text-amber"><Volume2 :size="16" aria-hidden="true" /></div>
          <span class="hud-label">{{ t('swarm.floor.ambientAcoustics') }}</span>
        </div>
        <div class="hud-metric-row">
          <span class="hud-main-val">{{ t('swarm.floor.dbUnit', { db: currentVenue.ambientNoiseDb }) }}</span>
          <span class="hud-status-pill" :class="acousticDescriptor.class">{{ acousticDescriptor.label }}</span>
        </div>
        <!-- 5-Segment LED VU Meter -->
        <div class="vu-meter-bar" :aria-label="t('swarm.floor.vuMeterAria')">
          <span
            v-for="bar in 5"
            :key="bar"
            class="vu-segment"
            :class="{ 'is-lit': bar <= litAcousticBars, [`vu-level-${bar}`]: true }"
          ></span>
        </div>
      </div>
    </div>

    <!-- 4. 2D Overhead Floorplan Grid -->
    <div class="floorplan-container">
      <div v-if="displayedTables.length === 0" class="floor-empty-state">
        <AlertTriangle :size="32" class="text-amber" />
        <p class="empty-text">{{ t('swarm.floor.emptyFleet') }}</p>
      </div>

      <div v-else class="floorplan-grid" role="grid" :aria-label="t('swarm.floor.gridAria')">
        <!-- Physical Overhead Table Card -->
        <article
          v-for="table in displayedTables"
          :key="table.id"
          class="pool-table-card"
          :class="[
            `table-size--${table.size}`,
            `table-status--${getTableStatus(table.status).toLowerCase().replace('_', '-')}`,
            { 'is-selected': props.modelValue === table.id }
          ]"
          role="button"
          tabindex="0"
          :aria-label="t('swarm.floor.tableCardAria', { number: table.tableNumber, size: formatTableSize(table.size, t), status: formatStatusLabel(table.status) })"
          @click="handleSelectTable(table.id)"
          @keydown.enter.prevent="handleSelectTable(table.id)"
          @keydown.space.prevent="handleSelectTable(table.id)"
        >
          <!-- 2D Table Geometry & Felt Surface -->
          <div class="table-outer-frame">
            <!-- 6 Cutout Pockets -->
            <div v-for="pos in ['tl', 'tc', 'tr', 'bl', 'bc', 'br']" :key="pos" :class="`pocket pocket-${pos}`" aria-hidden="true"></div>

            <!-- Felt Surface -->
            <div class="table-felt">
              <div class="felt-markings" aria-hidden="true">
                <div class="head-string"></div>
                <div class="foot-spot"></div>
              </div>

              <!-- Overhead Table Identity -->
              <div class="table-identity-bar">
                <span class="table-number-badge">#{{ table.tableNumber }}</span>
                <span class="table-size-tag">{{ formatTableSize(table.size, t) }}</span>
                <span class="table-status-pill" :class="`pill-${getTableStatus(table.status).toLowerCase().replace('_', '-')}`">
                  <Radio v-if="table.status === 'IN_MATCH'" :size="10" class="pulse-icon" />
                  <CheckCircle v-else-if="table.status === 'AVAILABLE'" :size="10" />
                  <Activity v-else-if="table.status === 'WARMUP'" :size="10" />
                  <Bookmark v-else-if="table.status === 'RESERVED'" :size="10" />
                  <Wrench v-else-if="table.status === 'MAINTENANCE'" :size="10" />
                  <span>{{ formatStatusLabel(table.status) }}</span>
                </span>
              </div>

              <!-- Live Match & Players Overlay -->
              <div class="table-match-overlay">
                <!-- SCENARIO A: Table IN_MATCH -->
                <div v-if="table.status === 'IN_MATCH'" class="match-active-slot">
                  <div class="match-competitors-row">
                    <span class="player-name-chip">{{ table.player1Name ?? getPlayersAtTable(table.id)[0]?.name ?? t('swarm.floor.player1Fallback') }}</span>
                    <span class="match-score-pill">{{ table.score1 ?? 0 }} - {{ table.score2 ?? 0 }}</span>
                    <span class="player-name-chip">{{ table.player2Name ?? getPlayersAtTable(table.id)[1]?.name ?? t('swarm.floor.player2Fallback') }}</span>
                  </div>

                  <!-- Shot Clock Countdown Bar -->
                  <div class="shot-clock-strip">
                    <div class="shot-clock-label-row">
                      <span class="clock-icon-text"><Timer :size="11" class="text-amber" /><span>{{ t('swarm.floor.shotClock') }}</span></span>
                      <span class="clock-sec-val">{{ t('swarm.floor.secondsShort', { sec: table.shotClockSec ?? 30 }) }}</span>
                    </div>
                    <div class="shot-clock-track">
                      <div class="shot-clock-fill" :style="{ width: `${table.shotClockPct ?? 75}%` }"></div>
                    </div>
                  </div>
                </div>

                <!-- SCENARIO B: Table AVAILABLE -->
                <div v-else-if="table.status === 'AVAILABLE'" class="match-idle-slot slot-available">
                  <span class="idle-headline">{{ t('swarm.floor.openTable') }}</span>
                  <span class="idle-sub">{{ t('swarm.floor.readyDispatch') }}</span>
                </div>

                <!-- SCENARIO C: Table WARMUP -->
                <div v-else-if="table.status === 'WARMUP'" class="match-idle-slot slot-warmup">
                  <span class="idle-headline">{{ t('swarm.floor.warmupTitle') }}</span>
                  <span class="idle-sub">{{ t('swarm.floor.warmupSub') }}</span>
                </div>

                <!-- SCENARIO D: Table RESERVED -->
                <div v-else-if="table.status === 'RESERVED'" class="match-idle-slot slot-reserved">
                  <span class="idle-headline">{{ t('swarm.floor.reservedTitle') }}</span>
                  <span class="idle-sub">{{ t('swarm.floor.reservedSub') }}</span>
                </div>

                <!-- SCENARIO E: Table MAINTENANCE -->
                <div v-else-if="table.status === 'MAINTENANCE'" class="match-idle-slot slot-maintenance">
                  <span class="idle-headline">{{ t('swarm.floor.maintenanceTitle') }}</span>
                  <span class="idle-sub">{{ t('swarm.floor.maintenanceSub') }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Table Card Footer: Cloth Wear Meter & Inspect Target -->
          <footer class="table-card-footer">
            <div class="cloth-wear-block">
              <div class="cloth-wear-label-row">
                <span class="cloth-title">{{ t('swarm.floor.clothFelt') }}</span>
                <span class="cloth-pct" :class="getClothHealthClass(table.clothWear)">
                  {{ getClothWearPercent(table.clothWear) }}% • {{ (table.clothSpeed ?? 1.0).toFixed(2) }}x
                </span>
              </div>
              <div class="cloth-wear-track">
                <div
                  class="cloth-wear-fill"
                  :class="getClothHealthClass(table.clothWear)"
                  :style="{ width: `${getClothWearPercent(table.clothWear)}%` }"
                ></div>
              </div>
            </div>

            <!-- Dedicated >=44x44px Inspect Target -->
            <button
              type="button"
              class="btn-inspect-table"
              :title="t('swarm.floor.inspectTitle')"
              :aria-label="t('swarm.floor.inspectAria')"
              @click.stop="handleInspectTable(table.id)"
            >
              <Maximize2 :size="15" />
            </button>
          </footer>
        </article>
      </div>
    </div>
  </section>
</template>
