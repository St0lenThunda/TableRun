<script setup lang="ts">
/**
 * @file StickCodeEntry.vue
 * @description Six-digit code entry for TV remotes, keyboards and touch screens.
 *
 * Why not a normal <input>? A TV-browser focus ring is hard to drive with a remote, so we
 * listen for digit keys on the window directly and mirror them in six big boxes. An on-screen
 * keypad (>= 44px keys) covers touch use. The component only collects digits; verifying the
 * code is the parent's job (the pure licenseGuard engine).
 */

import { ref, onMounted, onUnmounted } from 'vue';
import { useAppI18n } from '../../i18n';

const props = defineProps<{
  /** Result text to show under the boxes (e.g. "Code not recognised"). */
  message?: string;
  /** Style of the message. */
  messageKind?: 'ok' | 'error' | '';
  /** Disables input while a verification is running. */
  busy?: boolean;
}>();

const emit = defineEmits<{
  /** Fired when the user confirms a full 6-digit code. */
  (e: 'submit', code: string): void;
  /** Fired on any key press so a parent can postpone auto-closing. */
  (e: 'activity'): void;
}>();

const { t } = useAppI18n();

/** Digits typed so far (max 6 - the length of a stick code). */
const digits = ref('');
const CODE_LENGTH = 6;

/** Keypad layout: 1-9, then backspace, 0, confirm. */
const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'go'];

/** Appends a digit if there is room. */
function press(digit: string): void {
  emit('activity');
  if (props.busy || digits.value.length >= CODE_LENGTH) return;
  digits.value += digit;
}

/** Removes the last digit. */
function backspace(): void {
  emit('activity');
  digits.value = digits.value.slice(0, -1);
}

/** Submits when all six digits are present, then clears for the next attempt. */
function confirm(): void {
  emit('activity');
  if (props.busy || digits.value.length !== CODE_LENGTH) return;
  emit('submit', digits.value);
  digits.value = '';
}

/** Routes physical key presses (remote number pad / keyboard) to the same handlers. */
function onKeyDown(e: KeyboardEvent): void {
  if (/^\d$/.test(e.key)) {
    e.preventDefault();
    press(e.key);
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    backspace();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    confirm();
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown));
onUnmounted(() => window.removeEventListener('keydown', onKeyDown));
</script>

<template>
  <div class="stick-code">
    <div class="stick-code-boxes" :aria-label="t('display.stickCodeAria')">
      <div
        v-for="i in CODE_LENGTH"
        :key="i"
        class="stick-code-box"
        :class="{ 'is-filled': digits.length >= i }"
      >
        {{ digits.length >= i ? '•' : '' }}
      </div>
    </div>

    <div class="stick-keypad">
      <template v-for="key in KEYPAD" :key="key">
        <button
          v-if="key === 'back'"
          type="button"
          class="stick-key"
          :aria-label="t('display.stickCodeDeleteAria')"
          @click="backspace"
        >
          ⌫
        </button>
        <button
          v-else-if="key === 'go'"
          type="button"
          class="stick-key is-go"
          :aria-label="t('display.stickCodeSubmitAria')"
          :disabled="digits.length !== CODE_LENGTH || busy"
          @click="confirm"
        >
          ✓
        </button>
        <button v-else type="button" class="stick-key" :disabled="busy" @click="press(key)">
          {{ key }}
        </button>
      </template>
    </div>

    <div
      class="stick-code-message"
      :class="{ 'is-ok': messageKind === 'ok', 'is-error': messageKind === 'error' }"
      role="status"
      aria-live="polite"
    >
      {{ message }}
    </div>
  </div>
</template>
