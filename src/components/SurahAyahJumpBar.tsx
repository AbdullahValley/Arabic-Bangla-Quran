import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, CornerDownRight } from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import type { MergedSurah, ThemeMode } from '../types/quran';
import {
  resolveAyahTargetNumber,
  toEnglishDigits,
} from '../utils/quranMerge';

interface SurahAyahJumpBarProps {
  surahs: MergedSurah[];
  defaultSurahId?: number;
  theme: ThemeMode;
  compact?: boolean;
  label?: string;
  onJump: (surahId: number, ayahNumber: number) => void;
}

export function parseAyahInputNumber(raw: string): number | null {
  const digits = toEnglishDigits(raw).replace(/[^\d]/g, '');
  if (!digits) return null;
  const num = Number.parseInt(digits, 10);
  return Number.isFinite(num) && num >= 1 ? num : null;
}

export const SurahAyahJumpBar: React.FC<SurahAyahJumpBarProps> = ({
  surahs,
  defaultSurahId = 1,
  theme,
  compact = false,
  label,
  onJump,
}) => {
  const { copy, n, surahName } = useAppLanguage();
  const [selectedSurahId, setSelectedSurahId] = useState<number>(defaultSurahId);
  const [ayahInput, setAyahInput] = useState<string>('');
  const [menuOpen, setMenuOpen] = useState(false);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  const [menuCoords, setMenuCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({ top: 0, left: 12, width: 240, maxHeight: 280 });

  useEffect(() => {
    setSelectedSurahId(defaultSurahId);
  }, [defaultSurahId]);

  useModalBackHandler(menuOpen, () => setMenuOpen(false), false);

  const selectedSurah = useMemo(
    () => surahs.find((s) => s.id === selectedSurahId) ?? surahs[0],
    [surahs, selectedSurahId]
  );

  const updateMenuPosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const minWidth = compact ? 240 : 270;
    const width = Math.min(vw - 16, Math.max(rect.width, minWidth));
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));

    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      160,
      Math.min(320, (openUp ? spaceAbove : spaceBelow) - 6)
    );

    if (openUp) {
      setMenuCoords({
        bottom: vh - rect.top + 6,
        left,
        width,
        maxHeight,
      });
    } else {
      setMenuCoords({
        top: rect.bottom + 6,
        left,
        width,
        maxHeight,
      });
    }
  }, [compact]);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    updateMenuPosition();
    const raf = window.requestAnimationFrame(() => {
      activeItemRef.current?.scrollIntoView({ block: 'center' });
    });

    const handleReposition = (e: Event) => {
      if (
        e.type === 'scroll' &&
        e.target instanceof Node &&
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      updateMenuPosition();
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [menuOpen, updateMenuPosition]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleOutsidePointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        !target ||
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const curIdx = surahs.findIndex((s) => s.id === selectedSurahId);
        if (curIdx === -1 || surahs.length === 0) return;
        const nextIdx =
          e.key === 'ArrowDown'
            ? (curIdx + 1) % surahs.length
            : (curIdx - 1 + surahs.length) % surahs.length;
        const nextSurah = surahs[nextIdx];
        if (nextSurah) {
          setSelectedSurahId(nextSurah.id);
        }
      }
    };

    document.addEventListener('mousedown', handleOutsidePointer);
    document.addEventListener('touchstart', handleOutsidePointer, {
      passive: true,
    });
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsidePointer);
      document.removeEventListener('touchstart', handleOutsidePointer);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [menuOpen, surahs, selectedSurahId]);

  if (!selectedSurah) return null;

  const maxAyah = selectedSurah.ayahCount || selectedSurah.ayahs.length || 1;

  const borderClass =
    theme === 'paper'
      ? 'border-[#DFD5C3]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2D2823]';

  const inputClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#DFD5C3] text-[#1C1917] placeholder:text-[#8C8275]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-900 placeholder:text-neutral-400'
        : 'bg-[#1B1916] border-[#2D2823] text-[#EAE4D7] placeholder:text-[#787066]';

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const accentBtnClass =
    theme === 'dark'
      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
      : 'bg-[#14532D] text-white hover:bg-[#166534]';

  const menuSurfaceClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1] text-[#1C1917] border-[#DED2BC] shadow-[0_16px_38px_-10px_rgba(45,34,18,0.24)]'
      : theme === 'white'
        ? 'bg-white text-neutral-900 border-neutral-200 shadow-[0_16px_38px_-10px_rgba(0,0,0,0.14)]'
        : 'bg-[#1A1714] text-[#EAE4D7] border-[#332D27] shadow-[0_20px_44px_-10px_rgba(0,0,0,0.85)]';

  const itemHoverClass =
    theme === 'paper'
      ? 'hover:bg-[#EFE7D6]'
      : theme === 'white'
        ? 'hover:bg-neutral-100'
        : 'hover:bg-[#25211C]';

  const itemActiveClass =
    theme === 'paper'
      ? 'bg-[#14532D]/12 text-[#14532D] font-semibold'
      : theme === 'white'
        ? 'bg-[#14532D]/10 text-[#14532D] font-semibold'
        : 'bg-emerald-950/75 text-emerald-300 font-semibold';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    const parsed = parseAyahInputNumber(ayahInput) ?? 1;
    const targetAyah = resolveAyahTargetNumber(selectedSurah, parsed);
    onJump(selectedSurah.id, targetAyah);
    setAyahInput('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`font-book-serif flex w-full ${
        compact
          ? 'items-center gap-1.5'
          : 'flex-wrap items-center gap-2 sm:flex-nowrap'
      }`}
    >
      {label && (
        <span className={`shrink-0 text-xs font-medium ${mutedClass}`}>
          {label}
        </span>
      )}

      <button
        ref={triggerRef}
        type="button"
        aria-label={copy.surahDropdownAria}
        aria-haspopup="listbox"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((prev) => !prev)}
        className={`flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-1.5 rounded-md border text-start outline-none transition-colors focus:ring-1 ${
          compact ? 'px-2 py-1.5 text-xs' : 'px-2.5 py-2 text-xs sm:text-sm'
        } ${
          menuOpen
            ? theme === 'dark'
              ? 'ring-1 ring-emerald-500'
              : 'ring-1 ring-[#14532D]'
            : theme === 'dark'
              ? 'focus:ring-emerald-500'
              : 'focus:ring-[#14532D]'
        } ${borderClass} ${inputClass}`}
      >
        <span className="truncate">
          {n(selectedSurah.id)}. {surahName(selectedSurah)} ({n(selectedSurah.ayahCount)})
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${mutedClass} ${
            menuOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {menuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={copy.surahListDropdownAria}
            data-scroll-lock-container="true"
            className={`surah-dropdown-scroll font-book-serif no-print fixed z-[65] overflow-y-auto rounded-xl border p-1.5 ${menuSurfaceClass}`}
            style={{
              top: menuCoords.top,
              bottom: menuCoords.bottom,
              left: menuCoords.left,
              width: menuCoords.width,
              maxHeight: menuCoords.maxHeight,
            }}
          >
            <div className="space-y-0.5">
              {surahs.map((s) => {
                const isSelected = s.id === selectedSurah.id;
                return (
                  <button
                    key={s.id}
                    ref={isSelected ? activeItemRef : undefined}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setSelectedSurahId(s.id);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-xs transition-colors sm:text-[13px] ${
                      isSelected ? itemActiveClass : itemHoverClass
                    }`}
                  >
                    <span className="flex min-w-0 items-baseline gap-1.5 truncate">
                      <span
                        className={`shrink-0 tabular-nums ${
                          isSelected ? '' : mutedClass
                        }`}
                      >
                        {n(s.id)}.
                      </span>
                      <span className="truncate">{surahName(s)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`text-[11px] tabular-nums ${
                          isSelected ? 'opacity-85' : mutedClass
                        }`}
                      >
                        ({n(s.ayahCount)})
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}

      <input
        type="text"
        inputMode="numeric"
        enterKeyHint="go"
        value={ayahInput}
        onChange={(e) => {
          const filtered = e.target.value.replace(
            /[^0-9০-৯٠-٩〇零一二两兩三四五六七八九十百千]/g,
            ''
          );
          setAyahInput(filtered);
        }}
        placeholder={copy.ayahWordWithRange(maxAyah)}
        aria-label={copy.ayahNumberLabel}
        className={`shrink-0 rounded-md border text-center tabular-nums outline-none transition-colors focus:ring-1 ${
          compact ? 'w-[76px] px-1.5 py-1.5 text-xs' : 'w-28 px-2.5 py-2 text-xs sm:text-sm'
        } ${
          theme === 'dark'
            ? 'focus:ring-emerald-500'
            : 'focus:ring-[#14532D]'
        } ${borderClass} ${inputClass}`}
      />

      <button
        type="submit"
        title={copy.goToAyahBtn}
        aria-label={copy.goToAyahBtn}
        className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-md font-semibold whitespace-nowrap transition-colors ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
        } ${accentBtnClass}`}
      >
        <CornerDownRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" />
        <span>{copy.goBtn}</span>
      </button>
    </form>
  );
};
