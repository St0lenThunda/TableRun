/**
 * @file useTvShowcase.ts
 * @description Composable orchestrating rotating ads, venue sponsors, and league highlights
 * for the 4K Bar TV Pairing Screen and Venue Kiosk displays.
 *
 * Provides auto-rotation with configurable dwell timers, pause-on-hover/interaction,
 * and seamless fallback between configured sponsor ads and seasonal league honors.
 */

import { ref, computed, onMounted, onUnmounted, getCurrentInstance } from 'vue';
import { useSponsorStore, PRESET_DEMO_SPONSORS } from '../stores/sponsorStore';
import { useChampsLeagueStore } from '../packages/champs-league/stores/champsLeagueStore';
import type { VenueSponsor } from '../types/sponsor';

/**
 * An individual slide in the TV showcase carousel.
 */
export interface ShowcaseSlide {
  /** Unique slide identifier */
  id: string;
  /** Categorical type */
  type: 'SPONSOR' | 'LEAGUE_AWARD' | 'STANDINGS' | 'TOP_GUN' | 'SHOUTOUT';
  /** Highlight pill badge text */
  badge: string;
  /** Accent color variant for the badge */
  badgeColor: 'cyan' | 'gold' | 'emerald' | 'amber' | 'purple';
  /** Primary showcase headline */
  title: string;
  /** Secondary subtitle or venue presentation text */
  subtitle?: string;
  /** Detailed promotional offer, stats, or achievement metrics */
  description: string;
  /** Optional promo code or tag */
  tag?: string;
  /** Optional contact / CTA hint */
  contactInfo?: string;
  /** Optional link destination */
  targetUrl?: string;
  /** Optional icon name */
  iconName?: string;
  /** Optional sponsor payload for custom logos */
  sponsorData?: VenueSponsor;
  /** Display duration in milliseconds (default: 9000ms) */
  durationMs: number;
  /** Whether this slide should render the live TableRun tournament QR connect matrix */
  showTournamentQr?: boolean;
}

const DEFAULT_SLIDE_DURATION_MS = 6500;
const TICK_INTERVAL_MS = 100;

export interface UseTvShowcaseOptions {
  /** Display context: TV broadcast kiosk or mobile player portal */
  context?: 'TV' | 'PORTAL';
}

