import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  CornerDownRight,
  Download,
  Search,
  X,
} from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import type { MergedSurah, TafsirLanguage, ThemeMode } from '../types/quran';
import { FAQ_ITEMS_BY_LANG, HOWTO_PDF_BY_LANG } from '../utils/seo';
import {
  buildSurahsByIdMap,
  formatVerseRangeLabel,
  getJuzDisplayName,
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
  const { lang, uiFontClass, copy, n, surahName, surahMeaning, revelationLabel } =
    useAppLanguage();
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

  const makkiCount = useMemo(
    () => surahs.filter((s) => s.revelationType === 'মাক্কী').length,
    [surahs]
  );
  const madaniCount = useMemo(
    () => surahs.filter((s) => s.revelationType === 'মাদানী').length,
    [surahs]
  );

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
          className={`font-qpc-nastaleeq text-3xl sm:text-4xl ${accentTextClass}`}
        >
          اَلْقُرْاٰنُ الْكَرِيْمُ
        </div>
        <h1 className={`${uiFontClass} mt-3 text-3xl font-bold tracking-tight sm:text-4xl`}>
          {copy.brandShort}
        </h1>
        <p className={`${uiFontClass} mt-2 text-sm sm:text-base ${mutedClass}`}>
          {copy.brandSubtitle}
        </p>

        {/* Primary Action Strip */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {lastReadSurah && (
            <button
              type="button"
              onClick={() => onSelectSurah(lastReadSurah.id)}
              className={`${uiFontClass} inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
                theme === 'dark'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-[#14532D] text-white hover:bg-[#166534]'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span>
                {copy.continueReadingPrefix}: {n(lastReadSurah.id)}. {surahName(lastReadSurah)}
              </span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPdfModal}
            className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors ${borderClass} ${cardHover}`}
          >
            <Download className="h-4 w-4" />
            <span>{copy.customizeQuranShortBtn}</span>
          </button>
        </div>
      </div>

      {/* Primary Index Switcher: Surah | Juz | Page */}
      <div className={`flex flex-wrap items-center justify-center gap-2 border-b py-4 sm:gap-3 ${borderClass}`}>
        {(
          [
            { id: 'surah', label: copy.modeSurahCount(surahs.length) },
            { id: 'juz', label: copy.modeJuzCount(TOTAL_JUZ_COUNT) },
            { id: 'page', label: copy.modePageCount(TOTAL_MUSHAF_PAGES) },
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
                {copy.juzDirectLabel}:
              </span>
              <input
                type="text"
                inputMode="numeric"
                enterKeyHint="go"
                value={juzJumpInput}
                onChange={(e) =>
                  setJuzJumpInput(
                    e.target.value.replace(
                      /[^0-9০-৯٠-٩〇零一二两兩三四五六七八九十百千]/g,
                      ''
                    )
                  )
                }
                placeholder={`${n(1)}–${n(TOTAL_JUZ_COUNT)}`}
                aria-label={copy.directJuzAria}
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
                <CornerDownRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                <span>{copy.goBtn}</span>
              </button>
            </form>

            <div className="relative w-full md:w-80">
              <Search
                className={`pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 ${mutedClass}`}
              />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                dir="auto"
                value={juzQuery}
                onChange={(e) => setJuzQuery(e.target.value)}
                placeholder={copy.searchJuzOrSurahPlaceholder}
                className={`w-full rounded-md border py-2 pe-9 ps-9 text-sm outline-none focus:ring-1 ${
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
                  aria-label={copy.clearSearchAria}
                  className={`absolute top-1/2 end-2 -translate-y-1/2 rounded p-1 transition-colors ${mutedClass} ${cardHover}`}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {filteredJuzs.length === 0 ? (
            <div className={`py-12 text-center ${mutedClass}`}>
              <p className="font-book-serif text-sm sm:text-base">
                {copy.juzEmpty}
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
                    className={`group flex flex-col justify-between rounded-md border p-4 text-start transition-colors ${borderClass} ${cardHover} ${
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
                          {copy.juzPrefix(juz.juzNumber)}.
                        </span>
                        <span className="font-book-serif truncate text-base font-semibold">
                          {getJuzDisplayName(juz, lang)}
                        </span>
                      </div>
                      {lang !== 'ar' && (
                        <span
                          dir="rtl"
                          lang="ar"
                          className={`font-qpc-nastaleeq quran-text shrink-0 text-lg leading-none ${accentTextClass}`}
                        >
                          {juz.nameAr}
                        </span>
                      )}
                    </div>

                    <div className={`font-book-serif mt-2 truncate text-xs ${mutedClass}`}>
                      {formatVerseRangeLabel(
                        surahsById,
                        juz.startSurah,
                        juz.startAyah,
                        juz.endSurah,
                        juz.endAyah,
                        lang
                      )}
                    </div>

                    <div className="mt-2.5 flex w-full items-center justify-between">
                      <span className={`font-book-serif text-xs tabular-nums ${mutedClass}`}>
                        {copy.pagePrefix(juz.startPage)}–{n(juz.endPage)}
                      </span>
                      <ArrowRight
                        className={`h-4 w-4 opacity-40 transition-all group-hover:opacity-90 rtl:rotate-180 ${mutedClass}`}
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
                {copy.pageDirectLabel}:
              </span>
              <input
                type="text"
                inputMode="numeric"
                enterKeyHint="go"
                value={pageJumpInput}
                onChange={(e) =>
                  setPageJumpInput(
                    e.target.value.replace(
                      /[^0-9০-৯٠-٩〇零一二两兩三四五六七八九十百千]/g,
                      ''
                    )
                  )
                }
                placeholder={`${n(1)}–${n(TOTAL_MUSHAF_PAGES)}`}
                aria-label={copy.directPageAria}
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
                <CornerDownRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                <span>{copy.goBtn}</span>
              </button>
            </form>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <ThemedDropdownSelect
                ariaLabel={copy.allJuzFilterAria}
                listAriaLabel={copy.allJuzListAria}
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
                    label: copy.allJuzOptionWithCount(TOTAL_JUZ_COUNT),
                    hint: copy.pagesShort(TOTAL_MUSHAF_PAGES),
                  },
                  ...QURAN_JUZS.map((j) => ({
                    value: String(j.juzNumber),
                    label: `${copy.juzPrefix(j.juzNumber)} · ${getJuzDisplayName(j, lang)}`,
                    hint: `${copy.pagePrefixShort(j.startPage)}–${n(j.endPage)}`,
                  })),
                ]}
              />

              <div className="relative w-full sm:w-64">
                <Search
                  className={`pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 ${mutedClass}`}
                />
                <input
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  dir="auto"
                  value={pageQuery}
                  onChange={(e) => setPageQuery(e.target.value)}
                  placeholder={copy.searchPagePlaceholder}
                  className={`w-full rounded-md border py-2 pe-9 ps-9 text-sm outline-none focus:ring-1 ${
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
                    aria-label={copy.clearSearchAria}
                    className={`absolute top-1/2 end-2 -translate-y-1/2 rounded p-1 transition-colors ${mutedClass} ${cardHover}`}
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
                {copy.pageEmpty}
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
                    className={`group flex flex-col justify-between rounded-md border p-3.5 text-start transition-colors ${borderClass} ${cardHover} ${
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
                        {copy.pagePrefix(page.pageNumber)}
                      </span>
                      <span
                        className={`font-book-serif rounded border px-2 py-0.5 text-[11px] font-medium ${borderClass} ${accentTextClass}`}
                      >
                        {copy.juzPrefix(page.juzNumber)}
                      </span>
                    </div>

                    <div className="mt-2 flex w-full items-center justify-between gap-2">
                      <span className={`font-book-serif truncate text-xs ${mutedClass}`}>
                        {formatVerseRangeLabel(
                          surahsById,
                          page.startSurah,
                          page.startAyah,
                          page.endSurah,
                          page.endAyah,
                          lang
                        )}
                      </span>
                      <ArrowRight
                        className={`h-3.5 w-3.5 shrink-0 opacity-40 transition-all group-hover:opacity-90 rtl:rotate-180 ${mutedClass}`}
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
              type === 'all'
                ? copy.filterAllSurahs(surahs.length)
                : type === 'মাক্কী'
                  ? copy.filterMakki(makkiCount)
                  : copy.filterMadani(madaniCount);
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
            className={`pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 ${mutedClass}`}
          />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            dir="auto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchSurahOrAyahPlaceholder}
            className={`w-full rounded-md border py-2 pe-9 ps-9 text-sm outline-none focus:ring-1 ${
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
              aria-label={copy.clearSearchAria}
              className={`absolute top-1/2 end-2 -translate-y-1/2 rounded p-1 transition-colors ${mutedClass} ${cardHover}`}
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
            label={`${copy.jumpQuickHeading}:`}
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
                    className="min-w-0 flex-1 text-start"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex min-w-0 items-baseline gap-2">
                        <span
                          className={`font-book-serif text-sm font-bold tabular-nums print:text-black ${
                            theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                          }`}
                        >
                          {n(surah.id)}.
                        </span>
                        <span className="font-book-serif truncate text-base font-semibold">
                          {surahName(surah)}
                        </span>
                      </div>
                      {extra?.ar && lang !== 'ar' && (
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
                      {surahMeaning(surah)}
                    </div>
                    <div className={`font-book-serif mt-1.5 flex items-center gap-1 text-xs ${mutedClass}`}>
                      <RevelationIcon type={surah.revelationType} theme={theme} className="h-3 w-3" />
                      <span>
                        {revelationLabel(surah.revelationType)} · {copy.ayahsCountLabel(surah.ayahCount)}
                      </span>
                    </div>
                  </button>

                  <div className="flex shrink-0 flex-col items-end justify-between gap-2 self-stretch">
                    <ArrowRight
                      className={`mt-1 h-4 w-4 opacity-0 transition-opacity group-hover:opacity-70 rtl:rotate-180 ${mutedClass}`}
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
                      aria-label={copy.surahJumpHint(surahName(surah))}
                      aria-expanded={isJumpOpen}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        isJumpOpen
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-300'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : `${borderClass} ${mutedClass}`
                      }`}
                    >
                      <CornerDownRight className="h-3 w-3 rtl:-scale-x-100" />
                      <span>{copy.ayahWord}</span>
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
                        setJumpAyahInput(
                          e.target.value.replace(
                            /[^0-9০-৯٠-٩〇零一二两兩三四五六七八九十百千]/g,
                            ''
                          )
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setJumpSurahId(null);
                        }
                      }}
                      placeholder={copy.surahJumpPlaceholder(maxAyah)}
                      aria-label={copy.surahAyahAria(surahName(surah))}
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
                      {copy.goBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setJumpSurahId(null)}
                      aria-label={copy.closeLabel}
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

      {/* Ayah Search Results */}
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
              {copy.ayahResultsHeading(ayahMatches.length)}
            </h2>
            {ayahMatches.length >= 50 && (
              <span className={`text-xs ${mutedClass}`}>
                {copy.showingTopResults(50)}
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
                  className={`group block w-full rounded-md border p-4 text-start transition-colors sm:p-5 ${borderClass} ${cardHover}`}
                >
                  <div
                    className={`flex items-center justify-between gap-3 border-b pb-2.5 ${borderClass}`}
                  >
                    <div className="font-book-serif flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold sm:text-[15px]">
                      <span className={accentTextClass}>
                        {n(match.suraId)}. {surahName(match.suraId, match.surahName)}
                      </span>
                      <span className={mutedClass} aria-hidden="true">
                        ·
                      </span>
                      <span className={mutedClass}>
                        {copy.bookmarkedAyahPrefix(n(match.ayah))}
                      </span>
                    </div>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 opacity-50 transition-all group-hover:opacity-100 rtl:rotate-180 ${mutedClass}`}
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
            {copy.noSearchResults(trimmedQuery)}
          </p>
          {trimmedQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className={`mt-4 inline-flex items-center gap-1.5 rounded-md border px-4 py-2 text-xs font-medium transition-colors sm:text-sm ${borderClass} ${cardHover}`}
            >
              <X className="h-3.5 w-3.5" />
              <span>{copy.clearSearchAria}</span>
            </button>
          )}
        </div>
      )}
        </>
      )}

      {/* Editorial AEO / GEO Guide & FAQ Section (Matches Structured Data) */}
      <aside
        aria-label={HOWTO_PDF_BY_LANG[lang].name}
        className={`mt-12 border-t pt-8 ${borderClass}`}
      >
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className={`${uiFontClass} text-base font-bold sm:text-lg`}>
              {HOWTO_PDF_BY_LANG[lang].name}
            </h2>
            <p className={`mt-1.5 text-xs leading-relaxed sm:text-sm ${mutedClass}`}>
              {HOWTO_PDF_BY_LANG[lang].description}
            </p>
            <ol className="mt-4 space-y-2.5">
              {HOWTO_PDF_BY_LANG[lang].steps.map((step, idx) => (
                <li
                  key={step.name}
                  className={`rounded-md border px-3.5 py-2.5 ${borderClass}`}
                >
                  <div className={`${uiFontClass} flex items-baseline gap-1.5 text-xs font-semibold sm:text-sm`}>
                    <span className={`shrink-0 text-sm font-bold tabular-nums sm:text-[15px] ${accentTextClass}`}>
                      {n(idx + 1)}.
                    </span>
                    <span>{step.name}</span>
                  </div>
                  <p className={`${uiFontClass} mt-1 text-xs leading-relaxed ${mutedClass}`}>
                    {step.text}
                  </p>
                </li>
              ))}
            </ol>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              {(
                [
                  { id: 'en', label: 'English (US / Global)', href: './?lang=en' },
                  { id: 'ar', label: 'العربية (السعودية)', href: './?lang=ar' },
                  { id: 'zh', label: '简体中文 (中国)', href: './?lang=zh' },
                  { id: 'bn', label: 'বাংলা (বাংলাদেশ)', href: './?lang=bn' },
                ] as const
              ).map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  hrefLang={item.id}
                  className={`rounded border px-2.5 py-1 transition-colors ${borderClass} ${cardHover} ${
                    lang === item.id ? `${accentTextClass} font-semibold` : mutedClass
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </div>
          </div>

          <div>
            <h2 className={`${uiFontClass} text-base font-bold sm:text-lg`}>
              {
                (
                  {
                    bn: 'সাধারণ জিজ্ঞাসা (FAQ)',
                    en: 'Frequently Asked Questions',
                    ar: 'الأسئلة الشائعة',
                    zh: '常见问题解答',
                  } satisfies Record<TafsirLanguage, string>
                )[lang]
              }
            </h2>
            <div className="mt-3 space-y-2">
              {FAQ_ITEMS_BY_LANG[lang].map((faq) => (
                <details
                  key={faq.question}
                  className={`group rounded-md border px-3.5 py-2.5 ${borderClass}`}
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold sm:text-sm [&::-webkit-details-marker]:hidden">
                    <span>{faq.question}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 opacity-60 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className={`mt-2 text-xs leading-relaxed sm:text-sm ${mutedClass}`}>
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </section>
  );
};
