<script setup lang="ts">
/**
 * @file LandingSpecsAccordion.vue
 * @description Optional "Under the Hood" Full System Specifications & Rulebook Matrix
 * drawer (Approach 4). Collapsed by default behind a single interactive `<details>` bar
 * so casual visitors experience zero page bloat, while veteran Tournament Directors and
 * Bar Owners can inspect all 7 technical specification modules on demand.
 *
 * Uses native HTML `<details>` and mutually-exclusive `<details name="landing-spec-module">`
 * disclosures so all hidden specifications remain natively searchable via browser
 * "Find in page" (Ctrl+F / Cmd+F) and accessible to screen readers without custom JS traps.
 */

import { computed } from 'vue'
import { Cpu, CheckCircle2 } from 'lucide-vue-next'
import { LANDING_SPEC_MODULES } from '../../data/landingFeatures'
import { useAppI18n } from '../../i18n'
import { localizeSpecModule } from './landingI18n'

const { t } = useAppI18n()

const localizedModules = computed(() =>
  LANDING_SPEC_MODULES.map((mod) => localizeSpecModule(mod, t))
)
</script>

<template>
  <section id="specs" class="specs-section">
    <!-- Master Progressive Disclosure Wrapper (Collapsed by default to prevent scroll bloat) -->
    <details class="specs-master-drawer">
      <summary class="specs-master-summary">
        <div class="master-summary-left">
          <div class="master-icon-box" aria-hidden="true">
            <Cpu :size="20" />
          </div>
          <div class="master-summary-text">
            <span class="master-eyebrow">{{ t('landing.specs.eyebrow') }}</span>
            <span class="master-title">
              {{ t('landing.specs.title', { count: localizedModules.length }) }}
            </span>
          </div>
        </div>
        <span class="master-pill-closed">{{ t('landing.specs.expandPill') }}</span>
        <span class="master-pill-open">{{ t('landing.specs.collapsePill') }}</span>
      </summary>

      <div class="specs-master-body">
        <p class="specs-intro">
          {{ t('landing.specs.intro') }}
        </p>

        <!-- Mutually Exclusive Native <details name="landing-spec-module"> Accordion Group -->
        <div class="spec-modules-list">
          <details
            v-for="(mod, idx) in localizedModules"
            :key="mod.id"
            class="spec-module-item"
            :class="`mod-accent-${mod.accentColor}`"
            name="landing-spec-module"
            :open="idx === 0"
          >
            <summary class="spec-module-summary">
              <div class="mod-summary-main">
                <span class="mod-code" :class="`code-${mod.accentColor}`">{{ mod.code }}</span>
                <div class="mod-headings">
                  <span class="mod-title">{{ mod.title }}</span>
                  <span class="mod-subtitle">{{ mod.subtitle }}</span>
                </div>
              </div>
              <span class="mod-badge" :class="`badge-${mod.accentColor}`">{{ mod.badge }}</span>
            </summary>

            <div class="spec-module-body">
              <dl class="spec-grid">
                <div
                  v-for="item in mod.specs"
                  :key="item.label"
                  class="spec-row"
                >
                  <dt class="spec-term">
                    <CheckCircle2
                      :size="14"
                      class="spec-check"
                      :class="`check-${mod.accentColor}`"
                      aria-hidden="true"
                    />
                    <span>{{ item.label }}</span>
                  </dt>
                  <dd class="spec-detail">{{ item.detail }}</dd>
                </div>
              </dl>
            </div>
          </details>
        </div>
      </div>
    </details>
  </section>
</template>

<style scoped>
.specs-section {
  max-width: 1140px;
  margin: 0 auto;
  padding: 0 24px 56px;
}

.specs-master-drawer {
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.88), rgba(9, 13, 22, 0.92));
  border: 1px solid rgba(56, 189, 248, 0.25);
  border-radius: 18px;
  overflow: hidden;
  backdrop-filter: blur(16px);
  box-shadow: 0 14px 36px -10px rgba(0, 0, 0, 0.65);
  transition: border-color 0.22s ease;
}

.specs-master-drawer:hover {
  border-color: rgba(56, 189, 248, 0.45);
}

.specs-master-summary {
  list-style: none;
  min-height: 68px;
  padding: 18px 24px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  user-select: none;
  transition: background 0.18s ease;
}

.specs-master-summary::-webkit-details-marker {
  display: none;
}

