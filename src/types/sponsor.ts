/**
 * @file sponsor.ts
 * @description Type definitions for TableRun hyper-local venue sponsorships,
 * advertising asset management, and demonstration showcases.
 */

/**
 * Display zone placement options where a sponsor ad can appear.
 */
export type SponsorZone = 'ALL' | 'TV_HEADER' | 'TV_GRID_CARD' | 'TV_TICKER' | 'PLAYER_PORTAL';

/**
 * Industry category classification for cue-sports sponsors.
 */
export type SponsorCategory =
  | 'CUE_REPAIR'
  | 'CUSTOM_CUES'
  | 'FOOD_DRINK'
  | 'VENUE_SPECIALS'
  | 'TRADES_AUTO'
  | 'COMMUNITY';

/**
 * Represents an individual venue or tournament sponsor asset.
 */
export interface VenueSponsor {
  /** Unique sponsor identifier */
  id: string;
  /** Business or brand title */
  businessName: string;
  /** Punchy slogan or promotional offer */
  tagline: string;
  /** High-level category */
  category: SponsorCategory;
  /** Optional contact phone or text number */
  contactInfo?: string;
  /** Optional promo discount code (e.g. "RUN15") */
  promoCode?: string;
  /** Optional web destination URL */
  targetUrl?: string;
  /** Local Base64 Data URL for logo/image asset (100% offline-compatible) */
  logoDataUrl?: string;
  /** Optional fallback Lucide icon name if no custom image provided */
  presetIcon?: string;
  /** Target display surface placement */
  zone: SponsorZone;
  /** Rotation duration in seconds (defaults to 12s) */
  durationSeconds: number;
  /** Cash contributed to tournament purse as added money ($) */
  addedMoneyContribution?: number;
  /** Active toggle switch */
  isActive: boolean;
  /** Timestamp created */
  createdAt: number;
}
