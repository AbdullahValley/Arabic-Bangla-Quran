import { useCallback, useEffect, useRef } from 'react';
import { useBodyScrollLock } from './useBodyScrollLock';

type QuranHistoryRole = 'exitSlot' | 'exitGuard' | 'readerGuard' | 'modal';

interface ModalStackEntry {
  id: number;
  onClose: () => void;
}

let nextModalId = 1;
const modalStack: ModalStackEntry[] = [];
let pushedDepth = 0;
let pendingProgrammaticBacks = 0;
let reconcileScheduled = false;
let listenerAttached = false;
let gestureListenersAttached = false;

// Root Exit Guard, Mobile Reader-to-Index Guard & Exit Modal slot state
let exitGuardEnabled = false;
let exitConfirming = false;
let exitConfirmed = false;
let readerBackEnabled = false;
let lastKnownRole: QuranHistoryRole | null = null;
let lastGestureAt = 0;
let rootBackCallback: (() => void) | null = null;
let readerBackCallback: (() => void) | null = null;
let dismissByBackCallback: (() => void) | null = null;

function getCurrentHistoryRole(): QuranHistoryRole | null {
  if (typeof window === 'undefined') return null;
  const st = window.history.state as { quranHistoryRole?: unknown } | null;
  const role = st?.quranHistoryRole;
  if (
    role === 'exitSlot' ||
    role === 'exitGuard' ||
    role === 'readerGuard' ||
    role === 'modal'
  ) {
    return role;
  }
  return null;
}

function hasUserActivation(): boolean {
  if (typeof navigator !== 'undefined') {
    const ua = (
      navigator as Navigator & { userActivation?: { isActive?: boolean } }
    ).userActivation;
    if (ua && typeof ua.isActive === 'boolean') {
      return ua.isActive;
    }
  }
  return Date.now() - lastGestureAt < 1000;
}

function pushRoleState(role: QuranHistoryRole, modalDepth: number): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const baseState =
      window.history.state && typeof window.history.state === 'object'
        ? { ...(window.history.state as Record<string, unknown>) }
        : {};
    window.history.pushState(
      {
        ...baseState,
        quranHistoryRole: role,
        quranModalDepth: modalDepth,
      },
      '',
      window.location.href
    );
    lastKnownRole = role;
    return true;
  } catch {
    return false;
  }
}

function clearRootRoleTagsIfStale() {
  if (typeof window === 'undefined') return;
  const role = getCurrentHistoryRole();
  if (!role) {
    lastKnownRole = null;
    return;
  }
  try {
    const baseState =
      window.history.state && typeof window.history.state === 'object'
        ? { ...(window.history.state as Record<string, unknown>) }
        : {};
    delete baseState.quranHistoryRole;
    delete baseState.quranModalDepth;
    window.history.replaceState(baseState, '', window.location.href);
    lastKnownRole = null;
  } catch {
    // Ignore history API restrictions
  }
}

/**
 * Ensures two user-activated history entries sit beneath any open modal:
 *   [ base -> exitSlot -> exitGuard ]
 * Because both entries are pushed while user activation is active, Chromium's
 * History Manipulation Intervention will NOT skip `exitSlot` when the user
 * presses Back at root (`exitGuard -> exitSlot`), nor skip `base` when the
 * user presses Back while `ExitConfirmModal` is open (`exitSlot -> base`).
 */
function ensureRootCushion(allowWithOpenModals = false): boolean {
  if (
    !exitGuardEnabled ||
    exitConfirming ||
    exitConfirmed ||
    pendingProgrammaticBacks > 0
  ) {
    return false;
  }
  if (!allowWithOpenModals && modalStack.length > 0) {
    return false;
  }
  if (!hasUserActivation()) {
    return false;
  }

  const needReaderGuard = readerBackEnabled;
  const currentRole = getCurrentHistoryRole();
  if (currentRole === 'readerGuard') {
    lastKnownRole = 'readerGuard';
    return true;
  }
  if (currentRole === 'exitGuard') {
    if (needReaderGuard) {
      return pushRoleState('readerGuard', 0);
    }
    lastKnownRole = 'exitGuard';
    return true;
  }
  if (currentRole === 'exitSlot') {
    const guardOk = pushRoleState('exitGuard', 0);
    if (!guardOk) return false;
    if (needReaderGuard) {
      return pushRoleState('readerGuard', 0);
    }
    return true;
  }
  if (currentRole === null) {
    const slotOk = pushRoleState('exitSlot', 0);
    if (!slotOk) return false;
    const guardOk = pushRoleState('exitGuard', 0);
    if (!guardOk) return false;
    if (needReaderGuard) {
      return pushRoleState('readerGuard', 0);
    }
    return true;
  }
  return true;
}

function scheduleReconcile() {
  if (reconcileScheduled || typeof window === 'undefined') return;
  reconcileScheduled = true;
  queueMicrotask(() => {
    reconcileScheduled = false;
    reconcileHistory();
  });
}

