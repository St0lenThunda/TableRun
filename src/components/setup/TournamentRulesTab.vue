<script setup lang="ts">
/**
 * @file TournamentRulesTab.vue
 * @description Setup tab for configuring tournament rules, discipline, format, and races.
 * Supports toggling between Flat Race (Unrated Bar Tourney) and Handicapped play.
 * Supports configuring or retaining a permanent Venue Broadcast Slug for pre-printed collateral.
 * Enforces "all defaults on left side" for consistent, predictable director UX.
 * Extracted to uphold the Spectral Suite Anti-God Component rule (<500 lines).
 */

import { RefreshCw } from 'lucide-vue-next';
import type { BracketFormat, GameDiscipline } from '../../types/bracket';
import { generateRandomChannelSlug } from '../../utils/channelSlug';
import { useAppI18n, formatDisciplineLabel } from '../../i18n';

const { t } = useAppI18n();

const name = defineModel<string>('name', { required: true });
const format = defineModel<BracketFormat>('format', { required: true });
const discipline = defineModel<GameDiscipline>('discipline', { required: true });
const raceTo = defineModel<number>('raceTo', { required: true });
const handicapType = defineModel<'NONE' | 'FARGO' | 'APA'>('handicapType', { required: true });
const channelSlug = defineModel<string>('channelSlug', { default: '' });

function handleRegenerateSlug(): void {
  channelSlug.value = generateRandomChannelSlug();
}
</script>

<template>
  <div class="tab-pane">
    <!-- Tournament Name -->
    <div class="form-group">
      <label for="t-name">{{ t('setup.rules.titleLabel') }}</label>
      <input
        id="t-name"
        v-model="name"
        type="text"
        class="form-input"
        :placeholder="t('setup.rules.titlePlaceholder')"
      />
    </div>

    <!-- Venue Broadcast Channel Slug (For Pre-Printed Table Tents & Coasters) -->
    <div class="form-group">
      <div class="slug-label-row">
        <label for="t-slug">{{ t('setup.rules.slugLabel') }}</label>
        <span class="slug-tip">{{ t('setup.rules.slugTip') }}</span>
      </div>
      <div class="slug-input-group">
        <input
          id="t-slug"
          v-model="channelSlug"
          type="text"
          class="form-input slug-input"
          :placeholder="t('setup.rules.slugPlaceholder')"
          :title="t('setup.rules.slugTitle')"
        />
        <button
          type="button"
          class="btn-regen-slug"
          :title="t('setup.rules.newSlugTitle')"
          @click="handleRegenerateSlug"
        >
          <RefreshCw :size="13" />
          <span>{{ t('setup.rules.newSlug') }}</span>
        </button>
      </div>
      <small class="slug-help">
        {{ t('setup.rules.slugHelp') }}
      </small>
    </div>

    <!-- Rating Mode: Flat Race vs Handicapped (Default on Left) -->
    <div class="form-group">
      <label>{{ t('setup.rules.ratingLabel') }}</label>
      <div class="radio-cards">
        <label class="radio-card" :class="{ selected: handicapType === 'NONE' }">
          <input v-model="handicapType" type="radio" value="NONE" />
          <div class="radio-info">
            <strong>{{ t('setup.rules.flatTitle') }}</strong>
            <small>{{ t('setup.rules.flatDesc') }}</small>
          </div>
        </label>

        <label class="radio-card" :class="{ selected: handicapType === 'FARGO' }">
          <input v-model="handicapType" type="radio" value="FARGO" />
          <div class="radio-info">
            <strong>{{ t('setup.rules.handicapTitle') }}</strong>
            <small>{{ t('setup.rules.handicapDesc') }}</small>
          </div>
        </label>
      </div>
    </div>

    <!-- Bracket Format (Default on Left: True Double Elimination) -->
    <div class="form-group">
      <label>{{ t('setup.rules.formatLabel') }}</label>
      <div class="radio-cards">
        <label class="radio-card" :class="{ selected: format === 'DOUBLE_ELIMINATION' }">
          <input v-model="format" type="radio" value="DOUBLE_ELIMINATION" />
          <div class="radio-info">
            <strong>{{ t('setup.rules.doubleElimTitle') }}</strong>
            <small>{{ t('setup.rules.doubleElimDesc') }}</small>
          </div>
        </label>

        <label class="radio-card" :class="{ selected: format === 'SINGLE_ELIMINATION' }">
          <input v-model="format" type="radio" value="SINGLE_ELIMINATION" />
          <div class="radio-info">
            <strong>{{ t('setup.rules.singleElimTitle') }}</strong>
            <small>{{ t('setup.rules.singleElimDesc') }}</small>
          </div>
        </label>
      </div>
    </div>

    <!-- Discipline & Race Row (Default on Left: 8-Ball) -->
    <div class="form-row">
      <div class="form-group">
        <label for="t-discipline">{{ t('setup.rules.disciplineLabel') }}</label>
        <select id="t-discipline" v-model="discipline" class="form-select">
          <option value="8-BALL">{{ t('setup.rules.eightBallDefault', { label: formatDisciplineLabel('8-BALL', t) }) }}</option>
          <option value="9-BALL">{{ formatDisciplineLabel('9-BALL', t) }}</option>
          <option value="10-BALL">{{ formatDisciplineLabel('10-BALL', t) }}</option>
          <option value="STRAIGHT_POOL">{{ formatDisciplineLabel('STRAIGHT_POOL', t) }}</option>
          <option value="ONE_POCKET">{{ formatDisciplineLabel('ONE_POCKET', t) }}</option>
        </select>
      </div>

      <div class="form-group">
        <label for="t-race">{{ t('setup.rules.raceLabel') }}</label>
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

.slug-label-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.slug-tip {
  font-size: 11px;
  color: #06b6d4;
  font-weight: 500;
}

.slug-input-group {
  display: flex;
  gap: 8px;
}

.slug-input {
  flex: 1;
  font-family: 'Courier New', Courier, Monaco, monospace;
  font-weight: 700;
  color: #38bdf8;
  letter-spacing: 0.04em;
}

.btn-regen-slug {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 12px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.btn-regen-slug:hover {
  background: rgba(6, 182, 212, 0.15);
  border-color: #06b6d4;
  color: #38bdf8;
}

.slug-help {
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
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
