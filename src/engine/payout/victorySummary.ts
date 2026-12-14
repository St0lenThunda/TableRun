/**
 * @file victorySummary.ts
 * @description Pure engine helpers to compute tournament completion summaries
 * (for both outright Grand Finals winners and Late-Night Chop co-champions)
 * and render a poster-grade 1080x1920 social story Victory Card PNG.
 */

import type { Match, Player, Tournament } from '../../types/bracket';
import type { ChopAgreement, PayoutSummary } from '../../types/payout';
import { extractPlacementsFromMatches } from './payoutCalculator';

/** Single honoree row displayed on TV spotlight and Victory Card */
export interface VictoryHonoree {
  /** Rank or role badge (e.g. "1ST PLACE • CHAMPION", "HOT SEAT • CO-CHAMP") */
  roleLabel: string;
  /** Player display name */
  playerName: string;
  /** Optional tournament seed number */
  seed?: number;
  /** Optional payout dollar amount */
  amount: number | null;
  /** Highlight style variant */
  tone: 'gold' | 'cyan' | 'silver' | 'bronze';
}

/** Structured completion summary for TV spotlight and social Victory Card */
export interface TournamentVictorySummary {
  isCompleted: boolean;
  isChop: boolean;
  headline: string;
  subheadline: string;
  tournamentName: string;
  disciplineLabel: string;
  venueName?: string;
  finalScoreline?: string;
  playerCount: number;
  netPrizePurse: number;
  dateLabel: string;
  honorees: VictoryHonoree[];
}

/**
 * Builds a structured victory summary from the active tournament, matches, and payout/chop state.
 *
 * @param params.tournament - Active tournament record
 * @param params.matches - Tournament bracket matches
 * @param params.players - Tournament roster
 * @param params.payoutSummary - Optional live payout summary (tiers + chopAgreement)
 * @param params.chopAgreement - Optional standalone chop agreement (for synced viewer contexts)
 * @param params.netPrizePurse - Optional fallback purse when payoutSummary is absent
 * @param params.venueName - Optional venue watermark label
 * @returns TournamentVictorySummary
 */
