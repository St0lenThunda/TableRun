<script setup lang="ts">
/**
 * @file LandingHeroPreviewCard.vue
 * @description Interactive live-match showcase widget embedded in the hero.
 * Gives prospective users an instant, hands-on preview of TableRun's real-time
 * scoring, table allocation badges, race tracking, and on-deck queues.
 */

import { ref } from 'vue'
import {
  Trophy,
  Swords,
  Plus,
  Minus,
  Sparkles,
  Zap,
} from 'lucide-vue-next'

const p1Score = ref(4)
const p2Score = ref(3)
const raceTo = 5

function incrementP1() {
  if (p1Score.value < raceTo) p1Score.value++
}

function decrementP1() {
  if (p1Score.value > 0) p1Score.value--
}

function incrementP2() {
  if (p2Score.value < raceTo) p2Score.value++
}

function decrementP2() {
  if (p2Score.value > 0) p2Score.value--
}
</script>

<template>
  <div class="hero-preview-wrapper">
    <!-- Glow Backlight -->
    <div class="card-glow-backdrop"></div>

    <div class="hero-preview-card">
      <!-- Card Top Bar: Status & Table Allocation -->
      <div class="card-top-bar">
        <div class="live-status">
          <span class="live-dot-pulse"></span>
          <span class="live-text">MATCH IN PROGRESS</span>
        </div>

        <div class="table-badge">
          <Zap :size="12" class="text-emerald" />
          <span>Table 1 • Diamond 9ft</span>
        </div>
      </div>

      <!-- Match Metadata: Discipline & Stage -->
      <div class="match-meta">
        <div class="stage-tag">
          <Trophy :size="13" class="text-amber" />
          <span>Grand Finals • 9-Ball Open</span>
        </div>
        <span class="race-tag">Race to {{ raceTo }}</span>
      </div>

      <!-- Scoreboard Display -->
      <div class="scoreboard-grid">
        <!-- Player 1 -->
        <div class="player-col" :class="{ 'is-leading': p1Score > p2Score, 'is-hill': p1Score === raceTo - 1 }">
          <div class="player-avatar p1-avatar">
            <span>JF</span>
          </div>
          <div class="player-info">
            <span class="player-name">Joshua Filler</span>
            <span class="player-sub">FargoRate 834 • Winners</span>
          </div>

          <div class="score-controls">
            <button
              type="button"
              class="score-btn"
              title="Decrease Score"
              :disabled="p1Score <= 0"
              @click="decrementP1"
            >
              <Minus :size="12" />
            </button>
            <div class="score-digits" :class="{ 'hill-digits': p1Score === raceTo - 1, 'win-digits': p1Score === raceTo }">
              {{ p1Score }}
            </div>
            <button
              type="button"
              class="score-btn"
              title="Increase Score"
              :disabled="p1Score >= raceTo"
              @click="incrementP1"
            >
              <Plus :size="12" />
            </button>
          </div>
        </div>

        <!-- Center VS / Race Meter -->
        <div class="versus-divider">
          <div class="vs-circle">
            <Swords :size="14" />
          </div>
          <div class="rack-indicator">
            <span>Rack {{ p1Score + p2Score + 1 }}</span>
          </div>
        </div>

        <!-- Player 2 -->
        <div class="player-col" :class="{ 'is-leading': p2Score > p1Score, 'is-hill': p2Score === raceTo - 1 }">
          <div class="player-avatar p2-avatar">
            <span>SV</span>
          </div>
          <div class="player-info">
            <span class="player-name">Shane Van Boening</span>
            <span class="player-sub">FargoRate 828 • Losers</span>
          </div>

          <div class="score-controls">
            <button
              type="button"
              class="score-btn"
              title="Decrease Score"
              :disabled="p2Score <= 0"
              @click="decrementP2"
            >
              <Minus :size="12" />
            </button>
            <div class="score-digits" :class="{ 'hill-digits': p2Score === raceTo - 1, 'win-digits': p2Score === raceTo }">
              {{ p2Score }}
            </div>
            <button
              type="button"
              class="score-btn"
              title="Increase Score"
              :disabled="p2Score >= raceTo"
              @click="incrementP2"
            >
              <Plus :size="12" />
            </button>
          </div>
        </div>
      </div>

      <!-- Card Bottom Bar: Auto-Assign Queue Spotlight -->
      <div class="card-bottom-bar">
        <div class="queue-spotlight">
          <span class="queue-label">Auto-Assign Next:</span>
          <span class="queue-names">Jayson Shaw vs Albin Ouschan</span>
        </div>
        <div class="interactive-hint">
          <Sparkles :size="12" class="text-cyan" />
          <span>Interactive Preview — Click - / + to score</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hero-preview-wrapper {
  width: 100%;
  max-width: 760px;
  position: relative;
  margin: 12px auto 32px;
}

