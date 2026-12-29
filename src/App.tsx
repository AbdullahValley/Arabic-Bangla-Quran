import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpToLine } from 'lucide-react';
import { AudioControllerModal } from './components/AudioControllerModal';
import { AudioMiniPlayer } from './components/AudioMiniPlayer';
import { BookPage } from './components/BookPage';
import { ExitConfirmModal } from './components/ExitConfirmModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileIndexView } from './components/MobileIndexView';
import { MobileSettingsDrawer } from './components/MobileSettingsDrawer';
import { PdfCouponModal } from './components/PdfCouponModal';
import { PdfExportModal } from './components/PdfExportModal';
import { SurahIndex } from './components/SurahIndex';
import { SurahSidebar } from './components/SurahSidebar';
import { TopBar } from './components/TopBar';
import { useAutoScroll } from './hooks/useAutoScroll';
import {
  useExitConfirmationGuard,
  useModalBackHandler,
} from './hooks/useModalBackHandler';
import { useQuranAudio } from './hooks/useQuranAudio';
import { useScreenWakeLock } from './hooks/useScreenWakeLock';
import {
  DEFAULT_ARABIC_FONT_ID,
  DEFAULT_TRANSLATION_ORDER,
  isValidArabicFontId,
  type ActiveView,
  type ArabicFontId,
  type ArabicWordTarget,
  type BookmarkItem,
  type FavoriteAyahItem,
  type LastReadAyahItem,
  type MergedSurah,
  type ReadingLayout,
  type TafsirLanguage,
  type ThemeMode,
  type TranslationLanguage,
} from './types/quran';
import { tokenizeArabicAyah } from './utils/arabicWords';
import {
  clearAudioProgrammaticScroll,
  isAudioProgrammaticScrollActive,
  markAudioNavScroll,
  markAudioProgrammaticScroll,
  scrollElementStartIntoReadingZone,
} from './utils/audioScroll';
import {
  loadFavoriteAyahs,
  loadLastReadAyahs,
  saveFavoriteAyahs,
  saveLastReadAyahs,
  upsertLastReadAyah,
} from './utils/mobileReadingLists';
import { AppLanguageProvider } from './contexts/AppLanguageContext';
import { markPdfCouponUsed } from './utils/pdfCoupons';
import { getAppCopy, getAudioErrorNotice } from './utils/i18n';
import { loadDefaultMergedQuran } from './utils/quranMerge';
import { syncDocumentSeo } from './utils/seo';

interface GrammarDeepLink {
  surahId: number;
  ayahNumber: number;
  wordNumber: number; // 1-based word number
}

interface MeaningDeepLink {
  surahId: number;
  ayahNumber: number;
}

interface InitialUrlIntent {
  lang: TafsirLanguage | null;
  tafsirLang: TafsirLanguage | null;
  surahId: number | null;
  ayahNumber: number | null;
  searchQuery: string;
  grammarDeepLink: GrammarDeepLink | null;
  meaningDeepLink: MeaningDeepLink | null;
}

function parseLangParam(raw: string | null): TafsirLanguage | null {
  return raw === 'ar' || raw === 'en' || raw === 'bn' || raw === 'zh'
    ? raw
    : null;
}

function parseInitialUrlIntent(): InitialUrlIntent {
  if (typeof window === 'undefined') {
    return {
      lang: null,
      tafsirLang: null,
      surahId: null,
      ayahNumber: null,
      searchQuery: '',
      grammarDeepLink: null,
      meaningDeepLink: null,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const lang = parseLangParam(params.get('lang'));
  const tafsirLang = parseLangParam(params.get('tafsir'));

  let surahNum = Number(params.get('surah'));
  if (!Number.isInteger(surahNum) || surahNum < 1 || surahNum > 114) {
    const pathMatch = window.location.pathname.match(/^\/surah\/(\d{1,3})\/?$/);
    surahNum = pathMatch ? Number(pathMatch[1]) : 0;
  }
  const surahId =
    Number.isInteger(surahNum) && surahNum >= 1 && surahNum <= 114
      ? surahNum
      : null;

  const ayahNum = Number(params.get('ayah'));
  const ayahNumber =
    Number.isInteger(ayahNum) && ayahNum >= 1 && ayahNum <= 286 ? ayahNum : null;

  const wordNum = Number(params.get('word'));
  const grammarDeepLink =
    surahId !== null &&
    ayahNumber !== null &&
    Number.isInteger(wordNum) &&
    wordNum >= 1
      ? { surahId, ayahNumber, wordNumber: wordNum }
      : null;

  const meaningDeepLink =
    !grammarDeepLink &&
    surahId !== null &&
    ayahNumber !== null &&
    params.get('modal') === 'meaning'
      ? { surahId, ayahNumber }
      : null;

  const searchQuery = (params.get('q') ?? '').trim();

  return {
    lang,
    tafsirLang,
    surahId,
    ayahNumber,
    searchQuery,
    grammarDeepLink,
    meaningDeepLink,
  };
}

function isBangladeshTimeZone(): boolean {
  if (typeof Intl === 'undefined') return false;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz === 'Asia/Dhaka' || tz === 'Asia/Dacca';
  } catch {
    return false;
  }
}

function detectBrowserPreferredLang(): TafsirLanguage {
  if (typeof navigator === 'undefined') return 'bn';
  const ua = navigator.userAgent || '';
  const isAutomatedCrawler =
    Boolean((navigator as Navigator & { webdriver?: boolean }).webdriver) ||
    /bot|crawl|spider|slurp|mediapartners|bingpreview|duckduckbot|baiduspider|yandex|facebot|ia_archiver|headless|lighthouse|gtmetrix|pagespeed/i.test(
      ua
    );
  if (isAutomatedCrawler) return 'bn';

  if (isBangladeshTimeZone()) return 'bn';

  const langs = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language,
  ]
    .filter((l): l is string => typeof l === 'string' && l.length > 0)
    .map((l) => l.toLowerCase());

  for (const l of langs) {
    if (l.startsWith('bn')) return 'bn';
    if (l.startsWith('ar')) return 'ar';
    if (l.startsWith('zh')) return 'zh';
    if (l.startsWith('en')) return 'en';
  }
  return 'bn';
}

const STORAGE_SURAH = 'quran_book_last_surah_v1';
const STORAGE_THEME = 'quran_book_theme_v2';
const STORAGE_FONT = 'quran_book_font_v3';
const STORAGE_ARABIC_FONT = 'quran_book_arabic_font_v3';
const STORAGE_ARABIC_FONT_FAMILY = 'quran_book_arabic_font_family_v1';
const STORAGE_SHOW_ARABIC = 'quran_book_show_arabic_v1';
const STORAGE_SHOW_BENGALI_LEGACY = 'quran_book_show_bengali_v2';
const STORAGE_TRANSLATION_MODE_LEGACY = 'quran_book_translation_mode_v1';
const STORAGE_SELECTED_TRANSLATIONS = 'quran_book_selected_translations_v1';
const STORAGE_LAST_TRANSLATIONS = 'quran_book_last_translations_v1';
const STORAGE_TRANSLATIONS_EXPLICIT = 'quran_book_translations_explicit_v1';
const STORAGE_TRANSLATION_ORDER = 'quran_book_translation_order_v1';
const STORAGE_LAYOUT = 'quran_book_layout_v4';
const STORAGE_TAFSIR_LANG = 'quran_book_tafsir_lang_v1';
const STORAGE_APP_LANG_EXPLICIT = 'quran_book_app_lang_explicit_v1';
const STORAGE_AYAH_TAFSIR_LANG = 'quran_book_ayah_tafsir_lang_v1';
const STORAGE_TAJWEED = 'quran_book_tajweed_v1';
const STORAGE_SHOW_HARAKAT = 'quran_book_show_harakat_v1';
const STORAGE_BOOKMARKS = 'quran_book_bookmarks_v1';

