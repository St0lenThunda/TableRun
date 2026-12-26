<script setup lang="ts">
/**
 * @file DirectorOverflowDemoSection.vue
 * @description Consolidated Demo & Test Suite accordion section extracted from DirectorOverflowMenu.vue.
 */

import { ref } from 'vue';
import { useSponsorStore } from '../../stores/sponsorStore';
import { useAppI18n } from '../../i18n';
import type { BracketFormat, GameDiscipline } from '../../types/bracket';
import {
  Sparkles,
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  Users,
  Layers,
  Swords,
  Trophy,
} from 'lucide-vue-next';

const emit = defineEmits<{
  (e: 'selectPreset', format: BracketFormat, count: number, discipline: GameDiscipline): void;
  (e: 'loadLeagueDemo'): void;
}>();

const { t } = useAppI18n();
const sponsorStore = useSponsorStore();
const isExpanded = ref(sponsorStore.isDemoMode);
</script>

<template>
  <div
    class="dropdown-header demo-accordion-header"
    :title="t('bracket.overflow.demoAccordionTitle')"
    @click="isExpanded = !isExpanded"
  >
    <div class="demo-header-left">
      <Sparkles :size="11" class="text-amber" />
      <span>{{ t('bracket.overflow.demoSuiteHeader') }}</span>
    </div>
    <div class="demo-accordion-pill">
      <span>{{ isExpanded ? t('bracket.overflow.hide') : t('bracket.overflow.show') }}</span>
      <ChevronDown v-if="isExpanded" :size="11" />
      <ChevronRight v-else :size="11" />
    </div>
  </div>

  <template v-if="isExpanded">
    <button
      type="button"
      class="dropdown-item demo-item"
      :title="sponsorStore.isDemoMode ? t('bracket.overflow.demoSponsorsOnTitle') : t('bracket.overflow.demoSponsorsOffTitle')"
      @click="sponsorStore.toggleDemoMode()"
    >
      <Sparkles :size="13" :class="sponsorStore.isDemoMode ? 'text-amber' : 'text-slate'" />
      <span>{{ t('bracket.overflow.demoSponsors', { state: sponsorStore.isDemoMode ? t('common.on') : t('common.off') }) }}</span>
    </button>

    <button
      type="button"
      class="dropdown-item demo-item"
      :title="t('bracket.overflow.leagueDemoTitle')"
      @click="emit('loadLeagueDemo')"
    >
      <FileSpreadsheet :size="13" class="text-emerald" />
      <span>{{ t('bracket.overflow.leagueDemo') }}</span>
    </button>

    <button
      type="button"
      class="dropdown-item demo-item"
      :title="t('bracket.overflow.preset30Title')"
      @click="emit('selectPreset', 'DOUBLE_ELIMINATION', 30, '8-BALL')"
    >
      <Users :size="13" class="text-cyan" />
      <span>{{ t('bracket.overflow.preset30') }}</span>
    </button>

    <button
      type="button"
      class="dropdown-item demo-item"
      @click="emit('selectPreset', 'DOUBLE_ELIMINATION', 16, '8-BALL')"
    >
      <Layers :size="13" class="text-cyan" />
      <span>{{ t('bracket.overflow.preset16') }}</span>
    </button>

    <button
      type="button"
      class="dropdown-item demo-item"
      @click="emit('selectPreset', 'DOUBLE_ELIMINATION', 8, '8-BALL')"
    >
      <Swords :size="13" class="text-cyan" />
      <span>{{ t('bracket.overflow.preset8') }}</span>
    </button>

    <button
      type="button"
      class="dropdown-item demo-item"
      @click="emit('selectPreset', 'SINGLE_ELIMINATION', 8, '8-BALL')"
    >
      <Trophy :size="13" class="text-cyan" />
      <span>{{ t('bracket.overflow.presetSingle8') }}</span>
    </button>
  </template>
</template>

<style scoped>
@import './directorOverflow.css';
</style>
