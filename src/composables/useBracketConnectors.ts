/**
 * @file useBracketConnectors.ts
 * @description Composable to dynamically calculate SVG connector lines between bracket match cards.
 * Measures DOM bounding rects within the scrollable bracket viewport and generates
 * orthogonal Bezier paths indicating progression flow, active matches, and pending routes.
 */

import { ref, nextTick, type Ref } from 'vue';
import type { Match, BracketType } from '../types/bracket';
import { logger } from '../utils/logger';

export interface BracketPath {
  id: string;
  sourceMatchId: string;
  targetMatchId: string;
  pathD: string;
  isAdvanced: boolean;
  isInProgress: boolean;
  bracketType?: BracketType;
}

/**
 * Hook to manage reactive SVG connector paths across bracket rounds.
 *
 * @param containerRef - Ref to the scrollable bracket canvas element
 * @param matches - Ref to active tournament matches
 */
export function useBracketConnectors(
  containerRef: Ref<HTMLElement | null>,
  matches: Ref<Match[]>,
  scaleRef?: Ref<number>,
  stageRef?: Ref<HTMLElement | null>,
) {
  const paths = ref<BracketPath[]>([]);
  const svgWidth = ref(1200);
  const svgHeight = ref(800);

  /**
   * Recalculates all SVG connector paths based on current DOM card positions.
   */
  async function updatePaths() {
    await nextTick();

    const container = containerRef.value;
    if (!container) return;

    const stage = stageRef?.value ?? container;
    const scale = scaleRef?.value || 1;

    // Update SVG viewBox dimensions to match the unscaled layout area of the bracket stage
    const scrollW = stage.scrollWidth;
    const scrollH = stage.scrollHeight;
    svgWidth.value = Math.max(scrollW, 1000);
    svgHeight.value = Math.max(scrollH, 600);

    const refRect = stage.getBoundingClientRect();
    const scrollLeft = stage === container ? container.scrollLeft : 0;
    const scrollTop = stage === container ? container.scrollTop : 0;

    const calculated: BracketPath[] = [];

    // Iterate through matches that feed into a subsequent match
    for (const match of matches.value) {
      if (!match.nextMatchId) continue;

      const sourceEl = container.querySelector(`[data-match-id="${match.id}"]`) as HTMLElement | null;
      const targetEl = container.querySelector(`[data-match-id="${match.nextMatchId}"]`) as HTMLElement | null;

      if (!sourceEl || !targetEl) continue;

      const sourceRect = sourceEl.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();

      // Start point: right edge, vertical center of source match card
      const x1 = (sourceRect.right - refRect.left + scrollLeft) / scale;
      const y1 = (sourceRect.top + sourceRect.height / 2 - refRect.top + scrollTop) / scale;

      // End point: left edge of target match card
      const x2 = (targetRect.left - refRect.left + scrollLeft) / scale;

      // Slot-aware vertical landing: slot 1 is top half, slot 2 is bottom half
      const slotOffset = match.nextMatchSlot === 1 ? 0.35 : 0.65;
      const y2 = (targetRect.top + targetRect.height * slotOffset - refRect.top + scrollTop) / scale;

      // Smooth horizontal cubic Bezier curve for modern eSports bracket aesthetics
      const deltaX = x2 - x1;
      const ctrl1X = x1 + deltaX * 0.5;
      const ctrl2X = x1 + deltaX * 0.5;
      const pathD = `M ${x1} ${y1} C ${ctrl1X} ${y1}, ${ctrl2X} ${y2}, ${x2} ${y2}`;

      // Check if winner has already advanced along this path
      const isAdvanced = Boolean(
        match.winnerId &&
        match.status === 'COMPLETED'
      );

      const isInProgress = match.status === 'IN_PROGRESS' || match.status === 'ASSIGNED';

      calculated.push({
        id: `${match.id}->${match.nextMatchId}`,
        sourceMatchId: match.id,
        targetMatchId: match.nextMatchId,
        pathD,
        isAdvanced,
        isInProgress,
        bracketType: match.bracketType,
      });
    }

    paths.value = calculated;
    logger.debug(`Recalculated ${calculated.length} bracket connector paths.`);
  }

  return {
    paths,
    svgWidth,
    svgHeight,
    updatePaths,
  };
}
