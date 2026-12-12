import { useEffect } from 'react';

interface SavedInlineStyles {
  htmlOverflow: string;
  htmlOverscrollBehavior: string;
  bodyPosition: string;
  bodyTop: string;
  bodyLeft: string;
  bodyRight: string;
  bodyWidth: string;
  bodyOverflow: string;
  bodyOverscrollBehavior: string;
  bodyPaddingRight: string;
}

const SCROLL_BOUNDARY_SELECTOR =
  '[role="listbox"], [role="dialog"], [data-scroll-lock-container]';

let activeLockCount = 0;
let savedScrollX = 0;
let savedScrollY = 0;
let savedStyles: SavedInlineStyles | null = null;
let restoringRafId1: number | null = null;
let restoringRafId2: number | null = null;
let lastTouchX = 0;
let lastTouchY = 0;

function cancelPendingRestoreFlag() {
  if (typeof window === 'undefined') return;
  if (restoringRafId1 !== null) {
    window.cancelAnimationFrame(restoringRafId1);
    restoringRafId1 = null;
  }
  if (restoringRafId2 !== null) {
    window.cancelAnimationFrame(restoringRafId2);
    restoringRafId2 = null;
  }
  document.documentElement.removeAttribute('data-scroll-restoring');
}

function getScrollableAncestorForDelta(
  target: HTMLElement | null,
  deltaY: number
): HTMLElement | null {
  let el: HTMLElement | null = target;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    const isScrollableStyle =
      overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';

    if (isScrollableStyle && el.scrollHeight > el.clientHeight + 1) {
      if (deltaY === 0) {
        return el;
      }
      if (deltaY > 0 && el.scrollTop > 0.5) {
        return el;
      }
      if (deltaY < 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) {
        return el;
      }
    }

    if (el.matches(SCROLL_BOUNDARY_SELECTOR)) {
      return null;
    }
    el = el.parentElement;
  }
  return null;
}

function handleTouchStart(e: TouchEvent) {
  if (e.touches.length !== 1) return;
  lastTouchX = e.touches[0].clientX;
  lastTouchY = e.touches[0].clientY;
}

function handleTouchMove(e: TouchEvent) {
  // Preserve multi-touch gestures (e.g., pinch-zoom)
  if (e.touches.length !== 1) return;

  const target = e.target as HTMLElement | null;
  if (target?.closest('input[type="range"], [data-allow-touch-move]')) {
    return;
  }

  const currentX = e.touches[0].clientX;
  const currentY = e.touches[0].clientY;
  const deltaX = currentX - lastTouchX;
  const deltaY = currentY - lastTouchY;
  lastTouchX = currentX;
  lastTouchY = currentY;

  // Check if gesture is moving a vertically scrollable container inside a modal/drawer
  const verticalScrollable = getScrollableAncestorForDelta(target, deltaY);
  if (verticalScrollable) {
    return;
  }

  // Allow horizontally scrollable containers if horizontal movement dominates
  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    let el: HTMLElement | null = target;
    while (el && el !== document.body && el !== document.documentElement) {
      const overflowX = window.getComputedStyle(el).overflowX;
      if (
        (overflowX === 'auto' || overflowX === 'scroll' || overflowX === 'overlay') &&
        el.scrollWidth > el.clientWidth + 1
      ) {
        if (
          (deltaX > 0 && el.scrollLeft > 0.5) ||
          (deltaX < 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
        ) {
          return;
        }
      }
      if (el.matches(SCROLL_BOUNDARY_SELECTOR)) break;
      el = el.parentElement;
    }
  }

  // Otherwise block touch scrolling on backdrop, non-scrollable modal chrome, and boundary overscroll
  if (e.cancelable) {
    e.preventDefault();
  }
}

function applyScrollLock() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  cancelPendingRestoreFlag();

  const html = document.documentElement;
  const body = document.body;

  savedScrollX = window.scrollX || window.pageXOffset || 0;
  savedScrollY = window.scrollY || window.pageYOffset || 0;

  const scrollbarGap = Math.max(0, window.innerWidth - html.clientWidth);
  const existingBodyPaddingRight =
    Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;

  savedStyles = {
    htmlOverflow: html.style.overflow,
    htmlOverscrollBehavior: html.style.overscrollBehavior,
    bodyPosition: body.style.position,
    bodyTop: body.style.top,
    bodyLeft: body.style.left,
    bodyRight: body.style.right,
    bodyWidth: body.style.width,
    bodyOverflow: body.style.overflow,
    bodyOverscrollBehavior: body.style.overscrollBehavior,
    bodyPaddingRight: body.style.paddingRight,
  };

  html.setAttribute('data-scroll-locked', 'true');
  html.style.overflow = 'hidden';
  html.style.overscrollBehavior = 'none';

  body.style.position = 'fixed';
  body.style.top = `-${savedScrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  body.style.overflow = 'hidden';
  body.style.overscrollBehavior = 'none';
  if (scrollbarGap > 0) {
    body.style.paddingRight = `${existingBodyPaddingRight + scrollbarGap}px`;
  }

  document.addEventListener('touchstart', handleTouchStart, { passive: true });
  document.addEventListener('touchmove', handleTouchMove, { passive: false });
}

function releaseScrollLock() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  document.removeEventListener('touchstart', handleTouchStart);
  document.removeEventListener('touchmove', handleTouchMove);

  const html = document.documentElement;
  const body = document.body;

  html.setAttribute('data-scroll-restoring', 'true');
  html.removeAttribute('data-scroll-locked');

  if (savedStyles) {
    html.style.overflow = savedStyles.htmlOverflow;
    html.style.overscrollBehavior = savedStyles.htmlOverscrollBehavior;
    body.style.position = savedStyles.bodyPosition;
    body.style.top = savedStyles.bodyTop;
    body.style.left = savedStyles.bodyLeft;
    body.style.right = savedStyles.bodyRight;
    body.style.width = savedStyles.bodyWidth;
    body.style.overflow = savedStyles.bodyOverflow;
    body.style.overscrollBehavior = savedStyles.bodyOverscrollBehavior;
    body.style.paddingRight = savedStyles.bodyPaddingRight;
    savedStyles = null;
  }

  // Override `scroll-behavior: smooth` on <html> so scroll restoration is instant
  const prevScrollBehavior = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollTo(savedScrollX, savedScrollY);
  html.style.scrollBehavior = prevScrollBehavior;

  restoringRafId1 = window.requestAnimationFrame(() => {
    restoringRafId1 = null;
    restoringRafId2 = window.requestAnimationFrame(() => {
      restoringRafId2 = null;
      html.removeAttribute('data-scroll-restoring');
    });
  });
}

/**
 * Reference-counted cross-device scroll lock for modals and mobile drawers.
 * Locks background scrolling on desktop (wheel/keyboard) and touch devices (iOS/Android)
 * while permitting vertical scrolling inside scrollable modal containers without scroll chaining.
 */
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;

    activeLockCount += 1;
    if (activeLockCount === 1) {
      applyScrollLock();
    }

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        releaseScrollLock();
      }
    };
  }, [locked]);
}
