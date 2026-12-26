<script setup lang="ts">
import { computed } from 'vue'
import { Globe } from 'lucide-vue-next'
import { resolveDisplayLocale, useAppI18n, type SupportedLocale } from '../../i18n'
import { useDisplayStore } from '../../stores/displayStore'

const props = withDefaults(defineProps<{ scope: 'device' | 'display'; compact?: boolean }>(), { compact: false })
const { t } = useAppI18n()
const displayStore = useDisplayStore()

const options = computed<Array<{ code: SupportedLocale; short: string; label: string }>>(() => [
  { code: 'en', short: t('common.shortEn'), label: t('common.english') },
  { code: 'es', short: t('common.shortEs'), label: t('common.spanish') },
])

const activeLocale = computed<SupportedLocale>(() =>
  props.scope === 'display'
    ? resolveDisplayLocale({
        urlLang: displayStore.urlLangOverride,
        tvDisplayLocale: displayStore.tvDisplayLocale,
        venueDisplayLocale: displayStore.syncedVenueDisplayLocale,
      })
    : displayStore.deviceLocale
)

const groupLabel = computed(() => (props.scope === 'display' ? t('common.tvLanguage') : t('common.deviceLanguage')))

function selectLocale(locale: SupportedLocale): void {
  if (props.scope === 'display') displayStore.setTvDisplayLocale(locale)
  else displayStore.setDeviceLocale(locale)
}
</script>

<template>
  <div class="lang-selector" :class="{ compact }" role="group" :aria-label="groupLabel">
    <Globe v-if="!compact" class="lang-icon" :size="16" aria-hidden="true" />
    <button
      v-for="opt in options"
      :key="opt.code"
      type="button"
      class="lang-btn"
      :class="{ active: activeLocale === opt.code }"
      :aria-pressed="activeLocale === opt.code"
      :aria-label="t('common.switchToLanguage', { language: opt.label })"
      @click="selectLocale(opt.code)"
    >
      {{ opt.short }}
    </button>
  </div>
</template>

<style scoped>
.lang-selector {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.125rem;
  border-radius: 0.625rem;
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid rgba(148, 163, 184, 0.38);
}
.lang-icon { margin: 0 0.25rem 0 0.375rem; color: #e2e8f0; flex-shrink: 0; }
.lang-btn {
  min-width: 44px;
  min-height: 44px;
  padding: 0 0.625rem;
  border-radius: 0.5rem;
  border: 1px solid transparent;
  background: transparent;
  color: #f1f5f9;
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.lang-btn:hover { background: rgba(255, 255, 255, 0.08); border-color: rgba(255, 255, 255, 0.24); }
.lang-btn:focus-visible { outline: 2px solid var(--accent, #38bdf8); outline-offset: 2px; }
.lang-btn.active { background: var(--accent, #38bdf8); color: #090d16; border-color: var(--accent, #38bdf8); }
</style>
