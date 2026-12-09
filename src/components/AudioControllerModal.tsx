import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDown,
  Globe,
  PlayCircle,
  Repeat,
  RotateCw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import type { AudioConfig } from '../types/audio';
import type { MergedSurah, ThemeMode } from '../types/quran';
import { toBengaliDigits } from '../utils/quranMerge';

interface AudioControllerModalProps {
  open: boolean;
  onClose: () => void;
  surahs: MergedSurah[];
  defaultSurah: MergedSurah;
  config: AudioConfig;
  theme: ThemeMode;
  onStartPlayback: (nextConfig: AudioConfig) => void;
}

const SPEED_OPTIONS = [
  { value: 0.5, label: '0.5x (ধীরে)' },
  { value: 0.75, label: '0.75x' },
  { value: 1, label: 'Normal' },
  { value: 1.25, label: '1.25x' },
  { value: 1.5, label: '1.5x' },
  { value: 1.75, label: '1.75x' },
  { value: 2, label: '2.0x (দ্রুত)' },
];

const RANGE_REPEAT_OPTIONS = [
  { value: 1, label: '1 time' },
  { value: 2, label: '2 times' },
  { value: 3, label: '3 times' },
  { value: 5, label: '5 times' },
  { value: 10, label: '10 times' },
  { value: 0, label: 'Loop (অবিরাম)' },
];

const AYAH_REPEAT_OPTIONS = [
  { value: 1, label: '1 time' },
  { value: 2, label: '2 times' },
  { value: 3, label: '3 times' },
  { value: 5, label: '5 times' },
  { value: 10, label: '10 times' },
];

