<script setup lang="ts">
/**
 * @file LandingFaqAccordion.vue
 * @description Objection-killing FAQ progressive-disclosure drawer for the TableRun
 * landing page. Collapsed by default behind a single master `<details>` bar so casual
 * visitors experience zero vertical scroll bloat, while curious Bar Owners and
 * Tournament Directors can expand and read all 5 operational Q&As via mutually-exclusive
 * `<details name="landing-faq-item">` disclosures.
 */

import { computed } from 'vue'
import { HelpCircle, CheckCircle2 } from 'lucide-vue-next'
import { LANDING_FAQ_ITEMS } from '../../data/landingFeatures'
import { useAppI18n } from '../../i18n'
import { localizeFaqItem } from './landingI18n'

const { t } = useAppI18n()

const localizedFaqItems = computed(() =>
  LANDING_FAQ_ITEMS.map((item) => localizeFaqItem(item, t))
)
</script>

<template>
  <section id="faq" class="faq-section">
    <details class="faq-master-drawer">
      <summary class="faq-master-summary">
        <div class="faq-summary-left">
          <div class="faq-icon-box" aria-hidden="true">
            <HelpCircle :size="20" />
          </div>
          <div class="faq-summary-text">
            <span class="faq-eyebrow">{{ t('landing.faq.eyebrow') }}</span>
            <span class="faq-title">
              {{ t('landing.faq.title', { count: localizedFaqItems.length }) }}
            </span>
          </div>
        </div>
        <span class="faq-pill-closed">{{ t('landing.faq.expandPill') }}</span>
        <span class="faq-pill-open">{{ t('landing.faq.collapsePill') }}</span>
      </summary>

      <div class="faq-master-body">
        <div class="faq-items-list">
          <details
            v-for="(item, idx) in localizedFaqItems"
            :key="item.id"
            class="faq-item"
            name="landing-faq-item"
            :open="idx === 0"
          >
            <summary class="faq-item-summary">
              <div class="faq-q-main">
                <span class="faq-q-tag">{{ item.categoryTag }}</span>
                <span class="faq-q-text">{{ item.question }}</span>
              </div>
            </summary>

            <div class="faq-item-body">
              <p class="faq-answer-p">{{ item.answer }}</p>
              <div class="faq-highlight-box">
                <CheckCircle2 :size="15" class="faq-check-icon" aria-hidden="true" />
                <span>{{ item.highlightNote }}</span>
              </div>
            </div>
          </details>
        </div>
      </div>
    </details>
  </section>
</template>

<style scoped>
.faq-section {
  max-width: 1140px;
  margin: 0 auto;
  padding: 0 24px 56px;
}

.faq-master-drawer {
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.88), rgba(9, 13, 22, 0.92));
  border: 1px solid rgba(52, 211, 153, 0.28);
  border-radius: 18px;
  overflow: hidden;
  backdrop-filter: blur(16px);
  box-shadow: 0 14px 36px -10px rgba(0, 0, 0, 0.65);
  transition: border-color 0.22s ease;
}

.faq-master-drawer:hover {
  border-color: rgba(52, 211, 153, 0.48);
}

.faq-master-summary {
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

.faq-master-summary::-webkit-details-marker {
  display: none;
}

.faq-master-summary:hover {
  background: rgba(255, 255, 255, 0.03);
}

.faq-master-summary::after {
  content: '+';
  font-family: var(--mono);
  font-size: 18px;
  font-weight: 800;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: rgba(16, 185, 129, 0.16);
  border: 1px solid rgba(52, 211, 153, 0.35);
  color: #34d399;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.faq-master-drawer[open] > .faq-master-summary::after {
  content: '−';
  background: rgba(56, 189, 248, 0.2);
  border-color: rgba(56, 189, 248, 0.45);
  color: #38bdf8;
}

.faq-summary-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.faq-icon-box {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(52, 211, 153, 0.32);
  color: #34d399;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.faq-summary-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.faq-eyebrow {
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.9px;
  color: #34d399;
}

.faq-title {
  font-size: clamp(15px, 2.2vw, 19px);
  font-weight: 800;
  color: #f8fafc;
}

.faq-pill-closed,
.faq-pill-open {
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

.faq-pill-open {
  display: none;
}

.faq-master-drawer[open] .faq-pill-closed {
  display: none;
}

.faq-master-drawer[open] .faq-pill-open {
  display: inline-flex;
  color: #38bdf8;
  border-color: rgba(56, 189, 248, 0.35);
}

.faq-master-body {
  padding: 16px 24px 24px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.faq-items-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.faq-item {
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 12px;
  overflow: hidden;
}

.faq-item[open] {
  border-color: rgba(52, 211, 153, 0.38);
  background: rgba(15, 23, 42, 0.95);
}

.faq-item-summary {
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

.faq-item-summary::-webkit-details-marker {
  display: none;
}

.faq-item-summary::after {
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

.faq-item[open] > .faq-item-summary::after {
  content: '−';
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
}

.faq-q-main {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.faq-q-tag {
  font-family: var(--mono);
  font-size: 10px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(52, 211, 153, 0.3);
  color: #34d399;
  flex-shrink: 0;
}

.faq-q-text {
  font-size: 14px;
  font-weight: 700;
  color: #f8fafc;
}

.faq-item-body {
  padding: 12px 16px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.faq-answer-p {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: #cbd5e1;
}

.faq-highlight-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 8px;
  background: rgba(6, 182, 212, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.25);
  font-size: 12px;
  font-weight: 600;
  color: #e2e8f0;
}

.faq-check-icon {
  color: #38bdf8;
  flex-shrink: 0;
}

@media (max-width: 680px) {
  .faq-pill-closed,
  .faq-pill-open {
    display: none !important;
  }
  .faq-master-summary {
    padding: 14px 16px;
  }
  .faq-master-body {
    padding: 12px 16px 16px;
  }
}
</style>

