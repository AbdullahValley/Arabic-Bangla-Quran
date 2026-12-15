import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CornerDownRight, Download, Search, X } from 'lucide-react';
import type { MergedSurah, ThemeMode } from '../types/quran';
import {
  buildSurahsByIdMap,
  formatVerseRangeLabel,
  getPageAndJuzForVerse,
  matchesJuzQuery,
  matchesPageQuery,
  MUSHAF_PAGES,
  parsePositiveIntInput,
  QURAN_JUZS,
  TOTAL_JUZ_COUNT,
  TOTAL_MUSHAF_PAGES,
} from '../utils/quranJuzPages';
import {
  getArabicPreviewWithHighlights,
  getBengaliPreviewWithHighlights,
  getSurahExtraInfo,
  matchesSurahQuery,
  resolveAyahTargetNumber,
  searchAyahs,
  toBengaliDigits,
} from '../utils/quranMerge';
import { RevelationIcon } from './RevelationIcon';
import { parseAyahInputNumber, SurahAyahJumpBar } from './SurahAyahJumpBar';
import { ThemedDropdownSelect } from './ThemedDropdownSelect';

type FullIndexBrowseMode = 'surah' | 'juz' | 'page';

interface SurahIndexProps {
  surahs: MergedSurah[];
  lastReadSurahId: number;
  currentAyahNumber?: number;
  onSelectSurah: (surahId: number, ayahNumber?: number) => void;
  onOpenPdfModal: () => void;
  theme: ThemeMode;
  sidebarOpen?: boolean;
}

