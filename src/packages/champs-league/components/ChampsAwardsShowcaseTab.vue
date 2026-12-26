<script setup lang="ts">
/**
 * @file ChampsAwardsShowcaseTab.vue
 * @description Honors & Awards Showcase Tab for Champ's 8-Ball League.
 * Displays the Shooter of the Week Certificate Banner, Performance Superlatives,
 * Feat Badges, and the Iron Man Club.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import ChampsShooterOfTheWeekCard from './ChampsShooterOfTheWeekCard.vue';
import { Trophy, Target, Zap, Award, Shield, Dumbbell, Heart } from 'lucide-vue-next';
import './champsAwards.css';

const { t } = useAppI18n();
const store = useChampsLeagueStore();
const awards = computed(() => store.seasonStats.awards);
const seasonName = computed(() => store.seasonStats.seasonName);
</script>

<template>
  <div class="tab-content">
    <ChampsShooterOfTheWeekCard :award="awards.shooterOfTheWeek" :season-name="seasonName" />

    <div class="section-divider">
      <span>{{ t('league.champs.awards.superlativesHeader') }}</span>
    </div>

    <div class="honors-grid">
      <div class="honor-card gold">
        <div class="honor-icon text-amber-400"><Trophy class="w-6 h-6" /></div>
        <div class="honor-title">{{ t('league.champs.awards.topGunTitle') }}</div>
        <div class="honor-name">{{ awards.topGunPoints.playerName }}</div>
        <div class="honor-sub">{{ t('league.champs.awards.topGunSub', { team: awards.topGunPoints.teamName, points: awards.topGunPoints.points }) }}</div>
      </div>
      <div class="honor-card emerald">
        <div class="honor-icon text-emerald-400"><Target class="w-6 h-6" /></div>
        <div class="honor-title">{{ t('league.champs.awards.sniperTitle') }}</div>
        <div class="honor-name">{{ awards.sniperPPG.playerName }}</div>
        <div class="honor-sub">{{ t('league.champs.awards.sniperSub', { team: awards.sniperPPG.teamName, ppg: awards.sniperPPG.ppg.toFixed(2), pct: awards.sniperPPG.winPct }) }}</div>
      </div>
      <div class="honor-card purple">
        <div class="honor-icon text-purple-400"><Zap class="w-6 h-6" /></div>
        <div class="honor-title">{{ t('league.champs.awards.featKingTitle') }}</div>
        <div class="honor-name">{{ awards.featKing.playerName }}</div>
        <div class="honor-sub">{{ awards.featKing.teamName }} · {{ awards.featKing.detail }}</div>
      </div>
      <div class="honor-card amber">
        <div class="honor-icon text-amber-300">🎱</div>
        <div class="honor-title">{{ t('league.champs.awards.goldenBreakTitle') }}</div>
        <div class="honor-name">{{ awards.goldenBreak.playerName }}</div>
        <div class="honor-sub">{{ awards.goldenBreak.teamName }} · {{ awards.goldenBreak.description }}</div>
      </div>
    </div>

    <div class="honors-grid">
      <div class="honor-card cyan">
        <div class="honor-icon text-cyan-400"><Award class="w-6 h-6" /></div>
        <div class="honor-title">{{ t('league.champs.awards.superSubTitle') }}</div>
        <div class="honor-name">{{ awards.superSub.playerName }}</div>
        <div class="honor-sub">{{ t('league.champs.awards.superSubSub', { team: awards.superSub.teamName, pct: awards.superSub.winPct, games: awards.superSub.gamesPlayed }) }}</div>
      </div>
      <div class="honor-card sky">
        <div class="honor-icon text-sky-400"><Shield class="w-6 h-6" /></div>
        <div class="honor-title">{{ t('league.champs.awards.pureIronTitle') }}</div>
        <div class="honor-name">{{ awards.pureIronTrio.teamName }}</div>
        <div class="honor-sub">{{ t('league.champs.awards.pureIronSub', { players: awards.pureIronTrio.players.join(', ') }) }}</div>
      </div>
      <div class="honor-card rose">
        <div class="honor-icon text-rose-400"><Dumbbell class="w-6 h-6" /></div>
        <div class="honor-title">{{ t('league.champs.awards.heavyLifterTitle') }}</div>
        <div class="honor-name">{{ awards.heavyLifter.playerName }}</div>
        <div class="honor-sub">{{ awards.heavyLifter.teamName }} · {{ awards.heavyLifter.description }}</div>
      </div>
      <div class="honor-card orange">
        <div class="honor-icon text-orange-400"><Heart class="w-6 h-6" /></div>
        <div class="honor-title">{{ t('league.champs.awards.loyalGrinderTitle') }}</div>
        <div class="honor-name">{{ awards.loyalGrinder.playerName }}</div>
        <div class="honor-sub">{{ awards.loyalGrinder.teamName }} · {{ awards.loyalGrinder.description }}</div>
      </div>
    </div>

    <div class="skunk-hunter-card">
      <div class="skunk-header">
        <span class="skunk-title">{{ t('league.champs.awards.skunkTitle') }}</span>
        <span class="skunk-badge">{{ t('league.champs.awards.skunkBadge') }}</span>
      </div>
      <div class="skunk-players">
        <div v-for="hunter in awards.skunkHunters" :key="`skunk-${hunter.playerName}`" class="hunter-chip">
          <span class="hunter-name">{{ hunter.playerName }}</span>
          <span class="hunter-team">({{ hunter.teamName }})</span>
          <span class="hunter-count">{{ t('league.champs.awards.skunkCount') }}</span>
        </div>
      </div>
    </div>

    <div class="iron-man-card">
      <div class="iron-header">
        <span class="iron-title">{{ t('league.champs.awards.ironManTitle') }}</span>
        <span class="iron-badge">{{ t('league.champs.awards.ironManBadge', { count: awards.ironManRecipients.length }) }}</span>
      </div>
      <div class="iron-pills">
        <span v-for="name in awards.ironManRecipients" :key="`iron-${name}`" class="iron-pill">
          ✓ {{ name }}
        </span>
      </div>
    </div>
  </div>
</template>
