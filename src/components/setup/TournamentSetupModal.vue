<script setup lang="ts">
/**
 * @file TournamentSetupModal.vue
 * @description Guided Step-by-Step Tournament & Venue Setup Wizard.
 * Serves as the primary onboarding entry point for tournament directors to:
 * 1. Step 1: Configure tournament format (Single/Double Elim), discipline, race length, and financial entry fees.
 * 2. Step 2: Manage player roster, walk-in sign-ups, and enforce 100% dues collection before starting.
 * 3. Step 3: Configure venue tables, dispatch automation, review financial purse, and seed the bracket.
 *
 * Implements strict Anti-God Component decomposition (<500 lines) with externalized styles.
 */

import { ref, computed, watch } from 'vue';
import { useBracketStore, DEFAULT_DEMO_PLAYERS } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import { useDisplayStore } from '../../stores/displayStore';
import { usePayoutStore } from '../../stores/payoutStore';
import { useSponsorStore } from '../../stores/sponsorStore';
import { getOwnChannelId } from '../../services/syncChannel';
import type { Player, BracketFormat, GameDiscipline } from '../../types/bracket';
import TournamentRulesTab from './TournamentRulesTab.vue';
import PlayerRosterTab from './PlayerRosterTab.vue';
import VenueTablesTab from './VenueTablesTab.vue';
import {
  X,
  Sparkles,
  Check,
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  Lock,
  AlertCircle,
  DollarSign,
  Zap,
  Sliders,
} from 'lucide-vue-next';
import { playBreakShotCrack } from '../../utils/audioSynthesizer';
import { logger } from '../../utils/logger';
import './tournamentSetupModal.css';

const props = defineProps<{ isOpen: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const bracketStore = useBracketStore();
const tableStore = useTableStore();
const displayStore = useDisplayStore();
const payoutStore = usePayoutStore();
const sponsorStore = useSponsorStore();

// ==========================================
// WIZARD STEP NAVIGATION STATE
// ==========================================
type WizardStep = 1 | 2 | 3;
const currentStep = ref<WizardStep>(1);
/** Ignition state during the break shot launch sequence */
const isLaunching = ref(false);

/**
 * Automatically reset the wizard to Step 1 whenever the setup modal is opened.
 * This guarantees a clean, predictable director onboarding experience starting
 * from rules & format configuration every time the modal appears.
 */
watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      currentStep.value = 1;
      errorMessage.value = null;
      isLaunching.value = false;
      tourneyChannelSlug.value = getOwnChannelId();
    }
  }
);

// ==========================================
// FORM STATE & DYNAMIC DEFAULTS
// ==========================================

/**
 * Generates an engaging default tournament title incorporating the current day of the week.
 * e.g., "Tuesday Night 8-Ball Open" or "Saturday Night 9-Ball Open"
 */
function getDefaultTournamentName(discipline: GameDiscipline = '8-BALL'): string {
  const dayName = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());
  const discName =
    discipline === '8-BALL' ? '8-Ball' : discipline === '9-BALL' ? '9-Ball' : discipline === '10-BALL' ? '10-Ball' : discipline;
  return `${dayName} Night ${discName} Open`;
}

const tourneyDiscipline = ref<GameDiscipline>('8-BALL');
const tourneyName = ref<string>(getDefaultTournamentName('8-BALL'));
const tourneyChannelSlug = ref<string>(getOwnChannelId());
const tourneyFormat = ref<BracketFormat>('DOUBLE_ELIMINATION');
const tourneyRaceTo = ref(3);
const tourneyHandicap = ref<'NONE' | 'FARGO' | 'APA'>('NONE');
const tourneyAutoAssign = ref<boolean>(tableStore.autoAssignEnabled);
const tourneyTrackFinancials = ref<boolean>(false);
const tourneyEntryFee = ref<number>(20);

// Watch discipline to dynamically update tournament title if using default naming convention
watch(tourneyDiscipline, (newDisc) => {
  if (tourneyName.value.includes('Night') && tourneyName.value.includes('Open')) {
    tourneyName.value = getDefaultTournamentName(newDisc);
  }
});

// Start empty for live events; pre-seed 8 demo players only when Demo Mode is active
const playerList = ref<Player[]>(
  sponsorStore.isDemoMode
    ? DEFAULT_DEMO_PLAYERS.slice(0, 8).map((p, i) => ({
        ...p,
        id: `p-${Date.now()}-${i}`,
        seed: i + 1,
        hasPaid: true,
        feePaid: tourneyEntryFee.value,
      }))
    : []
);

