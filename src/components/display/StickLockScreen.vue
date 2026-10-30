<script setup lang="ts">
/**
 * @file StickLockScreen.vue
 * @description Full-screen "service suspended" cover for a locked stick.
 * Shown when the owner suspends the stick, a KILL code is typed, or the 35-day lease ends
 * with no network. The only way out is an UNLOCK/RENEW code (or the owner reinstating the
 * stick remotely once Wi-Fi returns) - all verified locally by the pure license engine.
 */

import { ref, computed } from 'vue';
import { Lock } from 'lucide-vue-next';
import StickCodeEntry from './StickCodeEntry.vue';
import { useStickRuntime } from '../../composables/useStickRuntime';

const stick = useStickRuntime();

const message = ref('');
const messageKind = ref<'ok' | 'error' | ''>('');
const busy = ref(false);

/** Headline/explanation chosen from the lock cause. */
const copy = computed(() => {
  if (stick.evaluation.value.reason === 'LEASE_EXPIRED') {
    return {
      title: 'License Expired',
      body: 'This screen could not reach TableRun to renew. Connect it to Wi-Fi, or enter the renewal code from TableRun.',
    };
  }
  return {
    title: 'Service Suspended',
    body: 'This TableRun screen has been paused. Please contact TableRun to restore service, then enter your unlock code.',
  };
});

/** Verifies the typed code with the offline engine and reports the outcome. */
async function handleSubmit(code: string): Promise<void> {
  busy.value = true;
  const result = await stick.submitStickCode(code);
  message.value = result.message;
  messageKind.value = result.ok ? 'ok' : 'error';
  busy.value = false;
}
</script>

<template>
  <div class="stick-fullscreen is-locked" role="alertdialog" aria-labelledby="stick-lock-title">
    <div class="stick-card">
      <span class="stick-badge is-danger"><Lock :size="16" /> TableRun Screen Locked</span>
      <h1 id="stick-lock-title" class="stick-title">{{ copy.title }}</h1>
      <p class="stick-sub">{{ copy.body }}</p>
      <div v-if="stick.identity.value" class="stick-id">{{ stick.identity.value.stickId }}</div>
      <StickCodeEntry :message="message" :message-kind="messageKind" :busy="busy" @submit="handleSubmit" />
    </div>
  </div>
</template>

