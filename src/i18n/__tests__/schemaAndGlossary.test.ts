/**
 * @file schemaAndGlossary.test.ts
 * @description Verifies 100% key and interpolation parity between `en.json` and `es.json`,
 * required cue-sports `glossary.*` entries, compile-time key rejection, `formatDisciplineLabel`,
 * and `LanguageSelector.vue` accessibility & 44px touch-target compliance.
 */

import { describe, it, expect, afterEach } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createPinia } from 'pinia';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import en from '../../locales/en.json';
import es from '../../locales/es.json';
import {
  SCHEMA_PARITY_OK,
  IS_I18N_SCHEMA_VERIFIED,
  formatDisciplineLabel,
  i18n,
  syncI18nLocale,
  t,
} from '../index';
import LanguageSelector from '../../components/common/LanguageSelector.vue';

function collectLeafEntries(obj: Record<string, unknown>, prefix = ''): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [key, val] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      for (const [nestedPath, nestedVal] of collectLeafEntries(val as Record<string, unknown>, path)) {
        entries.set(nestedPath, nestedVal);
      }
    } else {
      entries.set(path, String(val));
    }
  }
  return entries;
}

function extractPlaceholders(template: string): string[] {
  const matches = template.match(/\{([a-zA-Z0-9_]+)\}/g) ?? [];
  return [...new Set(matches)].sort();
}

describe('i18n MessageSchema & Cue-Sports Glossary', () => {
  afterEach(() => {
    syncI18nLocale('en');
  });

  it('verifies compile-time bidirectional schema parity and identical leaf key paths', () => {
    expect(SCHEMA_PARITY_OK).toBe(true);
    expect(IS_I18N_SCHEMA_VERIFIED).toBe(true);

    const enLeaves = collectLeafEntries(en as unknown as Record<string, unknown>);
    const esLeaves = collectLeafEntries(es as unknown as Record<string, unknown>);

    expect([...enLeaves.keys()].sort()).toEqual([...esLeaves.keys()].sort());

    for (const [keyPath, enText] of enLeaves.entries()) {
      const esText = esLeaves.get(keyPath);
      expect(enText.trim().length, `Empty en.json value for ${keyPath}`).toBeGreaterThan(0);
      expect(esText?.trim().length ?? 0, `Empty es.json value for ${keyPath}`).toBeGreaterThan(0);
      expect(
        extractPlaceholders(enText),
        `Interpolation placeholder mismatch for ${keyPath}`,
      ).toEqual(extractPlaceholders(esText ?? ''));
    }
  });

  it('contains all 11 canonical cue-sports glossary entries in English and Spanish', () => {
    expect(en.glossary).toEqual({
      eightBall: '8-Ball',
      nineBall: '9-Ball',
      tenBall: '10-Ball',
      pushOut: 'Push-Out',
      safety: 'Safety',
      calcutta: 'Calcutta',
      rack: 'Rack',
      racks: 'Racks',
      hillHill: 'Hill-Hill',
      ballInHand: 'Ball-in-Hand',
      breakAndRun: 'Break & Run',
    });

    expect(es.glossary).toEqual({
      eightBall: 'Bola 8',
      nineBall: 'Bola 9',
      tenBall: 'Bola 10',
      pushOut: 'Push-Out',
      safety: 'Defensa',
      calcutta: 'Calcutta',
      rack: 'Rack',
      racks: 'Racks',
      hillHill: 'Hill-Hill (Al Límite)',
      ballInHand: 'Bola en Mano',
      breakAndRun: 'Saque y Corrida',
    });
  });

  it('rejects invalid translation keys at compile time via MessageSchema', () => {
    function assertInvalidKeyFailsTypecheck(): string {
      // @ts-expect-error - Invalid translation key must be rejected by MessageSchema
      return t('nonexistent.invalidKey');
    }
    expect(typeof assertInvalidKeyFailsTypecheck).toBe('function');
  });

  it('formats discipline codes through the shared glossary in both en and es', () => {
    syncI18nLocale('en');
    expect(formatDisciplineLabel('8-BALL')).toBe('8-Ball');
    expect(formatDisciplineLabel('9-BALL')).toBe('9-Ball');
    expect(formatDisciplineLabel('10-BALL')).toBe('10-Ball');
    expect(formatDisciplineLabel('STRAIGHT_POOL')).toBe('14.1 Straight Pool');
    expect(formatDisciplineLabel('ONE_POCKET')).toBe('One Pocket');
    expect(formatDisciplineLabel('CUSTOM')).toBe('CUSTOM');

    syncI18nLocale('es');
    expect(formatDisciplineLabel('8-BALL')).toBe('Bola 8');
    expect(formatDisciplineLabel('9-BALL')).toBe('Bola 9');
    expect(formatDisciplineLabel('10-BALL')).toBe('Bola 10');
    expect(formatDisciplineLabel('STRAIGHT_POOL')).toBe('14.1 Pool Continuo');
    expect(formatDisciplineLabel('ONE_POCKET')).toBe('One Pocket (Una Tronera)');
    expect(i18n.global.t('glossary.breakAndRun')).toBe('Saque y Corrida');
  });

  it('renders LanguageSelector.vue cleanly with role="group", aria-pressed, and >=44x44px hit targets', async () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/components/common/LanguageSelector.vue'),
      'utf-8',
    );
    expect(source.split('\n').length).toBeLessThan(90);
    expect(source).toContain('min-width: 44px');
    expect(source).toContain('min-height: 44px');

    const app = createSSRApp({
      render: () => h(LanguageSelector, { scope: 'device', compact: false }),
    });
    app.use(createPinia());
    app.use(i18n);

    const html = await renderToString(app);
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('EN');
    expect(html).toContain('ES');
  });
});
