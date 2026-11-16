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

import { ref, computed } from 'vue';
import {
  getLeagueTeamRosters,
  normalizeLeagueTeamKey,
  resolveScheduledMatchupForTeam,
} from '../engine/champsRosterPopulationEngine';
import { getChampsSeasonSchedule } from '../engine/champsScheduleEngine';
import { formatLocalIsoDate, getInitialScheduleStartDate } from '../engine/champsScheduleCalendarEngine';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import { ShieldCheck, ShieldAlert, ChevronRight, Calendar, ArrowLeft, Check } from 'lucide-vue-next';
import './champsCaptains.css';

const emit = defineEmits<{
  (e: 'select-team', teamName: string, matchDate?: string): void;
}>();

const store = useChampsLeagueStore();
const { isTeamCaptainEstablished, getTeamCaptainName } = useChampsSession();
const pickingDateForTeam = ref<string | null>(null);
const selectedDateIso = ref<string>(formatLocalIsoDate());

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
  const currentHomeKey = normalizeLeagueTeamKey(store.activeSheet.homeTeam.name);
  const currentAwayKey = normalizeLeagueTeamKey(store.activeSheet.awayTeam.name);
  const allSheets = [store.activeSheet, ...Object.values(store.liveSheets || {})];

  return rosters.map((r) => {
    const matchup = resolveScheduledMatchupForTeam(r.teamName);
    const opponent = matchup.selectedSide === 'home' ? matchup.awayTeamName : matchup.homeTeamName;
    const isBye = !opponent || opponent.toLowerCase().includes('bye');

    const teamKey = normalizeLeagueTeamKey(r.teamName);
    const isHome = teamKey === currentHomeKey;
    const isAway = teamKey === currentAwayKey;
    const isCurrentlyActiveOnSheet = isHome || isAway;

    let captainName: string | null = null;
    if (isHome && isTeamCaptainEstablished('home')) {
      captainName = getTeamCaptainName('home');
    } else if (isAway && isTeamCaptainEstablished('away')) {
      captainName = getTeamCaptainName('away');
    } else {
      for (const s of allSheets) {
        if (normalizeLeagueTeamKey(s.homeTeam?.name || '') === teamKey && s.homeCaptain?.name) {
          captainName = s.homeCaptain.name;
          break;
        }
        if (normalizeLeagueTeamKey(s.awayTeam?.name || '') === teamKey && s.awayCaptain?.name) {
          captainName = s.awayCaptain.name;
          break;
        }
      }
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

interface TeamWeekOption {
  weekNumber: number;
  date: string;
  dateLabel: string;
  fixtureId: string;
  opponentName: string;
  tableLabel: string;
  isBye: boolean;
  isAnchorWeek: boolean;
  connectedCaps: string[];
}

const teamScheduleOptions = computed<TeamWeekOption[]>(() => {
  if (!pickingDateForTeam.value) return [];
  const teamKey = normalizeLeagueTeamKey(pickingDateForTeam.value);
  const schedule = getChampsSeasonSchedule(store.venueTableCount);
  const todayIso = formatLocalIsoDate();
  const anchorDate = getInitialScheduleStartDate(schedule.weeks, todayIso);

  const items: TeamWeekOption[] = [];
  for (const wk of schedule.weeks) {
    const fix = wk.fixtures.find(
      (f) =>
        normalizeLeagueTeamKey(f.homeTeamName) === teamKey ||
        normalizeLeagueTeamKey(f.awayTeamName) === teamKey,
    );
    if (!fix) continue;
    const isHome = normalizeLeagueTeamKey(fix.homeTeamName) === teamKey;
    const opponentName = fix.isBye ? 'BYE Week' : isHome ? fix.awayTeamName : fix.homeTeamName;
    const liveSheet = store.activeSheet.fixtureId === fix.id ? store.activeSheet : store.liveSheets?.[fix.id];
    const connectedCaps: string[] = [];
    if (liveSheet?.homeCaptain?.name) connectedCaps.push(`Home: ${liveSheet.homeCaptain.name}`);
    if (liveSheet?.awayCaptain?.name) connectedCaps.push(`Away: ${liveSheet.awayCaptain.name}`);

    items.push({
      weekNumber: wk.weekNumber,
      date: wk.date,
      dateLabel: wk.dateLabel,
      fixtureId: fix.id,
      opponentName,
      tableLabel: fix.tableNumber ? `Table ${fix.tableNumber}` : 'No Table',
      isBye: fix.isBye,
      isAnchorWeek: wk.date === anchorDate,
      connectedCaps,
    });
  }

  return items.sort((a, b) => {
    const da = Math.abs(new Date(`${a.date}T12:00:00`).getTime() - new Date(`${todayIso}T12:00:00`).getTime());
    const db = Math.abs(new Date(`${b.date}T12:00:00`).getTime() - new Date(`${todayIso}T12:00:00`).getTime());
    return da - db;
  });
});

function handleTeamTap(teamName: string): void {
  pickingDateForTeam.value = teamName;
  const closest = resolveScheduledMatchupForTeam(teamName);
  selectedDateIso.value = closest.date || formatLocalIsoDate();
}

function confirmMatchDate(dateIso: string): void {
  if (!pickingDateForTeam.value) return;
  const chosenTeam = pickingDateForTeam.value;
  pickingDateForTeam.value = null;
  emit('select-team', chosenTeam, dateIso);
}
</script>

<template>
  <div class="champs-team-grid-container">
    <!-- STAGE 1B: Pick Match Date after selecting Team -->
    <template v-if="pickingDateForTeam">
      <div class="date-step-nav">
        <button type="button" class="btn-back-link" @click="pickingDateForTeam = null">
          <ArrowLeft :size="13" />
          <span>Change Team</span>
        </button>
        <strong class="date-step-team-title">{{ pickingDateForTeam }} • Select Match Date</strong>
      </div>

      <div class="date-confirm-bar">
        <input
          v-model="selectedDateIso"
          type="date"
          class="date-search-input picker-date-input"
          aria-label="Choose match date"
        />
        <button
          type="button"
          class="btn-confirm-match-date"
          @click="confirmMatchDate(selectedDateIso)"
        >
          <Check :size="15" />
          <span>Load Scoresheet &amp; Roster</span>
        </button>
      </div>

      <div class="team-weeks-list" role="list" aria-label="Team Match Dates">
        <button
          v-for="wk in teamScheduleOptions"
          :key="wk.fixtureId"
          type="button"
          class="team-week-date-card"
          :class="{
            selected: selectedDateIso === wk.date,
            'is-anchor': wk.isAnchorWeek,
            'is-bye': wk.isBye,
          }"
          :disabled="wk.isBye"
          @click="confirmMatchDate(wk.date)"
        >
          <div class="week-date-lead">
            <span class="week-pill">Wk {{ wk.weekNumber }}</span>
            <div>
              <div class="week-date-text">{{ wk.dateLabel }}</div>
              <div class="week-opponent-text">
                {{ wk.isBye ? 'Resting (BYE Week)' : `vs ${wk.opponentName} • ${wk.tableLabel}` }}
              </div>
            </div>
          </div>
          <div class="week-date-trail">
            <span v-for="cap in wk.connectedCaps" :key="cap" class="cap-status-pill claimed">
              <ShieldCheck :size="11" /> {{ cap }}
            </span>
            <ChevronRight v-if="!wk.isBye" :size="16" />
          </div>
        </button>
      </div>
    </template>

    <!-- STAGE 1A: Pick Your Team -->
    <template v-else>
      <div class="team-grid-header-note">
        <span>Step 1: Select your team, then pick tonight's match date:</span>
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
          @click="handleTeamTap(t.teamName)"
          @keydown.enter="handleTeamTap(t.teamName)"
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
    </template>
  </div>
</template>

