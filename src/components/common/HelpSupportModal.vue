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
import TournamentDiagnosticsCard from './TournamentDiagnosticsCard.vue';
import FirstNightGuideModal from './FirstNightGuideModal.vue';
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
  const t = bracketStore.activeTournament;
  const inMatchTables = tableStore.tables
    .filter((tbl) => tbl.status === 'IN_MATCH' && tbl.currentMatchId)
    .map((tbl) => {
      const match = bracketStore.matches.find((m) => m.id === tbl.currentMatchId);
      return `${tbl.name}: ${match?.code ?? tbl.currentMatchId} (${match?.player1.player?.name ?? 'P1'} vs ${match?.player2.player?.name ?? 'P2'})`;
    });

  return {
    tournamentId: t?.id ?? 'none',
    tournamentName: t?.name ?? 'No active tournament',
    format: t?.format ?? 'N/A',
    discipline: t?.discipline ?? 'N/A',
    defaultRaceTo: t?.defaultRaceTo ?? 'N/A',
    handicapType: t?.handicapType ?? 'N/A',
    status: t?.status ?? 'N/A',
    playerCount: bracketStore.players.length,
    completedMatches: bracketStore.completedMatchesCount,
    totalPlayableMatches: bracketStore.playableMatchesTotal,
    progressPercent: `${bracketStore.progressPercent}%`,
    readyQueueCount: bracketStore.readyQueue.length,
    activeTablesInMatch: inMatchTables,
    totalTables: tableStore.tables.length,
    userRole: bracketStore.isCurrentDeviceCreator ? 'Verified Creator (Director)' : 'Spectator / Viewer',
    clientTimestamp: new Date().toISOString(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
    onlineStatus: typeof navigator !== 'undefined' ? (navigator.onLine ? 'Online' : 'Offline') : 'Unknown',
  };
});

