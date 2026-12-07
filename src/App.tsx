import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookPage } from './components/BookPage';
import { PdfExportModal } from './components/PdfExportModal';
import { SurahIndex } from './components/SurahIndex';
import { SurahSidebar } from './components/SurahSidebar';
import { TopBar } from './components/TopBar';
import type {
  ActiveView,
  BookmarkItem,
  MergedSurah,
  RawAyah,
  RawSurah,
  ReadingLayout,
  ThemeMode,
} from './types/quran';
import { downloadStandaloneBookHtml } from './utils/exportStandaloneHtml';
import {
  detectJsonKind,
  loadDefaultMergedQuran,
  mergeQuranDatasets,
} from './utils/quranMerge';

const STORAGE_SURAH = 'quran_book_last_surah_v1';
const STORAGE_THEME = 'quran_book_theme_v1';
const STORAGE_FONT = 'quran_book_font_v1';
const STORAGE_ARABIC_FONT = 'quran_book_arabic_font_v1';
const STORAGE_SHOW_ARABIC = 'quran_book_show_arabic_v1';
const STORAGE_SHOW_BENGALI = 'quran_book_show_bengali_v1';
const STORAGE_LAYOUT = 'quran_book_layout_v2';
const STORAGE_BOOKMARKS = 'quran_book_bookmarks_v1';

