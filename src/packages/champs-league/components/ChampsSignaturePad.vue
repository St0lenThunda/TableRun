<script setup lang="ts">
/**
 * @file ChampsSignaturePad.vue
 * @description HTML5 canvas-based digital signature pad for team captains.
 * Captures touch or mouse signatures and outputs a clean Base64 data URL.
 */

import { ref, onMounted } from 'vue';
import { PenTool, RotateCcw, Check, X } from 'lucide-vue-next';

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
            Sign Score Sheet · {{ team === 'home' ? 'Home' : 'Away' }} Captain
          </h3>
        </div>
        <button class="close-btn" @click="emit('cancel')" title="Cancel">
          <X class="w-5 h-5" />
        </button>
      </div>

      <p class="subtitle">
        {{ teamName }} {{ captainName ? `(${captainName})` : '' }}: Sign below to certify
        all 4 rounds and score totals.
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
          <span>X — Captain Signature</span>
        </div>
      </div>

      <div class="actions">
        <button class="btn-clear" @click="clearCanvas">
          <RotateCcw class="w-4 h-4" />
          <span>Clear</span>
        </button>
        <div class="spacer" />
        <button class="btn-cancel" @click="emit('cancel')">
          Cancel
        </button>
        <button
          class="btn-confirm"
          :disabled="!hasDrawn"
          @click="handleSave"
        >
          <Check class="w-4 h-4" />
          <span>Adopt Signature</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.signature-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.signature-card {
  background: #0f172a;
  border: 1px solid rgba(16, 185, 129, 0.3);
  border-radius: 14px;
  width: 90%;
  max-width: 480px;
  padding: 1.25rem;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.6);
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}

.title-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.title {
  font-size: 1rem;
  font-weight: 700;
  color: #f8fafc;
}

.close-btn {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 0.25rem;
  border-radius: 6px;
}

.close-btn:hover {
  color: #f8fafc;
  background: rgba(255, 255, 255, 0.1);
}

.subtitle {
  font-size: 0.8rem;
  color: #94a3b8;
  margin-bottom: 1rem;
}

.canvas-container {
  background: #020617;
  border: 1px dashed rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.sig-canvas {
  width: 100%;
  height: 140px;
  touch-action: none;
  cursor: crosshair;
}

.guide-line {
  position: absolute;
  bottom: 18px;
  left: 20px;
  right: 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.15);
  pointer-events: none;
  display: flex;
  justify-content: flex-start;
}

.guide-line span {
  font-size: 0.65rem;
  color: rgba(255, 255, 255, 0.35);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  transform: translateY(-4px);
}

.actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 1rem;
}

.spacer {
  flex: 1;
}

.btn-clear,
.btn-cancel {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1;
  padding: 0.5rem 0.85rem;
  border-radius: 8px;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  min-height: 44px;
}

.btn-clear:hover,
.btn-cancel:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.btn-confirm {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  background: #10b981;
  border: 1px solid #059669;
  color: #022c22;
  padding: 0.5rem 1rem;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 800;
  cursor: pointer;
  min-height: 44px;
  transition: all 0.15s ease;
}

.btn-confirm:hover:not(:disabled) {
  background: #34d399;
  box-shadow: 0 0 12px rgba(16, 185, 129, 0.4);
}

.btn-confirm:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 480px) {
  .signature-card {
    width: 95%;
    padding: 1rem 0.75rem;
  }

  .actions {
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .btn-confirm {
    width: 100%;
    order: 3;
  }

  .spacer {
    display: none;
  }

  .btn-clear, .btn-cancel {
    flex: 1;
  }
}
</style>
