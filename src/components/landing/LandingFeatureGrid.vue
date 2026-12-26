<script setup lang="ts">
/**
 * @file LandingFeatureGrid.vue
 * @description Progressive-disclosure feature matrix container for the TableRun landing page.
 * Renders the 5 Persona / Domain Category Pill Tabs (Approach 1) and delegates individual
 * expandable feature cards to `LandingFeatureCard.vue` (Approach 3) to adhere strictly to
 * the Anti-God Component Rule (< 500 lines).
 */

import { ref, computed } from 'vue'
import {
  Swords,
  Trophy,
  Wallet,
  Tv,
  Sparkles,
} from 'lucide-vue-next'
import {
  LANDING_CATEGORY_TABS,
  LANDING_FEATURES,
  type LandingCategoryId,
  type LandingFeatureItem,
  type LandingFeatureAction,
} from '../../data/landingFeatures'
import { useAppI18n } from '../../i18n'
import { localizeCategoryTab, localizeFeatureItem } from './landingI18n'
import LandingFeatureCard from './LandingFeatureCard.vue'
import { useStickyStuckObserver } from '../../composables/useStickyStuckObserver'

const { t } = useAppI18n()

const emit = defineEmits<{
  (e: 'createTournament'): void
  (e: 'launchDemo'): void
  (e: 'openLeague'): void
}>()

/** Currently selected capability domain tab (defaults to 'tournaments' to prevent overload) */
const activeCategory = ref<LandingCategoryId>('tournaments')
const categoryDockRef = ref<HTMLElement | null>(null)
const { isStuck } = useStickyStuckObserver(categoryDockRef)

/** Map string icon keys for category tabs to Lucide Vue components */
const TAB_ICON_MAP: Record<string, any> = {
  swords: Swords,
  trophy: Trophy,
  wallet: Wallet,
  tv: Tv,
  sparkles: Sparkles,
}

const localizedTabs = computed(() =>
  LANDING_CATEGORY_TABS.map((tab) => localizeCategoryTab(tab, t))
)

/**
 * Returns the active category metadata object for the subtitle banner.
 */
const activeTabMeta = computed(() => {
  return (
    localizedTabs.value.find((tab) => tab.id === activeCategory.value) ??
    localizedTabs.value[0]!
  )
})

/**
 * Filters the 12 features down to the selected 3-card domain (or all 12 when 'all' is chosen).
 */
const visibleFeatures = computed<LandingFeatureItem[]>(() => {
  const list =
    activeCategory.value === 'all'
      ? LANDING_FEATURES
      : LANDING_FEATURES.filter((item) => item.category === activeCategory.value)
  return list.map((item) => localizeFeatureItem(item, t))
})

/**
 * Count of cards per category for tab badge display.
 */
function getCategoryCount(categoryId: LandingCategoryId): number {
  if (categoryId === 'all') return LANDING_FEATURES.length
  return LANDING_FEATURES.filter((f) => f.category === categoryId).length
}

/**
 * Switches the active domain tab.
 */
function selectCategory(categoryId: LandingCategoryId) {
  activeCategory.value = categoryId
}

/**
 * Dispatches a card's optional quick action up to LandingPageView.vue.
 */
function handleFeatureAction(action: LandingFeatureAction) {
  if (action === 'create-tournament') {
    emit('createTournament')
  } else if (action === 'launch-demo') {
    emit('launchDemo')
  } else if (action === 'open-league') {
    emit('openLeague')
  }
}
</script>

<template>
  <section id="features" class="features-section">
    <div class="section-header">
      <div class="section-tag">{{ t('landing.features.tag') }}</div>
      <h2 class="section-title">{{ t('landing.features.title') }}</h2>
      <p class="section-desc">
        {{ t('landing.features.desc') }}
      </p>
    </div>

    <!-- Approach 1: Sticky Persona / Domain Category Pill Switcher -->
    <div
      ref="categoryDockRef"
      class="category-sticky-dock"
      :class="{ 'is-stuck': isStuck }"
    >
      <div class="category-switcher-shell" :class="`shell-accent-${activeTabMeta.accentColor}`">
        <div class="category-prompt-drawer">
          <div class="category-switcher-prompt">
            <div class="category-prompt-left">
              <span class="category-prompt-badge" :class="`badge-${activeTabMeta.accentColor}`">
                <Sparkles :size="11" aria-hidden="true" />
                <span>{{ t('landing.features.pickDomain') }}</span>
              </span>
              <span class="category-prompt-hint">
                {{ t('landing.features.filterHint', { count: visibleFeatures.length }) }}
              </span>
            </div>

            <div class="category-context-inline">
              <span class="context-dot" :class="`dot-${activeTabMeta.accentColor}`"></span>
              <span class="context-text">{{ activeTabMeta.description }}</span>
            </div>
          </div>
        </div>

        <div class="category-tabs-wrap" role="tablist" :aria-label="t('landing.features.tabsAria')">
          <button
            v-for="tab in localizedTabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="activeCategory === tab.id"
            class="category-pill"
            :class="[
              `pill-${tab.accentColor}`,
              { active: activeCategory === tab.id },
            ]"
            @click="selectCategory(tab.id)"
          >
            <component :is="TAB_ICON_MAP[tab.iconKey]" :size="15" class="pill-tab-icon" aria-hidden="true" />
            <span class="pill-label-full">{{ tab.label }}</span>
            <span class="pill-label-short">{{ tab.shortLabel }}</span>
            <span class="pill-count">{{ getCategoryCount(tab.id) }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Approach 3: Compact Feature Cards with Native <details> Progressive Disclosure -->
    <div class="features-grid">
      <LandingFeatureCard
        v-for="feature in visibleFeatures"
        :key="feature.id"
        :feature="feature"
        @trigger-action="handleFeatureAction"
      />
    </div>
  </section>
</template>

<style scoped src="./landingFeatureGrid.css"></style>
