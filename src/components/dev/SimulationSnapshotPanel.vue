<script setup lang="ts">
/**
 * @file SimulationSnapshotPanel.vue
 * @description Presentational debug panel for swarm save points. All state/actions come from
 * `useSimulationSnapshots` via props/emits — zero engine logic here.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */
import { ref } from 'vue';
import type { TimelineEntry } from '../../engine/swarm/core';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();

defineProps<{
  /** Save points, oldest first. */
  entries: readonly TimelineEntry[];
  /** User-facing error text, or null. */
  error: string | null;
}>();

const emit = defineEmits<{
  (e: 'capture', label: string): void;
  (e: 'restore', id: number): void;
  (e: 'export', id: number): void;
  (e: 'import', text: string): void;
  (e: 'clear'): void;
}>();

/** Label typed for the next save point. */
const label = ref('');
/** Pasted JSON awaiting import. */
const importText = ref('');

/** Emits a capture with the typed label, then resets the field. */
function onCapture(): void {
  emit('capture', label.value.trim() || 'manual');
  label.value = '';
}

/** Emits an import of the pasted text, then clears the box. */
function onImport(): void {
  if (!importText.value.trim()) return;
  emit('import', importText.value);
  importText.value = '';
}
</script>

<template>
  <section class="snap-panel" :aria-label="t('swarm.snapshots.sectionAria')">
    <header class="snap-head">
      <h3>{{ t('swarm.snapshots.title') }}</h3>
      <button class="snap-btn snap-btn--ghost" :disabled="!entries.length" @click="emit('clear')">{{ t('swarm.snapshots.clear') }}</button>
    </header>

    <form class="snap-row" @submit.prevent="onCapture">
      <input v-model="label" class="snap-input" type="text" :placeholder="t('swarm.snapshots.labelPlaceholder')" :aria-label="t('swarm.snapshots.labelAria')" />
      <button class="snap-btn snap-btn--primary" type="submit">{{ t('swarm.snapshots.save') }}</button>
    </form>

    <TransitionGroup name="slide-up" tag="ul" class="snap-list">
      <li v-for="e in [...entries].reverse()" :key="e.id" class="snap-item">
        <span class="snap-meta"><strong>{{ e.label }}</strong> · t={{ e.virtualTimestamp }}ms</span>
        <span class="snap-actions">
          <button class="snap-btn" @click="emit('restore', e.id)">{{ t('swarm.snapshots.restore') }}</button>
          <button class="snap-btn snap-btn--ghost" @click="emit('export', e.id)">{{ t('swarm.snapshots.export') }}</button>
        </span>
      </li>
    </TransitionGroup>

    <p v-if="!entries.length" class="snap-empty">
      {{ t('swarm.snapshots.emptyPre') }} <strong>{{ t('swarm.snapshots.emptyStrong') }}</strong> {{ t('swarm.snapshots.emptyPost') }}
    </p>

    <details class="snap-import">
      <summary>{{ t('swarm.snapshots.importSummary') }}</summary>
      <textarea v-model="importText" class="snap-input snap-textarea" rows="4" :placeholder="t('swarm.snapshots.importPlaceholder')" :aria-label="t('swarm.snapshots.importAria')"></textarea>
      <button class="snap-btn snap-btn--primary" :disabled="!importText.trim()" @click="onImport">{{ t('swarm.snapshots.importBtn') }}</button>
    </details>

    <Transition name="fade-in">
      <p v-if="error" class="snap-error" role="alert">{{ error }}</p>
    </Transition>
  </section>
</template>

<style scoped>
.snap-panel { display: flex; flex-direction: column; gap: 12px; padding: 14px; border: 1px solid var(--border); border-radius: 14px; background: var(--glass-sm); backdrop-filter: blur(12px); color: var(--text-primary, #fff); }
.snap-head { display: flex; align-items: center; justify-content: space-between; }
.snap-head h3 { margin: 0; font-size: 1rem; }
.snap-row, .snap-item { display: flex; gap: 8px; align-items: center; justify-content: space-between; }
.snap-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.snap-item { padding: 8px 10px; border: 1px solid var(--border); border-radius: 10px; }
.snap-meta { font-size: 0.9rem; overflow-wrap: anywhere; }
.snap-actions { display: flex; gap: 6px; flex-shrink: 0; }
.snap-input { flex: 1; min-height: 44px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--border); background: rgba(0, 0, 0, 0.35); color: inherit; font: inherit; }
.snap-textarea { width: 100%; padding: 10px 12px; margin: 8px 0; box-sizing: border-box; resize: vertical; }
.snap-btn { min-width: 44px; min-height: 44px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--border); background: rgba(255, 255, 255, 0.08); color: inherit; font: inherit; font-weight: 600; cursor: pointer; transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), background 0.2s, border-color 0.2s; }
.snap-btn:hover:not(:disabled) { background: rgba(255, 255, 255, 0.16); border-color: var(--accent); }
.snap-btn:active:not(:disabled) { transform: scale(0.97); }
.snap-btn:focus-visible, .snap-input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.snap-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.snap-btn--primary { background: var(--accent); border-color: var(--accent); color: #041016; }
.snap-btn--primary:hover:not(:disabled) { background: var(--accent); filter: brightness(1.12); }
.snap-btn--ghost { background: transparent; }
.snap-empty { margin: 0; font-size: 0.9rem; }
.snap-import summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; font-weight: 600; }
.snap-error { margin: 0; padding: 10px 12px; border-radius: 10px; border: 1px solid #ff6b6b; background: rgba(255, 107, 107, 0.15); color: #ffd0d0; font-weight: 600; }
.slide-up-enter-active, .slide-up-leave-active, .fade-in-enter-active, .fade-in-leave-active { transition: opacity 0.25s ease, transform 0.25s ease; }
.slide-up-enter-from, .slide-up-leave-to { opacity: 0; transform: translateY(8px); }
.fade-in-enter-from, .fade-in-leave-to { opacity: 0; }
</style>
