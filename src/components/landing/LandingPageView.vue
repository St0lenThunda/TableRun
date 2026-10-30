<script setup lang="ts">
/**
 * @file LandingPageView.vue
 * @description Root Landing & App Overview page for TableRun.
 * Serves as the introductory portal presenting features, rules, workflow,
 * and prominent calls-to-action to create or demo tournaments.
 *
 * Adheres strictly to the Anti-God Component Rule (<500 lines) by delegating
 * to LandingHero, LandingFeatureGrid, LandingWorkflowSection, LandingCtaBanner, and LandingFooter.
 */

import { useBracketStore } from '../../stores/bracketStore'
import { useDisplayStore } from '../../stores/displayStore'
import { useSetupStore } from '../../stores/setupStore'
import { useOwnerStore } from '../../stores/ownerStore'
import { useChampsLeagueStore } from '../../packages/champs-league'
import LandingHero from './LandingHero.vue'
import LandingFeatureGrid from './LandingFeatureGrid.vue'
import LandingWorkflowSection from './LandingWorkflowSection.vue'
import LandingComparisonMatrix from './LandingComparisonMatrix.vue'
import LandingPricingSection from './LandingPricingSection.vue'
import LandingSpecsAccordion from './LandingSpecsAccordion.vue'
import LandingFaqAccordion from './LandingFaqAccordion.vue'
import LandingCtaBanner from './LandingCtaBanner.vue'
import LandingFooter from './LandingFooter.vue'
import { Sparkles, Trophy } from 'lucide-vue-next'

const bracketStore = useBracketStore()
const displayStore = useDisplayStore()
const setupStore = useSetupStore()
const ownerStore = useOwnerStore()
const champsLeagueStore = useChampsLeagueStore()

function handleCreateTournament() {
  setupStore.openModal()
}

function handleResumeBracket() {
  displayStore.toggleLandingMode(false)
}

/**
 * Launches the official Champ's 8-Ball League Suite directly from root
 * when the current venue session is entitled.
 */
function handleOpenLeague() {
  if (!ownerStore.isLeagueEntitled) return
  if (typeof window !== 'undefined') {
    window.location.hash = '#league'
  }
  champsLeagueStore.openModal()
}

function handleBrandClick() {
  if (displayStore.isMobileViewport) {
    displayStore.toggleMobileMenu()
  } else {
    scrollToTop()
  }
}

