import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  List,
  Pause,
  Play,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import {
  BISMILLAH_AYAH,
  type AudioPlayMode,
  type AudioTarget,
} from '../types/audio';
import {
  DEFAULT_ARABIC_FONT_ID,
  formatArabicTextForFont,
  type ArabicFontId,
  type ArabicVersePart,
  type ArabicWordTarget,
  type BookmarkItem,
  type MergedAyah,
  type MergedSurah,
  type ReadingLayout,
  type TafsirLanguage,
  type ThemeMode,
  type TranslationLanguage,
} from '../types/quran';
import { tokenizeArabicAyah } from '../utils/arabicWords';
import {
  analyzeArabicTajweed,
  type TajweedAnalysisResult,
} from '../utils/tajweed';
import {
  getLastAudioNavScrollAt,
  scrollElementStartIntoReadingZone,
} from '../utils/audioScroll';
import {
  formatAyahRangeByLang,
  getCachedMukhtasarMap,
  loadMukhtasarMap,
  resolveMukhtasarFromMap,
  type RawMukhtasarMap,
} from '../utils/mukhtasarTafsir';
import {
  ensureQcfV4PageFontLoaded,
  getCachedQcfV4Surah,
  getQcfV4FontFamily,
  getQcfV4PaletteName,
  isQcfV4PageFontLoaded,
  loadQcfV4Surah,
  mapLocalWordIndexToQcf,
  mapQcfWordIndexToLocal,
  preloadQcfV4Pages,
  QCF_V4_BISMILLAH_WORDS,
  type QcfV4Ayah,
  type QcfV4PaletteMode,
  type QcfV4SurahMap,
} from '../utils/qcfV4Font';
import {
  formatDigitsByLang,
  toBengaliDigits,
  toEnglishDigits,
} from '../utils/quranMerge';
import { getTafsirLanguageLabel } from '../utils/i18n';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import { ArabicGrammarModal } from './ArabicGrammarModal';
import { ArabicTafsirText } from './ArabicTafsirText';
import { AyahMeaningModal, type AyahMeaningTarget } from './AyahMeaningModal';
import { RevelationIcon } from './RevelationIcon';
import { TajweedSegments } from './TajweedArabicText';
import { TranslationModeToggle } from './TranslationModeToggle';

interface BookPageProps {
  surah: MergedSurah;
  totalSurahs: number;
  sidebarOpen?: boolean;
  readingLayout: ReadingLayout;
  fontSize: number;
  arabicFontSize: number;
  arabicFont?: ArabicFontId;
  showArabic: boolean;
  tajweedEnabled: boolean;
  showHarakat?: boolean;
  selectedTranslations: TranslationLanguage[];
  translationOrder: TranslationLanguage[];
  tafsirLanguage: TafsirLanguage;
  theme: ThemeMode;
  bookmarks: BookmarkItem[];
  highlightedAyah: number | null;
  ayahJumpSeq?: number;
  audioMode: AudioPlayMode;
  activeAudioTarget: AudioTarget | null;
  activeAudioWordIndex: number | null;
  scrollWhilePlaying: boolean;
  isAudioPlaying: boolean;
  onPlaySingleAyah: (surahId: number, ayahNumber: number, showMiniPlayer?: boolean) => void;
  onToggleAyahPlayPause: (surahId: number, ayahNumbers: number[]) => void;
  onPlayFullSurah: (surah: MergedSurah) => void;
  onToggleGlobalAudio: () => void;
  onOpenAudioController: () => void;
  onToggleBookmark: (surah: MergedSurah, ayahNumber: number, displayNumber: string, text: string) => void;
  onNavigateSurah: (surahId: number) => void;
  onGoIndex: () => void;
  onEnableArabic: () => void;
  onEnableTranslation: () => void;
  onSetTranslationsVisible?: (visible: boolean) => void;
  grammarTarget: ArabicWordTarget | null;
  onSelectGrammarTarget: (target: ArabicWordTarget) => void;
  onCloseGrammarTarget: () => void;
  meaningDeepLink?: { surahId: number; ayahNumber: number } | null;
  onConsumeMeaningDeepLink?: () => void;
  onCloseMeaningDeepLink?: () => void;
}

interface InlineRemoteTranslationItem {
  labelNumber: string;
  text: string;
}

function buildRemoteMapForSurah(
  surah: MergedSurah,
  lang: 'en' | 'ar' | 'zh',
  map: RawMukhtasarMap | null
): Map<number, InlineRemoteTranslationItem[] | null> {
  const out = new Map<number, InlineRemoteTranslationItem[] | null>();
  if (!map) return out;

  const seenResolvedKeys = new Set<string>();
  for (const ayah of surah.ayahs) {
    const partNumbers = ayah.arabicParts?.map((p) => p.ayah) ?? [ayah.ayah];
    const items: InlineRemoteTranslationItem[] = [];

    for (const partNum of partNumbers) {
      const res = resolveMukhtasarFromMap(map, lang, surah.id, partNum);
      if (!res || seenResolvedKeys.has(res.resolvedKey)) continue;
      seenResolvedKeys.add(res.resolvedKey);
      items.push({
        labelNumber: formatAyahRangeByLang(partNum, res.ayahKeys, lang),
        text: res.text,
      });
    }

    out.set(ayah.ayah, items.length > 0 ? items : null);
  }

  return out;
}

