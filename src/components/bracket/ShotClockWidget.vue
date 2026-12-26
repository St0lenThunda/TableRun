<script setup lang="ts">
/**
 * @file ShotClockWidget.vue
 * @description Broadcast-quality tournament shot clock with circular SVG progress ring,
 * official BCA/WPA countdown warnings, extension banks, match stopwatch, and audio synthesizer.
 */

import { computed } from 'vue';
import { useShotClock } from '../../composables/useShotClock';
import { isSoundMuted } from '../../utils/audioSynthesizer';
import type { Match } from '../../types/bracket';
import { useAppI18n } from '../../i18n';
import {
  Play,
  Pause,
  RotateCcw,
  Zap,
  Volume2,
  VolumeX,
  X,
  PlusCircle,
  Clock,
  User,
} from 'lucide-vue-next';

const { t } = useAppI18n();

const props = defineProps<{
  match?: Match | null;
  tableName?: string | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

// Initialize shot clock with standard 30s, 60s break, 1 extension each, and keyboard hotkeys
const clock = useShotClock({
  defaultDuration: 30,
  breakDuration: 60,
  warningThreshold: 10,
  urgentThreshold: 5,
  extensionsPerPlayer: 1,
  enableHotkeys: true,
});

// SVG Progress Ring Geometry
const radius = 64;
const circumference = 2 * Math.PI * radius; // ~402.12
const strokeDashoffset = computed(() => {
  const percent = clock.progressPercent.value / 100;
  return circumference * (1 - percent);
});

// Dynamic color tokens based on urgency
const ringColorClass = computed(() => {
  if (clock.isExpired.value) return 'ring-expired';
  if (clock.isUrgent.value) return 'ring-urgent';
  if (clock.isWarning.value) return 'ring-warning';
  return 'ring-normal';
});

function toggleSound() {
  isSoundMuted.value = !isSoundMuted.value;
}
</script>

<template>
  <div class="shot-clock-card">
    <!-- Header Bar -->
    <div class="clock-header">
      <div class="header-title-group">
        <span class="clock-tag">{{ t('bracket.shotClock.officialTag') }}</span>
        <h4 class="clock-title">
          {{ tableName ? tableName : (match ? t('bracket.shotClock.matchCode', { code: match.code }) : t('bracket.shotClock.tableTimer')) }}
        </h4>
      </div>

      <div class="header-controls">
        <!-- Match Stopwatch -->
        <div class="match-elapsed" :title="t('bracket.shotClock.elapsedTitle')">
          <Clock :size="12" />
          <span>{{ clock.formattedMatchElapsed }}</span>
        </div>

        <!-- Audio Mute Toggle -->
        <button
          type="button"
          class="btn-icon"
          :title="isSoundMuted ? t('bracket.shotClock.unmuteTitle') : t('bracket.shotClock.muteTitle')"
          @click="toggleSound"
        >
          <VolumeX v-if="isSoundMuted" :size="14" class="text-muted" />
          <Volume2 v-else :size="14" class="text-cyan" />
        </button>

        <!-- Close Widget -->
        <button
          type="button"
          class="btn-icon btn-close"
          :title="t('bracket.shotClock.closeTitle')"
          @click="emit('close')"
        >
          <X :size="15" />
        </button>
      </div>
    </div>

    <!-- Active Shooter Selector (if match competitors exist) -->
    <div v-if="match" class="shooters-row">
      <button
        type="button"
        class="shooter-btn"
        :class="{ active: clock.activeShooter.value === 1 }"
        @click="clock.switchShooter(1)"
      >
        <User :size="11" />
        <span class="shooter-name">{{ match.player1.player?.name ?? t('bracket.floorView.player1') }}</span>
        <div class="ext-dots" :title="t('bracket.shotClock.extRemainingTitle')">
          <span
            v-for="i in 1"
            :key="i"
            class="dot"
            :class="{ active: clock.player1Extensions.value >= i }"
          ></span>
        </div>
      </button>

      <span class="vs-label">{{ t('common.vs') }}</span>

      <button
        type="button"
        class="shooter-btn"
        :class="{ active: clock.activeShooter.value === 2 }"
        @click="clock.switchShooter(2)"
      >
        <User :size="11" />
        <span class="shooter-name">{{ match.player2.player?.name ?? t('bracket.floorView.player2') }}</span>
        <div class="ext-dots" :title="t('bracket.shotClock.extRemainingTitle')">
          <span
            v-for="i in 1"
            :key="i"
            class="dot"
            :class="{ active: clock.player2Extensions.value >= i }"
          ></span>
        </div>
      </button>
    </div>

    <!-- Central Circular Countdown Display -->
    <div class="timer-center" :class="ringColorClass">
      <div class="svg-gauge-container">
        <svg class="progress-ring" width="160" height="160" viewBox="0 0 160 160">
          <!-- Background Track -->
          <circle
            class="progress-ring-bg"
            stroke="rgba(255, 255, 255, 0.08)"
            stroke-width="8"
            fill="transparent"
            r="64"
            cx="80"
            cy="80"
          />
          <!-- Active Animated Countdown Stroke -->
          <circle
            class="progress-ring-stroke"
            stroke-width="8"
            stroke-linecap="round"
            fill="transparent"
            r="64"
            cx="80"
            cy="80"
            :stroke-dasharray="`${circumference} ${circumference}`"
            :style="{ strokeDashoffset: `${strokeDashoffset}` }"
          />
        </svg>

        <!-- Center Numerical Digits & Status -->
        <div class="timer-digits-wrapper" @click="clock.toggle">
          <span class="timer-digits">{{ clock.formattedCountdown }}</span>
          <span v-if="clock.isExpired.value" class="status-sub alert-expired">{{ t('bracket.shotClock.timeFoul') }}</span>
          <span v-else-if="clock.isExtensionActive.value" class="status-sub alert-ext">{{ t('bracket.shotClock.extBadge') }}</span>
          <span v-else-if="clock.isPaused.value" class="status-sub text-muted">{{ t('common.paused').toUpperCase() }}</span>
          <span v-else-if="clock.isRunning.value" class="status-sub text-cyan">{{ t('bracket.shotClock.countdown') }}</span>
          <span v-else class="status-sub text-muted">{{ t('common.ready').toUpperCase() }}</span>
        </div>
      </div>
    </div>

    <!-- Quick Action Triggers -->
    <div class="clock-actions-grid">
      <!-- Start / Pause Main Toggle -->
      <button
        type="button"
        class="action-btn btn-primary"
        :class="{ 'btn-pause': clock.isRunning.value }"
        @click="clock.toggle"
      >
        <Pause v-if="clock.isRunning.value" :size="16" />
        <Play v-else :size="16" />
        <span>{{ clock.isRunning.value ? t('bracket.shotClock.pauseSpace') : t('bracket.shotClock.startSpace') }}</span>
      </button>

      <!-- Standard 30s Reset -->
      <button
        type="button"
        class="action-btn btn-secondary"
        :title="t('bracket.shotClock.shot30Title')"
        @click="clock.reset(30)"
      >
        <RotateCcw :size="13" />
        <span>{{ t('bracket.shotClock.shot30') }}</span>
      </button>

      <!-- 60s Break Reset -->
      <button
        type="button"
        class="action-btn btn-secondary"
        :title="t('bracket.shotClock.break60Title')"
        @click="clock.resetToBreak"
      >
        <Zap :size="13" />
        <span>{{ t('bracket.shotClock.break60') }}</span>
      </button>

      <!-- Call +30s Extension -->
      <button
        type="button"
        class="action-btn btn-extension"
        :disabled="
          (clock.activeShooter.value === 1 && clock.player1Extensions.value <= 0) ||
          (clock.activeShooter.value === 2 && clock.player2Extensions.value <= 0)
        "
        :title="t('bracket.shotClock.ext30Title')"
        @click="clock.callExtension()"
      >
        <PlusCircle :size="13" />
        <span>{{ t('bracket.shotClock.ext30') }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.shot-clock-card {
  background: #0c1222;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 14px;
  padding: 16px;
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.8), 0 0 24px rgba(6, 182, 212, 0.12);
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 320px;
  user-select: none;
}

.clock-header { display: flex; align-items: center; justify-content: space-between; }
.header-title-group { display: flex; flex-direction: column; gap: 1px; }
.clock-tag { font-size: 8.5px; font-weight: 800; letter-spacing: 0.8px; color: #38bdf8; }
.clock-title { margin: 0; font-size: 13px; font-weight: 700; color: #f1f5f9; }
.header-controls { display: flex; align-items: center; gap: 6px; }

.match-elapsed {
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
  background: rgba(255, 255, 255, 0.05);
  padding: 3px 6px;
  border-radius: 5px;
}

.btn-icon {
  background: transparent;
  border: none;
  color: #94a3b8;
  padding: 4px;
  border-radius: 5px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.btn-icon:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }

.shooters-row {
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(0, 0, 0, 0.35);
  padding: 4px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.shooter-btn {
  flex: 1;
  background: transparent;
  border: 1px solid transparent;
  color: #94a3b8;
  padding: 5px 8px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  font-size: 11px;
  font-weight: 600;
  overflow: hidden;
  transition: all 0.15s ease;
}
.shooter-btn:hover { background: rgba(255, 255, 255, 0.05); color: #e2e8f0; }
.shooter-btn.active {
  background: rgba(6, 182, 212, 0.18);
  border-color: rgba(6, 182, 212, 0.4);
  color: #38bdf8;
}
.shooter-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 90px; }
.vs-label { font-size: 9px; font-weight: 800; color: #475569; }
.ext-dots { display: flex; gap: 3px; }
.dot { width: 5px; height: 5px; border-radius: 50%; background: #334155; }
.dot.active { background: #fbbf24; box-shadow: 0 0 5px #fbbf24; }

/* Center Circular Countdown */
.timer-center { display: flex; align-items: center; justify-content: center; padding: 6px 0; }
.svg-gauge-container { position: relative; width: 160px; height: 160px; display: flex; align-items: center; justify-content: center; }
.progress-ring { transform: rotate(-90deg); transform-origin: 50% 50%; }
.progress-ring-stroke { transition: stroke-dashoffset 0.05s linear, stroke 0.25s ease; }

/* Ring Urgency Color Themes */
.ring-normal .progress-ring-stroke { stroke: #06b6d4; filter: drop-shadow(0 0 6px rgba(6, 182, 212, 0.6)); }
.ring-normal .timer-digits { color: #38bdf8; text-shadow: 0 0 14px rgba(56, 189, 248, 0.5); }
.ring-warning .progress-ring-stroke { stroke: #f59e0b; filter: drop-shadow(0 0 8px rgba(245, 158, 11, 0.7)); }
.ring-warning .timer-digits { color: #fbbf24; text-shadow: 0 0 16px rgba(251, 191, 36, 0.6); }
.ring-urgent .progress-ring-stroke { stroke: #ef4444; filter: drop-shadow(0 0 10px rgba(239, 68, 68, 0.9)); }
.ring-urgent .timer-digits { color: #f87171; text-shadow: 0 0 18px rgba(248, 113, 113, 0.8); animation: pulse-digits 0.5s infinite alternate; }
.ring-expired .progress-ring-stroke { stroke: #dc2626; }
.ring-expired .timer-digits { color: #f87171; animation: flash-red 0.3s infinite; }

@keyframes pulse-digits { from { transform: scale(1); } to { transform: scale(1.04); } }
@keyframes flash-red { 0% { opacity: 1; } 50% { opacity: 0.3; } 100% { opacity: 1; } }

.timer-digits-wrapper {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.timer-digits { font-family: var(--mono); font-size: 52px; font-weight: 900; line-height: 1; }
.status-sub { font-size: 10px; font-weight: 800; letter-spacing: 0.8px; margin-top: 4px; }
.status-sub.alert-expired { color: #ef4444; }
.status-sub.alert-ext { color: #fbbf24; }

/* Action Grid */
.clock-actions-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.action-btn {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  padding: 8px 10px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.action-btn:hover:not(:disabled) { background: rgba(255, 255, 255, 0.1); color: #fff; }
.action-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.btn-primary {
  grid-column: span 2;
  background: rgba(6, 182, 212, 0.2);
  border-color: rgba(6, 182, 212, 0.45);
  color: #38bdf8;
  padding: 10px;
  font-size: 12.5px;
}
.btn-primary:hover:not(:disabled) { background: rgba(6, 182, 212, 0.3); }
.btn-primary.btn-pause { background: rgba(245, 158, 11, 0.2); border-color: rgba(245, 158, 11, 0.4); color: #fbbf24; }
.btn-primary.btn-pause:hover { background: rgba(245, 158, 11, 0.3); }

.btn-extension { color: #fbbf24; border-color: rgba(245, 158, 11, 0.3); background: rgba(245, 158, 11, 0.08); }
.btn-extension:hover:not(:disabled) { background: rgba(245, 158, 11, 0.18); }
.text-cyan { color: #38bdf8; }
.text-muted { color: #64748b; }
</style>