/**
 * Whenever the buy-in / entry fee changes, synchronize all paid players
 * so their feePaid reflects the updated tournament buy-in amount.
 */
watch(tourneyEntryFee, (newFee) => {
  const fee = Number(newFee) || 0;
  playerList.value.forEach((p) => {
    if (p.hasPaid) {
      p.feePaid = fee;
    }
  });
});

const errorMessage = ref<string | null>(null);

// ==========================================
// FINANCIAL DUES & TOURNAMENT VALIDATION
// ==========================================

/** Number of registered players who have paid their entry fee */
const paidCount = computed(() => playerList.value.filter((p) => p.hasPaid).length);
/** Number of registered players with unpaid dues */
const unpaidCount = computed(() => (tourneyTrackFinancials.value ? playerList.value.length - paidCount.value : 0));
/** Strict guard: True only if 100% of participants have paid (or financials are disabled) */
const allDuesPaid = computed(() => !tourneyTrackFinancials.value || unpaidCount.value === 0);
/** Total projected gross prize pool */
const projectedPot = computed(() => playerList.value.length * (Number(tourneyEntryFee.value) || 0));
/** Total gross cash collected in hand */
const totalCollected = computed(() =>
  playerList.value.reduce((sum, p) => sum + (p.hasPaid ? (Number(tourneyEntryFee.value) || 0) : 0), 0)
);
/** Outstanding dollar balance across all unpaid players */
const unpaidTotalDue = computed(() => unpaidCount.value * (Number(tourneyEntryFee.value) || 0));

// ==========================================
// WIZARD STEP CONTROLS
// ==========================================

/**
 * Navigates directly to a wizard step if step validation permits.
 */
function goToStep(step: WizardStep) {
  if (step === currentStep.value) return;
  if (currentStep.value === 1 && step > 1 && !tourneyName.value.trim()) {
    errorMessage.value = 'Tournament name is required.';
    return;
  }
  if (currentStep.value === 2 && step === 3 && playerList.value.length < 2) {
    errorMessage.value = 'At least 2 players are required before configuring tables.';
    return;
  }
  errorMessage.value = null;
  currentStep.value = step;
}

/** Advances the wizard to the next sequential step after validating current form fields */
function nextStep() {
  if (currentStep.value === 1) {
    if (!tourneyName.value.trim()) {
      errorMessage.value = 'Tournament name is required.';
      return;
    }
    errorMessage.value = null;
    currentStep.value = 2;
  } else if (currentStep.value === 2) {
    if (playerList.value.length < 2) {
      errorMessage.value = 'At least 2 players are required to generate a tournament bracket.';
      return;
    }
    errorMessage.value = null;
    currentStep.value = 3;
  }
}

/** Retreats the wizard to the previous step */
function prevStep() {
  if (currentStep.value > 1) {
    errorMessage.value = null;
    currentStep.value = (currentStep.value - 1) as WizardStep;
  }
}

/** Quick director shortcut to settle all pending player dues in 1-click */
function markAllPlayersPaid() {
  playerList.value.forEach((p) => {
    p.hasPaid = true;
    p.feePaid = tourneyEntryFee.value;
  });
  errorMessage.value = null;
}

/**
 * Finalizes wizard setup, updates stores, and generates the tournament bracket.
 * Enforces the strict rule that tournaments cannot start until all dues are paid.
 *
 * @param reviewFirst - If true, auto-seeds the bracket and transitions immediately into the Pre-Flight Draw Review sheet.
 */
