<script setup lang="ts">
/**
 * @file ChampsScheduleAnnouncementCard.vue
 * @description Dynamic announcement card for the Champ's 8-Ball League schedule tab.
 * Displays real-time league night highlights, status badge cluster, milestone summary,
 * resting (BYE) team notice, and a quick-jump trigger to the active week.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { useAppI18n } from '../../../i18n';
import type { ScheduleCalendarAnnouncement } from '../engine/champsScheduleCalendarEngine';
import { Sparkles, Clock, Calendar, Coffee, Target } from 'lucide-vue-next';

const { t } = useAppI18n();

defineProps<{
  calendarStatus: ScheduleCalendarAnnouncement;
}>();

const emit = defineEmits<{
  (e: 'jump-to-current-week'): void;
}>();
</script>

<template>
  <div
    class="announcement-card"
    :class="{
      'is-tonight': calendarStatus.isLeagueNight,
      'is-upcoming': !calendarStatus.isLeagueNight && calendarStatus.daysUntilNextNight > 0,
      'is-completed': calendarStatus.seasonPhase === 'COMPLETED',
    }"
  >
    <div class="announcement-top-row">
      <div class="status-badge-cluster">
        <span v-if="calendarStatus.isLeagueNight" class="pulse-indicator"></span>
        <Sparkles v-if="calendarStatus.isLeagueNight" class="w-4 h-4 text-amber-400" />
        <Clock v-else-if="calendarStatus.daysUntilNextNight === 1" class="w-4 h-4 text-cyan-400" />
        <Calendar v-else class="w-4 h-4 text-sky-400" />
        <span class="announcement-badge-text">{{ calendarStatus.statusPillText }}</span>
      </div>
      <span class="today-date-text">{{ t('league.champs.schedule.todayLabel', { date: calendarStatus.todayLabel }) }}</span>
    </div>

    <div class="announcement-headline">
      <strong>{{ calendarStatus.headline }}</strong>
    </div>

    <div class="announcement-subtext">
      {{ calendarStatus.milestoneDescription }}
    </div>

    <div class="announcement-chips-row">
      <span v-if="calendarStatus.activeWeek" class="announcement-chip bye-chip">
        <Coffee class="w-3.5 h-3.5 text-amber-400" />
        <span>{{ calendarStatus.byeTeamNotice }}</span>
      </span>
      <span v-if="calendarStatus.matchupSummary" class="announcement-chip tables-chip">
        {{ calendarStatus.matchupSummary }}
      </span>
      <button
        v-if="calendarStatus.activeWeek"
        type="button"
        class="btn-jump-active"
        :title="t('league.champs.schedule.jumpToWeekTitle')"
        @click="emit('jump-to-current-week')"
      >
        <Target class="w-3.5 h-3.5 text-sky-400" />
        <span>{{ t('league.champs.schedule.jumpToWeek', { week: calendarStatus.activeWeekNumber }) }}</span>
      </button>
    </div>
  </div>
</template>
