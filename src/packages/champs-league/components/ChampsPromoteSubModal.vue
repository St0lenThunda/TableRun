<script setup lang="ts">
/**
 * @file ChampsPromoteSubModal.vue
 * @description Modal for promoting a substitute shooter to permanent team roster status.
 *
 * Implements:
 * 1. Sub Selection: Pick any active substitute from the team or division sub pool.
 * 2. Official Dues Conversion:
 *    - Calculates the upgrade fee: $35 full season start dues - $10 initial sub fee = $25 delta.
 *    - Automatically registers the $25 transaction into champsDuesStore.
 * 3. Roster Update: Adds the player as an official permanent team member in seasonStats.
 * 4. Touch Ergonomics: Minimum 44x44px touch hit targets.
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { getTeamRosterSelectionPool, type SelectableRosterPlayer } from '../engine/champsRosterPopulationEngine';
import { UserCheck, X, User, DollarSign, ArrowRight } from 'lucide-vue-next';
import './champsCaptains.css';

const props = defineProps<{ isOpen: boolean; teamName: string }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'promoted', playerName: string, handicap: number): void }>();

const { t } = useAppI18n();
const store = useChampsLeagueStore();

// Form states
const selectedSubName = ref<string>('');
const selectedSubHdcp = ref<number>(7);

// Available substitutes for this team
const selectionPool = computed(() => getTeamRosterSelectionPool(props.teamName));
const availableSubs = computed<SelectableRosterPlayer[]>(() => selectionPool.value.subs);

// Selected sub details
const selectedSubPlayer = computed<SelectableRosterPlayer | null>(() => {
  if (!selectedSubName.value) return null;
  return availableSubs.value.find((s) => s.name === selectedSubName.value) || null;
});

function handleSelectSub(sub: SelectableRosterPlayer): void {
  selectedSubName.value = sub.name;
  selectedSubHdcp.value = sub.handicap;
}

function handleConfirmPromotion(): void {
  if (!selectedSubName.value) return;

  store.promoteSubToPermanentRoster(
    props.teamName,
    selectedSubName.value,
    selectedSubHdcp.value,
  );

  emit('promoted', selectedSubName.value, selectedSubHdcp.value);
  emit('close');
}
</script>

<template>
  <div v-if="isOpen" class="claim-inline-backdrop" @click.self="emit('close')">
    <div class="guard-modal-dialog promote-sub-modal" role="dialog" aria-modal="true">
      <!-- Header -->
      <div class="guard-modal-header">
        <div class="guard-header-title">
          <UserCheck :size="18" class="text-emerald-400" />
          <h3>{{ t('league.champs.promoteSub.title') }}</h3>
        </div>
        <button type="button" class="btn-close-modal" :aria-label="t('common.close')" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <p class="section-subtext">
        {{ t('league.champs.promoteSub.subtitlePre') }} <strong>{{ teamName }}</strong>.
        {{ t('league.champs.promoteSub.subtitlePost') }}
      </p>

      <!-- Step 1: Select Substitute -->
      <div class="form-field-group">
        <label class="field-label">{{ t('league.champs.promoteSub.selectLabel') }}</label>
        <div class="candidates-scroll-grid">
          <button
            v-for="sub in availableSubs"
            :key="sub.id"
            type="button"
            class="candidate-chip-btn"
            :class="{ active: selectedSubName === sub.name }"
            @click="handleSelectSub(sub)"
          >
            <User :size="14" />
            <span class="cand-name">{{ sub.name }}</span>
            <span class="cand-role sub">{{ t('league.champs.rosterPicker.roleSub') }}</span>
            <span class="cand-hdcp">{{ t('league.champs.midSub.hdcpShort', { hdcp: sub.handicap }) }}</span>
          </button>
        </div>
      </div>

      <!-- Financial Dues Adjustment Card -->
      <div v-if="selectedSubPlayer" class="dues-conversion-card">
        <div class="conversion-header">
          <DollarSign :size="15" class="text-emerald-400" />
          <strong>{{ t('league.champs.promoteSub.ledgerTitle') }}</strong>
        </div>

        <div class="conversion-flow-row">
          <div class="fee-step">
            <span class="fee-label">{{ t('league.champs.promoteSub.initialSubFee') }}</span>
            <strong class="fee-amount paid">$10.00</strong>
            <span class="fee-status">{{ t('league.champs.promoteSub.alreadyRecorded') }}</span>
          </div>

          <ArrowRight :size="16" class="text-slate-500" />

          <div class="fee-step">
            <span class="fee-label">{{ t('league.champs.promoteSub.fullSeasonDues') }}</span>
            <strong class="fee-amount total">$35.00</strong>
            <span class="fee-status">{{ t('league.champs.promoteSub.permanentMember') }}</span>
          </div>

          <ArrowRight :size="16" class="text-slate-500" />

          <div class="fee-step highlight">
            <span class="fee-label">{{ t('league.champs.promoteSub.dueToPot') }}</span>
            <strong class="fee-amount delta">+$25.00</strong>
            <span class="fee-status">{{ t('league.champs.promoteSub.balanceToRecord') }}</span>
          </div>
        </div>

        <p class="conversion-note">
          {{ t('league.champs.promoteSub.notePre') }} <strong>$25.00</strong> {{ t('league.champs.promoteSub.notePost', { team: teamName }) }}
        </p>
      </div>

      <!-- Action Buttons -->
      <div class="modal-actions-row">
        <button
          type="button"
          class="btn-confirm-action promote"
          :disabled="!selectedSubName"
          @click="handleConfirmPromotion"
        >
          {{ t('league.champs.promoteSub.confirmBtn') }}
        </button>
        <button type="button" class="btn-cancel-action" @click="emit('close')">
          {{ t('common.cancel') }}
        </button>
      </div>
    </div>
  </div>
</template>

