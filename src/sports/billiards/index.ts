/**
 * @file index.ts
 * @description Billiards / Cue Sports Sport Pack for TableRun.
 * Implements the standard `SportPack` contract for 8-Ball, 9-Ball, 10-Ball, Straight Pool,
 * and One Pocket, along with FargoRate and APA skill levels.
 */

import type { SportPack } from '../types';
import { DEFAULT_DEMO_PLAYERS } from '../../engine/bracket/demoPlayers';

export const billiardsSportPack: SportPack = {
  id: 'billiards',
  name: 'Billiards / Pool',
  brand: {
    title: 'TableRun · Billiards',
    tagline: 'Cue Sports Tournament & Table Director',
    accentColor: '#10b981', // Emerald green felt
    badgeText: '8',
  },
  vocabulary: {
    competitor: {
      one: 'Player',
      many: 'Players',
    },
    venue: {
      one: 'Table',
      many: 'Tables',
    },
    scoreUnit: {
      one: 'Rack',
      many: 'Racks',
    },
    targetPhrase: (target: number) => `Race to ${target}`,
    assignedVenueLabel: 'Assigned Table',
  },
  disciplines: [
    {
      id: '8-BALL',
      label: '8-Ball',
      description: 'Call-shot rotational or open discipline played with 1-15 object balls.',
      defaultTarget: 3,
    },
    {
      id: '9-BALL',
      label: '9-Ball',
      description: 'Rotation pool where the lowest-numbered ball on the table must be struck first.',
      defaultTarget: 5,
    },
    {
      id: '10-BALL',
      label: '10-Ball',
      description: 'Strict call-shot rotational discipline played with balls 1 through 10.',
      defaultTarget: 5,
    },
    {
      id: 'STRAIGHT_POOL',
      label: 'Straight Pool (14.1 Continuous)',
      description: 'Call-shot scoring discipline where each legally pocketed ball scores 1 point.',
      defaultTarget: 75,
    },
    {
      id: 'ONE_POCKET',
      label: 'One Pocket',
      description: 'Strategic discipline where each competitor scores into a single designated pocket.',
      defaultTarget: 3,
    },
  ],
  ratings: [
    {
      id: 'fargo',
      label: 'FargoRate',
      shortCode: 'FR',
      min: 200,
      max: 850,
    },
    {
      id: 'apa',
      label: 'APA Skill Level',
      shortCode: 'SL',
      min: 2,
      max: 7,
    },
  ],
  venueAttributes: [
    {
      key: 'size',
      label: 'Table Size',
      options: [
        { value: '7ft', label: "7ft Bar Box" },
        { value: '8ft', label: "8ft Pro" },
        { value: '9ft', label: "9ft Tournament Standard" },
      ],
      defaultValue: '9ft',
    },
  ],
  features: {
    shotClock: true,
    handicap: true,
    venueAllocation: true,
    liveScoring: true,
  },
  defaults: {
    disciplineId: '8-BALL',
    target: 3,
    venueCount: 4,
    handicapSystemId: 'fargo',
  },
  demoRoster: DEFAULT_DEMO_PLAYERS,
};
