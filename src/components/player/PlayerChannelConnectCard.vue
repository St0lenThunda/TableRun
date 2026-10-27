<script setup lang="ts">
/**
 * @file PlayerChannelConnectCard.vue
 * @description Resilient channel connection interface for players landing on the Player Portal (#player).
 *
 * When a player scans a pre-printed generic table tent or visits without an active tournament in session,
 * this component prevents the silent "orphaned tournament" failure state by guiding the player to:
 * 1. Enter the 3-word venue channel slug (e.g. 'crisp-ferrule-strike-42' or 'champs-billiards') shown on TV.
 * 2. Connect directly via reconnectSyncChannel to immediately hydrate the live bracket, match calls, and tables.
 */

import { ref } from 'vue';
import { Radio, ArrowRight, AlertCircle, RefreshCw, Smartphone } from 'lucide-vue-next';
import { reconnectSyncChannel } from '../../services/syncService';
import { getActiveChannelId } from '../../services/syncChannel';
import { hapticKeyTap } from '../../utils/hapticFeedback';

const inputSlug = ref<string>('');
const isConnecting = ref<boolean>(false);
const connectError = ref<string | null>(null);
const currentListeningSlug = ref<string>(getActiveChannelId());

/**
 * Handles connecting to the specified broadcast channel.
 * Invokes reconnectSyncChannel to update localStorage, URL params, and restart SSE streams.
 */
async function handleConnect(): Promise<void> {
  const target = inputSlug.value.trim().toLowerCase();
  if (!target) {
    connectError.value = 'Please enter a valid channel slug or venue ID.';
    return;
  }

  isConnecting.value = true;
  connectError.value = null;
  hapticKeyTap();

  try {
    const success = await reconnectSyncChannel(target);
    currentListeningSlug.value = target;
    if (!success) {
      connectError.value = `Connected to "${target}", but no active tournament was found. If the director just started, wait a moment and tap Retry.`;
    }
  } catch (err) {
    connectError.value = err instanceof Error ? err.message : 'Failed to connect to channel.';
  } finally {
    isConnecting.value = false;
  }
}

/**
 * Retries fetching state on the currently listening channel.
 */
async function handleRetryCurrent(): Promise<void> {
  isConnecting.value = true;
  connectError.value = null;
  hapticKeyTap();
  try {
    await reconnectSyncChannel(currentListeningSlug.value);
  } finally {
    isConnecting.value = false;
  }
}
</script>

<template>
  <div class="channel-connect-card">
    <div class="connect-header">
      <div class="icon-bubble">
        <Radio :size="24" class="text-cyan animate-pulse" />
      </div>
      <h2 class="connect-title">Connect to Live Tournament</h2>
      <p class="connect-subtitle">
        Enter the venue channel slug displayed at the top of the TV scoreboard or on your table tent.
      </p>
    </div>

    <!-- Slug Entry Form -->
    <form class="connect-form" @submit.prevent="handleConnect">
      <div class="input-wrapper">
        <span class="input-prefix">&gt;_</span>
        <input
          v-model="inputSlug"
          type="text"
          class="slug-text-input"
          placeholder="e.g. crisp-ferrule-strike-42"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
          :disabled="isConnecting"
        />
      </div>

      <button
        type="submit"
        class="btn-connect"
        :disabled="isConnecting || !inputSlug.trim()"
      >
        <RefreshCw v-if="isConnecting" :size="16" class="spin" />
        <ArrowRight v-else :size="16" />
        <span>{{ isConnecting ? 'Connecting...' : 'Connect to Live Bracket' }}</span>
      </button>
    </form>

    <!-- Error Notice -->
    <div v-if="connectError" class="connect-alert">
      <AlertCircle :size="16" class="text-amber flex-shrink-0" />
      <p>{{ connectError }}</p>
    </div>

    <!-- Active Channel Diagnostic Helper -->
    <div class="status-tray">
      <div class="listening-info">
        <span class="tray-dot">●</span>
        <span class="tray-label">Listening on:</span>
        <span class="tray-slug">{{ currentListeningSlug }}</span>
      </div>
      <button
        type="button"
        class="btn-retry-sync"
        title="Refresh and check for live tournament on this channel"
        :disabled="isConnecting"
        @click="handleRetryCurrent"
      >
        <RefreshCw :size="12" :class="{ spin: isConnecting }" />
        <span>Retry</span>
      </button>
    </div>

    <!-- Camera Hint -->
    <div class="camera-hint">
      <Smartphone :size="14" />
      <span>Or scan the camera QR code directly from the Tournament Director's laptop</span>
    </div>
  </div>
</template>

<style scoped>
.channel-connect-card {
  margin: 1.25rem 1rem;
  padding: 1.5rem 1.25rem;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(6, 182, 212, 0.35);
  border-radius: 16px;
  backdrop-filter: blur(16px);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.6), 0 0 20px rgba(6, 182, 212, 0.15);
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.connect-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.5rem;
}

.icon-bubble {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgba(6, 182, 212, 0.12);
  border: 1px solid rgba(6, 182, 212, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.25rem;
}

.text-cyan {
  color: #06b6d4;
}

.connect-title {
  font-size: 1.15rem;
  font-weight: 800;
  color: #f8fafc;
  margin: 0;
}

.connect-subtitle {
  font-size: 0.78rem;
  color: #94a3b8;
  line-height: 1.4;
  margin: 0;
  max-width: 300px;
}

.connect-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.input-wrapper {
  display: flex;
  align-items: center;
  background: #030712;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 10px;
  padding: 0.35rem 0.75rem;
  transition: border-color 0.2s ease;
}

.input-wrapper:focus-within {
  border-color: #06b6d4;
  box-shadow: 0 0 12px rgba(6, 182, 212, 0.3);
}

.input-prefix {
  font-family: 'Courier New', Courier, Monaco, monospace;
  font-weight: 800;
  color: #10b981;
  margin-right: 0.5rem;
  font-size: 0.95rem;
}

.slug-text-input {
  flex: 1;
  background: transparent;
  border: none;
  font-family: 'Courier New', Courier, Monaco, monospace;
  font-size: 0.85rem;
  font-weight: 700;
  color: #38bdf8;
  outline: none;
  padding: 0.4rem 0;
}

.slug-text-input::placeholder {
  color: #475569;
  font-weight: 500;
}

.btn-connect {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  background: linear-gradient(135deg, #06b6d4, #2563eb);
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 0.75rem 1rem;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(6, 182, 212, 0.35);
  transition: all 0.2s ease;
}

.btn-connect:hover:not(:disabled) {
  filter: brightness(1.15);
  transform: translateY(-1px);
}

.btn-connect:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.connect-alert {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.3);
  border-radius: 8px;
  padding: 0.6rem 0.75rem;
  font-size: 0.75rem;
  color: #fde68a;
  line-height: 1.35;
}

.connect-alert p {
  margin: 0;
}

.text-amber {
  color: #f59e0b;
}

.status-tray {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 0.45rem 0.75rem;
  font-size: 0.72rem;
}

.listening-info {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  overflow: hidden;
}

.tray-dot {
  color: #10b981;
  font-size: 0.6rem;
}

.tray-label {
  color: #64748b;
  font-weight: 600;
}

.tray-slug {
  font-family: 'Courier New', Courier, Monaco, monospace;
  color: #94a3b8;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.btn-retry-sync {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  padding: 0.2rem 0.5rem;
  color: #e2e8f0;
  font-size: 0.68rem;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.btn-retry-sync:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
}

.camera-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  font-size: 0.7rem;
  color: #64748b;
  text-align: center;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>
