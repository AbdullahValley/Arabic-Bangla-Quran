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

interface MobileBottomNavProps {
  theme: ThemeMode;
  visible?: boolean;
  indexActive: boolean;
  audioActive: boolean;
  settingsActive: boolean;
  autoScrollOpen: boolean;
  autoScrollPlaying: boolean;
  autoScrollSpeed: number;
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

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  theme,
  visible = true,
  indexActive,
  audioActive,
  settingsActive,
  autoScrollOpen,
  autoScrollPlaying,
  autoScrollSpeed,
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
    theme === 'dark'
      ? 'bg-[#153022]/98 border-emerald-700/60 text-[#EAE4D7] shadow-[0_-6px_24px_-6px_rgba(0,0,0,0.75)]'
      : 'bg-[#14532D]/98 border-[#0F3F22] text-white shadow-[0_-6px_22px_-6px_rgba(20,83,45,0.35)]';

  if (autoScrollOpen) {
    return (
      <div
        role="region"
        aria-label="অটো স্ক্রল কন্ট্রোলার"
        className={`no-print fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md sm:hidden ${controllerBarClass}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex h-14 items-center justify-between px-1.5">
          <div className="flex items-center">
            <button
              type="button"
              onClick={onToggleAutoScrollPlayPause}
              aria-label={
                autoScrollPlaying ? 'অটো স্ক্রল বিরতি দিন' : 'অটো স্ক্রল চালু করুন'
              }
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md transition-colors hover:bg-white/10 active:bg-white/20"
            >
              {autoScrollPlaying ? (
                <Pause className="h-5 w-5" />
              ) : (
                <Play className="h-5 w-5" />
              )}
            </button>

            <button
              type="button"
              onClick={onAutoScrollStepBack}
              aria-label="কিছুটা উপরে স্ক্রল করুন"
              title="কিছুটা উপরে ফিরুন"
              className="flex min-h-[44px] min-w-[42px] items-center justify-center rounded-md transition-colors hover:bg-white/10 active:bg-white/20"
            >
              <ChevronsLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onAutoScrollDecreaseSpeed}
              disabled={autoScrollSpeed <= MIN_AUTOSCROLL_SPEED}
              aria-label="স্ক্রল গতি কমান"
              className="flex min-h-[44px] min-w-[42px] items-center justify-center rounded-md transition-colors hover:bg-white/10 active:bg-white/20 disabled:opacity-35"
            >
              <Minus className="h-5 w-5" />
            </button>
          </div>

          <div className="min-w-0 flex-1 px-1 text-center">
            <div className="font-book-serif truncate text-xs font-medium tracking-tight">
              {autoScrollPlaying ? 'অটো স্ক্রল' : 'বিরতি'} · গতি{' '}
              {toBengaliDigits(autoScrollSpeed)}
            </div>
          </div>

          <div className="flex items-center">
            <button
              type="button"
              onClick={onAutoScrollIncreaseSpeed}
              disabled={autoScrollSpeed >= MAX_AUTOSCROLL_SPEED}
              aria-label="স্ক্রল গতি বাড়ান"
              className="flex min-h-[44px] min-w-[42px] items-center justify-center rounded-md transition-colors hover:bg-white/10 active:bg-white/20 disabled:opacity-35"
            >
              <Plus className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onCloseAutoScroll}
              aria-label="অটো স্ক্রল বন্ধ করুন"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md transition-colors hover:bg-white/10 active:bg-white/20"
            >
              <X className="h-5 w-5" />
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