.card-glow-backdrop {
  position: absolute;
  inset: -10px;
  background: radial-gradient(circle at 50% 50%, rgba(6, 182, 212, 0.22), rgba(16, 185, 129, 0.12), transparent 70%);
  filter: blur(24px);
  z-index: 0;
  pointer-events: none;
  border-radius: 28px;
}

.hero-preview-card {
  position: relative;
  z-index: 1;
  background: linear-gradient(135deg, rgba(17, 24, 39, 0.94), rgba(10, 14, 26, 0.94));
  border: 1px solid rgba(6, 182, 212, 0.35);
  border-radius: 20px;
  padding: 20px 24px;
  box-shadow: 0 20px 50px -10px rgba(0, 0, 0, 0.8), 0 0 30px rgba(6, 182, 212, 0.15);
  backdrop-filter: blur(20px);
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}

.hero-preview-card:hover {
  border-color: rgba(6, 182, 212, 0.55);
  box-shadow: 0 25px 60px -12px rgba(0, 0, 0, 0.85), 0 0 40px rgba(6, 182, 212, 0.25);
}

.card-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  gap: 12px;
}

.live-status {
  display: flex;
  align-items: center;
  gap: 8px;
}

.live-dot-pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 10px #10b981;
  animation: pulse-live 1.8s infinite ease-in-out;
}

@keyframes pulse-live {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.3); opacity: 0.5; }
}

.live-text {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.8px;
  color: #34d399;
}

.table-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.3);
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 700;
  color: #a7f3d0;
}

.match-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  margin-bottom: 16px;
}

.stage-tag {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: #f1f5f9;
}

.race-tag {
  font-size: 11px;
  font-weight: 700;
  color: #38bdf8;
  background: rgba(6, 182, 212, 0.12);
  border: 1px solid rgba(6, 182, 212, 0.25);
  padding: 2px 8px;
  border-radius: 6px;
}

.scoreboard-grid {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.player-col {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 10px 14px;
  border-radius: 12px;
  transition: all 0.2s ease;
}

.player-col.is-leading {
  background: rgba(6, 182, 212, 0.08);
  border-color: rgba(6, 182, 212, 0.3);
}

.player-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 800;
  color: #ffffff;
  flex-shrink: 0;
}

.p1-avatar {
  background: linear-gradient(135deg, #0284c7, #06b6d4);
  box-shadow: 0 0 12px rgba(6, 182, 212, 0.35);
}

.p2-avatar {
  background: linear-gradient(135deg, #7c3aed, #a855f7);
  box-shadow: 0 0 12px rgba(168, 85, 247, 0.35);
}

.player-info {
  flex: 1;
  text-align: left;
  min-width: 0;
}

.player-name {
  display: block;
  font-size: 14px;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.player-sub {
  display: block;
  font-size: 10.5px;
  color: #94a3b8;
  margin-top: 2px;
}

.score-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}

.score-btn {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
}

.score-btn:hover:not(:disabled) {
  background: rgba(6, 182, 212, 0.2);
  border-color: rgba(6, 182, 212, 0.4);
  color: #38bdf8;
}

.score-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.score-digits {
  font-family: var(--mono);
  font-size: 24px;
  font-weight: 900;
  color: #f1f5f9;
  min-width: 28px;
  text-align: center;
}

.score-digits.hill-digits {
  color: #fbbf24;
  text-shadow: 0 0 10px rgba(251, 191, 36, 0.5);
}

.score-digits.win-digits {
  color: #34d399;
  text-shadow: 0 0 12px rgba(52, 211, 153, 0.6);
}

.versus-divider {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.vs-circle {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
}

.rack-indicator {
  font-size: 10px;
  font-weight: 700;
  color: #94a3b8;
  white-space: nowrap;
}

.card-bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding-top: 12px;
  gap: 12px;
  flex-wrap: wrap;
}

.queue-spotlight {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
}

.queue-label {
  color: #94a3b8;
  font-weight: 600;
}

.queue-names {
  color: #cbd5e1;
  font-weight: 700;
}

.interactive-hint {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #38bdf8;
  font-weight: 600;
}

.text-emerald { color: #10b981; }
.text-cyan { color: #06b6d4; }
.text-amber { color: #f59e0b; }

@media (max-width: 680px) {
  .scoreboard-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }
  .versus-divider {
    display: none;
  }
  .card-bottom-bar {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
