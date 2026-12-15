import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_AUTOSCROLL_SPEED = 'quran_book_autoscroll_speed_v1';

// Pixels per second for each speed level (1 = gentlest, 10 = fastest)
const SPEED_LEVEL_PX_PER_SEC = [14, 22, 32, 44, 58, 74, 92, 114, 140, 170] as const;

export const MIN_AUTOSCROLL_SPEED = 1;
export const MAX_AUTOSCROLL_SPEED = SPEED_LEVEL_PX_PER_SEC.length;

interface UseAutoScrollOptions {
  pausedByOverlay: boolean;
  onReachEnd?: () => void;
}

function computeRemainingSeconds(speedLevelVal: number): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const maxScrollTop = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const currentY = window.scrollY || window.pageYOffset || 0;
  const remainingPx = Math.max(0, maxScrollTop - currentY);
  if (remainingPx <= 2) return 0;
  const pxPerSec =
    SPEED_LEVEL_PX_PER_SEC[speedLevelVal - 1] ?? SPEED_LEVEL_PX_PER_SEC[2];
  return Math.max(1, Math.ceil(remainingPx / pxPerSec));
}

export function useAutoScroll({
  pausedByOverlay,
  onReachEnd,
}: UseAutoScrollOptions) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedLevel, setSpeedLevel] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_AUTOSCROLL_SPEED));
      if (
        Number.isInteger(saved) &&
        saved >= MIN_AUTOSCROLL_SPEED &&
        saved <= MAX_AUTOSCROLL_SPEED
      ) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return 3;
  });
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const isTouchingRef = useRef(false);
  const touchResumeTimerRef = useRef<number | null>(null);
  const speedRef = useRef(speedLevel);
  speedRef.current = speedLevel;

  const onReachEndRef = useRef(onReachEnd);
  onReachEndRef.current = onReachEnd;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUTOSCROLL_SPEED, String(speedLevel));
    } catch {
      // Ignore storage write errors
    }
  }, [speedLevel]);

  // Keep remaining time estimate synced whenever auto-scroll bar is open
  useEffect(() => {
    if (!isOpen) {
      setRemainingSeconds(null);
      return;
    }

    const updateRemaining = () => {
      setRemainingSeconds(computeRemainingSeconds(speedRef.current));
    };

    updateRemaining();
    const timer = window.setInterval(updateRemaining, 450);
    window.addEventListener('scroll', updateRemaining, { passive: true });
    window.addEventListener('resize', updateRemaining, { passive: true });

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('scroll', updateRemaining);
      window.removeEventListener('resize', updateRemaining);
    };
  }, [isOpen, speedLevel]);

  // Automatically close auto-scroll when viewport grows past mobile (< 640px)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const handleMediaChange = () => {
      if (!mq.matches) {
        setIsPlaying(false);
        setIsOpen(false);
      }
    };
    mq.addEventListener('change', handleMediaChange);
    return () => mq.removeEventListener('change', handleMediaChange);
  }, []);

  // Pause temporarily while user touches the screen so finger scrolling never fights RAF
  useEffect(() => {
    if (!isOpen || !isPlaying) return;

    const handleTouchStart = () => {
      if (touchResumeTimerRef.current !== null) {
        window.clearTimeout(touchResumeTimerRef.current);
        touchResumeTimerRef.current = null;
      }
      isTouchingRef.current = true;
    };

    const handleTouchEnd = () => {
      if (touchResumeTimerRef.current !== null) {
        window.clearTimeout(touchResumeTimerRef.current);
      }
      touchResumeTimerRef.current = window.setTimeout(() => {
        touchResumeTimerRef.current = null;
        isTouchingRef.current = false;
      }, 220);
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      if (touchResumeTimerRef.current !== null) {
        window.clearTimeout(touchResumeTimerRef.current);
        touchResumeTimerRef.current = null;
      }
      isTouchingRef.current = false;
    };
  }, [isOpen, isPlaying]);

  // Smooth subpixel RAF scrolling loop
  useEffect(() => {
    if (!isOpen || !isPlaying || pausedByOverlay) return;

    const html = document.documentElement;
    const prevScrollBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';

    let rafId = 0;
    let lastTimestamp: number | null = null;
    let subpixelRemainder = 0;

    const tick = (now: number) => {
      if (document.hidden || isTouchingRef.current) {
        lastTimestamp = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      if (lastTimestamp === null) {
        lastTimestamp = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const dtMs = Math.min(50, Math.max(0, now - lastTimestamp));
      lastTimestamp = now;

      const pxPerSec =
        SPEED_LEVEL_PX_PER_SEC[speedRef.current - 1] ?? SPEED_LEVEL_PX_PER_SEC[2];
      subpixelRemainder += (pxPerSec * dtMs) / 1000;

      const wholePx = Math.floor(subpixelRemainder);
      if (wholePx >= 1) {
        subpixelRemainder -= wholePx;
        const maxScrollTop = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        const currentY = window.scrollY || window.pageYOffset || 0;
        if (currentY >= maxScrollTop - 2) {
          setRemainingSeconds(0);
          setIsPlaying(false);
          onReachEndRef.current?.();
          return;
        }
        window.scrollBy(0, wholePx);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      html.style.scrollBehavior = prevScrollBehavior;
    };
  }, [isOpen, isPlaying, pausedByOverlay]);

  const startAutoScroll = useCallback(() => {
    const maxScrollTop = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const currentY = window.scrollY || window.pageYOffset || 0;
    if (currentY >= maxScrollTop - 2) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setIsOpen(true);
    setIsPlaying(true);
    setRemainingSeconds(computeRemainingSeconds(speedRef.current));
  }, []);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const decreaseSpeed = useCallback(() => {
    setSpeedLevel((prev) => Math.max(MIN_AUTOSCROLL_SPEED, prev - 1));
  }, []);

  const increaseSpeed = useCallback(() => {
    setSpeedLevel((prev) => Math.min(MAX_AUTOSCROLL_SPEED, prev + 1));
  }, []);

  const stepBackUp = useCallback(() => {
    window.scrollBy({ top: -180, left: 0, behavior: 'smooth' });
  }, []);

  const closeAutoScroll = useCallback(() => {
    setIsPlaying(false);
    setIsOpen(false);
  }, []);

  return {
    isOpen,
    isPlaying,
    speedLevel,
    remainingSeconds,
    startAutoScroll,
    togglePlayPause,
    decreaseSpeed,
    increaseSpeed,
    stepBackUp,
    closeAutoScroll,
  };
}
