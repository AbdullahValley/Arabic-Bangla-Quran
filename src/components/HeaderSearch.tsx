import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import type { MergedSurah, ThemeMode } from '../types/quran';
import {
  getArabicPreviewWithHighlights,
  getBengaliPreviewWithHighlights,
  getSurahExtraInfo,
  matchesSurahQuery,
  searchAyahs,
  toBengaliDigits,
} from '../utils/quranMerge';
import { RevelationIcon } from './RevelationIcon';

interface HeaderSearchProps {
  surahs: MergedSurah[];
  onSelectSurah: (surahId: number, ayahNumber?: number) => void;
  theme: ThemeMode;
  onOpenChange?: (isOpen: boolean) => void;
  closeSignal?: number;
}

export const HeaderSearch: React.FC<HeaderSearchProps> = ({
  surahs,
  onSelectSurah,
  theme,
  onOpenChange,
  closeSignal = 0,
}) => {
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmedQuery = query.trim();
  const isArabicSearch = /[\u0600-\u06FF]/.test(trimmedQuery);
  const isResultsVisible = dropdownOpen && trimmedQuery.length > 0;

  useEffect(() => {
    onOpenChange?.(isResultsVisible);
  }, [isResultsVisible, onOpenChange]);

  useEffect(() => {
    if (closeSignal > 0) {
      setDropdownOpen(false);
    }
  }, [closeSignal]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    }
    if (isResultsVisible) {
      document.addEventListener('mousedown', handleOutside);
      window.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isResultsVisible]);

  const matchingSurahs = useMemo(() => {
    if (!trimmedQuery) return [];
    return surahs.filter((s) => matchesSurahQuery(s, trimmedQuery)).slice(0, 12);
  }, [surahs, trimmedQuery]);

  const ayahMatches = useMemo(() => {
    if (trimmedQuery.length < 2) return [];
    return searchAyahs(surahs, query, 50);
  }, [surahs, query, trimmedQuery.length]);

  const hasSurahMatches = matchingSurahs.length > 0;
  const hasAyahMatches = trimmedQuery.length >= 2 && ayahMatches.length > 0;

  const borderClass =
    theme === 'paper'
      ? 'border-[#DFD5C3]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2D2823]';

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const inputBgClass =
    theme === 'paper'
      ? 'bg-[#F6F1E6] text-[#1C1917] placeholder:text-[#8C8275]'
      : theme === 'white'
        ? 'bg-neutral-50 text-neutral-950 placeholder:text-neutral-400'
        : 'bg-[#13110F] text-[#EAE4D7] placeholder:text-[#787066]';

  const popoverSurface =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#DFD5C3] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-950'
        : 'bg-[#181614] border-[#2D2823] text-[#EAE4D7]';

  const cardHover =
    theme === 'paper'
      ? 'hover:bg-[#F3EBD8]/70 hover:border-[#C8B99E]'
      : theme === 'white'
        ? 'hover:bg-neutral-50 hover:border-neutral-300'
        : 'hover:bg-[#221E1A] hover:border-[#3D362F]';

  const accentTextClass =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const highlightClass =
    theme === 'dark'
      ? 'bg-amber-400/15 text-amber-300'
      : theme === 'paper'
        ? 'bg-amber-200/55 text-[#9A3412]'
        : 'bg-amber-100 text-[#B45309]';

  const handleNavigate = (surahId: number, ayahNumber?: number) => {
    setDropdownOpen(false);
    onSelectSurah(surahId, ayahNumber);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative w-full">
        <Search
          className={`pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 ${mutedClass}`}
        />
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          dir="auto"
          value={query}
          onFocus={() => {
            if (trimmedQuery.length > 0) setDropdownOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setDropdownOpen(true);
          }}
          placeholder="সূরা বা আয়াত খুঁজুন..."
          aria-label="সূরা বা আয়াত খুঁজুন"
          className={`w-full rounded-md border py-1.5 pr-8 pl-8 text-xs outline-none transition-colors focus:ring-1 sm:text-sm ${
            theme === 'dark'
              ? 'focus:ring-emerald-500'
              : 'focus:ring-[#14532D]'
          } ${borderClass} ${inputBgClass}`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setDropdownOpen(false);
            }}
            aria-label="অনুসন্ধান মুছুন"
            className={`absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 transition-colors ${mutedClass} ${cardHover}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isResultsVisible && (
        <div
          className={`toc-scroll fixed inset-x-3 top-[96px] z-50 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-lg border p-4 shadow-2xl sm:inset-x-auto sm:top-[58px] sm:left-1/2 sm:max-h-[calc(100vh-4.5rem)] sm:w-[min(92vw,720px)] sm:-translate-x-1/2 sm:p-5 ${popoverSurface}`}
        >
          {/* Matching Surahs */}
          {hasSurahMatches && (
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className={`font-book-serif text-xs font-semibold sm:text-sm ${mutedClass}`}>
                  সূরা ({toBengaliDigits(matchingSurahs.length)})
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {matchingSurahs.map((surah) => {
                  const extra = getSurahExtraInfo(surah.id);
                  return (
                    <button
                      key={surah.id}
                      type="button"
                      onClick={() => handleNavigate(surah.id)}
                      className={`group flex items-start justify-between gap-2.5 rounded-md border p-3 text-left transition-colors ${borderClass} ${cardHover}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex min-w-0 items-baseline gap-1.5">
                            <span className="font-book-serif text-xs font-bold sm:text-sm">
                              {surah.serialBn}.
                            </span>
                            <span className="font-book-serif truncate text-sm font-semibold sm:text-base">
                              {surah.name}
                            </span>
                          </div>
                          {extra?.ar && (
                            <span
                              dir="rtl"
                              lang="ar"
                              className={`font-qpc-nastaleeq quran-text shrink-0 text-base leading-none ${accentTextClass}`}
                            >
                              {extra.ar}
                            </span>
                          )}
                        </div>
                        <div className={`mt-1 flex items-center gap-1.5 truncate text-xs ${mutedClass}`}>
                          <span className="truncate">{surah.nameMeaning}</span>
                          <span aria-hidden="true">·</span>
                          <RevelationIcon
                            type={surah.revelationType}
                            theme={theme}
                            className="h-3 w-3 shrink-0"
                          />
                          <span className="shrink-0">{surah.ayahCountBn} আয়াত</span>
                        </div>
                      </div>
                      <ArrowRight
                        className={`mt-1 h-4 w-4 shrink-0 opacity-40 transition-all group-hover:translate-x-0.5 group-hover:opacity-100 ${mutedClass}`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Matching Ayahs */}
          {hasAyahMatches && (
            <div
              className={
                hasSurahMatches ? `mt-5 border-t pt-4 ${borderClass}` : ''
              }
            >
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-book-serif text-sm font-semibold sm:text-base">
                  আয়াতে অনুসন্ধান ফলাফল ({toBengaliDigits(ayahMatches.length)})
                </h3>
                {ayahMatches.length >= 50 && (
                  <span className={`text-xs ${mutedClass}`}>
                    প্রথম ৫০টি ফলাফল দেখানো হচ্ছে
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {ayahMatches.map((match) => {
                  const arabicPreview = match.arabicText
                    ? getArabicPreviewWithHighlights(match.arabicText, query, 380)
                    : null;
                  const bengaliPreview =
                    !isArabicSearch && match.text
                      ? getBengaliPreviewWithHighlights(match.text, query, 260)
                      : null;

                  return (
                    <button
                      key={`${match.suraId}-${match.ayah}`}
                      type="button"
                      onClick={() => handleNavigate(match.suraId, match.ayah)}
                      className={`group block w-full rounded-md border p-3.5 text-left transition-colors sm:p-4 ${borderClass} ${cardHover}`}
                    >
                      <div
                        className={`flex items-center justify-between gap-3 border-b pb-2 ${borderClass}`}
                      >
                        <div className="font-book-serif flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold sm:text-sm">
                          <span className={accentTextClass}>
                            {match.surahSerialBn}. {match.surahName}
                          </span>
                          <span className={mutedClass} aria-hidden="true">
                            ·
                          </span>
                          <span className={mutedClass}>
                            আয়াত {match.displayNumber}
                          </span>
                        </div>
                        <ArrowRight
                          className={`h-4 w-4 shrink-0 opacity-50 transition-all group-hover:translate-x-0.5 group-hover:opacity-100 ${mutedClass}`}
                        />
                      </div>

                      {arabicPreview && (
                        <p
                          dir="rtl"
                          lang="ar"
                          className={`font-qpc-nastaleeq quran-text mt-3 text-right text-[22px] leading-[2.15] sm:text-[26px] ${
                            theme === 'dark' ? 'text-[#EAE4D7]' : 'text-[#1C1917]'
                          }`}
                        >
                          {arabicPreview.truncatedStart && (
                            <span className="font-ui-sans opacity-60">... </span>
                          )}
                          {arabicPreview.segments.map((seg, idx) =>
                            seg.highlighted ? (
                              <span key={idx} className={highlightClass}>
                                {seg.text}
                              </span>
                            ) : (
                              <React.Fragment key={idx}>{seg.text}</React.Fragment>
                            )
                          )}
                          {arabicPreview.truncatedEnd && (
                            <span className="font-ui-sans opacity-60"> ...</span>
                          )}
                        </p>
                      )}

                      {bengaliPreview && (
                        <p
                          className={`font-book-serif mt-2 text-xs leading-relaxed sm:text-sm ${mutedClass}`}
                        >
                          {bengaliPreview.truncatedStart && '… '}
                          {bengaliPreview.segments.map((seg, idx) =>
                            seg.highlighted ? (
                              <span
                                key={idx}
                                className={`rounded-xs px-0.5 font-medium ${highlightClass}`}
                              >
                                {seg.text}
                              </span>
                            ) : (
                              <React.Fragment key={idx}>{seg.text}</React.Fragment>
                            )
                          )}
                          {bengaliPreview.truncatedEnd && '…'}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Empty State */}
          {!hasSurahMatches && !hasAyahMatches && (
            <div className={`py-8 text-center ${mutedClass}`}>
              <p className="font-book-serif text-xs sm:text-sm">
                {trimmedQuery.length === 1
                  ? 'আয়াত খুঁজতে অন্তত ২টি অক্ষর লিখুন।'
                  : 'কোনো সূরা বা আয়াত পাওয়া যায়নি।'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
