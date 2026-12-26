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
import { useLeagueStore } from '../stores/leagueStore';
import { useAppI18n } from '../i18n';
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
  /** Display duration in milliseconds (default: 6500ms) */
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

/**
 * Composable driving the localized 3D showcase marquee for Bar TVs and the Player Portal.
 *
 * @param options - Display context configuration (`'TV'` or `'PORTAL'`)
 * @returns Reactive showcase slides, active slide state, progress percentage, and controls
 */
export function useTvShowcase(options: UseTvShowcaseOptions = {}) {
  const context = options.context ?? 'TV';
  const sponsorStore = useSponsorStore();
  const champsStore = useLeagueStore();
  const { t } = useAppI18n();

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
        badge: t('display.showcaseShooterBadge'),
        badgeColor: 'gold',
        title: awards.shooterOfTheWeek.recipients.join(' & '),
        subtitle: t('display.showcaseShooterSub', {
          league: champsStore.seasonStats.leagueTitle,
          week: awards.shooterOfTheWeek.weekLabel,
        }),
        description: t('display.showcaseShooterDesc', {
          points: awards.shooterOfTheWeek.points,
          games: awards.shooterOfTheWeek.gamesPlayed,
          pct: awards.shooterOfTheWeek.percentage,
        }),
        tag: t('display.showcaseShooterTag'),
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
        badge: t('display.showcaseStandingsBadge'),
        badgeColor: 'emerald',
        title: t('display.showcaseStandingsTitle', {
          team: leader.teamName,
          points: leader.roundPoints,
        }),
        subtitle: t('display.showcaseStandingsSub', {
          season: champsStore.seasonStats.seasonName,
          week: champsStore.seasonStats.currentWeek,
        }),
        description: t('display.showcaseStandingsDesc', {
          team: runnerUp.teamName,
          points: runnerUp.roundPoints,
          count: standings.length,
        }),
        tag: t('display.showcaseStandingsTag'),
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
        badge: t('display.showcaseTopGunBadge'),
        badgeColor: 'gold',
        title: t('display.showcaseTopGunTitle', {
          player: topGun.playerName,
          team: topGun.teamName,
        }),
        subtitle: t('display.showcaseTopGunSub'),
        description: t('display.showcaseTopGunDesc', {
          ppg: topGun.pointsPerGame.toFixed(2),
          pct: topGun.winPercentage.toFixed(1),
          wins: topGun.totalWins,
          losses,
        }),
        tag: t('display.showcaseTopGunTag'),
        iconName: 'Target',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      });
    }

    // 4. Super Sub of the Week
    if (awards?.superSub) {
      highlightSlides.push({
        id: 'league-super-sub',
        type: 'LEAGUE_AWARD',
        badge: t('display.showcaseSuperSubBadge'),
        badgeColor: 'gold',
        title: t('display.showcaseSuperSubTitle', {
          player: awards.superSub.playerName,
          team: awards.superSub.teamName,
        }),
        subtitle: t('display.showcaseSuperSubSub'),
        description: t('display.showcaseSuperSubDesc', {
          pct: awards.superSub.winPct,
          games: awards.superSub.gamesPlayed,
        }),
        tag: t('display.showcaseSuperSubTag'),
        iconName: 'Trophy',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      });
    }

    // 5. Feat King Spotlight
    if (awards?.featKing) {
      highlightSlides.push({
        id: 'league-feat-king',
        type: 'LEAGUE_AWARD',
        badge: t('display.showcaseFeatKingBadge'),
        badgeColor: 'purple',
        title: t('display.showcaseFeatKingTitle', {
          player: awards.featKing.playerName,
          team: awards.featKing.teamName,
        }),
        subtitle: t('display.showcaseFeatKingSub'),
        description: awards.featKing.detail,
        tag: t('display.showcaseFeatKingTag'),
        iconName: 'Zap',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      });
    }

    // --- B. CONFIGURED SPONSOR ADS LIST ---
    const sponsorSlides: ShowcaseSlide[] = [];
    const activeAds =
      sponsorStore.activeSponsors.length > 0 ? sponsorStore.activeSponsors : PRESET_DEMO_SPONSORS;

    activeAds.forEach((sponsor, idx) => {
      sponsorSlides.push({
        id: `sponsor-${sponsor.businessName}-${idx}`,
        type: 'SPONSOR',
        badge:
          sponsor.category === 'VENUE_SPECIALS'
            ? t('display.showcaseVenueSpecialBadge')
            : t('display.showcaseOfficialSponsorBadge'),
        badgeColor: sponsor.category === 'FOOD_DRINK' ? 'amber' : 'cyan',
        title: sponsor.businessName,
        subtitle: sponsor.tagline,
        description: sponsor.promoCode
          ? t('display.showcaseSponsorPromoDesc', {
              code: sponsor.promoCode,
              contact: sponsor.contactInfo || t('display.showcaseAskStaff'),
            })
          : sponsor.contactInfo || t('display.showcasePartnerFallback'),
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
        badge: t('display.showcasePortalTipBadge'),
        badgeColor: 'purple',
        title: t('display.showcasePortalTipTitle'),
        subtitle: t('display.showcasePortalTipSub'),
        description: t('display.showcasePortalTipDesc'),
        tag: t('display.showcasePortalTipTag'),
        iconName: 'Megaphone',
        durationMs: DEFAULT_SLIDE_DURATION_MS,
      });
    } else {
      list.push({
        id: 'shoutout-player-portal',
        type: 'SHOUTOUT',
        badge: t('display.showcaseTvPlatformBadge'),
        badgeColor: 'cyan',
        title: t('display.showcaseTvPlatformTitle'),
        subtitle: t('display.showcaseTvPlatformSub'),
        description: t('display.showcaseTvPlatformDesc'),
        tag: t('display.showcaseTvPlatformTag'),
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
        badge: t('display.showcaseFallbackBadge'),
        badgeColor: 'cyan',
        title: t('display.showcaseFallbackTitle'),
        subtitle: t('display.showcaseFallbackSub'),
        description: t('display.showcaseFallbackDesc'),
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