function reconcileHistory() {
  if (typeof window === 'undefined') return;
  if (pendingProgrammaticBacks > 0) return;

  const targetDepth = modalStack.length;

  if (targetDepth > pushedDepth) {
    if (!hasUserActivation()) {
      return;
    }

    if (
      pushedDepth === 0 &&
      exitGuardEnabled &&
      !exitConfirming &&
      !exitConfirmed
    ) {
      ensureRootCushion(true);
    }

    const diff = targetDepth - pushedDepth;
    for (let i = 0; i < diff; i++) {
      if (pushRoleState('modal', pushedDepth + 1)) {
        pushedDepth += 1;
      } else {
        break;
      }
    }
  } else if (targetDepth < pushedDepth) {
    const diff = pushedDepth - targetDepth;
    pushedDepth = targetDepth;
    pendingProgrammaticBacks += 1;
    try {
      if (diff === 1) {
        window.history.back();
      } else {
        window.history.go(-diff);
      }
    } catch {
      pendingProgrammaticBacks = Math.max(0, pendingProgrammaticBacks - 1);
    }
  } else if (targetDepth === 0) {
    ensureRootCushion(false);
  }
}

function handleGlobalPopState() {
  const prevRole = lastKnownRole;
  const nextRole = getCurrentHistoryRole();
  lastKnownRole = nextRole;

  if (pendingProgrammaticBacks > 0) {
    pendingProgrammaticBacks -= 1;
    if (pendingProgrammaticBacks === 0) {
      scheduleReconcile();
    }
    return;
  }

  // Pressing Back Button or Back Gesture while ExitConfirmModal is open:
  // navigates `exitSlot -> base` (nextRole === null), dismisses the modal
  // cleanly, and keeps the user inside the app.
  if (exitConfirming) {
    exitConfirming = false;
    dismissByBackCallback?.();
    return;
  }

  if (modalStack.length > 0) {
    const top = modalStack.pop()!;
    pushedDepth = Math.max(0, pushedDepth - 1);
    top.onClose();
    scheduleReconcile();
    return;
  }

  // Pressing Back Button or Back Gesture while reading a Surah on mobile
  // (`readerGuard -> exitGuard`): opens the mobile index drawer.
  if (
    exitGuardEnabled &&
    !exitConfirmed &&
    prevRole === 'readerGuard' &&
    nextRole === 'exitGuard'
  ) {
    if (readerBackEnabled && readerBackCallback) {
      readerBackCallback();
    } else {
      exitConfirming = true;
      rootBackCallback?.();
    }
    return;
  }

  // Pressing Back Button or Back Gesture at root (`exitGuard -> exitSlot`):
  // opens ExitConfirmModal while resting on the pre-activated `exitSlot`.
  if (
    exitGuardEnabled &&
    !exitConfirmed &&
    prevRole === 'exitGuard' &&
    nextRole === 'exitSlot'
  ) {
    exitConfirming = true;
    rootBackCallback?.();
  }
}

function handleUserGesture(event: Event) {
  if (event.type === 'keydown' && (event as KeyboardEvent).key === 'Escape') {
    return;
  }
  lastGestureAt = Date.now();
  ensureRootCushion(false);
  if (modalStack.length > pushedDepth) {
    reconcileHistory();
  }
}

function handlePageShow(e: PageTransitionEvent) {
  if (e.persisted) {
    exitConfirmed = false;
    exitConfirming = false;
    pendingProgrammaticBacks = 0;
    pushedDepth = 0;
    modalStack.length = 0;
    lastKnownRole = getCurrentHistoryRole();
  }
}

