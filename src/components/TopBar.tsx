import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Download,
  Eye,
  EyeOff,
  FileText,
  List,
  Menu,
  Minus,
  Moon,
  Plus,
  SlidersHorizontal,
  Sun,
  Upload,
} from 'lucide-react';
import type {
  ActiveView,
  MergedSurah,
  ReadingLayout,
  ThemeMode,
} from '../types/quran';
import { RevelationIcon } from './RevelationIcon';

interface TopBarProps {
  activeView: ActiveView;
  currentSurah: MergedSurah | null;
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
  showBengali: boolean;
  onToggleBengali: () => void;
  readingLayout: ReadingLayout;
  onChangeLayout: (layout: ReadingLayout) => void;
  onDownloadHtml: () => void;
  onOpenPdfModal: () => void;
  canDownload: boolean;
  bookmarkCount: number;
  onOpenBookmarks: () => void;
  onUploadJsonFiles: (files: FileList) => void;
  isCustomData: boolean;
  onResetDefaultData: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  currentSurah,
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
  showBengali,
  onToggleBengali,
  readingLayout,
  onChangeLayout,
  onDownloadHtml,
  onOpenPdfModal,
  canDownload,
  bookmarkCount,
  onOpenBookmarks,
  onUploadJsonFiles,
  isCustomData,
  onResetDefaultData,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setSettingsOpen(false);
      }
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(e.target as Node)
      ) {
        setMobileMenuOpen(false);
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

  return (
    <header
      className={`no-print sticky top-0 z-40 h-14 border-b backdrop-blur-sm transition-colors ${surfaceClass}`}
    >
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
        {/* Left Zone: Sidebar toggle + Title */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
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
            className="flex min-w-0 items-center gap-1.5 text-left whitespace-nowrap transition-opacity hover:opacity-80 sm:gap-2"
          >
            <BookOpen
              className={`hidden h-4 w-4 shrink-0 sm:block ${
                theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]'
              }`}
            />
            <span className="font-book-serif truncate text-sm font-bold sm:text-lg">
              মুখতাসার বাংলা কুরআন
            </span>
          </button>
        </div>

        {/* Center Zone: Current Surah Indicator */}
        <div className="hidden min-w-0 items-center justify-center md:flex">
          {activeView === 'reader' && currentSurah ? (
            <button
              type="button"
              onClick={onGoIndex}
              title="সব সূরার সূচিপত্রে যান"
              className={`font-book-serif flex items-center gap-2 text-sm whitespace-nowrap transition-opacity hover:opacity-80 ${mutedClass}`}
            >
              <span
                className={`font-semibold ${
                  theme === 'dark' ? 'text-[#EAE4D7]' : 'text-[#1C1917]'
                }`}
              >
                {currentSurah.serialBn}. {currentSurah.name}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <RevelationIcon type={currentSurah.revelationType} theme={theme} />
                <span>{currentSurah.revelationType}</span>
              </span>
              <span>·</span>
              <span>{currentSurah.ayahCountBn} আয়াত</span>
            </button>
          ) : (
            <span className={`font-book-serif text-sm whitespace-nowrap ${mutedClass}`}>
              ১১৪টি সূরা · আল-মুখতাসার ফি তাফসীরিল কুরআনিল কারীম
            </span>
          )}
        </div>

        {/* Right Zone (Desktop): Bookmarks + Settings + Standalone HTML Book Export */}
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <button
            type="button"
            onClick={onOpenBookmarks}
            title="সংরক্ষিত আয়াতসমূহ দেখুন"
            className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:text-sm ${btnBorderClass}`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>সংরক্ষিত</span>
            <span>({bookmarkCount})</span>
          </button>

          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-expanded={settingsOpen}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:text-sm ${btnBorderClass}`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>পাঠ সেটিংস</span>
            </button>

            {settingsOpen && (
              <div
                className={`toc-scroll absolute right-0 mt-2 max-h-[calc(100vh-4.5rem)] w-80 overflow-y-auto rounded-md border p-4 shadow-xl ${popoverSurface}`}
              >
                {/* Arabic / Bengali Visibility */}
                <div className="mb-4">
                  <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                    ভাষা প্রদর্শন
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onToggleArabic}
                      aria-pressed={showArabic}
                      className={`inline-flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        showArabic
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : btnBorderClass
                      }`}
                    >
                      {showArabic ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                      <span>আরবি {showArabic ? 'চালু' : 'বন্ধ'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onToggleBengali}
                      aria-pressed={showBengali}
                      className={`inline-flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        showBengali
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : btnBorderClass
                      }`}
                    >
                      {showBengali ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                      <span>বাংলা {showBengali ? 'চালু' : 'বন্ধ'}</span>
                    </button>
                  </div>
                </div>

                {/* Reading Layout */}
                <div className="mb-4">
                  <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                    পড়ার ধরন
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeLayout('book')}
                      className={`rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        readingLayout === 'book'
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : btnBorderClass
                      }`}
                    >
                      বই ধারা
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeLayout('verse')}
                      className={`rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        readingLayout === 'verse'
                          ? theme === 'dark'
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                            : 'border-[#14532D] bg-[#14532D] text-white'
                          : btnBorderClass
                      }`}
                    >
                      আয়াত তালিকা
                    </button>
                  </div>
                </div>

                {/* Arabic Font Size */}
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className={`text-xs font-medium ${mutedClass}`}>
                      আরবি লেখার আকার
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
                      aria-label="আরবি লেখার আকার ছোট করুন"
                      className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                    >
                      <Minus className="h-3.5 w-3.5" /> ছোট
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeArabicFontSize(Math.min(60, arabicFontSize + 2))
                      }
                      aria-label="আরবি লেখার আকার বড় করুন"
                      className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                    >
                      <Plus className="h-3.5 w-3.5" /> বড়
                    </button>
                  </div>
                </div>

                {/* Bengali Font Size */}
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className={`text-xs font-medium ${mutedClass}`}>
                      বাংলা লেখার আকার
                    </span>
                    <span className="text-xs font-semibold">{fontSize}px</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeFontSize(Math.max(15, fontSize - 1))
                      }
                      aria-label="বাংলা লেখার আকার ছোট করুন"
                      className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                    >
                      <Minus className="h-3.5 w-3.5" /> ছোট
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeFontSize(Math.min(40, fontSize + 1))
                      }
                      aria-label="বাংলা লেখার আকার বড় করুন"
                      className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                    >
                      <Plus className="h-3.5 w-3.5" /> বড়
                    </button>
                  </div>
                </div>

                {/* Theme */}
                <div className="mb-4">
                  <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                    পৃষ্ঠার রঙ
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeTheme('paper')}
                      className={`rounded border py-1.5 text-xs font-medium transition-colors ${
                        theme === 'paper'
                          ? 'border-[#855E22] bg-[#F3E9D2] text-[#1C1917]'
                          : btnBorderClass
                      }`}
                    >
                      কাগজ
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

                {/* Custom JSON Upload Option */}
                <div
                  className={`border-t pt-3 ${
                    theme === 'dark'
                      ? 'border-[#2D2823]'
                      : theme === 'white'
                        ? 'border-neutral-200'
                        : 'border-[#E2D8C5]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        onUploadJsonFiles(e.target.files);
                        setSettingsOpen(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex w-full items-center justify-center gap-1.5 rounded border py-1.5 text-xs font-medium transition-colors ${btnBorderClass}`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    নতুন জেসন ফাইল মার্জ করুন
                  </button>
                  {isCustomData && (
                    <button
                      type="button"
                      onClick={() => {
                        onResetDefaultData();
                        setSettingsOpen(false);
                      }}
                      className={`mt-2 w-full text-center text-xs underline ${mutedClass}`}
                    >
                      মূল ডেটাসেটে ফিরে যান
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onDownloadHtml}
            disabled={!canDownload}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm ${
              theme === 'dark'
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-[#14532D] text-white hover:bg-[#166534]'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>HTML বই ডাউনলোড</span>
          </button>

          <button
            type="button"
            onClick={onOpenPdfModal}
            disabled={!canDownload}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm ${btnBorderClass}`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>PDF ডাউনলোড</span>
          </button>
        </div>

        {/* Right Zone (Mobile < md): Single Menu Button housing all controls */}
        <div className="relative shrink-0 md:hidden" ref={mobileMenuRef}>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="মেনু খুলুন"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${btnBorderClass}`}
          >
            <Menu className="h-4 w-4" />
            <span>মেনু</span>
          </button>

          {mobileMenuOpen && (
            <div
              className={`toc-scroll absolute right-0 mt-2 max-h-[calc(100vh-4.5rem)] w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-md border p-4 shadow-xl ${popoverSurface}`}
            >
              <div className="mb-4 grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenBookmarks();
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-center gap-1.5 rounded border py-2 text-xs font-medium transition-colors ${btnBorderClass}`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>সংরক্ষিত ({bookmarkCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onDownloadHtml();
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
                  <span>HTML বই ডাউনলোড</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenPdfModal();
                    setMobileMenuOpen(false);
                  }}
                  disabled={!canDownload}
                  className={`flex w-full items-center justify-center gap-1.5 rounded border py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${btnBorderClass}`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>PDF ডাউনলোড (B5 / A5 / A4)</span>
                </button>
              </div>

              <div className="mb-4">
                <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                  ভাষা প্রদর্শন
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onToggleArabic}
                    aria-pressed={showArabic}
                    className={`inline-flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      showArabic
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : btnBorderClass
                    }`}
                  >
                    {showArabic ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    <span>আরবি {showArabic ? 'চালু' : 'বন্ধ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleBengali}
                    aria-pressed={showBengali}
                    className={`inline-flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      showBengali
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : btnBorderClass
                    }`}
                  >
                    {showBengali ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    <span>বাংলা {showBengali ? 'চালু' : 'বন্ধ'}</span>
                  </button>
                </div>
              </div>

              <div className="mb-4">
                <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
                  পড়ার ধরন
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeLayout('book')}
                    className={`rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      readingLayout === 'book'
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : btnBorderClass
                    }`}
                  >
                    বই ধারা
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLayout('verse')}
                    className={`rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      readingLayout === 'verse'
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : btnBorderClass
                    }`}
                  >
                    আয়াত তালিকা
                  </button>
                </div>
              </div>

              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className={`text-xs font-medium ${mutedClass}`}>
                    আরবি লেখার আকার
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
                    className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                  >
                    <Minus className="h-3.5 w-3.5" /> ছোট
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeArabicFontSize(Math.min(60, arabicFontSize + 2))
                    }
                    className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
                  >
                    <Plus className="h-3.5 w-3.5" /> বড়
                  </button>
                </div>
              </div>

              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className={`text-xs font-medium ${mutedClass}`}>
                    বাংলা লেখার আকার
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
                  পৃষ্ঠার রঙ
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeTheme('paper')}
                    className={`rounded border py-1.5 text-xs font-medium transition-colors ${
                      theme === 'paper'
                        ? 'border-[#855E22] bg-[#F3E9D2] text-[#1C1917]'
                        : btnBorderClass
                    }`}
                  >
                    কাগজ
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
                className={`border-t pt-3 ${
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
                    fileInputRef.current?.click();
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-center gap-1.5 rounded border py-1.5 text-xs font-medium transition-colors ${btnBorderClass}`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  নতুন জেসন ফাইল মার্জ করুন
                </button>
                {isCustomData && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetDefaultData();
                      setMobileMenuOpen(false);
                    }}
                    className={`mt-2 w-full text-center text-xs underline ${mutedClass}`}
                  >
                    মূল ডেটাসেটে ফিরে যান
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
