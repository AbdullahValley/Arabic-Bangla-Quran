let lastNavScrollStartedAt = 0;
let programmaticScrollUntil = 0;

export function markAudioNavScroll(): void {
  lastNavScrollStartedAt = Date.now();
}

export function getLastAudioNavScrollAt(): number {
  return lastNavScrollStartedAt;
}

export function markAudioProgrammaticScroll(durationMs = 1100): void {
  programmaticScrollUntil = Math.max(
    programmaticScrollUntil,
    Date.now() + durationMs
  );
}

export function isAudioProgrammaticScrollActive(): boolean {
  return Date.now() < programmaticScrollUntil;
}

export function clearAudioProgrammaticScroll(): void {
  programmaticScrollUntil = 0;
}

/**
 * Returns the top-most visual line box of an element.
 * Crucial for multi-line inline RTL Arabic spans so scrolling aims at where recitation begins,
 * not the vertical center of a tall multi-line ayah.
 */
export function getElementStartRect(el: HTMLElement): DOMRect {
  const rects = el.getClientRects();
  let best: DOMRect | null = null;
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (r.width <= 0 && r.height <= 0) continue;
    if (!best || r.top < best.top) {
      best = r;
    }
  }
  return best ?? el.getBoundingClientRect();
}

export function scrollElementStartIntoReadingZone(
  el: HTMLElement,
  options?: {
    topClearance?: number;
    bottomClearance?: number;
    preferredRatio?: number;
    behavior?: ScrollBehavior;
  }
): boolean {
  if (typeof window === 'undefined') return false;
  const topClearance = options?.topClearance ?? 102;
  const bottomClearance = options?.bottomClearance ?? 116;
  const preferredRatio = options?.preferredRatio ?? 0.28;
  const behavior = options?.behavior ?? 'smooth';

  const startRect = getElementStartRect(el);
  const vh = window.innerHeight || 700;

  if (
    startRect.top >= topClearance &&
    startRect.bottom <= vh - bottomClearance
  ) {
    return false;
  }

  const desiredTop = Math.max(
    topClearance + 8,
    Math.min(
      Math.round(vh * preferredRatio),
      Math.max(topClearance + 8, vh - bottomClearance - 40)
    )
  );
  const targetY = Math.max(0, window.scrollY + startRect.top - desiredTop);

  if (Math.abs(targetY - window.scrollY) < 18) {
    return false;
  }

  markAudioProgrammaticScroll(behavior === 'smooth' ? 1150 : 250);
  window.scrollTo({
    top: targetY,
    behavior,
  });
  return true;
}