function buildFullReportMarkdown(): string {
  const d = tournamentDiagnostics.value;
  return [
    `# [TableRun Feedback] ${subject.value || activeCategory.value}`,
    `**Category**: ${activeCategory.value}`,
    `**Submitted By**: ${contact.value || 'Anonymous'}`,
    `**Date**: ${new Date().toLocaleString()}`,
    '',
    '## Message / Description',
    message.value || '(No description provided)',
    '',
    includeTelemetry.value ? '## Auto-Attached Tournament Diagnostics' : '',
    includeTelemetry.value
      ? [
          `- **Tournament**: ${d.tournamentName} (\`${d.tournamentId}\`)`,
          `- **Format**: ${d.format} | **Discipline**: ${d.discipline} | **Race**: ${d.defaultRaceTo} | **Handicap**: ${d.handicapType}`,
          `- **Progress**: ${d.completedMatches}/${d.totalPlayableMatches} matches (${d.progressPercent}) | **Status**: ${d.status}`,
          `- **Players**: ${d.playerCount} registered | **Ready Queue**: ${d.readyQueueCount}`,
          `- **Tables**: ${d.totalTables} registered | **Active in match**: ${d.activeTablesInMatch.length ? d.activeTablesInMatch.join(', ') : 'None'}`,
          `- **User Role**: ${d.userRole}`,
          `- **Client**: ${d.onlineStatus} | ${d.userAgent}`,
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
  const subjectEncoded = encodeURIComponent(`[TableRun ${activeCategory.value}] ${subject.value || 'Support Request'}`);
  const bodyEncoded = encodeURIComponent(buildFullReportMarkdown());
  const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${subjectEncoded}&body=${bodyEncoded}`;
  if (typeof window !== 'undefined') {
    window.open(mailtoUrl, '_blank');
  }
}

function handleSubmit() {
  if (!message.value.trim() && !subject.value.trim()) {
    errorMessage.value = 'Please provide a brief subject or message description.';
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
            <h2 class="modal-title">Help, Support & Suggestions</h2>
            <p class="modal-subtitle">Send ideas, report issues, or ask questions</p>
          </div>
        </div>
        <button type="button" class="btn-close" title="Close [Esc]" @click="handleClose">
          <X :size="18" />
        </button>
      </div>

      <!-- SUCCESS CONFIRMATION STATE -->
      <div v-if="isSubmitted" class="modal-body success-view">
        <div class="success-icon-ring">
          <Check :size="32" class="check-icon" />
        </div>
        <h3 class="success-title">Feedback Recorded!</h3>
        <p class="success-text">
          Thank you for helping improve TableRun. Your report and tournament telemetry were saved locally, and an email draft to <span class="email-highlight">{{ SUPPORT_EMAIL }}</span> was prepared.
        </p>

        <div class="success-actions">
          <button type="button" class="btn-action btn-copy" @click="handleCopyReport">
            <Check v-if="copySuccess" :size="15" />
            <Copy v-else :size="15" />
            <span>{{ copySuccess ? 'Copied to Clipboard!' : 'Copy Diagnostic Report' }}</span>
          </button>
          <button type="button" class="btn-action btn-email" @click="handleOpenEmail">
            <Mail :size="15" />
            <span>Open Email Client</span>
          </button>
        </div>

        <button type="button" class="btn-submit mt-4" @click="handleClose">
          Done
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
            <span>Suggestion / Idea</span>
          </button>

          <button
            type="button"
            class="cat-tab"
            :class="{ active: activeCategory === 'PROBLEM' }"
            @click="activeCategory = 'PROBLEM'"
          >
            <AlertTriangle :size="14" class="tab-icon problem" />
            <span>Problem / Bug</span>
          </button>

          <button
            type="button"
            class="cat-tab"
            :class="{ active: activeCategory === 'QUESTION' }"
            @click="activeCategory = 'QUESTION'"
          >
            <MessageSquare :size="14" class="tab-icon question" />
            <span>Question</span>
          </button>
        </div>

        <!-- Form Inputs -->
        <div class="form-grid">
          <div class="form-row">
            <div class="form-group flex-2">
              <label for="help-subject">Subject</label>
              <input
                id="help-subject"
                v-model="subject"
                type="text"
                class="form-input"
                :placeholder="
                  activeCategory === 'SUGGESTION'
                    ? 'e.g., Calcutta auction quick entry button'
                    : activeCategory === 'PROBLEM'
                      ? 'e.g., Table score counter not updating'
                      : 'e.g., How does True Double Elimination reset work?'
                "
              />
            </div>

            <div class="form-group flex-1">
              <label for="help-contact">Your Name / Email (Optional)</label>
              <input
                id="help-contact"
                v-model="contact"
                type="text"
                class="form-input"
                placeholder="e.g. Director Dave"
              />
            </div>
          </div>

          <div class="form-group">
            <label for="help-message">Message / Details</label>
            <textarea
              id="help-message"
              v-model="message"
              rows="4"
              class="form-textarea"
              :placeholder="
                activeCategory === 'PROBLEM'
                  ? 'Describe what happened, what table or match was active, and what you expected...'
                  : 'Share your suggestion or describe what would make running tournaments smoother...'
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
            <span>Mails to <strong>{{ SUPPORT_EMAIL }}</strong></span>
          </div>
          <div class="footer-btn-group">
            <button type="button" class="btn-cancel" @click="isFirstNightOpen = true">
              <BookOpen :size="14" />
              <span>First-Night Guide &amp; Backup</span>
            </button>
            <button type="button" class="btn-cancel" @click="handleClose">
              Cancel
            </button>
            <button
              type="button"
              class="btn-submit"
              :title="`Opens email draft to ${SUPPORT_EMAIL} with tournament diagnostics`"
              @click="handleSubmit"
            >
              <Send :size="14" />
              <span>Send to Support</span>
            </button>
          </div>
        </div>
      </div>
    </div>
    <FirstNightGuideModal :is-open="isFirstNightOpen" @close="isFirstNightOpen = false" />
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed; inset: 0; z-index: 9999;
  background: rgba(4, 7, 15, 0.78); backdrop-filter: blur(8px);
  display: flex; align-items: center; justify-content: center;
  padding: 16px; animation: fadeIn 0.15s ease-out;
}
.modal-card {
  width: 100%; max-width: 600px;
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.65), 0 0 25px rgba(6, 182, 212, 0.12);
  border-radius: 16px; display: flex; flex-direction: column; overflow: hidden;
}
.modal-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 16px 20px; background: rgba(30, 41, 59, 0.4);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.header-title-group { display: flex; align-items: center; gap: 12px; }
.header-icon-box {
  width: 36px; height: 36px; border-radius: 10px;
  background: rgba(6, 182, 212, 0.15); border: 1px solid rgba(6, 182, 212, 0.3);
  display: flex; align-items: center; justify-content: center;
}
.icon-accent { color: #06b6d4; }
.modal-title { margin: 0; font-size: 16px; font-weight: 700; color: #f8fafc; }
.modal-subtitle { margin: 2px 0 0 0; font-size: 12px; color: #94a3b8; }
.btn-close {
  background: transparent; border: none; color: #94a3b8; cursor: pointer;
  padding: 6px; border-radius: 8px; display: flex; align-items: center; justify-content: center; transition: all 0.15s;
}
.btn-close:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
.modal-body { padding: 18px 20px; display: flex; flex-direction: column; gap: 14px; }
.category-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.cat-tab {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 9px 12px; background: rgba(30, 41, 59, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px;
  color: #94a3b8; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.15s ease;
}
.cat-tab:hover { background: rgba(30, 41, 59, 0.7); color: #f1f5f9; }
.cat-tab.active {
  background: rgba(6, 182, 212, 0.15); border-color: #06b6d4;
  color: #38bdf8; box-shadow: 0 0 12px rgba(6, 182, 212, 0.2);
}
.tab-icon.suggestion { color: #f59e0b; }
.tab-icon.problem { color: #ef4444; }
.tab-icon.question { color: #38bdf8; }
.form-grid { display: flex; flex-direction: column; gap: 12px; }
.form-row { display: flex; gap: 12px; }
.flex-1 { flex: 1; }
.flex-2 { flex: 2; }
.form-group { display: flex; flex-direction: column; gap: 5px; }
.form-group label { font-size: 12px; font-weight: 600; color: #cbd5e1; }
.form-input, .form-textarea {
  background: rgba(10, 14, 24, 0.7); border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px; padding: 9px 12px; color: #fff; font-size: 13px; font-family: inherit; transition: border-color 0.2s;
}
.form-input:focus, .form-textarea:focus { outline: none; border-color: #06b6d4; box-shadow: 0 0 8px rgba(6, 182, 212, 0.25); }
.form-textarea { resize: vertical; }
.error-banner {
  padding: 8px 12px; background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 8px; color: #f87171; font-size: 12px;
}
.modal-footer {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 4px; flex-wrap: wrap;
}
.footer-target-hint {
  display: flex; align-items: center; gap: 6px; font-size: 11px; color: #94a3b8;
}
.footer-target-hint strong { color: #38bdf8; font-weight: 600; }
.hint-icon { color: #06b6d4; }
.footer-btn-group { display: flex; align-items: center; gap: 10px; }
.btn-cancel {
  background: rgba(30, 41, 59, 0.5); border: 1px solid rgba(255, 255, 255, 0.08);
  color: #94a3b8; border-radius: 8px; padding: 8px 14px; font-size: 13px; font-weight: 600; cursor: pointer;
}
.btn-cancel:hover { color: #fff; background: rgba(30, 41, 59, 0.8); }
.btn-submit {
  background: linear-gradient(135deg, #0891b2, #0284c7); border: none; color: #fff;
  border-radius: 8px; padding: 8px 16px; font-size: 13px; font-weight: 600;
  display: flex; align-items: center; gap: 8px; cursor: pointer; transition: all 0.15s;
}
.btn-submit:hover { box-shadow: 0 0 12px rgba(6, 182, 212, 0.4); transform: translateY(-1px); }
.success-view {
  text-align: center; padding: 28px 20px; display: flex; flex-direction: column; align-items: center;
}
.success-icon-ring {
  width: 56px; height: 56px; border-radius: 50%; background: rgba(16, 185, 129, 0.15);
  border: 2px solid #10b981; display: flex; align-items: center; justify-content: center; margin-bottom: 14px;
}
.check-icon { color: #10b981; }
.success-title { margin: 0 0 6px 0; font-size: 18px; color: #f8fafc; }
.success-text { margin: 0 0 18px 0; font-size: 13px; color: #94a3b8; max-width: 440px; line-height: 1.5; }
.success-actions { display: flex; gap: 10px; width: 100%; max-width: 420px; }
.btn-action {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 9px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s;
}
.btn-copy { background: rgba(30, 41, 59, 0.6); border: 1px solid rgba(255, 255, 255, 0.1); color: #cbd5e1; }
.btn-copy:hover { background: rgba(30, 41, 59, 0.9); color: #fff; }
.btn-email { background: rgba(6, 182, 212, 0.15); border: 1px solid rgba(6, 182, 212, 0.3); color: #38bdf8; }
.btn-email:hover { background: rgba(6, 182, 212, 0.25); }
.mt-4 { margin-top: 16px; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
</style>
