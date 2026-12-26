<!--
  LeagueSetupModal.vue
  3-Step Zero-Friction "New League Wizard" (#league-setup).
  Lets any venue pick a LeagueRuleKit (or Champ's North preset), enter 4-16 team names,
  set start date, table count (3-8), and room slug, then launch immediately.
-->
<script setup lang="ts">
import { ref, computed } from 'vue';
import { X, Trophy, Users, Sliders, Check, Sparkles, ArrowRight, ArrowLeft } from 'lucide-vue-next';
import {
  listLeagueKits,
  CHAMPS_NORTH_PRESET,
  type LeagueRuleKit,
  type GenericLeagueConfig,
} from '../../leagues';
import { useLeagueStore } from '../../stores/leagueStore';

const leagueStore = useLeagueStore();

const step = ref<1 | 2 | 3>(1);
const kits = computed<LeagueRuleKit[]>(() => listLeagueKits());

const selectedKitId = ref<string>(leagueStore.activeKitId || 'champs-8ball-10pt');
const leagueName = ref<string>(leagueStore.activeLeagueConfig?.leagueName || 'Tuesday Open 8-Ball');
const teamCount = ref<number>(leagueStore.activeLeagueConfig?.teamCount || 8);
const teamNamesText = ref<string>(
  'Cue Crew\nRack Attack\n8-Ball Express\nBreak & Run\nCorner Pocket\nChalk & Roll\nBank Shot\nScratch Free',
);
const tableCount = ref<number>(leagueStore.venueTableCount || 4);
const seasonStartDate = ref<string>(
  leagueStore.activeLeagueConfig?.seasonStartDate || new Date().toISOString().slice(0, 10),
);
const customChannelSlug = ref<string>('');

const selectedKit = computed<LeagueRuleKit>(
  () => kits.value.find((k) => k.id === selectedKitId.value) ?? kits.value[0],
);

const generatedSlug = computed<string>(() => {
  if (customChannelSlug.value.trim()) {
    return customChannelSlug.value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 36);
  }
  const base = leagueName.value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  return base || 'venue-league-room';
});

const parsedTeams = computed<string[]>(() => {
  const lines = teamNamesText.value
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const clampedCount = Math.max(4, Math.min(16, teamCount.value));
  const out: string[] = [];
  for (let i = 0; i < clampedCount; i++) {
    out.push(lines[i] || `Team ${i + 1}`);
  }
  return out;
});

function applyChampsNorthPreset(): void {
  selectedKitId.value = CHAMPS_NORTH_PRESET.kitId;
  leagueName.value = CHAMPS_NORTH_PRESET.name;
  const names = Object.values(CHAMPS_NORTH_PRESET.teamDirectory);
  teamCount.value = Math.max(4, Math.min(16, names.length));
  teamNamesText.value = names.join('\n');
  customChannelSlug.value = CHAMPS_NORTH_PRESET.defaultChannel;
  tableCount.value = 3;
}

function handleFinishAndLaunch(): void {
  const config: GenericLeagueConfig = {
    leagueId: `league-${Date.now()}`,
    leagueName: leagueName.value.trim() || selectedKit.value.name,
    kitId: selectedKitId.value,
    channelId: generatedSlug.value,
    teamCount: parsedTeams.value.length,
    tableCount: Math.max(
      selectedKit.value.tableRange.min,
      Math.min(selectedKit.value.tableRange.max, tableCount.value),
    ),
    seasonStartDate: seasonStartDate.value,
  };
  leagueStore.configureLeague(config);
  leagueStore.closeSetupModal();
  leagueStore.openModal();
  step.value = 1;
}

function handleClose(): void {
  leagueStore.closeSetupModal();
  step.value = 1;
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="leagueStore.isSetupModalOpen"
      class="wizard-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="New League Wizard"
      @click.self="handleClose"
    >
      <div class="wizard-card">
        <header class="wizard-header">
          <div class="wizard-title-group">
            <Trophy :size="18" class="wizard-icon" />
            <div>
              <h2 class="wizard-title">New League Wizard</h2>
              <p class="wizard-subtitle">Step {{ step }} of 3 • Zero-Friction Setup</p>
            </div>
          </div>
          <button
            type="button"
            class="wizard-close-btn"
            aria-label="Close New League Wizard"
            @click="handleClose"
          >
            <X :size="18" />
          </button>
        </header>

        <div class="wizard-steps-bar">
          <div class="step-pill" :class="{ active: step === 1, done: step > 1 }">1. Rule Kit</div>
          <div class="step-pill" :class="{ active: step === 2, done: step > 2 }">2. Teams</div>
          <div class="step-pill" :class="{ active: step === 3 }">3. Venue & Room</div>
        </div>

        <!-- Step 1: Rule Kit -->
        <section v-if="step === 1" class="wizard-body">
          <div class="preset-banner">
            <div>
              <strong>Champ's North 8-Ball Preset</strong>
              <p>7 teams, 14 weeks, 10-point must, cash envelopes.</p>
            </div>
            <button type="button" class="btn-preset" @click="applyChampsNorthPreset">
              <Sparkles :size="14" /> Load Preset
            </button>
          </div>

          <div class="kit-grid">
            <button
              v-for="kit in kits"
              :key="kit.id"
              type="button"
              class="kit-option"
              :class="{ selected: selectedKitId === kit.id }"
              @click="selectedKitId = kit.id"
            >
              <div class="kit-top">
                <span class="kit-name">{{ kit.name }}</span>
                <span class="kit-chip">{{ kit.shortLabel }}</span>
              </div>
              <p class="kit-desc">{{ kit.description }}</p>
              <div class="kit-meta">
                <span>{{ kit.roundsPerMatch }} Rounds</span>
                <span>{{ kit.playersPerLineup }}v{{ kit.playersPerLineup }}</span>
                <span>{{ kit.defaultSeasonWeeks }} Wks</span>
              </div>
            </button>
          </div>
        </section>

        <!-- Step 2: Teams -->
        <section v-else-if="step === 2" class="wizard-body">
          <label class="field-label">
            <span>League Name</span>
            <input v-model="leagueName" type="text" class="field-input" placeholder="e.g. Tuesday Open 8-Ball" />
          </label>
          <label class="field-label">
            <span>Number of Teams ({{ teamCount }})</span>
            <input v-model.number="teamCount" type="range" min="4" max="16" class="field-range" />
          </label>
          <label class="field-label">
            <span>Team Names (one per line)</span>
            <textarea
              v-model="teamNamesText"
              rows="6"
              class="field-textarea"
              placeholder="Enter team names, one per line"
            ></textarea>
          </label>
        </section>

        <!-- Step 3: Venue & Room -->
        <section v-else class="wizard-body">
          <div class="two-col">
            <label class="field-label">
              <span>Season Start Date</span>
              <input v-model="seasonStartDate" type="date" class="field-input" />
            </label>
            <label class="field-label">
              <span>Active Pool Tables ({{ tableCount }})</span>
              <input
                v-model.number="tableCount"
                type="number"
                :min="selectedKit.tableRange.min"
                :max="selectedKit.tableRange.max"
                class="field-input"
              />
            </label>
          </div>

          <label class="field-label">
            <span>Sync Room Slug (auto-generated if blank)</span>
            <input
              v-model="customChannelSlug"
              type="text"
              class="field-input"
              :placeholder="generatedSlug"
            />
          </label>

          <div class="summary-box">
            <div class="summary-row">
              <Users :size="14" />
              <span><strong>{{ parsedTeams.length }} Teams</strong> on <strong>{{ tableCount }} Tables</strong></span>
            </div>
            <div class="summary-row">
              <Sliders :size="14" />
              <span>Kit: <strong>{{ selectedKit.name }}</strong></span>
            </div>
            <div class="summary-row">
              <Check :size="14" />
              <span>Room: <code>{{ generatedSlug }}</code></span>
            </div>
          </div>
        </section>

        <footer class="wizard-footer">
          <button
            v-if="step > 1"
            type="button"
            class="btn-secondary"
            @click="step = (step - 1) as 1 | 2"
          >
            <ArrowLeft :size="15" /> Back
          </button>
          <span v-else></span>

          <button
            v-if="step < 3"
            type="button"
            class="btn-primary"
            @click="step = (step + 1) as 2 | 3"
          >
            Next <ArrowRight :size="15" />
          </button>
          <button
            v-else
            type="button"
            class="btn-primary"
            @click="handleFinishAndLaunch"
          >
            <Check :size="15" /> Launch League
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.wizard-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(5, 8, 16, 0.82);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.wizard-card {
  width: 100%;
  max-width: 620px;
  max-height: 90vh;
  overflow-y: auto;
  background: #0f172a;
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 16px;
  color: #f8fafc;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
}

.wizard-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.2);
}

