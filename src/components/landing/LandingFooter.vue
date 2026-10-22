<script setup lang="ts">
/**
 * @file LandingFooter.vue
 * @description Sleek glassmorphic footer for the landing page with
 * branding, offline PWA readiness status, and open-source license information.
 */

import { CheckCircle2 } from 'lucide-vue-next'
</script>

<template>
  <footer class="landing-footer">
    <div class="footer-content">
      <div class="footer-left">
        <div class="brand-group-sm">
          <div class="ball-icon-sm"><span>8</span></div>
          <span class="footer-brand">TableRun</span>
        </div>
        <p class="footer-tagline">
          Professional Billiards & Competitive Sports Tournament Operating System.
        </p>
      </div>

      <div class="footer-right">
        <div class="footer-pill">
          <CheckCircle2 :size="13" class="text-emerald" />
          <span>100% Client-Side & Offline Ready (IndexedDB)</span>
        </div>
        <span class="footer-copyright">
          MIT License • Designed for Pool Halls & Tournament Directors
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
  gap: 6px;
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