.specs-master-summary:hover {
  background: rgba(255, 255, 255, 0.03);
}

/* Explicit directional cue via ::after as required when list-style: none is used */
.specs-master-summary::after {
  content: '+';
  font-family: var(--mono);
  font-size: 18px;
  font-weight: 800;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: rgba(6, 182, 212, 0.16);
  border: 1px solid rgba(6, 182, 212, 0.35);
  color: #38bdf8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.specs-master-drawer[open] > .specs-master-summary::after {
  content: '−';
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(16, 185, 129, 0.45);
  color: #34d399;
}

.master-summary-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.master-icon-box {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(6, 182, 212, 0.14);
  border: 1px solid rgba(6, 182, 212, 0.32);
  color: #38bdf8;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.master-summary-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.master-eyebrow {
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.9px;
  color: #38bdf8;
}

.master-title {
  font-size: clamp(15px, 2.2vw, 19px);
  font-weight: 800;
  color: #f8fafc;
}

.master-pill-closed,
.master-pill-open {
  margin-left: auto;
  font-size: 12px;
  font-weight: 700;
  padding: 6px 12px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #e2e8f0;
  white-space: nowrap;
}

.master-pill-open {
  display: none;
}

.specs-master-drawer[open] .master-pill-closed {
  display: none;
}

.specs-master-drawer[open] .master-pill-open {
  display: inline-flex;
  color: #34d399;
  border-color: rgba(16, 185, 129, 0.35);
}

.specs-master-body {
  padding: 0 24px 24px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.specs-intro {
  font-size: 13.5px;
  color: #cbd5e1;
  margin: 16px 0 18px;
  line-height: 1.55;
}

.spec-modules-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.spec-module-item {
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 12px;
  overflow: hidden;
}

.spec-module-item[open] {
  border-color: rgba(56, 189, 248, 0.35);
  background: rgba(15, 23, 42, 0.95);
}

.spec-module-summary {
  list-style: none;
  min-height: 52px;
  padding: 12px 16px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  user-select: none;
}

.spec-module-summary::-webkit-details-marker {
  display: none;
}

.spec-module-summary::after {
  content: '+';
  font-family: var(--mono);
  font-size: 15px;
  font-weight: 800;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.07);
  color: #cbd5e1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.spec-module-item[open] > .spec-module-summary::after {
  content: '−';
  background: rgba(56, 189, 248, 0.2);
  color: #38bdf8;
}

.mod-summary-main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.mod-code {
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 800;
  padding: 4px 8px;
  border-radius: 6px;
  flex-shrink: 0;
}

.code-cyan { background: rgba(6, 182, 212, 0.15); color: #38bdf8; border: 1px solid rgba(6, 182, 212, 0.3); }
.code-emerald { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
.code-purple { background: rgba(139, 92, 246, 0.15); color: #c084fc; border: 1px solid rgba(139, 92, 246, 0.3); }
.code-amber { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }

.mod-headings {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.mod-title {
  font-size: 14.5px;
  font-weight: 700;
  color: #f8fafc;
}

.mod-subtitle {
  font-size: 12px;
  color: #94a3b8;
}

.mod-badge {
  margin-left: auto;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.7px;
  padding: 3px 8px;
  border-radius: 6px;
  white-space: nowrap;
}

.badge-cyan { background: rgba(6, 182, 212, 0.12); color: #38bdf8; }
.badge-emerald { background: rgba(16, 185, 129, 0.12); color: #34d399; }
.badge-purple { background: rgba(139, 92, 246, 0.12); color: #c084fc; }
.badge-amber { background: rgba(245, 158, 11, 0.12); color: #fbbf24; }

.spec-module-body {
  padding: 14px 16px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.spec-grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}

.spec-row {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 10px;
  padding: 12px;
}

.spec-term {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  font-weight: 700;
  color: #f1f5f9;
  margin-bottom: 6px;
}

.spec-check {
  flex-shrink: 0;
}

.check-cyan { color: #38bdf8; }
.check-emerald { color: #34d399; }
.check-purple { color: #c084fc; }
.check-amber { color: #fbbf24; }

.spec-detail {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: #cbd5e1;
}

@media (max-width: 680px) {
  .master-pill-closed,
  .master-pill-open,
  .mod-badge {
    display: none !important;
  }
  .specs-master-summary {
    padding: 14px 16px;
  }
  .specs-master-body {
    padding: 0 16px 16px;
  }
}
</style>

