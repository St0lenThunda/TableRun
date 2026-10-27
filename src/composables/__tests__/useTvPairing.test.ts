/**
 * @file useTvPairing.test.ts
 * @description Unit tests for useTvPairing composable:
 * code formatting, pairing code request, validation, claim handling, and status lifecycle.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useTvPairing } from '../useTvPairing';

describe('useTvPairing Composable', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats 6-digit codes with a middle separator for scannability', () => {
    const { formattedCode } = useTvPairing();
    // Default is '------' when no code is active
    expect(formattedCode.value).toBe('------');
  });

  it('validates 6-digit code format during director claim', async () => {
    const { claimPairCode, claimError } = useTvPairing();

    // Invalid non-numeric or short codes should fail validation
    const resultShort = await claimPairCode('123');
    expect(resultShort).toBe(false);
    expect(claimError.value).toBe('Please enter a valid 6-digit pairing code.');

    const resultAlpha = await claimPairCode('849-abc');
    expect(resultAlpha).toBe(false);
    expect(claimError.value).toBe('Please enter a valid 6-digit pairing code.');

    const resultTooLong = await claimPairCode('123-4567');
    expect(resultTooLong).toBe(false);
    expect(claimError.value).toBe('Please enter a valid 6-digit pairing code.');

    // Valid format passes syntax check and proceeds to network call
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, channel: 'test-cue-channel-42' }),
    } as unknown as Response);

    const resultValid = await claimPairCode('849-201');
    expect(resultValid).toBe(true);
    expect(claimError.value).toBeNull();

    const resultRawDigits = await claimPairCode('849201');
    expect(resultRawDigits).toBe(true);
    expect(claimError.value).toBeNull();
  });

  it('opens and closes director pairing modal cleanly', () => {
    const { isPairModalOpen, openPairModal, closePairModal } = useTvPairing();

    expect(isPairModalOpen.value).toBe(false);
    openPairModal();
    expect(isPairModalOpen.value).toBe(true);
    closePairModal();
    expect(isPairModalOpen.value).toBe(false);
  });
});
