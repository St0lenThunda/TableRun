/**
 * @file types.ts
 * @description Domain models and TypeScript contracts for the TableRun Plug-and-Play Sport Pack System.
 *
 * Architecture:
 * The Sport Pack system decouples game-specific rules, vocabulary, icons, and scoring
 * conventions from the core tournament elimination bracket engine.
 *
 * Each sport (Billiards, Darts, Table Tennis, Esports) implements the `SportPack` interface.
 * UI components query terminology and feature flags through the `useSport` manager composable
 * without caring which specific sport is active.
 */

import type { Component } from 'vue';
import type { Player } from '../types/bracket';

/**
 * Grammatical noun singular/plural pairing for dynamic UI interpolation.
 */
export interface TermPair {
  /** Singular form (e.g. "Table", "Rack", "Player", "Dartboard") */
  one: string;
  /** Plural form (e.g. "Tables", "Racks", "Players", "Dartboards") */
  many: string;
}

/**
 * Standard terminology dictionary required from every Sport Pack.
 */
export interface SportVocabulary {
  /** Competitor noun (e.g. "Player" / "Players", "Team" / "Teams") */
  competitor: TermPair;
  /** Venue/station noun (e.g. "Table" / "Tables", "Dartboard" / "Boards", "Court" / "Courts") */
  venue: TermPair;
  /** Scoring unit noun (e.g. "Rack" / "Racks", "Leg" / "Legs", "Game" / "Games", "Set" / "Sets") */
  scoreUnit: TermPair;
  /** Match format target phrasing template (e.g. "Race to {n}", "Best of {n}", "First to {n}") */
  targetPhrase: (target: number) => string;
  /** Label for match assignment (e.g. "Assigned Table", "Assigned Board", "Assigned Court") */
  assignedVenueLabel: string;
}

/**
 * Specific discipline / variant within a sport (e.g. 8-Ball, 9-Ball for Billiards; 501, Cricket for Darts).
 */
export interface SportDiscipline {
  /** Machine-readable identifier (e.g. '8-BALL', '9-BALL', '501', 'CRICKET') */
  id: string;
  /** Human-readable display label (e.g. '8-Ball', '9-Ball', '501 Darts') */
  label: string;
  /** Brief description of the discipline */
  description?: string;
  /** Default target score/racks for this discipline (e.g. 3, 5, 501) */
  defaultTarget: number;
}

/**
 * Rating or handicap system supported by the sport pack (e.g. FargoRate, APA for pool; PPD/MPR for darts).
 */
export interface SportRatingSystem {
  /** Unique system identifier (e.g. 'fargo', 'apa', 'elo') */
  id: string;
  /** Display label (e.g. 'FargoRate', 'APA Skill Level') */
  label: string;
  /** Short abbreviation for badges (e.g. 'FR', 'SL', 'ELO') */
  shortCode: string;
  /** Typical minimum value (e.g. 200 for Fargo, 2 for APA) */
  min?: number;
  /** Typical maximum value (e.g. 850 for Fargo, 7 for APA) */
  max?: number;
}

/**
 * Configurable physical attributes for the sport's venues (e.g. Table size '7ft' | '8ft' | '9ft').
 */
export interface VenueAttributeDefinition {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  defaultValue: string;
}

/**
 * Feature toggles to enable or hide modular UI widgets.
 */
export interface SportFeatures {
  /** Whether the sport uses shot clock referee timers (BCA/WPA billiards) */
  shotClock?: boolean;
  /** Whether handicap race calculations are supported */
  handicap?: boolean;
  /** Whether the sport allocates physical venues/tables */
  venueAllocation?: boolean;
  /** Whether live incremental scoring (rack-by-rack / leg-by-leg) is supported */
  liveScoring?: boolean;
}

/**
 * Branding and presentation metadata for the sport.
 */
export interface SportBrand {
  /** Sub-branded app header title (e.g. "TableRun · Billiards", "TableRun · Darts") */
  title: string;
  /** Short tagline (e.g. "Cue Sports Tournament & Table Director") */
  tagline: string;
  /** Primary accent color class or hex */
  accentColor: string;
  /** Badge / icon text representation (e.g. '8' for pool, '🎯' for darts) */
  badgeText: string;
}

/**
 * The fundamental Plug-and-Play contract for an individual Sport Pack.
 */
export interface SportPack {
  /** Unique sport pack identifier (e.g. 'billiards', 'darts', 'table-tennis', 'esports') */
  id: string;
  /** Sport name (e.g. 'Billiards / Pool', 'Darts', 'Table Tennis') */
  name: string;
  /** Lucide or Vue icon component representing the sport */
  icon?: Component;
  /** Branding configuration */
  brand: SportBrand;
  /** Dictionary of terminology for UI text */
  vocabulary: SportVocabulary;
  /** Supported disciplines/game variants */
  disciplines: SportDiscipline[];
  /** Supported player rating systems */
  ratings: SportRatingSystem[];
  /** Configurable venue/station attributes */
  venueAttributes: VenueAttributeDefinition[];
  /** Feature flags */
  features: SportFeatures;
  /** Default configuration values for new tournaments */
  defaults: {
    disciplineId: string;
    target: number;
    venueCount: number;
    handicapSystemId?: string;
  };
  /** Pre-configured demo player roster */
  demoRoster?: Player[];
}