export function buildTournamentVictorySummary(params: {
  tournament: Tournament | null;
  matches: Match[];
  players: Player[];
  payoutSummary?: PayoutSummary | null;
  chopAgreement?: ChopAgreement | null;
  netPrizePurse?: number;
  venueName?: string;
}): TournamentVictorySummary {
  const { tournament, matches, players, payoutSummary } = params;
  const chop = payoutSummary?.chopAgreement ?? params.chopAgreement ?? null;
  const isCompleted = tournament?.status === 'COMPLETED';
  const isChop = Boolean(chop?.isActive && chop.players.length > 0);
  const netPrizePurse = payoutSummary?.netPrizePurse ?? chop?.remainingPot ?? params.netPrizePurse ?? 0;
  const dateLabel = tournament?.updatedAt
    ? new Date(tournament.updatedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const seedById = new Map<string, number>();
  for (const p of players) {
    if (typeof p.seed === 'number') seedById.set(p.id, p.seed);
  }

  const honorees: VictoryHonoree[] = [];
  let finalScoreline: string | undefined;

  if (isChop && chop) {
    chop.players.forEach((p, idx) => {
      const roleLabel =
        p.bracketLife === 'WINNERS_CHAMP'
          ? 'HOT SEAT • CO-CHAMP'
          : p.bracketLife === 'LOSERS_CHAMP'
            ? 'FINALIST • CO-CHAMP'
            : 'CO-CHAMPION';
      honorees.push({
        roleLabel,
        playerName: p.playerName,
        seed: seedById.get(p.playerId),
        amount: p.finalAmount,
        tone: idx === 0 ? 'gold' : 'cyan',
      });
    });
    finalScoreline = `Pot Split • ${chop.players.map((p) => `$${p.finalAmount}`).join(' / ')}`;
  } else {
    const placements = extractPlacementsFromMatches(matches, tournament?.format || 'DOUBLE_ELIMINATION');
    const tiers = payoutSummary?.tiers ?? [];
    const tierAmount = (place: number): number | null => {
      const t = tiers.find((row) => row.place === place);
      return t ? t.payoutPerPlayer : null;
    };

    const p1 = placements[1]?.[0];
    if (p1) {
      honorees.push({
        roleLabel: '1ST PLACE • CHAMPION',
        playerName: p1.name,
        seed: seedById.get(p1.id),
        amount: tierAmount(1),
        tone: 'gold',
      });
    }
    const p2 = placements[2]?.[0];
    if (p2) {
      honorees.push({
        roleLabel: '2ND PLACE',
        playerName: p2.name,
        seed: seedById.get(p2.id),
        amount: tierAmount(2),
        tone: 'silver',
      });
    }
    const p3 = placements[3]?.[0];
    if (p3) {
      honorees.push({
        roleLabel: '3RD PLACE',
        playerName: p3.name,
        seed: seedById.get(p3.id),
        amount: tierAmount(3),
        tone: 'bronze',
      });
    }

    const gfReset = matches.find((m) => m.code === 'GF-RESET' && m.status === 'COMPLETED');
    const gf1 = matches.find((m) => m.code === 'GF-1' && m.status === 'COMPLETED');
    const finalMatch = gfReset || gf1 || matches.find((m) => !m.nextMatchId && m.status === 'COMPLETED');
    if (finalMatch?.player1.player && finalMatch?.player2.player) {
      const p1Won = finalMatch.winnerId === finalMatch.player1.player.id;
      const winPlayer = p1Won ? finalMatch.player1 : finalMatch.player2;
      const losePlayer = p1Won ? finalMatch.player2 : finalMatch.player1;
      finalScoreline = `Final: ${winPlayer.player?.name} ${winPlayer.score}–${losePlayer.score} ${losePlayer.player?.name}`;
    }
  }

  return {
    isCompleted,
    isChop,
    headline: isChop ? 'CO-CHAMPIONS • POT SPLIT' : 'TOURNAMENT CHAMPION',
    subheadline: isChop
      ? 'Finalists agreed to split the prize purse'
      : 'Official Bracket Victory',
    tournamentName: tournament?.name || 'TableRun Championship',
    disciplineLabel: tournament?.discipline || '8-BALL',
    venueName: params.venueName,
    finalScoreline,
    playerCount: players.length,
    netPrizePurse,
    dateLabel,
    honorees,
  };
}

/** Draws a vector cue-sport ball badge (8, 9, or 10) on the Canvas */
function drawDisciplineBallEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  discipline: string,
): void {
  const num = discipline.includes('9') ? '9' : discipline.includes('10') ? '10' : '8';
  const ballColor = num === '9' ? '#facc15' : num === '10' ? '#2563eb' : '#0b0f19';

  ctx.save();
  // Outer neon ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 10, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Ball sphere
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = ballColor;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // White number circle
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(radius * 0.56)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(num, cx, cy + 2);
  ctx.restore();
}

