<script setup lang="ts">
/**
 * @file ChampsLineupBuilder.vue
 * @description Unified Active/Bench Lineup Builder for Champ's 8-Ball League (Combo B).
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 *
 * Implements tactile, touch-first lineup assembly:
 * - Top Podium: Tonight's 3 Starting Shooters (Slots 1, 2, 3) with live rotation steppers.
 * - Bench Pool: Filterable roster pool (Members first, All, Subs) with 1-tap slot assignment.
 * - Poolside Touch Ergonomics: All interactive buttons >= 44x44px hit targets.
 * - Zero fragile HTML5 drag-and-drop.
 */

import { ref, computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import {
  getTeamRosterSelectionPool,
  getPlayerRosterStatus,
  setPlayerRosterStatus,
  type PlayerRosterStatus,
  type SelectableRosterPlayer,
} from '../engine/champsRosterPopulationEngine';
import { reorderPlayerList } from '../engine/champsLineupEngine';
import { recalculateMatchSheet } from '../engine/champsLeagueEngine';
import type { LeaguePlayer } from '../types';
import { ChevronUp, ChevronDown, Users, Sparkles, ArrowRightLeft, User, Clock, UserCheck, Check, CheckCircle2 } from 'lucide-vue-next';
import { useChampsSession } from '../composables/useChampsSession';
import './champsLineup.css';
import './champsCaptains.css';

const props = withDefaults(
  defineProps<{ teamSide: 'home' | 'away'; teamName: string; readOnly?: boolean }>(),
  { readOnly: false },
);

const emit = defineEmits<{ (e: 'open-mid-match-sub'): void; (e: 'open-promote-sub'): void }>();
const store = useChampsLeagueStore();
const { sessionPlayerName, sessionTeam } = useChampsSession();
const statusVersion = ref(0);

function isCurrentOperator(playerName: string): boolean {
  if (!sessionPlayerName.value || sessionTeam.value !== props.teamSide) return false;
  return sessionPlayerName.value.trim().toLowerCase() === playerName.trim().toLowerCase();
}

// Start on core Roster players first, with Subs & All tabs
type FilterCategory = 'roster' | 'subs' | 'all';
const activeFilter = ref<FilterCategory>('roster');

const activeLineup = computed<[LeaguePlayer, LeaguePlayer, LeaguePlayer]>(() =>
  props.teamSide === 'home' ? store.activeSheet.homeTeam.players : store.activeSheet.awayTeam.players,
);
const selectionPool = computed(() => {
  void statusVersion.value;
  return getTeamRosterSelectionPool(props.teamName);
});
const displayedCandidates = computed<SelectableRosterPlayer[]>(() => {
  if (activeFilter.value === 'roster') return selectionPool.value.rosterOnly;
  if (activeFilter.value === 'subs') return selectionPool.value.subs;
  return selectionPool.value.allSelectable;
});
const activeLineupNames = computed(() => new Set(activeLineup.value.map((p) => p.name.toLowerCase().trim())));
const benchedCandidates = computed(() =>
  displayedCandidates.value.filter((p) => !activeLineupNames.value.has(p.name.toLowerCase().trim())),
);
const targetedSlotIndex = ref<number | null>(null);

function getEffectiveStatus(name: string, isSub?: boolean): PlayerRosterStatus {
  const override = getPlayerRosterStatus(props.teamName, name);
  if (override) return override;
  if (activeLineupNames.value.has(name.toLowerCase().trim())) return isSub ? 'sub' : 'roster';
  return isSub ? 'sub' : 'bench';
}

function togglePlayerStatus(
  name: string,
  status: PlayerRosterStatus,
  starterSlotIdx?: number,
  handicap = 7,
  id?: string,
): void {
  if (props.readOnly) return;
  setPlayerRosterStatus(props.teamName, name, status);
  statusVersion.value += 1;

  if (starterSlotIdx !== undefined) {
    const targetTeam = props.teamSide === 'home' ? store.activeSheet.homeTeam : store.activeSheet.awayTeam;
    if (status === 'bench') {
      const benchSwap = selectionPool.value.rosterOnly.find((p) => !activeLineupNames.value.has(p.name.toLowerCase().trim()));
      if (benchSwap) {
        assignPlayerToSlot(starterSlotIdx, benchSwap);
        return;
      }
    }
    if (targetTeam?.players?.[starterSlotIdx]) {
      targetTeam.players[starterSlotIdx].isSub = status === 'sub';
      if (props.teamSide === 'home') store.activeSheet.homeSideUpdatedAt = Date.now();
      else store.activeSheet.awaySideUpdatedAt = Date.now();
      store.flushPersistImmediately();
    }
  } else if (status === 'roster') {
    const targetSlot = targetedSlotIndex.value ?? 2;
    store.substitutePlayer(props.teamSide, targetSlot, { id: id || `roster-${Date.now()}`, name, handicap, isSub: false });
    if (props.teamSide === 'home') store.activeSheet.homeSideUpdatedAt = Date.now();
    else store.activeSheet.awaySideUpdatedAt = Date.now();
    store.flushPersistImmediately();
    targetedSlotIndex.value = null;
  }
}

function selectTargetSlot(slotIndex: number): void {
  if (props.readOnly) return;
  if (targetedSlotIndex.value !== null && targetedSlotIndex.value !== slotIndex) {
    swapSlots(targetedSlotIndex.value, slotIndex);
    targetedSlotIndex.value = null;
    return;
  }
  targetedSlotIndex.value = targetedSlotIndex.value === slotIndex ? null : slotIndex;
}

function assignPlayerToSlot(slotIndex: number, player: SelectableRosterPlayer): void {
  if (props.readOnly) return;
  store.substitutePlayer(props.teamSide, slotIndex, {
    id: player.id,
    name: player.name,
    handicap: player.handicap,
    isSub: player.isSub,
  });
  targetedSlotIndex.value = null;
}

function moveSlotUp(slotIndex: number): void {
  if (props.readOnly || slotIndex <= 0) return;
  swapSlots(slotIndex, slotIndex - 1);
}

function moveSlotDown(slotIndex: number): void {
  if (props.readOnly || slotIndex >= 2) return;
  swapSlots(slotIndex, slotIndex + 1);
}

function swapSlots(fromIndex: number, toIndex: number): void {
  const current = [...activeLineup.value] as [LeaguePlayer, LeaguePlayer, LeaguePlayer];
  const reordered = reorderPlayerList(current, fromIndex, toIndex);
  const hasScores = store.activeSheet.rounds.some((r) => r.matchups.some((m) => m.homeScore !== null || m.awayScore !== null));
  if (hasScores) {
    store.proposeLineupReorder(
      props.teamSide,
      reordered,
      `${props.teamSide === 'home' ? 'Home' : 'Away'} Captain`,
      `Adjusted slot ${fromIndex + 1} to slot ${toIndex + 1}`,
    );
  } else {
    const targetTeam = props.teamSide === 'home' ? store.activeSheet.homeTeam : store.activeSheet.awayTeam;
    targetTeam.players = reordered;
    if (props.teamSide === 'home') store.activeSheet.homeSideUpdatedAt = Date.now();
    else store.activeSheet.awaySideUpdatedAt = Date.now();
    store.activeSheet = recalculateMatchSheet(store.activeSheet);
    store.flushPersistImmediately();
  }
}

const totalTeamHandicap = computed(() => activeLineup.value.reduce((sum, p) => sum + p.handicap, 0));
const slotLabels = ['Lead-Off Break', 'Middle', 'Anchor'];
const statusOptions: { key: PlayerRosterStatus; label: string }[] = [
  { key: 'roster', label: 'Roster' },
  { key: 'bench', label: 'Bench' },
  { key: 'sub', label: 'Sub' },
];
</script>

<template>
  <div class="champs-unified-lineup-builder" :class="{ 'is-readonly': readOnly }">
    <div class="builder-action-ribbon">
      <div class="ribbon-title-group">
        <h4 class="ribbon-title">Tonight's Lineup • {{ teamName }}</h4>
        <span class="ribbon-hint">
          Starts on official Roster players. Toggle any player between Roster, Bench, or Sub, or tap [▲] [▼] to set break order.
        </span>
      </div>
      <div class="ribbon-actions">
        <button type="button" class="ribbon-btn sub-btn" :disabled="readOnly" title="Mid-match substitution" @click="emit('open-mid-match-sub')">
          <Clock :size="13" /><span>Mid-Match Sub</span>
        </button>
        <button type="button" class="ribbon-btn promote-btn" :disabled="readOnly" title="Promote sub to official permanent roster" @click="emit('open-promote-sub')">
          <UserCheck :size="13" /><span>Promote Sub</span>
        </button>
      </div>
    </div>

    <div class="lineup-filter-bar">
      <div class="roster-filter-pills mini" role="tablist">
        <button type="button" class="roster-filter-pill mini" :class="{ active: activeFilter === 'roster' }" @click="activeFilter = 'roster'">
          <Users :size="12" /><span>Roster ({{ selectionPool.rosterOnly.length }})</span>
        </button>
        <button type="button" class="roster-filter-pill mini" :class="{ active: activeFilter === 'subs' }" @click="activeFilter = 'subs'">
          <Sparkles :size="12" class="text-amber-400" /><span>Subs ({{ selectionPool.subs.length }})</span>
        </button>
        <button type="button" class="roster-filter-pill mini" :class="{ active: activeFilter === 'all' }" @click="activeFilter = 'all'">
          <span>All ({{ selectionPool.allSelectable.length }})</span>
        </button>
      </div>
      <div class="total-hdcp-pill">
        <span>Team Handicap:</span><strong class="total-hdcp-val">{{ totalTeamHandicap }}</strong>
      </div>
    </div>

    <div class="starting-podium-section">
      <div class="section-label-row">
        <div class="section-badge active-tag">
          <CheckCircle2 :size="13" class="text-emerald-400" /><span>TONIGHT'S 3 STARTING SHOOTERS</span>
        </div>
        <span v-if="targetedSlotIndex !== null" class="target-slot-hint">
          Slot {{ targetedSlotIndex + 1 }} targeted: tap a benched player below to swap
        </span>
      </div>

      <div class="starters-cards-grid">
        <div v-for="(shooter, sIdx) in activeLineup" :key="`starter-${sIdx}`" class="starter-slot-card" :class="{ 'is-targeted': targetedSlotIndex === sIdx }">
          <div class="starter-main-info">
            <div class="slot-badge-row">
              <span class="slot-badge">SLOT {{ sIdx + 1 }} · {{ slotLabels[sIdx] }}</span>
              <span v-if="shooter.isSub" class="sub-indicator-badge">SUB</span>
              <span v-if="isCurrentOperator(shooter.name)" class="operator-badge starter" title="Holding this device">⚡ You</span>
            </div>
            <div class="starter-name-row">
              <User :size="16" class="text-cyan-400 shrink-0" />
              <strong class="starter-name">{{ shooter.name }}</strong>
              <span class="starter-hdcp-chip">Hdcp {{ shooter.handicap }}</span>
            </div>
            <div class="player-status-toggle-group" role="group" :aria-label="`Status for ${shooter.name}`">
              <button v-for="opt in statusOptions" :key="opt.key" type="button" class="status-toggle-chip" :class="{ active: getEffectiveStatus(shooter.name, shooter.isSub) === opt.key, [`status-${opt.key}`]: true }" :disabled="readOnly" @click="togglePlayerStatus(shooter.name, opt.key, sIdx, shooter.handicap, shooter.id)">
                {{ opt.label }}
              </button>
            </div>
          </div>
          <div class="starter-actions-group">
            <div class="nudge-stepper-pair">
              <button type="button" class="nudge-stepper-btn" :disabled="readOnly || sIdx === 0" title="Move up in rotation order" aria-label="Move up" @click="moveSlotUp(sIdx)"><ChevronUp :size="16" /></button>
              <button type="button" class="nudge-stepper-btn" :disabled="readOnly || sIdx === 2" title="Move down in rotation order" aria-label="Move down" @click="moveSlotDown(sIdx)"><ChevronDown :size="16" /></button>
            </div>
            <button type="button" class="btn-target-swap" :class="{ active: targetedSlotIndex === sIdx }" :disabled="readOnly" :title="`Target Slot ${sIdx + 1}`" @click="selectTargetSlot(sIdx)">
              <ArrowRightLeft :size="13" /><span>{{ targetedSlotIndex === sIdx ? 'Targeted' : 'Swap' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="bench-pool-section">
      <div class="section-label-row">
        <div class="section-badge bench-tag"><Users :size="13" class="text-slate-400" /><span>AVAILABLE BENCH ({{ benchedCandidates.length }})</span></div>
        <span class="bench-subtext">Toggle Roster / Bench / Sub status or tap [+ S1/S2/S3] to start</span>
      </div>

      <div v-if="benchedCandidates.length === 0" class="empty-bench-callout">
        <span>All players in this category are already in tonight's starting 3. Switch to Subs or All to add fill-ins.</span>
      </div>

      <div v-else class="bench-cards-list">
        <div v-for="benchPlayer in benchedCandidates" :key="benchPlayer.id" class="bench-candidate-card" :class="{ 'is-sub': benchPlayer.isSub }">
          <div class="bench-info-group">
            <div class="bench-name-row">
              <strong class="bench-name">{{ benchPlayer.name }}</strong>
              <span class="roster-role-badge" :class="{ starter: benchPlayer.roleLabel === 'Starter', reserve: benchPlayer.roleLabel === 'Reserve', sub: benchPlayer.roleLabel === 'Sub' }">
                {{ benchPlayer.roleLabel === 'Starter' ? 'STARTER' : benchPlayer.roleLabel === 'Sub' ? 'SUB' : 'ROSTER' }}
              </span>
              <span class="bench-hdcp">Hdcp {{ benchPlayer.handicap }}</span>
              <span v-if="isCurrentOperator(benchPlayer.name)" class="operator-badge bench" title="Holding this device from bench">⚡ You</span>
            </div>
            <div class="bench-meta-row">
              <span v-if="benchPlayer.gamesPlayed" class="bench-stats">{{ benchPlayer.gamesPlayed }} GP • {{ benchPlayer.winPercentage }}%</span>
              <div class="player-status-toggle-group" role="group" :aria-label="`Status for ${benchPlayer.name}`">
                <button v-for="opt in statusOptions" :key="opt.key" type="button" class="status-toggle-chip" :class="{ active: getEffectiveStatus(benchPlayer.name, benchPlayer.isSub) === opt.key, [`status-${opt.key}`]: true }" :disabled="readOnly" @click="togglePlayerStatus(benchPlayer.name, opt.key, undefined, benchPlayer.handicap, benchPlayer.id)">
                  {{ opt.label }}
                </button>
              </div>
            </div>
          </div>

          <div class="bench-assign-actions">
            <button v-if="targetedSlotIndex !== null" type="button" class="btn-direct-assign primary" :disabled="readOnly" @click="assignPlayerToSlot(targetedSlotIndex, benchPlayer)">
              <Check :size="13" /><span>Put in Slot {{ targetedSlotIndex + 1 }}</span>
            </button>
            <div v-else class="slot-quick-pickers">
              <button v-for="slotNum in [1, 2, 3]" :key="`assign-${benchPlayer.id}-slot-${slotNum}`" type="button" class="btn-direct-assign mini" :disabled="readOnly" :title="`Put ${benchPlayer.name} into Slot ${slotNum}`" @click="assignPlayerToSlot(slotNum - 1, benchPlayer)">
                + S{{ slotNum }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