.wizard-title-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.wizard-icon {
  color: var(--accent, #38bdf8);
}

.wizard-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
}

.wizard-subtitle {
  margin: 2px 0 0;
  font-size: 0.78rem;
  color: #cbd5e1;
}

.wizard-close-btn {
  min-width: 44px;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(30, 41, 59, 0.8);
  color: #f8fafc;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.wizard-steps-bar {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding: 12px 20px;
  background: rgba(15, 23, 42, 0.6);
}

.step-pill {
  text-align: center;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 600;
  color: #cbd5e1;
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.step-pill.active {
  color: #0f172a;
  background: var(--accent, #38bdf8);
  border-color: var(--accent, #38bdf8);
}

.step-pill.done {
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.45);
}

.wizard-body {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.preset-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.4);
  font-size: 0.82rem;
}

.preset-banner p {
  margin: 2px 0 0;
  color: #fde68a;
  font-size: 0.76rem;
}

.btn-preset {
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #f59e0b;
  background: #f59e0b;
  color: #0f172a;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.kit-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
}

.kit-option {
  text-align: left;
  min-height: 44px;
  padding: 12px;
  border-radius: 12px;
  background: rgba(30, 41, 59, 0.7);
  border: 1px solid rgba(148, 163, 184, 0.25);
  color: #f8fafc;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.kit-option.selected {
  border-color: var(--accent, #38bdf8);
  background: rgba(56, 189, 248, 0.14);
}

.kit-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.kit-name {
  font-weight: 700;
  font-size: 0.88rem;
}

.kit-chip {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.2);
  color: #7dd3fc;
}

.kit-desc {
  margin: 0;
  font-size: 0.76rem;
  color: #cbd5e1;
}

.kit-meta {
  display: flex;
  gap: 10px;
  font-size: 0.72rem;
  color: #93c5fd;
  font-weight: 600;
}

.field-label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 600;
  color: #e2e8f0;
}

.field-input,
.field-textarea {
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: #1e293b;
  color: #f8fafc;
  font-size: 0.9rem;
}

.two-col {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.summary-box {
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.35);
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.84rem;
}

.summary-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.wizard-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px;
  border-top: 1px solid rgba(148, 163, 184, 0.2);
}

.btn-primary,
.btn-secondary {
  min-height: 44px;
  padding: 0 18px;
  border-radius: 10px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-primary {
  background: var(--accent, #38bdf8);
  color: #0f172a;
  border: 1px solid var(--accent, #38bdf8);
}

.btn-secondary {
  background: rgba(30, 41, 59, 0.9);
  color: #f8fafc;
  border: 1px solid rgba(148, 163, 184, 0.35);
}
</style>
