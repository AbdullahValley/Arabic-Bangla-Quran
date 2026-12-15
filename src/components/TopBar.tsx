import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Download,
  List,
  Settings,
} from 'lucide-react';
import { type ReciterId } from '../types/audio';
import {
  type ArabicFontId,
  type MergedSurah,
  type ReadingLayout,
  type TafsirLanguage,
  type ThemeMode,
  type TranslationLanguage,
} from '../types/quran';
import { HeaderSearch } from './HeaderSearch';
import { QuranSettingsContent } from './QuranSettingsContent';

interface TopBarProps {
  surahs: MergedSurah[];
  onSelectSurah: (surahId: number, ayahNumber?: number) => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onGoIndex: () => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  fontSize: number;
  onChangeFontSize: (size: number) => void;
  arabicFontSize: number;
  onChangeArabicFontSize: (size: number) => void;
  showArabic: boolean;
  onToggleArabic: () => void;
  tajweedEnabled: boolean;
  onToggleTajweed: () => void;
  selectedTranslations: TranslationLanguage[];
  translationOrder: TranslationLanguage[];
  onToggleTranslationLanguage: (lang: TranslationLanguage) => void;
  onReorderTranslations: (nextOrder: TranslationLanguage[]) => void;
  readingLayout: ReadingLayout;
  onChangeLayout: (layout: ReadingLayout) => void;
  reciterId: ReciterId;
  onChangeReciter: (reciterId: ReciterId) => void;
  arabicFont: ArabicFontId;
  onChangeArabicFont: (font: ArabicFontId) => void;
  tafsirLanguage: TafsirLanguage;
  onChangeTafsirLanguage: (lang: TafsirLanguage) => void;
  onOpenPdfModal: () => void;
  canDownload: boolean;
  bookmarkCount: number;
  onOpenBookmarks: () => void;
  headerVisible: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  surahs,
  onSelectSurah,
  sidebarOpen,
  onToggleSidebar,
  onGoIndex,
  theme,
  onChangeTheme,
  fontSize,
  onChangeFontSize,
  arabicFontSize,
  onChangeArabicFontSize,
  showArabic,
  onToggleArabic,
  tajweedEnabled,
  onToggleTajweed,
  selectedTranslations,
  translationOrder,
  onToggleTranslationLanguage,
  onReorderTranslations,
  readingLayout,
  onChangeLayout,
  reciterId,
  onChangeReciter,
  arabicFont,
  onChangeArabicFont,
  tafsirLanguage,
  onChangeTafsirLanguage,
  onOpenPdfModal,
  canDownload,
  bookmarkCount,
  onOpenBookmarks,
  headerVisible,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tabletMenuOpen, setTabletMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [closeSearchSeq, setCloseSearchSeq] = useState(0);
  const popoverRef = useRef<HTMLDivElement>(null);
  const tabletMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      const inPortal =
        target instanceof Element &&
        target.closest('[data-settings-portal="true"]') !== null;
      if (inPortal) return;

      const inDesktop = popoverRef.current?.contains(target) ?? false;
      const inTablet = tabletMenuRef.current?.contains(target) ?? false;

