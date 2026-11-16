/**
 * ⚡ ASTP • Another Stolen Thunda Product
 * File: src/components/swarm/__tests__/swarmTouchErgonomics.test.ts
 * Description: Automated touch ergonomics auditor verifying WCAG 2.5.5 (>= 44x44px hit targets)
 * across all Swarm UI stylesheet files.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Parses CSS content and extracts dimensions for a specific selector.
 */
function extractSelectorDimensions(cssContent: string, selector: string): {
  minWidth: number | null;
  minHeight: number | null;
  width: number | null;
  height: number | null;
} {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`${escaped}\\s*\\{([^}]+)\\}`, 'm');
  const match = cssContent.match(regex);

  if (!match) {
    return { minWidth: null, minHeight: null, width: null, height: null };
  }

  const block = match[1];
  const parseVal = (prop: string): number | null => {
    const propMatch = block.match(new RegExp(`${prop}:\\s*(\\d+)px`));
    return propMatch ? parseInt(propMatch[1], 10) : null;
  };

  return {
    minWidth: parseVal('min-width'),
    minHeight: parseVal('min-height'),
    width: parseVal('width'),
    height: parseVal('height'),
  };
}

describe('Poolside Touch Ergonomics Audit (WCAG 2.5.5 >= 44x44px Target Standard)', () => {
  const swarmDir = path.resolve(__dirname, '..');

  it('verifies SwarmStatsInspector CSS interactive targets meet >= 44x44px minimums', () => {
    const cssPath = path.join(swarmDir, 'swarmStatsInspector.css');
    expect(fs.existsSync(cssPath)).toBe(true);
    const css = fs.readFileSync(cssPath, 'utf-8');

    // Close button
    const closeBtn = extractSelectorDimensions(css, '.inspector-close-btn');
    const closeEffectiveW = closeBtn.minWidth ?? closeBtn.width;
    const closeEffectiveH = closeBtn.minHeight ?? closeBtn.height;
    expect(closeEffectiveW).toBeGreaterThanOrEqual(44);
    expect(closeEffectiveH).toBeGreaterThanOrEqual(44);

    // Segmented tab buttons
    const tabBtn = extractSelectorDimensions(css, '.inspector-tab-btn');
    const tabEffectiveW = tabBtn.minWidth ?? tabBtn.width;
    const tabEffectiveH = tabBtn.minHeight ?? tabBtn.height;
    expect(tabEffectiveW).toBeGreaterThanOrEqual(44);
    expect(tabEffectiveH).toBeGreaterThanOrEqual(44);

    // Monte Carlo trigger buttons
    const mcBtn = extractSelectorDimensions(css, '.mc-run-btn');
    const mcEffectiveW = mcBtn.minWidth ?? mcBtn.width;
    const mcEffectiveH = mcBtn.minHeight ?? mcBtn.height;
    expect(mcEffectiveW).toBeGreaterThanOrEqual(44);
    expect(mcEffectiveH).toBeGreaterThanOrEqual(44);
  });

  it('verifies SwarmControlDeck CSS interactive targets meet >= 44x44px minimums', () => {
    const cssPath = path.join(swarmDir, 'swarmControlDeck.css');
    expect(fs.existsSync(cssPath)).toBe(true);
    const css = fs.readFileSync(cssPath, 'utf-8');

    // Control deck buttons (play, pause, step, reset)
    const deckBtn = extractSelectorDimensions(css, '.deck-btn');
    const deckEffectiveW = deckBtn.minWidth ?? deckBtn.width;
    const deckEffectiveH = deckBtn.minHeight ?? deckBtn.height;
    expect(deckEffectiveW).toBeGreaterThanOrEqual(44);
    expect(deckEffectiveH).toBeGreaterThanOrEqual(44);

    // Speed multiplier chips
    const speedChip = extractSelectorDimensions(css, '.deck-speed-chip');
    const chipEffectiveW = speedChip.minWidth ?? speedChip.width;
    const chipEffectiveH = speedChip.minHeight ?? speedChip.height;
    expect(chipEffectiveW).toBeGreaterThanOrEqual(44);
    expect(chipEffectiveH).toBeGreaterThanOrEqual(44);
  });

  it('verifies SwarmFloorVisualizer CSS interactive targets meet >= 44x44px minimums', () => {
    const cssPath = path.join(swarmDir, 'swarmFloorVisualizer.css');
    expect(fs.existsSync(cssPath)).toBe(true);
    const css = fs.readFileSync(cssPath, 'utf-8');

    // Table inspection target button
    const inspectBtn = extractSelectorDimensions(css, '.btn-inspect-table');
    const inspectEffectiveW = inspectBtn.minWidth ?? inspectBtn.width;
    const inspectEffectiveH = inspectBtn.minHeight ?? inspectBtn.height;
    expect(inspectEffectiveW).toBeGreaterThanOrEqual(44);
    expect(inspectEffectiveH).toBeGreaterThanOrEqual(44);

    // Venue navigation tabs
    const venueTab = extractSelectorDimensions(css, '.venue-tab-btn');
    const venueEffectiveH = venueTab.minHeight ?? venueTab.height;
    expect(venueEffectiveH).toBeGreaterThanOrEqual(44);
  });

  it('verifies SwarmPlaygroundView CSS exit button meets >= 44x44px minimum', () => {
    const cssPath = path.join(swarmDir, 'swarmPlaygroundView.css');
    expect(fs.existsSync(cssPath)).toBe(true);
    const css = fs.readFileSync(cssPath, 'utf-8');

    // Exit to tournament button
    const exitBtn = extractSelectorDimensions(css, '.swarm-exit-btn');
    const exitEffectiveW = exitBtn.minWidth ?? exitBtn.width;
    const exitEffectiveH = exitBtn.minHeight ?? exitBtn.height;
    expect(exitEffectiveW).toBeGreaterThanOrEqual(44);
    expect(exitEffectiveH).toBeGreaterThanOrEqual(44);
  });

  it('verifies ASTP signature badge styling across all component stylesheets', () => {
    const stylesheets = [
      'swarmStatsInspector.css',
      'swarmControlDeck.css',
      'swarmFloorVisualizer.css',
      'swarmPlaygroundView.css',
    ];

    for (const file of stylesheets) {
      const filePath = path.join(swarmDir, file);
      const content = fs.readFileSync(filePath, 'utf-8');
      expect(content).toContain('⚡ ASTP • Another Stolen Thunda Product');
    }
  });
});
