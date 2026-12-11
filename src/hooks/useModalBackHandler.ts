import { useCallback, useEffect, useRef } from 'react';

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

// Root Exit Guard state (sits strictly below modalStack in browser history)
let exitGuardArmed = false;
let exitGuardEnabled = false;
let exitConfirming = false;
let shouldReArmExitGuard = false;
let exitConfirmed = false;
let rootBackCallback: (() => void) | null = null;
let gestureListenersAttached = false;

function pushHistoryState(tag: Record<string, unknown>): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const baseState =
      window.history.state && typeof window.history.state === 'object'
        ? (window.history.state as Record<string, unknown>)
        : {};
    window.history.pushState(
      { ...baseState, ...tag },
      '',
      window.location.href
    );
    return true;
  } catch {
    return false;
  }
}

function tryArmExitGuard() {
  if (
    !exitGuardEnabled ||
    exitGuardArmed ||
    exitConfirming ||
    exitConfirmed ||
    modalStack.length > 0 ||
    pendingProgrammaticBacks > 0
  ) {
    return;
  }
  if (pushHistoryState({ quranExitGuard: true })) {
    exitGuardArmed = true;
    shouldReArmExitGuard = false;
  }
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
  // Wait for any in-flight history.back()/go() popstate before pushing or popping again
  if (pendingProgrammaticBacks > 0) return;

  const targetDepth = modalStack.length;

  // Ensure exit guard sits strictly beneath the first modal if not already armed
  if (
    targetDepth > 0 &&
    pushedDepth === 0 &&
    exitGuardEnabled &&
    !exitGuardArmed &&
    !exitConfirming &&
    !exitConfirmed
  ) {
    if (pushHistoryState({ quranExitGuard: true })) {
      exitGuardArmed = true;
      shouldReArmExitGuard = false;
    }
  }

  if (targetDepth > pushedDepth) {
    const diff = targetDepth - pushedDepth;
    for (let i = 0; i < diff; i++) {
      if (pushHistoryState({ quranAppModalDepth: pushedDepth + 1 })) {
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
    return;
  }

  // Re-arm exit guard cleanly after user cancels ExitConfirmModal
  if (
    targetDepth === 0 &&
    pushedDepth === 0 &&
    shouldReArmExitGuard &&
    !exitConfirming &&
    !exitConfirmed
  ) {
    tryArmExitGuard();
  }
}

function handleGlobalPopState() {
  if (pendingProgrammaticBacks > 0) {
    pendingProgrammaticBacks -= 1;
    if (pendingProgrammaticBacks === 0) {
      scheduleReconcile();
    }
    return;
  }

  if (modalStack.length > 0) {
    const top = modalStack.pop()!;
    pushedDepth = Math.max(0, pushedDepth - 1);
    top.onClose();
    scheduleReconcile();
    return;
  }

  if (exitGuardArmed) {
    exitGuardArmed = false;
    if (!exitConfirmed && exitGuardEnabled) {
      exitConfirming = true;
      rootBackCallback?.();
    }
  }
}

function handleFirstGesture() {
  tryArmExitGuard();
}

function handlePageShow(e: PageTransitionEvent) {
  if (e.persisted) {
    exitConfirmed = false;
    exitConfirming = false;
    exitGuardArmed = false;
    pendingProgrammaticBacks = 0;
    pushedDepth = 0;
    modalStack.length = 0;
  }
}

function ensureGlobalListeners() {
  if (typeof window === 'undefined') return;
  if (!listenerAttached) {
    window.addEventListener('popstate', handleGlobalPopState);
    window.addEventListener('pageshow', handlePageShow);
    listenerAttached = true;
  }
  if (!gestureListenersAttached) {
    window.addEventListener('click', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('touchend', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstGesture, { capture: true, passive: true });
    gestureListenersAttached = true;
  }
}

/**
 * Integrates any modal dialog with the browser/mobile Back Button & Back Gesture.
 * Opening pushes a history entry; pressing Back closes only the topmost open modal.
 * Closing via UI buttons pops the synthetic entry cleanly without double-triggering.
 */
export function useModalBackHandler(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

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
 * Coordinates the root-level exit confirmation prompt when the user presses
 * browser/mobile Back at the root screen (with no other modal open).
 */
export function useExitConfirmationGuard(
  isConfirmOpen: boolean,
  onExitAttempt: () => void
): {
  confirmExit: (closeModalImmediate: () => void) => void;
  markStayInApp: () => void;
} {
  const onExitAttemptRef = useRef(onExitAttempt);
  onExitAttemptRef.current = onExitAttempt;

  useEffect(() => {
    exitGuardEnabled = true;
    rootBackCallback = () => onExitAttemptRef.current();
    ensureGlobalListeners();
    tryArmExitGuard();

    return () => {
      exitGuardEnabled = false;
      rootBackCallback = null;
    };
  }, []);

  useEffect(() => {
    exitConfirming = isConfirmOpen;
  }, [isConfirmOpen]);

  const markStayInApp = useCallback(() => {
    exitConfirming = false;
    exitConfirmed = false;
    shouldReArmExitGuard = true;
    scheduleReconcile();
  }, []);

  const confirmExit = useCallback((closeModalImmediate: () => void) => {
    exitConfirmed = true;
    exitConfirming = false;
    exitGuardArmed = false;
    shouldReArmExitGuard = false;

    const currentPushed = pushedDepth;
    modalStack.length = 0;
    pushedDepth = 0;
    closeModalImmediate();

    // Jump back past both the modal entry and base app entry to exit cleanly
    const stepsBack = currentPushed + 1;
    pendingProgrammaticBacks += 1;
    try {
      window.history.go(-stepsBack);
      window.setTimeout(() => {
        // Fallback when opened in a fresh tab with fewer than `stepsBack` entries
        if (pendingProgrammaticBacks > 0) {
          pendingProgrammaticBacks = 0;
          if (currentPushed > 0) {
            pendingProgrammaticBacks += 1;
            try {
              window.history.back();
            } catch {
              pendingProgrammaticBacks = 0;
            }
          }
        }
      }, 160);
    } catch {
      pendingProgrammaticBacks = Math.max(0, pendingProgrammaticBacks - 1);
    }
  }, []);

  return { confirmExit, markStayInApp };
}
