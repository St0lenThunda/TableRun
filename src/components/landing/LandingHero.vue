<script setup lang="ts">
/**
 * @file LandingHero.vue
 * @description High-impact hero section for the TableRun landing page.
 * Highlights the core value propositions: Double/Single Elimination,
 * Automated Table Allocation, Wireless TV Kiosks, and Mobile Player Sync.
 * Provides primary CTAs to launch tournament setup or try a live demo.
 */

import { computed } from 'vue'
import { useBracketStore } from '../../stores/bracketStore'
import { useDisplayStore } from '../../stores/displayStore'
import { useSetupStore } from '../../stores/setupStore'
import { useChampsLeagueStore } from '../../packages/champs-league'
import {
  Sparkles,
  Trophy,
  Zap,
  Play,
  ArrowRight,
  Tv,
  Smartphone,
  ShieldCheck,
  FileSpreadsheet,
} from 'lucide-vue-next'
import LandingHeroPreviewCard from './LandingHeroPreviewCard.vue'

const bracketStore = useBracketStore()
const displayStore = useDisplayStore()
const setupStore = useSetupStore()
const champsLeagueStore = useChampsLeagueStore()

/** Whether a tournament is already in progress in local storage */
const hasActiveTournament = computed(() => {
  return !!bracketStore.activeTournament && bracketStore.matches.length > 0
})

/**
 * Initiates an 8-player live demo tournament and switches to the live bracket view.
 */
async function handleLaunchDemo() {
  await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '8-BALL', 3)
  displayStore.toggleLandingMode(false)
}

/**
 * Opens the comprehensive tournament creation modal.
 */
function handleCreateTournament() {
  setupStore.openModal()
}

/**
 * Launches the official Champ's 8-Ball League Suite directly from root.
 */
function handleOpenLeague() {
  if (typeof window !== 'undefined') {
    window.location.hash = '#league'
  }
  champsLeagueStore.openModal()
}

/**
 * Returns to the existing live tournament bracket.
 */
function handleResumeTournament() {
  displayStore.toggleLandingMode(false)
}
</script>

<template>
  <section class="hero-section">
    <!-- Active Tournament Resumption Banner -->
    <div v-if="hasActiveTournament" class="active-tourney-banner">
      <div class="banner-status">
        <span class="live-dot"></span>
        <span class="banner-label">Active Tournament in Progress:</span>
        <strong class="banner-name">{{ bracketStore.activeTournament?.name }}</strong>
        <span class="banner-meta">({{ bracketStore.completedMatchesCount }}/{{ bracketStore.playableMatchesTotal }} matches completed)</span>
      </div>
      <button
        type="button"
        class="banner-resume-btn"
        @click="handleResumeTournament"
      >
        <span>Return to Live Bracket</span>
        <ArrowRight :size="14" />
      </button>
    </div>

    <!-- Badge -->
    <div class="hero-badge">
      <Sparkles :size="14" class="badge-icon" />
      <span>TableRun v0.30.0 • The Modern Tournament Management Engine</span>
    </div>

    <!-- Main Title & Copy -->
    <h1 class="hero-title">
      Run Flawless Tournaments.<br />
      <span class="gradient-text">Eliminate Venue Chaos.</span>
    </h1>

    <p class="hero-subtitle">
      Professional double and single elimination brackets with intelligent automated table allocation,
      real-time wireless Bar TV signage, and instant mobile phone updates for players.
      Engineered for pool halls, league operators, and tournament directors.
    </p>

    <!-- Call to Action Buttons -->
    <div class="hero-actions">
      <button
        type="button"
        class="btn-cta primary"
        @click="handleCreateTournament"
      >
        <Sparkles :size="16" />
        <span>Create Tournament</span>
      </button>

      <button
        type="button"
        class="btn-cta league"
        title="Open Champ's 8-Ball League score sheets, 14-week schedule & dues ledger"
        @click="handleOpenLeague"
      >
        <FileSpreadsheet :size="15" />
        <span>League Suite</span>
      </button>

      <button
        type="button"
        class="btn-cta secondary"
        @click="handleLaunchDemo"
      >
        <Play :size="15" />
        <span>Try Live Demo</span>
      </button>

      <button
        v-if="hasActiveTournament"
        type="button"
        class="btn-cta resume"
        @click="handleResumeTournament"
      >
        <Trophy :size="15" />
        <span>Resume Live Bracket</span>
      </button>
    </div>

    <!-- Interactive Live Match Simulation Showcase -->
    <LandingHeroPreviewCard />

    <!-- Highlighted Feature Badges Bar -->
    <div class="hero-badges-bar">
      <div class="badge-item">
        <Zap :size="14" class="text-emerald" />
        <span>Auto-Assign Tables</span>
      </div>
      <div class="badge-divider"></div>
      <div class="badge-item">
        <Tv :size="14" class="text-cyan" />
        <span>Overhead Bar TV Kiosk</span>
      </div>
      <div class="badge-divider"></div>
      <div class="badge-item">
        <Smartphone :size="14" class="text-purple" />
        <span>Player Phone Sync</span>
      </div>
      <div class="badge-divider"></div>
      <div class="badge-item">
        <ShieldCheck :size="14" class="text-amber" />
        <span>100% Offline PWA</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 48px 24px 32px;
  max-width: 960px;
  margin: 0 auto;
}

