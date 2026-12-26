<script setup lang="ts">
/**
 * @file OwnerAllVenuesTable.vue
 * @description Searchable, filterable, paginated multi-venue directory with pinned favorites
 * and O(1) stick counts for scaling to hundreds of venues.
 */

import { ref, computed, watch } from 'vue';
import type { HardwareDevice, VenueProfile } from '../../types/owner';
import { listLeagueKits } from '../../leagues';
import {
  buildStickCountMap,
  filterAndSortVenues,
  paginateVenues,
} from '../../utils/ownerVenuesHelpers';
import { useAppI18n } from '../../i18n';
import { Building2, Sparkles, Search, Star, ChevronLeft, ChevronRight } from 'lucide-vue-next';

const { t } = useAppI18n();

const props = defineProps<{
  venues: VenueProfile[];
  hardwareList: HardwareDevice[];
  activeVenueId: string;
  pinnedIds: string[];
}>();

const emit = defineEmits<{
  (e: 'selectVenue', venueId: string): void;
  (e: 'togglePin', venueId: string): void;
  (e: 'seedSamples'): void;
}>();

const searchQuery = ref('');
const tierFilter = ref('ALL');
const statusFilter = ref('ALL');
const kitFilter = ref('ALL');
const currentPage = ref(1);
const PAGE_SIZE = 25;

const availableKits = computed(() => listLeagueKits());
const stickCounts = computed(() => buildStickCountMap(props.hardwareList));

const filteredVenues = computed(() =>
  filterAndSortVenues(props.venues, {
    query: searchQuery.value,
    tier: tierFilter.value,
    status: statusFilter.value,
    kitId: kitFilter.value,
    pinnedIds: props.pinnedIds,
  }),
);

const paginated = computed(() => paginateVenues(filteredVenues.value, currentPage.value, PAGE_SIZE));

watch([searchQuery, tierFilter, statusFilter, kitFilter], () => {
  currentPage.value = 1;
});

function isPinned(venueId: string): boolean {
  return props.pinnedIds.includes(venueId);
}
</script>

