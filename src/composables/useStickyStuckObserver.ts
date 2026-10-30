/**
 * @file useStickyStuckObserver.ts
 * @description Lightweight progressive-enhancement composable that observes a
 * `position: sticky` element and toggles a reactive `isStuck` boolean when the
 * element reaches its pinned `top` offset.
 *
 * Works alongside native CSS `@container scroll-state(stuck: top)` so that
 * browsers without Container Scroll-State Queries (Safari, Firefox, older Chromium)
 * also smoothly animate the sticky dock into its compact, non-obtrusive pill bar.
 */

import { ref, onMounted, onBeforeUnmount, type Ref } from 'vue'

/**
 * Finds the nearest scrollable ancestor element (or `null` for the root viewport)
 * matching the `state-aware-sticky-headers` modern web guidance pattern.
 *
 * @param node - Starting DOM element
 * @returns Element | null - The scroll container element, or null for document viewport
 */
function getScrollParent(node: Element | null): Element | null {
  if (
    node == null ||
    node === document.body ||
    node === document.documentElement
  ) {
    return null
  }
  const style = window.getComputedStyle(node)
  const overflowY = style.overflowY || style.overflow
  if (
    (node.scrollHeight > node.clientHeight || overflowY === 'auto' || overflowY === 'scroll') &&
    overflowY !== 'visible' &&
    overflowY !== 'clip'
  ) {
    return node
  }
  return getScrollParent(node.parentElement)
}

/**
 * Observes a sticky container element and tracks whether it is currently stuck
 * at its top offset so it can smoothly animate into a compact pill bar.
 *
 * @param targetRef - Template ref pointing to the `position: sticky` element
 * @param hysteresisPx - Hysteresis buffer in pixels to prevent boundary jitter (default 8px)
 * @returns `{ isStuck }` reactive boolean ref
 */
export function useStickyStuckObserver(
  targetRef: Ref<HTMLElement | null>,
  hysteresisPx = 8
) {
  const isStuck = ref(false)
  let scrollCleanup: (() => void) | null = null

  onMounted(() => {
    const el = targetRef.value
    if (!el || typeof window === 'undefined') return

    const scrollParent = getScrollParent(el.parentElement)
    const eventTarget: EventTarget = scrollParent ?? window

    let rafId = 0
    const evaluateStuckState = () => {
      rafId = 0
      const currentEl = targetRef.value
      if (!currentEl) return

      const topOffset = parseFloat(window.getComputedStyle(currentEl).top) || 0
      const rect = currentEl.getBoundingClientRect()
      const parentRect = currentEl.parentElement?.getBoundingClientRect()

      // An element is stuck when its top edge has reached its CSS `top` offset
      // AND its parent section still extends below it.
      const parentStillInView = parentRect ? parentRect.bottom > topOffset + 80 : true

      if (!isStuck.value) {
        if (rect.top <= topOffset + 1 && parentStillInView) {
          isStuck.value = true
        }
      } else {
        // Hysteresis prevents rapid toggling when compacting height
        const parentTop = parentRect ? parentRect.top : rect.top
        if (parentTop > topOffset - hysteresisPx || !parentStillInView) {
          isStuck.value = false
        }
      }
    }

    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(evaluateStuckState)
    }

    eventTarget.addEventListener('scroll', onScroll, { passive: true })
    evaluateStuckState()

    scrollCleanup = () => {
      eventTarget.removeEventListener('scroll', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  })

  onBeforeUnmount(() => {
    if (scrollCleanup) scrollCleanup()
  })

  return { isStuck }
}

