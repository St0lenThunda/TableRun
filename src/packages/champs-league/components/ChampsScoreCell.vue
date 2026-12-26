<script setup lang="ts">
/**
 * @file ChampsScoreCell.vue
 * @description Tactile poolside scoring cell for Champ's 8-Ball League scoresheet racks.
 *
 * Implements:
 * 1. Unambiguous visual affordance: unplayed racks display an inviting [+ Score] pill
 *    when editing is authorized, eliminating confusion about where to tap.
 * 2. Scored rack indication: displays the recorded points (0-10) with an edit pencil [✎]
 *    icon indicating the score remains mutable by the table captain.
 * 3. Read-Only / Spectator protection: renders a clean non-interactive score or dash [-]
 *    when viewed by cross-table spectators or sealed historical archives.
 * 4. Active rack focus: highlights with a vivid pulsing border when currently selected
 *    in the scoring drawer keypad.
 *
 * Poolside Touch Ergonomics:
 * Satisfies the >= 44x44px touch target guideline with expanded hit padding.
 */

import { useAppI18n } from '../../../i18n';
import { Plus, Edit2 } from 'lucide-vue-next';

const { t } = useAppI18n();

interface Props {
  /** The rack score (0-10) or null if unplayed */
  score: number | null;
  /** Team affiliation for team color theme */
  team?: 'home' | 'away';
  /** Whether score editing is locked (spectator, cross-table, or archive) */
  readOnly?: boolean;
  /** Whether this rack is actively selected in the scorekeeper drawer */
  isActive?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  team: 'home',
  readOnly: false,
  isActive: false,
});

const emit = defineEmits<{
  (e: 'click'): void;
}>();
</script>

<template>
  <button
    type="button"
    class="score-cell-btn"
    :class="[
      props.team,
      {
        'is-scored': props.score !== null,
        'is-unplayed': props.score === null,
        'is-editable': !props.readOnly,
        'is-locked': props.readOnly,
        'is-active': props.isActive,
      },
    ]"
    :disabled="props.readOnly"
    :aria-label="
      props.readOnly
        ? t('league.champs.scoreCell.ariaReadOnly', { rack: t('glossary.rack'), score: props.score !== null ? props.score : t('league.champs.scoreCell.unplayed') })
        : props.score !== null
        ? t('league.champs.scoreCell.ariaEdit', { score: props.score })
        : t('league.champs.scoreCell.ariaEnter', { rack: t('glossary.rack').toLowerCase() })
    "
    :title="
      props.readOnly
        ? t('league.champs.scoreCell.titleReadOnly')
        : props.score !== null
        ? t('league.champs.scoreCell.titleEdit', { rack: t('glossary.rack').toLowerCase() })
        : t('league.champs.scoreCell.titleEnter', { rack: t('glossary.rack').toLowerCase() })
    "
    @click.stop="emit('click')"
  >
    <!-- Scored state: points + edit pencil -->
    <template v-if="props.score !== null">
      <span class="score-number">{{ props.score }}</span>
      <Edit2 v-if="!props.readOnly" :size="10" class="score-edit-icon" aria-hidden="true" />
    </template>

    <!-- Unplayed & Authorized state: clear [+ Score] affordance -->
    <template v-else-if="!props.readOnly">
      <Plus :size="11" class="score-plus-icon" aria-hidden="true" />
      <span class="score-prompt-text">{{ t('league.champs.scoreCell.scorePrompt') }}</span>
    </template>

    <!-- Unplayed & Read-Only state: subtle dash -->
    <template v-else>
      <span class="score-dash">-</span>
    </template>
  </button>
</template>