function readStorageItem(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorageItem(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage write/quota restrictions
  }
}

function getDefaultBangladeshTheme(): ThemeMode {
  try {
    const hourStr = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      hour: 'numeric',
      hour12: false,
    }).format(new Date());
    const hour = Number(hourStr) % 24;
    return hour >= 7 && hour < 19 ? 'paper' : 'dark';
  } catch {
    const now = new Date();
    const dhakaHour = (now.getUTCHours() + 6) % 24;
    return dhakaHour >= 7 && dhakaHour < 19 ? 'paper' : 'dark';
  }
}

export default function App() {
  useScreenWakeLock(true);
  const initialUrlIntentRef = useRef<InitialUrlIntent>(parseInitialUrlIntent());
  const initialDeepLinkRef = useRef<GrammarDeepLink | null>(
    initialUrlIntentRef.current.grammarDeepLink
  );
  const deepLinkConsumedRef = useRef(false);
  const initialSurahJumpConsumedRef = useRef(false);

  const [surahs, setSurahs] = useState<MergedSurah[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfCouponModalOpen, setPdfCouponModalOpen] = useState(false);
  const [verifiedPdfCoupon, setVerifiedPdfCoupon] = useState<string | null>(null);
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [grammarTarget, setGrammarTarget] = useState<ArabicWordTarget | null>(null);
  const grammarTargetRef = useRef<ArabicWordTarget | null>(null);
  grammarTargetRef.current = grammarTarget;
  const [meaningDeepLink, setMeaningDeepLink] = useState<MeaningDeepLink | null>(
    () => initialUrlIntentRef.current.meaningDeepLink
  );
  const meaningDeepLinkOpenRef = useRef(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const headerVisibleRef = useRef(true);
  headerVisibleRef.current = headerVisible;
  const [jumpToTopVisible, setJumpToTopVisible] = useState(false);
  const lastScrollYRef = useRef(0);
  const navScrollTimerRef = useRef<number | null>(null);
  const currentSurahIdRef = useRef(1);
  const activeViewRef = useRef<ActiveView>('reader');

  const [activeView, setActiveView] = useState<ActiveView>('reader');
  const [currentSurahId, setCurrentSurahId] = useState<number>(() => {
    if (initialUrlIntentRef.current.surahId !== null) {
      return initialUrlIntentRef.current.surahId;
    }
    const saved = Number(readStorageItem(STORAGE_SURAH));
    return saved >= 1 && saved <= 114 ? saved : 1;
  });
  const [highlightedAyah, setHighlightedAyah] = useState<number | null>(
    () => initialUrlIntentRef.current.ayahNumber
  );
  const [ayahJumpSeq, setAyahJumpSeq] = useState(0);

  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
  });
  const [sidebarTab, setSidebarTab] = useState<'surahs' | 'bookmarks'>('surahs');
  const [indexOpenedByBack, setIndexOpenedByBack] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!sidebarOpen && indexOpenedByBack) {
      setIndexOpenedByBack(false);
    }
  }, [sidebarOpen, indexOpenedByBack]);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = readStorageItem(STORAGE_THEME);
    if (saved === 'paper' || saved === 'white' || saved === 'dark') {
      return saved;
    }
    return getDefaultBangladeshTheme();
  });

  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = Number(readStorageItem(STORAGE_FONT));
    return saved >= 15 && saved <= 40 ? saved : 25;
  });

  const [arabicFontSize, setArabicFontSize] = useState<number>(() => {
    const saved = Number(readStorageItem(STORAGE_ARABIC_FONT));
    return saved >= 20 && saved <= 60 ? saved : 50;
  });

  const [arabicFont, setArabicFont] = useState<ArabicFontId>(() => {
    const saved = readStorageItem(STORAGE_ARABIC_FONT_FAMILY);
    return isValidArabicFontId(saved) ? saved : DEFAULT_ARABIC_FONT_ID;
  });

  const [showArabic, setShowArabic] = useState<boolean>(() => {
    if (initialDeepLinkRef.current) return true;
    const saved = readStorageItem(STORAGE_SHOW_ARABIC);
    return saved === 'false' ? false : true;
  });

  const [tajweedEnabled, setTajweedEnabled] = useState<boolean>(() => {
    return readStorageItem(STORAGE_TAJWEED) === 'true';
  });

  const [showHarakat, setShowHarakat] = useState<boolean>(() => {
    const saved = readStorageItem(STORAGE_SHOW_HARAKAT);
    return saved === 'false' ? false : true;
  });

  const [selectedTranslations, setSelectedTranslations] = useState<
    TranslationLanguage[]
  >(() => {
    try {
      const raw = readStorageItem(STORAGE_SELECTED_TRANSLATIONS);
      if (raw !== null) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (x): x is TranslationLanguage =>
              x === 'bn' || x === 'en' || x === 'ar' || x === 'zh'
          );
          if (
            isBangladeshTimeZone() &&
            !initialUrlIntentRef.current.lang &&
            !readStorageItem(STORAGE_TRANSLATIONS_EXPLICIT) &&
            !readStorageItem(STORAGE_APP_LANG_EXPLICIT) &&
            valid.length === 1 &&
            valid[0] !== 'bn'
          ) {
            return [];
          }
          return valid;
        }
      }
    } catch {
      // Ignore malformed stored JSON
    }
    const legacyMode = readStorageItem(STORAGE_TRANSLATION_MODE_LEGACY);
    if (
      legacyMode === 'bn' ||
      legacyMode === 'en' ||
      legacyMode === 'ar' ||
      legacyMode === 'zh'
    ) {
      return [legacyMode];
    }
    if (legacyMode === 'none') {
      return [];
    }
    const legacyBn = readStorageItem(STORAGE_SHOW_BENGALI_LEGACY);
    if (legacyBn === 'true') {
      return ['bn'];
    }
    if (initialUrlIntentRef.current.lang) {
      return [initialUrlIntentRef.current.lang];
    }
    const savedLang = readStorageItem(STORAGE_TAFSIR_LANG);
    if (!savedLang) {
      const detected = detectBrowserPreferredLang();
      if (detected !== 'bn') return [detected];
    }
    return [];
  });

  const [translationOrder, setTranslationOrder] = useState<
    TranslationLanguage[]
  >(() => {
    try {
      const raw = readStorageItem(STORAGE_TRANSLATION_ORDER);
      if (raw !== null) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (x): x is TranslationLanguage =>
              x === 'bn' || x === 'en' || x === 'ar' || x === 'zh'
          );
          const unique = Array.from(new Set(valid));
          for (const def of DEFAULT_TRANSLATION_ORDER) {
            if (!unique.includes(def)) unique.push(def);
          }
          if (unique.length === DEFAULT_TRANSLATION_ORDER.length) {
            return unique;
          }
        }
      }
    } catch {
      // Ignore malformed stored JSON
    }
    return [...DEFAULT_TRANSLATION_ORDER];
  });

  const [lastSelectedTranslations, setLastSelectedTranslations] = useState<
    TranslationLanguage[]
  >(() => {
    try {
      const raw = readStorageItem(STORAGE_LAST_TRANSLATIONS);
      if (raw !== null) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (x): x is TranslationLanguage =>
              x === 'bn' || x === 'en' || x === 'ar' || x === 'zh'
          );
          if (valid.length > 0) return valid;
        }
      }
    } catch {
      // Ignore malformed stored JSON
    }
    return selectedTranslations.length > 0 ? selectedTranslations : [];
  });

  const handleToggleTranslationLanguage = useCallback(
    (lang: TranslationLanguage) => {
      writeStorageItem(STORAGE_TRANSLATIONS_EXPLICIT, '1');
      setSelectedTranslations((prev) => {
        const next = prev.includes(lang)
          ? prev.filter((item) => item !== lang)
          : [...prev, lang];
        return translationOrder.filter((item) => next.includes(item));
      });
    },
    [translationOrder]
  );

  const handleReorderTranslations = useCallback(
    (nextOrder: TranslationLanguage[]) => {
      writeStorageItem(STORAGE_TRANSLATIONS_EXPLICIT, '1');
      setTranslationOrder(nextOrder);
      setSelectedTranslations((prev) =>
        nextOrder.filter((item) => prev.includes(item))
      );
    },
    []
  );

  const [readingLayout, setReadingLayout] = useState<ReadingLayout>(() => {
    const saved = readStorageItem(STORAGE_LAYOUT);
    if (saved === 'verse' || saved === 'read' || saved === 'book') {
      return saved;
    }
    return 'book';
  });

  const [appLanguage, setAppLanguage] = useState<TafsirLanguage>(() => {
    if (initialUrlIntentRef.current.lang) {
      return initialUrlIntentRef.current.lang;
    }
    if (isBangladeshTimeZone() && !readStorageItem(STORAGE_APP_LANG_EXPLICIT)) {
      return 'bn';
    }
    const saved = readStorageItem(STORAGE_TAFSIR_LANG);
    if (saved === 'ar' || saved === 'en' || saved === 'bn' || saved === 'zh') {
      return saved;
    }
    return detectBrowserPreferredLang();
  });
  const [ayahTafsirLanguage, setAyahTafsirLanguage] = useState<TafsirLanguage>(() => {
    if (initialUrlIntentRef.current.meaningDeepLink) {
      if (initialUrlIntentRef.current.tafsirLang) {
        return initialUrlIntentRef.current.tafsirLang;
      }
      if (initialUrlIntentRef.current.lang) {
        return initialUrlIntentRef.current.lang;
      }
    }
    const savedAyah = readStorageItem(STORAGE_AYAH_TAFSIR_LANG);
    if (
      savedAyah === 'ar' ||
      savedAyah === 'en' ||
      savedAyah === 'bn' ||
      savedAyah === 'zh'
    ) {
      return savedAyah;
    }
    if (initialUrlIntentRef.current.lang) {
      return initialUrlIntentRef.current.lang;
    }
    if (isBangladeshTimeZone() && !readStorageItem(STORAGE_APP_LANG_EXPLICIT)) {
      return 'bn';
    }
    const savedApp = readStorageItem(STORAGE_TAFSIR_LANG);
    if (
      savedApp === 'ar' ||
      savedApp === 'en' ||
      savedApp === 'bn' ||
      savedApp === 'zh'
    ) {
      return savedApp;
    }
    return detectBrowserPreferredLang();
  });
  const handleChangeAppLanguage = useCallback((nextLang: TafsirLanguage) => {
    writeStorageItem(STORAGE_APP_LANG_EXPLICIT, '1');
    setAppLanguage(nextLang);
    if (!readStorageItem(STORAGE_AYAH_TAFSIR_LANG)) {
      setAyahTafsirLanguage(nextLang);
    }
  }, []);
  const handleChangeAyahTafsirLanguage = useCallback(
    (nextLang: TafsirLanguage) => {
      setAyahTafsirLanguage(nextLang);
      writeStorageItem(STORAGE_AYAH_TAFSIR_LANG, nextLang);
    },
    []
  );
  const copy = useMemo(() => getAppCopy(appLanguage), [appLanguage]);
  const copyRef = useRef(copy);
  copyRef.current = copy;
  const appLanguageRef = useRef(appLanguage);
  appLanguageRef.current = appLanguage;
  const selectedTranslationsRef = useRef(selectedTranslations);
  selectedTranslationsRef.current = selectedTranslations;
  const modeNoticeTimerRef = useRef<number | null>(null);

  const handleSetTranslationsVisible = useCallback(
    (visible: boolean) => {
      writeStorageItem(STORAGE_TRANSLATIONS_EXPLICIT, '1');
      if (!visible) {
        const current = selectedTranslationsRef.current;
        if (current.length > 0) {
          setLastSelectedTranslations(current);
          writeStorageItem(STORAGE_LAST_TRANSLATIONS, JSON.stringify(current));
        }
        setSelectedTranslations([]);
        setShowArabic(true);
        setNotice(copyRef.current.quranOnlyModeLabel);
      } else {
        const orderedLast = translationOrder.filter((item) =>
          lastSelectedTranslations.includes(item)
        );
        setSelectedTranslations(
          orderedLast.length > 0 ? orderedLast : [appLanguageRef.current]
        );
        setNotice(copyRef.current.quranWithTranslationModeLabel);
      }
      if (modeNoticeTimerRef.current !== null) {
        window.clearTimeout(modeNoticeTimerRef.current);
      }
      modeNoticeTimerRef.current = window.setTimeout(() => {
        setNotice(null);
        modeNoticeTimerRef.current = null;
      }, 1800);
    },
    [translationOrder, lastSelectedTranslations]
  );

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => {
    try {
      const raw = readStorageItem(STORAGE_BOOKMARKS);
      return raw ? (JSON.parse(raw) as BookmarkItem[]) : [];
    } catch {
      return [];
    }
  });

  const [lastReadAyahs, setLastReadAyahs] = useState<LastReadAyahItem[]>(() =>
    loadLastReadAyahs(currentSurahId)
  );
  const [favoriteAyahs, setFavoriteAyahs] = useState<FavoriteAyahItem[]>(() =>
    loadFavoriteAyahs()
  );

  const recordLastReadAyah = useCallback(
    (surahId: number, ayahNumber: number) => {
      setLastReadAyahs((prev) => upsertLastReadAyah(prev, surahId, ayahNumber));
    },
    []
  );

  const loadDefaultData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const merged = await loadDefaultMergedQuran();
      setSurahs(merged);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : copyRef.current.loadingQuranFallbackError
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDefaultData();
  }, [loadDefaultData]);

  // Resolve deep link (?surah=...&ayah=...&word=...) once Quran data is loaded
  useEffect(() => {
    const deepLink = initialDeepLinkRef.current;
    if (!deepLink || deepLinkConsumedRef.current || surahs.length === 0) return;

    const targetSurah = surahs.find((s) => s.id === deepLink.surahId);
    if (!targetSurah) {
      deepLinkConsumedRef.current = true;
      return;
    }

    const matchedAyah = targetSurah.ayahs.find(
      (a) =>
        a.ayah === deepLink.ayahNumber ||
        a.arabicParts?.some((p) => p.ayah === deepLink.ayahNumber)
    );
    if (!matchedAyah) {
      deepLinkConsumedRef.current = true;
      return;
    }

    const matchedPart =
      matchedAyah.arabicParts?.find((p) => p.ayah === deepLink.ayahNumber) ??
      matchedAyah.arabicParts?.[0];
    if (!matchedPart) {
      deepLinkConsumedRef.current = true;
      return;
    }

    const contentWords = tokenizeArabicAyah(matchedPart.text).filter(
      (t) => !t.isWaqf
    );
    if (contentWords.length === 0) {
      deepLinkConsumedRef.current = true;
      return;
    }

    const desiredIdx = deepLink.wordNumber - 1;
    const matchedToken =
      contentWords.find((t) => t.wordIndex === desiredIdx) ??
      contentWords[Math.min(Math.max(0, desiredIdx), contentWords.length - 1)];

    deepLinkConsumedRef.current = true;
    setCurrentSurahId(targetSurah.id);
    setActiveView('reader');
    setHighlightedAyah(matchedAyah.ayah);
    setGrammarTarget({
      surahId: targetSurah.id,
      surahSerialBn: targetSurah.serialBn,
      surahName: targetSurah.name,
      ayahNumber: matchedPart.ayah,
      ayahNumberAr: matchedPart.ayahAr,
      wordIndex: matchedToken.wordIndex,
      word: matchedToken.text,
      fullAyahText: matchedPart.text,
    });
  }, [surahs]);

  // Trigger scroll jump when landing via ?surah=N&ayah=M without word deep link
  useEffect(() => {
    if (initialSurahJumpConsumedRef.current || surahs.length === 0) return;
    initialSurahJumpConsumedRef.current = true;
    if (
      !initialDeepLinkRef.current &&
      initialUrlIntentRef.current.surahId !== null &&
      initialUrlIntentRef.current.ayahNumber !== null
    ) {
      setAyahJumpSeq((seq) => seq + 1);
    }
  }, [surahs]);

  // Sync Tailwind dark class, theme attribute, and browser status-bar theme-color on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const safeColor =
      theme === 'paper'
        ? headerVisible
          ? '#FBF8F1'
          : '#F3EDE0'
        : theme === 'white'
          ? headerVisible
            ? '#FFFFFF'
            : '#F5F5F5'
          : headerVisible
            ? '#181614'
            : '#0F0E0D';
    root.style.setProperty('--safe-area-bg', safeColor);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) {
      meta.content = safeColor;
    }
  }, [theme, headerVisible]);

  const handleChangeTheme = useCallback((nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    writeStorageItem(STORAGE_THEME, nextTheme);
  }, []);

  useEffect(() => {
    writeStorageItem(STORAGE_FONT, String(fontSize));
  }, [fontSize]);

  useEffect(() => {
    writeStorageItem(STORAGE_ARABIC_FONT, String(arabicFontSize));
  }, [arabicFontSize]);

  useEffect(() => {
    writeStorageItem(STORAGE_ARABIC_FONT_FAMILY, arabicFont);
    document.documentElement.setAttribute('data-quran-font', arabicFont);
  }, [arabicFont]);

  useEffect(() => {
    writeStorageItem(STORAGE_SHOW_ARABIC, String(showArabic));
  }, [showArabic]);

  useEffect(() => {
    writeStorageItem(STORAGE_TAJWEED, String(tajweedEnabled));
  }, [tajweedEnabled]);

  useEffect(() => {
    writeStorageItem(STORAGE_SHOW_HARAKAT, String(showHarakat));
  }, [showHarakat]);

  useEffect(() => {
    writeStorageItem(
      STORAGE_SELECTED_TRANSLATIONS,
      JSON.stringify(selectedTranslations)
    );
    if (selectedTranslations.length > 0) {
      setLastSelectedTranslations(selectedTranslations);
      writeStorageItem(
        STORAGE_LAST_TRANSLATIONS,
        JSON.stringify(selectedTranslations)
      );
    }
  }, [selectedTranslations]);

  useEffect(() => {
    writeStorageItem(
      STORAGE_TRANSLATION_ORDER,
      JSON.stringify(translationOrder)
    );
  }, [translationOrder]);

  useEffect(() => {
    writeStorageItem(STORAGE_LAYOUT, readingLayout);
  }, [readingLayout]);

  useEffect(() => {
    writeStorageItem(STORAGE_TAFSIR_LANG, appLanguage);
    const root = document.documentElement;
    root.lang = appLanguage;
    root.dir = appLanguage === 'ar' ? 'rtl' : 'ltr';
  }, [appLanguage]);

  useEffect(() => {
    writeStorageItem(STORAGE_SURAH, String(currentSurahId));
  }, [currentSurahId]);

  useEffect(() => {
    writeStorageItem(STORAGE_BOOKMARKS, JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    saveLastReadAyahs(lastReadAyahs);
  }, [lastReadAyahs]);

  useEffect(() => {
    saveFavoriteAyahs(favoriteAyahs);
  }, [favoriteAyahs]);

  const currentSurah = useMemo(
    () => surahs.find((s) => s.id === currentSurahId) ?? surahs[0] ?? null,
    [surahs, currentSurahId]
  );

  useEffect(() => {
    syncDocumentSeo({
      lang: appLanguage,
      surah:
        activeView === 'reader' && currentSurah
          ? {
              id: currentSurah.id,
              nameBn: currentSurah.name,
              ayahCount: currentSurah.ayahCount,
            }
          : null,
    });
  }, [appLanguage, activeView, currentSurah]);

  const currentAyahNumber = useMemo(() => {
    if (highlightedAyah != null) return highlightedAyah;
    const matched = lastReadAyahs.find((item) => item.surahId === currentSurahId);
    return matched?.ayahNumber ?? 1;
  }, [highlightedAyah, lastReadAyahs, currentSurahId]);

  // Auto-hide header & Jump-to-top visibility based on scroll direction
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    let touchStartY: number | null = null;

    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY < -8) {
        clearAudioProgrammaticScroll();
      }
    };
    const handleTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches.length === 1 ? e.touches[0].clientY : null;
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (touchStartY !== null && e.touches.length === 1) {
        // Finger dragging downward means the user is manually scrolling up
        if (e.touches[0].clientY - touchStartY > 14) {
          clearAudioProgrammaticScroll();
        }
      }
    };
    const handleTouchEnd = () => {
      touchStartY = null;
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowUp' ||
        e.key === 'PageUp' ||
        e.key === 'Home' ||
        (e.key === ' ' && e.shiftKey)
      ) {
        clearAudioProgrammaticScroll();
      }
    };

    const handleScroll = () => {
      const root = document.documentElement;
      if (
        root.hasAttribute('data-scroll-locked') ||
        root.hasAttribute('data-scroll-restoring')
      ) {
        return;
      }
      const y = window.scrollY;
      const inAudioAutoScroll = isAudioProgrammaticScrollActive();
      if (y <= 32) {
        if (!inAudioAutoScroll) {
          setHeaderVisible(true);
          setJumpToTopVisible(false);
        }
        lastScrollYRef.current = y;
        return;
      }
      const delta = y - lastScrollYRef.current;
      if (delta > 8) {
        setHeaderVisible(false);
        setJumpToTopVisible(false);
        lastScrollYRef.current = y;
      } else if (delta < -6) {
        if (inAudioAutoScroll) {
          // Sync baseline silently so automatic scroll rebounds never re-show menus
          lastScrollYRef.current = y;
          return;
        }
        setHeaderVisible(true);
        if (y > 180) {
          setJumpToTopVisible(true);
        } else {
          setJumpToTopVisible(false);
        }
        lastScrollYRef.current = y;
      }
    };
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    setJumpToTopVisible(false);
  }, [activeView, currentSurahId]);

  const clearDeepLinkParams = useCallback(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (
        params.has('surah') ||
        params.has('ayah') ||
        params.has('word') ||
        params.has('modal') ||
        params.has('tafsir')
      ) {
        params.delete('surah');
        params.delete('ayah');
        params.delete('word');
        params.delete('modal');
        params.delete('tafsir');
        const nextSearch = params.toString();
        const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState(window.history.state, '', nextUrl);
      }
    } catch {
      // Ignore history API restrictions
    }
  }, []);

  const handleCloseGrammarTarget = useCallback(() => {
    setGrammarTarget(null);
    clearDeepLinkParams();
  }, [clearDeepLinkParams]);

  const handleConsumeMeaningDeepLink = useCallback(() => {
    meaningDeepLinkOpenRef.current = true;
    setMeaningDeepLink(null);
  }, []);

  const handleCloseMeaningDeepLink = useCallback(() => {
    if (meaningDeepLinkOpenRef.current) {
      meaningDeepLinkOpenRef.current = false;
      clearDeepLinkParams();
    }
  }, [clearDeepLinkParams]);

  const handleDismissExitByBack = useCallback(() => {
    setExitConfirmOpen(false);
  }, []);

  const handleOpenMobileIndexByBack = useCallback(() => {
    setHeaderVisible(true);
    setMobileSettingsOpen(false);
    setSidebarTab('surahs');
    setIndexOpenedByBack(true);
    setSidebarOpen(true);
  }, []);

  const { confirmExit, markStayInApp } = useExitConfirmationGuard(
    exitConfirmOpen,
    () => setExitConfirmOpen(true),
    handleDismissExitByBack,
    {
      enabled: isMobileViewport && activeView === 'reader' && !sidebarOpen,
      onReaderBack: handleOpenMobileIndexByBack,
    }
  );

  const handleStayInApp = useCallback(() => {
    setExitConfirmOpen(false);
    markStayInApp();
  }, [markStayInApp]);

  const handleConfirmExit = useCallback(() => {
    confirmExit(() => setExitConfirmOpen(false));
  }, [confirmExit]);

  // Clean up deep-link params after any popstate once grammar modal is closed
  useEffect(() => {
    const onPopState = () => {
      window.setTimeout(() => {
        if (!grammarTargetRef.current && !meaningDeepLinkOpenRef.current) {
          clearDeepLinkParams();
        }
      }, 20);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [clearDeepLinkParams]);

  const handleSelectSurah = useCallback(
    (surahId: number, ayahNumber?: number) => {
      setHeaderVisible(true);
      setMobileSettingsOpen(false);
      setIndexOpenedByBack(false);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setSidebarOpen(false);
      }
      if (grammarTargetRef.current) {
        handleCloseGrammarTarget();
      }
      setCurrentSurahId(surahId);
      setActiveView('reader');
      setHighlightedAyah(ayahNumber ?? null);
      recordLastReadAyah(surahId, ayahNumber ?? 1);

      if (ayahNumber != null) {
        setAyahJumpSeq((seq) => seq + 1);
      } else {
        let attempts = 0;
        const scrollTopWhenUnlocked = () => {
          const root = document.documentElement;
          if (
            (root.hasAttribute('data-scroll-locked') ||
              root.hasAttribute('data-scroll-restoring')) &&
            attempts < 20
          ) {
            attempts += 1;
            window.requestAnimationFrame(scrollTopWhenUnlocked);
            return;
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };
        window.requestAnimationFrame(scrollTopWhenUnlocked);
      }
    },
    [handleCloseGrammarTarget, recordLastReadAyah]
  );

  currentSurahIdRef.current = currentSurahId;
  activeViewRef.current = activeView;

  const handleNavigateForAudio = useCallback(
    (surahId: number, ayahNumber: number) => {
      const needsSurahOrViewSwitch =
        currentSurahIdRef.current !== surahId ||
        activeViewRef.current !== 'reader';

      if (needsSurahOrViewSwitch) {
        setCurrentSurahId((prev) => (prev !== surahId ? surahId : prev));
        setActiveView('reader');
      }

      if (navScrollTimerRef.current !== null) {
        window.clearTimeout(navScrollTimerRef.current);
        navScrollTimerRef.current = null;
      }

      markAudioNavScroll();
      markAudioProgrammaticScroll(1200);

      const performScroll = () => {
        navScrollTimerRef.current = null;
        const el =
          document.querySelector<HTMLElement>(
            `[data-audio-ayah="${surahId}:${ayahNumber}"]`
          ) ||
          document.getElementById(`ayah-${surahId}-${ayahNumber}`);
        if (el) {
          markAudioNavScroll();
          markAudioProgrammaticScroll(1200);
          scrollElementStartIntoReadingZone(el, {
            topClearance: headerVisibleRef.current ? 102 : 28,
            bottomClearance: 100,
            preferredRatio: 0.28,
          });
        }
      };

      if (needsSurahOrViewSwitch) {
        navScrollTimerRef.current = window.setTimeout(performScroll, 95);
      } else {
        requestAnimationFrame(performScroll);
      }
    },
    []
  );

  const audio = useQuranAudio({
    surahs,
    currentSurahId,
    onNavigateForAudio: handleNavigateForAudio,
    onErrorNotice: (code) => {
      setNotice(getAudioErrorNotice(code, appLanguageRef.current));
      setTimeout(() => setNotice(null), 4000);
    },
  });

  useEffect(() => {
    if (audio.activeTarget && audio.activeTarget.ayah > 0) {
      recordLastReadAyah(audio.activeTarget.surahId, audio.activeTarget.ayah);
    }
  }, [audio.activeTarget, recordLastReadAyah]);

  // Track visible ayah while scrolling/reading in BookPage to update Last Read (max 5)
  useEffect(() => {
    if (loading || activeView !== 'reader') return;
    let timerId: number | null = null;

    const captureVisibleAyah = () => {
      if (
        document.documentElement.hasAttribute('data-scroll-locked') ||
        window.scrollY < 40
      ) {
        return;
      }
      const prefix = `ayah-${currentSurahId}-`;
      const elements = document.querySelectorAll<HTMLElement>(
        `[id^="${prefix}"]`
      );
      const zoneTop = 64;
      const zoneLimit = window.innerHeight * 0.45;
      for (const el of elements) {
        const rect = el.getBoundingClientRect();
        if (rect.bottom >= zoneTop && rect.top <= zoneLimit) {
          const ayahNum = Number(el.id.slice(prefix.length));
          if (Number.isInteger(ayahNum) && ayahNum >= 1) {
            recordLastReadAyah(currentSurahId, ayahNum);
          }
          break;
        }
      }
    };

    const handleScrollTrack = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(captureVisibleAyah, 700);
    };

    window.addEventListener('scroll', handleScrollTrack, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScrollTrack);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [loading, activeView, currentSurahId, recordLastReadAyah]);

  const autoScrollPausedByOverlay =
    mobileSettingsOpen ||
    audioModalOpen ||
    pdfCouponModalOpen ||
    pdfModalOpen ||
    exitConfirmOpen ||
    Boolean(grammarTarget) ||
    (sidebarOpen && typeof window !== 'undefined' && window.innerWidth < 1024);

  const autoScroll = useAutoScroll({
    pausedByOverlay: autoScrollPausedByOverlay,
    onReachEnd: () => {
      setNotice(copyRef.current.reachedEndNotice);
      setTimeout(() => setNotice(null), 2500);
    },
  });

  useModalBackHandler(autoScroll.isOpen, autoScroll.closeAutoScroll, false);

  // Keyboard Left/Right Arrow navigation between Surahs (direction-aware for RTL)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        activeView !== 'reader' ||
        grammarTarget ||
        exitConfirmOpen
      ) {
        return;
      }
      const isRtl = appLanguageRef.current === 'ar';
      const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
      const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === nextKey && currentSurahId < surahs.length) {
        handleSelectSurah(currentSurahId + 1);
      } else if (e.key === prevKey && currentSurahId > 1) {
        handleSelectSurah(currentSurahId - 1);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, currentSurahId, surahs.length, handleSelectSurah, grammarTarget, exitConfirmOpen]);

  const handleToggleBookmark = useCallback(
    (
      surah: MergedSurah,
      ayahNumber: number,
      displayNumber: string,
      text: string
    ) => {
      recordLastReadAyah(surah.id, ayahNumber);
      setBookmarks((prev) => {
        const exists = prev.some(
          (b) => b.suraId === surah.id && b.ayah === ayahNumber
        );
        if (exists) {
          setNotice(copyRef.current.bookmarkRemovedNotice);
          setTimeout(() => setNotice(null), 2500);
          return prev.filter(
            (b) => !(b.suraId === surah.id && b.ayah === ayahNumber)
          );
        }
        setNotice(copyRef.current.bookmarkAddedNotice);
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
    [recordLastReadAyah]
  );

  const handleRemoveBookmark = useCallback((suraId: number, ayah: number) => {
    setBookmarks((prev) =>
      prev.filter((b) => !(b.suraId === suraId && b.ayah === ayah))
    );
  }, []);

  const deskClass =
    theme === 'paper'
      ? 'bg-[#F3EDE0] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-neutral-100 text-neutral-950'
        : 'bg-[#0F0E0D] text-[#EAE4D7]';

  const showJumpToTop =
    activeView === 'reader' &&
    !loading &&
    Boolean(currentSurah) &&
    jumpToTopVisible &&
    !mobileSettingsOpen &&
    !audioModalOpen &&
    !pdfCouponModalOpen &&
    !pdfModalOpen &&
    !exitConfirmOpen &&
    !grammarTarget;

  const uiFontClass =
    appLanguage === 'en'
      ? 'font-sans'
      : appLanguage === 'ar'
        ? 'font-arabic-ui'
        : appLanguage === 'zh'
          ? 'font-chinese-serif'
          : '';

  return (
    <AppLanguageProvider language={appLanguage}>
      <div
        dir={appLanguage === 'ar' ? 'rtl' : 'ltr'}
        lang={appLanguage}
        className={`min-h-screen transition-colors ${deskClass} ${uiFontClass}`}
      >
      <TopBar
        surahs={surahs}
        onSelectSurah={handleSelectSurah}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onGoIndex={() => {
          setHeaderVisible(true);
          if (window.innerWidth < 1024) {
            setSidebarOpen(false);
          }
          setActiveView('index');
        }}
        theme={theme}
        onChangeTheme={handleChangeTheme}
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        arabicFontSize={arabicFontSize}
        onChangeArabicFontSize={setArabicFontSize}
        showArabic={showArabic}
        onToggleArabic={() => setShowArabic((prev) => !prev)}
        tajweedEnabled={tajweedEnabled}
        onToggleTajweed={() => setTajweedEnabled((prev) => !prev)}
        showHarakat={showHarakat}
        onToggleHarakat={() => setShowHarakat((prev) => !prev)}
        selectedTranslations={selectedTranslations}
        translationOrder={translationOrder}
        onToggleTranslationLanguage={handleToggleTranslationLanguage}
        onReorderTranslations={handleReorderTranslations}
        onSetTranslationsVisible={handleSetTranslationsVisible}
        readingLayout={readingLayout}
        onChangeLayout={setReadingLayout}
        reciterId={audio.config.reciterId}
        onChangeReciter={audio.changeReciter}
        arabicFont={arabicFont}
        onChangeArabicFont={setArabicFont}
        appLanguage={appLanguage}
        onChangeAppLanguage={handleChangeAppLanguage}
        tafsirLanguage={ayahTafsirLanguage}
        onChangeTafsirLanguage={handleChangeAyahTafsirLanguage}
        onOpenPdfModal={() => {
          setVerifiedPdfCoupon(null);
          setPdfModalOpen(false);
          setPdfCouponModalOpen(true);
        }}
        canDownload={!loading && surahs.length > 0}
        bookmarkCount={bookmarks.length}
        headerVisible={headerVisible}
        initialSearchQuery={initialUrlIntentRef.current.searchQuery}
        onOpenBookmarks={() => {
          setMobileSettingsOpen(false);
          if (sidebarOpen && sidebarTab === 'bookmarks') {
            setSidebarOpen(false);
          } else {
            setSidebarTab('bookmarks');
            setSidebarOpen(true);
          }
        }}
      />

      {showJumpToTop && (
        <button
          type="button"
          onClick={() => {
            setHeaderVisible(true);
            setJumpToTopVisible(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          title={copy.jumpToTopAria}
          aria-label={copy.jumpToTopAria}
          className={`no-print fixed end-4 z-30 h-11 w-11 items-center justify-center rounded-full border shadow-lg backdrop-blur-md transition-[opacity,transform] duration-200 ${
            sidebarOpen ? 'hidden lg:inline-flex' : 'inline-flex'
          } ${
            audio.isMiniPlayerVisible
              ? headerVisible || mobileSettingsOpen || audioModalOpen || autoScroll.isOpen
                ? 'bottom-36 sm:bottom-20'
                : 'bottom-20 sm:bottom-20'
              : headerVisible || mobileSettingsOpen || audioModalOpen || autoScroll.isOpen
                ? 'bottom-[72px] sm:bottom-5'
                : 'bottom-5'
          } ${
            theme === 'paper'
              ? 'border-[#D4C8B4] bg-[#FBF8F1]/95 text-[#14532D] hover:bg-[#EFE8D8]'
              : theme === 'white'
                ? 'border-neutral-200 bg-white/95 text-[#14532D] hover:bg-neutral-100'
                : 'border-[#332E29] bg-[#1F1C19]/95 text-emerald-400 hover:bg-[#2A2521]'
          }`}
        >
          <ArrowUpToLine className="h-5 w-5" />
        </button>
      )}

      {notice && (
        <div
          role="status"
          className={`no-print fixed end-4 z-50 rounded-md border px-4 py-2.5 text-xs font-medium shadow-lg sm:text-sm ${
            audio.isMiniPlayerVisible
              ? headerVisible || mobileSettingsOpen || audioModalOpen || autoScroll.isOpen
                ? 'bottom-36 sm:bottom-20'
                : 'bottom-20 sm:bottom-20'
              : headerVisible || mobileSettingsOpen || audioModalOpen || autoScroll.isOpen
                ? 'bottom-[72px] sm:bottom-4'
                : 'bottom-4'
          } ${
            theme === 'dark'
              ? 'border-[#332E29] bg-[#1F1C19] text-[#EAE4D7]'
              : 'border-[#D6CEBE] bg-[#FBF8F1] text-[#1C1917]'
          }`}
        >
          {notice}
        </div>
      )}

      <div
        className={`flex min-h-screen pt-14 ${
          audio.isMiniPlayerVisible ? 'pb-36 sm:pb-20' : 'pb-16 sm:pb-0'
        }`}
      >
        <SurahSidebar
          open={sidebarOpen}
          onCloseMobile={() => {
            if (window.innerWidth < 1024) setSidebarOpen(false);
          }}
          activeTab={sidebarTab}
          onChangeTab={setSidebarTab}
          surahs={surahs}
          currentSurahId={currentSurahId}
          currentAyahNumber={currentAyahNumber}
          activeView={activeView}
          onSelectSurah={handleSelectSurah}
          bookmarks={bookmarks}
          onRemoveBookmark={handleRemoveBookmark}
          theme={theme}
          headerVisible={headerVisible}
        />

        <main className="flex-1 px-3 pt-2.5 pb-6 sm:px-5 sm:pt-3.5 sm:pb-8 lg:px-6">
          {loading ? (
            <div className="mx-auto max-w-2xl py-24 text-center">
              <p className="font-book-serif text-lg font-medium">
                {copy.loadingQuranText}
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
                {copy.retryBtn}
              </button>
            </div>
          ) : activeView === 'index' ? (
            <SurahIndex
              surahs={surahs}
              lastReadSurahId={currentSurahId}
              currentAyahNumber={currentAyahNumber}
              onSelectSurah={handleSelectSurah}
              onOpenPdfModal={() => {
                setVerifiedPdfCoupon(null);
                setPdfModalOpen(false);
                setPdfCouponModalOpen(true);
              }}
              theme={theme}
              sidebarOpen={sidebarOpen}
            />
          ) : currentSurah ? (
            <BookPage
              surah={currentSurah}
              totalSurahs={surahs.length}
              sidebarOpen={sidebarOpen}
              readingLayout={readingLayout}
              fontSize={fontSize}
              arabicFontSize={arabicFontSize}
              arabicFont={arabicFont}
              showArabic={showArabic}
              tajweedEnabled={tajweedEnabled}
              showHarakat={showHarakat}
              selectedTranslations={selectedTranslations}
              translationOrder={translationOrder}
              tafsirLanguage={ayahTafsirLanguage}
              theme={theme}
              bookmarks={bookmarks}
              highlightedAyah={highlightedAyah}
              ayahJumpSeq={ayahJumpSeq}
              audioMode={audio.mode}
              activeAudioTarget={audio.activeTarget}
              activeAudioWordIndex={audio.activeWordIndex}
              scrollWhilePlaying={audio.scrollWhilePlaying}
              isAudioPlaying={audio.isPlaying}
              onPlaySingleAyah={(sId, aNum, showMini) =>
                audio.playSingleAyah(sId, aNum, showMini)
              }
              onToggleAyahPlayPause={(sId, nums) => audio.toggleAyahPlayPause(sId, nums)}
              onPlayFullSurah={(s) => {
                if (audio.scrollWhilePlaying) {
                  markAudioProgrammaticScroll(1200);
                  setHeaderVisible(false);
                  setJumpToTopVisible(false);
                }
                audio.playFullSurah(s);
              }}
              onToggleGlobalAudio={() => audio.togglePlayPause()}
              onOpenAudioController={() => setAudioModalOpen(true)}
              onToggleBookmark={handleToggleBookmark}
              onNavigateSurah={(id) => handleSelectSurah(id)}
              onGoIndex={() => {
                setHeaderVisible(true);
                setActiveView('index');
              }}
              onEnableArabic={() => setShowArabic(true)}
              onEnableTranslation={() => {
                writeStorageItem(STORAGE_TRANSLATIONS_EXPLICIT, '1');
                setSelectedTranslations([appLanguage]);
              }}
              onSetTranslationsVisible={handleSetTranslationsVisible}
              grammarTarget={grammarTarget}
              onSelectGrammarTarget={setGrammarTarget}
              onCloseGrammarTarget={handleCloseGrammarTarget}
              meaningDeepLink={meaningDeepLink}
              onConsumeMeaningDeepLink={handleConsumeMeaningDeepLink}
              onCloseMeaningDeepLink={handleCloseMeaningDeepLink}
            />
          ) : null}
        </main>
      </div>

      <AudioMiniPlayer
        mode={audio.mode}
        isMiniPlayerVisible={audio.isMiniPlayerVisible}
        activeTarget={audio.activeTarget}
        surahs={surahs}
        isPlaying={audio.isPlaying}
        isBuffering={audio.isBuffering}
        progress={audio.progress}
        subscribeProgress={audio.subscribeProgress}
        queuePosition={audio.queuePosition}
        prefetchProgress={audio.prefetchProgress}
        playbackRate={audio.config.playbackRate}
        reciterId={audio.config.reciterId}
        theme={theme}
        onTogglePlayPause={audio.togglePlayPause}
        onPrevAyah={audio.stepPrevAyah}
        onNextAyah={audio.stepNextAyah}
        onSeekRatio={audio.seekToRatio}
        onOpenController={() => setAudioModalOpen(true)}
        onStop={() => {
          clearAudioProgrammaticScroll();
          audio.stopAudio();
          setHeaderVisible(true);
        }}
        bottomNavVisible={
          headerVisible || mobileSettingsOpen || audioModalOpen || autoScroll.isOpen
        }
        autoScrollOpen={autoScroll.isOpen}
      />

      {currentSurah && (
        <AudioControllerModal
          open={audioModalOpen}
          onClose={() => setAudioModalOpen(false)}
          surahs={surahs}
          defaultSurah={currentSurah}
          config={audio.config}
          theme={theme}
          onStartPlayback={(nextCfg) => {
            if (nextCfg.scrollWhilePlaying) {
              markAudioProgrammaticScroll(1200);
              setHeaderVisible(false);
              setJumpToTopVisible(false);
            }
            audio.startRangePlayback(nextCfg);
          }}
        />
      )}

      <PdfCouponModal
        open={pdfCouponModalOpen}
        onClose={() => setPdfCouponModalOpen(false)}
        onVerified={(couponCode) => {
          setPdfCouponModalOpen(false);
          setVerifiedPdfCoupon(couponCode);
          setPdfModalOpen(true);
        }}
        theme={theme}
      />

      <PdfExportModal
        open={pdfModalOpen && Boolean(verifiedPdfCoupon)}
        onClose={() => {
          setPdfModalOpen(false);
          setVerifiedPdfCoupon(null);
        }}
        surahs={surahs}
        defaultLayout={readingLayout}
        defaultShowArabic={showArabic}
        defaultArabicFont={arabicFont}
        defaultShowBengali={selectedTranslations.includes('bn')}
        defaultTajweedEnabled={tajweedEnabled}
        defaultSelectedTranslations={selectedTranslations}
        translationOrder={translationOrder}
        theme={theme}
        verifiedCouponCode={verifiedPdfCoupon}
        onConsumeCoupon={(code) => {
          markPdfCouponUsed(code);
        }}
        onSuccessNotice={(msg) => {
          setNotice(msg);
          setTimeout(() => setNotice(null), 4000);
        }}
      />

      <MobileIndexView
        open={sidebarOpen}
        onClose={() => {
          setIndexOpenedByBack(false);
          setSidebarOpen(false);
        }}
        activeTab={sidebarTab}
        onChangeTab={setSidebarTab}
        surahs={surahs}
        currentSurahId={currentSurahId}
        currentAyahNumber={currentAyahNumber}
        activeView={activeView}
        lastReadAyahs={lastReadAyahs}
        favoriteAyahs={favoriteAyahs}
        onUpdateFavoriteAyahs={setFavoriteAyahs}
        bookmarks={bookmarks}
        onRemoveBookmark={handleRemoveBookmark}
        onSelectSurah={handleSelectSurah}
        theme={theme}
        onScrollVisibilityChange={setHeaderVisible}
        bottomNavVisible={
          headerVisible || mobileSettingsOpen || audioModalOpen || autoScroll.isOpen
        }
        openedByBack={indexOpenedByBack}
      />

      <MobileBottomNav
        theme={theme}
        visible={headerVisible || mobileSettingsOpen || audioModalOpen}
        indexActive={sidebarOpen}
        audioActive={audioModalOpen || audio.isPlaying}
        settingsActive={mobileSettingsOpen}
        autoScrollOpen={autoScroll.isOpen}
        autoScrollPlaying={autoScroll.isPlaying}
        autoScrollSpeed={autoScroll.speedLevel}
        autoScrollRemainingSeconds={autoScroll.remainingSeconds}
        onOpenIndex={() => {
          setMobileSettingsOpen(false);
          setHeaderVisible(true);
          setIndexOpenedByBack(false);
          if (sidebarOpen && sidebarTab === 'surahs') {
            setSidebarOpen(false);
          } else {
            setSidebarTab('surahs');
            setSidebarOpen(true);
          }
        }}
        onStartAutoScroll={() => {
          setMobileSettingsOpen(false);
          if (window.innerWidth < 1024) {
            setSidebarOpen(false);
          }
          autoScroll.startAutoScroll();
        }}
        onOpenAudioController={() => {
          setMobileSettingsOpen(false);
          if (window.innerWidth < 1024) {
            setSidebarOpen(false);
          }
          if (currentSurah) {
            setAudioModalOpen(true);
          }
        }}
        onOpenSettings={() => {
          if (window.innerWidth < 1024) {
            setSidebarOpen(false);
          }
          setMobileSettingsOpen(true);
        }}
        onToggleAutoScrollPlayPause={autoScroll.togglePlayPause}
        onAutoScrollStepBack={autoScroll.stepBackUp}
        onAutoScrollDecreaseSpeed={autoScroll.decreaseSpeed}
        onAutoScrollIncreaseSpeed={autoScroll.increaseSpeed}
        onCloseAutoScroll={autoScroll.closeAutoScroll}
      />

      <MobileSettingsDrawer
        open={mobileSettingsOpen}
        onClose={() => setMobileSettingsOpen(false)}
        theme={theme}
        onChangeTheme={handleChangeTheme}
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        arabicFontSize={arabicFontSize}
        onChangeArabicFontSize={setArabicFontSize}
        showArabic={showArabic}
        onToggleArabic={() => setShowArabic((prev) => !prev)}
        tajweedEnabled={tajweedEnabled}
        onToggleTajweed={() => setTajweedEnabled((prev) => !prev)}
        showHarakat={showHarakat}
        onToggleHarakat={() => setShowHarakat((prev) => !prev)}
        selectedTranslations={selectedTranslations}
        translationOrder={translationOrder}
        onToggleTranslationLanguage={handleToggleTranslationLanguage}
        onReorderTranslations={handleReorderTranslations}
        readingLayout={readingLayout}
        onChangeLayout={setReadingLayout}
        reciterId={audio.config.reciterId}
        onChangeReciter={audio.changeReciter}
        arabicFont={arabicFont}
        onChangeArabicFont={setArabicFont}
        appLanguage={appLanguage}
        onChangeAppLanguage={handleChangeAppLanguage}
        tafsirLanguage={ayahTafsirLanguage}
        onChangeTafsirLanguage={handleChangeAyahTafsirLanguage}
        bookmarkCount={bookmarks.length}
        onOpenBookmarks={() => {
          setMobileSettingsOpen(false);
          setSidebarTab('bookmarks');
          setSidebarOpen(true);
        }}
        onOpenPdfModal={() => {
          setMobileSettingsOpen(false);
          setVerifiedPdfCoupon(null);
          setPdfModalOpen(false);
          setPdfCouponModalOpen(true);
        }}
        canDownload={!loading && surahs.length > 0}
      />

      <ExitConfirmModal
        open={exitConfirmOpen}
        theme={theme}
        onStay={handleStayInApp}
        onConfirmExit={handleConfirmExit}
      />
      </div>
    </AppLanguageProvider>
  );
}
