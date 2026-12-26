<script setup lang="ts">
/**
 * @file OwnerNewVenueModal.vue
 * @description Modal dialog for creating a new venue profile in the Owner Admin Suite.
 * Extracted from `OwnerVenuesTab.vue` to keep it strictly under 410 lines.
 */

import { ref } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import { useAppI18n } from '../../i18n';
import { CheckCircle2 } from 'lucide-vue-next';

defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { t } = useAppI18n();
const ownerStore = useOwnerStore();

const newVenueName = ref('');
const newVenueSlug = ref('');

async function handleCreateVenue(): Promise<void> {
  if (!newVenueName.value.trim()) return;
  const slug =
    newVenueSlug.value.trim().toLowerCase() ||
    newVenueName.value.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const created = await ownerStore.createVenue({
    name: newVenueName.value.trim(),
    slug,
  });
  ownerStore.setActiveVenue(created.id);
  newVenueName.value = '';
  newVenueSlug.value = '';
  emit('close');
}
</script>

<template>
  <div v-if="isOpen" class="owner-pin-overlay">
    <div class="owner-pin-card" style="max-width: 440px; text-align: left;">
      <h3 style="font-size: 18px; font-weight: 800; margin: 0 0 14px 0;">
        {{ t('owner.venues.newVenueTitle') }}
      </h3>
      <div class="owner-form-group" style="width: 100%;">
        <label class="owner-label">{{ t('owner.venues.newVenueNameLabel') }}</label>
        <input
          v-model="newVenueName"
          class="owner-input"
          :placeholder="t('owner.venues.newVenueNamePlaceholder')"
        />
      </div>
      <div class="owner-form-group" style="width: 100%;">
        <label class="owner-label">{{ t('owner.venues.newVenueSlugLabel') }}</label>
        <input
          v-model="newVenueSlug"
          class="owner-input"
          :placeholder="t('owner.venues.newVenueSlugPlaceholder')"
        />
      </div>
      <div style="display: flex; justify-content: flex-end; gap: 10px; width: 100%; margin-top: 16px;">
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px;"
          @click="emit('close')"
        >
          {{ t('owner.common.cancel') }}
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-primary"
          style="min-height: 44px;"
          @click="handleCreateVenue"
        >
          <CheckCircle2 :size="16" /> {{ t('owner.venues.createVenueBtn') }}
        </button>
      </div>
    </div>
  </div>
</template>
