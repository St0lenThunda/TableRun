/**
 * @file roundFormatting.test.ts
 * @description Unit tests for mobile round label formatting and navigator navigation logic.
 */

import { describe, it, expect } from 'vitest';

/**
 * Mobile round label formatter logic identical to MobileRoundNavigator.vue
 */
function formatRoundLabel(name: string): string {
  return name
    .replace(/Winners\s*Round\s*/i, 'W')
    .replace(/Losers\s*Round\s*/i, 'L')
    .replace(/Round\s*/i, 'R')
    .replace(/Winners\s*/i, 'W ')
    .replace(/Losers\s*/i, 'L ');
}

describe('Mobile Round Navigator Formatting', () => {
  it('condenses standard numerical rounds', () => {
    expect(formatRoundLabel('Round 1')).toBe('R1');
    expect(formatRoundLabel('Round 2')).toBe('R2');
    expect(formatRoundLabel('Round 5')).toBe('R5');
  });

  it('condenses Winners Bracket rounds', () => {
    expect(formatRoundLabel('Winners Round 1')).toBe('W1');
    expect(formatRoundLabel('Winners Round 3')).toBe('W3');
    expect(formatRoundLabel('Winners Finals')).toBe('W Finals');
  });

  it('condenses Losers Bracket rounds', () => {
    expect(formatRoundLabel('Losers Round 1')).toBe('L1');
    expect(formatRoundLabel('Losers Round 4')).toBe('L4');
    expect(formatRoundLabel('Losers Finals')).toBe('L Finals');
  });

  it('preserves custom single elimination names', () => {
    expect(formatRoundLabel('Quarterfinals')).toBe('Quarterfinals');
    expect(formatRoundLabel('Semifinals')).toBe('Semifinals');
    expect(formatRoundLabel('Championship Finals')).toBe('Championship Finals');
  });
});
