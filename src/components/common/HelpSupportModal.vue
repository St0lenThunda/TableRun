<script setup lang="ts">
/**
 * @file HelpSupportModal.vue
 * @description Support, suggestions, and problem reporting modal with automated tournament diagnostics.
 * Adheres strictly to the Spectral Suite Anti-God Component rule (<500 lines) and "No Native Dialogs" rule.
 */

import { ref, computed, watch } from 'vue';
import { useHelpStore, SUPPORT_EMAIL, type HelpCategory } from '../../stores/helpStore';
import { useBracketStore } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import { logger } from '../../utils/logger';
import { useAppI18n, formatDisciplineLabel } from '../../i18n';
import TournamentDiagnosticsCard from './TournamentDiagnosticsCard.vue';
import FirstNightGuideModal from './FirstNightGuideModal.vue';
import './helpSupportModal.css';
import {
  X,
  HelpCircle,
  Lightbulb,
  AlertTriangle,
  MessageSquare,
  Check,
  Copy,
  Mail,
  Send,
  BookOpen,
} from 'lucide-vue-next';

const { t } = useAppI18n();
const helpStore = useHelpStore();
const bracketStore = useBracketStore();
const tableStore = useTableStore();

const contact = ref('');
const subject = ref('');
const message = ref('');
const includeTelemetry = ref(true);
const isSubmitted = ref(false);
const copySuccess = ref(false);
const errorMessage = ref('');
const isFirstNightOpen = ref(false);

const activeCategory = computed<HelpCategory>({
  get: () => helpStore.selectedCategory,
  set: (val) => {
    helpStore.selectedCategory = val;
  },
});

watch(
  () => helpStore.isOpen,
  (open) => {
    if (open) {
      isSubmitted.value = false;
      errorMessage.value = '';
      copySuccess.value = false;
    }
  }
);

/**
 * Live diagnostic tournament telemetry.
 */
