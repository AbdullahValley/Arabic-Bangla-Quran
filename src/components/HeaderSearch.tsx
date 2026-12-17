import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpLeft,
  ArrowUpRight,
  Clock,
  Mic,
  MicOff,
  Search,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import type { MergedSurah, TafsirLanguage, ThemeMode } from '../types/quran';
import {
  getArabicPreviewWithHighlights,
  getBengaliPreviewWithHighlights,
  getSurahExtraInfo,
  matchesSurahQuery,
  searchAyahs,
} from '../utils/quranMerge';
import {
  getCachedMukhtasarMap,
  loadMukhtasarMap,
} from '../utils/mukhtasarTafsir';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { RevelationIcon } from './RevelationIcon';

interface HeaderSearchProps {
  surahs: MergedSurah[];
  onSelectSurah: (surahId: number, ayahNumber?: number) => void;
  theme: ThemeMode;
  onOpenChange?: (isOpen: boolean) => void;
  closeSignal?: number;
  initialSearchQuery?: string;
}

interface RecentSearchItem {
  query: string;
  surahId?: number;
  ayahNumber?: number;
  label?: string;
  searchedAt: number;
}

interface PopularSearchMeta {
  id: string;
  surahId: number;
  ayahNumber?: number;
  isArabic?: boolean;
  defaultQuery: string;
}

const POPULAR_SEARCH_META: readonly PopularSearchMeta[] = [
  { id: 'ref', surahId: 2, ayahNumber: 255, defaultQuery: '2:255' },
  { id: 'bn-surah', surahId: 36, defaultQuery: 'ya sin' },
  { id: 'en-surah', surahId: 55, defaultQuery: 'Rahman' },
  { id: 'ar-ayah', surahId: 112, ayahNumber: 2, isArabic: true, defaultQuery: 'الصمد' },
  { id: 'meaning', surahId: 2, ayahNumber: 153, defaultQuery: 'ধৈর্যশীলদের সাথেই' },
];

type VoiceLangCode = 'bn-BD' | 'ar-SA' | 'en-US' | 'zh-CN';

const VOICE_LANG_OPTIONS: readonly { code: VoiceLangCode; label: string }[] = [
  { code: 'bn-BD', label: 'বাংলা' },
  { code: 'ar-SA', label: 'العربية' },
  { code: 'en-US', label: 'English' },
  { code: 'zh-CN', label: '中文' },
];

function getDefaultVoiceLangForApp(lang: TafsirLanguage): VoiceLangCode {
  if (lang === 'ar') return 'ar-SA';
  if (lang === 'en') return 'en-US';
  if (lang === 'zh') return 'zh-CN';
  return 'bn-BD';
}

const RECENT_SEARCH_STORAGE_KEY = 'tadabbur_recent_searches_v1';
const VOICE_LANG_STORAGE_KEY = 'tadabbur_voice_search_lang_v1';
const MAX_RECENT_SEARCHES = 5;

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
  length: number;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function loadRecentSearches(): RecentSearchItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentSearchItem =>
          Boolean(item) &&
          typeof item.query === 'string' &&
          item.query.trim().length > 0
      )
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function loadSavedVoiceLang(fallbackLang: TafsirLanguage): VoiceLangCode {
  if (typeof window === 'undefined') return getDefaultVoiceLangForApp(fallbackLang);
  try {
    const saved = localStorage.getItem(VOICE_LANG_STORAGE_KEY);
    if (
      saved === 'bn-BD' ||
      saved === 'ar-SA' ||
      saved === 'en-US' ||
      saved === 'zh-CN'
    ) {
      return saved;
    }
  } catch {
    // Ignore storage read failures
  }
  return getDefaultVoiceLangForApp(fallbackLang);
}

