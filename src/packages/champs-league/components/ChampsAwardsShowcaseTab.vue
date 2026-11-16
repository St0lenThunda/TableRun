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
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import ChampsShooterOfTheWeekCard from './ChampsShooterOfTheWeekCard.vue';
import {
  Trophy,
  Target,
  Zap,
  Award,
  Shield,
  Dumbbell,
  Heart,
} from 'lucide-vue-next';
import './champsAwards.css';

const store = useChampsLeagueStore();
const awards = computed(() => store.seasonStats.awards);
const seasonName = computed(() => store.seasonStats.seasonName);
</script>

<template>
  <div class="tab-content">
    <!-- 1. Shooter of the Week Certificate Banner (Replica) -->
    <ChampsShooterOfTheWeekCard
      :award="awards.shooterOfTheWeek"
      :season-name="seasonName"
    />

    <!-- 2. Primary Season Honors Grid -->
    <div class="section-divider">
      <span>Official Season Superlatives</span>
    </div>

    <div class="honors-grid">
      <!-- Top Gun MVP -->
      <div class="honor-card gold">
        <div class="honor-icon text-amber-400"><Trophy class="w-6 h-6" /></div>
        <div class="honor-title">Top Gun MVP (Most Points)</div>
        <div class="honor-name">{{ awards.topGunPoints.playerName }}</div>
        <div class="honor-sub">{{ awards.topGunPoints.teamName }} · {{ awards.topGunPoints.points }} Points</div>
      </div>

      <!-- The Sniper (Highest PPG) -->
      <div class="honor-card emerald">
        <div class="honor-icon text-emerald-400"><Target class="w-6 h-6" /></div>
        <div class="honor-title">The Sniper (Highest PPG)</div>
        <div class="honor-name">{{ awards.sniperPPG.playerName }}</div>
        <div class="honor-sub">{{ awards.sniperPPG.teamName }} · {{ awards.sniperPPG.ppg.toFixed(2) }} PPG ({{ awards.sniperPPG.winPct }}% Win)</div>
      </div>

      <!-- The Feat King -->
      <div class="honor-card purple">
        <div class="honor-icon text-purple-400"><Zap class="w-6 h-6" /></div>
        <div class="honor-title">The Feat King (Most Feats)</div>
        <div class="honor-name">{{ awards.featKing.playerName }}</div>
        <div class="honor-sub">{{ awards.featKing.teamName }} · {{ awards.featKing.detail }}</div>
      </div>

      <!-- The Golden Break -->
      <div class="honor-card amber">
        <div class="honor-icon text-amber-300">🎱</div>
        <div class="honor-title">The Golden Break (8OB)</div>
        <div class="honor-name">{{ awards.goldenBreak.playerName }}</div>
        <div class="honor-sub">{{ awards.goldenBreak.teamName }} · {{ awards.goldenBreak.description }}</div>
      </div>
    </div>

    <!-- 3. Secondary Superlatives Grid -->
    <div class="honors-grid">
      <!-- Super-Sub of the Year -->
      <div class="honor-card cyan">
        <div class="honor-icon text-cyan-400"><Award class="w-6 h-6" /></div>
        <div class="honor-title">Super-Sub of the Year</div>
        <div class="honor-name">{{ awards.superSub.playerName }}</div>
        <div class="honor-sub">{{ awards.superSub.teamName }} · {{ awards.superSub.winPct }}% Win ({{ awards.superSub.gamesPlayed }} Games)</div>
      </div>

      <!-- The Pure Iron Trio -->
      <div class="honor-card sky">
        <div class="honor-icon text-sky-400"><Shield class="w-6 h-6" /></div>
        <div class="honor-title">The Pure Iron Trio (0 Subs)</div>
        <div class="honor-name">{{ awards.pureIronTrio.teamName }}</div>
        <div class="honor-sub">{{ awards.pureIronTrio.players.join(', ') }} · 100% Core Attendance</div>
      </div>

      <!-- The Heavy Lifter -->
      <div class="honor-card rose">
        <div class="honor-icon text-rose-400"><Dumbbell class="w-6 h-6" /></div>
        <div class="honor-title">The Heavy Lifter (Solo Carry)</div>
        <div class="honor-name">{{ awards.heavyLifter.playerName }}</div>
        <div class="honor-sub">{{ awards.heavyLifter.teamName }} · {{ awards.heavyLifter.description }}</div>
      </div>

      <!-- The Loyal Grinder -->
      <div class="honor-card orange">
        <div class="honor-icon text-orange-400"><Heart class="w-6 h-6" /></div>
        <div class="honor-title">The Loyal Grinder (True Grit)</div>
        <div class="honor-name">{{ awards.loyalGrinder.playerName }}</div>
        <div class="honor-sub">{{ awards.loyalGrinder.teamName }} · {{ awards.loyalGrinder.description }}</div>
      </div>
    </div>

    <!-- 4. The Skunk Hunter Registry -->
    <div class="skunk-hunter-card">
      <div class="skunk-header">
        <span class="skunk-title">🦹 The Skunk Hunter Club (10-0 Shutouts)</span>
        <span class="skunk-badge">3 Total Shutouts in Division</span>
      </div>
      <div class="skunk-players">
        <div
          v-for="hunter in awards.skunkHunters"
          :key="`skunk-${hunter.playerName}`"
          class="hunter-chip"
        >
          <span class="hunter-name">{{ hunter.playerName }}</span>
          <span class="hunter-team">({{ hunter.teamName }})</span>
          <span class="hunter-count">★ 10-0</span>
        </div>
      </div>
    </div>

    <!-- 5. Iron Man Club (100% Attendance) -->
    <div class="iron-man-card">
      <div class="iron-header">
        <span class="iron-title">🦾 The Iron Man Club (24/24 Games Played · 100% Attendance)</span>
        <span class="iron-badge">{{ awards.ironManRecipients.length }} Qualifiers</span>
      </div>
      <div class="iron-pills">
        <span
          v-for="name in awards.ironManRecipients"
          :key="`iron-${name}`"
          class="iron-pill"
        >
          ✓ {{ name }}
        </span>
      </div>
    </div>
  </div>
</template>
