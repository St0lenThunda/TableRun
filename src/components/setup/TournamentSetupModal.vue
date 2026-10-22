<script setup lang="ts">
/**
 * @file TournamentSetupModal.vue
 * @description Tournament & Venue Setup Modal.
 * Serves as the primary entry point for tournament directors to:
 * 1. Configure tournament format (Single/Double Elim), discipline (8/9/10-Ball), and race length.
 * 2. Enter and manage player rosters (names, FargoRate ratings, APA skill levels, seeds).
 * 3. Configure the venue table inventory (7ft, 8ft, 9ft tables).
 *
 * Decomposed into sub-tabs (TournamentRulesTab, PlayerRosterTab, VenueTablesTab)
 * to strictly adhere to the Spectral Suite Anti-God Component rule (<500 lines).
 */

import { ref } from 'vue';
import { useBracketStore, DEFAULT_DEMO_PLAYERS } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import { useDisplayStore } from '../../stores/displayStore';
import type { Player, BracketFormat, GameDiscipline } from '../../types/bracket';
import TournamentRulesTab from './TournamentRulesTab.vue';
import PlayerRosterTab from './PlayerRosterTab.vue';
import VenueTablesTab from './VenueTablesTab.vue';
import {
  X,
  Trophy,
  Users,
  Grid,
  Sparkles,
  CheckCircle,
} from 'lucide-vue-next';

defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const bracketStore = useBracketStore();
const tableStore = useTableStore();
const displayStore = useDisplayStore();

const activeTab = ref<'TOURNAMENT' | 'PLAYERS' | 'TABLES'>('TOURNAMENT');

// Form state
const tourneyName = ref('Friday Night 8-Ball Open');
const tourneyFormat = ref<BracketFormat>('DOUBLE_ELIMINATION');
const tourneyDiscipline = ref<GameDiscipline>('8-BALL');
const tourneyRaceTo = ref(3);
const tourneyHandicap = ref<'NONE' | 'FARGO' | 'APA'>('NONE');
const playerList = ref<Player[]>([...DEFAULT_DEMO_PLAYERS.slice(0, 8)]);
const errorMessage = ref<string | null>(null);

async function handleLaunchTournament() {
  if (playerList.value.length < 2) {
    errorMessage.value = 'At least 2 players are required to generate a tournament bracket.';
    activeTab.value = 'PLAYERS';
    return;
  }

  try {
    await bracketStore.createNewTournament({
      name: tourneyName.value,
      format: tourneyFormat.value,
      discipline: tourneyDiscipline.value,
      defaultRaceTo: tourneyRaceTo.value,
      handicapType: tourneyHandicap.value,
      customPlayers: [...playerList.value],
    });
    errorMessage.value = null;
    displayStore.toggleLandingMode(false);
    emit('close');
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Failed to launch tournament.';
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        @click.self="emit('close')"
      >
        <div class="setup-modal-card">
          <!-- Header -->
          <div class="modal-header">
            <div>
              <div class="header-badge">
                <Sparkles :size="13" />
                <span>TOURNAMENT DIRECTOR ENTRY POINT</span>
              </div>
              <h2 class="modal-title">New Tournament & Venue Setup</h2>
            </div>

            <button
              type="button"
              class="close-btn"
              aria-label="Close dialog"
              @click="emit('close')"
            >
              <X :size="20" />
            </button>
          </div>

          <!-- Navigation Tabs -->
          <div class="setup-tabs">
            <button
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === 'TOURNAMENT' }"
              @click="activeTab = 'TOURNAMENT'"
            >
              <Trophy :size="15" />
              <span>1. Tournament Rules</span>
            </button>

            <button
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === 'PLAYERS' }"
              @click="activeTab = 'PLAYERS'"
            >
              <Users :size="15" />
              <span>2. Player Roster ({{ playerList.length }})</span>
            </button>

            <button
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === 'TABLES' }"
              @click="activeTab = 'TABLES'"
            >
              <Grid :size="15" />
              <span>3. Venue Tables ({{ tableStore.tables.length }})</span>
            </button>
          </div>

          <!-- Tab Content Panes -->
          <div class="modal-body">
            <TournamentRulesTab
              v-if="activeTab === 'TOURNAMENT'"
              v-model:name="tourneyName"
              v-model:format="tourneyFormat"
              v-model:discipline="tourneyDiscipline"
              v-model:race-to="tourneyRaceTo"
              v-model:handicap-type="tourneyHandicap"
            />

            <PlayerRosterTab
              v-else-if="activeTab === 'PLAYERS'"
              v-model:players="playerList"
              :is-flat-race="tourneyHandicap === 'NONE'"
            />

            <VenueTablesTab
              v-else
            />
          </div>

          <!-- Error Alert Banner -->
          <div v-if="errorMessage" class="error-banner">
            {{ errorMessage }}
          </div>

          <!-- Modal Footer Actions -->
          <div class="modal-footer">
            <div class="footer-summary">
              <strong>{{ playerList.length }} Players</strong>
              <span>•</span>
              <strong>{{ tableStore.tables.length }} Tables</strong>
              <span>•</span>
              <span>{{ tourneyHandicap === 'NONE' ? 'Flat Race' : 'Handicapped' }}</span>
            </div>

            <div class="footer-buttons">
              <button type="button" class="btn btn-secondary" @click="emit('close')">
                Cancel
              </button>
              <button
                type="button"
                class="btn btn-primary"
                :disabled="playerList.length < 2"
                @click="handleLaunchTournament"
              >
                <CheckCircle :size="16" />
                <span>Seed & Launch Tournament</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(3, 7, 18, 0.85);
  backdrop-filter: blur(12px);
  padding: 16px;
}

.setup-modal-card {
  width: 100%;
  max-width: 680px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(135deg, rgba(20, 26, 42, 0.98), rgba(12, 16, 26, 0.98));
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 20px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.85), 0 0 30px rgba(6, 182, 212, 0.15);
  padding: 24px;
  color: #f8fafc;
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
}

.header-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.8px;
  color: #06b6d4;
  margin-bottom: 4px;
}

.modal-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #f1f5f9;
}

.close-btn {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  transition: all 0.2s;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.setup-tabs {
  display: flex;
  gap: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 12px;
  margin-bottom: 16px;
}

.tab-btn {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  color: #94a3b8;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s;
}

.tab-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.tab-btn.active {
  background: rgba(6, 182, 212, 0.15);
  border-color: rgba(6, 182, 212, 0.5);
  color: #38bdf8;
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  margin-bottom: 16px;
  padding-right: 4px;
}

.error-banner {
  padding: 10px 14px;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #fca5a5;
  border-radius: 8px;
  font-size: 12px;
  margin-bottom: 16px;
}

.modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding-top: 16px;
}

.footer-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #94a3b8;
}

.footer-buttons {
  display: flex;
  gap: 10px;
}

.btn {
  padding: 10px 18px;
  font-size: 13px;
  font-weight: 600;
  border-radius: 10px;
  cursor: pointer;
  border: none;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.btn-primary {
  background: linear-gradient(135deg, #06b6d4, #0284c7);
  color: #fff;
  box-shadow: 0 4px 14px rgba(6, 182, 212, 0.35);
}

.btn-primary:hover:not(:disabled) {
  filter: brightness(1.15);
}

.btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
  transform: scale(0.97);
}
</style>