export const AudioControllerModal: React.FC<AudioControllerModalProps> = ({
  open,
  onClose,
  surahs,
  defaultSurah,
  config,
  theme,
  onStartPlayback,
}) => {
  const [draft, setDraft] = useState<AudioConfig>(config);

  useEffect(() => {
    if (!open) return;
    const total = defaultSurah.ayahCount || defaultSurah.ayahs.length || 1;
    setDraft({
      ...config,
      startSurahId: defaultSurah.id,
      startAyah: 1,
      endSurahId: defaultSurah.id,
      endAyah: total,
    });
  }, [open, defaultSurah, config]);

  const startSurah = useMemo(
    () => surahs.find((s) => s.id === draft.startSurahId) ?? defaultSurah,
    [surahs, draft.startSurahId, defaultSurah]
  );

  const endSurah = useMemo(
    () => surahs.find((s) => s.id === draft.endSurahId) ?? defaultSurah,
    [surahs, draft.endSurahId, defaultSurah]
  );

  if (!open) return null;

  const surface =
    theme === 'paper'
      ? 'bg-[#FBF8F1] text-[#1C1917] border-[#E2D8C5]'
      : theme === 'white'
        ? 'bg-white text-neutral-900 border-neutral-200'
        : 'bg-[#181614] text-[#EAE4D7] border-[#2D2823]';

  const muted =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const borderCol =
    theme === 'paper'
      ? 'border-[#E7DEC9]'
      : theme === 'white'
        ? 'border-neutral-200/80'
        : 'border-[#2B2621]';

  const selectBg =
    theme === 'dark'
      ? 'bg-[#221E1A] text-[#EAE4D7] border-[#38312A]'
      : theme === 'paper'
        ? 'bg-[#F3ECE0] text-[#1C1917] border-[#DFD5C3]'
        : 'bg-neutral-100 text-neutral-900 border-neutral-200';

  const startAyahCount = startSurah.ayahCount || startSurah.ayahs.length || 1;
  const endAyahCount = endSurah.ayahCount || endSurah.ayahs.length || 1;

  const handleStartSurahChange = (nextSurahId: number) => {
    const s = surahs.find((x) => x.id === nextSurahId);
    const maxAyah = s ? s.ayahCount || s.ayahs.length : 1;
    setDraft((prev) => {
      const nextEndSurahId = prev.endSurahId < nextSurahId ? nextSurahId : prev.endSurahId;
      const nextEndSurah = surahs.find((x) => x.id === nextEndSurahId);
      const nextEndAyah =
        nextEndSurahId === nextSurahId
          ? maxAyah
          : Math.min(prev.endAyah, nextEndSurah ? nextEndSurah.ayahCount : prev.endAyah);
      return {
        ...prev,
        startSurahId: nextSurahId,
        startAyah: 1,
        endSurahId: nextEndSurahId,
        endAyah: nextEndAyah,
      };
    });
  };

  const handleStartAyahChange = (nextAyah: number) => {
    setDraft((prev) => ({
      ...prev,
      startAyah: nextAyah,
      endAyah:
        prev.endSurahId === prev.startSurahId && prev.endAyah < nextAyah
          ? nextAyah
          : prev.endAyah,
    }));
  };

  const handleEndSurahChange = (nextEndSurahId: number) => {
    const s = surahs.find((x) => x.id === nextEndSurahId);
    const maxAyah = s ? s.ayahCount || s.ayahs.length : 1;
    setDraft((prev) => ({
      ...prev,
      endSurahId: Math.max(prev.startSurahId, nextEndSurahId),
      endAyah:
        nextEndSurahId === prev.startSurahId
          ? Math.max(prev.startAyah, maxAyah)
          : maxAyah,
    }));
  };

  const handleEndAyahChange = (nextAyah: number) => {
    setDraft((prev) => ({
      ...prev,
      endAyah:
        prev.endSurahId === prev.startSurahId
          ? Math.max(prev.startAyah, nextAyah)
          : nextAyah,
    }));
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audio-controller-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`font-book-serif w-full max-w-md rounded-t-2xl border shadow-2xl transition-all sm:rounded-2xl ${surface}`}
      >
        {/* Top sheet drag pill + Title */}
        <div className="relative flex flex-col items-center px-5 pt-3 pb-2">
          <div
            className={`mb-2.5 h-1 w-9 rounded-full ${
              theme === 'dark' ? 'bg-[#3D3730]' : 'bg-neutral-300'
            }`}
          />
          <h2
            id="audio-controller-title"
            className="font-book-serif text-lg font-bold tracking-tight"
          >
            কুরআন তিলাওয়াত শুনুন
          </h2>
          <p className={`mt-0.5 text-xs ${muted}`}>
            শাইখ মাহমূদ খলিল আল-হুসারি
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className={`absolute top-3.5 right-4 rounded-full p-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${muted}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Options list matching reference image */}
        <div className={`divide-y px-5 text-sm ${borderCol}`}>
          {/* 1. শুরু (Start Surah & Ayah) */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <SkipBack className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">শুরু</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <select
                  aria-label="শুরুর সূরা"
                  value={draft.startSurahId}
                  onChange={(e) => handleStartSurahChange(Number(e.target.value))}
                  className={`font-book-serif max-w-[140px] appearance-none rounded-md border py-1.5 pr-6 pl-2.5 text-[13px] font-medium outline-none ${selectBg}`}
                >
                  {surahs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.serialBn}. {s.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className={`pointer-events-none absolute top-2 right-1.5 h-3.5 w-3.5 ${muted}`} />
              </div>
              <div className="relative">
                <select
                  aria-label="শুরুর আয়াত"
                  value={draft.startAyah}
                  onChange={(e) => handleStartAyahChange(Number(e.target.value))}
                  className={`font-book-serif appearance-none rounded-md border py-1.5 pr-6 pl-2.5 text-[13px] font-semibold tabular-nums outline-none ${selectBg}`}
                >
                  {Array.from({ length: startAyahCount }, (_, idx) => idx + 1).map((a) => (
                    <option key={a} value={a}>
                      {toBengaliDigits(draft.startSurahId)}:{toBengaliDigits(a)}
                    </option>
                  ))}
                </select>
                <ChevronDown className={`pointer-events-none absolute top-2 right-1.5 h-3.5 w-3.5 ${muted}`} />
              </div>
            </div>
          </div>

          {/* 2. শেষ (End Surah & Ayah) */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <SkipForward className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">শেষ</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <select
                  aria-label="শেষ সূরা"
                  value={draft.endSurahId}
                  onChange={(e) => handleEndSurahChange(Number(e.target.value))}
                  className={`font-book-serif max-w-[140px] appearance-none rounded-md border py-1.5 pr-6 pl-2.5 text-[13px] font-medium outline-none ${selectBg}`}
                >
                  {surahs
                    .filter((s) => s.id >= draft.startSurahId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.serialBn}. {s.name}
                      </option>
                    ))}
                </select>
                <ChevronDown className={`pointer-events-none absolute top-2 right-1.5 h-3.5 w-3.5 ${muted}`} />
              </div>
              <div className="relative">
                <select
                  aria-label="শেষ আয়াত"
                  value={draft.endAyah}
                  onChange={(e) => handleEndAyahChange(Number(e.target.value))}
                  className={`font-book-serif appearance-none rounded-md border py-1.5 pr-6 pl-2.5 text-[13px] font-semibold tabular-nums outline-none ${selectBg}`}
                >
                  {Array.from({ length: endAyahCount }, (_, idx) => idx + 1)
                    .filter((a) => draft.endSurahId > draft.startSurahId || a >= draft.startAyah)
                    .map((a) => (
                      <option key={a} value={a}>
                        {toBengaliDigits(draft.endSurahId)}:{toBengaliDigits(a)}
                      </option>
                    ))}
                </select>
                <ChevronDown className={`pointer-events-none absolute top-2 right-1.5 h-3.5 w-3.5 ${muted}`} />
              </div>
            </div>
          </div>

          {/* 3. ধীরে/দ্রুত শুনুন (Playback Speed) */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <PlayCircle className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">ধীরে/দ্রুত শুনুন</span>
            </div>
            <div className="relative">
              <select
                aria-label="তিলাওয়াতের গতি"
                value={draft.playbackRate}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, playbackRate: Number(e.target.value) }))
                }
                className={`font-book-serif appearance-none rounded-md border py-1 pr-6 pl-2.5 text-xs font-medium outline-none ${selectBg}`}
              >
                {SPEED_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className={`pointer-events-none absolute top-1.5 right-1.5 h-3.5 w-3.5 ${muted}`} />
            </div>
          </div>

          {/* 4. Play selected range */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <RotateCw className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">Play selected range</span>
            </div>
            <div className="relative flex items-center">
              <select
                aria-label="Play selected range"
                value={draft.rangeRepeat}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, rangeRepeat: Number(e.target.value) }))
                }
                className={`font-book-serif appearance-none rounded-md border py-1 pr-6 pl-2.5 text-xs font-medium outline-none ${selectBg}`}
              >
                {RANGE_REPEAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronRight className={`pointer-events-none absolute top-1.5 right-1.5 h-3.5 w-3.5 ${muted}`} />
            </div>
          </div>

          {/* 5. Play each ayah */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <Repeat className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">Play each ayah</span>
            </div>
            <div className="relative flex items-center">
              <select
                aria-label="Play each ayah"
                value={draft.ayahRepeat}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, ayahRepeat: Number(e.target.value) }))
                }
                className={`font-book-serif appearance-none rounded-md border py-1 pr-6 pl-2.5 text-xs font-medium outline-none ${selectBg}`}
              >
                {AYAH_REPEAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronRight className={`pointer-events-none absolute top-1.5 right-1.5 h-3.5 w-3.5 ${muted}`} />
            </div>
          </div>

          {/* 6. ডাউনলোড না করেই স্ট্রিম করুন */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <Globe className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">ডাউনলোড না করেই স্ট্রিম করুন</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.streamWithoutDownload}
              aria-label="ডাউনলোড না করেই স্ট্রিম করুন"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  streamWithoutDownload: !prev.streamWithoutDownload,
                }))
              }
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                draft.streamWithoutDownload
                  ? theme === 'dark'
                    ? 'bg-emerald-900/80'
                    : 'bg-[#BCD3C2]'
                  : theme === 'dark'
                    ? 'bg-[#2C2722]'
                    : 'bg-neutral-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full shadow-sm transition-transform ${
                  draft.streamWithoutDownload
                    ? `translate-x-6 ${theme === 'dark' ? 'bg-emerald-400' : 'bg-[#357A4A]'}`
                    : 'translate-x-1 bg-white'
                }`}
              />
            </button>
          </div>

          {/* 7. তিলাওয়াতের সময় স্ক্রল করুন */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <ChevronsDown className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">তিলাওয়াতের সময় স্ক্রল করুন</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.scrollWhilePlaying}
              aria-label="তিলাওয়াতের সময় স্ক্রল করুন"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  scrollWhilePlaying: !prev.scrollWhilePlaying,
                }))
              }
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                draft.scrollWhilePlaying
                  ? theme === 'dark'
                    ? 'bg-emerald-900/80'
                    : 'bg-[#BCD3C2]'
                  : theme === 'dark'
                    ? 'bg-[#2C2722]'
                    : 'bg-neutral-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full shadow-sm transition-transform ${
                  draft.scrollWhilePlaying
                    ? `translate-x-6 ${theme === 'dark' ? 'bg-emerald-400' : 'bg-[#357A4A]'}`
                    : 'translate-x-1 bg-white'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Bottom Actions: বাদ দিন | চালান */}
        <div
          className={`flex items-center justify-between gap-3 border-t px-5 py-4 ${borderCol}`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 rounded-full py-2.5 text-sm font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/10`}
          >
            বাদ দিন
          </button>
          <button
            type="button"
            onClick={() => {
              onStartPlayback(draft);
              onClose();
            }}
            className={`flex-1 rounded-full py-2.5 text-sm font-semibold text-white transition-colors ${
              theme === 'dark'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-[#357A4A] hover:bg-[#29633B]'
            }`}
          >
            চালান
          </button>
        </div>
      </div>
    </div>
  );
};
