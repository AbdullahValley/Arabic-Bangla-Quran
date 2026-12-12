import { useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  readonly released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: 'release', listener: () => void) => void;
  removeEventListener: (type: 'release', listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * Keeps the device screen awake (mobile, tablet, and desktop) while the app is
 * open and visible using the Screen Wake Lock API, automatically re-acquiring
 * the lock whenever the tab regains visibility/focus or after user interaction.
 */
export function useScreenWakeLock(enabled = true): void {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const requestingRef = useRef(false);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const nav = navigator as unknown as NavigatorWithWakeLock;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      return;
    }

    let cancelled = false;

    const releaseCurrent = () => {
      const active = sentinelRef.current;
      sentinelRef.current = null;
      if (active && !active.released) {
        void active.release().catch(() => {});
      }
    };

    const acquire = async () => {
      if (cancelled || requestingRef.current) return;
      if (document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) return;

      requestingRef.current = true;
      try {
        const sentinel = await nav.wakeLock!.request('screen');
        if (cancelled || document.visibilityState !== 'visible') {
          void sentinel.release().catch(() => {});
          return;
        }

        const handleSentinelRelease = () => {
          sentinel.removeEventListener('release', handleSentinelRelease);
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
        };

        sentinel.addEventListener('release', handleSentinelRelease);
        sentinelRef.current = sentinel;
      } catch {
        // Ignore browser/OS blocks (e.g. low-battery mode, pre-gesture restriction, or iframe policy)
      } finally {
        requestingRef.current = false;
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    const handleUserInteraction = () => {
      if (!sentinelRef.current || sentinelRef.current.released) {
        void acquire();
      }
    };

    void acquire();

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('pageshow', handleVisibilityOrFocus);
    window.addEventListener('pointerdown', handleUserInteraction, { passive: true });
    window.addEventListener('touchstart', handleUserInteraction, { passive: true });
    window.addEventListener('keydown', handleUserInteraction, { passive: true });

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('pageshow', handleVisibilityOrFocus);
      window.removeEventListener('pointerdown', handleUserInteraction);
      window.removeEventListener('touchstart', handleUserInteraction);
      window.removeEventListener('keydown', handleUserInteraction);
      releaseCurrent();
    };
  }, [enabled]);
}
