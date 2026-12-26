/**
 * @file champsDuesEntryPresets.ts
 * @description Localized fee preset configurations and cash method definitions
 * for ChampsDuesEntryForm.vue.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { DuesCategory, DuesPaymentMethod } from '../types';
import type { MessageKey } from '../../../i18n/schema';

/**
 * Cash payment channel option descriptor backed by i18n message keys.
 */
export interface CashMethodConfig {
  id: DuesPaymentMethod;
  labelKey: MessageKey;
  icon: string;
}

/**
 * Quick fee preset option descriptor backed by i18n message keys.
 */
export interface FeePresetConfig {
  labelKey: MessageKey;
  amount: number;
  category: DuesCategory;
  noteKey: MessageKey;
}

/**
 * Supported cash payment methods for Champ's 8-Ball League.
 */
export const CHAMPS_CASH_METHODS: readonly CashMethodConfig[] = [
  { id: 'CASH', labelKey: 'league.champs.dues.cashInHand', icon: '💵' },
  { id: 'CASH_ENVELOPE', labelKey: 'league.champs.dues.cashEnvelope', icon: '✉️' },
];

/**
 * Team-level fee presets for weekly envelopes and start fees.
 */
export const CHAMPS_TEAM_FEE_PRESETS: readonly FeePresetConfig[] = [
  { labelKey: 'league.champs.dues.presetTeam20', amount: 20.0, category: 'WEEKLY_TEAM', noteKey: 'league.champs.dues.presetTeam20Note' },
  { labelKey: 'league.champs.dues.presetTeam40', amount: 40.0, category: 'WEEKLY_TEAM', noteKey: 'league.champs.dues.presetTeam40Note' },
  { labelKey: 'league.champs.dues.presetTeam5', amount: 5.0, category: 'TABLE_FEE', noteKey: 'league.champs.dues.presetTeam5Note' },
  { labelKey: 'league.champs.dues.presetTeam105', amount: 105.0, category: 'PLAYER_START', noteKey: 'league.champs.dues.presetTeam105Note' },
];

/**
 * Individual shooter fee presets for nightly dues and start/sub fees.
 */
export const CHAMPS_PLAYER_FEE_PRESETS: readonly FeePresetConfig[] = [
  { labelKey: 'league.champs.dues.presetPlayer5', amount: 5.0, category: 'PLAYER_WEEKLY', noteKey: 'league.champs.dues.presetPlayer5Note' },
  { labelKey: 'league.champs.dues.presetPlayer35', amount: 35.0, category: 'PLAYER_START', noteKey: 'league.champs.dues.presetPlayer35Note' },
  { labelKey: 'league.champs.dues.presetPlayer10', amount: 10.0, category: 'SUB_START', noteKey: 'league.champs.dues.presetPlayer10Note' },
  { labelKey: 'league.champs.dues.presetPlayer20', amount: 20.0, category: 'WEEKLY_TEAM', noteKey: 'league.champs.dues.presetPlayer20Note' },
];

/**
 * Quick cash note tag keys for rapid ledger annotation.
 */
export const CHAMPS_QUICK_NOTE_TAG_KEYS: readonly MessageKey[] = [
  'league.champs.dues.quickTag20Bill',
  'league.champs.dues.quickTagTwo10s',
  'league.champs.dues.quickTagBarBox',
  'league.champs.dues.quickTagTd',
];
