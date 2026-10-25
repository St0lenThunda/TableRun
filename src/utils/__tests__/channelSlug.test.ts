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

  it('validates slugs with CUE_SLUG_PATTERN and upgrades legacy non-slug IDs', async () => {
    const map = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
      clear: () => map.clear(),
      length: 0,
      key: () => null,
    };
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      configurable: true,
      writable: true,
    });

    const { CUE_SLUG_PATTERN, getOwnChannelId, regenerateOwnChannelId } = await import(
      '../../services/syncChannel'
    );

    const testSlug = generateRandomChannelSlug();
    expect(CUE_SLUG_PATTERN.test(testSlug)).toBe(true);

    // Legacy random base64 string must NOT match CUE_SLUG_PATTERN
    expect(CUE_SLUG_PATTERN.test('UoifdZWoNuayf2VFfb4Xug')).toBe(false);

    // If localStorage contains a legacy base64 hash, getOwnChannelId must upgrade to a slug
    localStorage.setItem('tablerun_channel_id', 'UoifdZWoNuayf2VFfb4Xug');
    const upgraded = getOwnChannelId();
    expect(CUE_SLUG_PATTERN.test(upgraded)).toBe(true);
    expect(upgraded).not.toBe('UoifdZWoNuayf2VFfb4Xug');

    // regenerateOwnChannelId must produce a fresh valid cue slug
    const fresh = regenerateOwnChannelId();
    expect(CUE_SLUG_PATTERN.test(fresh)).toBe(true);
  });
});