export const BookPage: React.FC<BookPageProps> = ({
  surah,
  totalSurahs,
  sidebarOpen = false,
  readingLayout,
  fontSize,
  arabicFontSize,
  arabicFont = DEFAULT_ARABIC_FONT_ID,
  showArabic,
  tajweedEnabled,
  showHarakat = true,
  selectedTranslations,
  translationOrder,
  tafsirLanguage,
  theme,
  bookmarks,
  highlightedAyah,
  ayahJumpSeq = 0,
  audioMode,
  activeAudioTarget,
  activeAudioWordIndex,
  scrollWhilePlaying,
  isAudioPlaying,
  onPlaySingleAyah,
  onToggleAyahPlayPause: _onToggleAyahPlayPause,
  onPlayFullSurah,
  onToggleGlobalAudio,
  onOpenAudioController,
  onToggleBookmark,
  onNavigateSurah,
  onGoIndex,
  onEnableArabic,
  onEnableTranslation,
  onSetTranslationsVisible,
  grammarTarget,
  onSelectGrammarTarget,
  onCloseGrammarTarget,
  meaningDeepLink,
  onConsumeMeaningDeepLink,
  onCloseMeaningDeepLink,
}) => {
  const {
    lang: uiLang,
    isRtl,
    uiFontClass,
    copy,
    n,
    surahName: getLocSurahName,
    surahMeaning: getLocSurahMeaning,
    revelationLabel,
  } = useAppLanguage();
  const [copiedAyah, setCopiedAyah] = useState<number | null>(null);
  const [meaningModalTarget, setMeaningModalTarget] =
    useState<AyahMeaningTarget | null>(null);

  useEffect(() => {
    if (!meaningDeepLink || meaningDeepLink.surahId !== surah.id) return;
    const matchedAyah = surah.ayahs.find(
      (a) =>
        a.ayah === meaningDeepLink.ayahNumber ||
        a.arabicParts?.some((p) => p.ayah === meaningDeepLink.ayahNumber)
    );
    if (matchedAyah) {
      const matchedPart =
        matchedAyah.arabicParts?.find(
          (p) => p.ayah === meaningDeepLink.ayahNumber
        ) ?? matchedAyah.arabicParts?.[0];
      setMeaningModalTarget({
        ayah: matchedAyah,
        partAyah: matchedPart?.ayah ?? matchedAyah.ayah,
      });
    }
    onConsumeMeaningDeepLink?.();
  }, [meaningDeepLink, surah, onConsumeMeaningDeepLink]);
  const [showMeaningHint, setShowMeaningHint] = useState<boolean>(true);
  const [showGrammarHint, setShowGrammarHint] = useState<boolean>(true);
  const [remoteMaps, setRemoteMaps] = useState<{
    en: RawMukhtasarMap | null;
    ar: RawMukhtasarMap | null;
    zh: RawMukhtasarMap | null;
  }>(() => ({
    en: getCachedMukhtasarMap('en'),
    ar: getCachedMukhtasarMap('ar'),
    zh: getCachedMukhtasarMap('zh'),
  }));
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [remoteRetrySeq, setRemoteRetrySeq] = useState(0);
  const [qcfSurahMap, setQcfSurahMap] = useState<QcfV4SurahMap | null>(() =>
    arabicFont === 'madina' && showArabic ? getCachedQcfV4Surah(surah.id) : null
  );
  const [qcfLoadedTick, setQcfLoadedTick] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastAudioScrollRef = useRef<{ time: number; ayahKey: string }>({
    time: 0,
    ayahKey: '',
  });
  const lastAyahJumpRef = useRef<{
    surahId: number;
    ayah: number;
    at: number;
    userMoved: boolean;
  } | null>(null);
  const onPlaySingleAyahRef = useRef(onPlaySingleAyah);
  onPlaySingleAyahRef.current = onPlaySingleAyah;
  const onSelectGrammarTargetRef = useRef(onSelectGrammarTarget);
  onSelectGrammarTargetRef.current = onSelectGrammarTarget;

  const handlePlayPart = useCallback((surahId: number, partAyah: number) => {
    onPlaySingleAyahRef.current(surahId, partAyah, true);
  }, []);

  const dismissGrammarHint = useCallback(() => {
    setShowGrammarHint(false);
  }, []);

  const handleSelectGrammarWord = useCallback(
    (
      surahId: number,
      surahSerialBn: string,
      surahName: string,
      part: ArabicVersePart,
      wordIndex: number,
      word: string
    ) => {
      dismissGrammarHint();
      onSelectGrammarTargetRef.current({
        surahId,
        surahSerialBn,
        surahName,
        ayahNumber: part.ayah,
        ayahNumberAr: part.ayahAr,
        wordIndex,
        word,
        fullAyahText: part.text,
      });
    },
    [dismissGrammarHint]
  );

  const dismissMeaningHint = useCallback(() => {
    setShowMeaningHint(false);
  }, []);

  const isGrammarModeActive = showArabic && readingLayout === 'book';
  const activeGrammarHint = showGrammarHint && isGrammarModeActive;
  const activeMeaningHint = showMeaningHint && showArabic && !activeGrammarHint;

  useEffect(() => {
    if (!activeMeaningHint) return;
    const timer = window.setTimeout(() => {
      setShowMeaningHint(false);
    }, 8500);
    return () => window.clearTimeout(timer);
  }, [activeMeaningHint]);

  useEffect(() => {
    if (!activeGrammarHint) return;
    const timer = window.setTimeout(() => {
      setShowGrammarHint(false);
    }, 8500);
    return () => window.clearTimeout(timer);
  }, [activeGrammarHint]);

  const handleOpenMeaningModal = useCallback(
    (ayah: MergedAyah, partAyah: number) => {
      dismissMeaningHint();
      setMeaningModalTarget({ ayah, partAyah });
    },
    [dismissMeaningHint]
  );

  const showBn = selectedTranslations.includes('bn');
  const showEn = selectedTranslations.includes('en');
  const showAr = selectedTranslations.includes('ar');
  const showZh = selectedTranslations.includes('zh');
  const showTranslation = selectedTranslations.length > 0;
  const orderedTranslations = useMemo(
    () => translationOrder.filter((lang) => selectedTranslations.includes(lang)),
    [translationOrder, selectedTranslations]
  );

  const tajweedByPartAyah = useMemo(() => {
    const map = new Map<number, TajweedAnalysisResult>();
    if (!tajweedEnabled || !showArabic) return map;
    for (const ayah of surah.ayahs) {
      if (!ayah.arabicParts) continue;
      for (const part of ayah.arabicParts) {
        map.set(part.ayah, analyzeArabicTajweed(part.text));
      }
    }
    return map;
  }, [surah, tajweedEnabled, showArabic]);

  const bismillahTajweed = useMemo(
    () =>
      tajweedEnabled && showArabic && surah.hasBismillah
        ? analyzeArabicTajweed('بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ')
        : null,
    [tajweedEnabled, showArabic, surah.hasBismillah]
  );

  const tafsirLabel = getTafsirLanguageLabel(tafsirLanguage, uiLang);

  const prevSurahIdRef = useRef(surah.id);
  useEffect(() => {
    if (prevSurahIdRef.current !== surah.id) {
      prevSurahIdRef.current = surah.id;
      setMeaningModalTarget(null);
      onCloseMeaningDeepLink?.();
    }
  }, [surah.id, onCloseMeaningDeepLink]);

  useEffect(() => {
    if (arabicFont !== 'madina' || !showArabic) {
      setQcfSurahMap(null);
      return;
    }

    const signal = { cancelled: false };

    if (surah.hasBismillah && !isQcfV4PageFontLoaded(1)) {
      void ensureQcfV4PageFontLoaded(1).then((ok) => {
        if (ok && !signal.cancelled) {
          setQcfLoadedTick((t) => t + 1);
        }
      });
    }

    const applySurahMap = (map: QcfV4SurahMap) => {
      if (signal.cancelled) return;
      setQcfSurahMap(map);
      const pageSet = new Set<number>();
      map.forEach((ayahData) => {
        for (const pg of ayahData.pages) {
          pageSet.add(pg);
        }
      });
      const pendingPages = Array.from(pageSet).filter(
        (pg) => !isQcfV4PageFontLoaded(pg)
      );
      if (pendingPages.length === 0) {
        setQcfLoadedTick((t) => t + 1);
        return;
      }
      void preloadQcfV4Pages(
        pendingPages,
        () => {
          if (!signal.cancelled) {
            setQcfLoadedTick((t) => t + 1);
          }
        },
        signal
      );
    };

    const cached = getCachedQcfV4Surah(surah.id);
    if (cached) {
      applySurahMap(cached);
    } else {
      setQcfSurahMap(null);
      void loadQcfV4Surah(surah.id).then((map) => {
        if (map && !signal.cancelled) {
          applySurahMap(map);
        }
      });
    }

    return () => {
      signal.cancelled = true;
    };
  }, [arabicFont, showArabic, surah.id, surah.hasBismillah]);

  const qcfBismillahReady = useMemo(
    () =>
      arabicFont === 'madina' &&
      showArabic &&
      surah.hasBismillah &&
      qcfLoadedTick >= 0 &&
      isQcfV4PageFontLoaded(1),
    [arabicFont, showArabic, surah.hasBismillah, qcfLoadedTick]
  );

  useEffect(() => {
    const needed: Array<'en' | 'ar' | 'zh'> = [];
    if (showEn && !getCachedMukhtasarMap('en')) needed.push('en');
    if (showAr && !getCachedMukhtasarMap('ar')) needed.push('ar');
    if ((showZh || uiLang === 'zh') && !getCachedMukhtasarMap('zh')) {
      needed.push('zh');
    }

    setRemoteMaps({
      en: showEn ? getCachedMukhtasarMap('en') : null,
      ar: showAr ? getCachedMukhtasarMap('ar') : null,
      zh: showZh ? getCachedMukhtasarMap('zh') : null,
    });

    if (needed.length === 0) {
      setRemoteLoading(false);
      setRemoteError(null);
      return;
    }

    let cancelled = false;
    setRemoteLoading(true);
    setRemoteError(null);

    Promise.all(needed.map((tLang) => loadMukhtasarMap(tLang, uiLang)))
      .then(() => {
        if (cancelled) return;
        setRemoteMaps({
          en: showEn ? getCachedMukhtasarMap('en') : null,
          ar: showAr ? getCachedMukhtasarMap('ar') : null,
          zh: showZh ? getCachedMukhtasarMap('zh') : null,
        });
        setRemoteError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setRemoteError(
          err instanceof Error ? err.message : copy.languageLoadError
        );
      })
      .finally(() => {
        if (!cancelled) {
          setRemoteLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [showEn, showAr, showZh, remoteRetrySeq, uiLang, copy.languageLoadError]);

  const enItemsByAyah = useMemo<Map<number, InlineRemoteTranslationItem[] | null>>(
    () =>
      showEn
        ? buildRemoteMapForSurah(surah, 'en', remoteMaps.en)
        : new Map<number, InlineRemoteTranslationItem[] | null>(),
    [surah, showEn, remoteMaps.en]
  );

  const arItemsByAyah = useMemo<Map<number, InlineRemoteTranslationItem[] | null>>(
    () =>
      showAr
        ? buildRemoteMapForSurah(surah, 'ar', remoteMaps.ar)
        : new Map<number, InlineRemoteTranslationItem[] | null>(),
    [surah, showAr, remoteMaps.ar]
  );

  const zhItemsByAyah = useMemo<Map<number, InlineRemoteTranslationItem[] | null>>(
    () =>
      showZh
        ? buildRemoteMapForSurah(surah, 'zh', remoteMaps.zh)
        : new Map<number, InlineRemoteTranslationItem[] | null>(),
    [surah, showZh, remoteMaps.zh]
  );

  useEffect(() => {
    if (highlightedAyah == null) return;

    const jumpState = {
      surahId: surah.id,
      ayah: highlightedAyah,
      at: Date.now(),
      userMoved: false,
    };
    lastAyahJumpRef.current = jumpState;

    let cancelled = false;
    let rafId = 0;
    let attempt = 0;
    const timers: number[] = [];

    const markUserMoved = () => {
      jumpState.userMoved = true;
    };

    window.addEventListener('touchstart', markUserMoved, { passive: true });
    window.addEventListener('wheel', markUserMoved, { passive: true });

    const alignToAyah = (allowSmooth: boolean) => {
      if (cancelled || jumpState.userMoved) return;
      const el = document.getElementById(`ayah-${surah.id}-${highlightedAyah}`);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const distance = Math.abs(rect.top - window.innerHeight * 0.28);
      const useAuto = !allowSmooth || distance > window.innerHeight * 1.2;
      scrollElementStartIntoReadingZone(el, {
        topClearance: 102,
        bottomClearance: 116,
        preferredRatio: 0.28,
        behavior: useAuto ? 'auto' : 'smooth',
      });
    };

    const tryScrollWhenUnlocked = () => {
      if (cancelled || jumpState.userMoved) return;
      const root = document.documentElement;
      const locked =
        root.hasAttribute('data-scroll-locked') ||
        root.hasAttribute('data-scroll-restoring');
      if (locked && attempt < 24) {
        attempt += 1;
        rafId = window.requestAnimationFrame(tryScrollWhenUnlocked);
        return;
      }

      alignToAyah(true);
      timers.push(window.setTimeout(() => alignToAyah(false), 180));
      timers.push(window.setTimeout(() => alignToAyah(false), 480));
    };

    rafId = window.requestAnimationFrame(tryScrollWhenUnlocked);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('touchstart', markUserMoved);
      window.removeEventListener('wheel', markUserMoved);
    };
  }, [surah.id, highlightedAyah, ayahJumpSeq]);

  useEffect(() => {
    const jump = lastAyahJumpRef.current;
    if (
      !jump ||
      jump.userMoved ||
      jump.surahId !== surah.id ||
      highlightedAyah == null ||
      jump.ayah !== highlightedAyah ||
      Date.now() - jump.at > 2000
    ) {
      return;
    }
    const root = document.documentElement;
    if (
      root.hasAttribute('data-scroll-locked') ||
      root.hasAttribute('data-scroll-restoring')
    ) {
      return;
    }
    const el = document.getElementById(`ayah-${surah.id}-${highlightedAyah}`);
    if (!el) return;
    scrollElementStartIntoReadingZone(el, {
      topClearance: 102,
      bottomClearance: 116,
      preferredRatio: 0.28,
      behavior: 'auto',
    });
  }, [qcfLoadedTick, remoteMaps, surah.id, highlightedAyah]);

  useEffect(() => {
    if (
      !scrollWhilePlaying ||
      !isAudioPlaying ||
      activeAudioWordIndex == null ||
      activeAudioTarget?.surahId !== surah.id
    ) {
      return;
    }
    const now = Date.now();
    // Avoid fighting an ongoing ayah-level navigation scroll animation.
    if (now - getLastAudioNavScrollAt() < 950) {
      return;
    }
    const ayahKey = `${surah.id}:${activeAudioTarget.ayah}`;
    const isSameAyah = lastAudioScrollRef.current.ayahKey === ayahKey;
    if (isSameAyah && now - lastAudioScrollRef.current.time < 750) {
      return;
    }

    const el = document.querySelector<HTMLElement>('[data-audio-word="active"]');
    if (!el) return;
    if (
      scrollElementStartIntoReadingZone(el, {
        topClearance: audioMode === 'range' ? 32 : 102,
        bottomClearance: audioMode === 'range' ? 96 : 116,
        preferredRatio: 0.28,
      })
    ) {
      lastAudioScrollRef.current = { time: now, ayahKey };
    }
  }, [
    scrollWhilePlaying,
    isAudioPlaying,
    audioMode,
    activeAudioWordIndex,
    activeAudioTarget?.surahId,
    activeAudioTarget?.ayah,
    surah.id,
  ]);

  const handleCopyAyah = async (ayah: MergedAyah) => {
    const parts: string[] = [];
    if (showArabic && ayah.arabicText) {
      parts.push(ayah.arabicText);
    }
    for (const lang of orderedTranslations) {
      if (lang === 'bn' && ayah.text) {
        parts.push(ayah.text);
      } else if (lang === 'en') {
        const enItems = enItemsByAyah.get(ayah.ayah);
        if (enItems && enItems.length > 0) {
          parts.push(enItems.map((item) => item.text).join('\n'));
        }
      } else if (lang === 'ar') {
        const arItems = arItemsByAyah.get(ayah.ayah);
        if (arItems && arItems.length > 0) {
          parts.push(arItems.map((item) => item.text).join('\n'));
        }
      } else if (lang === 'zh') {
        const zhItems = zhItemsByAyah.get(ayah.ayah);
        if (zhItems && zhItems.length > 0) {
          parts.push(zhItems.map((item) => item.text).join('\n'));
        }
      }
    }
    if (parts.length === 0) {
      parts.push(ayah.text || ayah.arabicText || '');
    }
    const ayahDisp = formatDigitsByLang(
      toEnglishDigits(ayah.displayNumber),
      uiLang
    );
    const formatted = `${parts.join('\n')}\n— ${copy.copyCitationSurahWord} ${getLocSurahName(surah)} (${n(surah.id)}:${ayahDisp})`;
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(formatted);
        copied = true;
      }
    } catch {
      // Fallback below
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = formatted;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedAyah(ayah.ayah);
      setTimeout(() => setCopiedAyah(null), 1600);
    }
  };

  const pageSurface =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#E2D8C5] text-[#1C1917] shadow-[0_22px_55px_-20px_rgba(45,34,18,0.16)]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-950 shadow-[0_18px_45px_-20px_rgba(0,0,0,0.08)]'
        : 'bg-[#181614] border-[#2D2823] text-[#EAE4D7] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)]';

  const borderClass =
    theme === 'paper'
      ? 'border-[#E2D8C5]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2D2823]';

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const goldClass =
    theme === 'dark' ? 'text-[#D4A853]' : 'text-[#855E22]';

  const accentClass =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const highlightBg =
    theme === 'paper'
      ? 'bg-[#F5EAD0]/75'
      : theme === 'white'
        ? 'bg-amber-50'
        : 'bg-[#292318]';

  const btnBorder =
    theme === 'paper'
      ? 'border-[#DFD5C3] hover:bg-[#EFE8D8]'
      : theme === 'white'
        ? 'border-neutral-200 hover:bg-neutral-100'
        : 'border-[#2D2823] hover:bg-[#24201C]';

  const medallionClass =
    theme === 'dark'
      ? 'bg-white/[0.07] border-white/15 text-[#EAE4D7] shadow-[0_1px_3px_rgba(0,0,0,0.3)]'
      : 'bg-neutral-100/90 border-neutral-300/90 text-[#141210] shadow-[0_1px_3px_rgba(0,0,0,0.08)]';

  const progressPct = Math.round((surah.id / totalSurahs) * 100);
  const arabicOnlyBookFlow =
    showArabic && !showTranslation && readingLayout === 'book';
  const arabicOnlyTilawatFlow =
    showArabic && !showTranslation && readingLayout === 'verse';
  const arabicOnlyPlainFlow =
    showArabic && !showTranslation && readingLayout === 'read';
  const isThisSurahRangeActive =
    audioMode === 'range' && activeAudioTarget?.surahId === surah.id;
  const isBismillahAudioActive =
    activeAudioTarget?.surahId === surah.id &&
    activeAudioTarget.ayah === BISMILLAH_AYAH;

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (grammarTarget || meaningModalTarget || e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || grammarTarget || meaningModalTarget || e.changedTouches.length !== 1) {
      return;
    }
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const elapsed = Date.now() - start.time;

    if (elapsed > 650) return;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return;

    if (isRtl) {
      if (dx > 70 && surah.id < totalSurahs) {
        onNavigateSurah(surah.id + 1);
      } else if (dx < -70 && surah.id > 1) {
        onNavigateSurah(surah.id - 1);
      }
    } else if (dx < -70 && surah.id < totalSurahs) {
      onNavigateSurah(surah.id + 1);
    } else if (dx > 70 && surah.id > 1) {
      onNavigateSurah(surah.id - 1);
    }
  };

  const audioAyahShadowClass =
    arabicFont === 'madina'
      ? theme === 'paper'
        ? 'madina-band madina-audio-paper'
        : theme === 'white'
          ? 'madina-band madina-audio-white'
          : 'madina-band madina-audio-dark'
      : theme === 'paper'
        ? 'bg-[#EAF2EC]/85'
        : theme === 'white'
          ? 'bg-emerald-50/85'
          : 'bg-emerald-950/35';

  const madinaJumpHighlightClass =
    theme === 'paper'
      ? 'madina-band madina-jump-paper'
      : theme === 'white'
        ? 'madina-band madina-jump-white'
        : 'madina-band madina-jump-dark';

  const audioWordHighlightClass =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#357A4A]';

  return (
    <article
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative mx-auto w-full overflow-hidden rounded border transition-colors ${
        sidebarOpen ? 'max-w-[960px] lg:max-w-none' : 'max-w-none'
      } ${pageSurface}`}
    >
      {/* Thin Surah Progress Strip */}
      <div
        className={`h-[2px] w-full ${
          theme === 'dark' ? 'bg-[#26221D]' : 'bg-black/5'
        }`}
      >
        <div
          className={`h-full transition-all duration-300 ${
            theme === 'dark' ? 'bg-emerald-500' : 'bg-[#14532D]'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="px-5 py-7 sm:px-10 sm:py-10 lg:px-14">
        {/* Book Running Header */}
        <div
          className={`${uiFontClass} flex items-center justify-between border-b pb-3 text-sm print:text-black ${borderClass} ${
            theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
          }`}
        >
          <span>{copy.surahIndexOfTotal(surah.id, totalSurahs)}</span>
          <span className="inline-flex items-center gap-1.5">
            <RevelationIcon type={surah.revelationType} theme={theme} />
            <span>
              {revelationLabel(surah.revelationType)} ·{' '}
              {copy.ayahsCountLabel(surah.ayahCount)}
            </span>
          </span>
        </div>

        {/* Ornamental Surah Header Plate */}
        <header
          className={`relative my-7 border-y py-6 text-center ${borderClass}`}
        >
          {/* Minimalist SVG geometric corner accents */}
          <svg
            aria-hidden="true"
            className={`mx-auto mb-3 h-4 w-24 opacity-75 print:text-black ${
              theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
            }`}
            viewBox="0 0 120 18"
            fill="none"
          >
            <path
              d="M2 9H44M76 9H118M60 2L67 9L60 16L53 9L60 2Z"
              stroke="currentColor"
              strokeWidth="1.2"
            />
          </svg>

          <div
            className={`${uiFontClass} text-base font-bold tracking-wide print:text-black ${
              theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
            }`}
          >
            {copy.surahBannerHeading(surah.id)}
          </div>
          <h1
            className={`${uiFontClass} mt-1.5 text-3xl font-bold tracking-tight sm:text-4xl`}
          >
            {getLocSurahName(surah)}
          </h1>
          <p
            className={`${uiFontClass} mt-2 flex flex-wrap items-center justify-center gap-1.5 text-sm sm:text-base print:text-black ${
              theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
            }`}
          >
            <span>{copy.meaningPrefix(getLocSurahMeaning(surah))} ·</span>
            <span className="inline-flex items-center gap-1">
              <RevelationIcon type={surah.revelationType} theme={theme} />
              <span>{revelationLabel(surah.revelationType)}</span>
            </span>
            <span>· {copy.ayahsCountLabel(surah.ayahCount)}</span>
          </p>

          {/* Surah Audio Controls */}
          <div className="no-print mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (isThisSurahRangeActive) {
                  onToggleGlobalAudio();
                } else {
                  onPlayFullSurah(surah);
                }
              }}
              aria-label={
                isThisSurahRangeActive
                  ? isAudioPlaying
                    ? copy.pauseRecitation
                    : copy.resumeRecitation
                  : copy.listenFullSurah
              }
              title={
                isThisSurahRangeActive
                  ? isAudioPlaying
                    ? copy.pauseRecitation
                    : copy.resumeRecitation
                  : copy.listenFullSurah
              }
              aria-pressed={isThisSurahRangeActive && isAudioPlaying}
              className={`${uiFontClass} inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                isThisSurahRangeActive && isAudioPlaying
                  ? theme === 'dark'
                    ? 'bg-emerald-600 text-white ring-2 ring-emerald-400/45 hover:bg-emerald-500'
                    : 'bg-[#14532D] text-white ring-2 ring-[#1F6B3B]/35 hover:bg-[#16532D]'
                  : theme === 'dark'
                    ? 'bg-emerald-700 text-white hover:bg-emerald-600'
                    : 'bg-[#1F6B3B] text-white hover:bg-[#16532D]'
              }`}
            >
              {isThisSurahRangeActive ? (
                isAudioPlaying ? (
                  <Pause className="h-3.5 w-3.5 shrink-0 fill-current" />
                ) : (
                  <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
                )
              ) : (
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="inline-grid items-center justify-items-center">
                <span
                  aria-hidden={isThisSurahRangeActive && isAudioPlaying}
                  className={`col-start-1 row-start-1 ${
                    isThisSurahRangeActive && isAudioPlaying ? 'invisible' : ''
                  }`}
                >
                  {copy.listenFullSurah}
                </span>
                <span
                  aria-hidden={!(isThisSurahRangeActive && isAudioPlaying)}
                  className={`col-start-1 row-start-1 ${
                    !(isThisSurahRangeActive && isAudioPlaying) ? 'invisible' : ''
                  }`}
                >
                  {copy.pauseRecitation}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenAudioController}
              aria-label={copy.audioSettingsAria}
              className={`${uiFontClass} inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${btnBorder}`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{copy.audioSettingsTitle}</span>
            </button>

            {onSetTranslationsVisible && (
              <TranslationModeToggle
                translationsVisible={showTranslation}
                theme={theme}
                onSetTranslationsVisible={onSetTranslationsVisible}
                rounded="full"
                showLabels
                className="inline-flex"
              />
            )}
          </div>
        </header>

        {/* Bismillah header for Surahs 2..114 (excluding Surah 9) when Arabic is enabled */}
        {showArabic && surah.hasBismillah && (
          <div className="mb-5 flex items-center justify-center gap-3 print:text-black">
            <span
              aria-hidden="true"
              className={`h-px max-w-[84px] flex-1 ${
                theme === 'paper'
                  ? 'bg-gradient-to-r from-transparent to-[#C9B794]'
                  : theme === 'white'
                    ? 'bg-gradient-to-r from-transparent to-neutral-300'
                    : 'bg-gradient-to-r from-transparent to-[#544632]'
              }`}
            />
            <div
              dir="rtl"
              lang="ar"
              data-audio-ayah={`${surah.id}:${BISMILLAH_AYAH}`}
              className={`font-qpc-nastaleeq quran-text shrink-0 rounded-lg border px-5 py-0.5 text-center text-[22px] leading-[1.85] transition-colors sm:text-[25px] print:border-neutral-400 print:bg-transparent print:text-black ${
                isBismillahAudioActive
                  ? theme === 'paper'
                    ? 'border-[#1F6B3B]/60 bg-[#E6EFE5] text-[#14532D] ring-1 ring-[#1F6B3B]/25'
                    : theme === 'white'
                      ? 'border-[#1F6B3B]/55 bg-[#ECF5EE] text-[#14532D] ring-1 ring-[#1F6B3B]/20'
                      : 'border-emerald-500/60 bg-emerald-950/55 text-emerald-200 ring-1 ring-emerald-500/30'
                  : theme === 'paper'
                    ? 'border-[#DFD2BA] bg-[#F4ECDC]/75 text-[#5C3F15]'
                    : theme === 'white'
                      ? 'border-neutral-200 bg-neutral-50 text-neutral-800'
                      : 'border-[#383026] bg-[#211D18] text-[#DEC48C]'
              }`}
            >
              {showHarakat && qcfBismillahReady ? (
                <span
                  style={
                    {
                      fontFamily: `'${getQcfV4FontFamily(1)}', var(--font-quran-active)`,
                      fontPalette: getQcfV4PaletteName(
                        1,
                        tajweedEnabled
                          ? theme === 'dark'
                            ? 'tajweed-dark'
                            : 'tajweed-light'
                          : theme === 'dark'
                            ? 'plain-dark'
                            : 'plain-light'
                      ),
                    } as React.CSSProperties
                  }
                >
                  {QCF_V4_BISMILLAH_WORDS.map((w, idx) => (
                    <React.Fragment key={idx}>
                      {idx > 0 ? ' ' : ''}
                      {w.code}
                    </React.Fragment>
                  ))}
                </span>
              ) : bismillahTajweed ? (
                <TajweedSegments
                  segments={bismillahTajweed.segments}
                  theme={theme}
                  arabicFont={arabicFont}
                  showHarakat={showHarakat}
                />
              ) : (
                formatArabicTextForFont(
                  'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ',
                  arabicFont,
                  showHarakat
                )
              )}
            </div>
            <span
              aria-hidden="true"
              className={`h-px max-w-[84px] flex-1 ${
                theme === 'paper'
                  ? 'bg-gradient-to-l from-transparent to-[#C9B794]'
                  : theme === 'white'
                    ? 'bg-gradient-to-l from-transparent to-neutral-300'
                    : 'bg-gradient-to-l from-transparent to-[#544632]'
              }`}
            />
          </div>
        )}

        {/* Both languages hidden notice */}
        {!showArabic && !showTranslation ? (
          <div
            className={`${uiFontClass} my-10 rounded-md border p-6 text-center ${borderClass}`}
          >
            <p className="text-base font-medium">
              {copy.bothHiddenMessage}
            </p>
            <p className={`mt-1.5 text-xs sm:text-sm ${mutedClass}`}>
              {uiLang === 'en'
                ? 'Enable Arabic text or a translation below, or open "Settings" in the top bar.'
                : uiLang === 'ar'
                  ? 'فعّل النص القرآني أو الترجمة من الأسفل، أو من «الإعدادات» في الشريط العلوي.'
                  : uiLang === 'zh'
                    ? '请在下方开启阿拉伯语原文或任一译文，或在顶部“设置”中调整。'
                    : 'পড়া চালিয়ে যেতে নিচ থেকে অথবা হেডারের “কুরআন সেটিংস” থেকে যেকোনো একটি বা উভয় ভাষা চালু করুন।'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onEnableArabic}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                  theme === 'dark'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-[#14532D] text-white hover:bg-[#166534]'
                }`}
              >
                {copy.showArabicBtn}
              </button>
              <button
                type="button"
                onClick={onEnableTranslation}
                className={`rounded-md border px-4 py-1.5 text-xs font-medium transition-colors sm:text-sm ${btnBorder}`}
              >
                {copy.showDefaultTranslationBtn}
              </button>
            </div>
          </div>
        ) : arabicOnlyBookFlow || arabicOnlyTilawatFlow || arabicOnlyPlainFlow ? (
          /* Mushaf-style continuous RTL flow when Arabic-only (Grammar ON, Tilawat ON, or Plain Reading) */
          <div
            dir="rtl"
            lang="ar"
            className="font-qpc-nastaleeq quran-text text-justify print:text-black"
            style={{ fontSize: `${arabicFontSize}px`, lineHeight: 2.3 }}
          >
            {surah.ayahs.map((ayah, ayahIdx) => {
              const isHighlighted = highlightedAyah === ayah.ayah;
              return (
                <span key={ayah.ayah} id={`ayah-${surah.id}-${ayah.ayah}`}>
                  {ayah.arabicParts?.map((part, pIdx) => {
                    const isFirstMedallion = ayahIdx === 0 && pIdx === 0;
                    const isPartAudioActive =
                      activeAudioTarget?.surahId === surah.id &&
                      activeAudioTarget.ayah === part.ayah;
                    const interactionMode = arabicOnlyTilawatFlow
                      ? 'tilawat'
                      : arabicOnlyBookFlow
                        ? 'grammar'
                        : 'plain';
                    const wrapperClassName = arabicOnlyTilawatFlow
                      ? arabicFont === 'madina'
                        ? `cursor-pointer transition-opacity ${
                            isPartAudioActive
                              ? audioAyahShadowClass
                              : isHighlighted
                                ? madinaJumpHighlightClass
                                : theme === 'dark'
                                  ? 'madina-band madina-hover-dark'
                                  : 'madina-band madina-hover-light'
                          }`
                        : `cursor-pointer rounded transition-colors ${
                            isPartAudioActive
                              ? audioAyahShadowClass
                              : isHighlighted
                                ? highlightBg
                                : theme === 'dark'
                                  ? 'hover:bg-white/[0.07]'
                                  : 'hover:bg-[#14532D]/[0.07]'
                          }`
                      : arabicFont === 'madina'
                        ? `transition-opacity ${
                            isPartAudioActive
                              ? audioAyahShadowClass
                              : isHighlighted
                                ? madinaJumpHighlightClass
                                : ''
                          }`
                        : `rounded transition-colors ${
                            isPartAudioActive
                              ? audioAyahShadowClass
                              : isHighlighted
                                ? highlightBg
                                : ''
                          }`;
                    const selectedWordIndex =
                      arabicOnlyBookFlow &&
                      grammarTarget?.surahId === surah.id &&
                      grammarTarget.ayahNumber === part.ayah
                        ? grammarTarget.wordIndex
                        : null;

                    const qcfAyah =
                      arabicFont === 'madina' && qcfSurahMap
                        ? qcfSurahMap.get(part.ayah)
                        : undefined;
                    const qcfAyahReady = Boolean(
                      qcfAyah &&
                        qcfLoadedTick >= 0 &&
                        qcfAyah.pages.every((pg) => isQcfV4PageFontLoaded(pg))
                    );

                    return (
                      <MemoizedArabicPart
                        key={part.ayah}
                        hasLeadingSpace={pIdx > 0}
                        hasTrailingSpace={true}
                        surahId={surah.id}
                        surahSerialBn={surah.serialBn}
                        surahName={surah.name}
                        ayah={ayah}
                        part={part}
                        tajweedAnalysis={
                          tajweedEnabled
                            ? tajweedByPartAyah.get(part.ayah)
                            : undefined
                        }
                        tajweedEnabled={tajweedEnabled}
                        showHarakat={showHarakat}
                        arabicFont={arabicFont}
                        qcfAyah={qcfAyah}
                        qcfAyahReady={qcfAyahReady}
                        theme={theme}
                        tafsirLanguage={tafsirLanguage}
                        interactionMode={interactionMode}
                        wrapperClassName={wrapperClassName}
                        isPartAudioActive={isPartAudioActive}
                        activeWordIndex={
                          isPartAudioActive ? activeAudioWordIndex : null
                        }
                        selectedWordIndex={selectedWordIndex}
                        tafsirLabel={tafsirLabel}
                        audioWordHighlightClass={audioWordHighlightClass}
                        medallionClass={medallionClass}
                        showMeaningHint={activeMeaningHint && isFirstMedallion}
                        onDismissMeaningHint={dismissMeaningHint}
                        showGrammarHint={
                          activeGrammarHint &&
                          arabicOnlyBookFlow &&
                          isFirstMedallion
                        }
                        onDismissGrammarHint={dismissGrammarHint}
                        onPlayPart={handlePlayPart}
                        onSelectGrammarWord={handleSelectGrammarWord}
                        onOpenMeaningModal={handleOpenMeaningModal}
                      />
                    );
                  })}
                </span>
              );
            })}
          </div>
        ) : (
          /* Verses Body: Arabic first, selected translation/tafsir right underneath */
          <div>
            {(showEn || showAr || showZh) && remoteLoading && (
              <div className={`${uiFontClass} mb-4 rounded-md border px-4 py-3 text-center text-xs sm:text-sm ${borderClass} ${mutedClass}`}>
                {copy.loadingLanguageContent}
              </div>
            )}
            {(showEn || showAr || showZh) && remoteError && (
              <div className={`${uiFontClass} mb-4 rounded-md border px-4 py-3 text-center ${borderClass}`}>
                <p className="text-xs font-medium text-red-700 dark:text-red-400 sm:text-sm">
                  {remoteError}
                </p>
                <button
                  type="button"
                  onClick={() => setRemoteRetrySeq((s) => s + 1)}
                  className={`mt-2 rounded-md border px-3 py-1 text-xs font-medium transition-colors ${btnBorder}`}
                >
                  {copy.retryBtn}
                </button>
              </div>
            )}
            {surah.ayahs.map((ayah, ayahIdx) => {
              const isBookmarked = bookmarks.some(
                (b) => b.suraId === surah.id && b.ayah === ayah.ayah
              );
              const isHighlighted = highlightedAyah === ayah.ayah;

              const actionButtons = (
                <span className="no-print inline-flex items-center gap-1 align-middle opacity-75 transition-opacity group-hover:opacity-100 sm:opacity-35">
                  <button
                    type="button"
                    onClick={() =>
                      onToggleBookmark(
                        surah,
                        ayah.ayah,
                        ayah.displayNumber,
                        ayah.text || ayah.arabicText || ''
                      )
                    }
                    title={isBookmarked ? copy.removeBookmarkAria : copy.toggleBookmarkTitle}
                    aria-label={
                      isBookmarked ? copy.removeBookmarkAria : copy.toggleBookmarkTitle
                    }
                    className={`rounded p-1 transition-colors ${
                      isBookmarked ? goldClass : mutedClass
                    }`}
                  >
                    <Bookmark
                      className="h-3.5 w-3.5"
                      fill={isBookmarked ? 'currentColor' : 'none'}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyAyah(ayah)}
                    title={copy.copyAyahTitle}
                    aria-label={copy.copyAyahTitle}
                    className={`rounded p-1 transition-colors ${mutedClass}`}
                  >
                    {copiedAyah === ayah.ayah ? (
                      <Check className={`h-3.5 w-3.5 ${accentClass}`} />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </span>
              );

              const partNumbers = ayah.arabicParts?.map((p) => p.ayah) ?? [ayah.ayah];
              const isAudioActiveHere =
                activeAudioTarget?.surahId === surah.id &&
                partNumbers.includes(activeAudioTarget.ayah);

              return (
                <div
                  key={ayah.ayah}
                  id={`ayah-${surah.id}-${ayah.ayah}`}
                  className={`group relative border-b py-6 transition-colors last:border-b-0 ${borderClass} ${
                    !showArabic && isAudioActiveHere
                      ? `${audioAyahShadowClass} rounded px-3`
                      : isHighlighted
                        ? `${highlightBg} rounded px-3`
                        : ''
                  }`}
                >
                  {/* Arabic Ayah (always shown first when enabled). Play button & click-audio only in 'verse' layout; in 'book' layout: full-width justified + word-click Grammar; in 'read' layout: full-width justified plain text */}
                  {showArabic && ayah.arabicParts && ayah.arabicParts.length > 0 && (
                    readingLayout === 'book' || readingLayout === 'read' ? (
                      <div
                        dir="rtl"
                        lang="ar"
                        className={`font-qpc-nastaleeq quran-text w-full text-justify print:text-black ${
                          theme === 'dark' ? 'text-[#F5EFE4]' : 'text-[#141210]'
                        }`}
                        style={{
                          fontSize: `${arabicFontSize}px`,
                          lineHeight: 2.25,
                        }}
                      >
                        {ayah.arabicParts.map((part, pIdx) => {
                          const isPartAudioActive =
                            activeAudioTarget?.surahId === surah.id &&
                            activeAudioTarget.ayah === part.ayah;
                          const interactionMode =
                            readingLayout === 'book' ? 'grammar' : 'plain';
                          const selectedWordIndex =
                            readingLayout === 'book' &&
                            grammarTarget?.surahId === surah.id &&
                            grammarTarget.ayahNumber === part.ayah
                              ? grammarTarget.wordIndex
                              : null;

                          const qcfAyah =
                            arabicFont === 'madina' && qcfSurahMap
                              ? qcfSurahMap.get(part.ayah)
                              : undefined;
                          const qcfAyahReady = Boolean(
                            qcfAyah &&
                              qcfLoadedTick >= 0 &&
                              qcfAyah.pages.every((pg) =>
                                isQcfV4PageFontLoaded(pg)
                              )
                          );

                          return (
                            <MemoizedArabicPart
                              key={part.ayah}
                              hasLeadingSpace={pIdx > 0}
                              surahId={surah.id}
                              surahSerialBn={surah.serialBn}
                              surahName={surah.name}
                              ayah={ayah}
                              part={part}
                              tajweedAnalysis={
                                tajweedEnabled
                                  ? tajweedByPartAyah.get(part.ayah)
                                  : undefined
                              }
                              tajweedEnabled={tajweedEnabled}
                              showHarakat={showHarakat}
                              arabicFont={arabicFont}
                              qcfAyah={qcfAyah}
                              qcfAyahReady={qcfAyahReady}
                              theme={theme}
                              tafsirLanguage={tafsirLanguage}
                              interactionMode={interactionMode}
                              wrapperClassName={`${
                                arabicFont === 'madina' ? '' : 'rounded transition-colors '
                              }${isPartAudioActive ? audioAyahShadowClass : ''}`}
                              isPartAudioActive={isPartAudioActive}
                              activeWordIndex={
                                isPartAudioActive ? activeAudioWordIndex : null
                              }
                              selectedWordIndex={selectedWordIndex}
                              tafsirLabel={tafsirLabel}
                              audioWordHighlightClass={audioWordHighlightClass}
                              medallionClass={medallionClass}
                              showMeaningHint={
                                activeMeaningHint && ayahIdx === 0 && pIdx === 0
                              }
                              onDismissMeaningHint={dismissMeaningHint}
                              showGrammarHint={
                                activeGrammarHint &&
                                interactionMode === 'grammar' &&
                                ayahIdx === 0 &&
                                pIdx === 0
                              }
                              onDismissGrammarHint={dismissGrammarHint}
                              onPlayPart={handlePlayPart}
                              onSelectGrammarWord={handleSelectGrammarWord}
                              onOpenMeaningModal={handleOpenMeaningModal}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <div
                        dir="rtl"
                        lang="ar"
                        className={`font-qpc-nastaleeq quran-text w-full text-right print:text-black ${
                          theme === 'dark' ? 'text-[#F5EFE4]' : 'text-[#141210]'
                        }`}
                        style={{
                          fontSize: `${arabicFontSize}px`,
                          lineHeight: 2.25,
                        }}
                      >
                        {ayah.arabicParts.map((part, pIdx) => {
                          const isPartAudioActive =
                            activeAudioTarget?.surahId === surah.id &&
                            activeAudioTarget.ayah === part.ayah;
                          const qcfAyah =
                            arabicFont === 'madina' && qcfSurahMap
                              ? qcfSurahMap.get(part.ayah)
                              : undefined;
                          const qcfAyahReady = Boolean(
                            qcfAyah &&
                              qcfLoadedTick >= 0 &&
                              qcfAyah.pages.every((pg) =>
                                isQcfV4PageFontLoaded(pg)
                              )
                          );
                          return (
                            <MemoizedArabicPart
                              key={part.ayah}
                              hasLeadingSpace={pIdx > 0}
                              surahId={surah.id}
                              surahSerialBn={surah.serialBn}
                              surahName={surah.name}
                              ayah={ayah}
                              part={part}
                              tajweedAnalysis={
                                tajweedEnabled
                                  ? tajweedByPartAyah.get(part.ayah)
                                  : undefined
                              }
                              tajweedEnabled={tajweedEnabled}
                              showHarakat={showHarakat}
                              arabicFont={arabicFont}
                              qcfAyah={qcfAyah}
                              qcfAyahReady={qcfAyahReady}
                              theme={theme}
                              tafsirLanguage={tafsirLanguage}
                              interactionMode="tilawat"
                              wrapperClassName={
                                arabicFont === 'madina'
                                  ? `cursor-pointer ${
                                      isPartAudioActive
                                        ? audioAyahShadowClass
                                        : theme === 'dark'
                                          ? 'madina-band madina-hover-dark'
                                          : 'madina-band madina-hover-neutral'
                                    }`
                                  : `cursor-pointer rounded transition-colors ${
                                      isPartAudioActive
                                        ? audioAyahShadowClass
                                        : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                                    }`
                              }
                              isPartAudioActive={isPartAudioActive}
                              activeWordIndex={
                                isPartAudioActive ? activeAudioWordIndex : null
                              }
                              selectedWordIndex={null}
                              tafsirLabel={tafsirLabel}
                              audioWordHighlightClass={audioWordHighlightClass}
                              medallionClass={medallionClass}
                              showMeaningHint={
                                activeMeaningHint && ayahIdx === 0 && pIdx === 0
                              }
                              onDismissMeaningHint={dismissMeaningHint}
                              showGrammarHint={false}
                              onPlayPart={handlePlayPart}
                              onSelectGrammarWord={handleSelectGrammarWord}
                              onOpenMeaningModal={handleOpenMeaningModal}
                            />
                          );
                        })}
                      </div>
                    )
                  )}

                  {/* Selected Translation & Tafsir below Arabic */}
                  {showTranslation ? (
                    (() => {
                      const bnText = showBn && ayah.text ? ayah.text : null;
                      const enItems = showEn ? enItemsByAyah.get(ayah.ayah) ?? null : null;
                      const arItems = showAr ? arItemsByAyah.get(ayah.ayah) ?? null : null;
                      const zhItems = showZh ? zhItemsByAyah.get(ayah.ayah) ?? null : null;

                      const activeLangs = orderedTranslations.filter((lang) => {
                        if (lang === 'bn') return Boolean(bnText);
                        if (lang === 'en') return Boolean(enItems && enItems.length > 0);
                        if (lang === 'ar') return Boolean(arItems && arItems.length > 0);
                        if (lang === 'zh') return Boolean(zhItems && zhItems.length > 0);
                        return false;
                      });

                      if (activeLangs.length === 0) {
                        return showArabic ? (
                          <div className="no-print mt-1.5 flex items-center justify-between text-xs">
                            <span className={`${uiFontClass} font-semibold ${mutedClass}`}>
                              {copy.ayahWord}{' '}
                              {formatDigitsByLang(
                                toEnglishDigits(ayah.displayNumber),
                                tafsirLanguage
                              )}
                            </span>
                            {actionButtons}
                          </div>
                        ) : null;
                      }

                      const multiLangBorder =
                        theme === 'paper'
                          ? 'border-t border-dashed border-[#E2D8C5]/80 pt-2.5'
                          : theme === 'white'
                            ? 'border-t border-dashed border-neutral-200 pt-2.5'
                            : 'border-t border-dashed border-[#2D2823] pt-2.5';

                      return (
                        <div className={`space-y-3 ${showArabic ? 'mt-3' : ''}`}>
                          {activeLangs.map((lang, blockIdx) => {
                            const isFirst = blockIdx === 0;
                            const isLast = blockIdx === activeLangs.length - 1;

                            if (lang === 'bn' && bnText) {
                              return (
                                <div
                                  key="bn"
                                  dir="ltr"
                                  lang="bn"
                                  className={`font-book-serif text-justify ${
                                    !isFirst ? multiLangBorder : ''
                                  }`}
                                  style={{ fontSize: `${fontSize}px`, lineHeight: 1.92 }}
                                >
                                  <span
                                    className={`mr-2 font-bold print:text-black ${
                                      theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                                    }`}
                                  >
                                    {ayah.displayNumber}.
                                  </span>
                                  <span>{bnText}</span>
                                  {isLast && (
                                    <span className="ml-2 inline-flex align-middle">
                                      {actionButtons}
                                    </span>
                                  )}
                                </div>
                              );
                            }

                            if (lang === 'en' && enItems) {
                              return (
                                <div
                                  key="en"
                                  dir="ltr"
                                  lang="en"
                                  className={`font-english-serif space-y-2 text-justify tracking-[0.005em] ${
                                    !isFirst ? multiLangBorder : ''
                                  }`}
                                  style={{
                                    fontSize: `${Math.max(15, fontSize - 2)}px`,
                                    lineHeight: 1.78,
                                  }}
                                >
                                  {enItems.map((item, idx) => (
                                    <p key={idx}>
                                      <span
                                        className={`mr-2 font-bold print:text-black ${
                                          theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                                        }`}
                                      >
                                        {item.labelNumber}.
                                      </span>
                                      <span>{item.text}</span>
                                      {isLast && idx === enItems.length - 1 && (
                                        <span className="ml-2 inline-flex align-middle">
                                          {actionButtons}
                                        </span>
                                      )}
                                    </p>
                                  ))}
                                </div>
                              );
                            }

                            if (lang === 'ar' && arItems) {
                              return (
                                <div
                                  key="ar"
                                  dir="rtl"
                                  lang="ar"
                                  className={`font-qpc-nastaleeq space-y-2 text-right font-normal ${
                                    !isFirst ? multiLangBorder : ''
                                  }`}
                                  style={{
                                    fontSize: `${Math.max(22, Math.min(34, fontSize + 3))}px`,
                                    lineHeight: 2.15,
                                  }}
                                >
                                  {arItems.map((item, idx) => (
                                    <p key={idx}>
                                      <span
                                        className={`font-arabic ml-2 font-semibold print:text-black ${
                                          theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                                        }`}
                                      >
                                        ({item.labelNumber})
                                      </span>{' '}
                                      <ArabicTafsirText text={item.text} />
                                      {isLast && idx === arItems.length - 1 && (
                                        <span dir="ltr" className="mr-2 inline-flex align-middle">
                                          {actionButtons}
                                        </span>
                                      )}
                                    </p>
                                  ))}
                                </div>
                              );
                            }

                            if (lang === 'zh' && zhItems) {
                              return (
                                <div
                                  key="zh"
                                  dir="ltr"
                                  lang="zh"
                                  className={`font-chinese-serif space-y-2 text-justify ${
                                    !isFirst ? multiLangBorder : ''
                                  }`}
                                  style={{
                                    fontSize: `${Math.max(15, fontSize - 1)}px`,
                                    lineHeight: 1.88,
                                  }}
                                >
                                  {zhItems.map((item, idx) => (
                                    <p key={idx}>
                                      <span
                                        className={`font-chinese-serif mr-2 font-bold print:text-black ${
                                          theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                                        }`}
                                      >
                                        {item.labelNumber}.
                                      </span>
                                      <span>{item.text}</span>
                                      {isLast && idx === zhItems.length - 1 && (
                                        <span className="ml-2 inline-flex align-middle">
                                          {actionButtons}
                                        </span>
                                      )}
                                    </p>
                                  ))}
                                </div>
                              );
                            }

                            return null;
                          })}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="no-print mt-1.5 flex items-center justify-between text-xs">
                      <span className={`${uiFontClass} font-semibold ${mutedClass}`}>
                        {copy.ayahWord}{' '}
                        {formatDigitsByLang(
                          toEnglishDigits(ayah.displayNumber),
                          tafsirLanguage
                        )}
                      </span>
                      {actionButtons}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Book Turn Navigation Footer */}
        <footer
          className={`${uiFontClass} no-print mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-6 ${borderClass}`}
        >
          {surah.id > 1 ? (
            <button
              type="button"
              onClick={() => onNavigateSurah(surah.id - 1)}
              className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${btnBorder}`}
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              <span>{copy.prevSurahBtn}</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onGoIndex}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${btnBorder}`}
          >
            <List className="h-4 w-4" />
            <span>{copy.surahIndexBtn}</span>
          </button>

          {surah.id < totalSurahs ? (
            <button
              type="button"
              onClick={() => onNavigateSurah(surah.id + 1)}
              className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${btnBorder}`}
            >
              <span>{copy.nextSurahBtn}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          ) : (
            <span />
          )}
        </footer>

        <p className={`${uiFontClass} no-print mt-4 hidden text-center text-xs lg:block ${mutedClass}`}>
          {copy.swipeHintDesktop}
        </p>
        <p className={`${uiFontClass} no-print mt-4 text-center text-xs lg:hidden ${mutedClass}`}>
          {copy.swipeHintMobile}
        </p>
      </div>

      <AyahMeaningModal
        target={meaningModalTarget}
        surah={surah}
        tafsirLanguage={tafsirLanguage}
        theme={theme}
        fontSize={fontSize}
        isBookmarked={
          meaningModalTarget
            ? bookmarks.some(
                (b) =>
                  b.suraId === surah.id &&
                  b.ayah === meaningModalTarget.ayah.ayah
              )
            : false
        }
        onToggleBookmark={() => {
          if (!meaningModalTarget) return;
          const targetAyah = meaningModalTarget.ayah;
          onToggleBookmark(
            surah,
            targetAyah.ayah,
            targetAyah.displayNumber,
            targetAyah.text || targetAyah.arabicText || ''
          );
        }}
        onClose={() => {
          setMeaningModalTarget(null);
          onCloseMeaningDeepLink?.();
        }}
      />

      <ArabicGrammarModal
        target={grammarTarget}
        theme={theme}
        onSelectWord={onSelectGrammarTarget}
        onClose={onCloseGrammarTarget}
      />
    </article>
  );
};

