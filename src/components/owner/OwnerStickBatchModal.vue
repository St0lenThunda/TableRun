<script setup lang="ts">
/**
 * @file OwnerStickBatchModal.vue
 * @description Approach 1 - "Batch Mint": create N factory-sealed sticks in one tap instead of
 * typing serials, models and PINs for each box. Emits the minted devices so the parent can
 * immediately show the printable box-label QR sheet.
 */

import { ref } from 'vue';
import { Minus, Plus, Sparkles } from 'lucide-vue-next';
import { useOwnerStore, MAX_BATCH_MINT } from '../../stores/ownerStore';
import type { HardwareDevice } from '../../types/owner';

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'minted', devices: HardwareDevice[]): void;
}>();

const ownerStore = useOwnerStore();

/** Default of 5 matches a typical Walmart multi-pack trip. */
const count = ref(5);
const unitCost = ref(20);
const isMinting = ref(false);

/** Steps the quantity within 1..MAX_BATCH_MINT. */
function step(delta: number): void {
  count.value = Math.min(MAX_BATCH_MINT, Math.max(1, count.value + delta));
}

/** Mints the batch and hands the new devices to the parent. */
async function mint(): Promise<void> {
  isMinting.value = true;
  try {
    const devices = await ownerStore.batchMintSticks(count.value, { unitCost: unitCost.value || 20 });
    emit('minted', devices);
  } finally {
    isMinting.value = false;
  }
}
</script>

<template>
  <div class="owner-pin-overlay" role="dialog" aria-label="Batch mint sticks">
    <div class="owner-pin-card" style="max-width: 420px; text-align: left">
      <h3 style="font-size: 18px; font-weight: 800; margin: 0 0 6px">Batch Mint Sticks</h3>
      <p style="font-size: 12px; color: #cbd5e1; margin: 0 0 16px">
        Creates sealed stock units with the next free <code>TR-STICK-###</code> serials, each with its own secret
        key. You'll get a printable QR label sheet next.
      </p>

      <div class="owner-form-group" style="width: 100%">
        <label class="owner-label">How many sticks?</label>
        <div style="display: flex; align-items: center; gap: 12px">
          <button type="button" class="owner-btn owner-btn-secondary" style="min-width: 48px; min-height: 48px" aria-label="Fewer sticks" @click="step(-1)">
            <Minus :size="18" />
          </button>
          <span style="font-size: 32px; font-weight: 900; min-width: 56px; text-align: center">{{ count }}</span>
          <button type="button" class="owner-btn owner-btn-secondary" style="min-width: 48px; min-height: 48px" aria-label="More sticks" @click="step(1)">
            <Plus :size="18" />
          </button>
        </div>
      </div>

      <div class="owner-form-group" style="width: 100%">
        <label class="owner-label">Unit cost each ($)</label>
        <input v-model.number="unitCost" type="number" min="0" class="owner-input" />
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; width: 100%; margin-top: 16px">
        <button type="button" class="owner-btn owner-btn-secondary" @click="emit('close')">Cancel</button>
        <button type="button" class="owner-btn owner-btn-primary" :disabled="isMinting" @click="mint">
          <Sparkles :size="16" /> Mint {{ count }} Stick{{ count === 1 ? '' : 's' }}
        </button>
      </div>
    </div>
  </div>
</template>