async function handleLaunchTournament(reviewFirst = false) {
  if (playerList.value.length < 2) {
    errorMessage.value = 'At least 2 players are required to generate a tournament bracket.';
    currentStep.value = 2;
    return;
  }

  // Strict Financial Guard: Tournament cannot start until all dues are paid
  if (tourneyTrackFinancials.value && !allDuesPaid.value) {
    errorMessage.value = `Cannot start tournament: ${unpaidCount.value} player(s) have unpaid entry dues ($${unpaidTotalDue.value} owed). All dues must be paid before launching.`;
    currentStep.value = 2;
    return;
  }

  try {
    isLaunching.value = true;
    if (!reviewFirst) {
      playBreakShotCrack();
      // Brief 350ms pause to let the break crack reverberate and shockwave expand
      await new Promise((resolve) => setTimeout(resolve, 350));
    }

    tableStore.setAutoAssign(tourneyAutoAssign.value);
    if (tourneyTrackFinancials.value) {
      payoutStore.updateConfig({ entryFee: tourneyEntryFee.value });
    }

    await bracketStore.createNewTournament({
      name: tourneyName.value,
      format: tourneyFormat.value,
      discipline: tourneyDiscipline.value,
      defaultRaceTo: tourneyRaceTo.value,
      handicapType: tourneyHandicap.value,
      trackFinancials: tourneyTrackFinancials.value,
      entryFee: tourneyEntryFee.value,
      customPlayers: [...playerList.value],
      channelSlug: tourneyChannelSlug.value,
    });

    errorMessage.value = null;
    displayStore.toggleLandingMode(false);
    emit('close');

    if (reviewFirst) {
      bracketStore.openPreFlightReview();
    }
  } catch (err) {
    logger.error('[TournamentSetupModal] Failed to launch tournament', err);
    errorMessage.value = err instanceof Error ? err.message : 'Failed to launch tournament.';
  } finally {
    isLaunching.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="isOpen" class="modal-backdrop" role="dialog" aria-modal="true" @click.self="emit('close')">
        <div class="setup-modal-card" :class="{ 'launch-ignited': isLaunching }">
          <!-- Break Shot Launch Radial Shockwave -->
          <div v-if="isLaunching" class="launch-shockwave" aria-hidden="true"></div>

          <!-- Header -->
          <div class="modal-header">
            <div>
              <div class="header-badge">
                <Sparkles :size="13" />
                <span>TOURNAMENT DIRECTOR WIZARD</span>
              </div>
              <h2 class="modal-title">New Tournament Setup</h2>
            </div>
            <button type="button" class="close-btn" aria-label="Close dialog" @click="emit('close')">
              <X :size="20" />
            </button>
          </div>

          <!-- Wizard Stepper Track -->
          <div class="wizard-stepper" role="tablist">
            <!-- Step 1: Rules & Format -->
            <button
              type="button"
              class="wizard-step"
              :class="{ active: currentStep === 1, completed: currentStep > 1 }"
              @click="goToStep(1)"
            >
              <div class="step-indicator">
                <Check v-if="currentStep > 1" :size="14" />
                <span v-else>1</span>
              </div>
              <div class="step-text">
                <span class="step-title">1. Rules & Format</span>
                <span class="step-subtitle">Format & Discipline</span>
              </div>
            </button>

            <div class="step-connector" :class="{ completed: currentStep > 1, 'laser-active': currentStep >= 1 }"></div>

            <!-- Step 2: Player Roster & Fees -->
            <button
              type="button"
              class="wizard-step"
              :class="{ active: currentStep === 2, completed: currentStep > 2 }"
              @click="goToStep(2)"
            >
              <div class="step-indicator">
                <Check v-if="currentStep > 2" :size="14" />
                <span v-else>2</span>
              </div>
              <div class="step-text">
                <span class="step-title">2. Player Roster & Fees</span>
                <span class="step-subtitle">
                  {{ playerList.length }} Players
                  <template v-if="tourneyTrackFinancials">({{ paidCount }}/{{ playerList.length }} Paid)</template>
                  <template v-else>(Free Play)</template>
                </span>
              </div>
            </button>

            <div class="step-connector" :class="{ completed: currentStep > 2, 'laser-active': currentStep >= 2 }"></div>

            <!-- Step 3: Venue Tables & Automation -->
            <button
              type="button"
              class="wizard-step"
              :class="{ active: currentStep === 3 }"
              :disabled="playerList.length < 2"
              @click="goToStep(3)"
            >
              <div class="step-indicator"><span>3</span></div>
              <div class="step-text">
                <span class="step-title">3. Venue Tables & Automation</span>
                <span class="step-subtitle">{{ tableStore.tables.length }} Tables & Dispatch</span>
              </div>
            </button>
          </div>

          <!-- Wizard Body: Step Panes with Spatial Transitions -->
          <div class="modal-body">
            <Transition name="wizard-pane" mode="out-in">
              <TournamentRulesTab
                v-if="currentStep === 1"
                key="step-1"
                v-model:name="tourneyName"
                v-model:format="tourneyFormat"
                v-model:discipline="tourneyDiscipline"
                v-model:race-to="tourneyRaceTo"
                v-model:handicap-type="tourneyHandicap"
                v-model:channel-slug="tourneyChannelSlug"
              />

              <PlayerRosterTab
                v-else-if="currentStep === 2"
                key="step-2"
                v-model:players="playerList"
                v-model:track-financials="tourneyTrackFinancials"
                v-model:entry-fee="tourneyEntryFee"
                :is-flat-race="tourneyHandicap === 'NONE'"
              />

              <VenueTablesTab
                v-else-if="currentStep === 3"
                key="step-3"
                v-model:auto-assign="tourneyAutoAssign"
              />
            </Transition>
          </div>

          <!-- Error Alert Banner -->
          <div v-if="errorMessage" class="error-banner">{{ errorMessage }}</div>

          <!-- Unpaid Dues Blocking Banner (Displayed in Step 3 or when dues pending) -->
          <div v-if="tourneyTrackFinancials && !allDuesPaid && currentStep === 3" class="dues-warning-banner">
            <div class="dues-warning-left">
              <AlertCircle :size="16" />
              <span><strong>Tournament Cannot Start:</strong> {{ unpaidCount }} player(s) unpaid (${{ unpaidTotalDue }} owed).</span>
            </div>
            <button type="button" class="btn-quick-collect" @click="markAllPlayersPaid">
              <DollarSign :size="13" />
              <span>Mark All Paid (${{ tourneyEntryFee }})</span>
            </button>
          </div>

          <!-- Modal Footer: Step Navigation & Launch Controls -->
          <div class="modal-footer">
            <div class="footer-summary">
              <span class="step-counter-pill">Step {{ currentStep }} of 3</span>
              <strong>{{ playerList.length }} Players</strong>
              <span>•</span>
              <strong>{{ tableStore.tables.length }} Tables</strong>
              <span>•</span>
              <span>{{ tourneyHandicap === 'NONE' ? 'Flat Race' : 'Handicapped' }}</span>
              <template v-if="tourneyTrackFinancials">
                <span>•</span>
                <span :class="allDuesPaid ? 'text-emerald' : 'text-amber'">
                  💵 ${{ tourneyEntryFee }} Entry ({{ allDuesPaid ? `$${projectedPot} Pot • All Paid` : `$${totalCollected}/$${projectedPot} • ${unpaidCount} Unpaid` }})
                </span>
              </template>
              <template v-else>
                <span>•</span>
                <span class="text-emerald">🍺 Free Play</span>
              </template>
            </div>

            <div class="footer-buttons">
              <!-- Back / Cancel Button -->
              <button v-if="currentStep === 1" type="button" class="btn btn-secondary" @click="emit('close')">Cancel</button>
              <button v-else type="button" class="btn btn-secondary" @click="prevStep">
                <ArrowLeft :size="15" />
                <span>{{ currentStep === 2 ? 'Back to Rules' : 'Back to Roster' }}</span>
              </button>

              <!-- Step 1 & 2: Next Button -->
              <button v-if="currentStep === 1" type="button" class="btn btn-step-next" @click="nextStep">
                <span>Continue to Player Roster</span>
                <ArrowRight :size="15" />
              </button>

              <button
                v-else-if="currentStep === 2"
                type="button"
                class="btn btn-step-next"
                :disabled="playerList.length < 2"
                @click="nextStep"
              >
                <span>Continue to Tables</span>
                <ArrowRight :size="15" />
              </button>

              <!-- Step 3: Seed & Review or Quick Launch (Strictly blocked if dues unpaid) -->
              <div v-else-if="currentStep === 3" class="step-3-launch-actions">
                <button
                  type="button"
                  class="btn btn-review-seed"
                  :disabled="playerList.length < 2 || (tourneyTrackFinancials && !allDuesPaid) || isLaunching"
                  :title="
                    tourneyTrackFinancials && !allDuesPaid
                      ? `Cannot start tournament until all ${unpaidCount} unpaid player dues are collected.`
                      : 'Auto-seed bracket and open interactive mobile draw review'
                  "
                  @click="handleLaunchTournament(true)"
                >
                  <Sliders :size="15" />
                  <span>Auto-Seed & Review</span>
                </button>

                <button
                  type="button"
                  :class="['btn btn-launch', { 'btn-ignited': isLaunching }]"
                  :disabled="playerList.length < 2 || (tourneyTrackFinancials && !allDuesPaid) || isLaunching"
                  :title="
                    tourneyTrackFinancials && !allDuesPaid
                      ? `Cannot start tournament until all ${unpaidCount} unpaid player dues are collected.`
                      : 'Quick launch bracket directly'
                  "
                  @click="handleLaunchTournament(false)"
                >
                  <Zap v-if="isLaunching" :size="16" />
                  <component
                    :is="tourneyTrackFinancials && !allDuesPaid ? Lock : CheckCircle"
                    v-else
                    :size="16"
                  />
                  <span>
                    {{
                      isLaunching
                        ? '⚡ Breaking Rack...'
                        : tourneyTrackFinancials && !allDuesPaid
                          ? `Cannot Start (${unpaidCount} Dues Unpaid)`
                          : 'Quick Launch'
                    }}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