export const SurahIndex: React.FC<SurahIndexProps> = ({
  surahs,
  lastReadSurahId,
  currentAyahNumber = 1,
  onSelectSurah,
  onOpenPdfModal,
  theme,
  sidebarOpen = false,
}) => {
  const [browseMode, setBrowseMode] = useState<FullIndexBrowseMode>('surah');
  const [filterType, setFilterType] = useState<'all' | 'মাক্কী' | 'মাদানী'>(
    'all'
  );
  const [query, setQuery] = useState('');
  const [juzQuery, setJuzQuery] = useState('');
  const [juzJumpInput, setJuzJumpInput] = useState('');
  const [pageQuery, setPageQuery] = useState('');
  const [pageJumpInput, setPageJumpInput] = useState('');
  const [pageJuzFilter, setPageJuzFilter] = useState<number | 'all'>('all');
  const [jumpSurahId, setJumpSurahId] = useState<number | null>(null);
  const [jumpAyahInput, setJumpAyahInput] = useState('');

  const surahsById = useMemo(() => buildSurahsByIdMap(surahs), [surahs]);

  const activeLocation = useMemo(
    () => getPageAndJuzForVerse(lastReadSurahId, currentAyahNumber),
    [lastReadSurahId, currentAyahNumber]
  );

  const lastReadSurah = useMemo(
    () => surahs.find((s) => s.id === lastReadSurahId) ?? surahs[0],
    [surahs, lastReadSurahId]
  );

  const tabSurahs = useMemo(() => {
    if (filterType === 'all') return surahs;
    return surahs.filter((s) => s.revelationType === filterType);
  }, [surahs, filterType]);

  const visibleSurahs = useMemo(() => {
    const q = query.trim();
    if (!q) return tabSurahs;
    return tabSurahs.filter((s) => matchesSurahQuery(s, q));
  }, [tabSurahs, query]);

  const ayahMatches = useMemo(() => {
    return searchAyahs(tabSurahs, query, 50);
  }, [tabSurahs, query]);

  const filteredJuzs = useMemo(() => {
    const q = juzQuery.trim();
    if (!q) return QURAN_JUZS;
    return QURAN_JUZS.filter((j) => matchesJuzQuery(j, q, surahsById));
  }, [juzQuery, surahsById]);

  const filteredPages = useMemo(() => {
    const q = pageQuery.trim();
    return MUSHAF_PAGES.filter((p) => {
      if (pageJuzFilter !== 'all' && p.juzNumber !== pageJuzFilter) return false;
      if (!q) return true;
      return matchesPageQuery(p, q, surahsById);
    });
  }, [pageQuery, pageJuzFilter, surahsById]);

  const jumpToVerse = (surahId: number, ayahNum: number) => {
    const targetSurah = surahsById.get(surahId);
    const resolved = targetSurah
      ? resolveAyahTargetNumber(targetSurah, ayahNum)
      : ayahNum;
    onSelectSurah(surahId, resolved);
  };

  const trimmedQuery = query.trim();
  const isArabicSearch = /[\u0600-\u06FF]/.test(trimmedQuery);
  const hasAyahMatches = trimmedQuery.length >= 2 && ayahMatches.length > 0;

  const pageBg =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#E2D8C5] text-[#1C1917] shadow-[0_20px_50px_-18px_rgba(45,34,18,0.14)]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-950 shadow-[0_18px_45px_-20px_rgba(0,0,0,0.08)]'
        : 'bg-[#181614] border-[#2D2823] text-[#EAE4D7] shadow-[0_22px_55px_-18px_rgba(0,0,0,0.65)]';

  const borderClass =
    theme === 'paper'
      ? 'border-[#EAE0CE]'
      : theme === 'white'
        ? 'border-neutral-200/75'
        : 'border-white/[0.08]';

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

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

  return (
    <section
      className={`mx-auto w-full rounded border px-5 py-8 transition-colors sm:px-10 sm:py-12 lg:px-14 ${
        sidebarOpen ? 'max-w-5xl lg:max-w-none' : 'max-w-none'
      } ${pageBg}`}
    >
      {/* Editorial Book Frontispiece */}
      <div className={`border-b pb-8 text-center ${borderClass}`}>
        <div
          dir="rtl"
          className={`font-qpc-nastaleeq quran-text text-3xl sm:text-4xl ${accentTextClass}`}
        >
          اَلْقُرْاٰنُ الْكَرِيْمُ
        </div>
        <h1 className="font-book-serif mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          তাদাব্বুর
        </h1>
        <p className={`font-book-serif mt-2 text-sm sm:text-base ${mutedClass}`}>
          আরবি গ্রামার · কুরআন তিলাওয়াত · মুখতাসার অনুবাদ (বাংলা, ইংরেজি, আরবি)
        </p>

        {/* Primary Action Strip */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {lastReadSurah && (
            <button
              type="button"
              onClick={() => onSelectSurah(lastReadSurah.id)}
              className={`font-book-serif inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
                theme === 'dark'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-[#14532D] text-white hover:bg-[#166534]'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span>
                {lastReadSurah.serialBn}. {lastReadSurah.name} পড়ুন
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPdfModal}
            className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors ${borderClass} ${cardHover}`}
          >
            <Download className="h-4 w-4" />
            <span>পছন্দমতো কুরআন PDF সংগ্রহ করুন</span>
          </button>
        </div>
      </div>

      {/* Primary Index Switcher: Surah | Juz | Page */}
      <div className={`flex flex-wrap items-center justify-center gap-2 border-b py-4 sm:gap-3 ${borderClass}`}>
        {(
          [
            { id: 'surah', label: `সূরা (${toBengaliDigits(surahs.length)})` },
            { id: 'juz', label: `জুয / পারা (${toBengaliDigits(TOTAL_JUZ_COUNT)})` },
            { id: 'page', label: `পৃষ্ঠা (${toBengaliDigits(TOTAL_MUSHAF_PAGES)})` },
          ] as const
        ).map((m) => {
          const isActive = browseMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setBrowseMode(m.id)}
              className={`font-book-serif rounded-md border px-4 py-2 text-sm font-semibold transition-colors ${
                isActive
                  ? theme === 'dark'
                    ? 'border-emerald-500 bg-emerald-950/60 text-emerald-300'
                    : 'border-[#14532D] bg-[#14532D] text-white'
                  : `${borderClass} ${mutedClass} ${cardHover}`
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {browseMode === 'juz' && (
        <>
          <div
            className={`flex flex-col justify-between gap-3 border-b py-5 md:flex-row md:items-center ${borderClass}`}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parsePositiveIntInput(juzJumpInput) ?? 1;
                const clamped = Math.max(1, Math.min(TOTAL_JUZ_COUNT, parsed));
                const juz = QURAN_JUZS[clamped - 1];
                if (juz) {
                  jumpToVerse(juz.startSurah, juz.startAyah);
                  setJuzJumpInput('');
                }
              }}
              className="font-book-serif flex flex-wrap items-center gap-2"
            >
              <span className={`text-xs font-medium sm:text-sm ${mutedClass}`}>
                সরাসরি জুযে যান:
              </span>
              <input
                type="text"
                inputMode="numeric"
                enterKeyHint="go"
                value={juzJumpInput}
                onChange={(e) =>
                  setJuzJumpInput(e.target.value.replace(/[^0-9০-৯]/g, ''))
                }
                placeholder={`১–${toBengaliDigits(TOTAL_JUZ_COUNT)}`}
                aria-label="সরাসরি জুয নম্বর"
                className={`w-28 rounded-md border px-2.5 py-2 text-center text-sm tabular-nums outline-none focus:ring-1 ${
                  theme === 'dark'
                    ? 'border-[#2D2823] bg-[#13110F] text-[#EAE4D7] focus:ring-emerald-500'
                    : theme === 'white'
                      ? 'border-neutral-200 bg-neutral-50 text-neutral-950 focus:ring-[#14532D]'
                      : 'border-[#DFD5C3] bg-[#F6F1E6] text-[#1C1917] focus:ring-[#14532D]'
                }`}
              />
              <button
                type="submit"
                className={`inline-flex items-center gap-1 rounded-md px-3.5 py-2 text-xs font-semibold text-white sm:text-sm ${
                  theme === 'dark'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-[#14532D] hover:bg-[#166534]'
                }`}
              >
                <CornerDownRight className="h-3.5 w-3.5" />
                <span>যান</span>
              </button>
            </form>

            <div className="relative w-full md:w-80">
              <Search
                className={`pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 ${mutedClass}`}
              />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                dir="auto"
                value={juzQuery}
                onChange={(e) => setJuzQuery(e.target.value)}
                placeholder="জুয, পারা বা সূরা খুঁজুন..."
                className={`w-full rounded-md border py-2 pr-9 pl-9 text-sm outline-none focus:ring-1 ${
                  theme === 'dark'
                    ? 'focus:ring-emerald-500'
                    : 'focus:ring-[#14532D]'
                } ${borderClass} ${
                  theme === 'paper'
                    ? 'bg-[#F6F1E6] placeholder:text-[#8C8275]'
                    : theme === 'white'
                      ? 'bg-neutral-50 placeholder:text-neutral-400'
                      : 'bg-[#13110F] placeholder:text-[#787066]'
                }`}
              />
              {juzQuery && (
                <button
                  type="button"
                  onClick={() => setJuzQuery('')}
                  aria-label="অনুসন্ধান মুছুন"
                  className={`absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 transition-colors ${mutedClass} ${cardHover}`}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {filteredJuzs.length === 0 ? (
            <div className={`py-12 text-center ${mutedClass}`}>
              <p className="font-book-serif text-sm sm:text-base">
                কোনো জুয বা পারা পাওয়া যায়নি।
              </p>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredJuzs.map((juz) => {
                const isActive = juz.juzNumber === activeLocation.juzNumber;
                return (
                  <button
                    key={juz.juzNumber}
                    type="button"
                    onClick={() => jumpToVerse(juz.startSurah, juz.startAyah)}
                    className={`group flex flex-col justify-between rounded-md border p-4 text-left transition-colors ${borderClass} ${cardHover} ${
                      isActive
                        ? theme === 'dark'
                          ? 'border-emerald-500/60 bg-[#221E1A]'
                          : theme === 'paper'
                            ? 'border-[#14532D]/40 bg-[#F2E9D5]/80'
                            : 'border-[#14532D]/40 bg-neutral-100'
                        : ''
                    }`}
                  >
                    <div className="flex w-full items-baseline justify-between gap-2">
                      <div className="flex min-w-0 items-baseline gap-2">
                        <span
                          className={`font-book-serif text-sm font-bold ${
                            isActive ? accentTextClass : ''
                          }`}
                        >
                          পারা {toBengaliDigits(juz.juzNumber)}.
                        </span>
                        <span className="font-book-serif truncate text-base font-semibold">
                          {juz.nameBn}
                        </span>
                      </div>
                      <span
                        dir="rtl"
                        lang="ar"
                        className={`font-qpc-nastaleeq quran-text shrink-0 text-lg leading-none ${accentTextClass}`}
                      >
                        {juz.nameAr}
                      </span>
                    </div>

                    <div className={`font-book-serif mt-2 truncate text-xs ${mutedClass}`}>
                      {formatVerseRangeLabel(
                        surahsById,
                        juz.startSurah,
                        juz.startAyah,
                        juz.endSurah,
                        juz.endAyah
                      )}
                    </div>

                    <div className="mt-2.5 flex w-full items-center justify-between">
                      <span className={`font-book-serif text-xs tabular-nums ${mutedClass}`}>
                        পৃষ্ঠা {toBengaliDigits(juz.startPage)}–
                        {toBengaliDigits(juz.endPage)}
                      </span>
                      <ArrowRight
                        className={`h-4 w-4 opacity-40 transition-all group-hover:translate-x-0.5 group-hover:opacity-90 ${mutedClass}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {browseMode === 'page' && (
        <>
          <div
            className={`flex flex-col justify-between gap-3 border-b py-5 lg:flex-row lg:items-center ${borderClass}`}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parsePositiveIntInput(pageJumpInput) ?? 1;
                const clamped = Math.max(
                  1,
                  Math.min(TOTAL_MUSHAF_PAGES, parsed)
                );
                const page = MUSHAF_PAGES[clamped - 1];
                if (page) {
                  jumpToVerse(page.startSurah, page.startAyah);
                  setPageJumpInput('');
                }
              }}
              className="font-book-serif flex flex-wrap items-center gap-2"
            >
              <span className={`text-xs font-medium sm:text-sm ${mutedClass}`}>
                সরাসরি পৃষ্ঠায় যান:
              </span>
              <input
                type="text"
                inputMode="numeric"
                enterKeyHint="go"
                value={pageJumpInput}
                onChange={(e) =>
                  setPageJumpInput(e.target.value.replace(/[^0-9০-৯]/g, ''))
                }
                placeholder={`১–${toBengaliDigits(TOTAL_MUSHAF_PAGES)}`}
                aria-label="সরাসরি পৃষ্ঠা নম্বর"
                className={`w-28 rounded-md border px-2.5 py-2 text-center text-sm tabular-nums outline-none focus:ring-1 ${
                  theme === 'dark'
                    ? 'border-[#2D2823] bg-[#13110F] text-[#EAE4D7] focus:ring-emerald-500'
                    : theme === 'white'
                      ? 'border-neutral-200 bg-neutral-50 text-neutral-950 focus:ring-[#14532D]'
                      : 'border-[#DFD5C3] bg-[#F6F1E6] text-[#1C1917] focus:ring-[#14532D]'
                }`}
              />
              <button
                type="submit"
                className={`inline-flex items-center gap-1 rounded-md px-3.5 py-2 text-xs font-semibold text-white sm:text-sm ${
                  theme === 'dark'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-[#14532D] hover:bg-[#166534]'
                }`}
              >
                <CornerDownRight className="h-3.5 w-3.5" />
                <span>যান</span>
              </button>
            </form>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <ThemedDropdownSelect
                ariaLabel="জুয অনুযায়ী পৃষ্ঠা ফিল্টার"
                listAriaLabel="সব জুয (৩০) তালিকা"
                value={pageJuzFilter === 'all' ? 'all' : String(pageJuzFilter)}
                onChange={(val) =>
                  setPageJuzFilter(val === 'all' ? 'all' : Number(val))
                }
                theme={theme}
                menuMinWidth={265}
                buttonClassName={`min-w-[180px] px-3 py-2 text-sm ${borderClass} ${
                  theme === 'paper'
                    ? 'bg-[#F6F1E6] text-[#1C1917]'
                    : theme === 'white'
                      ? 'bg-neutral-50 text-neutral-950'
                      : 'bg-[#13110F] text-[#EAE4D7]'
                }`}
                options={[
                  {
                    value: 'all',
                    label: `সব জুয (${toBengaliDigits(TOTAL_JUZ_COUNT)})`,
                    hint: `${toBengaliDigits(TOTAL_MUSHAF_PAGES)} পৃ.`,
                  },
                  ...QURAN_JUZS.map((j) => ({
                    value: String(j.juzNumber),
                    label: `পারা ${toBengaliDigits(j.juzNumber)} · ${j.nameBn}`,
                    hint: `পৃ. ${toBengaliDigits(j.startPage)}–${toBengaliDigits(j.endPage)}`,
                  })),
                ]}
              />

              <div className="relative w-full sm:w-64">
                <Search
                  className={`pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 ${mutedClass}`}
                />
                <input
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  dir="auto"
                  value={pageQuery}
                  onChange={(e) => setPageQuery(e.target.value)}
                  placeholder="পৃষ্ঠা নং বা সূরা..."
                  className={`w-full rounded-md border py-2 pr-9 pl-9 text-sm outline-none focus:ring-1 ${
                    theme === 'dark'
                      ? 'focus:ring-emerald-500'
                      : 'focus:ring-[#14532D]'
                  } ${borderClass} ${
                    theme === 'paper'
                      ? 'bg-[#F6F1E6] placeholder:text-[#8C8275]'
                      : theme === 'white'
                        ? 'bg-neutral-50 placeholder:text-neutral-400'
                        : 'bg-[#13110F] placeholder:text-[#787066]'
                  }`}
                />
                {pageQuery && (
                  <button
                    type="button"
                    onClick={() => setPageQuery('')}
                    aria-label="অনুসন্ধান মুছুন"
                    className={`absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 transition-colors ${mutedClass} ${cardHover}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {filteredPages.length === 0 ? (
            <div className={`py-12 text-center ${mutedClass}`}>
              <p className="font-book-serif text-sm sm:text-base">
                কোনো পৃষ্ঠা পাওয়া যায়নি।
              </p>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredPages.map((page) => {
                const isActive = page.pageNumber === activeLocation.pageNumber;
                return (
                  <button
                    key={page.pageNumber}
                    type="button"
                    onClick={() => jumpToVerse(page.startSurah, page.startAyah)}
                    className={`group flex flex-col justify-between rounded-md border p-3.5 text-left transition-colors ${borderClass} ${cardHover} ${
                      isActive
                        ? theme === 'dark'
                          ? 'border-emerald-500/60 bg-[#221E1A]'
                          : theme === 'paper'
                            ? 'border-[#14532D]/40 bg-[#F2E9D5]/80'
                            : 'border-[#14532D]/40 bg-neutral-100'
                        : ''
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        className={`font-book-serif text-base font-bold tabular-nums ${
                          isActive ? accentTextClass : ''
                        }`}
                      >
                        পৃষ্ঠা {toBengaliDigits(page.pageNumber)}
                      </span>
                      <span
                        className={`font-book-serif rounded border px-2 py-0.5 text-[11px] font-medium ${borderClass} ${accentTextClass}`}
                      >
                        পারা {toBengaliDigits(page.juzNumber)}
                      </span>
                    </div>

                    <div className="mt-2 flex w-full items-center justify-between gap-2">
                      <span className={`font-book-serif truncate text-xs ${mutedClass}`}>
                        {formatVerseRangeLabel(
                          surahsById,
                          page.startSurah,
                          page.startAyah,
                          page.endSurah,
                          page.endAyah
                        )}
                      </span>
                      <ArrowRight
                        className={`h-3.5 w-3.5 shrink-0 opacity-40 transition-all group-hover:translate-x-0.5 group-hover:opacity-90 ${mutedClass}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {browseMode === 'surah' && (
        <>
          {/* Index Filter Bar */}
          <div
            className={`flex flex-col justify-between gap-4 border-b py-5 sm:flex-row sm:items-center ${borderClass}`}
          >
        <div className="flex items-center gap-5 text-sm">
          {(['all', 'মাক্কী', 'মাদানী'] as const).map((type) => {
            const label =
              type === 'all' ? 'সব সূরা (১১৪)' : type;
            const active = filterType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setFilterType(type)}
                className={`font-book-serif inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-1 text-[15px] font-medium transition-colors ${
                  active
                    ? theme === 'dark'
                      ? 'border-emerald-400 text-[#EAE4D7]'
                      : 'border-[#14532D] text-[#14532D]'
                    : `border-transparent ${mutedClass}`
                }`}
              >
                {type !== 'all' && <RevelationIcon type={type} theme={theme} />}
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72 md:w-80">
          <Search
            className={`pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 ${mutedClass}`}
          />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            dir="auto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="সূরা বা আয়াত খুঁজুন..."
            className={`w-full rounded-md border py-2 pr-9 pl-9 text-sm outline-none focus:ring-1 ${
              theme === 'dark'
                ? 'focus:ring-emerald-500'
                : 'focus:ring-[#14532D]'
            } ${borderClass} ${
              theme === 'paper'
                ? 'bg-[#F6F1E6] placeholder:text-[#8C8275]'
                : theme === 'white'
                  ? 'bg-neutral-50 placeholder:text-neutral-400'
                  : 'bg-[#13110F] placeholder:text-[#787066]'
            }`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="অনুসন্ধান মুছুন"
              className={`absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 transition-colors ${mutedClass} ${cardHover}`}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Direct Surah + Ayah Jump Bar */}
      <div className={`border-b py-3.5 ${borderClass}`}>
        <div className="max-w-xl">
          <SurahAyahJumpBar
            surahs={surahs}
            defaultSurahId={lastReadSurahId}
            theme={theme}
            label="সরাসরি আয়াতে যান:"
            onJump={(surahId, ayahNumber) => onSelectSurah(surahId, ayahNumber)}
          />
        </div>
      </div>

      {/* Matching Surahs Grid */}
      {visibleSurahs.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visibleSurahs.map((surah) => {
            const extra = trimmedQuery ? getSurahExtraInfo(surah.id) : undefined;
            const isJumpOpen = jumpSurahId === surah.id;
            const maxAyah = surah.ayahCount || surah.ayahs.length || 1;
            return (
              <div
                key={surah.id}
                className={`group flex flex-col justify-between rounded-md border p-3.5 transition-colors ${borderClass} ${cardHover}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectSurah(surah.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex min-w-0 items-baseline gap-2">
                        <span
                          className={`font-book-serif text-sm font-bold print:text-black ${
                            theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                          }`}
                        >
                          {surah.serialBn}.
                        </span>
                        <span className="font-book-serif truncate text-base font-semibold">
                          {surah.name}
                        </span>
                      </div>
                      {extra?.ar && (
                        <span
                          dir="rtl"
                          lang="ar"
                          className={`font-qpc-nastaleeq quran-text shrink-0 text-lg leading-none ${accentTextClass}`}
                        >
                          {extra.ar}
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-1 truncate text-xs print:text-black ${
                        theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                      }`}
                    >
                      {surah.nameMeaning}
                    </div>
                    <div className={`font-book-serif mt-1.5 flex items-center gap-1 text-xs ${mutedClass}`}>
                      <RevelationIcon type={surah.revelationType} theme={theme} className="h-3 w-3" />
                      <span>
                        {surah.revelationType} · {surah.ayahCountBn} আয়াত
                      </span>
                    </div>
                  </button>

                  <div className="flex shrink-0 flex-col items-end justify-between gap-2 self-stretch">
                    <ArrowRight
                      className={`mt-1 h-4 w-4 opacity-0 transition-opacity group-hover:opacity-70 ${mutedClass}`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (isJumpOpen) {
                          setJumpSurahId(null);
                        } else {
                          setJumpSurahId(surah.id);
                          setJumpAyahInput('');
                        }
                      }}
                      aria-label={`সূরা ${surah.name}-এর নির্দিষ্ট আয়াতে যান`}
                      aria-expanded={isJumpOpen}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        isJumpOpen
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-300'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : `${borderClass} ${mutedClass}`
                      }`}
                    >
                      <CornerDownRight className="h-3 w-3" />
                      <span>আয়াত</span>
                    </button>
                  </div>
                </div>

                {isJumpOpen && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const parsed = parseAyahInputNumber(jumpAyahInput) ?? 1;
                      const targetAyah = resolveAyahTargetNumber(surah, parsed);
                      setJumpSurahId(null);
                      setJumpAyahInput('');
                      onSelectSurah(surah.id, targetAyah);
                    }}
                    className={`mt-3 flex items-center gap-1.5 border-t pt-2.5 ${borderClass}`}
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      enterKeyHint="go"
                      autoFocus
                      value={jumpAyahInput}
                      onChange={(e) =>
                        setJumpAyahInput(e.target.value.replace(/[^0-9০-৯]/g, ''))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setJumpSurahId(null);
                        }
                      }}
                      placeholder={`আয়াত (১–${toBengaliDigits(maxAyah)})`}
                      aria-label={`${surah.name} আয়াত নম্বর`}
                      className={`font-book-serif min-w-0 flex-1 rounded border px-2.5 py-1 text-xs tabular-nums outline-none focus:ring-1 ${
                        theme === 'dark'
                          ? 'border-[#2D2823] bg-[#13110F] text-[#EAE4D7] focus:ring-emerald-500'
                          : theme === 'white'
                            ? 'border-neutral-200 bg-neutral-50 text-neutral-950 focus:ring-[#14532D]'
                            : 'border-[#DFD5C3] bg-[#F6F1E6] text-[#1C1917] focus:ring-[#14532D]'
                      }`}
                    />
                    <button
                      type="submit"
                      className={`font-book-serif shrink-0 rounded px-3 py-1 text-xs font-semibold text-white transition-colors ${
                        theme === 'dark'
                          ? 'bg-emerald-600 hover:bg-emerald-500'
                          : 'bg-[#14532D] hover:bg-[#166534]'
                      }`}
                    >
                      যান
                    </button>
                    <button
                      type="button"
                      onClick={() => setJumpSurahId(null)}
                      aria-label="বন্ধ করুন"
                      className={`rounded p-1 ${mutedClass}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Ayah Search Results (Arabic & Bengali) */}
      {hasAyahMatches && (
        <div
          className={
            visibleSurahs.length > 0
              ? `mt-8 border-t pt-6 ${borderClass}`
              : 'mt-6'
          }
        >
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-book-serif text-base font-semibold sm:text-lg">
              আয়াতে অনুসন্ধান ফলাফল ({toBengaliDigits(ayahMatches.length)})
            </h2>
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
                  onClick={() => onSelectSurah(match.suraId, match.ayah)}
                  className={`group block w-full rounded-md border p-4 text-left transition-colors sm:p-5 ${borderClass} ${cardHover}`}
                >
                  <div
                    className={`flex items-center justify-between gap-3 border-b pb-2.5 ${borderClass}`}
                  >
                    <div className="font-book-serif flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold sm:text-[15px]">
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
                      className={`font-qpc-nastaleeq quran-text mt-3.5 text-right text-[24px] leading-[2.2] sm:text-[28px] md:text-[30px] ${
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
                      className={`font-book-serif mt-2.5 text-sm leading-relaxed sm:text-[15px] ${mutedClass}`}
                    >
                      {bengaliPreview.truncatedStart && '… '}
                      {bengaliPreview.segments.map((seg, idx) =>
                        seg.highlighted ? (
                          <span key={idx} className={`rounded-xs px-0.5 font-medium ${highlightClass}`}>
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

      {/* Empty Search State */}
      {visibleSurahs.length === 0 && !hasAyahMatches && (
        <div className={`py-12 text-center ${mutedClass}`}>
          <p className="font-book-serif text-sm sm:text-base">
            {trimmedQuery.length === 1
              ? 'আয়াত খুঁজতে অন্তত ২টি অক্ষর লিখুন।'
              : 'কোনো সূরা বা আয়াত পাওয়া যায়নি।'}
          </p>
          {trimmedQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className={`mt-4 inline-flex items-center gap-1.5 rounded-md border px-4 py-2 text-xs font-medium transition-colors sm:text-sm ${borderClass} ${cardHover}`}
            >
              <X className="h-3.5 w-3.5" />
              <span>অনুসন্ধান মুছুন</span>
            </button>
          )}
        </div>
      )}
        </>
      )}
    </section>
  );
};
