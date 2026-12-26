<script setup lang="ts">
/**
 * @file LandingFooter.vue
 * @description Sleek glassmorphic footer for the landing page with
 * branding, offline PWA readiness status, and ASTP ("Another Stolen Thunda Product") badge.
 */

import { CheckCircle2, Zap } from 'lucide-vue-next'
import { useAppI18n } from '../../i18n'

const { t } = useAppI18n()
</script>

<template>
  <footer class="landing-footer">
    <div class="footer-content">
      <div class="footer-left">
        <div class="brand-group-sm">
          <div class="ball-icon-sm"><span>8</span></div>
          <span class="footer-brand">{{ t('landing.footer.brand') }}</span>
        </div>
        <p class="footer-tagline">
          {{ t('landing.footer.tagline') }}
        </p>
      </div>

      <div class="footer-right">
        <div class="footer-badges-row">
          <div class="astp-badge" :title="t('landing.footer.astpTitle')">
            <Zap :size="12" class="astp-bolt" aria-hidden="true" />
            <span class="astp-code">{{ t('landing.footer.astpCode') }}</span>
            <span class="astp-divider" aria-hidden="true">•</span>
            <span class="astp-label">{{ t('landing.footer.astpLabel') }}</span>
          </div>

          <div class="footer-pill">
            <CheckCircle2 :size="13" class="text-emerald" />
            <span>{{ t('landing.footer.offlinePill') }}</span>
          </div>
        </div>
        <span class="footer-copyright">
          {{ t('landing.footer.copyright') }}
        </span>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.landing-footer {
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(9, 13, 22, 0.95);
  padding: 32px 24px;
}

.footer-content {
  max-width: 1140px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.brand-group-sm {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.ball-icon-sm {
  width: 20px;
  height: 20px;
  background: radial-gradient(circle at 35% 35%, #334155, #020617);
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ball-icon-sm span {
  font-family: var(--mono);
  font-size: 9px;
  font-weight: 900;
  color: #fff;
}

.footer-brand {
  font-size: 14px;
  font-weight: 800;
  color: #f1f5f9;
}

.footer-tagline {
  font-size: 12px;
  color: #64748b;
  margin: 0;
}

.footer-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.footer-badges-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.astp-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.16), rgba(245, 158, 11, 0.14));
  border: 1px solid rgba(56, 189, 248, 0.42);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    0 2px 10px rgba(6, 182, 212, 0.18);
  font-size: 11.5px;
  user-select: none;
}

.astp-bolt {
  color: #fbbf24;
  filter: drop-shadow(0 0 6px rgba(251, 191, 36, 0.55));
  flex-shrink: 0;
}

.astp-code {
  font-family: var(--mono);
  font-weight: 900;
  letter-spacing: 0.8px;
  color: #38bdf8;
}

.astp-divider {
  color: rgba(148, 163, 184, 0.55);
  font-weight: 700;
}

.astp-label {
  font-weight: 700;
  color: #f1f5f9;
  letter-spacing: 0.2px;
}

.footer-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: #cbd5e1;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 4px 10px;
  border-radius: 20px;
}

.text-emerald {
  color: #10b981;
}

.footer-copyright {
  font-size: 11px;
  color: #64748b;
}

@media (max-width: 768px) {
  .footer-right {
    align-items: flex-start;
  }
}
</style>
