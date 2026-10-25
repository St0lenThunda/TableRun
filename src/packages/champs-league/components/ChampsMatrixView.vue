<script setup lang="ts">
/**
 * @file ChampsMatrixView.vue
 * @description The Full 4-Round League Match Sheet Matrix.
 * Faithfully mirrors the layout and arithmetic of the official Champ's 8-Ball League paper sheet,
 * augmented with real-time automatic handicap bonus calculation, round tallies, and signature blocks.
 */

import { computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import {
  PenTool,
  CheckCircle,
} from 'lucide-vue-next';

const emit = defineEmits<{
  (e: 'openSignature', team: 'home' | 'away'): void;
}>();

const store = useChampsLeagueStore();
const sheet = computed(() => store.activeSheet);

function getPlayer(team: 'home' | 'away', index: number) {
  const target = team === 'home' ? sheet.value.homeTeam : sheet.value.awayTeam;
  return target.players[index] || { name: 'Player', handicap: 5 };
}

function handleRackClick(roundIndex: number, rackIndex: number) {
  store.selectRack(roundIndex, rackIndex);
}
</script>

<template>
  <div class="matrix-container">
    <!-- Paper-Style Top Header Banner -->
    <div class="sheet-header">
      <div class="date-field">
        <label>Date:</label>
        <input
          v-model="sheet.date"
          type="date"
          class="date-input"
        />
      </div>

      <div class="title-block">
        <h2 class="league-title">{{ sheet.leagueTitle }}</h2>
        <span class="sheet-subtitle">Official 3-Player · 4-Round · 10-Point Match Sheet</span>
      </div>

      <div class="status-indicator">
        <span
          class="status-pill"
          :class="sheet.status"
        >
          {{ sheet.status === 'signed' ? 'Official · Signed' : sheet.status === 'completed' ? 'All Racks Scored' : 'In Progress' }}
        </span>
      </div>
    </div>

    <!-- Team Rosters & Total Handicap Summary Strip -->
    <div class="teams-strip">
      <div class="team-meta home">
        <input
          v-model="sheet.homeTeam.name"
          class="team-name-input"
          placeholder="Home Team Name"
        />
        <div class="handicap-total-box">
          <span class="label">Team Total Handicap:</span>
          <span class="value">{{ sheet.homeTotalHandicap }}</span>
        </div>
      </div>

      <div class="vs-divider">
        <span>VS</span>
        <div v-if="sheet.rounds[0].awayHandicapPoints > 0" class="hdcp-diff-callout away">
          Away receives +{{ sheet.rounds[0].awayHandicapPoints }} / round
        </div>
        <div v-else-if="sheet.rounds[0].homeHandicapPoints > 0" class="hdcp-diff-callout home">
          Home receives +{{ sheet.rounds[0].homeHandicapPoints }} / round
        </div>
      </div>

      <div class="team-meta away">
        <input
          v-model="sheet.awayTeam.name"
          class="team-name-input"
          placeholder="Away Team Name"
        />
        <div class="handicap-total-box">
          <span class="label">Team Total Handicap:</span>
          <span class="value">{{ sheet.awayTotalHandicap }}</span>
        </div>
      </div>
    </div>

    <!-- 4 Round Grid Blocks -->
    <div class="rounds-stack">
      <div
        v-for="(round, rIdx) in sheet.rounds"
        :key="`round-${round.roundNumber}`"
        class="round-block"
      >
        <!-- Home Half Table -->
        <div class="round-half home-half">
          <div class="half-header">
            <span class="role-tag">{{ round.homeBreaks ? 'Break | Lineup' : 'Rack | Match' }}</span>
            <span class="col-hdcp">Handicap</span>
            <span class="col-pts">Points</span>
            <span class="col-badges">10-0 · ERO · 8OB</span>
          </div>

          <div
            v-for="(matchup, mIdx) in round.matchups"
            :key="`home-${rIdx}-${mIdx}`"
            class="matchup-row"
            :class="{ active: store.activeRackSelection?.roundIndex === rIdx && store.activeRackSelection?.rackIndex === mIdx }"
            @click="handleRackClick(rIdx, mIdx)"
          >
            <div class="player-col">
              <span class="player-name">{{ getPlayer('home', matchup.homePlayerIndex).name }}</span>
            </div>
            <div class="hdcp-col">
              {{ getPlayer('home', matchup.homePlayerIndex).handicap }}
            </div>
            <div class="score-col">
              <span class="score-pill">{{ matchup.homeScore ?? '-' }}</span>
            </div>
            <div class="badges-col">
              <span v-if="matchup.homeBadges.isTenZero" class="mini-badge ten">10-0</span>
              <span v-if="matchup.homeBadges.isERO" class="mini-badge ero">ERO</span>
              <span v-if="matchup.homeBadges.isEightBallBreak" class="mini-badge eight">8OB</span>
            </div>
          </div>

          <!-- Round Footer -->
          <div class="round-footer home-footer">
            <div class="hdcp-bonus" v-if="round.homeHandicapPoints > 0">
              +{{ round.homeHandicapPoints }} Handicap
            </div>
            <div class="round-points-tally">
              <span class="tally-label">Round {{ round.roundNumber }} Points:</span>
              <span class="tally-score" :class="{ winner: round.winner === 'home' }">
                {{ round.homeTotalRoundPoints }}
              </span>
            </div>
          </div>
        </div>

        <!-- Away Half Table -->
        <div class="round-half away-half">
          <div class="half-header">
            <span class="role-tag">{{ !round.homeBreaks ? 'Break | Lineup' : 'Rack | Match' }}</span>
            <span class="col-hdcp">Handicap</span>
            <span class="col-pts">Points</span>
            <span class="col-badges">10-0 · ERO · 8OB</span>
          </div>

          <div
            v-for="(matchup, mIdx) in round.matchups"
            :key="`away-${rIdx}-${mIdx}`"
            class="matchup-row"
            :class="{ active: store.activeRackSelection?.roundIndex === rIdx && store.activeRackSelection?.rackIndex === mIdx }"
            @click="handleRackClick(rIdx, mIdx)"
          >
            <div class="player-col">
              <span class="player-name">{{ getPlayer('away', matchup.awayPlayerIndex).name }}</span>
            </div>
            <div class="hdcp-col">
              {{ getPlayer('away', matchup.awayPlayerIndex).handicap }}
            </div>
            <div class="score-col">
              <span class="score-pill away">{{ matchup.awayScore ?? '-' }}</span>
            </div>
            <div class="badges-col">
              <span v-if="matchup.awayBadges.isTenZero" class="mini-badge ten">10-0</span>
              <span v-if="matchup.awayBadges.isERO" class="mini-badge ero">ERO</span>
              <span v-if="matchup.awayBadges.isEightBallBreak" class="mini-badge eight">8OB</span>
            </div>
          </div>

          <!-- Round Footer -->
          <div class="round-footer away-footer">
            <div class="hdcp-bonus" v-if="round.awayHandicapPoints > 0">
              +{{ round.awayHandicapPoints }} Handicap
            </div>
            <div class="round-points-tally">
              <span class="tally-label">Round {{ round.roundNumber }} Points:</span>
              <span class="tally-score" :class="{ winner: round.winner === 'away' }">
                {{ round.awayTotalRoundPoints }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Match Summary & Dual Captain Signatures Footer -->
    <div class="match-summary-footer">
      <div class="summary-half home-summary">
        <div class="totals-grid">
          <div class="total-row">
            <span class="label">Total Match Points:</span>
            <span class="total-val">{{ sheet.totalMatchPoints.home }}</span>
          </div>
          <div class="total-row">
            <span class="label">Total Round Wins:</span>
            <span class="total-val">{{ sheet.totalRoundWins.home }}</span>
          </div>
        </div>

        <div class="signature-box" @click="emit('openSignature', 'home')">
          <div class="sig-label">Home Captain Signature</div>
          <div v-if="sheet.homeCaptainSignature" class="signed-display">
            <CheckCircle class="w-4 h-4 text-emerald-400" />
            <span>{{ sheet.homeCaptainSignature.startsWith('data:') ? 'Signature Verified' : sheet.homeCaptainSignature }}</span>
          </div>
          <div v-else class="unsigned-cta">
            <PenTool class="w-4 h-4" />
            <span>Click to Sign</span>
          </div>
        </div>
      </div>

      <div class="summary-half away-summary">
        <div class="totals-grid">
          <div class="total-row">
            <span class="label">Total Match Points:</span>
            <span class="total-val">{{ sheet.totalMatchPoints.away }}</span>
          </div>
          <div class="total-row">
            <span class="label">Total Round Wins:</span>
            <span class="total-val">{{ sheet.totalRoundWins.away }}</span>
          </div>
        </div>

        <div class="signature-box" @click="emit('openSignature', 'away')">
          <div class="sig-label">Away Captain Signature</div>
          <div v-if="sheet.awayCaptainSignature" class="signed-display">
            <CheckCircle class="w-4 h-4 text-emerald-400" />
            <span>{{ sheet.awayCaptainSignature.startsWith('data:') ? 'Signature Verified' : sheet.awayCaptainSignature }}</span>
          </div>
          <div v-else class="unsigned-cta">
            <PenTool class="w-4 h-4" />
            <span>Click to Sign</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Printable Scorecard Branding Footer -->
    <div class="print-brand-tag">
      TableRun - A StolenThunda Product
    </div>
  </div>
</template>

<style scoped>
.matrix-container {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  color: #f1f5f9;
}

.sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #020617;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 0.6rem 1rem;
}

.date-field {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  color: #94a3b8;
}

.date-input {
  background: #0f172a;
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #f8fafc;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
}

.title-block {
  text-align: center;
}

.league-title {
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: #f8fafc;
  margin: 0;
}

.sheet-subtitle {
  font-size: 0.7rem;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.status-pill {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.25rem 0.6rem;
  border-radius: 9999px;
  text-transform: uppercase;
}

.status-pill.signed {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
  border: 1px solid #10b981;
}

.status-pill.completed {
  background: rgba(59, 130, 246, 0.2);
  color: #60a5fa;
  border: 1px solid #3b82f6;
}

.status-pill.in_progress {
  background: rgba(251, 191, 36, 0.2);
  color: #fbbf24;
  border: 1px solid #f59e0b;
}

.teams-strip {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 1rem;
  background: #090e17;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 0.6rem 1rem;
}

.team-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.team-meta.home {
  border-left: 3px solid #10b981;
  padding-left: 0.5rem;
}

.team-meta.away {
  border-right: 3px solid #3b82f6;
  padding-right: 0.5rem;
}

.team-name-input {
  background: transparent;
  border: none;
  font-size: 0.95rem;
  font-weight: 800;
  color: #f8fafc;
  outline: none;
}

.handicap-total-box {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  color: #94a3b8;
}

.handicap-total-box .value {
  font-weight: 800;
  color: #fbbf24;
  background: rgba(251, 191, 36, 0.15);
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
}

.vs-divider {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 0.75rem;
  font-weight: 900;
  color: #64748b;
}

.hdcp-diff-callout {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
  margin-top: 0.2rem;
  white-space: nowrap;
}

.hdcp-diff-callout.away {
  background: rgba(59, 130, 246, 0.2);
  color: #93c5fd;
}

.hdcp-diff-callout.home {
  background: rgba(16, 185, 129, 0.2);
  color: #6ee7b7;
}

.rounds-stack {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.round-block {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
}

.round-half {
  background: #0b1120;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  overflow: hidden;
}

.half-header {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1.5fr;
  background: #1e293b;
  padding: 0.35rem 0.6rem;
  font-size: 0.65rem;
  font-weight: 700;
  color: #94a3b8;
  text-transform: uppercase;
}

.matchup-row {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1.5fr;
  align-items: center;
  padding: 0.4rem 0.6rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  cursor: pointer;
  transition: background 0.15s ease;
}

.matchup-row:hover {
  background: rgba(255, 255, 255, 0.05);
}

.matchup-row.active {
  background: rgba(16, 185, 129, 0.15);
  border-left: 2px solid #10b981;
}

.player-name {
  font-size: 0.85rem;
  font-weight: 700;
  color: #f8fafc;
}

.hdcp-col {
  font-size: 0.8rem;
  color: #fbbf24;
  font-weight: 600;
}

.score-pill {
  display: inline-block;
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  font-size: 0.9rem;
  font-weight: 800;
  padding: 0.1rem 0.5rem;
  border-radius: 4px;
}

.score-pill.away {
  background: rgba(59, 130, 246, 0.15);
  color: #60a5fa;
}

.badges-col {
  display: flex;
  gap: 0.2rem;
}

.mini-badge {
  font-size: 0.6rem;
  font-weight: 800;
  padding: 0.1rem 0.3rem;
  border-radius: 3px;
}

.mini-badge.ten {
  background: #f59e0b;
  color: #451a03;
}

.mini-badge.ero {
  background: #10b981;
  color: #022c22;
}

.mini-badge.eight {
  background: #8b5cf6;
  color: #2e1065;
}

.round-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.4rem 0.6rem;
  background: #020617;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.hdcp-bonus {
  font-size: 0.7rem;
  font-weight: 700;
  color: #fbbf24;
}

.round-points-tally {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.tally-label {
  font-size: 0.75rem;
  color: #94a3b8;
  font-weight: 600;
}

.tally-score {
  font-size: 1rem;
  font-weight: 900;
  color: #cbd5e1;
}

.tally-score.winner {
  color: #10b981;
}

.away-half .tally-score.winner {
  color: #3b82f6;
}

.match-summary-footer {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
  margin-top: 0.25rem;
}

.summary-half {
  background: #090e17;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.totals-grid {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.total-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.total-row .label {
  font-size: 0.8rem;
  font-weight: 700;
  color: #94a3b8;
}

.total-row .total-val {
  font-size: 1.15rem;
  font-weight: 900;
  color: #f8fafc;
}

.signature-box {
  background: #020617;
  border: 1px dashed rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  padding: 0.5rem;
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.signature-box:hover {
  border-color: #10b981;
}

.sig-label {
  font-size: 0.65rem;
  color: #64748b;
  text-transform: uppercase;
  margin-bottom: 0.25rem;
}

.signed-display {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  color: #34d399;
  font-weight: 700;
  font-size: 0.8rem;
}

.unsigned-cta {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  color: #64748b;
  font-size: 0.8rem;
}

.print-brand-tag {
  display: none;
}

@media print {
  .print-brand-tag {
    display: block !important;
    text-align: center;
    font-size: 8px;
    font-weight: 800;
    color: #475569;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    padding-top: 6px;
    margin-top: 6px;
    border-top: 1px dashed #cbd5e1;
  }
}
</style>