export function useTvShowcase(options: UseTvShowcaseOptions = {}) {
  const context = options.context ?? 'TV';
  const sponsorStore = useSponsorStore();
  const champsStore = useChampsLeagueStore();

  const currentIndex = ref<number>(0);
  const isPaused = ref<boolean>(false);
  const progressPercent = ref<number>(0);

  let timerInterval: ReturnType<typeof setInterval> | null = null;
  let elapsedMs = 0;

  /**
   * Constructs an interleaved playlist where League Highlights and Sponsor Ads alternate.
   * This guarantees that patrons see Shooter of the Week and Division Standings immediately
   * rather than waiting through a queue of all sponsor ads first.
   */
  const slides = computed<ShowcaseSlide[]>(() => {
    const list: ShowcaseSlide[] = [];

    // --- A. LEAGUE HIGHLIGHTS LIST ---
    const highlightSlides: ShowcaseSlide[] = [];

    // 1. Shooter of the Week Certificate
    const awards = champsStore.seasonStats?.awards;
    if (awards?.shooterOfTheWeek) {
      highlightSlides.push({
        id: 'league-shooter-of-week',
        type: 'LEAGUE_AWARD',
        badge: 'LEAGUE HIGHLIGHT · SHOOTER OF THE WEEK',
        badgeColor: 'gold',
        title: awards.shooterOfTheWeek.recipients.join(' & '),
        subtitle: `${champsStore.seasonStats.leagueTitle} · ${awards.shooterOfTheWeek.weekLabel}`,
        description: `${awards.shooterOfTheWeek.points} Pts Scored · ${awards.shooterOfTheWeek.gamesPlayed} Games Played · ${awards.shooterOfTheWeek.percentage}% Win Rate`,
        tag: '👑 MVP',
        iconName: 'Crown',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      });
    }

    // 2. Division Standings Spotlight
    const standings = champsStore.seasonStats?.standings;
    if (standings && standings.length >= 2) {
      const leader = standings[0];
      const runnerUp = standings[1];
      highlightSlides.push({
        id: 'league-standings-spotlight',
        type: 'STANDINGS',
        badge: 'LEAGUE HIGHLIGHT · STANDINGS',
        badgeColor: 'emerald',
        title: `1st: ${leader.teamName} (${leader.roundPoints} Pts)`,
        subtitle: `${champsStore.seasonStats.seasonName} · Week ${champsStore.seasonStats.currentWeek}`,
        description: `2nd: ${runnerUp.teamName} (${runnerUp.roundPoints} Pts) · ${standings.length} Teams Competing`,
        tag: '🏆 Leaders',
        iconName: 'Trophy',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      });
    }

    // 3. Top Gun MVP Leaderboard
    const topShooters = champsStore.seasonStats?.topShooters;
    if (topShooters && topShooters.length > 0) {
      const topGun = topShooters[0];
      const losses = topGun.totalGamesPlayed - topGun.totalWins;
      highlightSlides.push({
        id: 'league-top-gun',
        type: 'TOP_GUN',
        badge: 'LEAGUE HIGHLIGHT · TOP GUN MVP',
        badgeColor: 'gold',
        title: `${topGun.playerName} (${topGun.teamName})`,
        subtitle: 'Highest Points Per Game (PPG) Average',
        description: `${topGun.pointsPerGame.toFixed(2)} PPG · ${topGun.winPercentage.toFixed(1)}% Win Rate (${topGun.totalWins}-${losses})`,
        tag: '⚡ 8-Ball Ace',
        iconName: 'Target',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      });
    }

    // 4. Super Sub of the Week
    if (awards?.superSub) {
      highlightSlides.push({
        id: 'league-super-sub',
        type: 'LEAGUE_AWARD',
        badge: 'LEAGUE HIGHLIGHT · SUPER SUB',
        badgeColor: 'gold',
        title: `${awards.superSub.playerName} (${awards.superSub.teamName})`,
        subtitle: 'Top Scoring Substitute Player',
        description: `${awards.superSub.winPct}% Win Rate · ${awards.superSub.gamesPlayed} Games Played as Roster Sub`,
        tag: '⭐ Super Sub',
        iconName: 'Trophy',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      });
    }

    // 5. Feat King Spotlight
    if (awards?.featKing) {
      highlightSlides.push({
        id: 'league-feat-king',
        type: 'LEAGUE_AWARD',
        badge: 'LEAGUE HIGHLIGHT · FEAT KING',
        badgeColor: 'purple',
        title: `${awards.featKing.playerName} (${awards.featKing.teamName})`,
        subtitle: 'Most Special Racks (8OB & Skunks)',
        description: awards.featKing.detail,
        tag: '⚡ 3 Feats',
        iconName: 'Zap',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      });
    }

    // --- B. CONFIGURED SPONSOR ADS LIST ---
    const sponsorSlides: ShowcaseSlide[] = [];
    const activeAds = sponsorStore.activeSponsors.length > 0
      ? sponsorStore.activeSponsors
      : PRESET_DEMO_SPONSORS;

    activeAds.forEach((sponsor, idx) => {
      sponsorSlides.push({
        id: `sponsor-${sponsor.businessName}-${idx}`,
        type: 'SPONSOR',
        badge: sponsor.category === 'VENUE_SPECIALS' ? 'VENUE SPECIAL' : 'OFFICIAL SPONSOR',
        badgeColor: sponsor.category === 'FOOD_DRINK' ? 'amber' : 'cyan',
        title: sponsor.businessName,
        subtitle: sponsor.tagline,
        description: sponsor.promoCode
          ? `Mention promo code "${sponsor.promoCode}" · ${sponsor.contactInfo || 'Ask staff'}`
          : sponsor.contactInfo || 'Official Cue-Sports Partner',
        tag: sponsor.promoCode,
        contactInfo: sponsor.contactInfo,
        targetUrl: sponsor.targetUrl,
        iconName: sponsor.presetIcon || 'Sparkles',
        sponsorData: sponsor as VenueSponsor,
        durationMs: (sponsor.durationSeconds || 7) * 1000,
      });
    });

    // --- C. INTERLEAVE HIGHLIGHTS & SPONSORS ---
    // Start with League Highlight (Shooter of the Week), then alternate with Sponsor Ad
    const maxLen = Math.max(highlightSlides.length, sponsorSlides.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < highlightSlides.length) {
        list.push(highlightSlides[i]);
      }
      if (i < sponsorSlides.length) {
        list.push(sponsorSlides[i]);
      }
    }

    // --- D. VENUE SHOUT-OUT / TIPS ---
    if (context === 'PORTAL') {
      list.push({
        id: 'shoutout-table-alerts',
        type: 'SHOUTOUT',
        badge: 'PLAYER TIP',
        badgeColor: 'purple',
        title: 'Haptic Table Call Alerts',
        subtitle: 'Keep this browser tab open on your phone',
        description: 'Your phone will buzz with continuous haptic vibrations the second your match is assigned to an open table.',
        tag: '⚡ Live Alerts',
        iconName: 'Megaphone',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      });
    } else {
      list.push({
        id: 'shoutout-player-portal',
        type: 'SHOUTOUT',
        badge: '⚡ OFFICIAL PLATFORM · TABLERUN',
        badgeColor: 'cyan',
        title: "Connect Your Phone to Tonight's Tournament",
        subtitle: 'Scan the live QR code on screen · Powered by TableRun',
        description: 'Follow live bracket scores, table calls, and on-deck queues in real time from your seat without downloading any app.',
        tag: '📱 100% App-Free PWA',
        iconName: 'Megaphone',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
        showTournamentQr: true,
      });
    }

    return list;
  });

  const activeSlide = computed<ShowcaseSlide>(() => {
    if (slides.value.length === 0) {
      return {
        id: 'fallback-welcome',
        type: 'SHOUTOUT',
        badge: 'TABLERUN KIOSK',
        badgeColor: 'cyan',
        title: 'TableRun Tournament Scoreboard',
        subtitle: 'Connect your screen using the 6-digit code',
        description: 'Real-time cue-sports tournament management.',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      };
    }
    const safeIdx = currentIndex.value % slides.value.length;
    return slides.value[safeIdx];
  });

  function nextSlide(): void {
    if (slides.value.length === 0) return;
    currentIndex.value = (currentIndex.value + 1) % slides.value.length;
    elapsedMs = 0;
    progressPercent.value = 0;
  }

  function prevSlide(): void {
    if (slides.value.length === 0) return;
    currentIndex.value = (currentIndex.value - 1 + slides.value.length) % slides.value.length;
    elapsedMs = 0;
    progressPercent.value = 0;
  }

  function goToSlide(index: number): void {
    if (index >= 0 && index < slides.value.length) {
      currentIndex.value = index;
      elapsedMs = 0;
      progressPercent.value = 0;
    }
  }

  function togglePlayPause(): void {
    isPaused.value = !isPaused.value;
  }

  function pauseRotation(): void {
    isPaused.value = true;
  }

  function resumeRotation(): void {
    isPaused.value = false;
  }

  function startTimer(): void {
    stopTimer();
    elapsedMs = 0;
    progressPercent.value = 0;

    timerInterval = setInterval(() => {
      if (isPaused.value || slides.value.length <= 1) return;

      const duration = activeSlide.value.durationMs || DEFAULT_SLIDE_DURATION_MS;
      elapsedMs += TICK_INTERVAL_MS;
      progressPercent.value = Math.min(100, (elapsedMs / duration) * 100);

      if (elapsedMs >= duration) {
        nextSlide();
      }
    }, TICK_INTERVAL_MS);
  }

  function stopTimer(): void {
    if (timerInterval !== null) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  if (getCurrentInstance()) {
    onMounted(() => {
      sponsorStore.init();
      startTimer();
    });

    onUnmounted(() => {
      stopTimer();
    });
  } else {
    // Direct composable execution (e.g. tests or worker)
    sponsorStore.init();
    startTimer();
  }

  return {
    slides,
    activeSlide,
    currentIndex,
    isPaused,
    progressPercent,
    nextSlide,
    prevSlide,
    goToSlide,
    togglePlayPause,
    pauseRotation,
    resumeRotation,
    startTimer,
    stopTimer,
  };
}