interface MemoizedArabicPartProps {
  hasLeadingSpace: boolean;
  hasTrailingSpace?: boolean;
  surahId: number;
  surahSerialBn: string;
  surahName: string;
  ayah: MergedAyah;
  part: ArabicVersePart;
  tajweedAnalysis?: TajweedAnalysisResult;
  tajweedEnabled: boolean;
  showHarakat?: boolean;
  arabicFont: ArabicFontId;
  qcfAyah?: QcfV4Ayah;
  qcfAyahReady: boolean;
  theme: ThemeMode;
  tafsirLanguage: TafsirLanguage;
  interactionMode: 'tilawat' | 'grammar' | 'plain';
  wrapperClassName: string;
  isPartAudioActive: boolean;
  activeWordIndex: number | null;
  selectedWordIndex: number | null;
  tafsirLabel: string;
  audioWordHighlightClass: string;
  medallionClass: string;
  showMeaningHint?: boolean;
  onDismissMeaningHint?: () => void;
  showGrammarHint?: boolean;
  onDismissGrammarHint?: () => void;
  onPlayPart: (surahId: number, partAyah: number) => void;
  onSelectGrammarWord: (
    surahId: number,
    surahSerialBn: string,
    surahName: string,
    part: ArabicVersePart,
    wordIndex: number,
    word: string
  ) => void;
  onOpenMeaningModal: (ayah: MergedAyah, partAyah: number) => void;
}

