<script setup lang="ts">
/**
 * @file ChampsTeamGrid.vue
 * @description Clean, high-contrast grid of all official Champ's League teams.
 *
 * Implements the user requirement:
 * "score sheet instantiation should just show the team names and not be geared toward
 * the team given in the example. a player should choose his team..."
 *
 * Each card displays:
 * 1. Official Team Number & Team Name.
 * 2. Tonight's scheduled fixture (Opponent + Assigned Table).
 * 3. Live Captain status indicator (Claimed vs Unclaimed).
 * 4. Touch target >= 44x44px for poolside one-handed operation.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { computed } from 'vue';
import {
  getLeagueTeamRosters,
  resolveScheduledMatchupForTeam,
} from '../engine/champsRosterPopulationEngine';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import { ShieldCheck, ShieldAlert, ChevronRight, Calendar } from 'lucide-vue-next';
import './champsCaptains.css';

const emit = defineEmits<{
  (e: 'select-team', teamName: string): void;
}>();

const store = useChampsLeagueStore();
const { isTeamCaptainEstablished, getTeamCaptainName } = useChampsSession();

interface TeamCardDisplay {
  teamNumber: number;
  teamName: string;
  opponentName: string;
  tableLabel: string;
  isBye: boolean;
  isCurrentlyActiveOnSheet: boolean;
  captainName: string | null;
}

const teamCards = computed<TeamCardDisplay[]>(() => {
  const rosters = getLeagueTeamRosters();
  const currentHome = store.activeSheet.homeTeam.name.trim().toLowerCase();
  const currentAway = store.activeSheet.awayTeam.name.trim().toLowerCase();

  return rosters.map((r) => {
    const matchup = resolveScheduledMatchupForTeam(r.teamName);
    const opponent = matchup.selectedSide === 'home' ? matchup.awayTeamName : matchup.homeTeamName;
    const isBye = !opponent || opponent.toLowerCase().includes('bye');

    const normName = r.teamName.trim().toLowerCase();
    const isHome = normName === currentHome;
    const isAway = normName === currentAway;
    const isCurrentlyActiveOnSheet = isHome || isAway;

    let captainName: string | null = null;
    if (isHome && isTeamCaptainEstablished('home')) {
      captainName = getTeamCaptainName('home');
    } else if (isAway && isTeamCaptainEstablished('away')) {
      captainName = getTeamCaptainName('away');
    }

    return {
      teamNumber: r.teamNumber,
      teamName: r.teamName,
      opponentName: isBye ? 'BYE Week' : opponent,
      tableLabel: matchup.tableNumber ? `Table ${matchup.tableNumber}` : 'TBD',
      isBye,
      isCurrentlyActiveOnSheet,
      captainName,
    };
  });
});
</script>

<template>
  <div class="champs-team-grid-container">
    <div class="team-grid-header-note">
      <span>Select your team tonight to join match or lead as captain:</span>
    </div>

    <div class="teams-list-grid" role="list" aria-label="Official League Teams">
      <div
        v-for="t in teamCards"
        :key="`team-card-${t.teamNumber}`"
        class="league-team-select-card"
        :class="{
          'has-active-match': t.isCurrentlyActiveOnSheet,
          'is-bye-team': t.isBye,
        }"
        role="button"
        tabindex="0"
        :aria-label="`Select Team ${t.teamNumber} ${t.teamName}`"
        @click="emit('select-team', t.teamName)"
        @keydown.enter="emit('select-team', t.teamName)"
      >
        <div class="team-card-lead">
          <div class="team-badge-circle">
            <span>#{{ t.teamNumber }}</span>
          </div>
          <div class="team-identity-info">
            <h4 class="team-title-text">{{ t.teamName }}</h4>
            <div class="team-matchup-subtitle">
              <Calendar :size="12" class="icon-sub" />
              <span v-if="!t.isBye">vs {{ t.opponentName }} • {{ t.tableLabel }}</span>
              <span v-else class="text-amber-400">BYE Week (No Scheduled Match)</span>
            </div>
          </div>
        </div>

        <div class="team-card-trail">
          <!-- Captain Status Pill -->
          <span v-if="t.captainName" class="cap-status-pill claimed">
            <ShieldCheck :size="12" />
            <span>Cap: {{ t.captainName }}</span>
          </span>
          <span v-else class="cap-status-pill unclaimed">
            <ShieldAlert :size="12" />
            <span>Captain Open</span>
          </span>

          <div class="team-card-arrow">
            <ChevronRight :size="18" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

