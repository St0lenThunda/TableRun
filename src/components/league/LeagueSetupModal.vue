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
  getLocalizedLeagueKit,
  CHAMPS_NORTH_PRESET,
  type LeagueRuleKit,
  type GenericLeagueConfig,
} from '../../leagues';
import { useLeagueStore } from '../../stores/leagueStore';
import { useAppI18n } from '../../i18n';
import './leagueSetupModal.css';

const { t } = useAppI18n();
const leagueStore = useLeagueStore();

const step = ref<1 | 2 | 3>(1);
const kits = computed<LeagueRuleKit[]>(() =>
  listLeagueKits().map((kit) => getLocalizedLeagueKit(kit, t)),
);

const selectedKitId = ref<string>(leagueStore.activeKitId || 'champs-8ball-10pt');
const leagueName = ref<string>(
  leagueStore.activeLeagueConfig?.leagueName ||
    t('league.setupModal.defaultLeagueName', { discipline: t('glossary.eightBall') }),
);
const teamCount = ref<number>(leagueStore.activeLeagueConfig?.teamCount || 8);
const teamNamesText = ref<string>(t('league.setupModal.defaultTeamNames'));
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
    out.push(lines[i] || t('league.setupModal.teamFallback', { number: i + 1 }));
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
      :aria-label="t('league.setupModal.ariaLabel')"
      @click.self="handleClose"
    >
      <div class="wizard-card">
        <header class="wizard-header">
          <div class="wizard-title-group">
            <Trophy :size="18" class="wizard-icon" />
            <div>
              <h2 class="wizard-title">{{ t('league.setupModal.title') }}</h2>
              <p class="wizard-subtitle">{{ t('league.setupModal.stepSubtitle', { step }) }}</p>
            </div>
          </div>
          <button
            type="button"
            class="wizard-close-btn"
            :aria-label="t('league.setupModal.closeAria')"
            @click="handleClose"
          >
            <X :size="18" />
          </button>
        </header>

        <div class="wizard-steps-bar">
          <div class="step-pill" :class="{ active: step === 1, done: step > 1 }">{{ t('league.setupModal.step1') }}</div>
          <div class="step-pill" :class="{ active: step === 2, done: step > 2 }">{{ t('league.setupModal.step2') }}</div>
          <div class="step-pill" :class="{ active: step === 3 }">{{ t('league.setupModal.step3') }}</div>
        </div>

        <!-- Step 1: Rule Kit -->
        <section v-if="step === 1" class="wizard-body">
          <div class="preset-banner">
            <div>
              <strong>{{ t('league.setupModal.presetTitle') }}</strong>
              <p>{{ t('league.setupModal.presetDesc') }}</p>
            </div>
            <button type="button" class="btn-preset" @click="applyChampsNorthPreset">
              <Sparkles :size="14" /> {{ t('league.setupModal.loadPreset') }}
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
                <span>{{ t('league.setupModal.roundsCount', { count: kit.roundsPerMatch }) }}</span>
                <span>{{ kit.playersPerLineup }}v{{ kit.playersPerLineup }}</span>
                <span>{{ t('league.setupModal.weeksCount', { count: kit.defaultSeasonWeeks }) }}</span>
              </div>
            </button>
          </div>
        </section>

        <!-- Step 2: Teams -->
        <section v-else-if="step === 2" class="wizard-body">
          <label class="field-label">
            <span>{{ t('league.setupModal.leagueName') }}</span>
            <input v-model="leagueName" type="text" class="field-input" :placeholder="t('league.setupModal.leagueNamePlaceholder')" />
          </label>
          <label class="field-label">
            <span>{{ t('league.setupModal.teamCountLabel', { count: teamCount }) }}</span>
            <input v-model.number="teamCount" type="range" min="4" max="16" class="field-range" />
          </label>
          <label class="field-label">
            <span>{{ t('league.setupModal.teamNamesLabel') }}</span>
            <textarea
              v-model="teamNamesText"
              rows="6"
              class="field-textarea"
              :placeholder="t('league.setupModal.teamNamesPlaceholder')"
            ></textarea>
          </label>
        </section>

        <!-- Step 3: Venue & Room -->
        <section v-else class="wizard-body">
          <div class="two-col">
            <label class="field-label">
              <span>{{ t('league.setupModal.seasonStartLabel') }}</span>
              <input v-model="seasonStartDate" type="date" class="field-input" />
            </label>
            <label class="field-label">
              <span>{{ t('league.setupModal.tableCountLabel', { count: tableCount }) }}</span>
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
            <span>{{ t('league.setupModal.slugLabel') }}</span>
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
              <span><strong>{{ t('league.setupModal.summaryTeamsTables', { teams: parsedTeams.length, tables: tableCount }) }}</strong></span>
            </div>
            <div class="summary-row">
              <Sliders :size="14" />
              <span>{{ t('league.setupModal.summaryKit', { kit: selectedKit.name }) }}</span>
            </div>
            <div class="summary-row">
              <Check :size="14" />
              <span>{{ t('league.setupModal.summaryRoom', { slug: generatedSlug }) }}</span>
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
            <ArrowLeft :size="15" /> {{ t('common.back') }}
          </button>
          <span v-else></span>

          <button
            v-if="step < 3"
            type="button"
            class="btn-primary"
            @click="step = (step + 1) as 2 | 3"
          >
            {{ t('common.next') }} <ArrowRight :size="15" />
          </button>
          <button
            v-else
            type="button"
            class="btn-primary"
            @click="handleFinishAndLaunch"
          >
            <Check :size="15" /> {{ t('league.setupModal.launchLeague') }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>
