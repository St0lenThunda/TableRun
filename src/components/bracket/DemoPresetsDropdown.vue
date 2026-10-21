<script setup lang="ts">
/**
 * @file DemoPresetsDropdown.vue
 * @description Compact dropdown selector for loading demo tournament scenarios.
 * Enables directors to quickly switch between 8-player, 16-player, and single-elim brackets.
 */

import { ref } from 'vue';
import type { BracketFormat, GameDiscipline } from '../../types/bracket';
import { ChevronDown, Swords, Layers, Trophy, Users } from 'lucide-vue-next';

const emit = defineEmits<{
  (e: 'select', format: BracketFormat, count: number, discipline: GameDiscipline): void;
}>();

const isOpen = ref(false);

interface PresetOption {
  id: string;
  label: string;
  format: BracketFormat;
  count: number;
  discipline: GameDiscipline;
  icon: typeof Swords;
}

const presets: PresetOption[] = [
  {
    id: 'de-30',
    label: '30-Player Double Elim (Defaults)',
    format: 'DOUBLE_ELIMINATION',
    count: 30,
    discipline: '8-BALL',
    icon: Users,
  },
  {
    id: 'de-16',
    label: '16-Player Double Elim (8-Ball)',
    format: 'DOUBLE_ELIMINATION',
    count: 16,
    discipline: '8-BALL',
    icon: Layers,
  },
  {
    id: 'de-8',
    label: '8-Player Double Elim (8-Ball)',
    format: 'DOUBLE_ELIMINATION',
    count: 8,
    discipline: '8-BALL',
    icon: Swords,
  },
  {
    id: 'de-16',
    label: '16-Player Double Elim (8-Ball)',
    format: 'DOUBLE_ELIMINATION',
    count: 16,
    discipline: '8-BALL',
    icon: Layers,
  },
  {
    id: 'se-8',
    label: '8-Player Single Elim (8-Ball)',
    format: 'SINGLE_ELIMINATION',
    count: 8,
    discipline: '8-BALL',
    icon: Trophy,
  },
];

function handleSelect(p: PresetOption) {
  emit('select', p.format, p.count, p.discipline);
  isOpen.value = false;
}
</script>

<template>
  <div class="preset-dropdown-container">
    <button
      type="button"
      class="btn-dropdown"
      aria-haspopup="true"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      <span>Demo Presets</span>
      <ChevronDown :size="13" />
    </button>

    <div v-if="isOpen" class="dropdown-menu">
      <button
        v-for="p in presets"
        :key="p.id"
        type="button"
        class="menu-item"
        @click="handleSelect(p)"
      >
        <component :is="p.icon" :size="14" />
        <span>{{ p.label }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.preset-dropdown-container {
  position: relative;
}

.btn-dropdown {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 9px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.15s;
}

.btn-dropdown:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 6px;
  background: rgba(15, 23, 42, 0.95);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 10px;
  padding: 6px;
  min-width: 220px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  gap: 4px;
  z-index: 100;
}

.menu-item {
  background: transparent;
  border: none;
  color: #cbd5e1;
  padding: 8px 10px;
  font-size: 12px;
  text-align: left;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.15s;
}

.menu-item:hover {
  background: rgba(6, 182, 212, 0.15);
  color: #38bdf8;
}
</style>
