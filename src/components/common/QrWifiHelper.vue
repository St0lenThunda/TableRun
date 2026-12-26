<script setup lang="ts">
/**
 * @file QrWifiHelper.vue
 * @description Sub-component for QrShareModal displaying active Wi-Fi LAN IP status,
 * manual IP override input, and auto-LAN reset shortcuts.
 */

import { Wifi, RotateCcw } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();

defineProps<{
  isLocalhost: boolean;
  isUsingAutoLan: boolean;
  autoLanIp: string | null;
  overrideHost: string;
  isEditingHost: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:overrideHost', val: string): void;
  (e: 'update:isEditingHost', val: boolean): void;
  (e: 'reset'): void;
}>();
</script>

<template>
  <div v-if="isLocalhost" class="wifi-banner" :class="{ 'wifi-auto': isUsingAutoLan }">
    <Wifi :size="14" class="wifi-icon" />

    <!-- Case A: Auto-detected LAN IP is actively in use -->
    <div v-if="isUsingAutoLan && !isEditingHost" class="wifi-content">
      <div class="wifi-status-row">
        <span class="wifi-badge">{{ t('commonModals.qrWifi.autoBadge') }}</span>
        <span class="wifi-text">
          {{ t('commonModals.qrWifi.autoTextPre') }}<strong>{{ autoLanIp }}</strong>{{ t('commonModals.qrWifi.autoTextPost') }}
        </span>
      </div>
      <button
        type="button"
        class="btn-text-action"
        @click="emit('update:isEditingHost', true)"
      >
        {{ t('commonModals.qrWifi.changeIp') }}
      </button>
    </div>

    <!-- Case B: Custom manual override in place -->
    <div v-else-if="overrideHost && !isEditingHost" class="wifi-content">
      <div class="wifi-status-row">
        <span class="wifi-badge custom">{{ t('commonModals.qrWifi.customBadge') }}</span>
        <span class="wifi-text">
          {{ t('commonModals.qrWifi.customTextPre') }}<strong>{{ overrideHost }}</strong>
        </span>
      </div>
      <div class="btn-group-inline">
        <button
          type="button"
          class="btn-text-action"
          @click="emit('update:isEditingHost', true)"
        >
          {{ t('common.edit') }}
        </button>
        <button
          type="button"
          class="btn-text-action highlight"
          :title="t('commonModals.qrWifi.resetTitle')"
          @click="emit('reset')"
        >
          <RotateCcw :size="11" />
          <span>{{ t('commonModals.qrWifi.reset') }}</span>
        </button>
      </div>
    </div>

    <!-- Case C: Editing manual IP override -->
    <div v-else-if="isEditingHost" class="wifi-edit-row">
      <input
        :value="overrideHost"
        type="text"
        :placeholder="t('commonModals.qrWifi.ipPlaceholder')"
        class="ip-input"
        autofocus
        @input="emit('update:overrideHost', ($event.target as HTMLInputElement).value)"
        @keyup.enter="emit('update:isEditingHost', false)"
      />
      <button type="button" class="btn-action-small primary" @click="emit('update:isEditingHost', false)">
        {{ t('commonModals.qrWifi.apply') }}
      </button>
      <button type="button" class="btn-action-small" @click="emit('update:isEditingHost', false)">
        {{ t('commonModals.qrWifi.cancel') }}
      </button>
    </div>

    <!-- Case D: Loopback with no discoverable LAN IP -->
    <div v-else class="wifi-content">
      <span class="wifi-text">
        {{ t('commonModals.qrWifi.loopbackText') }}
      </span>
      <button
        type="button"
        class="btn-text-action"
        @click="emit('update:isEditingHost', true)"
      >
        {{ t('commonModals.qrWifi.enterIp') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.wifi-banner {
  width: 100%;
  margin-top: 0.35rem;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.75rem;
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.25);
  border-radius: 8px;
  font-size: 0.72rem;
  color: #fde68a;
  transition: all 0.2s ease;
}

.wifi-banner.wifi-auto {
  background: rgba(6, 182, 212, 0.08);
  border: 1px solid rgba(6, 182, 212, 0.3);
  color: #a5f3fc;
}

.wifi-icon {
  flex-shrink: 0;
  color: #06b6d4;
}

.wifi-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.wifi-status-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.wifi-badge {
  font-size: 0.62rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  background: rgba(6, 182, 212, 0.2);
  color: #22d3ee;
  border: 1px solid rgba(6, 182, 212, 0.4);
}

.wifi-badge.custom {
  background: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
  border-color: rgba(245, 158, 11, 0.4);
}

.wifi-text {
  font-size: 0.72rem;
  line-height: 1.25;
}

.wifi-text strong {
  font-family: 'JetBrains Mono', monospace;
  font-weight: 700;
  color: #ffffff;
}

.btn-group-inline {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.btn-text-action {
  background: none;
  border: none;
  padding: 0.2rem 0.4rem;
  color: #38bdf8;
  font-size: 0.7rem;
  font-weight: 600;
  cursor: pointer;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  transition: background 0.15s ease;
}

.btn-text-action:hover {
  background: rgba(56, 189, 248, 0.15);
  text-decoration: underline;
}

.btn-text-action.highlight {
  color: #fbbf24;
}

.btn-text-action.highlight:hover {
  background: rgba(245, 158, 11, 0.15);
}

.wifi-edit-row {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  width: 100%;
}

.ip-input {
  flex: 1;
  background: rgba(0, 0, 0, 0.6);
  border: 1px solid rgba(6, 182, 212, 0.4);
  border-radius: 5px;
  color: #ffffff;
  padding: 0.25rem 0.45rem;
  font-size: 0.72rem;
  font-family: 'JetBrains Mono', monospace;
  outline: none;
}

.btn-action-small {
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 5px;
  padding: 0.25rem 0.55rem;
  font-size: 0.68rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-action-small:hover {
  background: rgba(255, 255, 255, 0.15);
}

.btn-action-small.primary {
  background: #0284c7;
  border-color: #0284c7;
  color: #ffffff;
}

.btn-action-small.primary:hover {
  background: #0369a1;
}
</style>
