<script setup lang="ts">
/**
 * @file LandingFeatureGrid.vue
 * @description Comprehensive feature grid showcasing TableRun capabilities.
 * Details elimination brackets, smart table dispatch, bar TV display,
 * mobile player portal, official shot clock, and multi-sport extensibility.
 */

import {
  Swords,
  Grid,
  Tv,
  Smartphone,
  Timer,
  Layers,
  CheckCircle2,
} from 'lucide-vue-next'

interface FeatureItem {
  id: string
  title: string
  tagline: string
  description: string
  bulletPoints: string[]
  icon: any
  badgeText: string
  badgeColor: 'cyan' | 'emerald' | 'purple' | 'amber'
}

const features: FeatureItem[] = [
  {
    id: 'brackets',
    title: 'Dynamic Elimination Brackets',
    tagline: 'Double & Single Elimination Engine',
    description:
      'True double elimination with full Winners and Losers brackets, automatic consolation routing, and proper Grand Finals reset round. Or fast-paced Single Elimination for rapid knockouts.',
    bulletPoints: [
      'Automatic winner progression and loser drop-down',
      'Interactive score counter with instant match completion',
      'Loss-protected draw shuffling and blind seed draws',
    ],
    icon: Swords,
    badgeText: 'CORE ENGINE',
    badgeColor: 'cyan',
  },
  {
    id: 'table-dock',
    title: 'Intelligent Table Allocation',
    tagline: 'Zero-Downtime Venue Dock',
    description:
      'Never let tables sit empty. TableRun monitors table states in real-time and automatically pairs waiting ready matches to free tables the instant a match concludes.',
    bulletPoints: [
      'Configurable venue tables with 7ft, 8ft, and 9ft specs',
      'One-click Auto-Assign pairs all ready matches instantly',
      'Manual drag-and-drop table override for directors',
    ],
    icon: Grid,
    badgeText: 'AUTOMATION',
    badgeColor: 'emerald',
  },
  {
    id: 'bar-tv',
    title: 'Overhead Bar TV Signage',
    tagline: 'Kiosk Scoreboard for Venue Screens',
    description:
      'Turn any wall-mounted smart TV, Chromecast, or HDMI PC into an automated venue billboard via the dedicated #display route. High-contrast typography readable from across the room.',
    bulletPoints: [
      'Live rotating active matches and table assignments',
      'Upcoming On-Deck queue for waiting players',
      'Full-screen native kiosk mode with one click',
    ],
    icon: Tv,
    badgeText: 'BROADCAST',
    badgeColor: 'purple',
  },
  {
    id: 'player-portal',
    title: 'Mobile Player Portal',
    tagline: 'Zero-Install Smartphone App',
    description:
      'Players scan a venue QR code to view their match assignments, table numbers, opponent ratings, and tournament progress directly in their mobile browser.',
    bulletPoints: [
      'Instant QR code generation with local Wi-Fi pairing',
      'Personalized match status and table dispatch alerts',
      'Read-only security ensures players cannot alter director brackets',
    ],
    icon: Smartphone,
    badgeText: 'CONNECTIVITY',
    badgeColor: 'amber',
  },
  {
    id: 'shot-clock',
    title: 'BCA & WPA Shot Clock',
    tagline: 'Official Match Pace Timer',
    description:
      'Keep matches moving on schedule with an integrated shot clock complying with official tournament standards, complete with sound beeps and quick keyboard shortcuts.',
    bulletPoints: [
      'BCA (35s) and WPA (40s) rule presets with 25s extensions',
      'Fast hotkeys: Space (Start/Pause), R (Reset), B (BCA), E (Extension)',
      'Subtle audio beeps on 10-second warning and expiration',
    ],
    icon: Timer,
    badgeText: 'PACE REGULATION',
    badgeColor: 'cyan',
  },
  {
    id: 'multi-sport',
    title: 'Modular Multi-Sport Engine',
    tagline: 'Plug-and-Play Sport Architecture',
    description:
      'Engineered with a clean SportPack plugin system. Shipped with complete Billiards rules (8-Ball, 9-Ball, 10-Ball with FargoRate & APA handicap race scales) and ready for any competitive sport.',
    bulletPoints: [
      'Automated race-to calculation based on player skill ratings',
      'Extensible architecture ready for Darts, Cornhole, and Esports',
      '100% offline persistence backed by IndexedDB and Netlify sync',
    ],
    icon: Layers,
    badgeText: 'EXTENSIBLE',
    badgeColor: 'emerald',
  },
]
</script>

