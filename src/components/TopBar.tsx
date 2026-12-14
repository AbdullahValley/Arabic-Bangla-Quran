import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  BookX,
  Check,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileText,
  List,
  Minus,
  Moon,
  Plus,
  Settings,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RECITERS, type ReciterId } from '../types/audio';
import {
  ARABIC_FONT_OPTIONS,
  INLINE_TRANSLATION_OPTIONS,
  TAFSIR_LANGUAGES,
  type ArabicFontId,
  type MergedSurah,
  type ReadingLayout,
  type TafsirLanguage,
  type ThemeMode,
  type TranslationLanguage,
} from '../types/quran';
import { DraggableTranslationCheckboxes } from './DraggableTranslationCheckboxes';
import { HeaderSearch } from './HeaderSearch';
import { TajweedIcon } from './TajweedIcon';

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

function getTranslationButtonLabel(
  selected: TranslationLanguage[],
  translationOrder: TranslationLanguage[]
): string {
  const ordered = translationOrder
    .filter((id) => selected.includes(id))
    .map((id) => INLINE_TRANSLATION_OPTIONS.find((o) => o.id === id))
    .filter((o): o is (typeof INLINE_TRANSLATION_OPTIONS)[number] => Boolean(o));
  if (ordered.length === 0) return 'সব অনুবাদ বন্ধ';
  if (ordered.length === 1) return `${ordered[0].labelBn} অনুবাদ চালু`;
  if (ordered.length === 2) {
    return `${ordered[0].labelBn}, ${ordered[1].labelBn} চালু`;
  }
  return ordered.map((o) => o.labelBn).join(', ');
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [translationMenuOpen, setTranslationMenuOpen] = useState(false);
  const [tafsirMenuOpen, setTafsirMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [closeSearchSeq, setCloseSearchSeq] = useState(0);
  const popoverRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  const translationButtonLabel = getTranslationButtonLabel(
    selectedTranslations,
    translationOrder
  );
  const isTranslationEnabled = selectedTranslations.length > 0;
  const activeTafsirLabel =
    TAFSIR_LANGUAGES.find((opt) => opt.id === tafsirLanguage)?.labelBn ?? 'বাংলা';

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      const inDesktop = popoverRef.current?.contains(target) ?? false;
      const inMobile = mobileMenuRef.current?.contains(target) ?? false;

      if (settingsOpen && !inDesktop) {
        setSettingsOpen(false);
        setTranslationMenuOpen(false);
        setTafsirMenuOpen(false);
      }
      if (mobileMenuOpen && !inMobile) {
        setMobileMenuOpen(false);
        setTranslationMenuOpen(false);
        setTafsirMenuOpen(false);
      }
    }
    if (settingsOpen || mobileMenuOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [settingsOpen, mobileMenuOpen]);

  const surfaceClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1]/95 border-[#E2D8C5] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-white/95 border-neutral-200 text-neutral-950'
        : 'bg-[#181614]/95 border-[#2D2823] text-[#EAE4D7]';

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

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

  const showBar = headerVisible || settingsOpen || mobileMenuOpen || searchOpen;

  return (
    <header
      className={`no-print fixed top-0 right-0 left-0 z-40 border-b backdrop-blur-sm transition-all duration-300 ease-out sm:h-14 ${
        showBar ? 'translate-y-0' : '-translate-y-full'
      } ${surfaceClass}`}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-2 gap-y-2 px-3 py-2 sm:h-full sm:flex-nowrap sm:px-5 sm:py-0">
        {/* Left Zone: Sidebar toggle + Brand (Book icon shown across mobile, tablet & desktop) */}
        <div className="order-1 flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="সূচিপত্র প্যানেল খুলুন বা বন্ধ করুন"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:px-2.5 sm:text-sm ${btnBorderClass} ${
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
            <span className="font-book-serif text-sm font-bold sm:text-lg">
              তাদাব্বুর
            </span>
          </button>
        </div>

        {/* Center Zone: Always-visible Global Search Bar (2nd row on mobile, center inline on tablet & desktop) */}
        <div className="order-3 w-full sm:order-2 sm:w-auto sm:max-w-md sm:flex-1 sm:px-2 lg:max-w-lg">
          <HeaderSearch
            surahs={surahs}
            onSelectSurah={onSelectSurah}
            theme={theme}
            closeSignal={closeSearchSeq}
            onOpenChange={(isOpen) => {
              setSearchOpen(isOpen);
              if (isOpen) {
                setMobileMenuOpen(false);
                setSettingsOpen(false);
              }
            }}
          />
        </div>

        {/* Right Zone (Desktop >= lg): Bookmarks + Settings + PDF Download */}
        <div className="order-2 hidden shrink-0 items-center gap-1.5 sm:order-3 lg:flex xl:gap-2">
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
                setTranslationMenuOpen(false);
                setTafsirMenuOpen(false);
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
                {/* Arabic / Translation & Tafsir Language Visibility */}
                <div className="mb-4">
                  <div className="grid grid-cols-[0.82fr_1.18fr] gap-2">
                    <button
                      type="button"
                      onClick={onToggleArabic}
                      aria-pressed={showArabic}
                      className={`inline-flex items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
                        showArabic
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : btnBorderClass
                      }`}
                    >
                      {showArabic ? (
                        <Eye className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>মূল আরবি {showArabic ? 'চালু' : 'বন্ধ'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTranslationMenuOpen((prev) => !prev);
                        setTafsirMenuOpen(false);
                      }}
                      aria-expanded={translationMenuOpen}
                      aria-pressed={isTranslationEnabled}
                      className={`inline-flex min-w-0 items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
                        isTranslationEnabled
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : btnBorderClass
                      }`}
                    >
                      {isTranslationEnabled ? (
                        <Eye className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">{translationButtonLabel}</span>
                      <ChevronDown
                        className={`h-3 w-3 shrink-0 transition-transform ${
                          translationMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>
                  {translationMenuOpen && (
                    <DraggableTranslationCheckboxes
                      translationOrder={translationOrder}
                      selectedTranslations={selectedTranslations}
                      onToggleTranslationLanguage={onToggleTranslationLanguage}
                      onReorderTranslations={onReorderTranslations}
                      theme={theme}
                    />
                  )}
                  <div className="mt-2 grid grid-cols-[0.82fr_1.18fr] gap-2">
                    <button
                      type="button"
                      onClick={onToggleTajweed}
                      aria-pressed={tajweedEnabled}
                      className={`inline-flex items-center justify-center gap-1.5 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
                        tajweedEnabled
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : btnBorderClass
                      }`}
                    >
                      <TajweedIcon active={tajweedEnabled} theme={theme} />
                      <span>{tajweedEnabled ? 'তাজউইদ রং চালু' : 'তাজউইদ রং বন্ধ'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTafsirMenuOpen((prev) => !prev);
                        setTranslationMenuOpen(false);
                      }}
                      aria-expanded={tafsirMenuOpen}
                      className={`inline-flex min-w-0 items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${btnBorderClass}`}
                    >
                      <span className="truncate">আয়াত নম্বরে: {activeTafsirLabel}</span>
                      <ChevronDown
                        className={`h-3 w-3 shrink-0 transition-transform ${
                          tafsirMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>
                  {tafsirMenuOpen && (
                    <div
                      role="menu"
                      aria-label="আয়াত নম্বরে ক্লিকে অনুবাদ"
                      className={`mt-2 rounded-md border p-1.5 ${
                        theme === 'dark'
                          ? 'border-[#2D2823] bg-[#141210]'
                          : theme === 'white'
                            ? 'border-neutral-200 bg-neutral-50'
                            : 'border-[#E2D8C5] bg-[#F4EFE3]'
                      }`}
                    >
                      <div
                        className={`mb-1.5 border-b px-1.5 pb-1 text-center text-[11px] font-medium ${mutedClass} ${
                          theme === 'dark'
                            ? 'border-[#2D2823]'
                            : theme === 'white'
                              ? 'border-neutral-200'
                              : 'border-[#DFD5C3]'
                        }`}
                      >
                        আয়াত নম্বরে ক্লিকে অনুবাদ
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {TAFSIR_LANGUAGES.map((opt) => {
                          const active = tafsirLanguage === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="menuitemradio"
                              aria-checked={active}
                              onClick={() => {
                                onChangeTafsirLanguage(opt.id);
                                setTafsirMenuOpen(false);
                              }}
                              className={`inline-flex items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                                active
                                  ? theme === 'dark'
                                    ? 'border-emerald-500 bg-emerald-950/80 text-emerald-200'
                                    : 'border-[#14532D] bg-[#14532D] text-white'
                                  : theme === 'dark'
                                    ? 'border-[#2D2823] hover:bg-[#24201C]'
                                    : theme === 'white'
                                      ? 'border-neutral-200 hover:bg-neutral-200/70'
                                      : 'border-[#DFD5C3] hover:bg-[#EAE1CE]'
                              }`}
                            >
                              {active && <Check className="h-3 w-3 shrink-0" />}
                              <span>{opt.labelBn}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Reading Layout */}
                <div className="mb-4">
                  <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                    আমার পড়ার ধরন
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeLayout(readingLayout === 'book' ? 'read' : 'book')
                      }
                      aria-pressed={readingLayout === 'book'}
                      className={`inline-flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        readingLayout === 'book'
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : btnBorderClass
                      }`}
                    >
                      {readingLayout === 'book' ? (
                        <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <BookX className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{readingLayout === 'book' ? 'গ্রামার চালু' : 'গ্রামার বন্ধ'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeLayout(readingLayout === 'verse' ? 'read' : 'verse')
                      }
                      aria-pressed={readingLayout === 'verse'}
                      className={`inline-flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        readingLayout === 'verse'
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : btnBorderClass
                      }`}
                    >
                      {readingLayout === 'verse' ? (
                        <Volume2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <VolumeX className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{readingLayout === 'verse' ? 'তিলাওয়াত চালু' : 'তিলাওয়াত বন্ধ'}</span>
                    </button>
                  </div>
                </div>

                {/* Default Reciter (আমার প্রিয় ক্বারী) */}
                <div className="mb-4">
                  <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                    আমার প্রিয় ক্বারী
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {RECITERS.map((r) => {
                      const active = reciterId === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => onChangeReciter(r.id)}
                          aria-pressed={active}
                          className={`inline-flex items-center justify-center rounded border px-2 py-1.5 text-center text-[11px] leading-snug font-medium transition-colors ${
                            active
                              ? theme === 'dark'
                                ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                                : 'border-[#14532D] bg-[#14532D] text-white'
                              : btnBorderClass
                          }`}
                        >
                          <span>{r.shortNameBn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Preferred Arabic Font (আমার প্রিয় আরবি ফন্ট) */}
                <div className="mb-4">
                  <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                    আমার প্রিয় আরবি ফন্ট
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {ARABIC_FONT_OPTIONS.map((opt) => {
                      const active = arabicFont === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChangeArabicFont(opt.id)}
                          aria-pressed={active}
                          title={opt.descriptionBn}
                          className={`inline-flex items-center justify-center rounded border px-2 py-1.5 text-center text-[11px] leading-snug font-medium transition-colors ${
                            active
                              ? theme === 'dark'
                                ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                                : 'border-[#14532D] bg-[#14532D] text-white'
                              : btnBorderClass
                          }`}
                        >
                          <span>{opt.labelBn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Arabic Font Size */}
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className={`text-xs font-medium ${mutedClass}`}>
                      মূল আরবি লেখার আকার
                    </span>
                    <span className="text-xs font-semibold">
                      {arabicFontSize}px
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeArabicFontSize(Math.max(20, arabicFontSize - 2))
                      }
                      aria-label="মূল আরবি লেখার আকার ছোট করুন"
                      className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                    >
                      <Minus className="h-3.5 w-3.5" /> ছোট
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeArabicFontSize(Math.min(60, arabicFontSize + 2))
                      }
                      aria-label="মূল আরবি লেখার আকার বড় করুন"
                      className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                    >
                      <Plus className="h-3.5 w-3.5" /> বড়
                    </button>
                  </div>
                </div>

                {/* Translation Font Size */}
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className={`text-xs font-medium ${mutedClass}`}>
                      অনুবাদের ভাষা লেখার আকার
                    </span>
                    <span className="text-xs font-semibold">{fontSize}px</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeFontSize(Math.max(15, fontSize - 1))
                      }
                      aria-label="অনুবাদের ভাষা লেখার আকার ছোট করুন"
                      className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                    >
                      <Minus className="h-3.5 w-3.5" /> ছোট
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeFontSize(Math.min(40, fontSize + 1))
                      }
                      aria-label="অনুবাদের ভাষা লেখার আকার বড় করুন"
                      className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                    >
                      <Plus className="h-3.5 w-3.5" /> বড়
                    </button>
                  </div>
                </div>

                {/* Theme */}
                <div className="mb-4">
                  <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                    আমার পৃষ্ঠার রঙ
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeTheme('paper')}
                      className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-medium transition-colors ${
                        theme === 'paper'
                          ? 'border-[#855E22] bg-[#F3E9D2] text-[#1C1917]'
                          : btnBorderClass
                      }`}
                    >
                      <FileText className="h-3 w-3" /> কাগজ
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeTheme('white')}
                      className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-medium transition-colors ${
                        theme === 'white'
                          ? 'border-neutral-900 bg-neutral-100 text-neutral-950'
                          : btnBorderClass
                      }`}
                    >
                      <Sun className="h-3 w-3" /> সাদা
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeTheme('dark')}
                      className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-medium transition-colors ${
                        theme === 'dark'
                          ? 'border-emerald-500 bg-[#2A2621] text-[#EAE4D7]'
                          : btnBorderClass
                      }`}
                    >
                      <Moon className="h-3 w-3" /> রাত
                    </button>
                  </div>
                </div>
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
            <span>PDF বই ডাউনলোড</span>
          </button>
        </div>

        {/* Right Zone (Mobile & Tablet < lg): Single Menu Button housing all controls */}
        <div className="static order-2 shrink-0 sm:relative sm:order-3 lg:hidden" ref={mobileMenuRef}>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen((prev) => {
                const next = !prev;
                if (next) setCloseSearchSeq((s) => s + 1);
                return next;
              });
              setTranslationMenuOpen(false);
              setTafsirMenuOpen(false);
            }}
            aria-expanded={mobileMenuOpen}
            aria-label="কুরআন সেটিংস খুলুন"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${btnBorderClass}`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>কুরআন সেটিংস</span>
          </button>

          {mobileMenuOpen && (
            <div
              className={`toc-scroll absolute right-3 top-[calc(100%+6px)] z-50 max-h-[calc(100vh-7rem)] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-md border p-4 shadow-xl sm:top-full sm:right-0 sm:mt-3 sm:max-h-[calc(100vh-4.5rem)] ${popoverSurface}`}
            >
              <div className="mb-4">
                <button
                  type="button"
                  onClick={() => {
                    onOpenBookmarks();
                    setMobileMenuOpen(false);
                  }}
                  className={`font-book-serif flex w-full items-center justify-center gap-1.5 rounded border py-2 text-xs font-medium transition-colors ${btnBorderClass}`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>সংরক্ষিত ({bookmarkCount})</span>
                </button>
              </div>

              <div className="mb-4">
                <div className="grid grid-cols-[0.82fr_1.18fr] gap-2">
                  <button
                    type="button"
                    onClick={onToggleArabic}
                    aria-pressed={showArabic}
                    className={`inline-flex items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
                      showArabic
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : btnBorderClass
                    }`}
                  >
                    {showArabic ? (
                      <Eye className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>মূল আরবি {showArabic ? 'চালু' : 'বন্ধ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTranslationMenuOpen((prev) => !prev);
                      setTafsirMenuOpen(false);
                    }}
                    aria-expanded={translationMenuOpen}
                    aria-pressed={isTranslationEnabled}
                    className={`inline-flex min-w-0 items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
                      isTranslationEnabled
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : btnBorderClass
                    }`}
                  >
                    {isTranslationEnabled ? (
                      <Eye className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate">{translationButtonLabel}</span>
                    <ChevronDown
                      className={`h-3 w-3 shrink-0 transition-transform ${
                        translationMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>
                {translationMenuOpen && (
                  <DraggableTranslationCheckboxes
                    translationOrder={translationOrder}
                    selectedTranslations={selectedTranslations}
                    onToggleTranslationLanguage={onToggleTranslationLanguage}
                    onReorderTranslations={onReorderTranslations}
                    theme={theme}
                  />
                )}
                <div className="mt-2 grid grid-cols-[0.82fr_1.18fr] gap-2">
                  <button
                    type="button"
                    onClick={onToggleTajweed}
                    aria-pressed={tajweedEnabled}
                    className={`inline-flex items-center justify-center gap-1.5 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
                      tajweedEnabled
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : btnBorderClass
                    }`}
                  >
                    <TajweedIcon active={tajweedEnabled} theme={theme} />
                    <span>{tajweedEnabled ? 'তাজউইদ রং চালু' : 'তাজউইদ রং বন্ধ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTafsirMenuOpen((prev) => !prev);
                      setTranslationMenuOpen(false);
                    }}
                    aria-expanded={tafsirMenuOpen}
                    className={`inline-flex min-w-0 items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${btnBorderClass}`}
                  >
                    <span className="truncate">আয়াত নম্বরে: {activeTafsirLabel}</span>
                    <ChevronDown
                      className={`h-3 w-3 shrink-0 transition-transform ${
                        tafsirMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>
                {tafsirMenuOpen && (
                  <div
                    role="menu"
                    aria-label="আয়াত নম্বরে ক্লিকে অনুবাদ"
                    className={`mt-2 rounded-md border p-1.5 ${
                      theme === 'dark'
                        ? 'border-[#2D2823] bg-[#141210]'
                        : theme === 'white'
                          ? 'border-neutral-200 bg-neutral-50'
                          : 'border-[#E2D8C5] bg-[#F4EFE3]'
                    }`}
                  >
                    <div
                      className={`mb-1.5 border-b px-1.5 pb-1 text-center text-[11px] font-medium ${mutedClass} ${
                        theme === 'dark'
                          ? 'border-[#2D2823]'
                          : theme === 'white'
                            ? 'border-neutral-200'
                            : 'border-[#DFD5C3]'
                      }`}
                    >
                      আয়াত নম্বরে ক্লিকে অনুবাদ
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {TAFSIR_LANGUAGES.map((opt) => {
                        const active = tafsirLanguage === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            onClick={() => {
                              onChangeTafsirLanguage(opt.id);
                              setTafsirMenuOpen(false);
                            }}
                            className={`inline-flex items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                              active
                                ? theme === 'dark'
                                  ? 'border-emerald-500 bg-emerald-950/80 text-emerald-200'
                                  : 'border-[#14532D] bg-[#14532D] text-white'
                                : theme === 'dark'
                                  ? 'border-[#2D2823] hover:bg-[#24201C]'
                                  : theme === 'white'
                                    ? 'border-neutral-200 hover:bg-neutral-200/70'
                                    : 'border-[#DFD5C3] hover:bg-[#EAE1CE]'
                            }`}
                          >
                            {active && <Check className="h-3 w-3 shrink-0" />}
                            <span>{opt.labelBn}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="mb-4">
                <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                  আমার পড়ার ধরন
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeLayout(readingLayout === 'book' ? 'read' : 'book')
                    }
                    aria-pressed={readingLayout === 'book'}
                    className={`inline-flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      readingLayout === 'book'
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : btnBorderClass
                    }`}
                  >
                    {readingLayout === 'book' ? (
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <BookX className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{readingLayout === 'book' ? 'গ্রামার চালু' : 'গ্রামার বন্ধ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeLayout(readingLayout === 'verse' ? 'read' : 'verse')
                    }
                    aria-pressed={readingLayout === 'verse'}
                    className={`inline-flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      readingLayout === 'verse'
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : btnBorderClass
                    }`}
                  >
                    {readingLayout === 'verse' ? (
                      <Volume2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{readingLayout === 'verse' ? 'তিলাওয়াত চালু' : 'তিলাওয়াত বন্ধ'}</span>
                  </button>
                </div>
              </div>

              <div className="mb-4">
                <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                  আমার প্রিয় ক্বারী
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {RECITERS.map((r) => {
                    const active = reciterId === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onChangeReciter(r.id)}
                        aria-pressed={active}
                        className={`inline-flex items-center justify-center rounded border px-1.5 py-1.5 text-center text-[11px] leading-snug font-medium transition-colors ${
                          active
                            ? theme === 'dark'
                              ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                              : 'border-[#14532D] bg-[#14532D] text-white'
                            : btnBorderClass
                        }`}
                      >
                        <span>{r.shortNameBn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mb-4">
                <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                  আমার প্রিয় আরবি ফন্ট
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {ARABIC_FONT_OPTIONS.map((opt) => {
                    const active = arabicFont === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeArabicFont(opt.id)}
                        aria-pressed={active}
                        title={opt.descriptionBn}
                        className={`inline-flex items-center justify-center rounded border px-1.5 py-1.5 text-center text-[11px] leading-snug font-medium transition-colors ${
                          active
                            ? theme === 'dark'
                              ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                              : 'border-[#14532D] bg-[#14532D] text-white'
                            : btnBorderClass
                        }`}
                      >
                        <span>{opt.labelBn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className={`text-xs font-medium ${mutedClass}`}>
                    মূল আরবি লেখার আকার
                  </span>
                  <span className="text-xs font-semibold">
                    {arabicFontSize}px
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeArabicFontSize(Math.max(20, arabicFontSize - 2))
                    }
                    aria-label="মূল আরবি লেখার আকার ছোট করুন"
                    className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                  >
                    <Minus className="h-3.5 w-3.5" /> ছোট
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeArabicFontSize(Math.min(60, arabicFontSize + 2))
                    }
                    aria-label="মূল আরবি লেখার আকার বড় করুন"
                    className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                  >
                    <Plus className="h-3.5 w-3.5" /> বড়
                  </button>
                </div>
              </div>

              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className={`text-xs font-medium ${mutedClass}`}>
                    অনুবাদের ভাষা লেখার আকার
                  </span>
                  <span className="text-xs font-semibold">{fontSize}px</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeFontSize(Math.max(15, fontSize - 1))
                    }
                    className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                  >
                    <Minus className="h-3.5 w-3.5" /> ছোট
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeFontSize(Math.min(40, fontSize + 1))
                    }
                    className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                  >
                    <Plus className="h-3.5 w-3.5" /> বড়
                  </button>
                </div>
              </div>

              <div className="mb-4">
                <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                  আমার পৃষ্ঠার রঙ
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeTheme('paper')}
                    className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-medium transition-colors ${
                      theme === 'paper'
                        ? 'border-[#855E22] bg-[#F3E9D2] text-[#1C1917]'
                        : btnBorderClass
                    }`}
                  >
                    <FileText className="h-3 w-3" /> কাগজ
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTheme('white')}
                    className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-medium transition-colors ${
                      theme === 'white'
                        ? 'border-neutral-900 bg-neutral-100 text-neutral-950'
                        : btnBorderClass
                    }`}
                  >
                    <Sun className="h-3 w-3" /> সাদা
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTheme('dark')}
                    className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-medium transition-colors ${
                      theme === 'dark'
                        ? 'border-emerald-500 bg-[#2A2621] text-[#EAE4D7]'
                        : btnBorderClass
                    }`}
                  >
                    <Moon className="h-3 w-3" /> রাত
                  </button>
                </div>
              </div>

              <div
                className={`grid grid-cols-1 gap-2 border-t pt-3 ${
                  theme === 'dark'
                    ? 'border-[#2D2823]'
                    : theme === 'white'
                      ? 'border-neutral-200'
                      : 'border-[#E2D8C5]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onOpenPdfModal();
                    setMobileMenuOpen(false);
                  }}
                  disabled={!canDownload}
                  className={`flex w-full items-center justify-center gap-1.5 rounded py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    theme === 'dark'
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-[#14532D] text-white hover:bg-[#166534]'
                  }`}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>PDF বই ডাউনলোড</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
