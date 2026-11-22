<script setup lang="ts">
/**
 * @file StickRequiredScreen.vue
 * @description Gate displayed when an unprovisioned native TV or desktop browser opens `#display`.
 *
 * Shows a 6-digit label-free enrollment code so an owner in `#owner` can link this TV stick
 * to an inventory `TR-STICK-###` unit without printed QR labels or typing URLs on a remote.
 */

import { ref, computed, onMounted, onUnmounted } from 'vue';
import { Tv, ShieldAlert, ArrowLeft, RefreshCw } from 'lucide-vue-next';
import { useDisplayStore } from '../../stores/displayStore';
import { requestStickEnrollCode, pollStickEnrollCode } from '../../services/stickService';
import { provisionStickFromCredentials } from '../../composables/useStickRuntime';

const display = useDisplayStore();

const enrollCode = ref<string | null>(null);
const statusText = ref<string>('Waiting for owner enrollment from #owner...');
const isLoading = ref<boolean>(false);
let pollTimer: ReturnType<typeof setInterval> | null = null;

const formattedCode = computed(() => {
  if (!enrollCode.value || enrollCode.value.length !== 6) return '--- ---';
  return `${enrollCode.value.slice(0, 3)}-${enrollCode.value.slice(3)}`;
});

async function loadEnrollCode(): Promise<void> {
  isLoading.value = true;
  statusText.value = 'Requesting 6-digit enrollment code...';
  const res = await requestStickEnrollCode();
  isLoading.value = false;
  if (!res) {
    enrollCode.value = null;
    statusText.value = 'Offline or relay unreachable. Connect Wi-Fi and tap Refresh Code.';
    return;
  }
  enrollCode.value = res.code;
  statusText.value = 'In #owner → Hardware → Codes & Lock, enter this code to enroll this stick.';
}

async function pollOnce(): Promise<void> {
  if (!enrollCode.value) return;
  const res = await pollStickEnrollCode(enrollCode.value);
  if (res.status === 'EXPIRED') {
    await loadEnrollCode();
    return;
  }
  if (res.status === 'PAIRED' && res.stickProvision) {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
    provisionStickFromCredentials(res.stickProvision.stickId, res.stickProvision.stickKey);
  }
}

function handleReturnHome(): void {
  display.toggleTvMode(false);
}

onMounted(async () => {
  await loadEnrollCode();
  pollTimer = setInterval(() => void pollOnce(), 2500);
});

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer);
});
</script>

<template>
  <div class="stick-gate-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="stick-req-title">
    <div class="stick-gate-card">
      <div class="stick-gate-icon-row">
        <Tv :size="28" class="text-cyan-400" />
        <ShieldAlert :size="24" class="text-amber-400" />
      </div>

      <h1 id="stick-req-title" class="stick-gate-title">
        TableRun TV Stick Required
      </h1>

      <p class="stick-gate-desc">
        Overhead Bar TV Signage (<code>#display</code>) is restricted to provisioned
        <strong>TableRun Streaming Sticks</strong> (<code>TR-STICK-###</code>).
      </p>

      <div class="stick-enroll-box">
        <span class="stick-enroll-label">6-DIGIT STICK ENROLL CODE</span>
        <div class="stick-enroll-code">{{ formattedCode }}</div>
        <p class="stick-enroll-hint">{{ statusText }}</p>
      </div>

      <div class="stick-gate-actions">
        <button type="button" class="stick-gate-secondary-btn" :disabled="isLoading" @click="loadEnrollCode">
          <RefreshCw :size="16" />
          <span>Refresh Code</span>
        </button>
        <button type="button" class="stick-gate-home-btn" @click="handleReturnHome">
          <ArrowLeft :size="16" />
          <span>Return to TableRun</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stick-gate-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: radial-gradient(circle at top, #0f172a 0%, #020617 75%);
  color: #f8fafc;
}

.stick-gate-card {
  max-width: 560px;
  width: 100%;
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.3);
  border-radius: 18px;
  padding: 32px;
  text-align: center;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
}

.stick-gate-icon-row {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px;
  border-radius: 9999px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.3);
  margin-bottom: 16px;
}

.stick-gate-title {
  margin: 0 0 10px;
  font-size: 1.5rem;
  font-weight: 800;
  color: #f8fafc;
}

.stick-gate-desc {
  margin: 0 0 18px;
  font-size: 0.96rem;
  line-height: 1.5;
  color: #cbd5e1;
}

.stick-enroll-box {
  background: rgba(2, 6, 23, 0.78);
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 22px;
}

.stick-enroll-label {
  display: block;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  color: #38bdf8;
  margin-bottom: 6px;
}

.stick-enroll-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 2.25rem;
  font-weight: 900;
  letter-spacing: 0.12em;
  color: #f8fafc;
  margin-bottom: 8px;
}

.stick-enroll-hint {
  margin: 0;
  font-size: 0.85rem;
  color: #94a3b8;
}

.stick-gate-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}

.stick-gate-home-btn,
.stick-gate-secondary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  min-width: 44px;
  padding: 10px 18px;
  border-radius: 10px;
  font-size: 0.92rem;
  font-weight: 700;
  cursor: pointer;
}

.stick-gate-home-btn {
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
}

.stick-gate-secondary-btn {
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(30, 41, 59, 0.8);
  color: #e2e8f0;
}
</style>