<template>
  <section id="features" class="features-section">
    <div class="section-header">
      <div class="section-tag">BUILT FOR TOURNAMENT DIRECTORS</div>
      <h2 class="section-title">Everything Needed to Run High-Stakes Events</h2>
      <p class="section-desc">
        Engineered from the ground up to eliminate delays, keep players informed, and broadcast real-time standings across the venue.
      </p>
    </div>

    <div class="features-grid">
      <div
        v-for="feature in features"
        :key="feature.id"
        class="feature-card"
      >
        <div class="card-top">
          <div class="feature-icon-box" :class="`icon-${feature.badgeColor}`">
            <component :is="feature.icon" :size="20" />
          </div>
          <span class="feature-badge" :class="`badge-${feature.badgeColor}`">
            {{ feature.badgeText }}
          </span>
        </div>

        <h3 class="feature-title">{{ feature.title }}</h3>
        <p class="feature-tagline">{{ feature.tagline }}</p>
        <p class="feature-description">{{ feature.description }}</p>

        <ul class="feature-bullets">
          <li v-for="(point, idx) in feature.bulletPoints" :key="idx">
            <CheckCircle2 :size="13" class="bullet-check" :class="`check-${feature.badgeColor}`" />
            <span>{{ point }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.features-section {
  max-width: 1140px;
  margin: 0 auto;
  padding: 48px 24px 64px;
}

.section-header {
  text-align: center;
  max-width: 680px;
  margin: 0 auto 48px;
}

.section-tag {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
  color: #06b6d4;
  margin-bottom: 8px;
}

.section-title {
  font-size: clamp(24px, 3.5vw, 36px);
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: -0.6px;
  margin: 0 0 12px;
}

.section-desc {
  font-size: 15px;
  line-height: 1.6;
  color: #94a3b8;
  margin: 0;
}

.features-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 24px;
}

.feature-card {
  background: linear-gradient(135deg, rgba(20, 26, 42, 0.78), rgba(12, 16, 26, 0.78));
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  backdrop-filter: blur(14px);
  transition: all 0.25s ease;
  position: relative;
  overflow: hidden;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
}

.feature-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(6, 182, 212, 0.6), transparent);
  opacity: 0;
  transition: opacity 0.3s ease;
}

.feature-card:hover::before {
  opacity: 1;
}

.feature-card:hover {
  transform: translateY(-5px);
  border-color: rgba(6, 182, 212, 0.4);
  box-shadow: 0 20px 40px -10px rgba(0, 0, 0, 0.7), 0 0 25px rgba(6, 182, 212, 0.16);
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.feature-icon-box {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.feature-card:hover .feature-icon-box {
  transform: scale(1.08);
}

.icon-cyan {
  background: rgba(6, 182, 212, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(6, 182, 212, 0.3);
}

.icon-emerald {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
}

.icon-purple {
  background: rgba(139, 92, 246, 0.15);
  color: #c084fc;
  border: 1px solid rgba(139, 92, 246, 0.3);
}

.icon-amber {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.feature-badge {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.8px;
  padding: 3px 8px;
  border-radius: 6px;
}

.badge-cyan { background: rgba(6, 182, 212, 0.12); color: #38bdf8; }
.badge-emerald { background: rgba(16, 185, 129, 0.12); color: #34d399; }
.badge-purple { background: rgba(139, 92, 246, 0.12); color: #c084fc; }
.badge-amber { background: rgba(245, 158, 11, 0.12); color: #fbbf24; }

.feature-title {
  font-size: 18px;
  font-weight: 700;
  color: #f1f5f9;
  margin: 0 0 4px;
}

.feature-tagline {
  font-size: 12px;
  font-weight: 600;
  color: #06b6d4;
  margin: 0 0 12px;
}

.feature-description {
  font-size: 13.5px;
  line-height: 1.55;
  color: #94a3b8;
  margin: 0 0 16px;
  flex: 1;
}

.feature-bullets {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding-top: 14px;
}

.feature-bullets li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
  color: #cbd5e1;
  line-height: 1.4;
}

.bullet-check {
  margin-top: 2px;
  flex-shrink: 0;
}

.check-cyan { color: #38bdf8; }
.check-emerald { color: #34d399; }
.check-purple { color: #c084fc; }
.check-amber { color: #fbbf24; }

@media (max-width: 640px) {
  .features-grid {
    grid-template-columns: 1fr;
  }
}
</style>
