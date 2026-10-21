/**
 * @file registry.test.ts
 * @description Unit tests for the TableRun Sport Pack Plugin Registry and useSport composable.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import {
  getSport,
  getDefaultSport,
  listSports,
  registerSport,
  DEFAULT_SPORT_ID,
  useSport,
  type SportPack,
} from '../index';

describe('Sport Pack Registry & Composable', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  describe('Registry Operations', () => {
    it('initializes with default Billiards sport pack', () => {
      const defaultSport = getDefaultSport();
      expect(defaultSport).toBeDefined();
      expect(defaultSport.id).toBe(DEFAULT_SPORT_ID);
      expect(defaultSport.name).toBe('Billiards / Pool');
      expect(defaultSport.vocabulary.venue.one).toBe('Table');
      expect(defaultSport.vocabulary.venue.many).toBe('Tables');
      expect(defaultSport.vocabulary.scoreUnit.one).toBe('Rack');
    });

    it('gracefully falls back to default sport for undefined or unknown sport IDs', () => {
      const unknownSport = getSport('curling_not_found');
      expect(unknownSport.id).toBe(DEFAULT_SPORT_ID);

      const nullSport = getSport(null);
      expect(nullSport.id).toBe(DEFAULT_SPORT_ID);
    });

    it('registers and retrieves a new plug-and-play sport pack', () => {
      const testDartsPack: SportPack = {
        id: 'test_darts',
        name: 'Darts Open',
        brand: {
          title: 'TableRun · Darts',
          tagline: 'Dartboard & Match Director',
          accentColor: '#ef4444',
          badgeText: '🎯',
        },
        vocabulary: {
          competitor: { one: 'Player', many: 'Players' },
          venue: { one: 'Dartboard', many: 'Dartboards' },
          scoreUnit: { one: 'Leg', many: 'Legs' },
          targetPhrase: (target: number) => `First to ${target} Legs`,
          assignedVenueLabel: 'Assigned Board',
        },
        disciplines: [
          { id: '501', label: '501 Double-Out', defaultTarget: 3 },
          { id: 'cricket', label: 'Cricket', defaultTarget: 3 },
        ],
        ratings: [{ id: 'ppd', label: 'Points Per Dart', shortCode: 'PPD' }],
        venueAttributes: [],
        features: {
          shotClock: false,
          venueAllocation: true,
          liveScoring: true,
        },
        defaults: {
          disciplineId: '501',
          target: 3,
          venueCount: 2,
        },
      };

      registerSport(testDartsPack);

      const retrieved = getSport('test_darts');
      expect(retrieved.id).toBe('test_darts');
      expect(retrieved.name).toBe('Darts Open');
      expect(retrieved.vocabulary.venue.one).toBe('Dartboard');
      expect(retrieved.vocabulary.scoreUnit.one).toBe('Leg');

      const all = listSports();
      expect(all.some((s) => s.id === 'test_darts')).toBe(true);
    });
  });

  describe('useSport Composable', () => {
    it('resolves singular and plural terminology correctly for active sport', () => {
      const { term, targetPhrase, assignedVenueLabel, feature, brand } = useSport();

      // Terminology
      expect(term('venue', 1)).toBe('Table');
      expect(term('venue', 4)).toBe('Tables');
      expect(term('scoreUnit', 1)).toBe('Rack');
      expect(term('scoreUnit', 5)).toBe('Racks');
      expect(term('competitor', 1)).toBe('Player');
      expect(term('competitor', 16)).toBe('Players');

      // Target Phrasing
      expect(targetPhrase(3)).toBe('Race to 3');
      expect(targetPhrase(7)).toBe('Race to 7');

      // Assigned label
      expect(assignedVenueLabel.value).toBe('Assigned Table');

      // Features
      expect(feature('shotClock')).toBe(true);
      expect(feature('venueAllocation')).toBe(true);

      // Brand
      expect(brand.value.title).toBe('TableRun · Billiards');
      expect(brand.value.badgeText).toBe('8');
    });
  });
});
