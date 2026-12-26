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
import { useLeagueStore } from '../../stores/leagueStore'
import { useAppI18n } from '../../i18n'
import LanguageSelector from '../common/LanguageSelector.vue'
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
import './landingPageView.css'

const { t } = useAppI18n()
const bracketStore = useBracketStore()
const displayStore = useDisplayStore()
const setupStore = useSetupStore()
const ownerStore = useOwnerStore()
const champsLeagueStore = useLeagueStore()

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
        <div class="brand-group" :title="t('landing.header.menuTitle')" @click="handleBrandClick">
          <div class="ball-icon"><span>8</span></div>
          <span class="brand-name">{{ t('landing.header.brand') }}</span>
          <span class="brand-badge">{{ t('landing.header.version') }}</span>
        </div>

        <!-- Section Navigation -->
        <nav class="nav-links">
          <button type="button" class="nav-link" @click="scrollToSection('features')">{{ t('landing.header.navFeatures') }}</button>
          <button type="button" class="nav-link" @click="scrollToSection('workflow')">{{ t('landing.header.navWorkflow') }}</button>
          <button type="button" class="nav-link" @click="scrollToSection('compare')">{{ t('landing.header.navCompare') }}</button>
          <button type="button" class="nav-link" @click="scrollToSection('pricing')">{{ t('landing.header.navPricing') }}</button>
          <button type="button" class="nav-link" @click="scrollToSection('specs')">{{ t('landing.header.navSpecs') }}</button>
          <button type="button" class="nav-link" @click="scrollToSection('faq')">{{ t('landing.header.navFaq') }}</button>
        </nav>

        <!-- Right Header Actions -->
        <div class="header-actions">
          <LanguageSelector scope="device" compact />

          <button
            v-if="ownerStore.isLeagueEntitled"
            type="button"
            class="btn-nav league"
            :title="t('landing.header.leagueTitle', { eightBall: t('glossary.eightBall') })"
            @click="handleOpenLeague"
          >
            <Trophy :size="13" />
            <span>{{ t('landing.header.leagueNight') }}</span>
          </button>

          <button
            v-if="bracketStore.hasResumableTournament"
            type="button"
            class="btn-nav resume"
            @click="handleResumeBracket"
          >
            <span class="pulse-dot"></span>
            <span>{{ t('landing.header.liveBracket') }}</span>
          </button>

          <button
            type="button"
            class="btn-nav create"
            @click="handleCreateTournament"
          >
            <Sparkles :size="13" />
            <span>{{ t('landing.header.createTournament') }}</span>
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
