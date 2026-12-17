import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronsDown,
  Globe,
  PlayCircle,
  Repeat,
  RotateCw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { RECITERS, type AudioConfig } from '../types/audio';
import type { MergedSurah, ThemeMode } from '../types/quran';
import { getReciterLabel } from '../utils/i18n';

interface AudioControllerModalProps {
  open: boolean;
  onClose: () => void;
  surahs: MergedSurah[];
  defaultSurah: MergedSurah;
  config: AudioConfig;
  theme: ThemeMode;
  onStartPlayback: (nextConfig: AudioConfig) => void;
}

interface SelectOption {
  value: number;
  label: string;
}

interface ThemedSelectProps {
  id: string;
  openMenuId: string | null;
  setOpenMenuId: React.Dispatch<React.SetStateAction<string | null>>;
  ariaLabel: string;
  value: number;
  options: SelectOption[];
  onChange: (value: number) => void;
  theme: ThemeMode;
  buttonClassName?: string;
  menuMinWidth?: number;
  tabularNums?: boolean;
}

const ThemedSelect: React.FC<ThemedSelectProps> = ({
  id,
  openMenuId,
  setOpenMenuId,
  ariaLabel,
  value,
  options,
  onChange,
  theme,
  buttonClassName = '',
  menuMinWidth = 140,
  tabularNums = false,
}) => {
  const { isRtl, uiFontClass } = useAppLanguage();
  const isOpen = openMenuId === id;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    minWidth: number;
    maxWidth: number;
    maxHeight: number;
  }>({ top: 0, right: 16, minWidth: menuMinWidth, maxWidth: 260, maxHeight: 260 });

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) ?? options[0],
    [options, value]
  );

  const updatePosition = () => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 210 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      140,
      Math.min(280, openUp ? spaceAbove - 6 : spaceBelow - 6)
    );

    if (isRtl) {
      const left = Math.max(8, Math.min(rect.left, vw - 140));
      const maxWidth = Math.max(120, Math.min(270, vw - left - 12));
      const minWidth = Math.min(maxWidth, Math.max(rect.width, menuMinWidth));
      setCoords(
        openUp
          ? { bottom: vh - rect.top + 6, left, minWidth, maxWidth, maxHeight }
          : { top: rect.bottom + 6, left, minWidth, maxWidth, maxHeight }
      );
    } else {
      const right = Math.max(8, Math.min(vw - rect.right, vw - 140));
      const maxWidth = Math.max(120, Math.min(270, vw - right - 12));
      const minWidth = Math.min(maxWidth, Math.max(rect.width, menuMinWidth));
      setCoords(
        openUp
          ? { bottom: vh - rect.top + 6, right, minWidth, maxWidth, maxHeight }
          : { top: rect.bottom + 6, right, minWidth, maxWidth, maxHeight }
      );
    }
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const raf = window.requestAnimationFrame(() => {
      activeItemRef.current?.scrollIntoView({ block: 'center' });
    });
    const handleReposition = () => updatePosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, isRtl]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpenMenuId(null);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [isOpen, setOpenMenuId]);

  const triggerBg =
    theme === 'dark'
      ? 'bg-[#221E1A] text-[#EAE4D7] border-[#38312A] hover:bg-[#2A2520]'
      : theme === 'paper'
        ? 'bg-[#F3ECE0] text-[#1C1917] border-[#DFD5C3] hover:bg-[#EAE0CE]'
        : 'bg-neutral-100 text-neutral-900 border-neutral-200 hover:bg-neutral-200/75';

  const menuSurface =
    theme === 'dark'
      ? 'bg-[#1D1A17] text-[#EAE4D7] border-[#352F29] shadow-[0_18px_42px_-10px_rgba(0,0,0,0.8)]'
      : theme === 'paper'
        ? 'bg-[#FBF8F1] text-[#1C1917] border-[#DFD5C3] shadow-[0_14px_34px_-8px_rgba(45,34,18,0.22)]'
        : 'bg-white text-neutral-900 border-neutral-200 shadow-[0_14px_34px_-8px_rgba(0,0,0,0.14)]';

  const itemHover =
    theme === 'dark'
      ? 'hover:bg-[#28231E]'
      : theme === 'paper'
        ? 'hover:bg-[#EFE8D8]'
        : 'hover:bg-neutral-100';

  const itemActive =
    theme === 'dark'
      ? 'bg-emerald-900/45 text-emerald-300 font-semibold'
      : theme === 'paper'
        ? 'bg-[#14532D]/12 text-[#14532D] font-semibold'
        : 'bg-[#14532D]/10 text-[#14532D] font-semibold';

  const iconColor =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setOpenMenuId((prev) => (prev === id ? null : id))}
        className={`${uiFontClass} inline-flex cursor-pointer items-center justify-between gap-1.5 rounded-md border py-1.5 pe-2 ps-2.5 text-[13px] font-medium outline-none transition-colors ${
          tabularNums ? 'font-semibold tabular-nums' : ''
        } ${triggerBg} ${isOpen ? (theme === 'dark' ? 'ring-1 ring-emerald-500/50' : 'ring-1 ring-[#14532D]/35') : ''} ${buttonClassName}`}
      >
        <span className="truncate">{selectedOption?.label ?? ''}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${iconColor} ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          role="listbox"
          aria-label={ariaLabel}
          className={`toc-scroll ${uiFontClass} fixed z-[70] overflow-y-auto rounded-xl border p-1.5 ${menuSurface}`}
          style={{
            top: coords.top,
            bottom: coords.bottom,
            left: coords.left,
            right: coords.right,
            minWidth: coords.minWidth,
            maxWidth: coords.maxWidth,
            maxHeight: coords.maxHeight,
          }}
        >
          <div className="space-y-0.5">
            {options.map((opt) => {
              const selected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  ref={selected ? activeItemRef : undefined}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpenMenuId(null);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-start text-[13px] transition-colors ${
                    tabularNums ? 'tabular-nums' : ''
                  } ${selected ? itemActive : itemHover}`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};

export const AudioControllerModal: React.FC<AudioControllerModalProps> = ({
  open,
  onClose,
  surahs,
  defaultSurah,
  config,
  theme,
  onStartPlayback,
}) => {
  const { lang, uiFontClass, copy, n, surahName } = useAppLanguage();
  const [draft, setDraft] = useState<AudioConfig>(config);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const speedOptions = useMemo<SelectOption[]>(() => {
    const slow =
      lang === 'en'
        ? 'Slow'
        : lang === 'ar'
          ? 'بطيء'
          : lang === 'zh'
            ? '慢速'
            : 'ধীরে';
    const normal =
      lang === 'en'
        ? 'Normal'
        : lang === 'ar'
          ? 'عادي'
          : lang === 'zh'
            ? '正常'
            : 'স্বাভাবিক';
    const fast =
      lang === 'en'
        ? 'Fast'
        : lang === 'ar'
          ? 'سريع'
          : lang === 'zh'
            ? '快速'
            : 'দ্রুত';
    return [
      { value: 0.5, label: `${n('0.5')}x (${slow})` },
      { value: 0.75, label: `${n('0.75')}x` },
      { value: 1, label: normal },
      { value: 1.25, label: `${n('1.25')}x` },
      { value: 1.5, label: `${n('1.5')}x` },
      { value: 1.75, label: `${n('1.75')}x` },
      { value: 2, label: `${n('2.0')}x (${fast})` },
    ];
  }, [lang, n]);

  const rangeRepeatOptions = useMemo<SelectOption[]>(
    () => [
      { value: 1, label: copy.audioRepeatOnce },
      { value: 2, label: copy.audioRepeatTimes(2) },
      { value: 3, label: copy.audioRepeatTimes(3) },
      { value: 5, label: copy.audioRepeatTimes(5) },
      { value: 10, label: copy.audioRepeatTimes(10) },
      { value: 0, label: copy.audioRepeatLoop },
    ],
    [copy]
  );

  const ayahRepeatOptions = useMemo<SelectOption[]>(
    () => [
      { value: 1, label: copy.audioRepeatOnce },
      { value: 2, label: copy.audioRepeatTimes(2) },
      { value: 3, label: copy.audioRepeatTimes(3) },
      { value: 5, label: copy.audioRepeatTimes(5) },
      { value: 10, label: copy.audioRepeatTimes(10) },
    ],
    [copy]
  );

  useEffect(() => {
    if (!open) {
      setOpenMenuId(null);
      return;
    }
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

  const startAyahCount = startSurah.ayahCount || startSurah.ayahs.length || 1;
  const endAyahCount = endSurah.ayahCount || endSurah.ayahs.length || 1;

  const startSurahOptions = useMemo<SelectOption[]>(
    () => surahs.map((s) => ({ value: s.id, label: `${n(s.id)}. ${surahName(s)}` })),
    [surahs, n, surahName]
  );

  const endSurahOptions = useMemo<SelectOption[]>(
    () =>
      surahs
        .filter((s) => s.id >= draft.startSurahId)
        .map((s) => ({ value: s.id, label: `${n(s.id)}. ${surahName(s)}` })),
    [surahs, draft.startSurahId, n, surahName]
  );

  const startAyahOptions = useMemo<SelectOption[]>(
    () =>
      Array.from({ length: startAyahCount }, (_, idx) => idx + 1).map((a) => ({
        value: a,
        label: `${n(draft.startSurahId)}:${n(a)}`,
      })),
    [startAyahCount, draft.startSurahId, n]
  );

  const endAyahOptions = useMemo<SelectOption[]>(
    () =>
      Array.from({ length: endAyahCount }, (_, idx) => idx + 1)
        .filter((a) => draft.endSurahId > draft.startSurahId || a >= draft.startAyah)
        .map((a) => ({
          value: a,
          label: `${n(draft.endSurahId)}:${n(a)}`,
        })),
    [endAyahCount, draft.endSurahId, draft.startSurahId, draft.startAyah, n]
  );

  useModalBackHandler(open, onClose);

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

  const divideCol =
    theme === 'paper'
      ? 'divide-[#ECE3D0]'
      : theme === 'white'
        ? 'divide-neutral-200/70'
        : 'divide-white/[0.06]';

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
        className={`${uiFontClass} flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border shadow-2xl transition-all sm:rounded-2xl ${surface}`}
      >
        {/* Top sheet drag pill + Title + Reciter Radio Options */}
        <div className={`relative flex shrink-0 flex-col items-center border-b px-5 pt-3 pb-3 ${borderCol}`}>
          <div
            className={`mb-2.5 h-1 w-9 rounded-full ${
              theme === 'dark' ? 'bg-[#3D3730]' : 'bg-neutral-300'
            }`}
          />
          <h2
            id="audio-controller-title"
            className={`${uiFontClass} text-lg font-bold tracking-tight`}
          >
            {copy.audioModalTitle}
          </h2>

          <div
            role="radiogroup"
            aria-label={copy.audioReciterLabel}
            className="mt-2.5 grid w-full grid-cols-2 gap-2"
          >
            {RECITERS.map((r) => {
              const selected = draft.reciterId === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, reciterId: r.id }))
                  }
                  className={`flex min-w-0 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-start text-[10.5px] font-medium transition-colors sm:gap-2 sm:px-2.5 sm:text-xs ${
                    selected
                      ? theme === 'dark'
                        ? 'border-emerald-500/70 bg-emerald-950/45 text-emerald-200'
                        : 'border-[#357A4A]/55 bg-[#357A4A]/[0.08] text-[#14532D]'
                      : `${borderCol} hover:bg-black/[0.03] dark:hover:bg-white/[0.04]`
                  }`}
                >
                  <span
                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      selected
                        ? theme === 'dark'
                          ? 'border-emerald-400'
                          : 'border-[#357A4A]'
                        : theme === 'dark'
                          ? 'border-[#574F46]'
                          : 'border-neutral-400'
                    }`}
                  >
                    {selected && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          theme === 'dark' ? 'bg-emerald-400' : 'bg-[#357A4A]'
                        }`}
                      />
                    )}
                  </span>
                  <span className="truncate">{getReciterLabel(r, lang, 'full')}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeLabel}
            className={`absolute top-3.5 end-4 rounded-full p-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${muted}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Options list */}
        <div className={`toc-scroll flex-1 divide-y overflow-y-auto px-5 text-sm ${divideCol}`}>
          {/* 1. Start Surah & Ayah */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <SkipBack className={`h-4 w-4 shrink-0 rtl:rotate-180 ${muted}`} />
              <span className="font-medium">{copy.audioStartLabel}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ThemedSelect
                id="start-surah"
                openMenuId={openMenuId}
                setOpenMenuId={setOpenMenuId}
                ariaLabel={copy.audioSelectStartSurahAria}
                value={draft.startSurahId}
                options={startSurahOptions}
                onChange={handleStartSurahChange}
                theme={theme}
                buttonClassName="max-w-[148px]"
                menuMinWidth={210}
              />
              <ThemedSelect
                id="start-ayah"
                openMenuId={openMenuId}
                setOpenMenuId={setOpenMenuId}
                ariaLabel={copy.audioSelectStartAyahAria}
                value={draft.startAyah}
                options={startAyahOptions}
                onChange={handleStartAyahChange}
                theme={theme}
                menuMinWidth={96}
                tabularNums
              />
            </div>
          </div>

          {/* 2. End Surah & Ayah */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <SkipForward className={`h-4 w-4 shrink-0 rtl:rotate-180 ${muted}`} />
              <span className="font-medium">{copy.audioEndLabel}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ThemedSelect
                id="end-surah"
                openMenuId={openMenuId}
                setOpenMenuId={setOpenMenuId}
                ariaLabel={copy.audioSelectEndSurahAria}
                value={draft.endSurahId}
                options={endSurahOptions}
                onChange={handleEndSurahChange}
                theme={theme}
                buttonClassName="max-w-[148px]"
                menuMinWidth={210}
              />
              <ThemedSelect
                id="end-ayah"
                openMenuId={openMenuId}
                setOpenMenuId={setOpenMenuId}
                ariaLabel={copy.audioSelectEndAyahAria}
                value={draft.endAyah}
                options={endAyahOptions}
                onChange={handleEndAyahChange}
                theme={theme}
                menuMinWidth={96}
                tabularNums
              />
            </div>
          </div>

          {/* 3. Playback Speed */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <PlayCircle className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">{copy.audioSpeedLabel}</span>
            </div>
            <ThemedSelect
              id="playback-speed"
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
              ariaLabel={copy.audioSpeedLabel}
              value={draft.playbackRate}
              options={speedOptions}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, playbackRate: val }))
              }
              theme={theme}
              buttonClassName="text-xs"
              menuMinWidth={135}
            />
          </div>

          {/* 4. Range Repeat */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <RotateCw className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">{copy.audioRangeRepeatLabel}</span>
            </div>
            <ThemedSelect
              id="range-repeat"
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
              ariaLabel={copy.audioRangeRepeatLabel}
              value={draft.rangeRepeat}
              options={rangeRepeatOptions}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, rangeRepeat: val }))
              }
              theme={theme}
              buttonClassName="text-xs"
              menuMinWidth={145}
            />
          </div>

          {/* 5. Ayah Repeat */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <Repeat className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">{copy.audioAyahRepeatLabel}</span>
            </div>
            <ThemedSelect
              id="ayah-repeat"
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
              ariaLabel={copy.audioAyahRepeatLabel}
              value={draft.ayahRepeat}
              options={ayahRepeatOptions}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, ayahRepeat: val }))
              }
              theme={theme}
              buttonClassName="text-xs"
              menuMinWidth={120}
            />
          </div>

          {/* 6. Stream Without Download */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <Globe className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">{copy.audioStreamOnlyTitle}</span>
            </div>
            <button
              dir="ltr"
              type="button"
              role="switch"
              aria-checked={draft.streamWithoutDownload}
              aria-label={copy.audioStreamOnlyTitle}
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

          {/* 7. Auto-Scroll While Playing */}
          <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3.5">
              <ChevronsDown className={`h-4 w-4 shrink-0 ${muted}`} />
              <span className="font-medium">{copy.audioScrollWhilePlayingTitle}</span>
            </div>
            <button
              dir="ltr"
              type="button"
              role="switch"
              aria-checked={draft.scrollWhilePlaying}
              aria-label={copy.audioScrollWhilePlayingTitle}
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

        {/* Bottom Actions */}
        <div
          className={`flex shrink-0 items-center justify-between gap-3 border-t px-5 py-4 ${borderCol}`}
        >
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-full py-2.5 text-sm font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/10"
          >
            {copy.audioCancelBtn}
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
            {copy.audioPlayBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