/** Draws rounded rectangle path */
function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Draws a glossy black & metallic 2-1-3 cylindrical winners podium on Canvas */
function drawCylindricalPodium(
  ctx: CanvasRenderingContext2D,
  honorees: VictoryHonoree[],
  baseY: number,
): void {
  const columns: Array<{
    rank: 1 | 2 | 3;
    honoree?: VictoryHonoree;
    cx: number;
    width: number;
    height: number;
    topColorA: string;
    topColorB: string;
    numColor: string;
  }> = [
    {
      rank: 2,
      honoree: honorees[1],
      cx: 265,
      width: 245,
      height: 155,
      topColorA: '#f8fafc',
      topColorB: '#cbd5e1',
      numColor: '#e2e8f0',
    },
    {
      rank: 3,
      honoree: honorees[2],
      cx: 815,
      width: 245,
      height: 115,
      topColorA: '#fdba74',
      topColorB: '#c26d2d',
      numColor: '#e09145',
    },
    {
      rank: 1,
      honoree: honorees[0],
      cx: 540,
      width: 295,
      height: 225,
      topColorA: '#fde047',
      topColorB: '#eab308',
      numColor: '#facc15',
    },
  ];

  for (const col of columns) {
    if (!col.honoree) continue;
    const x = col.cx - col.width / 2;
    const topY = baseY - col.height;
    const rx = col.width / 2;
    const ry = 22;

    // Player label above cylinder
    ctx.textAlign = 'center';
    if (typeof col.honoree.seed === 'number') {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(`#${col.honoree.seed}`, col.cx, topY - 96);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = col.rank === 1 ? '900 38px system-ui, -apple-system, sans-serif' : '800 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(col.honoree.playerName.slice(0, 14), col.cx, topY - 58);
    if (col.honoree.amount !== null && col.honoree.amount > 0) {
      ctx.fillStyle = '#34d399';
      ctx.font = '800 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(`$${col.honoree.amount.toLocaleString()}`, col.cx, topY - 24);
    }

    // Glossy black cylinder body
    const bodyGrad = ctx.createLinearGradient(x, 0, x + col.width, 0);
    bodyGrad.addColorStop(0, '#070a11');
    bodyGrad.addColorStop(0.25, '#273041');
    bodyGrad.addColorStop(0.55, '#0b0f18');
    bodyGrad.addColorStop(0.82, '#1d2433');
    bodyGrad.addColorStop(1, '#06090f');

    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, baseY);
    ctx.ellipse(col.cx, baseY, rx, ry, 0, Math.PI, 0, true);
    ctx.lineTo(x + col.width, topY);
    ctx.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Metallic top disc
    const topGrad = ctx.createLinearGradient(x, topY - ry, x + col.width, topY + ry);
    topGrad.addColorStop(0, col.topColorA);
    topGrad.addColorStop(1, col.topColorB);
    ctx.beginPath();
    ctx.ellipse(col.cx, topY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = topGrad;
    ctx.fill();

    // Rank number & optional gold laurel wreath on #1
    const midY = topY + col.height * 0.52;
    if (col.rank === 1) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(col.cx - 6, midY - 4, 56, Math.PI * 0.68, Math.PI * 1.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(col.cx + 6, midY - 4, 56, -Math.PI * 0.25, Math.PI * 0.32);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = col.numColor;
    ctx.font = col.rank === 1 ? '900 84px system-ui, -apple-system, sans-serif' : '900 66px system-ui, -apple-system, sans-serif';
    ctx.fillText(String(col.rank), col.cx, midY + 26);
  }
}

/** Draws a clean, minimal double-hairline frame for the inner 1080x1080 poster */
function drawOrnatePosterFrame(ctx: CanvasRenderingContext2D, size: number): void {
  const m1 = 36;
  const m2 = 48;

  ctx.save();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(m1, m1, size - m1 * 2, size - m1 * 2);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(m2, m2, size - m2 * 2, size - m2 * 2);
  ctx.restore();
}

/**
 * Renders a poster-grade 1080x1080 square, centered, ornate Victory Card PNG.
 * Returns null when Canvas is unavailable (e.g. headless Node tests).
 *
 * @param summary - Tournament victory summary to render
 * @returns Promise<Blob | null> - PNG Blob ready for Web Share or download
 */
export async function renderVictoryCardPng(summary: TournamentVictorySummary): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep Neon Arena background
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#050811');
  bg.addColorStop(0.5, '#0c162b');
  bg.addColorStop(1, '#050912');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Centered championship spotlight radial glow
  const centerGlow = ctx.createRadialGradient(540, 480, 40, 540, 480, 540);
  centerGlow.addColorStop(0, 'rgba(250, 204, 21, 0.22)');
  centerGlow.addColorStop(0.55, 'rgba(56, 189, 248, 0.08)');
  centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, size, size);

  drawOrnatePosterFrame(ctx, size);

  // Vector discipline ball emblem (centered)
  drawDisciplineBallEmblem(ctx, 540, 128, 38, summary.disciplineLabel);

  // Header brand
  ctx.textAlign = 'center';
  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('TABLERUN OFFICIAL CHAMPIONSHIP', 540, 202);

  // Tournament name & meta
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.fillText(summary.tournamentName.slice(0, 28), 540, 262);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${summary.disciplineLabel}  •  ${summary.playerCount} Players  •  ${summary.dateLabel}`,
    540,
    304,
  );

  // Headline banner
  ctx.fillStyle = '#facc15';
  ctx.font = '900 42px system-ui, -apple-system, sans-serif';
  ctx.fillText(summary.headline, 540, 376);

  // Scoreline & Purse centered row
  let metaY = 408;
  if (summary.finalScoreline || summary.netPrizePurse > 0) {
    const labelParts: string[] = [];
    if (summary.finalScoreline) labelParts.push(summary.finalScoreline);
    if (summary.netPrizePurse > 0) labelParts.push(`$${summary.netPrizePurse.toLocaleString()} Purse`);
    const pillText = labelParts.join('   •   ').slice(0, 52);

    fillRoundedRect(ctx, 190, metaY, 700, 50, 25);
    ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(pillText, 540, metaY + 33);
    metaY += 72;
  }

  // Honoree visual: 2-1-3 cylindrical podium centered, or centered Co-Champion cards
  if (!summary.isChop && summary.honorees.length >= 2) {
    drawCylindricalPodium(ctx, summary.honorees, 925);
  } else {
    const cards = summary.honorees.slice(0, 3);
    const totalW = cards.length === 2 ? 840 : 720;
    const cardW = cards.length === 2 ? 400 : 720;
    const startX = (size - totalW) / 2;
    const cardY = Math.max(540, metaY + 28);
    const cardH = 310;

    cards.forEach((h, idx) => {
      const cx = cards.length === 2 ? startX + idx * (cardW + 40) + cardW / 2 : 540;
      const x = cx - cardW / 2;
      const accent = h.tone === 'gold' ? '#facc15' : '#38bdf8';

      fillRoundedRect(ctx, x, cardY, cardW, cardH, 22);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.font = '800 22px system-ui, -apple-system, sans-serif';
      const seedPrefix = typeof h.seed === 'number' ? `#${h.seed}  •  ` : '';
      ctx.fillText(`${seedPrefix}${h.roleLabel}`, cx, cardY + 64);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 50px system-ui, -apple-system, sans-serif';
      ctx.fillText(h.playerName.slice(0, 16), cx, cardY + 158);

      if (h.amount !== null && h.amount > 0) {
        ctx.fillStyle = '#34d399';
        ctx.font = '800 38px system-ui, -apple-system, sans-serif';
        ctx.fillText(`$${h.amount.toLocaleString()}`, cx, cardY + 236);
      }
    });
  }

  // Footer CTA & Venue watermark
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  const footerText = summary.venueName
    ? `${summary.venueName}  •  See you at the next tournament!`
    : 'See you at the next tournament  •  TableRun';
  ctx.fillText(footerText.slice(0, 56), 540, 1002);

  return await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

/**
 * Triggers native mobile Web Share for the Victory Card PNG, or downloads it as a fallback.
 *
 * @param summary - Tournament victory summary
 * @returns Promise<'shared' | 'downloaded' | 'unavailable'>
 */
export async function shareOrDownloadVictoryCard(
  summary: TournamentVictorySummary,
): Promise<'shared' | 'downloaded' | 'unavailable'> {
  const blob = await renderVictoryCardPng(summary);
  if (!blob) return 'unavailable';

  const safeSlug = summary.tournamentName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filename = `${safeSlug || 'tablerun'}-victory.png`;

  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));

  if (
    isTouchDevice &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File !== 'undefined'
  ) {
    const file = new File([blob], filename, { type: 'image/png' });
    const canShareFiles =
      typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] });
    if (canShareFiles) {
      try {
        await navigator.share({
          title: `${summary.tournamentName} — Official Result`,
          text: `${summary.headline}: ${summary.honorees.map((h) => h.playerName).join(' & ')}`,
          files: [file],
        });
        return 'shared';
      } catch {
        // User cancelled or share failed; fall through to download
      }
    }
  }

  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }

  return 'unavailable';
}
