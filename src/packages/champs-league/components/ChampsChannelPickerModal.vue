<script setup lang="ts">
/**
 * @file ChampsChannelPickerModal.vue
 * @description Multi-venue and simultaneous-event room channel picker for #league mode.
 * Allows venues to switch away from the shared default channel (`champs-billiards-8ball`)
 * onto a custom or randomized cue-sports slug and copy a direct co-captain invite link.
 */

import { ref, computed, watch } from 'vue';
import { useAppI18n } from '../../../i18n';
import { X, Radio, Sparkles, Copy, Check, RotateCcw } from 'lucide-vue-next';
import {
  CHAMPS_LEAGUE_DEFAULT_CHANNEL,
  getActiveChannelId,
  setLeagueChannelId,
  buildChannelShareUrl,
} from '../../../services/syncChannel';
import { reconnectSyncChannel } from '../../../services/syncService';
import { generateRandomChannelSlug } from '../../../utils/channelSlug';

const props = defineProps<{ isOpen: boolean }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'channelChanged', channelId: string): void }>();

const { t } = useAppI18n();
const activeChannel = ref<string>(getActiveChannelId());
const draftChannel = ref<string>(activeChannel.value);
const errorMessage = ref<string>('');
const copied = ref<boolean>(false);

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      activeChannel.value = getActiveChannelId();
      draftChannel.value = activeChannel.value;
      errorMessage.value = '';
      copied.value = false;
    }
  },
);

const shareUrl = computed(() => {
  if (typeof window === 'undefined') return '';
  return buildChannelShareUrl(
    `${window.location.origin}${window.location.pathname}`,
    'league',
    activeChannel.value,
  );
});

const isDefaultChannel = computed(() => activeChannel.value === CHAMPS_LEAGUE_DEFAULT_CHANNEL);

function applyChannel(targetSlug: string): void {
  const res = setLeagueChannelId(targetSlug);
  if (!res.ok) {
    errorMessage.value = res.error ?? t('league.champs.channelPicker.invalidSlugError');
    return;
  }
  errorMessage.value = '';
  activeChannel.value = res.channelId;
  draftChannel.value = res.channelId;
  reconnectSyncChannel(res.channelId);
  emit('channelChanged', res.channelId);
}

function handleGenerateRandom(): void {
  applyChannel(generateRandomChannelSlug());
}

function handleResetDefault(): void {
  applyChannel(CHAMPS_LEAGUE_DEFAULT_CHANNEL);
}

async function handleCopyLink(): Promise<void> {
  if (!shareUrl.value || typeof navigator === 'undefined' || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    errorMessage.value = t('league.champs.channelPicker.clipboardError');
  }
}
</script>

<template>
  <div v-if="isOpen" class="channel-picker-backdrop" @click.self="emit('close')">
    <div class="channel-picker-card" role="dialog" aria-modal="true" aria-labelledby="channel-picker-title">
      <div class="channel-picker-header">
        <div class="channel-picker-title-row">
          <Radio :size="18" class="text-emerald-400" />
          <h3 id="channel-picker-title">{{ t('league.champs.channelPicker.title') }}</h3>
        </div>
        <button type="button" class="picker-close-btn" :aria-label="t('league.champs.channelPicker.closeAria')" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <p class="channel-picker-desc">
        {{ t('league.champs.channelPicker.desc') }}
      </p>

      <div class="active-room-banner">
        <span class="active-room-label">{{ t('league.champs.channelPicker.activeRoom') }}</span>
        <code class="active-room-code">{{ activeChannel }}</code>
        <span v-if="isDefaultChannel" class="default-tag">{{ t('league.champs.channelPicker.sharedDefault') }}</span>
      </div>

      <form class="channel-form" @submit.prevent="applyChannel(draftChannel)">
        <label for="league-channel-input" class="channel-input-label">{{ t('league.champs.channelPicker.slugLabel') }}</label>
        <div class="channel-input-row">
          <input
            id="league-channel-input"
            v-model="draftChannel"
            type="text"
            class="channel-input"
            :placeholder="t('league.champs.channelPicker.slugPlaceholder')"
            autocomplete="off"
            spellcheck="false"
          />
          <button type="submit" class="picker-btn primary">{{ t('league.champs.channelPicker.switchBtn') }}</button>
        </div>
        <p v-if="errorMessage" class="channel-error">{{ errorMessage }}</p>
      </form>

      <div class="picker-quick-actions">
        <button type="button" class="picker-btn secondary" @click="handleGenerateRandom">
          <Sparkles :size="15" />
          <span>{{ t('league.champs.channelPicker.newRandomBtn') }}</span>
        </button>
        <button type="button" class="picker-btn ghost" :disabled="isDefaultChannel" @click="handleResetDefault">
          <RotateCcw :size="15" />
          <span>{{ t('league.champs.channelPicker.defaultRoomBtn') }}</span>
        </button>
      </div>

      <div class="share-link-box">
        <span class="share-label">{{ t('league.champs.channelPicker.inviteLabel') }}</span>
        <div class="share-row">
          <input type="text" readonly :value="shareUrl" class="share-url-input" :aria-label="t('league.champs.channelPicker.inviteAria')" />
          <button type="button" class="picker-btn copy-btn" @click="handleCopyLink">
            <Check v-if="copied" :size="15" class="text-emerald-400" />
            <Copy v-else :size="15" />
            <span>{{ copied ? t('common.copied') : t('common.copy') }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="./champsChannelPickerModal.css"></style>