.active-tourney-banner {
  width: 100%;
  max-width: 820px;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.35);
  border-radius: 12px;
  padding: 10px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 28px;
  gap: 12px;
  backdrop-filter: blur(12px);
}

.banner-status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #e2e8f0;
  flex-wrap: wrap;
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 10px #10b981;
  animation: pulse-dot 1.8s infinite ease-in-out;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.85); }
}

.banner-name {
  color: #34d399;
}

.banner-meta {
  color: #94a3b8;
  font-size: 12px;
}

.banner-resume-btn {
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(16, 185, 129, 0.4);
  color: #34d399;
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 700;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s;
  flex-shrink: 0;
}

.banner-resume-btn:hover {
  background: rgba(16, 185, 129, 0.35);
  color: #ffffff;
  box-shadow: 0 0 14px rgba(16, 185, 129, 0.3);
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  background: rgba(6, 182, 212, 0.1);
  border: 1px solid rgba(6, 182, 212, 0.25);
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  color: #38bdf8;
  margin-bottom: 20px;
}

.badge-icon {
  color: #38bdf8;
}

.hero-title {
  font-size: clamp(32px, 5vw, 54px);
  font-weight: 900;
  line-height: 1.15;
  letter-spacing: -1.2px;
  color: #f8fafc;
  margin: 0 0 18px;
}

.gradient-text {
  background: linear-gradient(135deg, #38bdf8 0%, #06b6d4 50%, #10b981 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.hero-subtitle {
  font-size: clamp(15px, 2vw, 18px);
  line-height: 1.6;
  color: #94a3b8;
  max-width: 720px;
  margin: 0 0 32px;
}

.hero-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 36px;
}

.btn-cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 13px 24px;
  font-size: 14px;
  font-weight: 700;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: none;
  min-height: 46px;
  user-select: none;
}

.btn-cta:active {
  transform: scale(0.97) !important;
}

.btn-cta.primary {
  background: linear-gradient(135deg, #0284c7 0%, #06b6d4 100%);
  color: #ffffff;
  box-shadow: 0 4px 20px rgba(6, 182, 212, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.25);
  position: relative;
  overflow: hidden;
}

.btn-cta.primary::after {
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
  animation: btn-shimmer 3.8s infinite;
  pointer-events: none;
}

@keyframes btn-shimmer {
  0% { transform: translateX(-100%) rotate(25deg); }
  22%, 100% { transform: translateX(100%) rotate(25deg); }
}

.btn-cta.primary:hover {
  filter: brightness(1.15);
  transform: translateY(-2px);
  box-shadow: 0 8px 30px rgba(6, 182, 212, 0.65), 0 0 16px rgba(6, 182, 212, 0.45);
}

.btn-cta.league {
  background: linear-gradient(135deg, rgba(234, 179, 8, 0.16), rgba(245, 158, 11, 0.28));
  border: 1px solid rgba(234, 179, 8, 0.45);
  color: #fef08a;
  box-shadow: 0 4px 18px rgba(234, 179, 8, 0.22);
}

.btn-cta.league:hover {
  background: linear-gradient(135deg, rgba(234, 179, 8, 0.28), rgba(245, 158, 11, 0.42));
  border-color: #facc15;
  color: #ffffff;
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(234, 179, 8, 0.4), 0 0 12px rgba(234, 179, 8, 0.25);
}

.btn-cta.secondary {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #e2e8f0;
  backdrop-filter: blur(10px);
}

.btn-cta.secondary:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
  transform: translateY(-2px);
}

.btn-cta.resume {
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.35);
  color: #34d399;
}

.btn-cta.resume:hover {
  background: rgba(16, 185, 129, 0.28);
  color: #ffffff;
  transform: translateY(-2px);
}

.hero-badges-bar {
  display: inline-flex;
  align-items: center;
  gap: 16px;
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 30px;
  padding: 8px 20px;
  flex-wrap: wrap;
  justify-content: center;
  backdrop-filter: blur(12px);
}

.badge-item {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
}

.badge-divider {
  width: 1px;
  height: 14px;
  background: rgba(255, 255, 255, 0.1);
}

.text-emerald { color: #10b981; }
.text-cyan { color: #06b6d4; }
.text-purple { color: #a78bfa; }
.text-amber { color: #f59e0b; }

@media (max-width: 640px) {
  .hero-section {
    padding: 32px 16px 24px;
  }
  .hero-actions {
    flex-direction: column;
    width: 100%;
  }
  .btn-cta {
    width: 100%;
    justify-content: center;
  }
  .badge-divider {
    display: none;
  }
}
</style>
