<script setup lang="ts">
/**
 * @file TournamentRulesTab.vue
 * @description Setup tab for configuring tournament rules, discipline, format, and races.
 * Supports toggling between Flat Race (Unrated Bar Tourney) and Handicapped play.
 */

import type { BracketFormat, GameDiscipline } from '../../types/bracket';

const name = defineModel<string>('name', { required: true });
const format = defineModel<BracketFormat>('format', { required: true });
const discipline = defineModel<GameDiscipline>('discipline', { required: true });
const raceTo = defineModel<number>('raceTo', { required: true });
const handicapType = defineModel<'NONE' | 'FARGO' | 'APA'>('handicapType', { required: true });
</script>

<template>
  <div class="tab-pane">
    <!-- Tournament Name -->
    <div class="form-group">
      <label for="t-name">Tournament Title</label>
      <input
        id="t-name"
        v-model="name"
        type="text"
        class="form-input"
        placeholder="e.g. Friday Night 8-Ball Open"
      />
    </div>

    <!-- Rating Mode: Flat Race vs Handicapped -->
    <div class="form-group">
      <label>Rating & Handicap Mode</label>
      <div class="radio-cards">
        <label class="radio-card" :class="{ selected: handicapType === 'NONE' }">
          <input v-model="handicapType" type="radio" value="NONE" />
          <div class="radio-info">
            <strong>🍺 Flat Race (Unrated Bar Tourney)</strong>
            <small>Walk-ins play equal scratch race. Zero ratings needed.</small>
          </div>
        </label>

        <label class="radio-card" :class="{ selected: handicapType === 'FARGO' }">
          <input v-model="handicapType" type="radio" value="FARGO" />
          <div class="radio-info">
            <strong>🎯 Handicapped (Fargo / Skill Levels)</strong>
            <small>Equalizer races based on FargoRate or APA tiers.</small>
          </div>
        </label>
      </div>
    </div>

    <!-- Bracket Format -->
    <div class="form-group">
      <label>Bracket Format</label>
      <div class="radio-cards">
        <label class="radio-card" :class="{ selected: format === 'DOUBLE_ELIMINATION' }">
          <input v-model="format" type="radio" value="DOUBLE_ELIMINATION" />
          <div class="radio-info">
            <strong>True Double Elimination</strong>
            <small>Winners & Losers brackets + Grand Finals Reset</small>
          </div>
        </label>

        <label class="radio-card" :class="{ selected: format === 'SINGLE_ELIMINATION' }">
          <input v-model="format" type="radio" value="SINGLE_ELIMINATION" />
          <div class="radio-info">
            <strong>Single Elimination</strong>
            <small>Classic binary knockout tree</small>
          </div>
        </label>
      </div>
    </div>

    <!-- Discipline & Race Row -->
    <div class="form-row">
      <div class="form-group">
        <label for="t-discipline">Discipline</label>
        <select id="t-discipline" v-model="discipline" class="form-select">
          <option value="9-BALL">9-Ball</option>
          <option value="8-BALL">8-Ball</option>
          <option value="10-BALL">10-Ball</option>
          <option value="STRAIGHT_POOL">Straight Pool (14.1)</option>
          <option value="ONE_POCKET">One Pocket</option>
        </select>
      </div>

      <div class="form-group">
        <label for="t-race">Default Race-To</label>
        <input
          id="t-race"
          v-model.number="raceTo"
          type="number"
          min="1"
          max="21"
          class="form-input"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.tab-pane {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
}

.form-input,
.form-select {
  background: rgba(10, 14, 24, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 9px 12px;
  color: #fff;
  font-size: 13px;
  transition: border-color 0.2s;
}

.form-input:focus,
.form-select:focus {
  outline: none;
  border-color: #06b6d4;
}

.radio-cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.radio-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  background: rgba(10, 14, 24, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.radio-card.selected {
  border-color: #06b6d4;
  background: rgba(6, 182, 212, 0.08);
}

.radio-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.radio-info strong {
  font-size: 13px;
  color: #f1f5f9;
}

.radio-info small {
  font-size: 11px;
  color: #94a3b8;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
</style>