const MemoizedArabicPart: React.FC<MemoizedArabicPartProps> = React.memo(
  ({
    hasLeadingSpace,
    hasTrailingSpace = false,
    surahId,
    surahSerialBn,
    surahName,
    ayah,
    part,
    tajweedAnalysis,
    tajweedEnabled,
    showHarakat = true,
    arabicFont,
    qcfAyah,
    qcfAyahReady,
    theme,
    tafsirLanguage,
    interactionMode,
    wrapperClassName,
    isPartAudioActive,
    activeWordIndex,
    selectedWordIndex,
    tafsirLabel,
    audioWordHighlightClass,
    medallionClass,
    showMeaningHint = false,
    onDismissMeaningHint,
    showGrammarHint = false,
    onDismissGrammarHint,
    onPlayPart,
    onSelectGrammarWord,
    onOpenMeaningModal,
  }) => {
    const { lang: uiLang, uiFontClass, copy } = useAppLanguage();
    const medallionWrapRef = useRef<HTMLSpanElement | null>(null);
    const bubbleRef = useRef<HTMLButtonElement | null>(null);
    const [bubbleShiftX, setBubbleShiftX] = useState(0);
    const grammarWordWrapRef = useRef<HTMLSpanElement | null>(null);
    const grammarBubbleRef = useRef<HTMLButtonElement | null>(null);
    const [grammarBubbleShiftX, setGrammarBubbleShiftX] = useState(0);

    useEffect(() => {
      if (!showMeaningHint) {
        setBubbleShiftX(0);
        return;
      }
      const updatePosition = () => {
        const wrapEl = medallionWrapRef.current;
        const bubbleEl = bubbleRef.current;
        if (!wrapEl || !bubbleEl) return;
        const wrapRect = wrapEl.getBoundingClientRect();
        const bubbleWidth = bubbleEl.offsetWidth;
        if (!bubbleWidth) return;
        const center = wrapRect.left + wrapRect.width / 2;
        const desiredLeft = center - bubbleWidth / 2;
        const desiredRight = center + bubbleWidth / 2;
        const pad = 12;
        let shift = 0;
        if (desiredLeft < pad) {
          shift = pad - desiredLeft;
        } else if (desiredRight > window.innerWidth - pad) {
          shift = window.innerWidth - pad - desiredRight;
        }
        setBubbleShiftX(Math.round(shift));
      };
      const raf = window.requestAnimationFrame(updatePosition);
      window.addEventListener('resize', updatePosition);
      return () => {
        window.cancelAnimationFrame(raf);
        window.removeEventListener('resize', updatePosition);
      };
    }, [showMeaningHint, uiLang, copy.ayahNumberHintShort]);

    useEffect(() => {
      if (!showGrammarHint) {
        setGrammarBubbleShiftX(0);
        return;
      }
      const updatePosition = () => {
        const wrapEl = grammarWordWrapRef.current;
        const bubbleEl = grammarBubbleRef.current;
        if (!wrapEl || !bubbleEl) return;
        const wrapRect = wrapEl.getBoundingClientRect();
        const bubbleWidth = bubbleEl.offsetWidth;
        if (!bubbleWidth) return;
        const center = wrapRect.left + wrapRect.width / 2;
        const desiredLeft = center - bubbleWidth / 2;
        const desiredRight = center + bubbleWidth / 2;
        const pad = 12;
        let shift = 0;
        if (desiredLeft < pad) {
          shift = pad - desiredLeft;
        } else if (desiredRight > window.innerWidth - pad) {
          shift = window.innerWidth - pad - desiredRight;
        }
        setGrammarBubbleShiftX(Math.round(shift));
      };
      const raf = window.requestAnimationFrame(updatePosition);
      window.addEventListener('resize', updatePosition);
      return () => {
        window.cancelAnimationFrame(raf);
        window.removeEventListener('resize', updatePosition);
      };
    }, [showGrammarHint, uiLang, copy.grammarWordHintShort]);

    const renderGrammarHintOverlay = (onOpenWord: () => void) => (
      <>
        <span
          aria-hidden="true"
          className={`no-print grammar-hint-ring pointer-events-none absolute -inset-x-1 -inset-y-0.5 rounded-xl border-2 ${
            theme === 'dark' ? 'border-emerald-400/80' : 'border-[#14532D]/60'
          }`}
        />
        <span
          style={{
            transform: `translateX(calc(-50% + ${grammarBubbleShiftX}px))`,
          }}
          className="no-print absolute top-full left-1/2 z-30 mt-1 block"
        >
          <button
            ref={grammarBubbleRef}
            type="button"
            dir={uiLang === 'ar' ? 'rtl' : 'ltr'}
            lang={uiLang}
            onClick={(e) => {
              e.stopPropagation();
              onDismissGrammarHint?.();
              onOpenWord();
            }}
            className={`${uiFontClass} ayah-hint-bubble relative block cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium leading-tight shadow-md transition-opacity ${
              theme === 'dark'
                ? 'bg-emerald-600 text-white shadow-black/40 hover:bg-emerald-500'
                : 'bg-[#14532D] text-[#FAF6EE] shadow-black/20 hover:bg-[#166534]'
            }`}
          >
            <span
              aria-hidden="true"
              style={{
                transform: `translateX(calc(-50% - ${grammarBubbleShiftX}px)) rotate(45deg)`,
              }}
              className={`pointer-events-none absolute -top-1 left-1/2 h-2 w-2 ${
                theme === 'dark' ? 'bg-emerald-600' : 'bg-[#14532D]'
              }`}
            />
            <span className="relative z-[1]">{copy.grammarWordHintShort}</span>
          </button>
        </span>
      </>
    );
    const grammarWordTooltip =
      uiLang === 'en'
        ? "Click to inspect Arabic grammar (I'rab) for this word"
        : uiLang === 'ar'
          ? 'انقر لعرض الإعراب والتحليل الصرفي لهذه الكلمة'
          : uiLang === 'zh'
            ? "点击查看该词的阿拉伯语语法解析（I'rab）"
            : "ক্লিক করে এই শব্দের আরবি গ্রামার (ই'রাব) দেখুন";
    const tilawatAyahTooltip =
      uiLang === 'en'
        ? 'Click to listen to recitation of this Ayah'
        : uiLang === 'ar'
          ? 'انقر للاستماع إلى تلاوة هذه الآية'
          : uiLang === 'zh'
            ? '点击收听本节经文诵读'
            : 'ক্লিক করে এই আয়াতের তিলাওয়াত শুনুন';
    const tokens = useMemo(() => {
      if (interactionMode !== 'grammar' && !isPartAudioActive) {
        return null;
      }
      if (tajweedEnabled && tajweedAnalysis) {
        return tajweedAnalysis.tokens;
      }
      return tokenizeArabicAyah(part.text).map((tok) => ({
        ...tok,
        segments: null as null | TajweedAnalysisResult['segments'],
      }));
    }, [
      interactionMode,
      isPartAudioActive,
      tajweedEnabled,
      tajweedAnalysis,
      part.text,
    ]);

    const localContentWords = useMemo(() => {
      if (!tokens) return [] as Array<{ wordIndex: number; text: string }>;
      return tokens
        .filter((tok) => !tok.isWaqf)
        .map((tok) => ({ wordIndex: tok.wordIndex, text: tok.text }));
    }, [tokens]);

    const useQcf =
      showHarakat && arabicFont === 'madina' && qcfAyahReady && Boolean(qcfAyah);

    const renderInnerContent = () => {
      if (useQcf && qcfAyah) {
        const qcfWords = qcfAyah.words;
        const localCount = localContentWords.length;
        const basePaletteMode: QcfV4PaletteMode = tajweedEnabled
          ? theme === 'dark'
            ? 'tajweed-dark'
            : 'tajweed-light'
          : theme === 'dark'
            ? 'plain-dark'
            : 'plain-light';

        const activeQcfIdx =
          isPartAudioActive && activeWordIndex !== null
            ? mapLocalWordIndexToQcf(activeWordIndex, localCount, qcfWords.length)
            : null;
        const selectedQcfIdx =
          interactionMode === 'grammar' && selectedWordIndex !== null
            ? mapLocalWordIndexToQcf(
                selectedWordIndex,
                localCount,
                qcfWords.length
              )
            : null;

        if (interactionMode === 'grammar') {
          return qcfWords.map((qWord, qIdx) => {
            const isSelected =
              selectedQcfIdx !== null && selectedQcfIdx === qIdx;
            const isAudioWordActive =
              activeQcfIdx !== null && activeQcfIdx === qIdx;
            const paletteMode: QcfV4PaletteMode = isAudioWordActive
              ? theme === 'dark'
                ? 'active-dark'
                : 'active-light'
              : isSelected
                ? theme === 'dark'
                  ? 'selected-dark'
                  : 'selected-light'
                : basePaletteMode;

            const wordStateClass = isAudioWordActive
              ? isSelected
                ? theme === 'dark'
                  ? 'madina-band madina-word-selected-dark text-emerald-400'
                  : 'madina-band madina-word-selected-light text-[#357A4A]'
                : audioWordHighlightClass
              : isSelected
                ? theme === 'dark'
                  ? 'madina-band madina-word-selected-dark text-emerald-300'
                  : 'madina-band madina-word-selected-light text-[#14532D]'
                : theme === 'dark'
                  ? tajweedEnabled
                    ? 'madina-band madina-word-hover-dark'
                    : 'qcf-grammar-plain-dark madina-band madina-word-hover-dark hover:text-emerald-300'
                  : tajweedEnabled
                    ? 'madina-band madina-word-hover-light'
                    : 'qcf-grammar-plain-light madina-band madina-word-hover-light hover:text-[#14532D]';

            const handlePick = () => {
              const mappedLocalIdx = mapQcfWordIndexToLocal(
                qIdx,
                qcfWords.length,
                localCount
              );
              const localWord = localContentWords[mappedLocalIdx];
              onSelectGrammarWord(
                surahId,
                surahSerialBn,
                surahName,
                part,
                localWord ? localWord.wordIndex : qIdx,
                localWord ? localWord.text : qWord.textUthmani
              );
            };

            const isFirstWordHint = showGrammarHint && qIdx === 0;
            const qcfWordEl = (
              <span
                role="button"
                tabIndex={0}
                data-qcf-page={qWord.page}
                data-audio-word={isAudioWordActive ? 'active' : undefined}
                title={grammarWordTooltip}
                onClick={(e) => {
                  e.stopPropagation();
                  handlePick();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    handlePick();
                  }
                }}
                className={`relative z-[1] inline cursor-pointer rounded ${
                  isAudioWordActive
                    ? ''
                    : 'transition-[background-color,box-shadow] duration-150 '
                }${wordStateClass}`}
                style={
                  {
                    fontFamily: `'${getQcfV4FontFamily(qWord.page)}', var(--font-quran-active)`,
                    fontPalette: getQcfV4PaletteName(qWord.page, paletteMode),
                  } as React.CSSProperties
                }
              >
                {qWord.code}
              </span>
            );

            return (
              <React.Fragment key={`qcf-g-${part.ayah}-${qIdx}`}>
                {qIdx > 0 ? ' ' : ''}
                {isFirstWordHint ? (
                  <span
                    ref={grammarWordWrapRef}
                    className="relative inline-block leading-[1.35]"
                  >
                    {renderGrammarHintOverlay(handlePick)}
                    {qcfWordEl}
                  </span>
                ) : (
                  qcfWordEl
                )}
              </React.Fragment>
            );
          });
        }

        if (
          !isPartAudioActive &&
          qcfAyah.pages.length === 1 &&
          qcfWords.length > 0
        ) {
          const singlePage = qcfAyah.pages[0];
          return (
            <span
              style={
                {
                  fontFamily: `'${getQcfV4FontFamily(singlePage)}', var(--font-quran-active)`,
                  fontPalette: getQcfV4PaletteName(singlePage, basePaletteMode),
                } as React.CSSProperties
              }
            >
              {qcfWords.map((w) => w.code).join(' ')}
            </span>
          );
        }

        return qcfWords.map((qWord, qIdx) => {
          const isAudioWordActive =
            activeQcfIdx !== null && activeQcfIdx === qIdx;
          const paletteMode: QcfV4PaletteMode = isAudioWordActive
            ? theme === 'dark'
              ? 'active-dark'
              : 'active-light'
            : basePaletteMode;

          return (
            <React.Fragment key={`qcf-w-${part.ayah}-${qIdx}`}>
              {qIdx > 0 ? ' ' : ''}
              <span
                data-audio-word={isAudioWordActive ? 'active' : undefined}
                className={`inline ${
                  isAudioWordActive ? audioWordHighlightClass : ''
                }`}
                style={
                  {
                    fontFamily: `'${getQcfV4FontFamily(qWord.page)}', var(--font-quran-active)`,
                    fontPalette: getQcfV4PaletteName(qWord.page, paletteMode),
                  } as React.CSSProperties
                }
              >
                {qWord.code}
              </span>
            </React.Fragment>
          );
        });
      }

      if (interactionMode === 'grammar' && tokens) {
        const firstContentTokenIdx = tokens.findIndex((t) => !t.isWaqf);
        return tokens.map((tok, tIdx) => {
          if (tok.isWaqf) {
            return (
              <React.Fragment key={`w-${part.ayah}-${tIdx}`}>
                {tIdx > 0 ? ' ' : ''}
                <span>
                  {formatArabicTextForFont(tok.text, arabicFont, showHarakat)}
                </span>
              </React.Fragment>
            );
          }

          const isSelected =
            selectedWordIndex !== null && selectedWordIndex === tok.wordIndex;
          const isAudioWordActive =
            isPartAudioActive &&
            activeWordIndex !== null &&
            activeWordIndex === tok.wordIndex;

          const wordStateClass = isAudioWordActive
            ? isSelected
              ? theme === 'dark'
                ? 'bg-emerald-900/65 text-emerald-400 shadow-[0_0_0_2px_rgba(6,78,59,0.65)]'
                : 'bg-[#14532D]/15 text-[#357A4A] shadow-[0_0_0_2px_rgba(20,83,45,0.15)]'
              : audioWordHighlightClass
            : isSelected
              ? theme === 'dark'
                ? 'bg-emerald-900/65 text-emerald-300 shadow-[0_0_0_2px_rgba(6,78,59,0.65)]'
                : 'bg-[#14532D]/15 text-[#14532D] shadow-[0_0_0_2px_rgba(20,83,45,0.15)]'
              : theme === 'dark'
                ? tajweedEnabled
                  ? 'hover:bg-white/[0.08] hover:shadow-[0_0_0_2px_rgba(255,255,255,0.08)]'
                  : 'hover:bg-white/[0.08] hover:text-emerald-300 hover:shadow-[0_0_0_2px_rgba(255,255,255,0.08)]'
                : tajweedEnabled
                  ? 'hover:bg-[#14532D]/[0.09] hover:shadow-[0_0_0_2px_rgba(20,83,45,0.09)]'
                  : 'hover:bg-[#14532D]/[0.09] hover:text-[#14532D] hover:shadow-[0_0_0_2px_rgba(20,83,45,0.09)]';

          const handlePickToken = () => {
            onSelectGrammarWord(
              surahId,
              surahSerialBn,
              surahName,
              part,
              tok.wordIndex,
              tok.text
            );
          };
          const isFirstWordHint = showGrammarHint && tIdx === firstContentTokenIdx;
          const tokenWordEl = (
            <span
              role="button"
              tabIndex={0}
              data-audio-word={isAudioWordActive ? 'active' : undefined}
              title={grammarWordTooltip}
              onClick={(e) => {
                e.stopPropagation();
                handlePickToken();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  handlePickToken();
                }
              }}
              className={`relative z-[1] inline cursor-pointer rounded ${
                isAudioWordActive
                  ? ''
                  : 'transition-[background-color,box-shadow] duration-150 '
              }${wordStateClass}`}
            >
              {tok.segments ? (
                <TajweedSegments
                  segments={tok.segments}
                  theme={theme}
                  suppressRuleColors={isAudioWordActive}
                  arabicFont={arabicFont}
                  showHarakat={showHarakat}
                />
              ) : (
                formatArabicTextForFont(tok.text, arabicFont, showHarakat)
              )}
            </span>
          );

          return (
            <React.Fragment key={`t-${part.ayah}-${tIdx}`}>
              {tIdx > 0 ? ' ' : ''}
              {isFirstWordHint ? (
                <span
                  ref={grammarWordWrapRef}
                  className="relative inline-block leading-[1.35]"
                >
                  {renderGrammarHintOverlay(handlePickToken)}
                  {tokenWordEl}
                </span>
              ) : (
                tokenWordEl
              )}
            </React.Fragment>
          );
        });
      }

      if (isPartAudioActive && tokens) {
        return tokens.map((tok, tIdx) => {
          if (tok.isWaqf) {
            return (
              <React.Fragment key={`aw-${part.ayah}-${tIdx}`}>
                {tIdx > 0 ? ' ' : ''}
                <span>
                  {formatArabicTextForFont(tok.text, arabicFont, showHarakat)}
                </span>
              </React.Fragment>
            );
          }
          const isAudioWordActive =
            activeWordIndex !== null && tok.wordIndex === activeWordIndex;
          return (
            <React.Fragment key={`at-${part.ayah}-${tIdx}`}>
              {tIdx > 0 ? ' ' : ''}
              <span
                data-audio-word={isAudioWordActive ? 'active' : undefined}
                className={`inline ${
                  isAudioWordActive ? audioWordHighlightClass : ''
                }`}
              >
                {tok.segments ? (
                  <TajweedSegments
                    segments={tok.segments}
                    theme={theme}
                    suppressRuleColors={isAudioWordActive}
                    arabicFont={arabicFont}
                    showHarakat={showHarakat}
                  />
                ) : (
                  formatArabicTextForFont(tok.text, arabicFont, showHarakat)
                )}
              </span>
            </React.Fragment>
          );
        });
      }

      if (tajweedEnabled && tajweedAnalysis) {
        return (
          <TajweedSegments
            segments={tajweedAnalysis.segments}
            theme={theme}
            arabicFont={arabicFont}
            showHarakat={showHarakat}
          />
        );
      }

      return formatArabicTextForFont(part.text, arabicFont, showHarakat);
    };

    const isTilawat = interactionMode === 'tilawat';
    const qcfWrapperStyle =
      useQcf && qcfAyah && qcfAyah.pages.length > 0
        ? ({
            fontFamily: `'${getQcfV4FontFamily(qcfAyah.pages[0])}', var(--font-quran-active)`,
          } as React.CSSProperties)
        : undefined;

    const medallionNumeral =
      tafsirLanguage === 'bn'
        ? toBengaliDigits(part.ayah)
        : tafsirLanguage === 'en'
          ? String(part.ayah)
          : tafsirLanguage === 'zh'
            ? formatDigitsByLang(part.ayah, 'zh')
            : part.ayahAr;

    const medallionFontClass =
      tafsirLanguage === 'bn'
        ? 'font-book-serif'
        : tafsirLanguage === 'en'
          ? 'font-english-serif'
          : tafsirLanguage === 'zh'
            ? 'font-chinese-serif'
            : 'font-arabic';

    const medallionSizeClass =
      tafsirLanguage === 'ar'
        ? medallionNumeral.length >= 3
          ? 'h-[1.38em] min-w-[1.38em] px-[0.26em] text-[0.58em]'
          : 'h-[1.18em] min-w-[1.18em] px-[0.18em] text-[0.68em]'
        : tafsirLanguage === 'zh'
          ? medallionNumeral.length >= 3
            ? 'h-[1.48em] w-auto min-w-[1.56em] whitespace-nowrap px-[0.3em] text-[0.36em]'
            : 'h-[1.38em] min-w-[1.38em] px-[0.22em] text-[0.46em]'
          : medallionNumeral.length >= 3
            ? 'h-[1.52em] min-w-[1.52em] px-[0.28em] text-[0.45em]'
            : 'h-[1.36em] min-w-[1.36em] px-[0.2em] text-[0.52em]';

    return (
      <>
        {hasLeadingSpace ? ' ' : ''}
        <span
          role={isTilawat ? 'button' : undefined}
          tabIndex={isTilawat ? 0 : undefined}
          data-audio-ayah={`${surahId}:${part.ayah}`}
          onClick={
            isTilawat
              ? (e) => {
                  e.stopPropagation();
                  onPlayPart(surahId, part.ayah);
                }
              : undefined
          }
          onKeyDown={
            isTilawat
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onPlayPart(surahId, part.ayah);
                  }
                }
              : undefined
          }
          title={isTilawat ? tilawatAyahTooltip : undefined}
          className={wrapperClassName}
          style={qcfWrapperStyle}
        >
          {renderInnerContent()}
        </span>
        <span className="select-none">{' '}</span>
        <span ref={medallionWrapRef} className="relative inline-flex items-center align-middle">
          {showMeaningHint && (
            <span
              aria-hidden="true"
              className={`no-print ayah-hint-ring pointer-events-none absolute inset-0 rounded-full border-2 ${
                theme === 'dark' ? 'border-emerald-400/80' : 'border-[#14532D]/60'
              }`}
            />
          )}
          <button
            type="button"
            dir={tafsirLanguage === 'ar' ? 'rtl' : 'ltr'}
            onClick={(e) => {
              e.stopPropagation();
              onOpenMeaningModal(ayah, part.ayah);
            }}
            aria-label={copy.ayahNumberAria(medallionNumeral, tafsirLabel)}
            title={copy.ayahNumberTooltip(tafsirLabel)}
            className={`${medallionFontClass} relative z-[1] inline-flex cursor-pointer select-none items-center justify-center rounded-full border align-middle leading-none font-normal tabular-nums transition-transform hover:scale-105 ${
              theme === 'dark'
                ? 'hover:bg-white/[0.13]'
                : 'hover:bg-neutral-200/80'
            } print:border-black print:bg-transparent print:text-black print:shadow-none ${medallionSizeClass} ${medallionClass}`}
          >
            {medallionNumeral}
          </button>
          {showMeaningHint && (
            <span
              style={{
                transform: `translateX(calc(-50% + ${bubbleShiftX}px))`,
              }}
              className="no-print absolute top-full left-1/2 z-30 mt-2 block"
            >
              <button
                ref={bubbleRef}
                type="button"
                dir={uiLang === 'ar' ? 'rtl' : 'ltr'}
                lang={uiLang}
                onClick={(e) => {
                  e.stopPropagation();
                  onDismissMeaningHint?.();
                  onOpenMeaningModal(ayah, part.ayah);
                }}
                className={`${uiFontClass} ayah-hint-bubble relative block cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium leading-tight shadow-md transition-opacity ${
                  theme === 'dark'
                    ? 'bg-emerald-600 text-white shadow-black/40 hover:bg-emerald-500'
                    : 'bg-[#14532D] text-[#FAF6EE] shadow-black/20 hover:bg-[#166534]'
                }`}
              >
                <span
                  aria-hidden="true"
                  style={{
                    transform: `translateX(calc(-50% - ${bubbleShiftX}px)) rotate(45deg)`,
                  }}
                  className={`pointer-events-none absolute -top-1 left-1/2 h-2 w-2 ${
                    theme === 'dark' ? 'bg-emerald-600' : 'bg-[#14532D]'
                  }`}
                />
                <span className="relative z-[1]">{copy.ayahNumberHintShort}</span>
              </button>
            </span>
          )}
        </span>
        {hasTrailingSpace ? ' ' : null}
      </>
    );
  }
);

MemoizedArabicPart.displayName = 'MemoizedArabicPart';