export const HeaderSearch: React.FC<HeaderSearchProps> = ({
  surahs,
  onSelectSurah,
  theme,
  onOpenChange,
  closeSignal = 0,
  initialSearchQuery = '',
}) => {
  const { lang, copy, n, surahName, surahMeaning } = useAppLanguage();
  const [query, setQuery] = useState(initialSearchQuery);
  const [dropdownOpen, setDropdownOpen] = useState(
    Boolean(initialSearchQuery.trim())
  );
  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>(() =>
    loadRecentSearches()
  );
  const [voiceLang, setVoiceLang] = useState<VoiceLangCode>(() =>
    loadSavedVoiceLang(lang)
  );
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [zhSearchRevision, setZhSearchRevision] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const trimmedQuery = query.trim();
  const isArabicSearch = /[\u0600-\u06FF]/.test(trimmedQuery);
  const isChineseSearch = /[\u4E00-\u9FFF]/.test(trimmedQuery);
  const isResultsVisible = dropdownOpen;

  const handleCloseByBack = useCallback(() => {
    setDropdownOpen(false);
    setVoiceError(null);
    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore speech cleanup errors
    }
    setIsListening(false);
    inputRef.current?.blur();
  }, []);

  useModalBackHandler(isResultsVisible, handleCloseByBack, false);

  useEffect(() => {
    onOpenChange?.(isResultsVisible);
  }, [isResultsVisible, onOpenChange]);

  useEffect(() => {
    if (closeSignal > 0) {
      setDropdownOpen(false);
    }
  }, [closeSignal]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
        setVoiceError(null);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        setVoiceError(null);
      }
    }
    if (isResultsVisible) {
      document.addEventListener('mousedown', handleOutside);
      window.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isResultsVisible]);

  const matchingSurahs = useMemo(() => {
    if (!trimmedQuery) return [];
    return surahs.filter((s) => matchesSurahQuery(s, trimmedQuery)).slice(0, 12);
  }, [surahs, trimmedQuery]);

  useEffect(() => {
    if (!dropdownOpen) return;
    if (lang !== 'zh' && !isChineseSearch) return;
    if (getCachedMukhtasarMap('zh')) return;
    let active = true;
    void loadMukhtasarMap('zh', lang)
      .then(() => {
        if (active) setZhSearchRevision((r) => r + 1);
      })
      .catch(() => {
        // Ignore silent preload failure
      });
    return () => {
      active = false;
    };
  }, [dropdownOpen, lang, isChineseSearch]);

  const ayahMatches = useMemo(() => {
    if (trimmedQuery.length < 2) return [];
    void zhSearchRevision;
    return searchAyahs(surahs, query, 50);
  }, [surahs, query, trimmedQuery.length, zhSearchRevision]);

  const hasSurahMatches = matchingSurahs.length > 0;
  const hasAyahMatches = trimmedQuery.length >= 2 && ayahMatches.length > 0;

  const borderClass =
    theme === 'paper'
      ? 'border-[#DFD5C3]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2D2823]';

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const inputBgClass =
    theme === 'paper'
      ? 'bg-[#F6F1E6] text-[#1C1917] placeholder:text-[#8C8275]'
      : theme === 'white'
        ? 'bg-neutral-50 text-neutral-950 placeholder:text-neutral-400'
        : 'bg-[#13110F] text-[#EAE4D7] placeholder:text-[#787066]';

  const popoverSurface =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#DFD5C3] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-950'
        : 'bg-[#181614] border-[#2D2823] text-[#EAE4D7]';

  const cardHover =
    theme === 'paper'
      ? 'hover:bg-[#F3EBD8]/70 hover:border-[#C8B99E]'
      : theme === 'white'
        ? 'hover:bg-neutral-50 hover:border-neutral-300'
        : 'hover:bg-[#221E1A] hover:border-[#3D362F]';

  const rowHover =
    theme === 'paper'
      ? 'hover:bg-[#EFE8D8]/75'
      : theme === 'white'
        ? 'hover:bg-neutral-100/80'
        : 'hover:bg-[#221E1A]';

  const accentTextClass =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const highlightClass =
    theme === 'dark'
      ? 'bg-amber-400/15 text-amber-300'
      : theme === 'paper'
        ? 'bg-amber-200/55 text-[#9A3412]'
        : 'bg-amber-100 text-[#B45309]';

  const saveRecentSearch = (entry: Omit<RecentSearchItem, 'searchedAt'>) => {
    const cleanQuery = entry.query.trim();
    if (!cleanQuery) return;
    const normKey = cleanQuery.toLowerCase();
    setRecentSearches((prev) => {
      const next = [
        { ...entry, query: cleanQuery, searchedAt: Date.now() },
        ...prev.filter((r) => r.query.trim().toLowerCase() !== normKey),
      ].slice(0, MAX_RECENT_SEARCHES);
      try {
        localStorage.setItem(RECENT_SEARCH_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const handleClearAllRecent = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCH_STORAGE_KEY);
    } catch {
      // Ignore storage delete errors
    }
  };

  const handleNavigate = (
    surahId: number,
    ayahNumber?: number,
    recentRecord?: { query: string; label?: string }
  ) => {
    if (recentRecord?.query.trim()) {
      saveRecentSearch({
        query: recentRecord.query,
        surahId,
        ayahNumber,
        label: recentRecord.label,
      });
    } else if (trimmedQuery) {
      const surahObj = surahs.find((s) => s.id === surahId);
      const sName = surahObj ? surahName(surahObj) : copy.surahLabel(surahId);
      const label = surahObj
        ? ayahNumber
          ? `${sName} ${n(surahId)}:${n(ayahNumber)}`
          : `${sName} (${n(surahId)})`
        : undefined;
      saveRecentSearch({
        query: trimmedQuery,
        surahId,
        ayahNumber,
        label,
      });
    }
    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore abort errors
    }
    setIsListening(false);
    setDropdownOpen(false);
    setVoiceError(null);
    onSelectSurah(surahId, ayahNumber);
  };

  const stopVoiceListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop failures
    }
    setIsListening(false);
  };

  const startVoiceListening = (langToUse: VoiceLangCode = voiceLang) => {
    const Ctor = getSpeechRecognitionCtor();
    setDropdownOpen(true);
    setVoiceError(null);

    if (!Ctor) {
      setIsListening(false);
      setVoiceError(copy.voiceNotSupported);
      return;
    }

    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore abort failures
    }

    try {
      const recognition = new Ctor();
      recognition.lang = langToUse;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceError(null);
      };

      recognition.onresult = (event) => {
        let transcript = '';
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (res?.[0]?.transcript) {
            transcript += res[0].transcript;
          }
          if (res?.isFinal) {
            hasFinal = true;
          }
        }
        const cleaned = transcript.trim();
        if (cleaned) {
          setQuery(cleaned);
          setDropdownOpen(true);
          if (hasFinal) {
            saveRecentSearch({ query: cleaned });
          }
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError(copy.voiceMicPermissionDenied);
        } else if (event.error === 'no-speech') {
          setVoiceError(copy.voiceNoSpeech);
        } else if (event.error !== 'aborted') {
          setVoiceError(copy.voiceErrorGeneric);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError(copy.voiceErrorGeneric);
    }
  };

  const handleToggleVoice = () => {
    if (isListening) {
      stopVoiceListening();
    } else {
      startVoiceListening(voiceLang);
    }
  };

  const handleChangeVoiceLang = (nextLang: VoiceLangCode) => {
    setVoiceLang(nextLang);
    try {
      localStorage.setItem(VOICE_LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage write errors
    }
    if (isListening) {
      startVoiceListening(nextLang);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    if (!trimmedQuery) return;

    if (hasAyahMatches && ayahMatches.length === 1) {
      const m = ayahMatches[0];
      handleNavigate(m.suraId, m.ayah, {
        query: trimmedQuery,
        label: `${surahName(m.suraId, m.surahName)} ${n(m.suraId)}:${n(m.ayah)}`,
      });
      return;
    }

    if (!hasAyahMatches && hasSurahMatches && matchingSurahs.length === 1) {
      const s = matchingSurahs[0];
      handleNavigate(s.id, undefined, {
        query: trimmedQuery,
        label: `${surahName(s)} (${n(s.id)})`,
      });
      return;
    }

    saveRecentSearch({ query: trimmedQuery });
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative w-full">
        <Search
          className={`pointer-events-none absolute top-1/2 start-2.5 h-4 w-4 -translate-y-1/2 ${mutedClass}`}
        />
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          dir="auto"
          value={query}
          onFocus={() => setDropdownOpen(true)}
          onClick={() => setDropdownOpen(true)}
          onKeyDown={handleInputKeyDown}
          onChange={(e) => {
            setQuery(e.target.value);
            setDropdownOpen(true);
            setVoiceError(null);
          }}
          placeholder={copy.searchPlaceholder}
          aria-label={copy.searchAria}
          className={`font-book-serif w-full rounded-md border py-1.5 ps-8 text-xs outline-none transition-colors focus:ring-1 sm:text-sm ${
            query ? 'pe-14' : 'pe-9'
          } ${
            theme === 'dark'
              ? 'focus:ring-emerald-500'
              : 'focus:ring-[#14532D]'
          } ${borderClass} ${inputBgClass}`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setDropdownOpen(true);
              setVoiceError(null);
              inputRef.current?.focus();
            }}
            aria-label={copy.clearSearchAria}
            className={`absolute top-1/2 end-8 -translate-y-1/2 rounded p-1 transition-colors ${mutedClass} ${cardHover}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={handleToggleVoice}
          aria-label={isListening ? copy.voiceSearchListening : copy.voiceSearchTitle}
          title={isListening ? copy.voiceSearchListening : copy.voiceSearchTitle}
          aria-pressed={isListening}
          className={`absolute top-1/2 end-1.5 -translate-y-1/2 rounded p-1 transition-colors ${
            isListening
              ? theme === 'dark'
                ? 'animate-pulse bg-emerald-900/70 text-emerald-300'
                : 'animate-pulse bg-emerald-100 text-[#14532D]'
              : `${mutedClass} ${cardHover}`
          }`}
        >
          {isListening ? (
            <MicOff className="h-4 w-4" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
        </button>
      </div>

      {isResultsVisible && (
        <div
          className={`toc-scroll font-book-serif fixed inset-x-3 top-[58px] z-50 max-h-[calc(100vh-4.5rem)] overflow-y-auto rounded-lg border p-4 shadow-2xl sm:inset-x-auto sm:top-[58px] sm:left-1/2 sm:w-[min(92vw,720px)] sm:-translate-x-1/2 sm:p-5 ${popoverSurface}`}
        >
          {/* Active Voice Search Banner / Language Selector */}
          {(isListening || voiceError) && (
            <div
              className={`mb-4 rounded-md border px-3 py-2.5 text-xs ${
                voiceError
                  ? 'border-red-400/50 bg-red-50/70 text-red-800 dark:bg-red-950/40 dark:text-red-200'
                  : theme === 'dark'
                    ? 'border-emerald-700/60 bg-emerald-950/40 text-emerald-200'
                    : 'border-emerald-700/25 bg-emerald-50/80 text-[#14532D]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-medium">
                  <span
                    className={`inline-flex h-2 w-2 rounded-full ${
                      voiceError
                        ? 'bg-red-500'
                        : 'animate-ping bg-emerald-500'
                    }`}
                  />
                  <span>
                    {voiceError ? voiceError : copy.listeningBanner}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {VOICE_LANG_OPTIONS.map((opt) => {
                    const active = voiceLang === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => handleChangeVoiceLang(opt.code)}
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                          active
                            ? theme === 'dark'
                              ? 'border-emerald-500 bg-emerald-900/70 text-emerald-100'
                              : 'border-[#14532D] bg-[#14532D] text-white'
                            : `${borderClass} opacity-80 hover:opacity-100`
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                  {isListening && (
                    <button
                      type="button"
                      onClick={stopVoiceListening}
                      className={`ms-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${borderClass}`}
                    >
                      {copy.stopLabel}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Idle State: Recent (last 5) + Popular Searches */}
          {trimmedQuery.length === 0 ? (
            <div className="space-y-5">
              {/* Recent Searches */}
              {recentSearches.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="font-book-serif text-xs font-semibold sm:text-sm">
                      {copy.recentSearches}
                    </h3>
                    <button
                      type="button"
                      onClick={handleClearAllRecent}
                      className={`text-xs font-medium transition-opacity hover:opacity-100 ${mutedClass} opacity-85 underline-offset-2 hover:underline`}
                    >
                      {copy.clearAll}
                    </button>
                  </div>

                  <div className="space-y-0.5">
                    {recentSearches.map((item) => (
                      <div
                        key={item.query}
                        className={`group flex items-center justify-between gap-2 rounded-md px-2 py-1.5 transition-colors ${rowHover}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (item.surahId) {
                              handleNavigate(item.surahId, item.ayahNumber, {
                                query: item.query,
                                label: item.label,
                              });
                            } else {
                              setQuery(item.query);
                              setDropdownOpen(true);
                            }
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-start"
                        >
                          <Clock className={`h-4 w-4 shrink-0 ${mutedClass}`} />
                          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span
                              dir="auto"
                              className="truncate text-sm font-medium"
                            >
                              {item.query}
                            </span>
                            {item.label && (
                              <span className={`truncate text-xs ${mutedClass}`}>
                                · {item.label}
                              </span>
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setQuery(item.query);
                            setDropdownOpen(true);
                            inputRef.current?.focus();
                          }}
                          aria-label={item.query}
                          className={`rounded p-1 opacity-70 transition-opacity hover:opacity-100 ${mutedClass}`}
                        >
                          <ArrowUpLeft className="h-4 w-4 rtl:-scale-x-100" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Popular Searches */}
              <div className={recentSearches.length > 0 ? `border-t pt-4 ${borderClass}` : ''}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-[11px] font-medium ${mutedClass}`}>
                    {copy.examplesHint}
                  </span>
                </div>

                <div className="space-y-0.5">
                  {POPULAR_SEARCH_META.map((meta, idx) => {
                    const ex = copy.popularSearchExamples[idx];
                    const queryVal = ex?.query ?? meta.defaultQuery;
                    const methodVal = ex?.method ?? '';
                    const destVal = ex?.destination ?? '';
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        onClick={() =>
                          handleNavigate(meta.surahId, meta.ayahNumber, {
                            query: queryVal,
                            label: destVal,
                          })
                        }
                        className={`group flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-start transition-colors ${rowHover}`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <TrendingUp
                            className={`h-4 w-4 shrink-0 ${mutedClass}`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span
                                dir={meta.isArabic ? 'rtl' : 'auto'}
                                lang={meta.isArabic ? 'ar' : undefined}
                                className={
                                  meta.isArabic
                                    ? 'font-qpc-nastaleeq quran-text text-lg leading-snug'
                                    : 'text-sm font-medium'
                                }
                              >
                                {queryVal}
                              </span>
                              {methodVal && (
                                <span className={`text-xs ${mutedClass}`}>
                                  ({methodVal})
                                </span>
                              )}
                            </div>
                            {destVal && (
                              <div
                                className={`mt-0.5 truncate text-xs font-medium ${accentTextClass}`}
                              >
                                {destVal}
                              </div>
                            )}
                          </div>
                        </div>
                        <ArrowUpRight
                          className={`h-4 w-4 shrink-0 opacity-45 transition-all group-hover:opacity-100 rtl:-scale-x-100 ${accentTextClass}`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Matching Surahs */}
              {hasSurahMatches && (
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3
                      className={`font-book-serif text-xs font-semibold sm:text-sm ${mutedClass}`}
                    >
                      {copy.surahHeading} ({n(matchingSurahs.length)})
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {matchingSurahs.map((surah) => {
                      const extra = getSurahExtraInfo(surah.id);
                      return (
                        <button
                          key={surah.id}
                          type="button"
                          onClick={() => handleNavigate(surah.id)}
                          className={`group flex items-start justify-between gap-2.5 rounded-md border p-3 text-start transition-colors ${borderClass} ${cardHover}`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <div className="flex min-w-0 items-baseline gap-1.5">
                                <span className="font-book-serif text-xs font-bold tabular-nums sm:text-sm">
                                  {n(surah.id)}.
                                </span>
                                <span className="font-book-serif truncate text-sm font-semibold sm:text-base">
                                  {surahName(surah)}
                                </span>
                              </div>
                              {extra?.ar && lang !== 'ar' && (
                                <span
                                  dir="rtl"
                                  lang="ar"
                                  className={`font-qpc-nastaleeq quran-text shrink-0 text-base leading-none ${accentTextClass}`}
                                >
                                  {extra.ar}
                                </span>
                              )}
                            </div>
                            <div
                              className={`mt-1 flex items-center gap-1.5 truncate text-xs ${mutedClass}`}
                            >
                              <span className="truncate">
                                {surahMeaning(surah)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <RevelationIcon
                                type={surah.revelationType}
                                theme={theme}
                                className="h-3 w-3 shrink-0"
                              />
                              <span className="shrink-0">
                                {copy.ayahsCountLabel(surah.ayahCount)}
                              </span>
                            </div>
                          </div>
                          <ArrowRight
                            className={`mt-1 h-4 w-4 shrink-0 opacity-40 transition-all group-hover:opacity-100 rtl:rotate-180 ${mutedClass}`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Matching Ayahs */}
              {hasAyahMatches && (
                <div
                  className={
                    hasSurahMatches ? `mt-5 border-t pt-4 ${borderClass}` : ''
                  }
                >
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-book-serif text-sm font-semibold sm:text-base">
                      {copy.ayahResultsHeading(ayahMatches.length)}
                    </h3>
                    {ayahMatches.length >= 50 && (
                      <span className={`text-xs ${mutedClass}`}>
                        {copy.showingTopResults(50)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-3">
                    {ayahMatches.map((match) => {
                      const arabicPreview = match.arabicText
                        ? getArabicPreviewWithHighlights(
                            match.arabicText,
                            query,
                            380
                          )
                        : null;
                      const bengaliPreview =
                        !isArabicSearch && match.text
                          ? getBengaliPreviewWithHighlights(
                              match.text,
                              query,
                              260
                            )
                          : null;

                      return (
                        <button
                          key={`${match.suraId}-${match.ayah}`}
                          type="button"
                          onClick={() =>
                            handleNavigate(match.suraId, match.ayah)
                          }
                          className={`group block w-full rounded-md border p-3.5 text-start transition-colors sm:p-4 ${borderClass} ${cardHover}`}
                        >
                          <div
                            className={`flex items-center justify-between gap-3 border-b pb-2 ${borderClass}`}
                          >
                            <div className="font-book-serif flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold sm:text-sm">
                              <span className={accentTextClass}>
                                {n(match.suraId)}. {surahName(match.suraId, match.surahName)}
                              </span>
                              <span className={mutedClass} aria-hidden="true">
                                ·
                              </span>
                              <span className={mutedClass}>
                                {copy.bookmarkedAyahPrefix(n(match.ayah))}
                              </span>
                            </div>
                            <ArrowRight
                              className={`h-4 w-4 shrink-0 opacity-50 transition-all group-hover:opacity-100 rtl:rotate-180 ${mutedClass}`}
                            />
                          </div>

                          {arabicPreview && (
                            <p
                              dir="rtl"
                              lang="ar"
                              className={`font-qpc-nastaleeq quran-text mt-3 text-right text-[22px] leading-[2.15] sm:text-[26px] ${
                                theme === 'dark'
                                  ? 'text-[#EAE4D7]'
                                  : 'text-[#1C1917]'
                              }`}
                            >
                              {arabicPreview.truncatedStart && (
                                <span className="font-ui-sans opacity-60">
                                  ...{' '}
                                </span>
                              )}
                              {arabicPreview.segments.map((seg, idx) =>
                                seg.highlighted ? (
                                  <span key={idx} className={highlightClass}>
                                    {seg.text}
                                  </span>
                                ) : (
                                  <React.Fragment key={idx}>
                                    {seg.text}
                                  </React.Fragment>
                                )
                              )}
                              {arabicPreview.truncatedEnd && (
                                <span className="font-ui-sans opacity-60">
                                  {' '}
                                  ...
                                </span>
                              )}
                            </p>
                          )}

                          {bengaliPreview && (
                            <p
                              className={`font-book-serif mt-2 text-xs leading-relaxed sm:text-sm ${mutedClass}`}
                            >
                              {bengaliPreview.truncatedStart && '… '}
                              {bengaliPreview.segments.map((seg, idx) =>
                                seg.highlighted ? (
                                  <span
                                    key={idx}
                                    className={`rounded-xs px-0.5 font-medium ${highlightClass}`}
                                  >
                                    {seg.text}
                                  </span>
                                ) : (
                                  <React.Fragment key={idx}>
                                    {seg.text}
                                  </React.Fragment>
                                )
                              )}
                              {bengaliPreview.truncatedEnd && '…'}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Empty State */}
              {!hasSurahMatches && !hasAyahMatches && (
                <div className={`py-8 text-center ${mutedClass}`}>
                  <p className="font-book-serif text-xs sm:text-sm">
                    {copy.noSearchResults(trimmedQuery)}
                  </p>
                  <p className="mt-1.5 text-xs opacity-80">
                    {copy.searchEmptyStateHint}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