      if (settingsOpen && !inDesktop) {
        setSettingsOpen(false);
      }
      if (tabletMenuOpen && !inTablet) {
        setTabletMenuOpen(false);
      }
    }
    if (settingsOpen || tabletMenuOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [settingsOpen, tabletMenuOpen]);

  const surfaceClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1]/95 border-[#E2D8C5] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-white/95 border-neutral-200 text-neutral-950'
        : 'bg-[#181614]/95 border-[#2D2823] text-[#EAE4D7]';

  const btnBorderClass =
    theme === 'paper'
      ? 'border-[#DFD5C3] hover:bg-[#EFE8D8]'
      : theme === 'white'
        ? 'border-neutral-200 hover:bg-neutral-100'
        : 'border-[#2D2823] hover:bg-[#24201C]';

  const popoverSurface =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#DFD5C3] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-900'
        : 'bg-[#1F1C19] border-[#332E29] text-[#EAE4D7]';

  const showBar =
    headerVisible ||
    settingsOpen ||
    tabletMenuOpen ||
    searchOpen;

  const settingsPanelProps = {
    theme,
    onChangeTheme,
    fontSize,
    onChangeFontSize,
    arabicFontSize,
    onChangeArabicFontSize,
    showArabic,
    onToggleArabic,
    tajweedEnabled,
    onToggleTajweed,
    selectedTranslations,
    translationOrder,
    onToggleTranslationLanguage,
    onReorderTranslations,
    readingLayout,
    onChangeLayout,
    reciterId,
    onChangeReciter,
    arabicFont,
    onChangeArabicFont,
    tafsirLanguage,
    onChangeTafsirLanguage,
  };

  return (
    <header
      className={`no-print fixed top-0 right-0 left-0 z-40 h-14 border-b backdrop-blur-sm transition-all duration-300 ease-out ${
        showBar ? 'translate-y-0' : '-translate-y-full'
      } ${surfaceClass}`}
    >
      <div className="mx-auto flex h-full max-w-none flex-nowrap items-center justify-between gap-2.5 px-3 sm:px-5 lg:px-6">
        {/* Left Zone: Brand always visible far-left; Sidebar toggle shown on tablet & desktop (sm+) */}
        <div className="order-1 flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="সূচিপত্র প্যানেল খুলুন বা বন্ধ করুন"
            className={`hidden shrink-0 items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:inline-flex sm:px-2.5 sm:text-sm ${btnBorderClass} ${
              sidebarOpen
                ? theme === 'dark'
                  ? 'bg-[#26221D]'
                  : 'bg-[#EFE8D8]/70'
                : ''
            }`}
          >
            <List className="h-4 w-4" />
            <span>সূচিপত্র</span>
          </button>

          <button
            type="button"
            onClick={onGoIndex}
            className="flex shrink-0 items-center gap-1.5 text-left whitespace-nowrap transition-opacity hover:opacity-80 sm:gap-2"
          >
            <BookOpen
              className={`h-4 w-4 shrink-0 ${
                theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]'
              }`}
            />
            <span className="font-book-serif text-base font-bold sm:text-lg">
              তাদাব্বুর
            </span>
          </button>
        </div>

        {/* Center / Mobile-Right Zone: Search fills remaining header space on mobile, center inline on tablet & desktop */}
        <div className="order-2 min-w-0 flex-1 sm:max-w-md sm:px-2 lg:max-w-lg">
          <HeaderSearch
            surahs={surahs}
            onSelectSurah={onSelectSurah}
            theme={theme}
            closeSignal={closeSearchSeq}
            onOpenChange={(isOpen) => {
              setSearchOpen(isOpen);
              if (isOpen) {
                setTabletMenuOpen(false);
                setSettingsOpen(false);
              }
            }}
          />
        </div>

        {/* Right Zone (Desktop >= lg): Bookmarks + Settings + PDF Download */}
        <div className="order-3 hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2">
          <button
            type="button"
            onClick={onOpenBookmarks}
            title="সংরক্ষিত আয়াতসমূহ দেখুন"
            className={`font-book-serif inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors xl:px-2.5 xl:text-sm ${btnBorderClass}`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>সংরক্ষিত</span>
            <span>({bookmarkCount})</span>
          </button>

          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => {
                setSettingsOpen((prev) => {
                  const next = !prev;
                  if (next) setCloseSearchSeq((s) => s + 1);
                  return next;
                });
              }}
              aria-expanded={settingsOpen}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors xl:px-2.5 xl:text-sm ${btnBorderClass}`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>কুরআন সেটিংস</span>
            </button>

            {settingsOpen && (
              <div
                className={`toc-scroll absolute right-0 mt-2 max-h-[calc(100vh-4.5rem)] w-80 overflow-y-auto rounded-md border p-4 shadow-xl ${popoverSurface}`}
              >
                <QuranSettingsContent {...settingsPanelProps} />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenPdfModal}
            disabled={!canDownload}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 xl:px-3 xl:text-sm ${
              theme === 'dark'
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-[#14532D] text-white hover:bg-[#166534]'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>পছন্দমতো কুরআন PDF সংগ্রহ করুন</span>
          </button>
        </div>

        {/* Right Zone (Tablet 640px–1023px only; mobile uses bottom footer menu) */}
        <div
          className="relative order-3 hidden shrink-0 sm:block lg:hidden"
          ref={tabletMenuRef}
        >
          <button
            type="button"
            onClick={() => {
              setCloseSearchSeq((s) => s + 1);
              setTabletMenuOpen((prev) => !prev);
            }}
            aria-expanded={tabletMenuOpen}
            aria-label="কুরআন সেটিংস খুলুন"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${btnBorderClass}`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>কুরআন সেটিংস</span>
          </button>

          {tabletMenuOpen && (
            <div
              className={`toc-scroll absolute right-0 top-full z-50 mt-3 max-h-[calc(100vh-4.5rem)] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-md border p-4 shadow-xl ${popoverSurface}`}
            >
              <QuranSettingsContent
                {...settingsPanelProps}
                showBookmarks
                bookmarkCount={bookmarkCount}
                onOpenBookmarks={onOpenBookmarks}
                showPdfDownload
                onOpenPdfModal={onOpenPdfModal}
                canDownload={canDownload}
                onAfterAction={() => setTabletMenuOpen(false)}
                compactButtons
              />
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
