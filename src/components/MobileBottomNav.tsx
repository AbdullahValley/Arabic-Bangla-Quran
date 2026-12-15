import React from 'react';
import {
  ChevronsDown,
  ChevronsLeft,
  List,
  Minus,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  MAX_AUTOSCROLL_SPEED,
  MIN_AUTOSCROLL_SPEED,
} from '../hooks/useAutoScroll';
import type { ThemeMode } from '../types/quran';
import { toBengaliDigits } from '../utils/quranMerge';
import {
  buildWhatsAppDeepLink,
  WHATSAPP_APP_HELP_MESSAGE,
} from '../utils/whatsappLink';

interface MobileBottomNavProps {
  theme: ThemeMode;
  visible?: boolean;
  indexActive: boolean;
  audioActive: boolean;
  settingsActive: boolean;
  autoScrollOpen: boolean;
  autoScrollPlaying: boolean;
  autoScrollSpeed: number;
  autoScrollRemainingSeconds: number | null;
  onOpenIndex: () => void;
  onStartAutoScroll: () => void;
  onOpenAudioController: () => void;
  onOpenSettings: () => void;
  onToggleAutoScrollPlayPause: () => void;
  onAutoScrollStepBack: () => void;
  onAutoScrollDecreaseSpeed: () => void;
  onAutoScrollIncreaseSpeed: () => void;
  onCloseAutoScroll: () => void;
}

