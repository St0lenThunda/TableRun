import { describe, it, expect } from 'vitest';
import { generateRandomChannelSlug, CUE_ADJECTIVES, CUE_NOUNS, CUE_ACTIONS } from '../channelSlug';

describe('channelSlug Generator', () => {
  it('generates a hyphen-delimited slug with four parts (adjective-noun-action-number)', () => {
    const slug = generateRandomChannelSlug();
    const parts = slug.split('-');

    expect(parts.length).toBe(4);
    expect(CUE_ADJECTIVES).toContain(parts[0]);
    expect(CUE_NOUNS).toContain(parts[1]);
    expect(CUE_ACTIONS).toContain(parts[2]);

    const num = parseInt(parts[3], 10);
    expect(num).toBeGreaterThanOrEqual(10);
    expect(num).toBeLessThan(100);
  });

  it('generates slugs that strictly satisfy the syncCore CHANNEL_ID_PATTERN', () => {
    const CHANNEL_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

    for (let i = 0; i < 50; i++) {
      const slug = generateRandomChannelSlug();
      expect(CHANNEL_ID_PATTERN.test(slug)).toBe(true);
      expect(slug).toBe(slug.toLowerCase()); // Must be 100% lowercase for TV keyboard ease
      expect(slug).not.toContain('_'); // Hyphens only
    }
  });

  it('generates distinct randomized slugs across consecutive calls', () => {
    const slugs = new Set<string>();
    for (let i = 0; i < 20; i++) {
      slugs.add(generateRandomChannelSlug());
    }
    // High probability of all being unique
    expect(slugs.size).toBe(20);
  });
});
