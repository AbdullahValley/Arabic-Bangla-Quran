import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  Download,
  Globe,
  List,
  Settings,
} from 'lucide-react';
import { type ReciterId } from '../types/audio';
import {
  TAFSIR_LANGUAGES,
  type ArabicFontId,
  type MergedSurah,
  type ReadingLayout,
  type TafsirLanguage,
  type ThemeMode,
  type TranslationLanguage,
} from '../types/quran';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import {
  getTafsirLanguageLabel,
  getTafsirNativeLabel,
} from '../utils/i18n';
import { HeaderSearch } from './HeaderSearch';
import { QuranSettingsContent } from './QuranSettingsContent';

function getCompactLanguageBadge(lang: TafsirLanguage): string {
  if (lang === 'en') return 'EN';
  if (lang === 'ar') return 'عربي';
  if (lang === 'zh') return '中文';
  return 'বাংলা';
}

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
  initialSearchQuery = '',
}) => {
  const { copy, n } = useAppLanguage();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tabletMenuOpen, setTabletMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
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

      const inLangSwitcher =
        target instanceof Element &&
        target.closest('[data-lang-switcher="true"]') !== null;
      const inDesktop = popoverRef.current?.contains(target) ?? false;
      const inTablet = tabletMenuRef.current?.contains(target) ?? false;

      if (settingsOpen && !inDesktop) {
        setSettingsOpen(false);
      }
      if (tabletMenuOpen && !inTablet) {
        setTabletMenuOpen(false);
      }
      if (langMenuOpen && !inLangSwitcher) {
        setLangMenuOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && langMenuOpen) {
        setLangMenuOpen(false);
      }
    }

    if (settingsOpen || tabletMenuOpen || langMenuOpen) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [settingsOpen, tabletMenuOpen, langMenuOpen]);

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

  const mutedTextClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const showBar =
    headerVisible ||
    settingsOpen ||
    tabletMenuOpen ||
    searchOpen ||
    langMenuOpen;

  const activeNativeLang = getTafsirNativeLabel(tafsirLanguage);
  const compactMobileLang = getCompactLanguageBadge(tafsirLanguage);

  const toggleLanguageMenu = () => {
    setLangMenuOpen((prev) => {
      const next = !prev;
      if (next) {
        setCloseSearchSeq((s) => s + 1);
        setSettingsOpen(false);
        setTabletMenuOpen(false);
      }
      return next;
    });
  };

  const renderLanguageDropdown = (align: 'start' | 'end') =>
    langMenuOpen ? (
      <div
        role="menu"
        aria-label={copy.languageMenuHeading}
        className={`absolute ${
          align === 'start' ? 'start-0' : 'end-0'
        } top-full z-50 mt-2 w-52 max-w-[calc(100vw-1.5rem)] rounded-md border p-1.5 shadow-xl ${popoverSurface}`}
      >
        <div
          className={`mb-1 border-b px-2 py-1 text-[11px] font-semibold ${mutedTextClass} ${
            theme === 'dark'
              ? 'border-[#2D2823]'
              : theme === 'white'
                ? 'border-neutral-200'
                : 'border-[#E2D8C5]'
          }`}
        >
          {copy.languageMenuHeading}
        </div>
        <div className="space-y-0.5">
          {TAFSIR_LANGUAGES.map((opt) => {
            const active = tafsirLanguage === opt.id;
            const localizedSub = getTafsirLanguageLabel(opt.id, tafsirLanguage);
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onChangeTafsirLanguage(opt.id);
                  setLangMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded px-2.5 py-1.5 text-start text-xs transition-colors ${
                  active
                    ? theme === 'dark'
                      ? 'bg-emerald-950/80 font-semibold text-emerald-200'
                      : 'bg-[#14532D] font-semibold text-white'
                    : theme === 'dark'
                      ? 'hover:bg-[#2A2520]'
                      : theme === 'white'
                        ? 'hover:bg-neutral-100'
                        : 'hover:bg-[#EFE8D8]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-medium">{opt.nativeLabel}</span>
                  {localizedSub !== opt.nativeLabel && (
                    <span
                      className={`truncate text-[11px] ${
                        active
                          ? theme === 'dark'
                            ? 'text-emerald-300/80'
                            : 'text-white/80'
                          : mutedTextClass
                      }`}
                    >
                      {localizedSub}
                    </span>
                  )}
                </span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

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
      <div className="mx-auto flex h-full max-w-none flex-nowrap items-center justify-between gap-2 px-2.5 sm:gap-2.5 sm:px-5 lg:px-6">
        {/* Mobile-First Zone (< sm): Always-visible Language Switcher placed first */}
        <div
          data-lang-switcher="true"
          className="relative order-1 shrink-0 sm:hidden"
        >
          <button
            type="button"
            onClick={toggleLanguageMenu}
            aria-haspopup="menu"
            aria-expanded={langMenuOpen}
            aria-label={copy.languageMenuHeading}
            title={copy.languageMenuHeading}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${btnBorderClass} ${
              langMenuOpen
                ? theme === 'dark'
                  ? 'bg-[#26221D]'
                  : 'bg-[#EFE8D8]/70'
                : ''
            }`}
          >
            <Globe
              className={`h-3.5 w-3.5 shrink-0 ${
                theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]'
              }`}
            />
            <span>{compactMobileLang}</span>
            <ChevronDown
              className={`h-3 w-3 shrink-0 transition-transform ${
                langMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {renderLanguageDropdown('start')}
        </div>

        {/* Left Zone (sm+): Sidebar toggle + Brand; on mobile, Brand follows the language button */}
        <div className="order-2 flex shrink-0 items-center gap-2 sm:order-1 sm:gap-3">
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
            className="flex shrink-0 items-center gap-1.5 text-start whitespace-nowrap transition-opacity hover:opacity-80 sm:gap-2"
          >
            <BookOpen
              className={`h-4 w-4 shrink-0 ${
                theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]'
              }`}
            />
            <span className="font-book-serif text-base font-bold sm:text-lg">
              {copy.brandShort}
            </span>
          </button>
        </div>

        {/* Center / Search Zone: Search fills space; on tablet & desktop (sm+) Language Switcher sits directly next to search */}
        <div className="order-3 flex min-w-0 flex-1 items-center gap-1.5 sm:order-2 sm:max-w-lg sm:px-2 lg:max-w-xl">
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
                  setLangMenuOpen(false);
                }
              }}
            />
          </div>

          <div
            data-lang-switcher="true"
            className="relative hidden shrink-0 sm:block"
          >
            <button
              type="button"
              onClick={toggleLanguageMenu}
              aria-haspopup="menu"
              aria-expanded={langMenuOpen}
              aria-label={copy.languageMenuHeading}
              title={copy.languageMenuHeading}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors xl:px-2.5 xl:text-sm ${btnBorderClass} ${
                langMenuOpen
                  ? theme === 'dark'
                    ? 'bg-[#26221D]'
                    : 'bg-[#EFE8D8]/70'
                  : ''
              }`}
            >
              <Globe
                className={`h-3.5 w-3.5 shrink-0 ${
                  theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]'
                }`}
              />
              <span>{activeNativeLang}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                  langMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {renderLanguageDropdown('end')}
          </div>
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
                setLangMenuOpen(false);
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
                className={`toc-scroll absolute end-0 mt-2 max-h-[calc(100vh-4.5rem)] w-80 overflow-y-auto rounded-md border p-4 shadow-xl ${popoverSurface}`}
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
              setLangMenuOpen(false);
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
              className={`toc-scroll absolute end-0 top-full z-50 mt-3 max-h-[calc(100vh-4.5rem)] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-md border p-4 shadow-xl ${popoverSurface}`}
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
