import React, { useEffect, useState } from 'react';
import { SlidersHorizontal, SkipBack, SkipForward, X } from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import {
  BISMILLAH_AYAH,
  getReciterInfo,
  type AudioPlayMode,
  type AudioTarget,
  type ReciterId,
} from '../types/audio';
import type { MergedSurah, ThemeMode } from '../types/quran';
import { getReciterLabel } from '../utils/i18n';
import { AyahPlayButton } from './AyahPlayButton';

interface AudioMiniPlayerProps {
  mode: AudioPlayMode;
  isMiniPlayerVisible: boolean;
  activeTarget: AudioTarget | null;
  surahs: MergedSurah[];
  isPlaying: boolean;
  isBuffering: boolean;
  progress: number;
  subscribeProgress: (listener: (ratio: number) => void) => () => void;
  queuePosition: {
    index: number;
    total: number;
    rangePass: number;
    ayahIndex?: number;
    ayahTotal?: number;
  };
  prefetchProgress: { done: number; total: number } | null;
  playbackRate: number;
  reciterId: ReciterId;
  theme: ThemeMode;
  onTogglePlayPause: () => void;
  onPrevAyah: () => void;
  onNextAyah: () => void;
  onSeekRatio: (ratio: number) => void;
  onOpenController: () => void;
  onStop: () => void;
  bottomNavVisible?: boolean;
  autoScrollOpen?: boolean;
}

