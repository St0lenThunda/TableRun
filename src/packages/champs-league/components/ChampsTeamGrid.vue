<script setup lang="ts">
/**
 * @file ChampsTeamGrid.vue
 * @description Two-step League Night Picker:
 * Step 1: Pick or confirm Tonight's Match Date (pre-selected to the closest scheduled date).
 * Step 2: Pick your Team for that exact date's scheduled fixture & table.
 *
 * All touch targets adhere to >= 44x44px poolside ergonomics.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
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

const emit = defineEmits<{ (e: 'select-team', teamName: string, matchDate?: string): void }>();

const { t } = useAppI18n();
const store = useChampsLeagueStore();
const { isTeamCaptainEstablished, getTeamCaptainName } = useChampsSession();

const todayIso = formatLocalIsoDate();
const initialSchedule = getChampsSeasonSchedule(store.venueTableCount);
const closestDateIso = getInitialScheduleStartDate(initialSchedule.weeks, todayIso);

const step = ref<'DATE' | 'TEAM'>('DATE');
const selectedDateIso = ref<string>(closestDateIso || todayIso);

interface DateWeekOption {
  weekNumber: number;
  date: string;
  dateLabel: string;
  isClosest: boolean;
  fixturesSummary: string;
}

const dateOptions = computed<DateWeekOption[]>(() => {
  const schedule = getChampsSeasonSchedule(store.venueTableCount);
  const anchor = getInitialScheduleStartDate(schedule.weeks, todayIso);
  const todayMs = new Date(`${todayIso}T12:00:00`).getTime();

  return [...schedule.weeks]
    .map((wk) => {
      const bye = wk.fixtures.find((f) => f.isBye);
      const activeCount = wk.fixtures.filter((f) => !f.isBye).length;
      return {
        weekNumber: wk.weekNumber,
        date: wk.date,
        dateLabel: wk.dateLabel,
        isClosest: wk.date === anchor,
        fixturesSummary: bye
          ? t('league.champs.teamGrid.matchesWithBye', { count: activeCount, team: bye.homeTeamName })
          : t('league.champs.teamGrid.matchesCount', { count: activeCount }),
      };
    })
    .sort((a, b) => {
      const da = Math.abs(new Date(`${a.date}T12:00:00`).getTime() - todayMs);
      const db = Math.abs(new Date(`${b.date}T12:00:00`).getTime() - todayMs);
      return da - db;
    });
});

const selectedWeekLabel = computed(() => {
  const match = dateOptions.value.find((w) => w.date === selectedDateIso.value);
  return match ? t('league.champs.teamGrid.weekLabel', { week: match.weekNumber, date: match.dateLabel }) : selectedDateIso.value;
});

function confirmDateStep(dateIso: string): void {
  selectedDateIso.value = dateIso || closestDateIso || todayIso;
  step.value = 'TEAM';
}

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
    const matchup = resolveScheduledMatchupForTeam(r.teamName, selectedDateIso.value);
    const opponent = matchup.selectedSide === 'home' ? matchup.awayTeamName : matchup.homeTeamName;
    const isBye = !opponent || opponent.toLowerCase().includes('bye');

    const teamKey = normalizeLeagueTeamKey(r.teamName);
    const isHome = teamKey === currentHomeKey;
    const isAway = teamKey === currentAwayKey;
    const isCurrentlyActiveOnSheet = isHome || isAway;

    let captainName: string | null = null;
    const targetFixtureMatch = allSheets.find(
      (s) =>
        s.date === selectedDateIso.value &&
        (normalizeLeagueTeamKey(s.homeTeam?.name || '') === teamKey ||
          normalizeLeagueTeamKey(s.awayTeam?.name || '') === teamKey),
    );
    if (targetFixtureMatch) {
      if (normalizeLeagueTeamKey(targetFixtureMatch.homeTeam?.name || '') === teamKey) {
        captainName = targetFixtureMatch.homeCaptain?.name || null;
      } else {
        captainName = targetFixtureMatch.awayCaptain?.name || null;
      }
    } else if (isHome && isTeamCaptainEstablished('home')) {
      captainName = getTeamCaptainName('home');
    } else if (isAway && isTeamCaptainEstablished('away')) {
      captainName = getTeamCaptainName('away');
    }

    return {
      teamNumber: r.teamNumber,
      teamName: r.teamName,
      opponentName: isBye ? t('league.champs.teamGrid.byeWeek') : opponent,
      tableLabel: matchup.tableNumber ? t('league.champs.teamGrid.tableNum', { number: matchup.tableNumber }) : t('league.champs.teamGrid.tbd'),
      isBye,
      isCurrentlyActiveOnSheet,
      captainName,
    };
  });
});

function handleTeamTap(teamName: string): void {
  emit('select-team', teamName, selectedDateIso.value);
}
</script>

<template>
  <div class="champs-team-grid-container">
    <!-- STEP 1: Pick Match Date (closest date assumed by default) -->
    <template v-if="step === 'DATE'">
      <div class="team-grid-header-note">
        <span>{{ t('league.champs.teamGrid.step1Note') }}</span>
      </div>

      <div class="date-confirm-bar">
        <input
          v-model="selectedDateIso"
          type="date"
          class="date-search-input picker-date-input"
          :aria-label="t('league.champs.teamGrid.dateAria')"
        />
        <button
          type="button"
          class="btn-confirm-match-date"
          @click="confirmDateStep(selectedDateIso)"
        >
          <Check :size="15" />
          <span>{{ t('league.champs.teamGrid.continueBtn', { label: selectedWeekLabel }) }}</span>
        </button>
      </div>

      <div class="team-weeks-list" role="list" :aria-label="t('league.champs.teamGrid.datesAria')">
        <button
          v-for="wk in dateOptions"
          :key="wk.date"
          type="button"
          class="team-week-date-card"
          :class="{
            selected: selectedDateIso === wk.date,
            'is-anchor': wk.isClosest,
          }"
          @click="confirmDateStep(wk.date)"
        >
          <div class="week-date-lead">
            <span class="week-pill">{{ t('league.champs.teamGrid.wkShort', { week: wk.weekNumber }) }}</span>
            <div>
              <div class="week-date-text">{{ wk.dateLabel }}</div>
              <div class="week-opponent-text">{{ wk.fixturesSummary }}</div>
            </div>
          </div>
          <div class="week-date-trail">
            <span v-if="wk.isClosest" class="cap-status-pill claimed">{{ t('league.champs.teamGrid.closestDate') }}</span>
            <ChevronRight :size="16" />
          </div>
        </button>
      </div>
    </template>

    <!-- STEP 2: Pick Your Team for the Selected Date -->
    <template v-else>
      <div class="date-step-nav">
        <button type="button" class="btn-back-link" @click="step = 'DATE'">
          <ArrowLeft :size="13" />
          <span>{{ t('league.champs.teamGrid.changeDate') }}</span>
        </button>
        <strong class="date-step-team-title">{{ t('league.champs.teamGrid.step2Title', { label: selectedWeekLabel }) }}</strong>
      </div>

      <div class="teams-list-grid" role="list" :aria-label="t('league.champs.teamGrid.teamsAria')">
        <div
          v-for="tCard in teamCards"
          :key="`team-card-${tCard.teamNumber}`"
          class="league-team-select-card"
          :class="{
            'has-active-match': tCard.isCurrentlyActiveOnSheet,
            'is-bye-team': tCard.isBye,
          }"
          role="button"
          tabindex="0"
          :aria-label="t('league.champs.teamGrid.selectTeamAria', { number: tCard.teamNumber, name: tCard.teamName })"
          @click="handleTeamTap(tCard.teamName)"
          @keydown.enter="handleTeamTap(tCard.teamName)"
        >
          <div class="team-card-lead">
            <div class="team-badge-circle">
              <span>#{{ tCard.teamNumber }}</span>
            </div>
            <div class="team-identity-info">
              <h4 class="team-title-text">{{ tCard.teamName }}</h4>
              <div class="team-matchup-subtitle">
                <Calendar :size="12" class="icon-sub" />
                <span v-if="!tCard.isBye">{{ t('league.champs.teamGrid.vsTable', { opponent: tCard.opponentName, table: tCard.tableLabel }) }}</span>
                <span v-else class="text-amber-400">{{ t('league.champs.teamGrid.byeNoMatch') }}</span>
              </div>
            </div>
          </div>

          <div class="team-card-trail">
            <span v-if="tCard.captainName" class="cap-status-pill claimed">
              <ShieldCheck :size="12" />
              <span>{{ t('league.champs.teamGrid.capShort', { name: tCard.captainName }) }}</span>
            </span>
            <span v-else class="cap-status-pill unclaimed">
              <ShieldAlert :size="12" />
              <span>{{ t('league.champs.roles.captainOpen') }}</span>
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
