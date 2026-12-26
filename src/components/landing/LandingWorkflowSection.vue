<script setup lang="ts">
/**
 * @file LandingWorkflowSection.vue
 * @description 3-step visual workflow explaining how TableRun transforms
 * tournament operations from manual chaos to automated precision.
 */

import { computed } from 'vue'
import {
  FileSpreadsheet,
  Zap,
  Radio,
  ArrowRight,
} from 'lucide-vue-next'
import { useAppI18n } from '../../i18n'

const { t } = useAppI18n()

const steps = computed(() => [
  {
    stepNumber: '01',
    title: t('landing.workflow.step1Title'),
    description: t('landing.workflow.step1Desc'),
    icon: FileSpreadsheet,
    badge: t('landing.workflow.step1Badge'),
    accentColor: 'cyan',
  },
  {
    stepNumber: '02',
    title: t('landing.workflow.step2Title'),
    description: t('landing.workflow.step2Desc', { racks: t('glossary.racks') }),
    icon: Zap,
    badge: t('landing.workflow.step2Badge'),
    accentColor: 'emerald',
  },
  {
    stepNumber: '03',
    title: t('landing.workflow.step3Title'),
    description: t('landing.workflow.step3Desc'),
    icon: Radio,
    badge: t('landing.workflow.step3Badge'),
    accentColor: 'purple',
  },
])
</script>

<template>
  <section id="workflow" class="workflow-section">
    <div class="section-header">
      <div class="section-tag">{{ t('landing.workflow.tag') }}</div>
      <h2 class="section-title">{{ t('landing.workflow.title') }}</h2>
      <p class="section-desc">
        {{ t('landing.workflow.desc') }}
      </p>
    </div>

    <div class="workflow-steps">
      <div
        v-for="(step, index) in steps"
        :key="step.stepNumber"
        class="workflow-card"
      >
        <div class="step-header">
          <span class="step-num" :class="`num-${step.accentColor}`">{{ step.stepNumber }}</span>
          <span class="step-badge" :class="`badge-${step.accentColor}`">{{ step.badge }}</span>
        </div>

        <div class="icon-wrap" :class="`wrap-${step.accentColor}`">
          <component :is="step.icon" :size="22" />
        </div>

        <h3 class="step-title">{{ step.title }}</h3>
        <p class="step-desc">{{ step.description }}</p>

        <div v-if="index < steps.length - 1" class="step-arrow">
          <ArrowRight :size="16" />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.workflow-section {
  max-width: 1140px;
  margin: 0 auto;
  padding: 32px 24px 64px;
}

.section-header {
  text-align: center;
  max-width: 680px;
  margin: 0 auto 40px;
}

.section-tag {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
  color: #10b981;
  margin-bottom: 8px;
}

.section-title {
  font-size: clamp(24px, 3.5vw, 36px);
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: -0.6px;
  margin: 0 0 12px;
}

.section-desc {
  font-size: 15px;
  line-height: 1.6;
  color: #94a3b8;
  margin: 0;
}

.workflow-steps {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;
  position: relative;
}

.workflow-card {
  background: linear-gradient(135deg, rgba(20, 26, 42, 0.75), rgba(12, 16, 26, 0.75));
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  position: relative;
  backdrop-filter: blur(14px);
  transition: all 0.25s ease;
}

.workflow-card:hover {
  transform: translateY(-4px);
  border-color: rgba(16, 185, 129, 0.35);
  box-shadow: 0 16px 36px -10px rgba(0, 0, 0, 0.6);
}

.step-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.step-num {
  font-family: var(--mono);
  font-size: 20px;
  font-weight: 900;
}

.num-cyan { color: #38bdf8; }
.num-emerald { color: #34d399; }
.num-purple { color: #c084fc; }

.step-badge {
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.8px;
  padding: 3px 8px;
  border-radius: 6px;
}

.badge-cyan { background: rgba(6, 182, 212, 0.12); color: #38bdf8; }
.badge-emerald { background: rgba(16, 185, 129, 0.12); color: #34d399; }
.badge-purple { background: rgba(139, 92, 246, 0.12); color: #c084fc; }

.icon-wrap {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.wrap-cyan {
  background: rgba(6, 182, 212, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(6, 182, 212, 0.3);
}

.wrap-emerald {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
}

.wrap-purple {
  background: rgba(139, 92, 246, 0.15);
  color: #c084fc;
  border: 1px solid rgba(139, 92, 246, 0.3);
}

.step-title {
  font-size: 17px;
  font-weight: 700;
  color: #f1f5f9;
  margin: 0 0 10px;
}

.step-desc {
  font-size: 13.5px;
  line-height: 1.6;
  color: #94a3b8;
  margin: 0;
}

.step-arrow {
  display: none;
}

@media (max-width: 900px) {
  .workflow-steps {
    grid-template-columns: 1fr;
  }
}
</style>
