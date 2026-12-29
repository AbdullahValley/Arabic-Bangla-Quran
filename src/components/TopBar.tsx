import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  BookText,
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
import { useAppLanguage } from '../contexts/AppLanguageContext';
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
  showHarakat: boolean;
  onToggleHarakat: () => void;
  selectedTranslations: TranslationLanguage[];
  translationOrder: TranslationLanguage[];
  onToggleTranslationLanguage: (lang: TranslationLanguage) => void;
  onReorderTranslations: (nextOrder: TranslationLanguage[]) => void;
  onSetTranslationsVisible?: (visible: boolean) => void;
  readingLayout: ReadingLayout;
  onChangeLayout: (layout: ReadingLayout) => void;
  reciterId: ReciterId;
  onChangeReciter: (reciterId: ReciterId) => void;
  arabicFont: ArabicFontId;
  onChangeArabicFont: (font: ArabicFontId) => void;
  appLanguage: TafsirLanguage;
  onChangeAppLanguage: (lang: TafsirLanguage) => void;
  tafsirLanguage: TafsirLanguage;
  onChangeTafsirLanguage: (lang: TafsirLanguage) => void;
  onOpenPdfModal: () => void;
  canDownload: boolean;
  bookmarkCount: number;
  onOpenBookmarks: () => void;
  headerVisible: boolean;
  initialSearchQuery?: string;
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
  showHarakat,
  onToggleHarakat,
  selectedTranslations,
  translationOrder,
  onToggleTranslationLanguage,
  onReorderTranslations,
  onSetTranslationsVisible,
  readingLayout,
  onChangeLayout,
  reciterId,
  onChangeReciter,
  arabicFont,
  onChangeArabicFont,
  appLanguage,
  onChangeAppLanguage,
  tafsirLanguage,
  onChangeTafsirLanguage,
  onOpenPdfModal,
  canDownload,
  bookmarkCount,
  onOpenBookmarks,
  headerVisible,
  initialSearchQuery = '',
}) => {
  const { copy, n } = useAppLanguage();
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
    return () => {
      document.removeEventListener('mousedown', handleOutside);
    };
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
    headerVisible || settingsOpen || tabletMenuOpen || searchOpen;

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
    showHarakat,
    onToggleHarakat,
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
    appLanguage,
    onChangeAppLanguage,
    tafsirLanguage,
    onChangeTafsirLanguage,
  };

  return (
    <header
      className={`no-print fixed right-0 left-0 z-40 h-14 border-b backdrop-blur-sm transition-all duration-300 ease-out ${
        showBar ? 'translate-y-0' : '-translate-y-[calc(100%+env(safe-area-inset-top,0px))]'
      } ${surfaceClass}`}
      style={{ top: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="mx-auto flex h-full max-w-none flex-nowrap items-center justify-between gap-2 px-2.5 sm:gap-2.5 sm:px-5 lg:px-6">
        {/* Left Zone: Sidebar toggle (sm+) + Brand */}
        <div className="order-1 flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={copy.toggleSidebarAria}
            className={`hidden shrink-0 items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:inline-flex sm:px-2.5 sm:text-sm ${btnBorderClass} ${
              sidebarOpen
                ? theme === 'dark'
                  ? 'bg-[#26221D]'
                  : 'bg-[#EFE8D8]/70'
                : ''
            }`}
          >
            <List className="h-4 w-4" />
            <span>{copy.indexLabel}</span>
          </button>

          <button
            type="button"
            onClick={onGoIndex}
            className="flex shrink-0 items-center text-start whitespace-nowrap transition-opacity hover:opacity-80"
          >
            <span className="font-book-serif text-[15px] font-bold sm:text-lg">
              {copy.brandShort}
            </span>
          </button>
        </div>

        {/* Center / Search + single reading-mode icon button across all screens */}
        <div className="order-2 flex min-w-0 flex-1 items-center gap-1.5 sm:max-w-lg sm:px-2 lg:max-w-2xl lg:gap-2">
          <div className="min-w-0 flex-1">
            <HeaderSearch
              surahs={surahs}
              onSelectSurah={onSelectSurah}
              theme={theme}
              closeSignal={closeSearchSeq}
              initialSearchQuery={initialSearchQuery}
              onOpenChange={(isOpen) => {
                setSearchOpen(isOpen);
                if (isOpen) {
                  setTabletMenuOpen(false);
                  setSettingsOpen(false);
                }
              }}
            />
          </div>

          {onSetTranslationsVisible && (
            <button
              type="button"
              onClick={() =>
                onSetTranslationsVisible(selectedTranslations.length === 0)
              }
              aria-pressed={selectedTranslations.length > 0}
              aria-label={
                selectedTranslations.length > 0
                  ? copy.quranOnlyModeLabel
                  : copy.quranWithTranslationModeLabel
              }
              title={
                selectedTranslations.length > 0
                  ? copy.quranOnlyModeLabel
                  : copy.quranWithTranslationModeLabel
              }
              className={`relative z-10 h-[34px] w-[34px] shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-md border transition-colors active:scale-95 ${
                searchOpen
                  ? 'hidden'
                  : sidebarOpen
                    ? 'hidden sm:inline-flex'
                    : 'inline-flex'
              } ${btnBorderClass} ${
                selectedTranslations.length > 0
                  ? theme === 'dark'
                    ? 'bg-[#26221D]/70 text-emerald-400'
                    : 'bg-[#EFE8D8]/45 text-[#14532D]'
                  : theme === 'dark'
                    ? 'text-[#A39A8C]'
                    : theme === 'white'
                      ? 'text-neutral-500'
                      : 'text-[#6B6257]'
              }`}
            >
              {selectedTranslations.length > 0 ? (
                <BookText className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
              ) : (
                <BookOpen className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
              )}
            </button>
          )}
        </div>

        {/* Right Zone (Desktop >= lg): Bookmarks + Settings + PDF Download */}
        <div className="order-3 hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2">
          <button
            type="button"
            onClick={onOpenBookmarks}
            title={copy.savedTooltip}
            className={`font-book-serif inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors xl:px-2.5 xl:text-sm ${btnBorderClass}`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>{copy.savedLabel}</span>
            <span className="tabular-nums">({n(bookmarkCount)})</span>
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
              <span>{copy.settingsLabel}</span>
            </button>

            {settingsOpen && (
              <div
                className={`toc-scroll absolute end-0 mt-2 max-h-[calc(100vh-4.5rem)] w-[344px] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-md border p-4 shadow-xl ${popoverSurface}`}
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
            <span>{copy.getCustomQuranCta}</span>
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
            aria-label={copy.settingsOpenAria}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${btnBorderClass}`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>{copy.settingsLabel}</span>
          </button>

          {tabletMenuOpen && (
            <div
              className={`toc-scroll absolute end-0 top-full z-50 mt-3 max-h-[calc(100vh-4.5rem)] w-[344px] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-md border p-4 shadow-xl ${popoverSurface}`}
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