export default function App() {
  const [surahs, setSurahs] = useState<MergedSurah[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isCustomData, setIsCustomData] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  const [activeView, setActiveView] = useState<ActiveView>('reader');
  const [currentSurahId, setCurrentSurahId] = useState<number>(() => {
    const saved = Number(localStorage.getItem(STORAGE_SURAH));
    return saved >= 1 && saved <= 114 ? saved : 1;
  });
  const [highlightedAyah, setHighlightedAyah] = useState<number | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
  });
  const [sidebarTab, setSidebarTab] = useState<'surahs' | 'bookmarks'>('surahs');

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_THEME);
    if (saved === 'paper' || saved === 'white' || saved === 'dark') {
      return saved;
    }
    return 'paper';
  });

  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem(STORAGE_FONT));
    return saved >= 15 && saved <= 40 ? saved : 19;
  });

  const [arabicFontSize, setArabicFontSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem(STORAGE_ARABIC_FONT));
    return saved >= 20 && saved <= 60 ? saved : 30;
  });

  const [showArabic, setShowArabic] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_SHOW_ARABIC);
    return saved === 'false' ? false : true;
  });

  const [showBengali, setShowBengali] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_SHOW_BENGALI);
    return saved === 'false' ? false : true;
  });

  const [readingLayout, setReadingLayout] = useState<ReadingLayout>(() => {
    const saved = localStorage.getItem(STORAGE_LAYOUT);
    return saved === 'book' ? 'book' : 'verse';
  });

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_BOOKMARKS);
      return raw ? (JSON.parse(raw) as BookmarkItem[]) : [];
    } catch {
      return [];
    }
  });

  const loadDefaultData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const merged = await loadDefaultMergedQuran();
      setSurahs(merged);
      setIsCustomData(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'কুরআনের তথ্য লোড করা যায়নি।'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDefaultData();
  }, [loadDefaultData]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_THEME, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(STORAGE_FONT, String(fontSize));
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem(STORAGE_ARABIC_FONT, String(arabicFontSize));
  }, [arabicFontSize]);

  useEffect(() => {
    localStorage.setItem(STORAGE_SHOW_ARABIC, String(showArabic));
  }, [showArabic]);

  useEffect(() => {
    localStorage.setItem(STORAGE_SHOW_BENGALI, String(showBengali));
  }, [showBengali]);

  useEffect(() => {
    localStorage.setItem(STORAGE_LAYOUT, readingLayout);
  }, [readingLayout]);

  useEffect(() => {
    localStorage.setItem(STORAGE_SURAH, String(currentSurahId));
  }, [currentSurahId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_BOOKMARKS, JSON.stringify(bookmarks));
  }, [bookmarks]);

  const currentSurah = useMemo(
    () => surahs.find((s) => s.id === currentSurahId) ?? surahs[0] ?? null,
    [surahs, currentSurahId]
  );

  const handleSelectSurah = useCallback(
    (surahId: number, ayahNumber?: number) => {
      setCurrentSurahId(surahId);
      setActiveView('reader');
      setHighlightedAyah(ayahNumber ?? null);
      if (ayahNumber == null) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  // Keyboard Left/Right Arrow navigation between Surahs
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || activeView !== 'reader') {
        return;
      }
      if (e.key === 'ArrowRight' && currentSurahId < surahs.length) {
        handleSelectSurah(currentSurahId + 1);
      } else if (e.key === 'ArrowLeft' && currentSurahId > 1) {
        handleSelectSurah(currentSurahId - 1);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, currentSurahId, surahs.length, handleSelectSurah]);

  const handleToggleBookmark = useCallback(
    (
      surah: MergedSurah,
      ayahNumber: number,
      displayNumber: string,
      text: string
    ) => {
      setBookmarks((prev) => {
        const exists = prev.some(
          (b) => b.suraId === surah.id && b.ayah === ayahNumber
        );
        if (exists) {
          setNotice('আয়াতটি সংরক্ষিত তালিকা থেকে সরানো হয়েছে।');
          setTimeout(() => setNotice(null), 2500);
          return prev.filter(
            (b) => !(b.suraId === surah.id && b.ayah === ayahNumber)
          );
        }
        setNotice('আয়াতটি সংরক্ষিত তালিকায় যুক্ত হয়েছে — "সংরক্ষিত" বাটনে দেখুন।');
        setTimeout(() => setNotice(null), 3000);
        return [
          {
            suraId: surah.id,
            ayah: ayahNumber,
            displayNumber,
            surahName: surah.name,
            snippet: text,
            savedAt: Date.now(),
          },
          ...prev,
        ];
      });
    },
    []
  );

  const handleRemoveBookmark = useCallback((suraId: number, ayah: number) => {
    setBookmarks((prev) =>
      prev.filter((b) => !(b.suraId === suraId && b.ayah === ayah))
    );
  }, []);

  const handleUploadJsonFiles = useCallback(async (files: FileList) => {
    try {
      let rawSurahs: RawSurah[] | null = null;
      let rawAyahs: RawAyah[] | null = null;

      for (const file of Array.from(files)) {
        const text = await file.text();
        const parsed: unknown = JSON.parse(text);
        const kind = detectJsonKind(parsed);
        if (kind === 'surahs') {
          rawSurahs = parsed as RawSurah[];
        } else if (kind === 'ayahs') {
          rawAyahs = parsed as RawAyah[];
        }
      }

      if (!rawSurahs || !rawAyahs) {
        setNotice(
          'অনুগ্রহ করে একসাথে দুটি জেসন ফাইল (সূরা তালিকা ও আয়াতসমূহ) নির্বাচন করুন।'
        );
        setTimeout(() => setNotice(null), 4000);
        return;
      }

      const merged = mergeQuranDatasets(rawSurahs, rawAyahs);
      setSurahs(merged);
      setIsCustomData(true);
      setCurrentSurahId(merged[0]?.id ?? 1);
      setActiveView('reader');
      setNotice('নতুন জেসন ফাইল দুটি সফলভাবে মার্জ করা হয়েছে।');
      setTimeout(() => setNotice(null), 3500);
    } catch {
      setNotice('জেসন ফাইল পড়তে সমস্যা হয়েছে। সঠিক ফাইল দিন।');
      setTimeout(() => setNotice(null), 4000);
    }
  }, []);

  const handleDownloadHtml = useCallback(() => {
    if (surahs.length === 0) return;
    void downloadStandaloneBookHtml(surahs, {
      initialShowArabic: showArabic,
      initialShowBengali: showBengali,
      initialArabicFontSize: arabicFontSize,
      initialBengaliFontSize: fontSize,
    });
    setNotice('একক HTML বই (Mukhtasar-Bangla-Quran.html) ডাউনলোড শুরু হয়েছে।');
    setTimeout(() => setNotice(null), 3500);
  }, [surahs, showArabic, showBengali, arabicFontSize, fontSize]);

  const deskClass =
    theme === 'paper'
      ? 'bg-[#F3EDE0] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-neutral-100 text-neutral-950'
        : 'bg-[#0F0E0D] text-[#EAE4D7]';

  return (
    <div className={`min-h-screen transition-colors ${deskClass}`}>
      <TopBar
        activeView={activeView}
        currentSurah={currentSurah}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onGoIndex={() => setActiveView('index')}
        theme={theme}
        onChangeTheme={setTheme}
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        arabicFontSize={arabicFontSize}
        onChangeArabicFontSize={setArabicFontSize}
        showArabic={showArabic}
        onToggleArabic={() => setShowArabic((prev) => !prev)}
        showBengali={showBengali}
        onToggleBengali={() => setShowBengali((prev) => !prev)}
        readingLayout={readingLayout}
        onChangeLayout={setReadingLayout}
        onDownloadHtml={handleDownloadHtml}
        onOpenPdfModal={() => setPdfModalOpen(true)}
        canDownload={!loading && surahs.length > 0}
        bookmarkCount={bookmarks.length}
        onOpenBookmarks={() => {
          if (sidebarOpen && sidebarTab === 'bookmarks') {
            setSidebarOpen(false);
          } else {
            setSidebarTab('bookmarks');
            setSidebarOpen(true);
          }
        }}
        onUploadJsonFiles={handleUploadJsonFiles}
        isCustomData={isCustomData}
        onResetDefaultData={() => void loadDefaultData()}
      />

      {notice && (
        <div
          role="status"
          className={`no-print fixed right-4 bottom-4 z-50 rounded-md border px-4 py-2.5 text-xs font-medium shadow-lg sm:text-sm ${
            theme === 'dark'
              ? 'border-[#332E29] bg-[#1F1C19] text-[#EAE4D7]'
              : 'border-[#D6CEBE] bg-[#FBF8F1] text-[#1C1917]'
          }`}
        >
          {notice}
        </div>
      )}

      <div className="flex min-h-[calc(100vh-3.5rem)]">
        <SurahSidebar
          open={sidebarOpen}
          onCloseMobile={() => {
            if (window.innerWidth < 1024) setSidebarOpen(false);
          }}
          activeTab={sidebarTab}
          onChangeTab={setSidebarTab}
          surahs={surahs}
          currentSurahId={currentSurahId}
          activeView={activeView}
          onSelectSurah={handleSelectSurah}
          bookmarks={bookmarks}
          onRemoveBookmark={handleRemoveBookmark}
          theme={theme}
        />

        <main className="flex-1 px-3 py-6 sm:px-6 sm:py-9">
          {loading ? (
            <div className="mx-auto max-w-2xl py-24 text-center">
              <p className="font-book-serif text-lg font-medium">
                কুরআনুল কারীমের সূরা ও আয়াতসমূহ সাজানো হচ্ছে...
              </p>
            </div>
          ) : error ? (
            <div className="mx-auto max-w-md py-20 text-center">
              <p className="text-sm font-medium text-red-700 dark:text-red-400">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void loadDefaultData()}
                className="mt-4 rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          ) : activeView === 'index' ? (
            <SurahIndex
              surahs={surahs}
              lastReadSurahId={currentSurahId}
              onSelectSurah={(id) => handleSelectSurah(id)}
              onDownloadHtml={handleDownloadHtml}
              onOpenPdfModal={() => setPdfModalOpen(true)}
              theme={theme}
            />
          ) : currentSurah ? (
            <BookPage
              surah={currentSurah}
              totalSurahs={surahs.length}
              readingLayout={readingLayout}
              fontSize={fontSize}
              arabicFontSize={arabicFontSize}
              showArabic={showArabic}
              showBengali={showBengali}
              theme={theme}
              bookmarks={bookmarks}
              highlightedAyah={highlightedAyah}
              onToggleBookmark={handleToggleBookmark}
              onNavigateSurah={(id) => handleSelectSurah(id)}
              onGoIndex={() => setActiveView('index')}
              onEnableArabic={() => setShowArabic(true)}
              onEnableBengali={() => setShowBengali(true)}
            />
          ) : null}
        </main>
      </div>

      <PdfExportModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        surahs={surahs}
        defaultLayout={readingLayout}
        defaultShowArabic={showArabic}
        defaultShowBengali={showBengali}
        theme={theme}
        onSuccessNotice={(msg) => {
          setNotice(msg);
          setTimeout(() => setNotice(null), 4000);
        }}
      />
    </div>
  );
}
