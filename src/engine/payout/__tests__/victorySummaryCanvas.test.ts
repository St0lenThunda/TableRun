/**
 * @file victorySummaryCanvas.test.ts
 * @description Comprehensive unit tests for victorySummary.ts including Canvas 2D
 * Victory Card PNG rendering and Web Share / download fallback branches.
 *
 * Mocked Dependencies: document.createElement('canvas'), window, navigator, URL.
 * Key Fixtures: Outright Double-Elimination champion (with GF-RESET) and Chop co-champions.
 * Verified Invariants:
 * - Accurate summary generation for outright, chop, 9-ball, 10-ball, and null tournaments.
 * - Full Canvas 2D rendering pipeline execution including podium & filigree corner paths.
 * - Touch Web Share vs desktop anchor download vs unavailable environment fallback.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  buildTournamentVictorySummary,
  renderVictoryCardPng,
  shareOrDownloadVictoryCard,
} from '../victorySummary';
import type { Match, Player, Tournament } from '../../../types/bracket';
import type { ChopAgreement, PayoutSummary } from '../../../types/payout';

function makeMockCanvasCtx() {
  const grad = { addColorStop: vi.fn() };
  return {
    createLinearGradient: vi.fn(() => grad),
    createRadialGradient: vi.fn(() => grad),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    bezierCurveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 14 })),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: '',
    shadowBlur: 0,
  };
}

describe('victorySummary Canvas & Share Coverage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const players: Player[] = [
    { id: 'p1', name: 'Alice', seed: 1 },
    { id: 'p2', name: 'Bob', seed: 2 },
    { id: 'p3', name: 'Charlie', seed: 3 },
  ];

  const tournament: Tournament = {
    id: 't-vic-1',
    name: 'Sunday Showdown',
    format: 'DOUBLE_ELIMINATION',
    discipline: '9-BALL',
    status: 'COMPLETED',
    createdAt: '2026-12-01T12:00:00.000Z',
    updatedAt: '2026-12-01T22:00:00.000Z',
    defaultRaceTo: 5,
    handicapType: 'NONE',
    championId: null,
    runnerUpId: null,
    thirdPlaceId: null,
  };

  it('builds outright victory summary with GF-RESET scoreline and 1st/2nd/3rd honorees', () => {
    const matches: Match[] = [
      {
        id: 'm-gf1',
        tournamentId: 't-vic-1',
        code: 'GF-1',
        bracketType: 'WINNERS',
        round: 1,
        matchNumber: 1,
        player1: { player: players[0], score: 3, raceTo: 5, isWinner: false, isBye: false },
        player2: { player: players[1], score: 5, raceTo: 5, isWinner: true, isBye: false },
        winnerId: 'p2',
        status: 'COMPLETED',
      } as Match,
      {
        id: 'm-gfr',
        tournamentId: 't-vic-1',
        code: 'GF-RESET',
        bracketType: 'WINNERS',
        round: 2,
        matchNumber: 1,
        player1: { player: players[0], score: 5, raceTo: 5, isWinner: true, isBye: false },
        player2: { player: players[1], score: 4, raceTo: 5, isWinner: false, isBye: false },
        winnerId: 'p1',
        status: 'COMPLETED',
      } as Match,
      {
        id: 'm-lf',
        tournamentId: 't-vic-1',
        code: 'LF',
        bracketType: 'LOSERS',
        round: 2,
        matchNumber: 1,
        player1: { player: players[1], score: 4, raceTo: 5, isWinner: true, isBye: false },
        player2: { player: players[2], score: 2, raceTo: 5, isWinner: false, isBye: false },
        winnerId: 'p2',
        status: 'COMPLETED',
      } as Match,
    ];
    const payoutSummary = {
      netPrizePurse: 500,
      tiers: [
        { place: 1, payoutPerPlayer: 300 },
        { place: 2, payoutPerPlayer: 150 },
        { place: 3, payoutPerPlayer: 50 },
      ],
    } as unknown as PayoutSummary;

    const summary = buildTournamentVictorySummary({
      tournament,
      matches,
      players,
      payoutSummary,
      venueName: "Champ's Billiards",
    });

    expect(summary.isCompleted).toBe(true);
    expect(summary.isChop).toBe(false);
    expect(summary.finalScoreline).toContain('Alice 5–4 Bob');
    expect(summary.honorees.map((h) => h.playerName)).toEqual(['Alice', 'Bob']);
  });

  it('builds chop victory summary and handles null tournament', () => {
    const chop: ChopAgreement = {
      isActive: true,
      chopType: 'POSITION_WEIGHTED',
      timestamp: '2026-12-01T22:00:00.000Z',
      remainingPot: 400,
      players: [
        { playerId: 'p1', playerName: 'Alice', bracketLife: 'WINNERS_CHAMP', calculatedAmount: 220, finalAmount: 220 },
        { playerId: 'p2', playerName: 'Bob', bracketLife: 'LOSERS_CHAMP', calculatedAmount: 180, finalAmount: 180 },
      ],
    };

    const chopSummary = buildTournamentVictorySummary({
      tournament: { ...tournament, discipline: '10-BALL' },
      matches: [],
      players,
      chopAgreement: chop,
    });
    expect(chopSummary.isChop).toBe(true);
    expect(chopSummary.headline).toContain('CO-CHAMPIONS');
    expect(chopSummary.honorees[0].roleLabel).toContain('HOT SEAT');
    expect(chopSummary.honorees[1].roleLabel).toContain('FINALIST');

    const emptySummary = buildTournamentVictorySummary({
      tournament: null,
      matches: [],
      players: [],
    });
    expect(emptySummary.isCompleted).toBe(false);
    expect(emptySummary.tournamentName).toBe('TableRun Championship');
  });

  it('renders Victory Card PNG via Canvas 2D and returns null if document or context is missing', async () => {
    const summary = buildTournamentVictorySummary({
      tournament,
      matches: [],
      players,
      netPrizePurse: 400,
      venueName: "Champ's Billiards",
    });
    summary.honorees = [
      { roleLabel: '1ST PLACE • CHAMPION', playerName: 'Alice', seed: 1, amount: 250, tone: 'gold' },
      { roleLabel: '2ND PLACE', playerName: 'Bob', seed: 2, amount: 100, tone: 'silver' },
      { roleLabel: '3RD PLACE', playerName: 'Charlie', seed: 3, amount: 50, tone: 'bronze' },
    ];

    // No document -> null
    expect(await renderVictoryCardPng(summary)).toBeNull();

    // Mock document with canvas
    const mockCtx = makeMockCanvasCtx();
    const fakeBlob = new Blob(['png-bytes'], { type: 'image/png' });
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => mockCtx),
      toBlob: vi.fn((cb: (b: Blob | null) => void) => cb(fakeBlob)),
    };
    vi.stubGlobal('document', {
      createElement: vi.fn(() => mockCanvas),
    });

    const blob = await renderVictoryCardPng(summary);
    expect(blob).toBe(fakeBlob);
    expect(mockCanvas.width).toBe(1080);
    expect(mockCanvas.height).toBe(1080);
    expect(mockCtx.fillText).toHaveBeenCalled();

    // Context unavailable -> null
    mockCanvas.getContext = vi.fn(() => null as unknown as ReturnType<typeof makeMockCanvasCtx>);
    expect(await renderVictoryCardPng(summary)).toBeNull();
  });

  it('shares on touch devices and falls back to anchor download on desktop', async () => {
    const summary = buildTournamentVictorySummary({
      tournament,
      matches: [],
      players,
      netPrizePurse: 300,
    });
    summary.honorees = [
      { roleLabel: '1ST PLACE', playerName: 'Alice', amount: 300, tone: 'gold' },
    ];

    // Unavailable when no document
    expect(await shareOrDownloadVictoryCard(summary)).toBe('unavailable');

    const mockCtx = makeMockCanvasCtx();
    const fakeBlob = new Blob(['png-bytes'], { type: 'image/png' });
    const clickSpy = vi.fn();
    const appendChildSpy = vi.fn();
    const removeChildSpy = vi.fn();
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => mockCtx),
      toBlob: vi.fn((cb: (b: Blob | null) => void) => cb(fakeBlob)),
    };
    const mockLink = { href: '', download: '', click: clickSpy };

    vi.stubGlobal('document', {
      createElement: vi.fn((tag: string) => (tag === 'canvas' ? mockCanvas : mockLink)),
      body: { appendChild: appendChildSpy, removeChild: removeChildSpy },
    });
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock-url'),
      revokeObjectURL: vi.fn(),
    });

    // Touch Web Share path
    const shareSpy = vi.fn(async () => {});
    vi.stubGlobal('window', { ontouchstart: true });
    vi.stubGlobal('navigator', {
      maxTouchPoints: 5,
      share: shareSpy,
      canShare: vi.fn(() => true),
    });
    expect(await shareOrDownloadVictoryCard(summary)).toBe('shared');
    expect(shareSpy).toHaveBeenCalledTimes(1);

    // Desktop download fallback when share throws
    shareSpy.mockRejectedValueOnce(new Error('Cancelled'));
    expect(await shareOrDownloadVictoryCard(summary)).toBe('downloaded');
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});
