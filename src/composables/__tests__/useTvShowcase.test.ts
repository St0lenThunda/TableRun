/**
 * @file useTvShowcase.test.ts
 * @description Unit tests for 4K Bar TV rotating showcase carousel logic, timer ticks,
 * playlist construction, and pause/resume mechanics.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useTvShowcase } from '../useTvShowcase';
import { useSponsorStore } from '../../stores/sponsorStore';

describe('useTvShowcase Composable', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('populates slides with configured sponsors, league awards, and venue shout-outs starting with League Honors', () => {
    const { slides, activeSlide } = useTvShowcase();

    expect(slides.value.length).toBeGreaterThanOrEqual(4);

    // Verify slide types contain awards, standings, sponsors, and shoutouts
    const types = slides.value.map((s) => s.type);
    expect(types).toContain('LEAGUE_AWARD');
    expect(types).toContain('SPONSOR');
    expect(types).toContain('STANDINGS');
    expect(types).toContain('SHOUTOUT');

    // Slide 0 MUST be the League Highlight (Shooter of the Week) so patrons see it immediately
    expect(slides.value[0].id).toBe('league-shooter-of-week');
    expect(slides.value[0].type).toBe('LEAGUE_AWARD');
    expect(slides.value[0].badge).toContain('LEAGUE HIGHLIGHT');
    expect(activeSlide.value.id).toBe('league-shooter-of-week');

    // Slide 1 MUST be a Sponsor ad (interleaved rotation)
    expect(slides.value[1].type).toBe('SPONSOR');

    // Slide 2 MUST be Division Standings
    expect(slides.value[2].type).toBe('STANDINGS');
  });

  it('cycles through slides using nextSlide and prevSlide', () => {
    const { activeSlide, currentIndex, nextSlide, prevSlide } = useTvShowcase();

    expect(currentIndex.value).toBe(0);
    const firstTitle = activeSlide.value.title;

    nextSlide();
    expect(currentIndex.value).toBe(1);
    expect(activeSlide.value.title).not.toBe(firstTitle);

    prevSlide();
    expect(currentIndex.value).toBe(0);
    expect(activeSlide.value.title).toBe(firstTitle);
  });

  it('jumps to a specific slide using goToSlide', () => {
    const { currentIndex, goToSlide } = useTvShowcase();

    goToSlide(2);
    expect(currentIndex.value).toBe(2);

    // Out of bounds check does not change index
    goToSlide(999);
    expect(currentIndex.value).toBe(2);
  });

  it('toggles pause state on demand', () => {
    const { isPaused, togglePlayPause, pauseRotation, resumeRotation } = useTvShowcase();

    expect(isPaused.value).toBe(false);

    pauseRotation();
    expect(isPaused.value).toBe(true);

    resumeRotation();
    expect(isPaused.value).toBe(false);

    togglePlayPause();
    expect(isPaused.value).toBe(true);
  });

  it('advances slides and tracks progress percent with fake timers', () => {
    const { currentIndex, progressPercent, activeSlide, isPaused } = useTvShowcase();

    expect(currentIndex.value).toBe(0);
    expect(progressPercent.value).toBe(0);

    const slideDuration = activeSlide.value.durationMs; // e.g. 12,000ms

    // Advance halfway through the slide
    vi.advanceTimersByTime(Math.floor(slideDuration / 2));
    expect(progressPercent.value).toBeGreaterThan(40);
    expect(currentIndex.value).toBe(0);

    // Advance remaining time so slide duration expires
    vi.advanceTimersByTime(Math.ceil(slideDuration / 2) + 200);
    expect(currentIndex.value).toBe(1);
    expect(progressPercent.value).toBeLessThan(15);

    // When paused, timer does not advance slide
    isPaused.value = true;
    const initialPercent = progressPercent.value;
    vi.advanceTimersByTime(20000);
    expect(currentIndex.value).toBe(1);
    expect(progressPercent.value).toBe(initialPercent);
  });

  it('incorporates custom active sponsors when added to sponsor store', () => {
    const sponsorStore = useSponsorStore();
    sponsorStore.addSponsor({
      businessName: 'The Brass Cue Lounge',
      tagline: 'Craft Beer & 9-Foot Diamond Tables',
      category: 'FOOD_DRINK',
      promoCode: 'RUNOUT',
      contactInfo: '123 Main St · Call (555) 867-5309',
      zone: 'ALL',
      isActive: true,
      durationSeconds: 8,
    });

    const { slides } = useTvShowcase();

    const customSlide = slides.value.find((s) => s.title === 'The Brass Cue Lounge');
    expect(customSlide).toBeDefined();
    expect(customSlide?.tag).toBe('RUNOUT');
    expect(customSlide?.badgeColor).toBe('amber');
    expect(customSlide?.durationMs).toBe(8000);
  });

  it('supports PORTAL context with tailored player tips and sponsorData attachments', () => {
    const { slides } = useTvShowcase({ context: 'PORTAL' });

    // Verify PORTAL context has Haptic Table Call Alerts tip
    const tipSlide = slides.value.find((s) => s.id === 'shoutout-table-alerts');
    expect(tipSlide).toBeDefined();
    expect(tipSlide?.badge).toBe('PLAYER TIP');
    expect(tipSlide?.badgeColor).toBe('purple');
    expect(tipSlide?.title).toContain('Haptic Table Call Alerts');

    // Verify sponsor slides include sponsorData and targetUrl
    const sponsorSlide = slides.value.find((s) => s.type === 'SPONSOR');
    expect(sponsorSlide?.sponsorData).toBeDefined();
    expect(sponsorSlide?.targetUrl).toBeTruthy();
  });

  it('includes TableRun official tournament QR connect slide on TV context', () => {
    const { slides } = useTvShowcase({ context: 'TV' });

    const qrSlide = slides.value.find((s) => s.id === 'shoutout-player-portal');
    expect(qrSlide).toBeDefined();
    expect(qrSlide?.showTournamentQr).toBe(true);
    expect(qrSlide?.badge).toContain('TABLERUN');
    expect(qrSlide?.title).toContain("Tonight's Tournament");
  });
});