function scrollToSection(id: string) {
  const el = document.getElementById(id)
  if (el) {
    el.scrollIntoView({ behavior: 'smooth' })
  }
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <div class="landing-page-container">
    <!-- Top Sticky Navigation Bar -->
    <header class="landing-header">
      <div class="header-content">
        <!-- Brand Identity -->
        <div class="brand-group" title="Toggle Navigation Menu" @click="handleBrandClick">
          <div class="ball-icon"><span>8</span></div>
          <span class="brand-name">TableRun</span>
          <span class="brand-badge">v0.14</span>
        </div>

        <!-- Section Navigation -->
        <nav class="nav-links">
          <button type="button" class="nav-link" @click="scrollToSection('features')">Features</button>
          <button type="button" class="nav-link" @click="scrollToSection('workflow')">How It Works</button>
          <button type="button" class="nav-link" @click="scrollToSection('compare')">Compare</button>
          <button type="button" class="nav-link" @click="scrollToSection('pricing')">Pricing</button>
          <button type="button" class="nav-link" @click="scrollToSection('specs')">Specs</button>
          <button type="button" class="nav-link" @click="scrollToSection('faq')">FAQ</button>
        </nav>

        <!-- Right Header Actions -->
        <div class="header-actions">
          <button
            v-if="ownerStore.isLeagueEntitled"
            type="button"
            class="btn-nav league"
            title="Launch Champ's 8-Ball League Suite"
            @click="handleOpenLeague"
          >
            <Trophy :size="13" />
            <span>League Night</span>
          </button>

          <button
            v-if="bracketStore.hasResumableTournament"
            type="button"
            class="btn-nav resume"
            @click="handleResumeBracket"
          >
            <span class="pulse-dot"></span>
            <span>Live Bracket</span>
          </button>

          <button
            type="button"
            class="btn-nav create"
            @click="handleCreateTournament"
          >
            <Sparkles :size="13" />
            <span>Create Tournament</span>
          </button>
        </div>
      </div>
    </header>

    <!-- Ambient Arena Background & Glowing Aura Orbs -->
    <div class="ambient-background" aria-hidden="true">
      <div class="grid-mesh-overlay"></div>
      <div class="aura-orb orb-cyan"></div>
      <div class="aura-orb orb-emerald"></div>
      <div class="aura-orb orb-purple"></div>
    </div>

    <!-- Main Content Flow -->
    <main class="landing-main">
      <LandingHero />
      <LandingFeatureGrid
        @create-tournament="handleCreateTournament"
        @open-league="handleOpenLeague"
      />
      <LandingWorkflowSection />
      <LandingComparisonMatrix />
      <LandingPricingSection
        :is-league-entitled="ownerStore.isLeagueEntitled"
        @create-tournament="handleCreateTournament"
        @open-league="handleOpenLeague"
        @scroll-to-compare="scrollToSection('compare')"
      />
      <LandingSpecsAccordion />
      <LandingFaqAccordion />
      <LandingCtaBanner
        :is-league-entitled="ownerStore.isLeagueEntitled"
        @create-tournament="handleCreateTournament"
        @open-league="handleOpenLeague"
      />
    </main>

    <!-- Sleek Glass Footer -->
    <LandingFooter />
  </div>
</template>

<style scoped>
.landing-page-container {
  min-height: 100vh;
  width: 100%;
  background: #090d16;
  color: #f1f5f9;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  overflow-x: hidden;
  position: relative;
}

.landing-header {
  height: 60px;
  background: rgba(9, 13, 22, 0.85);
  backdrop-filter: blur(18px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
}

.header-content {
  width: 100%;
  max-width: 1140px;
  margin: 0 auto;
  padding: 0 max(16px, env(safe-area-inset-right, 16px)) 0 max(16px, env(safe-area-inset-left, 16px));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.brand-group {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  user-select: none;
}

.ball-icon {
  width: 28px;
  height: 28px;
  background: radial-gradient(circle at 35% 35%, #334155, #020617);
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
}

.ball-icon span {
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 900;
  color: #fff;
}

.brand-name {
  font-weight: 800;
  font-size: 16px;
  letter-spacing: -0.4px;
  color: #f8fafc;
}

.brand-badge {
  font-size: 10px;
  font-weight: 700;
  color: #06b6d4;
  background: rgba(6, 182, 212, 0.12);
  border: 1px solid rgba(6, 182, 212, 0.25);
  padding: 1px 6px;
  border-radius: 6px;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 20px;
}

.nav-link {
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.15s;
}

.nav-link:hover {
  color: #f1f5f9;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-nav {
  padding: 7px 14px;
  font-size: 12.5px;
  font-weight: 700;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  border: none;
  transition: all 0.2s;
}

.btn-nav.league {
  background: rgba(234, 179, 8, 0.14);
  border: 1px solid rgba(234, 179, 8, 0.4);
  color: #fde047;
}

.btn-nav.league:hover {
  background: rgba(234, 179, 8, 0.28);
  border-color: #facc15;
  color: #ffffff;
}

.btn-nav.resume {
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.4);
  color: #34d399;
}

.btn-nav.resume:hover {
  background: rgba(16, 185, 129, 0.28);
  color: #fff;
}

.pulse-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 8px #10b981;
}

.btn-nav.demo {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1;
}

.btn-nav.demo:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.btn-nav.create {
  background: linear-gradient(135deg, #0284c7, #06b6d4);
  color: #ffffff;
  box-shadow: 0 2px 10px rgba(6, 182, 212, 0.35);
  position: relative;
  overflow: hidden;
}

.btn-nav.create::after {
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
  animation: nav-btn-shimmer 4s infinite;
  pointer-events: none;
}

@keyframes nav-btn-shimmer {
  0% { transform: translateX(-100%) rotate(25deg); }
  20%, 100% { transform: translateX(100%) rotate(25deg); }
}

.btn-nav.create:hover {
  filter: brightness(1.15);
  box-shadow: 0 4px 16px rgba(6, 182, 212, 0.55);
}

.landing-main {
  flex: 1;
  position: relative;
  z-index: 1;
}

.ambient-background {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}

.grid-mesh-overlay {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.025) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.025) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse 80% 50% at 50% 25%, black 20%, transparent 80%);
  -webkit-mask-image: radial-gradient(ellipse 80% 50% at 50% 25%, black 20%, transparent 80%);
}

.aura-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(100px);
  opacity: 0.3;
  pointer-events: none;
  animation: float-aura 18s infinite alternate ease-in-out;
}

.orb-cyan {
  width: 500px;
  height: 500px;
  background: radial-gradient(circle, #06b6d4, transparent 70%);
  top: 60px;
  left: 10%;
}

.orb-emerald {
  width: 440px;
  height: 440px;
  background: radial-gradient(circle, #10b981, transparent 70%);
  top: 450px;
  right: 8%;
  animation-duration: 22s;
  animation-delay: -6s;
}

.orb-purple {
  width: 520px;
  height: 520px;
  background: radial-gradient(circle, #8b5cf6, transparent 70%);
  top: 950px;
  left: 18%;
  animation-duration: 26s;
  animation-delay: -12s;
}

@keyframes float-aura {
  0% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(40px, 30px) scale(1.08); }
  100% { transform: translate(-30px, 50px) scale(0.95); }
}

@media (max-width: 768px) {
  .nav-links {
    display: none;
  }
}

@media (max-width: 580px) {
  .brand-badge {
    display: none;
  }
  .btn-nav.demo {
    display: none;
  }
}

@media (max-width: 420px) {
  .header-content {
    gap: 8px;
  }
  .btn-nav {
    padding: 6px 10px;
    font-size: 11.5px;
  }
}
</style>
