<script setup lang="ts">
/**
 * @file RosterManagerModal.vue
 * @description Master Roster Manager Modal for TableRun.
 * Allows tournament directors to review enrolled players, fix typos/ratings,
 * and perform mid-flight walk-in substitutions for unplayed competitors (ADR-018).
 */

import { ref, computed } from 'vue';
import { useBracketStore } from '../../stores/bracketStore';
import type { Player } from '../../types/bracket';
import { Users, X, Edit3, UserCheck, Check, AlertCircle } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { t } = useAppI18n();
const bracketStore = useBracketStore();
const searchQuery = ref('');
const activeEditId = ref<string | null>(null);
const editMode = ref<'EDIT' | 'SUB'>('EDIT');

// Form inputs
const formName = ref('');
const formNickname = ref('');
const formRating = ref<number | undefined>(undefined);
const formError = ref<string | null>(null);

/** Checks whether a specific player has unplayed status across all matches */
function isPlayerUnplayed(playerId: string): boolean {
  return !bracketStore.matches.some(
    (m) =>
      (m.status === 'COMPLETED' ||
        m.status === 'IN_PROGRESS' ||
        m.player1.score > 0 ||
        m.player2.score > 0) &&
      (m.player1.player?.id === playerId || m.player2.player?.id === playerId)
  );
}

/** Filtered list of enrolled players based on director's search query */
const filteredPlayers = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();
  if (!query) return bracketStore.players;

  return bracketStore.players.filter((p) => {
    const matchesName = p.name.toLowerCase().includes(query);
    const matchesNick = p.nickname?.toLowerCase().includes(query);
    const matchesSeed = p.seed?.toString() === query;
    return matchesName || matchesNick || matchesSeed;
  });
});

/** Initiates profile correction mode (typo or rating fix) */
function startEdit(player: Player): void {
  activeEditId.value = player.id;
  editMode.value = 'EDIT';
  formName.value = player.name;
  formNickname.value = player.nickname || '';
  formRating.value = player.fargoRate || player.skillLevel || undefined;
  formError.value = null;
}

/** Initiates walk-in competitor replacement mode */
function startSubstitute(player: Player): void {
  activeEditId.value = player.id;
  editMode.value = 'SUB';
  formName.value = '';
  formNickname.value = '';
  formRating.value = undefined;
  formError.value = null;
}

/** Cancels inline editor */
function cancelEdit(): void {
  activeEditId.value = null;
  formError.value = null;
}

/** Commits profile edit or walk-in substitution */
async function handleCommit(player: Player): Promise<void> {
  formError.value = null;
  const trimmedName = formName.value.trim();

  if (!trimmedName) {
    formError.value = t('bracket.rosterModal.nameRequiredError');
    return;
  }

  const updates = {
    name: trimmedName,
    nickname: formNickname.value.trim() || undefined,
    fargoRate: formRating.value,
    skillLevel: formRating.value,
  };

  if (editMode.value === 'EDIT') {
    const res = await bracketStore.updatePlayerDetails(player.id, updates);
    if (!res.success) {
      formError.value = res.error || t('bracket.notifications.updatePlayerFailed');
      return;
    }
  } else {
    const res = await bracketStore.substitutePlayer(player.id, updates);
    if (!res.success) {
      formError.value = res.error || t('bracket.notifications.subFailed');
      return;
    }
  }

  cancelEdit();
}

