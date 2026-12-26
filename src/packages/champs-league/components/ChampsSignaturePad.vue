<script setup lang="ts">
/**
 * @file ChampsSignaturePad.vue
 * @description HTML5 canvas-based digital signature pad for team captains.
 * Captures touch or mouse signatures and outputs a clean Base64 data URL.
 */

import { ref, onMounted } from 'vue';
import { useAppI18n } from '../../../i18n';
import { PenTool, RotateCcw, Check, X } from 'lucide-vue-next';

const { t } = useAppI18n();

const props = defineProps<{
  team: 'home' | 'away';
  teamName: string;
  captainName?: string;
}>();

const emit = defineEmits<{
  (e: 'save', signatureData: string): void;
  (e: 'cancel'): void;
}>();

const canvasRef = ref<HTMLCanvasElement | null>(null);
const isDrawing = ref<boolean>(false);
const hasDrawn = ref<boolean>(false);

onMounted(() => {
  initCanvas();
});

function initCanvas(): void {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;

  // Set internal resolution matching physical device pixels for high-DPI screens
  canvas.width = Math.floor((rect.width || 400) * dpr);
  canvas.height = Math.floor((rect.height || 140) * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(dpr, dpr);
  ctx.strokeStyle = props.team === 'home' ? '#10b981' : '#3b82f6';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function getCanvasCoords(e: MouseEvent | TouchEvent, canvas: HTMLCanvasElement): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  let clientX = 0;
  let clientY = 0;

  if ('touches' in e && e.touches.length > 0) {
    clientX = e.touches[0].clientX;
    clientY = e.touches[0].clientY;
  } else if ('clientX' in e) {
    clientX = e.clientX;
    clientY = e.clientY;
  }

  return {
    x: clientX - rect.left,
    y: clientY - rect.top,
  };
}

function startDrawing(e: MouseEvent | TouchEvent): void {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  isDrawing.value = true;
  hasDrawn.value = true;

  const coords = getCanvasCoords(e, canvas);
  ctx.beginPath();
  ctx.moveTo(coords.x, coords.y);
}

function draw(e: MouseEvent | TouchEvent): void {
  if (!isDrawing.value) return;
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const coords = getCanvasCoords(e, canvas);
  ctx.lineTo(coords.x, coords.y);
  ctx.stroke();
}

function stopDrawing(): void {
  isDrawing.value = false;
}

function clearCanvas(): void {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Clear using full internal buffer resolution
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.restore();

  hasDrawn.value = false;
}

function handleSave(): void {
  const canvas = canvasRef.value;
  if (!canvas || !hasDrawn.value) return;

  const dataUrl = canvas.toDataURL('image/png');
  emit('save', dataUrl);
}
</script>

<template>
  <div class="signature-backdrop" @click.self="emit('cancel')">
    <div class="signature-card">
      <div class="header">
        <div class="title-group">
          <PenTool class="w-5 h-5 text-emerald-400" />
          <h3 class="title">
            {{ t('league.champs.signaturePad.title', { role: team === 'home' ? t('league.champs.roles.homeCaptain') : t('league.champs.roles.awayCaptain') }) }}
          </h3>
        </div>
        <button class="close-btn" @click="emit('cancel')" :title="t('common.cancel')">
          <X class="w-5 h-5" />
        </button>
      </div>

      <p class="subtitle">
        {{ t('league.champs.signaturePad.subtitle', { team: teamName, captain: captainName ? `(${captainName})` : '' }) }}
      </p>

      <div class="canvas-container">
        <canvas
          ref="canvasRef"
          width="420"
          height="140"
          class="sig-canvas"
          @mousedown="startDrawing"
          @mousemove="draw"
          @mouseup="stopDrawing"
          @mouseleave="stopDrawing"
          @touchstart.prevent="startDrawing"
          @touchmove.prevent="draw"
          @touchend.prevent="stopDrawing"
        />
        <div class="guide-line">
          <span>{{ t('league.champs.signaturePad.guideLine') }}</span>
        </div>
      </div>

      <div class="actions">
        <button class="btn-clear" @click="clearCanvas">
          <RotateCcw class="w-4 h-4" />
          <span>{{ t('league.champs.signaturePad.clearBtn') }}</span>
        </button>
        <div class="spacer" />
        <button class="btn-cancel" @click="emit('cancel')">
          {{ t('common.cancel') }}
        </button>
        <button
          class="btn-confirm"
          :disabled="!hasDrawn"
          @click="handleSave"
        >
          <Check class="w-4 h-4" />
          <span>{{ t('league.champs.signaturePad.adoptBtn') }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped src="./champsSignaturePad.css"></style>