export const AudioMiniPlayer: React.FC<AudioMiniPlayerProps> = ({
  mode,
  isMiniPlayerVisible,
  activeTarget,
  surahs,
  isPlaying,
  isBuffering,
  progress,
  subscribeProgress,
  queuePosition,
  prefetchProgress,
  playbackRate,
  reciterId,
  theme,
  onTogglePlayPause,
  onPrevAyah,
  onNextAyah,
  onSeekRatio,
  onOpenController,
  onStop,
  bottomNavVisible = true,
  autoScrollOpen = false,
}) => {
  const { lang, uiFontClass, copy, n, surahName } = useAppLanguage();
  const [liveProgress, setLiveProgress] = useState(progress);

  useEffect(() => {
    setLiveProgress(progress);
  }, [progress]);

  useEffect(() => {
    if (!isMiniPlayerVisible) return;
    return subscribeProgress((ratio) => {
      setLiveProgress(ratio);
    });
  }, [isMiniPlayerVisible, subscribeProgress]);

  if (!isMiniPlayerVisible || !activeTarget) return null;

  const surah = surahs.find((s) => s.id === activeTarget.surahId);
  const reciter = getReciterInfo(reciterId);
  const surface =
    theme === 'paper'
      ? 'bg-[#FBF8F1]/95 border-[#DFD5C3] text-[#1C1917] shadow-[0_-8px_30px_-10px_rgba(45,34,18,0.18)]'
      : theme === 'white'
        ? 'bg-white/95 border-neutral-200 text-neutral-900 shadow-[0_-8px_30px_-10px_rgba(0,0,0,0.12)]'
        : 'bg-[#1B1815]/95 border-[#332D27] text-[#EAE4D7] shadow-[0_-10px_35px_-10px_rgba(0,0,0,0.75)]';

  const muted =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  return (
    <div
      className={`${uiFontClass} no-print fixed inset-x-0 z-40 border-t backdrop-blur-md transition-[bottom,transform] duration-300 ease-out sm:bottom-0 ${
        autoScrollOpen ? 'bottom-10' : bottomNavVisible ? 'bottom-14' : 'bottom-0'
      } ${surface}`}
      style={{
        paddingBottom:
          !bottomNavVisible && !autoScrollOpen
            ? 'env(safe-area-inset-bottom, 0px)'
            : undefined,
      }}
    >
      {/* Interactive scrubbable progress bar (always LTR so pointer coordinates match fill) */}
      <div
        dir="ltr"
        role="slider"
        aria-label={copy.audioSliderAria}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(liveProgress * 100)}
        tabIndex={0}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width > 0) {
            onSeekRatio((e.clientX - rect.left) / rect.width);
          }
        }}
        className={`h-1.5 w-full cursor-pointer ${
          theme === 'dark' ? 'bg-[#2C2722]' : 'bg-black/10'
        }`}
      >
        <div
          className={`h-full transition-[width] duration-150 ${
            theme === 'dark' ? 'bg-emerald-500' : 'bg-[#1F6B3B]'
          }`}
          style={{ width: `${Math.round(liveProgress * 100)}%` }}
        />
      </div>

      <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-2 sm:px-5">
        {/* Surah & Ayah Info */}
        <div className="min-w-0 flex-1">
          <div className={`${uiFontClass} flex items-center gap-1.5 truncate text-xs font-semibold sm:text-sm`}>
            <span className="truncate">
              {surah
                ? `${n(surah.id)}. ${surahName(surah)}`
                : copy.surahLabel(activeTarget.surahId)}
            </span>
            <span>·</span>
            <span className="shrink-0">
              {activeTarget.ayah === BISMILLAH_AYAH
                ? copy.audioBismillahLabel
                : `${copy.ayahWord} ${n(activeTarget.ayah)}`}
            </span>
          </div>
          <div className={`flex items-center gap-1.5 truncate text-[11px] ${muted}`}>
            <span className="truncate">{getReciterLabel(reciter, lang, 'full')}</span>
            {activeTarget.ayah !== BISMILLAH_AYAH &&
              (queuePosition.ayahTotal ?? queuePosition.total) > 0 && (
                <>
                  <span>·</span>
                  <span className="shrink-0 tabular-nums">
                    {copy.audioQueuePosition(
                      queuePosition.ayahTotal != null
                        ? queuePosition.ayahIndex ?? 1
                        : queuePosition.index + 1,
                      queuePosition.ayahTotal ?? queuePosition.total
                    )}
                  </span>
                </>
              )}
            {playbackRate !== 1 && (
              <>
                <span>·</span>
                <span className="shrink-0">{n(playbackRate)}x</span>
              </>
            )}
            {prefetchProgress && (
              <>
                <span>·</span>
                <span className="shrink-0">
                  {copy.audioCachedProgress(prefetchProgress.done, prefetchProgress.total)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onPrevAyah}
            disabled={queuePosition.index <= 0}
            aria-label={copy.audioPrevAria}
            className="rounded-full p-2 transition-colors hover:bg-black/5 disabled:opacity-35 dark:hover:bg-white/10"
          >
            <SkipBack className="h-4 w-4 rtl:rotate-180" />
          </button>

          <AyahPlayButton
            isActive={true}
            isPlaying={isPlaying}
            isBuffering={isBuffering}
            progress={liveProgress}
            theme={theme}
            onClick={onTogglePlayPause}
            ariaLabel={isPlaying ? copy.audioPauseAria : copy.audioPlayAria}
          />

          <button
            type="button"
            onClick={onNextAyah}
            disabled={
              mode === 'single' &&
              queuePosition.total > 0 &&
              queuePosition.index >= queuePosition.total - 1
            }
            aria-label={copy.audioNextAria}
            className="rounded-full p-2 transition-colors hover:bg-black/5 disabled:opacity-35 dark:hover:bg-white/10"
          >
            <SkipForward className="h-4 w-4 rtl:rotate-180" />
          </button>

          <button
            type="button"
            onClick={onOpenController}
            aria-label={copy.audioControlsBtnTitle}
            title={copy.audioControlsBtnTitle}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors ${
              theme === 'dark'
                ? 'border-[#332D27] hover:bg-[#24201B]'
                : theme === 'paper'
                  ? 'border-[#DFD5C3] hover:bg-[#EFE8D8]'
                  : 'border-neutral-200 hover:bg-neutral-100'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{copy.audioControlsBtnTitle}</span>
          </button>

          <button
            type="button"
            onClick={onStop}
            aria-label={copy.audioStopAria}
            title={copy.audioStopAria}
            className={`rounded-full p-2 transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${muted}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
