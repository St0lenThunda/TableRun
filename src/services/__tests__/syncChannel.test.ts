import { describe, it, expect, beforeEach } from 'vitest';
import {
  CHAMPS_LEAGUE_DEFAULT_CHANNEL,
  CHAMPS_LEAGUE_SHARED_SECRET,
  getLeagueChannelId,
  setLeagueChannelId,
  getActiveChannelId,
  getChannelSecret,
  setLeagueModeChannelActive,
} from '../syncChannel';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('syncChannel multi-venue #league routing', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    setLeagueModeChannelActive(false);
  });

  it('defaults to CHAMPS_LEAGUE_DEFAULT_CHANNEL when no custom league room is set', () => {
    expect(getLeagueChannelId()).toBe(CHAMPS_LEAGUE_DEFAULT_CHANNEL);
    setLeagueModeChannelActive(true);
    expect(getActiveChannelId()).toBe(CHAMPS_LEAGUE_DEFAULT_CHANNEL);
  });

  it('validates and persists a custom venue league channel and grants shared league write secret', () => {
    const invalid = setLeagueChannelId('ab');
    expect(invalid.ok).toBe(false);

    const res = setLeagueChannelId('  Joes Bar 8Ball  ');
    expect(res.ok).toBe(true);
    expect(res.channelId).toBe('joes-bar-8ball');
    expect(getLeagueChannelId()).toBe('joes-bar-8ball');

    setLeagueModeChannelActive(true);
    expect(getActiveChannelId()).toBe('joes-bar-8ball');
    expect(getChannelSecret('joes-bar-8ball')).toBe(CHAMPS_LEAGUE_SHARED_SECRET);
  });
});