const tournamentDiagnostics = computed(() => {
  const tInfo = bracketStore.activeTournament;
  const inMatchTables = tableStore.tables
    .filter((tbl) => tbl.status === 'IN_MATCH' && tbl.currentMatchId)
    .map((tbl) => {
      const match = bracketStore.matches.find((m) => m.id === tbl.currentMatchId);
      const p1Name = match?.player1.player?.name ?? t('commonModals.helpSupport.player1Short');
      const p2Name = match?.player2.player?.name ?? t('commonModals.helpSupport.player2Short');
      return `${tbl.name}: ${match?.code ?? tbl.currentMatchId} (${p1Name} ${t('common.vs')} ${p2Name})`;
    });

  return {
    tournamentId: tInfo?.id ?? 'none',
    tournamentName: tInfo?.name ?? t('commonModals.help.noActiveTourney'),
    format: tInfo?.format ?? 'N/A',
    discipline: tInfo?.discipline ?? 'N/A',
    defaultRaceTo: tInfo?.defaultRaceTo ?? 'N/A',
    handicapType: tInfo?.handicapType ?? 'N/A',
    status: tInfo?.status ?? 'N/A',
    playerCount: bracketStore.players.length,
    completedMatches: bracketStore.completedMatchesCount,
    totalPlayableMatches: bracketStore.playableMatchesTotal,
    progressPercent: `${bracketStore.progressPercent}%`,
    readyQueueCount: bracketStore.readyQueue.length,
    activeTablesInMatch: inMatchTables,
    totalTables: tableStore.tables.length,
    userRole: bracketStore.isCurrentDeviceCreator ? t('commonModals.help.creatorRole') : t('commonModals.help.viewerRole'),
    clientTimestamp: new Date().toISOString(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : t('commonModals.help.unknown'),
    onlineStatus: typeof navigator !== 'undefined' ? (navigator.onLine ? t('common.online') : t('common.offline')) : t('commonModals.help.unknown'),
  };
});

function buildFullReportMarkdown(): string {
  const d = tournamentDiagnostics.value;
  return [
    t('commonModals.help.reportHeading', { subject: subject.value || activeCategory.value }),
    t('commonModals.help.reportCategory', { category: activeCategory.value }),
    t('commonModals.help.reportSubmittedBy', { contact: contact.value || t('commonModals.help.anonymous') }),
    t('commonModals.help.reportDate', { date: new Date().toLocaleString() }),
    '',
    t('commonModals.help.reportMessage'),
    message.value || t('commonModals.help.noDescription'),
    '',
    includeTelemetry.value ? t('commonModals.help.reportDiagHeading') : '',
    includeTelemetry.value
      ? [
          `- **${t('commonModals.diagnostics.tournament')}** ${d.tournamentName} (\`${d.tournamentId}\`)`,
          `- **${t('commonModals.diagnostics.formatGame')}** ${d.format} | ${formatDisciplineLabel(d.discipline, t)} | ${d.defaultRaceTo} | ${d.handicapType}`,
          `- **${t('commonModals.diagnostics.progress')}** ${d.completedMatches}/${d.totalPlayableMatches} (${d.progressPercent}) | ${d.status}`,
          `- **${t('common.players')}:** ${d.playerCount} | ${d.readyQueueCount}`,
          `- **${t('commonModals.diagnostics.tables')}** ${d.totalTables} | ${d.activeTablesInMatch.length ? d.activeTablesInMatch.join(', ') : '-'}`,
          `- **${t('commonModals.diagnostics.roleStatus')}** ${d.userRole} | ${d.onlineStatus} | ${d.userAgent}`,
        ].join('\n')
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

async function handleCopyReport() {
  const report = buildFullReportMarkdown();
  try {
    await navigator.clipboard.writeText(report);
    copySuccess.value = true;
    setTimeout(() => {
      copySuccess.value = false;
    }, 2500);
  } catch (err) {
    logger.error('Failed to copy feedback to clipboard', err);
  }
}

function handleOpenEmail() {
  const subjectEncoded = encodeURIComponent(
    `[TableRun ${activeCategory.value}] ${subject.value || t('commonModals.helpSupport.supportRequestSubject')}`,
  );
  const bodyEncoded = encodeURIComponent(buildFullReportMarkdown());
  const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${subjectEncoded}&body=${bodyEncoded}`;
  if (typeof window !== 'undefined') {
    window.open(mailtoUrl, '_blank');
  }
}

function handleSubmit() {
  if (!message.value.trim() && !subject.value.trim()) {
    errorMessage.value = t('commonModals.help.errorEmpty');
    return;
  }

  const reportData = {
    id: `ticket_${Date.now()}`,
    category: activeCategory.value,
    contact: contact.value,
    subject: subject.value,
    message: message.value,
    tournamentInfo: includeTelemetry.value ? tournamentDiagnostics.value : null,
    createdAt: new Date().toISOString(),
  };

  try {
    const existing = JSON.parse(localStorage.getItem('tablerun_feedback_history') || '[]');
    existing.push(reportData);
    localStorage.setItem('tablerun_feedback_history', JSON.stringify(existing));
    logger.info('Support ticket logged locally', reportData);
  } catch (err) {
    logger.error('Failed to save feedback report locally', err);
  }

  // Automatically trigger email client pre-filled to antonio.moses79+tablerunsupport@gmail.com
  handleOpenEmail();
  isSubmitted.value = true;
}

function handleClose() {
  helpStore.closeModal();
}
</script>

<template>
  <div v-if="helpStore.isOpen" class="modal-backdrop" @click.self="handleClose">
    <div class="modal-card">
      <!-- Modal Header -->
      <div class="modal-header">
        <div class="header-title-group">
          <div class="header-icon-box">
            <HelpCircle :size="18" class="icon-accent" />
          </div>
          <div>
            <h2 class="modal-title">{{ t('commonModals.help.title') }}</h2>
            <p class="modal-subtitle">{{ t('commonModals.help.subtitle') }}</p>
          </div>
        </div>
        <button type="button" class="btn-close" :title="t('commonModals.help.closeTitle')" @click="handleClose">
          <X :size="18" />
        </button>
      </div>

      <!-- SUCCESS CONFIRMATION STATE -->
      <div v-if="isSubmitted" class="modal-body success-view">
        <div class="success-icon-ring">
          <Check :size="32" class="check-icon" />
        </div>
        <h3 class="success-title">{{ t('commonModals.help.successTitle') }}</h3>
        <p class="success-text">
          {{ t('commonModals.help.successTextPre') }}<span class="email-highlight">{{ SUPPORT_EMAIL }}</span>{{ t('commonModals.help.successTextPost') }}
        </p>

        <div class="success-actions">
          <button type="button" class="btn-action btn-copy" @click="handleCopyReport">
            <Check v-if="copySuccess" :size="15" />
            <Copy v-else :size="15" />
            <span>{{ copySuccess ? t('commonModals.help.copiedBtn') : t('commonModals.help.copyBtn') }}</span>
          </button>
          <button type="button" class="btn-action btn-email" @click="handleOpenEmail">
            <Mail :size="15" />
            <span>{{ t('commonModals.help.openEmailBtn') }}</span>
          </button>
        </div>

        <button type="button" class="btn-submit mt-4" @click="handleClose">
          {{ t('common.done') }}
        </button>
      </div>

      <!-- SUBMISSION FORM STATE -->
      <div v-else class="modal-body">
        <!-- Category Segmented Buttons -->
        <div class="category-tabs">
          <button
            type="button"
            class="cat-tab"
            :class="{ active: activeCategory === 'SUGGESTION' }"
            @click="activeCategory = 'SUGGESTION'"
          >
            <Lightbulb :size="14" class="tab-icon suggestion" />
            <span>{{ t('commonModals.help.suggestionTab') }}</span>
          </button>

          <button
            type="button"
            class="cat-tab"
            :class="{ active: activeCategory === 'PROBLEM' }"
            @click="activeCategory = 'PROBLEM'"
          >
            <AlertTriangle :size="14" class="tab-icon problem" />
            <span>{{ t('commonModals.help.problemTab') }}</span>
          </button>

          <button
            type="button"
            class="cat-tab"
            :class="{ active: activeCategory === 'QUESTION' }"
            @click="activeCategory = 'QUESTION'"
          >
            <MessageSquare :size="14" class="tab-icon question" />
            <span>{{ t('commonModals.help.questionTab') }}</span>
          </button>
        </div>

        <!-- Form Inputs -->
        <div class="form-grid">
          <div class="form-row">
            <div class="form-group flex-2">
              <label for="help-subject">{{ t('commonModals.help.subjectLabel') }}</label>
              <input
                id="help-subject"
                v-model="subject"
                type="text"
                class="form-input"
                :placeholder="
                  activeCategory === 'SUGGESTION'
                    ? t('commonModals.help.subjectPlaceholderSuggestion')
                    : activeCategory === 'PROBLEM'
                      ? t('commonModals.help.subjectPlaceholderProblem')
                      : t('commonModals.help.subjectPlaceholderQuestion')
                "
              />
            </div>

            <div class="form-group flex-1">
              <label for="help-contact">{{ t('commonModals.help.contactLabel') }}</label>
              <input
                id="help-contact"
                v-model="contact"
                type="text"
                class="form-input"
                :placeholder="t('commonModals.help.contactPlaceholder')"
              />
            </div>
          </div>

          <div class="form-group">
            <label for="help-message">{{ t('commonModals.help.messageLabel') }}</label>
            <textarea
              id="help-message"
              v-model="message"
              rows="4"
              class="form-textarea"
              :placeholder="
                activeCategory === 'PROBLEM'
                  ? t('commonModals.help.messagePlaceholderProblem')
                  : t('commonModals.help.messagePlaceholderDefault')
              "
            ></textarea>
          </div>
        </div>

        <!-- Error Alert -->
        <div v-if="errorMessage" class="error-banner">
          {{ errorMessage }}
        </div>

        <!-- Automatic Tournament Diagnostics Sub-Component -->
        <TournamentDiagnosticsCard
          v-model:include-telemetry="includeTelemetry"
          :diagnostics="tournamentDiagnostics"
        />

        <!-- Modal Footer Actions -->
        <div class="modal-footer">
          <div class="footer-target-hint">
            <Mail :size="12" class="hint-icon" />
            <span>{{ t('commonModals.help.mailTargetPre') }}<strong>{{ SUPPORT_EMAIL }}</strong></span>
          </div>
          <div class="footer-btn-group">
            <button type="button" class="btn-cancel" @click="isFirstNightOpen = true">
              <BookOpen :size="14" />
              <span>{{ t('commonModals.help.firstNightBtn') }}</span>
            </button>
            <button type="button" class="btn-cancel" @click="handleClose">
              {{ t('common.cancel') }}
            </button>
            <button
              type="button"
              class="btn-submit"
              :title="t('commonModals.help.sendTitle', { email: SUPPORT_EMAIL })"
              @click="handleSubmit"
            >
              <Send :size="14" />
              <span>{{ t('commonModals.help.sendBtn') }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
    <FirstNightGuideModal :is-open="isFirstNightOpen" @close="isFirstNightOpen = false" />
  </div>
</template>