function formatRemainingTimeBn(seconds: number | null): string {
  if (seconds === null || seconds <= 0) {
    return 'শেষ প্রান্ত';
  }
  if (seconds < 60) {
    return `${toBengaliDigits(seconds)} সেকেন্ড বাকি`;
  }
  const mins = Math.floor(seconds / 60);
  return `${toBengaliDigits(mins)} মিনিট বাকি`;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  theme,
  visible = true,
  indexActive,
  audioActive,
  settingsActive,
  autoScrollOpen,
  autoScrollPlaying,
  autoScrollSpeed,
  autoScrollRemainingSeconds,
  onOpenIndex,
  onStartAutoScroll,
  onOpenAudioController,
  onOpenSettings,
  onToggleAutoScrollPlayPause,
  onAutoScrollStepBack,
  onAutoScrollDecreaseSpeed,
  onAutoScrollIncreaseSpeed,
  onCloseAutoScroll,
}) => {
  const navSurfaceClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1]/95 border-[#E2D8C5] text-[#4B443B] shadow-[0_-4px_20px_-6px_rgba(45,34,18,0.14)]'
      : theme === 'white'
        ? 'bg-white/95 border-neutral-200 text-neutral-600 shadow-[0_-4px_20px_-6px_rgba(0,0,0,0.08)]'
        : 'bg-[#181614]/95 border-[#2D2823] text-[#A39A8C] shadow-[0_-6px_24px_-6px_rgba(0,0,0,0.65)]';

  const activeItemClass =
    theme === 'dark'
      ? 'text-emerald-400 bg-emerald-950/35'
      : 'text-[#14532D] bg-[#14532D]/8';

  const idleHoverClass =
    theme === 'dark'
      ? 'active:bg-[#24201C]'
      : theme === 'white'
        ? 'active:bg-neutral-100'
        : 'active:bg-[#EFE8D8]';

  const controllerBarClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1]/95 border-[#E2D8C5] text-[#3B352D] shadow-[0_-2px_14px_-6px_rgba(45,34,18,0.12)]'
      : theme === 'white'
        ? 'bg-white/95 border-neutral-200 text-neutral-800 shadow-[0_-2px_14px_-6px_rgba(0,0,0,0.08)]'
        : 'bg-[#181614]/95 border-[#2D2823] text-[#D8D0C2] shadow-[0_-4px_18px_-6px_rgba(0,0,0,0.7)]';

  const controllerBtnClass =
    theme === 'dark'
      ? 'hover:bg-white/10 active:bg-white/15'
      : 'hover:bg-black/5 active:bg-black/10';

  if (autoScrollOpen) {
    const remainingText = formatRemainingTimeBn(autoScrollRemainingSeconds);
    return (
      <div
        role="region"
        aria-label="অটো স্ক্রল কন্ট্রোলার"
        className={`no-print fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md sm:hidden ${controllerBarClass}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex h-10 items-center justify-between px-1">
          <div className="flex items-center">
            <button
              type="button"
              onClick={onToggleAutoScrollPlayPause}
              aria-label={
                autoScrollPlaying ? 'অটো স্ক্রল বিরতি দিন' : 'অটো স্ক্রল চালু করুন'
              }
              className={`flex h-10 w-9 items-center justify-center rounded-md transition-colors ${controllerBtnClass}`}
            >
              {autoScrollPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onAutoScrollStepBack}
              aria-label="কিছুটা উপরে স্ক্রল করুন"
              title="কিছুটা উপরে ফিরুন"
              className={`flex h-10 w-8 items-center justify-center rounded-md transition-colors ${controllerBtnClass}`}
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onAutoScrollDecreaseSpeed}
              disabled={autoScrollSpeed <= MIN_AUTOSCROLL_SPEED}
              aria-label="স্ক্রল গতি কমান"
              className={`flex h-10 w-8 items-center justify-center rounded-md transition-colors disabled:opacity-35 ${controllerBtnClass}`}
            >
              <Minus className="h-4 w-4" />
            </button>
          </div>

          <div className="min-w-0 flex-1 px-1 text-center">
            <div className="font-book-serif truncate text-[11px] font-medium tabular-nums tracking-tight">
              {autoScrollPlaying
                ? `${remainingText} · গতি ${toBengaliDigits(autoScrollSpeed)}`
                : `বিরতি · ${remainingText}`}
            </div>
          </div>

          <div className="flex items-center">
            <button
              type="button"
              onClick={onAutoScrollIncreaseSpeed}
              disabled={autoScrollSpeed >= MAX_AUTOSCROLL_SPEED}
              aria-label="স্ক্রল গতি বাড়ান"
              className={`flex h-10 w-8 items-center justify-center rounded-md transition-colors disabled:opacity-35 ${controllerBtnClass}`}
            >
              <Plus className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onCloseAutoScroll}
              aria-label="অটো স্ক্রল বন্ধ করুন"
              className={`flex h-10 w-9 items-center justify-center rounded-md transition-colors ${controllerBtnClass}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <nav
      aria-label="মোবাইল নিচের মেনু"
      aria-hidden={!visible}
      className={`no-print fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md transition-transform duration-300 ease-out sm:hidden ${
        visible ? 'translate-y-0' : 'pointer-events-none translate-y-full'
      } ${navSurfaceClass}`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid h-14 grid-cols-4 items-stretch">
        <button
          type="button"
          onClick={onOpenIndex}
          aria-pressed={indexActive}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
            indexActive ? activeItemClass : idleHoverClass
          }`}
        >
          <List className="h-[19px] w-[19px] shrink-0" />
          <span className="font-book-serif text-[11px] leading-none font-medium whitespace-nowrap">
            সূচিপত্র
          </span>
        </button>

        {indexActive ? (
          (() => {
            const waLink = buildWhatsAppDeepLink(WHATSAPP_APP_HELP_MESSAGE);
            return (
              <a
                href={waLink.href}
                target={waLink.openInNewTab ? '_blank' : undefined}
                rel={waLink.openInNewTab ? 'noopener noreferrer' : undefined}
                aria-label="সহায়তার জন্য WhatsApp করুন"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${idleHoverClass}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="h-[19px] w-[19px] shrink-0 fill-current"
                >
                  <path d="M12.03 2C6.51 2 2.04 6.47 2.04 11.99c0 1.76.46 3.48 1.33 5l-1.41 5.15 5.27-1.38a9.95 9.95 0 0 0 4.8 1.23h.01c5.51 0 9.99-4.48 9.99-10C22.03 6.47 17.55 2 12.03 2Zm5.81 14.17c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.2-1.18-1.57-1.18-3 0-1.42.74-2.12 1.01-2.41.26-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.59.83 2.03.9 2.18.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.02 1.12 1 2.07 1.31 2.37 1.46.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.34.08.13.08.72-.16 1.4Z" />
                </svg>
                <span className="font-book-serif text-[11px] leading-none font-medium whitespace-nowrap">
                  সহায়তা
                </span>
              </a>
            );
          })()
        ) : (
          <button
            type="button"
            onClick={onStartAutoScroll}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${idleHoverClass}`}
          >
            <ChevronsDown className="h-[19px] w-[19px] shrink-0" />
            <span className="font-book-serif text-[11px] leading-none font-medium whitespace-nowrap">
              অটো স্ক্রল
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenAudioController}
          aria-pressed={audioActive}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
            audioActive ? activeItemClass : idleHoverClass
          }`}
        >
          <Play className="h-[19px] w-[19px] shrink-0" />
          <span className="font-book-serif text-[11px] leading-none font-medium whitespace-nowrap">
            তিলাওয়াত
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-pressed={settingsActive}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
            settingsActive ? activeItemClass : idleHoverClass
          }`}
        >
          <SlidersHorizontal className="h-[19px] w-[19px] shrink-0" />
          <span className="font-book-serif text-[11px] leading-none font-medium whitespace-nowrap">
            সেটিংস
          </span>
        </button>
      </div>
    </nav>
  );
};
