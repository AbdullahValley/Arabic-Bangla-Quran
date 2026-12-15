import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, Search, X } from 'lucide-react';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import type {
  ActiveView,
  BookmarkItem,
  MergedSurah,
  ThemeMode,
} from '../types/quran';
import {
  getArabicPreviewWithHighlights,
  matchesSurahQuery,
  searchAyahs,
} from '../utils/quranMerge';
import { RevelationIcon } from './RevelationIcon';

interface SurahSidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  activeTab: 'surahs' | 'bookmarks';
  onChangeTab: (tab: 'surahs' | 'bookmarks') => void;
  surahs: MergedSurah[];
  currentSurahId: number;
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
  activeView,
  onSelectSurah,
  bookmarks,
  onRemoveBookmark,
  theme,
  headerVisible,
}) => {
  const [query, setQuery] = useState('');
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

  const filteredSurahs = useMemo(() => {
    const q = query.trim();
    if (!q) return surahs;
    return surahs.filter((s) => matchesSurahQuery(s, q));
  }, [surahs, query]);

  const ayahMatches = useMemo(() => {
    return searchAyahs(surahs, query, 30);
  }, [surahs, query]);

  if (!open) return null;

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
      ? 'border-[#E2D8C5]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2D2823]';

  return (
    <>
      {/* Tablet drawer backdrop */}
      <div
        className="no-print fixed inset-0 z-30 hidden bg-black/40 sm:block lg:hidden"
        onClick={onCloseMobile}
      />

      <aside
        data-scroll-lock-container="true"
        className={`no-print fixed top-0 left-0 z-30 hidden h-screen w-[300px] shrink-0 flex-col border-r transition-[background-color,border-color,padding,top,height] duration-300 sm:flex lg:sticky lg:pt-0 ${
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
            সূরাসমূহ ({surahs.length})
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
            সংরক্ষিত ({bookmarks.length})
          </button>
        </div>

        {activeTab === 'surahs' ? (
          <>
            {/* Search Input */}
            <div className={`border-b p-3 ${borderClass}`}>
              <div className="relative">
                <Search
                  className={`pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 ${mutedClass}`}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="সূরা বা আয়াত খুঁজুন..."
                  className={`w-full rounded-md border py-1.5 pr-8 pl-8 text-sm outline-none focus:ring-1 ${
                    theme === 'dark'
                      ? 'focus:ring-emerald-500'
                      : 'focus:ring-[#14532D]'
                  } ${inputClass}`}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="অনুসন্ধান মুছুন"
                    className={`absolute top-2 right-2 rounded p-0.5 ${mutedClass}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Surah List & Ayah Matches */}
            <div className="toc-scroll flex-1 overflow-y-auto px-2 py-2 pb-16 sm:pb-2">
              {filteredSurahs.length > 0 && (
                <div className="space-y-0.5">
                  {filteredSurahs.map((surah) => {
                    const isActive =
                      activeView === 'reader' && surah.id === currentSurahId;
                    return (
                      <button
                        key={surah.id}
                        type="button"
                        onClick={() => {
                          onSelectSurah(surah.id);
                          onCloseMobile();
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left transition-colors ${
                          isActive ? activeRowClass : hoverClass
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-book-serif truncate text-sm font-medium">
                            {surah.serialBn}. {surah.name}
                          </div>
                          <div className={`flex items-center gap-1 truncate text-xs ${mutedClass}`}>
                            <span
                              className={`truncate ${
                                theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                              }`}
                            >
                              {surah.nameMeaning}
                            </span>
                            <span>·</span>
                            <RevelationIcon type={surah.revelationType} theme={theme} className="h-3 w-3" />
                            <span>{surah.revelationType}</span>
                          </div>
                        </div>
                        <span className={`font-book-serif shrink-0 text-xs ${mutedClass}`}>
                          {surah.ayahCountBn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {query.trim().length >= 2 && ayahMatches.length > 0 && (
                <div className={`mt-4 border-t pt-3 ${borderClass}`}>
                  <div className={`mb-2 px-2 text-xs font-semibold ${mutedClass}`}>
                    আয়াতে অনুসন্ধান ফলাফল ({ayahMatches.length})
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
                          className={`w-full rounded-md px-2.5 py-2 text-left transition-colors ${hoverClass}`}
                        >
                          <div className="font-book-serif flex items-center justify-between text-xs font-semibold">
                            <span>
                              {match.surahSerialBn}. {match.surahName}
                            </span>
                            <span className={mutedClass}>
                              আয়াত {match.displayNumber}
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
                  কোনো সূরা বা আয়াত পাওয়া যায়নি।
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="toc-scroll flex-1 overflow-y-auto p-3 pb-16 sm:pb-3">
            {bookmarks.length === 0 ? (
              <div className={`py-12 text-center text-xs ${mutedClass}`}>
                <Bookmark className="mx-auto mb-2 h-6 w-6 opacity-50" />
                কোনো আয়াত এখনো সংরক্ষণ করা হয়নি। পড়ার সময় যেকোনো আয়াতের পাশে থাকা বুকমার্ক চিহ্নে ক্লিক করুন।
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
                        className="font-book-serif text-left text-xs font-semibold hover:underline"
                      >
                        {bm.surahName} · আয়াত {bm.displayNumber}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBookmark(bm.suraId, bm.ayah)}
                        aria-label="বুকমার্ক সরান"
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
