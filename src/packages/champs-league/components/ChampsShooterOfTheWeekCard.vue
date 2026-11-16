<script setup lang="ts">
/**
 * @file ChampsShooterOfTheWeekCard.vue
 * @description Shooter of the Week Certificate Banner replica for Champ's 8-Ball League.
 * Displays certified perfect 40-point shooter(s), weekly points tally, games played, and win percentage.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { ShooterOfTheWeekAward } from '../types';

defineProps<{
  award: ShooterOfTheWeekAward;
  seasonName: string;
}>();
</script>

<template>
  <div class="award-certificate-card">
    <div class="certificate-inner">
      <div class="cert-crown">👑</div>
      <div class="cert-league">CHAMP'S POOL LEAGUE</div>
      <div class="cert-season">{{ seasonName.toUpperCase() }}</div>
      <div class="cert-title">SHOOTER OF THE WEEK</div>

      <div class="cert-meta-grid">
        <div class="meta-item">
          <span class="label">WEEK:</span>
          <span class="val">{{ award.weekLabel }}</span>
        </div>
        <div class="meta-item">
          <span class="label">POINTS:</span>
          <span class="val">{{ award.points }}</span>
        </div>
        <div class="meta-item">
          <span class="label">GAMES PLAYED:</span>
          <span class="val">{{ award.gamesPlayed }}</span>
        </div>
        <div class="meta-item">
          <span class="label">PERCENTAGE:</span>
          <span class="val">{{ award.percentage }}%</span>
        </div>
      </div>

      <div class="cert-recipient-box">
        <span class="recipients-names">
          {{ award.recipients.join(' & ') }}
        </span>
      </div>

      <div class="cert-footnote">
        ★ Perfect 40-Point Performance · Certified by League Secretary ★
      </div>
    </div>
  </div>
</template>