<template>
  <div class="owner-card" style="margin-bottom: 20px;">
    <div class="owner-card-header" style="flex-wrap: wrap; gap: 10px;">
      <h3 class="owner-card-title">
        <Building2 :size="18" />
        {{ t('owner.directory.title', { filtered: filteredVenues.length, total: venues.length }) }}
      </h3>
      <button
        type="button"
        class="owner-btn owner-btn-secondary"
        style="min-height: 44px;"
        @click="emit('seedSamples')"
      >
        <Sparkles :size="15" /> {{ t('owner.directory.sampleVenues') }}
      </button>
    </div>

    <!-- Search & Filter Bar -->
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; margin-bottom: 14px;">
      <div style="position: relative;">
        <Search :size="14" color="#94a3b8" style="position: absolute; left: 12px; top: 15px;" />
        <input
          v-model="searchQuery"
          type="search"
          class="owner-input"
          style="padding-left: 34px; width: 100%;"
          :placeholder="t('owner.directory.searchPlaceholder')"
          :aria-label="t('owner.directory.searchAria')"
        />
      </div>
      <select v-model="tierFilter" class="owner-input" :aria-label="t('owner.directory.filterTierAria')">
        <option value="ALL">{{ t('owner.directory.allTiers') }}</option>
        <option value="COMMUNITY">COMMUNITY</option>
        <option value="COMMERCIAL_ROOM">COMMERCIAL_ROOM</option>
        <option value="TOURNAMENT_PRO">TOURNAMENT_PRO</option>
        <option value="ENTERPRISE_MULTI">ENTERPRISE_MULTI</option>
      </select>
      <select v-model="statusFilter" class="owner-input" :aria-label="t('owner.directory.filterStatusAria')">
        <option value="ALL">{{ t('owner.directory.allStatuses') }}</option>
        <option value="ACTIVE">ACTIVE</option>
        <option value="TRIAL">TRIAL</option>
        <option value="DUE">DUE</option>
        <option value="PAST_DUE">PAST_DUE</option>
        <option value="LIFETIME">LIFETIME</option>
      </select>
      <select v-model="kitFilter" class="owner-input" :aria-label="t('owner.directory.filterKitAria')">
        <option value="ALL">{{ t('owner.directory.allKits') }}</option>
        <option v-for="kit in availableKits" :key="kit.id" :value="kit.id">
          {{ kit.shortLabel }}
        </option>
      </select>
    </div>

    <div style="overflow-x: auto;">
      <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
        <thead>
          <tr style="border-bottom: 1px solid rgba(255, 255, 255, 0.08); color: #94a3b8; font-size: 11px; text-transform: uppercase;">
            <th style="padding: 10px 8px;">{{ t('owner.directory.colPin') }}</th>
            <th style="padding: 10px 12px;">{{ t('owner.directory.colVenue') }}</th>
            <th style="padding: 10px 12px;">{{ t('owner.directory.colTierFee') }}</th>
            <th style="padding: 10px 12px;">{{ t('owner.directory.colStatus') }}</th>
            <th style="padding: 10px 12px;">{{ t('owner.directory.colLeague') }}</th>
            <th style="padding: 10px 12px;">{{ t('owner.directory.colTables') }}</th>
            <th style="padding: 10px 12px;">{{ t('owner.directory.colSticks') }}</th>
            <th style="padding: 10px 12px; text-align: right;">{{ t('owner.directory.colAction') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="v in paginated.items"
            :key="v.id"
            style="border-bottom: 1px solid rgba(255, 255, 255, 0.04);"
            :style="v.id === activeVenueId ? { background: 'rgba(56, 189, 248, 0.08)' } : undefined"
          >
            <td style="padding: 8px;">
              <button
                type="button"
                class="owner-tab-btn"
                style="min-width: 44px; min-height: 44px; padding: 0;"
                :aria-label="isPinned(v.id) ? t('owner.directory.unpinAria') : t('owner.directory.pinAria')"
                @click="emit('togglePin', v.id)"
              >
                <Star
                  :size="16"
                  :color="isPinned(v.id) ? '#fbbf24' : '#64748b'"
                  :fill="isPinned(v.id) ? '#fbbf24' : 'none'"
                />
              </button>
            </td>
            <td style="padding: 12px; font-weight: 700; color: #f8fafc;">
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <span>{{ v.name }}</span>
                <span
                  v-if="v.id === activeVenueId"
                  style="font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 999px; background: rgba(56, 189, 248, 0.2); color: #38bdf8;"
                >
                  {{ t('owner.directory.activeBadge') }}
                </span>
              </div>
              <div style="font-size: 11px; color: #60a5fa; font-family: monospace;">#{{ v.slug }}</div>
            </td>
            <td style="padding: 12px; color: #e2e8f0; white-space: nowrap;">
              <div style="font-weight: 700;">{{ v.licenseTier }}</div>
              <div style="font-size: 11px; color: #94a3b8;">${{ v.monthlyFee }}{{ t('owner.license.perMonth') }}</div>
            </td>
            <td style="padding: 12px; white-space: nowrap;">
              <span
                style="font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 4px;"
                :style="{
                  background: v.subscriptionStatus === 'ACTIVE' || v.subscriptionStatus === 'LIFETIME'
                    ? 'rgba(52, 211, 153, 0.15)'
                    : 'rgba(251, 191, 36, 0.15)',
                  color: v.subscriptionStatus === 'ACTIVE' || v.subscriptionStatus === 'LIFETIME'
                    ? '#34d399'
                    : '#fbbf24',
                }"
              >
                {{ v.subscriptionStatus }}
              </span>
            </td>
            <td style="padding: 12px; font-weight: 700; white-space: nowrap;" :style="{ color: v.leagueEnabled ? '#34d399' : '#94a3b8' }">
              {{ v.leagueEnabled ? t('owner.directory.enabled') : t('owner.directory.disabled') }}
            </td>
            <td style="padding: 12px; color: #cbd5e1; font-weight: 700;">
              {{ v.tableInventory?.length || 0 }}
            </td>
            <td style="padding: 12px; color: #cbd5e1; font-weight: 700;">
              {{ stickCounts.get(v.id) ?? 0 }}
            </td>
            <td style="padding: 12px; text-align: right; white-space: nowrap;">
              <button
                type="button"
                class="owner-tab-btn"
                style="min-height: 44px; padding: 0 12px;"
                :disabled="v.id === activeVenueId"
                @click="emit('selectVenue', v.id)"
              >
                {{ v.id === activeVenueId ? t('owner.directory.selected') : t('owner.directory.inspect') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination Bar -->
    <div
      v-if="paginated.totalPages > 1"
      style="display: flex; align-items: center; justify-content: space-between; margin-top: 12px; padding-top: 12px; border-top: 1px solid rgba(255, 255, 255, 0.08);"
    >
      <span style="font-size: 12px; color: #94a3b8;">
        {{ t('owner.directory.pageOf', { current: paginated.currentPage, total: paginated.totalPages }) }}
      </span>
      <div style="display: flex; gap: 8px;">
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-width: 44px; min-height: 44px; padding: 0 12px;"
          :disabled="paginated.currentPage <= 1"
          :aria-label="t('owner.directory.prevPageAria')"
          @click="currentPage = paginated.currentPage - 1"
        >
          <ChevronLeft :size="16" />
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-width: 44px; min-height: 44px; padding: 0 12px;"
          :disabled="paginated.currentPage >= paginated.totalPages"
          :aria-label="t('owner.directory.nextPageAria')"
          @click="currentPage = paginated.currentPage + 1"
        >
          <ChevronRight :size="16" />
        </button>
      </div>
    </div>
  </div>
</template>
