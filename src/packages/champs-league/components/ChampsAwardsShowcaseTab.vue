<script setup lang="ts">
/**
 * @file ChampsAwardsShowcaseTab.vue
 * @description Honors & Awards Showcase Tab for Champ's 8-Ball League.
 * Displays the Shooter of the Week Certificate Banner, Performance Superlatives,
 * Feat Badges, and the Iron Man Club.
 */

import { computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import {
  Trophy,
  Target,
  Zap,
  Award,
  Shield,
  Dumbbell,
  Heart,
} from 'lucide-vue-next';

const store = useChampsLeagueStore();
const awards = computed(() => store.seasonStats.awards);
const seasonName = computed(() => store.seasonStats.seasonName);
</script>

<template>
  <div class="tab-content">
    <!-- 1. Shooter of the Week Certificate Banner (Image 1 replica) -->
    <div class="award-certificate-card">
      <div class="certificate-inner">
        <div class="cert-crown">👑</div>
        <div class="cert-league">CHAMP'S POOL LEAGUE</div>
        <div class="cert-season">{{ seasonName.toUpperCase() }}</div>
        <div class="cert-title">SHOOTER OF THE WEEK</div>

        <div class="cert-meta-grid">
          <div class="meta-item">
            <span class="label">WEEK:</span>
            <span class="val">{{ awards.shooterOfTheWeek.weekLabel }}</span>
          </div>
          <div class="meta-item">
            <span class="label">POINTS:</span>
            <span class="val">{{ awards.shooterOfTheWeek.points }}</span>
          </div>
          <div class="meta-item">
            <span class="label">GAMES PLAYED:</span>
            <span class="val">{{ awards.shooterOfTheWeek.gamesPlayed }}</span>
          </div>
          <div class="meta-item">
            <span class="label">PERCENTAGE:</span>
            <span class="val">{{ awards.shooterOfTheWeek.percentage }}%</span>
          </div>
        </div>

        <div class="cert-recipient-box">
          <span class="recipients-names">
            {{ awards.shooterOfTheWeek.recipients.join(' & ') }}
          </span>
        </div>

        <div class="cert-footnote">
          ★ Perfect 40-Point Performance · Certified by League Secretary ★
        </div>
      </div>
    </div>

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

<style scoped>
.tab-content {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* Certificate Card Style */
.award-certificate-card {
  background: linear-gradient(135deg, #0369a1 0%, #082f49 100%);
  border: 3px solid #38bdf8;
  border-radius: 14px;
  padding: 1.25rem;
  box-shadow: 0 10px 25px rgba(3, 105, 161, 0.3);
  text-align: center;
}

.certificate-inner {
  border: 1px dashed rgba(255, 255, 255, 0.3);
  border-radius: 8px;
  padding: 1.25rem;
  background: rgba(2, 6, 23, 0.4);
}

.cert-crown {
  font-size: 2rem;
  line-height: 1;
}

.cert-league {
  font-size: 1.25rem;
  font-weight: 900;
  letter-spacing: 0.05em;
  color: #bae6fd;
  margin-top: 0.25rem;
}

.cert-season {
  font-size: 0.75rem;
  font-weight: 800;
  color: #38bdf8;
  letter-spacing: 0.1em;
}

.cert-title {
  font-size: 1.75rem;
  font-weight: 900;
  color: #f8fafc;
  letter-spacing: -0.02em;
  margin: 0.4rem 0 0.8rem;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
}

.cert-meta-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5rem;
  background: rgba(2, 6, 23, 0.6);
  border-radius: 6px;
  padding: 0.6rem;
  margin-bottom: 0.8rem;
}

.meta-item {
  display: flex;
  flex-direction: column;
}

.meta-item .label {
  font-size: 0.65rem;
  color: #94a3b8;
  font-weight: 700;
}

.meta-item .val {
  font-size: 0.95rem;
  color: #f8fafc;
  font-weight: 800;
}

.cert-recipient-box {
  background: #f8fafc;
  color: #0c4a6e;
  border-radius: 8px;
  padding: 0.75rem;
  margin-bottom: 0.6rem;
}

.recipients-names {
  font-size: 1.4rem;
  font-weight: 900;
  letter-spacing: -0.01em;
}

.cert-footnote {
  font-size: 0.7rem;
  color: #7dd3fc;
  font-style: italic;
}

.section-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 800;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-top: 0.5rem;
}

.honors-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.75rem;
}

.honor-card {
  background: #090e17;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.honor-card.gold { border-top: 3px solid #f59e0b; }
.honor-card.emerald { border-top: 3px solid #10b981; }
.honor-card.purple { border-top: 3px solid #a855f7; }
.honor-card.amber { border-top: 3px solid #fbbf24; }
.honor-card.cyan { border-top: 3px solid #06b6d4; }
.honor-card.sky { border-top: 3px solid #38bdf8; }
.honor-card.rose { border-top: 3px solid #f43f5e; }
.honor-card.orange { border-top: 3px solid #f97316; }

.honor-icon {
  margin-bottom: 0.35rem;
}

.honor-title {
  font-size: 0.65rem;
  font-weight: 700;
  color: #94a3b8;
  text-transform: uppercase;
}

.honor-name {
  font-size: 1.05rem;
  font-weight: 900;
  color: #f8fafc;
  margin: 0.2rem 0;
}

.honor-sub {
  font-size: 0.75rem;
  color: #cbd5e1;
}

.skunk-hunter-card,
.iron-man-card {
  background: #090e17;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 0.75rem 1rem;
}

.skunk-header,
.iron-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}

.skunk-title,
.iron-title {
  font-size: 0.8rem;
  font-weight: 800;
  color: #f8fafc;
}

.skunk-badge,
.iron-badge {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
}

.skunk-badge {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
}

.iron-badge {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
}

.skunk-players,
.iron-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.hunter-chip {
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.25);
  padding: 0.25rem 0.6rem;
  border-radius: 6px;
  font-size: 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.hunter-name {
  font-weight: 800;
  color: #fde68a;
}

.hunter-team {
  color: #94a3b8;
}

.hunter-count {
  font-weight: 800;
  color: #f59e0b;
  margin-left: 0.2rem;
}

.iron-pill {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  padding: 0.2rem 0.55rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 700;
  color: #e2e8f0;
}
</style>
