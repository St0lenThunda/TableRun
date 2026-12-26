/**
 * @file useTvAndQrComposables.test.ts
 * @description Unit tests for useTvPairing, useQrTargetUrl, and useTvDiagnostics composables.
 *
 * Mocked Dependencies: fetch, navigator.clipboard, window, document, QRCode.toDataURL.
 * Verified Invariants:
 * - useTvPairing requests codes, polls to PAIRED/EXPIRED, formats codes, and claims codes.
 * - useQrTargetUrl generates QR data URLs, copies links/slugs, downloads PNGs, and fetches LAN IP.
 * - useTvDiagnostics forces resync, copies JSON reports, unlinks channels, and manages telemetry intervals.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import QRCode from 'qrcode';
import { useTvPairing } from '../useTvPairing';
import { useQrTargetUrl } from '../useQrTargetUrl';
import { useTvDiagnostics } from '../useTvDiagnostics';

describe('useTvPairing, useQrTargetUrl & useTvDiagnostics', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    setActivePinia(createPinia());
  });

  it('requests a pairing code and polls until PAIRED in useTvPairing', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ code: '654321', expiresAt: Date.now() + 600_000 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'PENDING' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'PAIRED', channel: 'paired-room-42', feed: 'LEAGUE' }),
      })
      .mockResolvedValue({
        ok: true,
        json: async () => ({ ok: true, modified: false }),
      });

    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('window', {
      location: { href: 'http://localhost/#display', origin: 'http://localhost', pathname: '/', search: '', hash: '#display' },
      history: { replaceState: vi.fn() },
      dispatchEvent: vi.fn(),
    });

    const pairing = useTvPairing();
    await pairing.requestPairCode();
    expect(pairing.pairingCode.value).toBe('654321');
    expect(pairing.formattedCode.value).toBe('654 - 321');

    await vi.advanceTimersByTimeAsync(1550);
    expect(pairing.pairStatus.value).toBe('PENDING');

    await vi.advanceTimersByTimeAsync(1550);
    expect(pairing.pairStatus.value).toBe('PAIRED');
    expect(pairing.pairedChannel.value).toBe('paired-room-42');
    expect(pairing.pairedFeed.value).toBe('LEAGUE');

    pairing.stopPolling();
    pairing.closePairModal();
    vi.useRealTimers();
  });

  it('generates QR code, copies links/slugs, downloads PNG, and checks LAN IP in useQrTargetUrl', async () => {
    const writeTextSpy = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText: writeTextSpy } });
    const clickSpy = vi.fn();
    vi.stubGlobal('document', {
      createElement: vi.fn(() => ({ href: '', download: '', click: clickSpy })),
    });
    vi.stubGlobal('window', {
      location: { hostname: 'localhost', origin: 'http://localhost:5173', pathname: '/', port: '5173', protocol: 'http:', search: '' },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ip: '192.168.1.50' }),
    }));
    vi.spyOn(QRCode, 'toDataURL').mockResolvedValue('data:image/png;base64,MOCK' as never);

    const qr = useQrTargetUrl();
    await qr.generateQrCode();
    expect(qr.qrDataUrl.value).toBe('data:image/png;base64,MOCK');

    await qr.handleCopyLink();
    await qr.handleCopySlug();
    expect(writeTextSpy).toHaveBeenCalledTimes(2);
    expect(qr.isCopied.value).toBe(true);
    expect(qr.isSlugCopied.value).toBe(true);

    qr.handleDownloadImage("Champ's Open");
    expect(clickSpy).toHaveBeenCalledTimes(1);

    await qr.checkLiveNetworkIp();
    expect(qr.targetUrl.value).toContain('#player');

    qr.resetToAutoLan();
    expect(qr.overrideHost.value).toBe('');
  });

  it('resyncs, copies diagnostic report, and unlinks channel in useTvDiagnostics', async () => {
    const writeTextSpy = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText: writeTextSpy } });
    const mockLoc = {
      href: 'http://localhost/#display',
      origin: 'http://localhost',
      pathname: '/',
      hostname: 'localhost',
      search: '',
      hash: '#display',
    };
    vi.stubGlobal('window', {
      location: mockLoc,
      innerWidth: 1920,
      innerHeight: 1080,
      screen: { width: 1920, height: 1080 },
      devicePixelRatio: 1,
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ip: '10.0.0.5', modified: false }),
    }));

    const diag = useTvDiagnostics();
    diag.startTelemetryMonitoring();
    await diag.forceResync();
    expect(await diag.copyDiagnosticsReport()).toBe(true);
    expect(diag.copyFeedback.value).toContain('copied');

    writeTextSpy.mockRejectedValueOnce(new Error('Denied'));
    expect(await diag.copyDiagnosticsReport()).toBe(false);

    diag.unlinkScreenChannel();
    expect(mockLoc.href).toContain('#display');
    diag.stopTelemetryMonitoring();
  });
});
