<script setup lang="ts">
/**
 * @file ChampsChannelPickerModal.vue
 * @description Multi-venue and simultaneous-event room channel picker for #league mode.
 * Allows venues to switch away from the shared default channel (`champs-billiards-8ball`)
 * onto a custom or randomized cue-sports slug and copy a direct co-captain invite link.
 */

import { ref, computed, watch } from 'vue';
import { X, Radio, Sparkles, Copy, Check, RotateCcw } from 'lucide-vue-next';
import {
  CHAMPS_LEAGUE_DEFAULT_CHANNEL,
  getActiveChannelId,
  setLeagueChannelId,
  buildChannelShareUrl,
} from '../../../services/syncChannel';
import { reconnectSyncChannel } from '../../../services/syncService';
import { generateRandomChannelSlug } from '../../../utils/channelSlug';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'channelChanged', channelId: string): void;
}>();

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
    errorMessage.value = res.error ?? 'Invalid channel slug.';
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
    errorMessage.value = 'Clipboard copy blocked. Copy the URL from the box below.';
  }
}
</script>

<template>
  <div v-if="isOpen" class="channel-picker-backdrop" @click.self="emit('close')">
    <div class="channel-picker-card" role="dialog" aria-modal="true" aria-labelledby="channel-picker-title">
      <div class="channel-picker-header">
        <div class="channel-picker-title-row">
          <Radio :size="18" class="text-emerald-400" />
          <h3 id="channel-picker-title">Venue League Room</h3>
        </div>
        <button type="button" class="picker-close-btn" aria-label="Close room picker" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <p class="channel-picker-desc">
        Each room keeps its own schedules, rosters, and scores separate. Use a unique room slug per venue or simultaneous league event.
      </p>

      <div class="active-room-banner">
        <span class="active-room-label">Active Room:</span>
        <code class="active-room-code">{{ activeChannel }}</code>
        <span v-if="isDefaultChannel" class="default-tag">Shared Default</span>
      </div>

      <form class="channel-form" @submit.prevent="applyChannel(draftChannel)">
        <label for="league-channel-input" class="channel-input-label">Custom Room Slug (8–64 chars)</label>
        <div class="channel-input-row">
          <input
            id="league-channel-input"
            v-model="draftChannel"
            type="text"
            class="channel-input"
            placeholder="e.g. joes-bar-tuesday-8ball"
            autocomplete="off"
            spellcheck="false"
          />
          <button type="submit" class="picker-btn primary">Switch</button>
        </div>
        <p v-if="errorMessage" class="channel-error">{{ errorMessage }}</p>
      </form>

      <div class="picker-quick-actions">
        <button type="button" class="picker-btn secondary" @click="handleGenerateRandom">
          <Sparkles :size="15" />
          <span>New Random Room</span>
        </button>
        <button type="button" class="picker-btn ghost" :disabled="isDefaultChannel" @click="handleResetDefault">
          <RotateCcw :size="15" />
          <span>Default Room</span>
        </button>
      </div>

      <div class="share-link-box">
        <span class="share-label">Co-Captain &amp; TV Invite Link</span>
        <div class="share-row">
          <input type="text" readonly :value="shareUrl" class="share-url-input" aria-label="League room invite link" />
          <button type="button" class="picker-btn copy-btn" @click="handleCopyLink">
            <Check v-if="copied" :size="15" class="text-emerald-400" />
            <Copy v-else :size="15" />
            <span>{{ copied ? 'Copied' : 'Copy' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.channel-picker-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(2, 6, 23, 0.78);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.channel-picker-card {
  width: 100%;
  max-width: 480px;
  background: #0f172a;
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 16px;
  padding: 20px;
  color: #f8fafc;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.65);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.channel-picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.channel-picker-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.channel-picker-title-row h3 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
}

.picker-close-btn {
  min-width: 44px;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(30, 41, 59, 0.8);
  color: #e2e8f0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.channel-picker-desc {
  margin: 0;
  font-size: 0.85rem;
  color: #cbd5e1;
  line-height: 1.45;
}

.active-room-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.35);
}

.active-room-label {
  font-size: 0.78rem;
  font-weight: 700;
  color: #6ee7b7;
}

.active-room-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85rem;
  font-weight: 700;
  color: #ffffff;
}

.default-tag {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.2);
  color: #fcd34d;
  border: 1px solid rgba(245, 158, 11, 0.4);
}

.channel-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.channel-input-label,
.share-label {
  font-size: 0.78rem;
  font-weight: 700;
  color: #94a3b8;
}

.channel-input-row,
.share-row {
  display: flex;
  gap: 8px;
}

.channel-input,
.share-url-input {
  flex: 1;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: #020617;
  color: #f8fafc;
  font-size: 0.9rem;
}

.channel-error {
  margin: 0;
  font-size: 0.78rem;
  color: #fda4af;
}

.picker-quick-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.picker-btn {
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  font-weight: 700;
  font-size: 0.85rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  border: 1px solid transparent;
}

.picker-btn.primary {
  background: var(--accent, #10b981);
  color: #022c22;
}

.picker-btn.secondary {
  flex: 1;
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(56, 189, 248, 0.4);
  color: #e0f2fe;
}

.picker-btn.ghost,
.picker-btn.copy-btn {
  background: rgba(30, 41, 59, 0.9);
  border-color: rgba(148, 163, 184, 0.3);
  color: #e2e8f0;
}

.picker-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.share-link-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid rgba(148, 163, 184, 0.2);
}
</style>