function handleClose(): void {
  cancelEdit();
  searchQuery.value = '';
  emit('close');
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen"
        class="roster-modal-backdrop"
        role="dialog"
        aria-modal="true"
        @click.self="handleClose"
      >
        <div class="roster-modal-card">
          <!-- Modal Header -->
          <div class="roster-header">
            <div class="roster-header-left">
              <div class="roster-header-icon">
                <Users :size="20" />
              </div>
              <div class="roster-titles">
                <h2>{{ t('bracket.rosterModal.title') }}</h2>
                <span class="roster-count-badge">
                  {{ t('bracket.rosterModal.enrolledCount', { count: bracketStore.players.length }) }}
                </span>
              </div>
            </div>

            <button
              type="button"
              class="roster-close-btn"
              :title="t('bracket.rosterModal.closeTitle')"
              @click="handleClose"
            >
              <X :size="20" />
            </button>
          </div>

          <!-- Search Bar -->
          <div class="roster-search-bar">
            <input
              v-model="searchQuery"
              type="text"
              class="roster-search-input"
              :placeholder="t('bracket.rosterModal.searchPlaceholder')"
            />
          </div>

          <!-- Players List -->
          <div class="roster-list-container">
            <div
              v-for="player in filteredPlayers"
              :key="player.id"
              class="roster-player-group"
            >
              <div class="roster-player-item">
                <div class="player-main-col">
                  <span class="player-seed-pill">#{{ player.seed ?? '—' }}</span>

                  <div class="player-identity">
                    <span class="player-fullname">{{ player.name }}</span>
                    <div class="player-meta-row">
                      <span v-if="player.nickname" class="player-nick">
                        "{{ player.nickname }}"
                      </span>
                      <span v-if="player.fargoRate" class="player-rating">
                        FR {{ player.fargoRate }}
                      </span>
                      <span v-else-if="player.skillLevel" class="player-rating">
                        SL {{ player.skillLevel }}
                      </span>

                      <!-- Status Tag -->
                      <span
                        class="status-tag"
                        :class="isPlayerUnplayed(player.id) ? 'unplayed' : 'active'"
                      >
                        {{ isPlayerUnplayed(player.id) ? t('bracket.rosterModal.unplayed') : t('bracket.rosterModal.inProgress') }}
                      </span>
                    </div>
                  </div>
                </div>

                <!-- Action Buttons (Available for unplayed competitors) -->
                <div v-if="isPlayerUnplayed(player.id)" class="roster-action-btns">
                  <button
                    type="button"
                    class="btn-roster-action btn-roster-edit"
                    :title="t('bracket.rosterModal.editTitle')"
                    @click="startEdit(player)"
                  >
                    <Edit3 :size="13" />
                    <span>{{ t('bracket.rosterModal.edit') }}</span>
                  </button>

                  <button
                    type="button"
                    class="btn-roster-action btn-roster-sub"
                    :title="t('bracket.rosterModal.substituteTitle')"
                    @click="startSubstitute(player)"
                  >
                    <UserCheck :size="13" />
                    <span>{{ t('bracket.rosterModal.substitute') }}</span>
                  </button>
                </div>
              </div>

              <!-- Inline Editor Card -->
              <div
                v-if="activeEditId === player.id"
                class="roster-inline-editor"
              >
                <div class="editor-form-row">
                  <div class="editor-field-group">
                    <label>{{ editMode === 'SUB' ? t('bracket.rosterModal.walkInLabel') : t('bracket.rosterModal.correctNameLabel') }}</label>
                    <input
                      v-model="formName"
                      type="text"
                      class="editor-input"
                      :placeholder="t('bracket.rosterModal.namePlaceholder')"
                      autofocus
                    />
                  </div>

                  <div class="editor-field-group">
                    <label>{{ t('bracket.rosterModal.fargoSlLabel') }}</label>
                    <input
                      v-model.number="formRating"
                      type="number"
                      class="editor-input"
                      :placeholder="t('bracket.rosterModal.ratingPlaceholder')"
                    />
                  </div>
                </div>

                <div class="editor-field-group">
                  <label>{{ t('bracket.rosterModal.nicknameLabel') }}</label>
                  <input
                    v-model="formNickname"
                    type="text"
                    class="editor-input"
                    :placeholder="t('bracket.rosterModal.nicknamePlaceholder')"
                  />
                </div>

                <div v-if="formError" class="editor-error-msg">
                  <AlertCircle :size="12" />
                  <span>{{ formError }}</span>
                </div>

                <div class="editor-button-group">
                  <button
                    type="button"
                    class="btn-editor-cancel"
                    @click="cancelEdit"
                  >
                    {{ t('common.cancel') }}
                  </button>

                  <button
                    type="button"
                    class="btn-editor-save"
                    @click="handleCommit(player)"
                  >
                    <Check :size="14" />
                    <span>{{ editMode === 'SUB' ? t('bracket.rosterModal.confirmWalkIn') : t('bracket.rosterModal.saveChanges') }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped src="./rosterManagerModal.css"></style>