function ensureGlobalListeners() {
  if (typeof window === 'undefined') return;
  if ('scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual';
  }
  if (!listenerAttached) {
    window.addEventListener('popstate', handleGlobalPopState);
    window.addEventListener('pageshow', handlePageShow);
    listenerAttached = true;
  }
  if (!gestureListenersAttached) {
    window.addEventListener('mousedown', handleUserGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('pointerup', handleUserGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('touchend', handleUserGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('click', handleUserGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', handleUserGesture, {
      capture: true,
      passive: true,
    });
    gestureListenersAttached = true;
  }
}

/**
 * Integrates any modal dialog with the browser/mobile Back Button & Back Gesture.
 * Opening pushes a user-activated history entry; pressing Back closes only the
 * topmost open modal. Closing via UI buttons pops the synthetic entry cleanly.
 */
export function useModalBackHandler(
  isOpen: boolean,
  onClose: () => void,
  lockScroll = true
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useBodyScrollLock(isOpen && lockScroll);

  useEffect(() => {
    if (!isOpen) return;
    ensureGlobalListeners();

    const entryId = nextModalId++;
    modalStack.push({
      id: entryId,
      onClose: () => onCloseRef.current(),
    });
    scheduleReconcile();

    return () => {
      const idx = modalStack.findIndex((entry) => entry.id === entryId);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
        scheduleReconcile();
      }
    };
  }, [isOpen]);
}

/**
 * Coordinates the root-level Exit Confirmation Modal (`ExitConfirmModal`) with
 * browser & mobile Back Button / Back Gesture support:
 * - Back at root (`exitGuard -> exitSlot`) opens the Exit Confirmation Modal.
 * - Back while Exit Confirmation Modal is open (`exitSlot -> base`) closes the
 *   modal cleanly and keeps the user inside the app.
 * - Clicking Stay / × / backdrop closes the modal and re-arms `exitGuard`.
 * - Clicking Confirm Exit exits cleanly past the base entry.
 */
export interface ReaderBackOptions {
  enabled: boolean;
  onReaderBack: () => void;
}

export function useExitConfirmationGuard(
  isConfirmOpen: boolean,
  onExitAttempt: () => void,
  onDismissByBack?: () => void,
  readerBackOptions?: ReaderBackOptions
): {
  confirmExit: (closeModalImmediate: () => void) => void;
  markStayInApp: () => void;
} {
  const onExitAttemptRef = useRef(onExitAttempt);
  onExitAttemptRef.current = onExitAttempt;

  const onDismissByBackRef = useRef(onDismissByBack);
  onDismissByBackRef.current = onDismissByBack;

  const onReaderBackRef = useRef(readerBackOptions?.onReaderBack);
  onReaderBackRef.current = readerBackOptions?.onReaderBack;

  useEffect(() => {
    exitGuardEnabled = true;
    rootBackCallback = () => onExitAttemptRef.current();
    dismissByBackCallback = () => onDismissByBackRef.current?.();
    clearRootRoleTagsIfStale();
    ensureGlobalListeners();

    return () => {
      exitGuardEnabled = false;
      rootBackCallback = null;
      dismissByBackCallback = null;
    };
  }, []);

  const readerBackIsEnabled = Boolean(readerBackOptions?.enabled);
  useEffect(() => {
    readerBackEnabled = readerBackIsEnabled;
    readerBackCallback = readerBackIsEnabled
      ? () => onReaderBackRef.current?.()
      : null;
    if (readerBackIsEnabled) {
      ensureRootCushion(false);
    }
    return () => {
      readerBackEnabled = false;
      readerBackCallback = null;
    };
  }, [readerBackIsEnabled]);

  useBodyScrollLock(isConfirmOpen);

  useEffect(() => {
    exitConfirming = isConfirmOpen;
  }, [isConfirmOpen]);

  const markStayInApp = useCallback(() => {
    exitConfirming = false;
    exitConfirmed = false;
    if (!hasUserActivation()) return;

    const currentRole = getCurrentHistoryRole();
    if (currentRole === 'exitSlot') {
      pushRoleState('exitGuard', 0);
      if (readerBackEnabled) {
        pushRoleState('readerGuard', 0);
      }
    } else if (currentRole === 'exitGuard') {
      if (readerBackEnabled) {
        pushRoleState('readerGuard', 0);
      } else {
        lastKnownRole = currentRole;
      }
    } else if (currentRole === null) {
      ensureRootCushion(false);
    } else {
      lastKnownRole = currentRole;
    }
  }, []);

  const confirmExit = useCallback((closeModalImmediate: () => void) => {
    exitConfirmed = true;
    exitConfirming = false;

    const currentRole = getCurrentHistoryRole();
    const currentPushed = pushedDepth;
    modalStack.length = 0;
    pushedDepth = 0;
    closeModalImmediate();

    let stepsBack = 1;
    if (currentRole === 'exitSlot') {
      stepsBack = 2;
    } else if (currentRole === 'exitGuard') {
      stepsBack = 3;
    } else if (currentRole === 'readerGuard') {
      stepsBack = 4;
    } else if (currentRole === 'modal') {
      stepsBack = currentPushed + (readerBackEnabled ? 4 : 3);
    }

    pendingProgrammaticBacks += 1;
    try {
      window.history.go(-stepsBack);
      window.setTimeout(() => {
        // Fallback when opened in a fresh tab with fewer than `stepsBack` entries
        if (pendingProgrammaticBacks > 0) {
          pendingProgrammaticBacks = 0;
          if (stepsBack > 1) {
            pendingProgrammaticBacks += 1;
            try {
              window.history.go(-(stepsBack - 1));
            } catch {
              pendingProgrammaticBacks = 0;
            }
          }
          try {
            window.close();
          } catch {
            // Browser may block window.close() for user-opened tabs
          }
          window.setTimeout(() => {
            exitConfirmed = false;
            lastKnownRole = getCurrentHistoryRole();
          }, 250);
        }
      }, 160);
    } catch {
      pendingProgrammaticBacks = Math.max(0, pendingProgrammaticBacks - 1);
      exitConfirmed = false;
    }
  }, []);

  return { confirmExit, markStayInApp };
}
