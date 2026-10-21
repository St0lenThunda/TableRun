<script setup lang="ts">
/**
 * @file PlayerRosterTab.vue
 * @description Setup tab for managing registered tournament players.
 * Supports rapid single-name entry for walk-in bar tournaments, bulk roster pasting,
 * and optional FargoRate/APA skill levels when running rated/handicapped events.
 */

import { ref } from 'vue';
import type { Player } from '../../types/bracket';
import { DEFAULT_DEMO_PLAYERS } from '../../stores/bracketStore';
import { parseRosterText } from '../../engine/bracket';
import { Plus, Trash2, ClipboardPaste, Check } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    isFlatRace?: boolean;
  }>(),
  {
    isFlatRace: false,
  }
);

const players = defineModel<Player[]>('players', { required: true });

const newPlayerName = ref('');
const newPlayerFargo = ref<number | undefined>(650);
const newPlayerSkill = ref<number | undefined>(6);

// Paste modal/box state
const isPasteOpen = ref(false);
const pasteText = ref('');

function addSinglePlayer() {
  if (!newPlayerName.value.trim()) return;
  players.value.push({
    id: `p-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: newPlayerName.value.trim(),
    fargoRate: props.isFlatRace ? undefined : newPlayerFargo.value,
    skillLevel: props.isFlatRace ? undefined : newPlayerSkill.value,
    seed: players.value.length + 1,
  });
  newPlayerName.value = '';
}

function handlePasteImport() {
  if (!pasteText.value.trim()) return;
  const imported = parseRosterText(pasteText.value);

  if (props.isFlatRace) {
    // Strip ratings if running unrated flat race
    imported.forEach((p) => {
      p.fargoRate = undefined;
      p.skillLevel = undefined;
    });
  }

  // Append to current players and re-seed
  const startSeed = players.value.length;
  imported.forEach((p, i) => {
    p.seed = startSeed + i + 1;
    players.value.push(p);
  });

  pasteText.value = '';
  isPasteOpen.value = false;
}

function removePlayer(index: number) {
  players.value.splice(index, 1);
  players.value.forEach((p, i) => {
    p.seed = i + 1;
  });
}

function loadSampleRoster(count: number) {
  players.value = DEFAULT_DEMO_PLAYERS.slice(0, count).map((p, i) => ({
    ...p,
    id: `p-${Date.now()}-${i}`,
    seed: i + 1,
    fargoRate: props.isFlatRace ? undefined : p.fargoRate,
    skillLevel: props.isFlatRace ? undefined : p.skillLevel,
  }));
}

function clearPlayers() {
  players.value = [];
}
</script>

<template>
  <div class="tab-pane">
    <!-- Toolbar with Quick Presets & Paste Toggle -->
    <div class="roster-toolbar">
      <span class="roster-sub">
        {{ isFlatRace ? 'Enter walk-in player names (no ratings required).' : 'Add players with optional ratings.' }}
      </span>

      <div class="quick-presets">
        <button
          type="button"
          class="btn-chip btn-paste-toggle"
          :class="{ active: isPasteOpen }"
          @click="isPasteOpen = !isPasteOpen"
        >
          <ClipboardPaste :size="12" />
          <span>{{ isPasteOpen ? 'Hide Paste Box' : 'Paste Sign-up List' }}</span>
        </button>
        <button type="button" class="btn-chip" @click="loadSampleRoster(8)">8 Names</button>
        <button type="button" class="btn-chip" @click="loadSampleRoster(16)">16 Names</button>
        <button type="button" class="btn-chip highlight" title="Load standard 30-player default roster" @click="loadSampleRoster(30)">30 Names (Default)</button>
        <button type="button" class="btn-chip danger" @click="clearPlayers">Clear All</button>
      </div>
    </div>

    <!-- Quick Paste Box (Expandable) -->
    <div v-if="isPasteOpen" class="paste-drawer">
      <div class="paste-drawer-header">
        <span class="paste-label">Paste list of player names (one per line):</span>
      </div>
      <textarea
        v-model="pasteText"
        rows="4"
        class="paste-textarea"
        placeholder="Big Dave&#10;Sarah M&#10;Mike&#10;Tony&#10;Chris"
      ></textarea>
      <div class="paste-actions">
        <button
          type="button"
          class="btn-import"
          :disabled="!pasteText.trim()"
          @click="handlePasteImport"
        >
          <Check :size="14" />
          <span>Import Names</span>
        </button>
      </div>
    </div>

    <!-- Add Player Row -->
    <div class="add-player-row">
      <!-- Clean name input -->
      <input
        v-model="newPlayerName"
        type="text"
        :placeholder="isFlatRace ? 'Enter Walk-in Name... (Press Enter)' : 'Player Full Name'"
        class="form-input flex-2"
        @keyup.enter="addSinglePlayer"
      />

      <!-- Rating inputs only shown in handicapped mode -->
      <template v-if="!isFlatRace">
        <input
          v-model.number="newPlayerFargo"
          type="number"
          placeholder="FargoRate"
          class="form-input flex-1"
          @keyup.enter="addSinglePlayer"
        />
        <input
          v-model.number="newPlayerSkill"
          type="number"
          placeholder="SL (2-7)"
          class="form-input flex-1"
          @keyup.enter="addSinglePlayer"
        />
      </template>

      <button
        type="button"
        class="btn-add-player"
        :disabled="!newPlayerName.trim()"
        @click="addSinglePlayer"
      >
        <Plus :size="16" />
        <span>Add</span>
      </button>
    </div>

    <!-- Roster Table List -->
    <div class="roster-list-box">
      <div v-if="players.length === 0" class="empty-roster">
        No players entered yet. Add walk-ins above or click "Paste Sign-up List".
      </div>

      <div
        v-for="(p, index) in players"
        :key="p.id"
        class="roster-item"
      >
        <span class="seed-num">#{{ index + 1 }}</span>
        <span class="p-name">{{ p.name }}</span>

        <!-- Rating tags only if they exist and not in flat race -->
        <span v-if="!isFlatRace && p.fargoRate" class="p-fargo">FR {{ p.fargoRate }}</span>
        <span v-if="!isFlatRace && p.skillLevel" class="p-skill">SL {{ p.skillLevel }}</span>

        <button
          type="button"
          class="btn-delete-item"
          title="Remove player"
          @click="removePlayer(index)"
        >
          <Trash2 :size="14" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tab-pane {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.roster-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.roster-sub {
  font-size: 12px;
  color: #94a3b8;
}

.quick-presets {
  display: flex;
  gap: 6px;
}

.btn-chip {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s;
  display: flex;
  align-items: center;
  gap: 5px;
}

.btn-chip:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.btn-paste-toggle.active {
  background: rgba(6, 182, 212, 0.2);
  border-color: rgba(6, 182, 212, 0.5);
  color: #38bdf8;
}

.btn-chip.highlight {
  background: rgba(6, 182, 212, 0.15);
  border-color: rgba(6, 182, 212, 0.4);
  color: #38bdf8;
}

.btn-chip.highlight:hover {
  background: rgba(6, 182, 212, 0.25);
  color: #fff;
}

.btn-chip.danger {
  color: #f87171;
  border-color: rgba(239, 68, 68, 0.2);
}

.paste-drawer {
  background: rgba(10, 14, 24, 0.7);
  border: 1px solid rgba(6, 182, 212, 0.3);
  border-radius: 10px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.paste-label {
  font-size: 11px;
  font-weight: 600;
  color: #cbd5e1;
}

.paste-textarea {
  width: 100%;
  box-sizing: border-box;
  background: rgba(5, 8, 15, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  color: #fff;
  padding: 8px 10px;
  font-family: var(--sans);
  font-size: 12px;
  line-height: 1.5;
  resize: vertical;
}

.paste-textarea:focus {
  outline: none;
  border-color: #06b6d4;
}

.paste-actions {
  display: flex;
  justify-content: flex-end;
}

.btn-import {
  background: linear-gradient(135deg, #06b6d4, #0891b2);
  border: none;
  border-radius: 6px;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 14px;
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.btn-import:hover:not(:disabled) {
  filter: brightness(1.15);
}

.btn-import:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.add-player-row {
  display: flex;
  gap: 8px;
}

.flex-1 { flex: 1; }
.flex-2 { flex: 2; }

.form-input {
  background: rgba(10, 14, 24, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 9px 12px;
  color: #fff;
  font-size: 13px;
  transition: border-color 0.2s;
}

.form-input:focus {
  outline: none;
  border-color: #06b6d4;
}

.btn-add-player {
  background: linear-gradient(135deg, #06b6d4, #0891b2);
  border: none;
  border-radius: 8px;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  padding: 0 16px;
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}

.btn-add-player:hover:not(:disabled) {
  filter: brightness(1.15);
}

.btn-add-player:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.roster-list-box {
  max-height: 220px;
  overflow-y: auto;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  background: rgba(10, 14, 24, 0.4);
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.empty-roster {
  padding: 24px;
  text-align: center;
  color: #64748b;
  font-size: 13px;
}

.roster-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 6px;
  font-size: 13px;
}

.seed-num {
  font-size: 11px;
  font-weight: 700;
  color: #64748b;
  min-width: 24px;
}

.p-name {
  flex: 1;
  font-weight: 500;
  color: #e2e8f0;
}

.p-fargo {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  margin-right: 8px;
}

.p-skill {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(6, 182, 212, 0.15);
  color: #38bdf8;
  margin-right: 8px;
}

.btn-delete-item {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: all 0.15s;
}

.btn-delete-item:hover {
  color: #f87171;
  background: rgba(239, 68, 68, 0.15);
}
</style>
