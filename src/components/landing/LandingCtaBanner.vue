<script setup lang="ts">
/**
 * @file LandingCtaBanner.vue
 * @description High-conversion bottom call-to-action banner for the landing page.
 * Encourages tournament directors to launch a tournament or try an instant demo.
 */

import { Sparkles, Trophy } from 'lucide-vue-next'

defineProps<{
  isLeagueEntitled?: boolean
}>()

defineEmits<{
  (e: 'createTournament'): void
  (e: 'openLeague'): void
}>()
</script>

<template>
  <section class="bottom-cta-section">
    <div class="bottom-cta-card">
      <div class="cta-glow"></div>
      <h2 class="bottom-cta-title">Ready to Elevate Your Next Tournament or League?</h2>
      <p class="bottom-cta-desc">
        Free forever up to 16 players, zero mid-tournament lockouts, and 100% offline-ready.
        Set up your bracket or 14-week league season in 60 seconds and let TableRun manage the room.
      </p>

      <div class="bottom-cta-buttons">
        <button
          type="button"
          class="btn-cta-lg primary"
          @click="$emit('createTournament')"
        >
          <Sparkles :size="16" />
          <span>Create Tournament Now</span>
        </button>

        <button
          v-if="isLeagueEntitled"
          type="button"
          class="btn-cta-lg secondary"
          @click="$emit('openLeague')"
        >
          <Trophy :size="15" />
          <span>Open League Night Suite</span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.bottom-cta-section {
  max-width: 960px;
  margin: 0 auto;
  padding: 0 24px 80px;
}

.bottom-cta-card {
  background: linear-gradient(135deg, rgba(20, 26, 46, 0.95), rgba(10, 14, 26, 0.95));
  border: 1px solid rgba(6, 182, 212, 0.3);
  border-radius: 20px;
  padding: 48px 32px;
  text-align: center;
  position: relative;
  overflow: hidden;
  box-shadow: 0 20px 50px -10px rgba(0, 0, 0, 0.8), 0 0 30px rgba(6, 182, 212, 0.15);
}

.bottom-cta-title {
  font-size: clamp(24px, 3.5vw, 34px);
  font-weight: 800;
  color: #f8fafc;
  margin: 0 0 12px;
}

.bottom-cta-desc {
  font-size: 15px;
  color: #94a3b8;
  max-width: 600px;
  margin: 0 auto 28px;
  line-height: 1.6;
}

.bottom-cta-buttons {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  flex-wrap: wrap;
}

.btn-cta-lg {
  padding: 13px 26px;
  font-size: 14px;
  font-weight: 700;
  border-radius: 12px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s;
  border: none;
  min-height: 48px;
  user-select: none;
}

.btn-cta-lg:active {
  transform: scale(0.97) !important;
}

.btn-cta-lg.primary {
  background: linear-gradient(135deg, #0284c7, #06b6d4);
  color: #fff;
  box-shadow: 0 4px 18px rgba(6, 182, 212, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.25);
  position: relative;
  overflow: hidden;
}

.btn-cta-lg.primary::after {
  content: '';
  position: absolute;
  top: -50%;
  left: -50%;
  width: 200%;
  height: 200%;
  background: linear-gradient(
    60deg,
    transparent 35%,
    rgba(255, 255, 255, 0.3) 50%,
    transparent 65%
  );
  transform: rotate(25deg);
  animation: cta-shimmer 3.8s infinite;
  pointer-events: none;
}

@keyframes cta-shimmer {
  0% { transform: translateX(-100%) rotate(25deg); }
  22%, 100% { transform: translateX(100%) rotate(25deg); }
}

.btn-cta-lg.primary:hover {
  filter: brightness(1.15);
  transform: translateY(-2px);
  box-shadow: 0 8px 30px rgba(6, 182, 212, 0.65), 0 0 16px rgba(6, 182, 212, 0.4);
}

.btn-cta-lg.secondary {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #e2e8f0;
}

.btn-cta-lg.secondary:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  transform: translateY(-2px);
}
</style>
