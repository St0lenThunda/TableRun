<script setup lang="ts">
/**
 * @file ChampsShooterOfTheWeekCard.vue
 * @description Shooter of the Week Certificate Banner replica for Champ's 8-Ball League.
 * Displays certified perfect 40-point shooter(s), weekly points tally, games played, and win percentage.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { useAppI18n } from '../../../i18n';
import type { ShooterOfTheWeekAward } from '../types';

const { t } = useAppI18n();

defineProps<{
  award: ShooterOfTheWeekAward;
  seasonName: string;
}>();
</script>

<template>
  <div class="award-certificate-card">
    <div class="certificate-inner">
      <div class="cert-crown">👑</div>
      <div class="cert-league">{{ t('league.champs.awards.certLeague') }}</div>
      <div class="cert-season">{{ seasonName.toUpperCase() }}</div>
      <div class="cert-title">{{ t('league.champs.awards.certTitle') }}</div>

      <div class="cert-meta-grid">
        <div class="meta-item">
          <span class="label">{{ t('league.champs.awards.certWeek') }}</span>
          <span class="val">{{ award.weekLabel }}</span>
        </div>
        <div class="meta-item">
          <span class="label">{{ t('league.champs.awards.certPoints') }}</span>
          <span class="val">{{ award.points }}</span>
        </div>
        <div class="meta-item">
          <span class="label">{{ t('league.champs.awards.certGamesPlayed') }}</span>
          <span class="val">{{ award.gamesPlayed }}</span>
        </div>
        <div class="meta-item">
          <span class="label">{{ t('league.champs.awards.certPercentage') }}</span>
          <span class="val">{{ award.percentage }}%</span>
        </div>
      </div>

      <div class="cert-recipient-box">
        <span class="recipients-names">
          {{ award.recipients.join(' & ') }}
        </span>
      </div>

      <div class="cert-footnote">
        {{ t('league.champs.awards.certFootnote') }}
      </div>
    </div>
  </div>
</template>
