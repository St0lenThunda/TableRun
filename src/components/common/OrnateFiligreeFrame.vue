<script setup lang="ts">
/**
 * @file OrnateFiligreeFrame.vue
 * @description Reusable flowery baroque gold filigree border overlay with multi-petal
 * corner blooms, curling botanical vines, and top/bottom floral vine crests.
 * Supports `ornate` (full celebratory framing) and `subtle` (understated theme accent).
 */

withDefaults(
  defineProps<{
    variant?: 'ornate' | 'subtle';
  }>(),
  { variant: 'ornate' },
);
</script>

<template>
  <div class="filigree-frame-overlay" :class="{ 'is-subtle': variant === 'subtle' }" aria-hidden="true">
    <div class="filigree-outer-line" />
    <div class="filigree-inner-line" />

    <!-- Four Flowery Botanical Corner Blooms & Curling Vines -->
    <svg
      v-for="pos in (['tl', 'tr', 'bl', 'br'] as const)"
      :key="pos"
      class="filigree-corner-svg"
      :class="pos"
      viewBox="0 0 110 110"
    >
      <defs>
        <linearGradient id="floralGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fef08a" />
          <stop offset="50%" stop-color="#facc15" />
          <stop offset="100%" stop-color="#ca8a04" />
        </linearGradient>
      </defs>

      <!-- Main curling botanical vine along top & left -->
      <path
        d="M6 102 C6 54, 14 28, 32 16 C48 6, 74 6, 102 6"
        fill="none"
        stroke="url(#floralGold)"
        stroke-width="3"
        stroke-linecap="round"
      />
      <path
        d="M14 82 C16 52, 26 32, 46 22 C60 15, 76 14, 88 14"
        fill="none"
        stroke="#eab308"
        stroke-width="1.8"
        stroke-linecap="round"
        opacity="0.85"
      />

      <!-- Corner 5-petal flower bloom -->
      <g transform="translate(20, 20)">
        <ellipse cx="0" cy="-9" rx="4.2" ry="7.5" fill="url(#floralGold)" />
        <ellipse cx="8.5" cy="-2.8" rx="4.2" ry="7.5" transform="rotate(72)" fill="url(#floralGold)" />
        <ellipse cx="5.2" cy="7.2" rx="4.2" ry="7.5" transform="rotate(144)" fill="url(#floralGold)" />
        <ellipse cx="-5.2" cy="7.2" rx="4.2" ry="7.5" transform="rotate(216)" fill="url(#floralGold)" />
        <ellipse cx="-8.5" cy="-2.8" rx="4.2" ry="7.5" transform="rotate(288)" fill="url(#floralGold)" />
        <circle cx="0" cy="0" r="4" fill="#0a1122" stroke="#fef08a" stroke-width="1.8" />
      </g>

      <!-- Leaves & blossoms along the vine -->
      <path d="M40 16 C46 8, 56 8, 58 14 C52 18, 44 19, 40 16 Z" fill="#facc15" />
      <path d="M16 40 C8 46, 8 56, 14 58 C18 52, 19 44, 16 40 Z" fill="#facc15" />
      <path d="M62 12 C68 6, 78 7, 80 12 C74 15, 66 15, 62 12 Z" fill="#eab308" />
      <path d="M12 62 C6 68, 7 78, 12 80 C15 74, 15 66, 12 62 Z" fill="#eab308" />

      <!-- Secondary small florets & cyan dew dots -->
      <circle cx="38" cy="24" r="3" fill="#fde047" />
      <circle cx="24" cy="38" r="3" fill="#fde047" />
      <circle cx="90" cy="10" r="2.2" fill="#38bdf8" />
      <circle cx="10" cy="90" r="2.2" fill="#38bdf8" />
    </svg>

    <!-- Top & Bottom Centered Flowery Vine Crests (ornate mode only) -->
    <template v-if="variant !== 'subtle'">
      <svg
        v-for="edge in (['top', 'bottom'] as const)"
        :key="edge"
        class="filigree-crest-svg"
        :class="edge"
        viewBox="0 0 220 40"
      >
      <!-- Symmetrical vine tendrils -->
      <path
        d="M110 20 C90 20, 74 12, 54 16 C38 19, 24 20, 8 20"
        fill="none"
        stroke="#eab308"
        stroke-width="2"
        stroke-linecap="round"
      />
      <path
        d="M110 20 C130 20, 146 12, 166 16 C182 19, 196 20, 212 20"
        fill="none"
        stroke="#eab308"
        stroke-width="2"
        stroke-linecap="round"
      />
      <!-- Leaf pairs -->
      <path d="M74 15 C68 8, 58 8, 56 14 C62 18, 69 18, 74 15 Z" fill="#facc15" />
      <path d="M146 15 C152 8, 162 8, 164 14 C158 18, 151 18, 146 15 Z" fill="#facc15" />
      <!-- Center flower rosette -->
      <g transform="translate(110, 20)">
        <ellipse cx="0" cy="-8" rx="3.8" ry="6.5" fill="#fde047" />
        <ellipse cx="7.6" cy="-2.5" rx="3.8" ry="6.5" transform="rotate(72)" fill="#fde047" />
        <ellipse cx="4.7" cy="6.5" rx="3.8" ry="6.5" transform="rotate(144)" fill="#fde047" />
        <ellipse cx="-4.7" cy="6.5" rx="3.8" ry="6.5" transform="rotate(216)" fill="#fde047" />
        <ellipse cx="-7.6" cy="-2.5" rx="3.8" ry="6.5" transform="rotate(288)" fill="#fde047" />
        <circle cx="0" cy="0" r="3.5" fill="#0a1122" stroke="#fef08a" stroke-width="1.6" />
      </g>
      <circle cx="42" cy="18" r="2.2" fill="#38bdf8" />
      <circle cx="178" cy="18" r="2.2" fill="#38bdf8" />
      </svg>
    </template>
  </div>
