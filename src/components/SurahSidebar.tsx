import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, CornerDownRight, Search, X } from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import type {
  ActiveView,
  BookmarkItem,
  MergedSurah,
  ThemeMode,
} from '../types/quran';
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
  matchesSurahQuery,
  resolveAyahTargetNumber,
  searchAyahs,
} from '../utils/quranMerge';
import { RevelationIcon } from './RevelationIcon';
import { parseAyahInputNumber, SurahAyahJumpBar } from './SurahAyahJumpBar';
import { ThemedDropdownSelect } from './ThemedDropdownSelect';

type IndexBrowseMode = 'surah' | 'juz' | 'page';

interface SurahSidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  activeTab: 'surahs' | 'bookmarks';
  onChangeTab: (tab: 'surahs' | 'bookmarks') => void;
  surahs: MergedSurah[];
  currentSurahId: number;
  currentAyahNumber?: number;
  activeView: ActiveView;
  onSelectSurah: (surahId: number, ayahNumber?: number) => void;
  bookmarks: BookmarkItem[];
  onRemoveBookmark: (suraId: number, ayah: number) => void;
  theme: ThemeMode;
  headerVisible: boolean;
}

export const SurahSidebar: React.FC<SurahSidebarProps> = ({
  open,
  onCloseMobile,
  activeTab,
  onChangeTab,
  surahs,
  currentSurahId,
  currentAyahNumber = 1,
  activeView,
  onSelectSurah,
  bookmarks,
  onRemoveBookmark,
  theme,
  headerVisible,
}) => {
  const { lang, copy, n, surahName, surahMeaning, revelationLabel } =
    useAppLanguage();
  const [browseMode, setBrowseMode] = useState<IndexBrowseMode>('surah');
  const [query, setQuery] = useState('');
  const [juzQuery, setJuzQuery] = useState('');
  const [juzJumpInput, setJuzJumpInput] = useState('');
  const [pageQuery, setPageQuery] = useState('');
  const [pageJumpInput, setPageJumpInput] = useState('');
  const [pageJuzFilter, setPageJuzFilter] = useState<number | 'all'>('all');
  const [jumpSurahId, setJumpSurahId] = useState<number | null>(null);
  const [jumpAyahInput, setJumpAyahInput] = useState('');
  const [isTabletDrawerViewport, setIsTabletDrawerViewport] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth >= 640 && window.innerWidth < 1024
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 640px) and (max-width: 1023px)');
    const sync = () => setIsTabletDrawerViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useModalBackHandler(open && isTabletDrawerViewport, onCloseMobile);

  const surahsById = useMemo(() => buildSurahsByIdMap(surahs), [surahs]);

  const activeLocation = useMemo(
    () => getPageAndJuzForVerse(currentSurahId, currentAyahNumber),
    [currentSurahId, currentAyahNumber]
  );

  const filteredSurahs = useMemo(() => {
    const q = query.trim();
    if (!q) return surahs;
    return surahs.filter((s) => matchesSurahQuery(s, q));
  }, [surahs, query]);

  const ayahMatches = useMemo(() => {
    return searchAyahs(surahs, query, 30);
  }, [surahs, query]);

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

  if (!open) return null;

  const jumpToVerse = (surahId: number, ayahNum: number) => {
    const targetSurah = surahsById.get(surahId);
    const resolved = targetSurah
      ? resolveAyahTargetNumber(targetSurah, ayahNum)
      : ayahNum;
    onSelectSurah(surahId, resolved);
    onCloseMobile();
  };

  const bgClass =
    theme === 'paper'
      ? 'bg-[#F6F1E6] border-[#E2D8C5] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-neutral-50 border-neutral-200 text-neutral-900'
        : 'bg-[#141210] border-[#2D2823] text-[#EAE4D7]';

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

  const hoverClass =
    theme === 'paper'
      ? 'hover:bg-[#ECE4D3]'
      : theme === 'white'
        ? 'hover:bg-neutral-200/70'
        : 'hover:bg-[#221E1A]';

  const activeRowClass =
    theme === 'paper'
      ? 'bg-[#E9DFCA] font-semibold'
      : theme === 'white'
        ? 'bg-neutral-200 font-semibold'
        : 'bg-[#28231E] font-semibold';

  const borderClass =
    theme === 'paper'
      ? 'border-[#EAE0CE]'
      : theme === 'white'
        ? 'border-neutral-200/75'
        : 'border-white/[0.08]';

  const accentTextClass =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const accentBtnClass =
    theme === 'dark'
      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
      : 'bg-[#14532D] text-white hover:bg-[#166534]';

  const modeSegWrapClass =
    theme === 'paper'
      ? 'bg-[#ECE4D3] border-[#DFD5C3]'
      : theme === 'white'
        ? 'bg-neutral-200/70 border-neutral-200'
        : 'bg-[#1B1916] border-[#2D2823]';

  const modeActiveClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1] text-[#14532D] shadow-xs'
      : theme === 'white'
        ? 'bg-white text-[#14532D] shadow-xs'
        : 'bg-[#2A2520] text-emerald-300 shadow-xs';

  return (
    <>
      {/* Tablet drawer backdrop */}
      <div
        className="no-print fixed inset-0 z-30 hidden bg-black/40 sm:block lg:hidden"
        onClick={onCloseMobile}
      />

      <aside
        data-scroll-lock-container="true"
        className={`no-print fixed top-0 start-0 z-30 hidden h-screen w-[300px] shrink-0 flex-col border-e transition-[background-color,border-color,padding,top,height] duration-300 sm:flex lg:sticky lg:pt-0 ${
          headerVisible
            ? 'pt-14 lg:top-14 lg:h-[calc(100vh-3.5rem)]'
            : 'pt-0 lg:top-0 lg:h-screen'
        } ${bgClass}`}
      >
        {/* Tab Bar */}
        <div className={`font-book-serif grid grid-cols-2 border-b text-xs font-medium ${borderClass}`}>
          <button
            type="button"
            onClick={() => onChangeTab('surahs')}
            className={`py-2.5 text-center transition-colors ${
              activeTab === 'surahs'
                ? theme === 'dark'
                  ? 'border-b-2 border-emerald-400 text-[#EAE4D7]'
                  : 'border-b-2 border-[#14532D] text-[#14532D]'
                : mutedClass
            }`}
          >
            {copy.indexTab(surahs.length)}
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('bookmarks')}
            className={`py-2.5 text-center transition-colors ${
              activeTab === 'bookmarks'
                ? theme === 'dark'
                  ? 'border-b-2 border-emerald-400 text-[#EAE4D7]'
                  : 'border-b-2 border-[#14532D] text-[#14532D]'
                : mutedClass
            }`}
          >
            {copy.savedTab(bookmarks.length)}
          </button>
        </div>

        {activeTab === 'surahs' ? (
          <>
            {/* Browse Mode Switcher: Surah | Juz | Page */}
            <div className={`border-b px-3 pt-2.5 pb-2 ${borderClass}`}>
              <div
                role="tablist"
                aria-label={copy.browseModeAria}
                className={`font-book-serif grid grid-cols-3 gap-1 rounded-md border p-0.5 text-[11px] font-semibold ${modeSegWrapClass}`}
              >
                {(
                  [
                    { id: 'surah', label: copy.modeSurah },
                    { id: 'juz', label: copy.modeJuzCount(TOTAL_JUZ_COUNT) },
                    { id: 'page', label: copy.modePageCount(TOTAL_MUSHAF_PAGES) },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={browseMode === m.id}
                    onClick={() => setBrowseMode(m.id)}
                    className={`rounded px-1.5 py-1.5 text-center transition-colors ${
                      browseMode === m.id ? modeActiveClass : mutedClass
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {browseMode === 'surah' && (
              <>
                {/* Search Input & Direct Surah+Ayah Jump */}
                <div className={`space-y-2 border-b p-3 ${borderClass}`}>
                  <div className="relative">
                    <Search
                      className={`pointer-events-none absolute top-2.5 start-2.5 h-4 w-4 ${mutedClass}`}
                    />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={copy.searchSurahOrAyahPlaceholder}
                      className={`w-full rounded-md border py-1.5 pe-8 ps-8 text-sm outline-none focus:ring-1 ${
                        theme === 'dark'
                          ? 'focus:ring-emerald-500'
                          : 'focus:ring-[#14532D]'
                      } ${inputClass}`}
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        aria-label={copy.clearSearchAria}
                        className={`absolute top-2 end-2 rounded p-0.5 ${mutedClass}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <SurahAyahJumpBar
                    surahs={surahs}
                    defaultSurahId={currentSurahId}
                    theme={theme}
                    compact
                    onJump={(surahId, ayahNumber) => {
                      onSelectSurah(surahId, ayahNumber);
                      onCloseMobile();
                    }}
                  />
                </div>
              </>
            )}

            {browseMode === 'juz' && (
              <>
                <div className={`space-y-2 border-b p-3 ${borderClass}`}>
                  <div className="relative">
                    <Search
                      className={`pointer-events-none absolute top-2.5 start-2.5 h-4 w-4 ${mutedClass}`}
                    />
                    <input
                      type="search"
                      value={juzQuery}
                      onChange={(e) => setJuzQuery(e.target.value)}
                      placeholder={copy.searchJuzOrSurahPlaceholder}
                      className={`w-full rounded-md border py-1.5 pe-8 ps-8 text-sm outline-none focus:ring-1 ${
                        theme === 'dark'
                          ? 'focus:ring-emerald-500'
                          : 'focus:ring-[#14532D]'
                      } ${inputClass}`}
                    />
                    {juzQuery && (
                      <button
                        type="button"
                        onClick={() => setJuzQuery('')}
                        aria-label={copy.clearSearchAria}
                        className={`absolute top-2 end-2 rounded p-0.5 ${mutedClass}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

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
                    className="font-book-serif flex items-center gap-1.5"
                  >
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
                      placeholder={copy.directJuzPlaceholder(TOTAL_JUZ_COUNT)}
                      aria-label={copy.directJuzAria}
                      className={`min-w-0 flex-1 rounded-md border px-2.5 py-1.5 text-xs tabular-nums outline-none focus:ring-1 ${
                        theme === 'dark'
                          ? 'focus:ring-emerald-500'
                          : 'focus:ring-[#14532D]'
                      } ${inputClass}`}
                    />
                    <button
                      type="submit"
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${accentBtnClass}`}
                    >
                      <CornerDownRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                      <span>{copy.goBtn}</span>
                    </button>
                  </form>
                </div>

                <div className="toc-scroll flex-1 overflow-y-auto px-2 py-2 pb-16 sm:pb-2">
                  {filteredJuzs.length === 0 ? (
                    <div className={`px-3 py-8 text-center text-xs ${mutedClass}`}>
                      {copy.juzEmpty}
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      {filteredJuzs.map((juz) => {
                        const isActive =
                          activeView === 'reader' &&
                          juz.juzNumber === activeLocation.juzNumber;
                        return (
                          <button
                            key={juz.juzNumber}
                            type="button"
                            onClick={() => jumpToVerse(juz.startSurah, juz.startAyah)}
                            className={`w-full rounded-md px-2.5 py-2 text-start transition-colors ${
                              isActive ? activeRowClass : hoverClass
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-book-serif truncate text-sm font-medium">
                                {copy.juzPrefix(juz.juzNumber)} · {getJuzDisplayName(juz, lang)}
                              </span>
                              {lang !== 'ar' && (
                                <span
                                  dir="rtl"
                                  lang="ar"
                                  className={`font-qpc-nastaleeq quran-text shrink-0 text-base leading-none ${accentTextClass}`}
                                >
                                  {juz.nameAr}
                                </span>
                              )}
                            </div>
                            <div
                              className={`font-book-serif mt-0.5 flex items-center justify-between gap-2 text-[11px] ${mutedClass}`}
                            >
                              <span className="truncate">
                                {formatVerseRangeLabel(
                                  surahsById,
                                  juz.startSurah,
                                  juz.startAyah,
                                  juz.endSurah,
                                  juz.endAyah,
                                  lang
                                )}
                              </span>
                              <span className="shrink-0 tabular-nums">
                                {copy.pagePrefixShort(juz.startPage)}–{n(juz.endPage)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

            {browseMode === 'page' && (
              <>
                <div className={`space-y-2 border-b p-3 ${borderClass}`}>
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
                    className="font-book-serif flex items-center gap-1.5"
                  >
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
                      placeholder={copy.directPagePlaceholder(TOTAL_MUSHAF_PAGES)}
                      aria-label={copy.directPageAria}
                      className={`min-w-0 flex-1 rounded-md border px-2.5 py-1.5 text-xs tabular-nums outline-none focus:ring-1 ${
                        theme === 'dark'
                          ? 'focus:ring-emerald-500'
                          : 'focus:ring-[#14532D]'
                      } ${inputClass}`}
                    />
                    <button
                      type="submit"
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${accentBtnClass}`}
                    >
                      <CornerDownRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                      <span>{copy.goBtn}</span>
                    </button>
                  </form>

                  <div className="flex items-center gap-1.5">
                    <ThemedDropdownSelect
                      ariaLabel={copy.allJuzFilterAria}
                      listAriaLabel={copy.allJuzListAria}
                      value={pageJuzFilter === 'all' ? 'all' : String(pageJuzFilter)}
                      displayLabel={
                        pageJuzFilter === 'all'
                          ? copy.allJuzOption
                          : copy.juzPrefix(pageJuzFilter)
                      }
                      onChange={(val) =>
                        setPageJuzFilter(val === 'all' ? 'all' : Number(val))
                      }
                      theme={theme}
                      menuMinWidth={240}
                      buttonClassName={`w-[112px] shrink-0 px-2 py-1.5 text-xs ${inputClass}`}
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

                    <div className="relative min-w-0 flex-1">
                      <Search
                        className={`pointer-events-none absolute top-2 start-2 h-3.5 w-3.5 ${mutedClass}`}
                      />
                      <input
                        type="search"
                        value={pageQuery}
                        onChange={(e) => setPageQuery(e.target.value)}
                        placeholder={copy.pageFilterPlaceholder}
                        className={`w-full rounded-md border py-1.5 pe-6 ps-7 text-xs outline-none focus:ring-1 ${
                          theme === 'dark'
                            ? 'focus:ring-emerald-500'
                            : 'focus:ring-[#14532D]'
                        } ${inputClass}`}
                      />
                      {pageQuery && (
                        <button
                          type="button"
                          onClick={() => setPageQuery('')}
                          aria-label={copy.clearSearchAria}
                          className={`absolute top-1.5 end-1.5 rounded p-0.5 ${mutedClass}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="toc-scroll flex-1 overflow-y-auto px-2 py-2 pb-16 sm:pb-2">
                  {filteredPages.length === 0 ? (
                    <div className={`px-3 py-8 text-center text-xs ${mutedClass}`}>
                      {copy.pageEmpty}
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      {filteredPages.map((page) => {
                        const isActive =
                          activeView === 'reader' &&
                          page.pageNumber === activeLocation.pageNumber;
                        return (
                          <button
                            key={page.pageNumber}
                            type="button"
                            onClick={() =>
                              jumpToVerse(page.startSurah, page.startAyah)
                            }
                            className={`w-full rounded-md px-2.5 py-2 text-start transition-colors ${
                              isActive ? activeRowClass : hoverClass
                            }`}
                          >
                            <div className="font-book-serif flex items-center justify-between gap-2">
                              <span className="text-sm font-medium tabular-nums">
                                {copy.pagePrefix(page.pageNumber)}
                              </span>
                              <span className={`text-[11px] font-medium ${accentTextClass}`}>
                                {copy.juzPrefix(page.juzNumber)}
                              </span>
                            </div>
                            <div className={`font-book-serif mt-0.5 truncate text-[11px] ${mutedClass}`}>
                              {formatVerseRangeLabel(
                                surahsById,
                                page.startSurah,
                                page.startAyah,
                                page.endSurah,
                                page.endAyah,
                                lang
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Surah List & Ayah Matches (only when browseMode === 'surah') */}
            {browseMode === 'surah' && (
              <div className="toc-scroll flex-1 overflow-y-auto px-2 py-2 pb-16 sm:pb-2">
              {filteredSurahs.length > 0 && (
                <div className="space-y-0.5">
                  {filteredSurahs.map((surah) => {
                    const isActive =
                      activeView === 'reader' && surah.id === currentSurahId;
                    const isJumpOpen = jumpSurahId === surah.id;
                    const maxAyah = surah.ayahCount || surah.ayahs.length || 1;

                    return (
                      <div
                        key={surah.id}
                        className={`rounded-md transition-colors ${
                          isActive ? activeRowClass : ''
                        }`}
                      >
                        <div className="group flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectSurah(surah.id);
                              onCloseMobile();
                            }}
                            className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-md px-2.5 py-2 text-start transition-colors ${
                              isActive ? '' : hoverClass
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-book-serif truncate text-sm font-medium">
                                {n(surah.id)}. {surahName(surah)}
                              </div>
                              <div className={`flex items-center gap-1 truncate text-xs ${mutedClass}`}>
                                <span
                                  className={`truncate ${
                                    theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                                  }`}
                                >
                                  {surahMeaning(surah)}
                                </span>
                                <span>·</span>
                                <RevelationIcon type={surah.revelationType} theme={theme} className="h-3 w-3" />
                                <span>{revelationLabel(surah.revelationType)}</span>
                              </div>
                            </div>
                            <span className={`font-book-serif shrink-0 text-xs tabular-nums ${mutedClass}`}>
                              {n(surah.ayahCount)}
                            </span>
                          </button>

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
                            title={copy.surahJumpHint(surahName(surah))}
                            aria-label={copy.surahJumpHint(surahName(surah))}
                            aria-expanded={isJumpOpen}
                            className={`me-1 flex shrink-0 items-center gap-0.5 rounded border px-1.5 py-1 text-[10px] font-medium transition-colors ${
                              isJumpOpen
                                ? theme === 'dark'
                                  ? 'border-emerald-500 bg-emerald-950/60 text-emerald-300'
                                  : 'border-[#14532D] bg-[#14532D] text-white'
                                : `${borderClass} ${mutedClass} ${hoverClass}`
                            }`}
                          >
                            <CornerDownRight className="h-3 w-3 rtl:-scale-x-100" />
                            <span>{copy.ayahWord}</span>
                          </button>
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
                              onCloseMobile();
                            }}
                            className={`mx-2 mb-2 flex items-center gap-1.5 border-t pt-2 ${borderClass}`}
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
                              className={`font-book-serif min-w-0 flex-1 rounded border px-2 py-1 text-xs tabular-nums outline-none focus:ring-1 ${
                                theme === 'dark'
                                  ? 'focus:ring-emerald-500'
                                  : 'focus:ring-[#14532D]'
                              } ${inputClass}`}
                            />
                            <button
                              type="submit"
                              className={`font-book-serif shrink-0 rounded px-2.5 py-1 text-xs font-semibold text-white transition-colors ${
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
                              className={`rounded p-1 ${mutedClass} ${hoverClass}`}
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

              {query.trim().length >= 2 && ayahMatches.length > 0 && (
                <div className={`mt-4 border-t pt-3 ${borderClass}`}>
                  <div className={`mb-2 px-2 text-xs font-semibold ${mutedClass}`}>
                    {copy.ayahResultsHeading(ayahMatches.length)}
                  </div>
                  <div className="space-y-1">
                    {ayahMatches.map((match) => {
                      const arabicPreview = match.arabicText
                        ? getArabicPreviewWithHighlights(match.arabicText, query, 200)
                        : null;
                      const highlightClass =
                        theme === 'dark'
                          ? 'bg-amber-400/15 text-amber-300'
                          : theme === 'paper'
                            ? 'bg-amber-200/55 text-[#9A3412]'
                            : 'bg-amber-100 text-[#B45309]';

                      return (
                        <button
                          key={`${match.suraId}-${match.ayah}`}
                          type="button"
                          onClick={() => {
                            onSelectSurah(match.suraId, match.ayah);
                            onCloseMobile();
                          }}
                          className={`w-full rounded-md px-2.5 py-2 text-start transition-colors ${hoverClass}`}
                        >
                          <div className="font-book-serif flex items-center justify-between text-xs font-semibold">
                            <span>
                              {n(match.suraId)}. {surahName(match.suraId, match.surahName)}
                            </span>
                            <span className={mutedClass}>
                              {copy.bookmarkedAyahPrefix(n(match.ayah))}
                            </span>
                          </div>
                          {arabicPreview ? (
                            <p
                              dir="rtl"
                              lang="ar"
                              className={`font-qpc-nastaleeq quran-text mt-1.5 text-right text-base leading-[1.9] ${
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
                          ) : (
                            <p
                              dir="rtl"
                              lang="ar"
                              className={`font-qpc-nastaleeq quran-text mt-1.5 line-clamp-2 text-right text-base leading-relaxed ${
                                theme === 'dark' ? 'text-[#EAE4D7]' : 'text-[#1C1917]'
                              }`}
                            >
                              {match.text}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredSurahs.length === 0 && ayahMatches.length === 0 && (
                <div className={`px-3 py-8 text-center text-xs ${mutedClass}`}>
                  {copy.surahOrAyahEmpty}
                </div>
              )}
              </div>
            )}
          </>
        ) : (
          <div className="toc-scroll flex-1 overflow-y-auto p-3 pb-16 sm:pb-3">
            {bookmarks.length === 0 ? (
              <div className={`py-12 text-center text-xs ${mutedClass}`}>
                <Bookmark className="mx-auto mb-2 h-6 w-6 opacity-50" />
                {copy.savedEmptyText}
              </div>
            ) : (
              <div className="space-y-2">
                {bookmarks.map((bm) => (
                  <div
                    key={`${bm.suraId}-${bm.ayah}`}
                    className={`rounded-md border p-2.5 ${borderClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSurah(bm.suraId, bm.ayah);
                          onCloseMobile();
                        }}
                        className="font-book-serif text-start text-xs font-semibold hover:underline"
                      >
                        {surahName(bm.suraId, bm.surahName)} · {copy.bookmarkedAyahPrefix(n(bm.ayah))}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBookmark(bm.suraId, bm.ayah)}
                        aria-label={copy.removeBookmarkAria}
                        className={`rounded p-1 ${hoverClass} ${mutedClass}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p
                      onClick={() => {
                        onSelectSurah(bm.suraId, bm.ayah);
                        onCloseMobile();
                      }}
                      className={`mt-1 line-clamp-2 cursor-pointer text-xs ${mutedClass}`}
                    >
                      {bm.snippet}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>
    </>
  );
};
