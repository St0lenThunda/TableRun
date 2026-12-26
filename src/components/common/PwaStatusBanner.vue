<script setup lang="ts">
/**
 * PwaStatusBanner.vue
 *
 * Real-time connectivity and Progressive Web App status overlays:
 * 1. Offline Mode Indicator: Informs director that local IndexedDB is safely active.
 * 2. Update Available Banner: Prompts director to activate new version with 1-click reload.
 * 3. Quick Install Banner: Non-intrusive prompt to install TableRun on mobile/desktop.
 */
import { computed } from 'vue'
import { WifiOff, Download, RefreshCw, X, Sparkles, CheckCircle2 } from 'lucide-vue-next'
import { usePwaStore } from '../../stores/pwaStore'
import { useAppI18n } from '../../i18n'

const { t } = useAppI18n()
const pwaStore = usePwaStore()

/**
 * Whether the offline indicator pill should be visible.
 */
const showOfflineNotice = computed(() => !pwaStore.isOnline)

/**
 * Triggers installation prompt.
 */
async function handleInstall(): Promise<void> {
  await pwaStore.promptInstall()
}

/**
 * Triggers application reload to activate updated service worker.
 */
async function handleReload(): Promise<void> {
  await pwaStore.reloadApp()
}

/**
 * Dismisses update notification.
 */
function handleDismissUpdate(): void {
  pwaStore.dismissRefresh()
}
</script>

<template>
  <aside class="pwa-status-container" :aria-label="t('commonModals.pwa.ariaLabel')">
    <!-- 1. Offline Indicator Ribbon -->
    <Transition name="slide-up">
      <div v-if="showOfflineNotice" class="offline-pill" role="status">
        <WifiOff :size="16" class="status-icon pulse-amber" />
        <div class="pill-text">
          <span class="pill-title">{{ t('commonModals.pwa.offlineTitle') }}</span>
          <span class="pill-desc">{{ t('commonModals.pwa.offlineDesc') }}</span>
        </div>
        <span class="dexie-badge">
          <CheckCircle2 :size="12" />
          {{ t('commonModals.pwa.indexedDbBadge') }}
        </span>
      </div>
    </Transition>

    <!-- 2. Install App Pill (When installable) -->
    <Transition name="slide-up">
      <div v-if="pwaStore.isInstallable && !pwaStore.isInstalled" class="install-pill" role="status">
        <Download :size="16" class="text-cyan pulse-cyan" />
        <div class="pill-text">
          <span class="pill-title">{{ t('commonModals.pwa.installTitle') }}</span>
          <span class="pill-desc">{{ t('commonModals.pwa.installDesc') }}</span>
        </div>
        <button type="button" class="btn-install-cta" @click="handleInstall">
          {{ t('commonModals.pwa.installBtn') }}
        </button>
      </div>
    </Transition>

    <!-- 3. New Version Available Toast -->
    <Transition name="slide-up">
      <div v-if="pwaStore.needRefresh" class="update-toast" role="alert">
        <div class="toast-header">
          <Sparkles :size="18" class="text-cyan" />
          <div class="toast-title-group">
            <span class="toast-title">{{ t('commonModals.pwa.updateTitle') }}</span>
            <span class="toast-subtitle">{{ t('commonModals.pwa.updateDesc') }}</span>
          </div>
          <button
            type="button"
            class="dismiss-btn"
            :title="t('commonModals.pwa.dismissTitle')"
            @click="handleDismissUpdate"
          >
            <X :size="16" />
          </button>
        </div>

        <div class="toast-actions">
          <button type="button" class="btn-refresh" @click="handleReload">
            <RefreshCw :size="14" />
            {{ t('commonModals.pwa.reloadBtn') }}
          </button>
          <button type="button" class="btn-later" @click="handleDismissUpdate">
            {{ t('commonModals.pwa.laterBtn') }}
          </button>
        </div>
      </div>
    </Transition>
  </aside>
</template>

<style scoped>
.pwa-status-container {
  position: fixed;
  bottom: 1.5rem;
  right: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  z-index: 9990;
  pointer-events: none;
}

/* Offline Pill */
.offline-pill {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem 1rem;
  background: rgba(26, 18, 9, 0.92);
  border: 1px solid rgba(245, 158, 11, 0.4);
  backdrop-filter: blur(16px);
  border-radius: 9999px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6), 0 0 16px rgba(245, 158, 11, 0.2);
  color: #fef3c7;
}

.status-icon {
  flex-shrink: 0;
  color: #fbbf24;
}

.pulse-amber {
  animation: pulseAmber 2s infinite ease-in-out;
}

@keyframes pulseAmber {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.6; transform: scale(0.92); }
}

/* Install Pill */
.install-pill {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.55rem 0.9rem;
  background: rgba(10, 20, 36, 0.92);
  border: 1px solid rgba(6, 182, 212, 0.35);
  backdrop-filter: blur(16px);
  border-radius: 9999px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6), 0 0 16px rgba(6, 182, 212, 0.15);
  color: #f1f5f9;
}

.pulse-cyan {
  animation: pulseCyan 2.2s infinite ease-in-out;
}

@keyframes pulseCyan {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.7; transform: scale(0.92); }
}

.btn-install-cta {
  background: linear-gradient(135deg, #06b6d4, #2563eb);
  color: #ffffff;
  border: none;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.3rem 0.65rem;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-install-cta:hover {
  filter: brightness(1.15);
}

.pill-text {
  display: flex;
  flex-direction: column;
  font-size: 0.78rem;
  line-height: 1.2;
}

.pill-title {
  font-weight: 700;
  color: #f8fafc;
  letter-spacing: 0.02em;
}

.pill-desc {
  font-size: 0.7rem;
  color: #94a3b8;
}

.dexie-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.68rem;
  font-family: 'JetBrains Mono', monospace;
  font-weight: 600;
  color: #10b981;
  background: rgba(16, 185, 129, 0.15);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  border: 1px solid rgba(16, 185, 129, 0.3);
}

/* Update Toast */
.update-toast {
  pointer-events: auto;
  width: 320px;
  padding: 1rem;
  background: rgba(15, 23, 42, 0.94);
  border: 1px solid rgba(6, 182, 212, 0.35);
  backdrop-filter: blur(20px);
  border-radius: 14px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.7), 0 0 20px rgba(6, 182, 212, 0.2);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.toast-header {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
}

.text-cyan {
  color: #06b6d4;
  margin-top: 0.15rem;
}

.toast-title-group {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.toast-title {
  font-size: 0.88rem;
  font-weight: 700;
  color: #f8fafc;
}

.toast-subtitle {
  font-size: 0.76rem;
  color: #94a3b8;
  line-height: 1.3;
}

.dismiss-btn {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 0.2rem;
  border-radius: 4px;
  transition: all 0.15s ease;
}

.dismiss-btn:hover {
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.08);
}

.toast-actions {
  display: flex;
  gap: 0.5rem;
}

.btn-refresh {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.5rem 0.85rem;
  background: linear-gradient(135deg, #06b6d4, #2563eb);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(6, 182, 212, 0.3);
  transition: all 0.15s ease;
}

.btn-refresh:hover {
  filter: brightness(1.12);
  transform: translateY(-1px);
}

.btn-later {
  padding: 0.5rem 0.85rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-later:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
}

/* Slide Transitions */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.slide-up-enter-from,
.slide-up-leave-to {
  opacity: 0;
  transform: translateY(16px) scale(0.96);
}
</style>