</template>

<style scoped>
.filigree-frame-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
}

.filigree-outer-line {
  position: absolute;
  inset: 0;
  border: 2px solid rgba(250, 204, 21, 0.78);
  box-shadow: 0 0 28px rgba(250, 204, 21, 0.16);
}

.filigree-inner-line {
  position: absolute;
  inset: 10px;
  border: 1px solid rgba(56, 189, 248, 0.34);
}

.filigree-corner-svg {
  position: absolute;
  width: 72px;
  height: 72px;
  filter: drop-shadow(0 0 8px rgba(250, 204, 21, 0.38));
}

.filigree-corner-svg.tl {
  top: -8px;
  left: -8px;
}

.filigree-corner-svg.tr {
  top: -8px;
  right: -8px;
  transform: scaleX(-1);
}

.filigree-corner-svg.bl {
  bottom: -8px;
  left: -8px;
  transform: scaleY(-1);
}

.filigree-corner-svg.br {
  bottom: -8px;
  right: -8px;
  transform: scale(-1);
}

.filigree-crest-svg {
  position: absolute;
  left: 50%;
  width: 176px;
  height: 32px;
  filter: drop-shadow(0 0 8px rgba(250, 204, 21, 0.4));
}

.filigree-crest-svg.top {
  top: -16px;
  transform: translateX(-50%);
}

.filigree-crest-svg.bottom {
  bottom: -16px;
  transform: translateX(-50%) scaleY(-1);
}

/* Subtle Theme Variant (understated accent for Pot Manager & League Modal) */
.is-subtle .filigree-outer-line {
  border: 1px solid rgba(250, 204, 21, 0.3);
  box-shadow: none;
}

.is-subtle .filigree-inner-line {
  inset: 6px;
  border: 1px solid rgba(56, 189, 248, 0.14);
}

.is-subtle .filigree-corner-svg {
  width: 38px;
  height: 38px;
  opacity: 0.42;
  filter: none;
}

.is-subtle .filigree-corner-svg.tl {
  top: -2px;
  left: -2px;
}

.is-subtle .filigree-corner-svg.tr {
  top: -2px;
  right: -2px;
}

.is-subtle .filigree-corner-svg.bl {
  bottom: -2px;
  left: -2px;
}

.is-subtle .filigree-corner-svg.br {
  bottom: -2px;
  right: -2px;
}
</style>
