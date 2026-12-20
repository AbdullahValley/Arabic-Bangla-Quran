import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Link2,
  Loader2,
  RefreshCw,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ArabicWordTarget,
  GrammaticalCaseType,
  ThemeMode,
  WordGrammarAnalysis,
} from '../types/quran';
import {
  getQuranWbwAudioUrl,
  stripArabicWaqf,
  tokenizeArabicAyah,
} from '../utils/arabicWords';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { analyzeWordHybrid } from '../utils/quranGrammarEngine';
import { resolveClientAppBaseUrl } from '../utils/seo';
import { useAppLanguage } from '../contexts/AppLanguageContext';

interface ArabicGrammarModalProps {
  target: ArabicWordTarget | null;
  theme: ThemeMode;
  onSelectWord: (nextTarget: ArabicWordTarget) => void;
  onClose: () => void;
}

const GRAMMAR_STORAGE_KEY = 'quran_word_grammar_hybrid_v22';
const MAX_CACHED_WORDS = 300;
const QPC_DOT_GLYPH_RE =
  /[۞●•\u0602-\u060B\u060D-\u061A\u061C-\u061E\u0620\u063B-\u063F\u0659-\u065B\u065D\u065F\u066A-\u066D\u066F\u06DF\u06E4\u06EA\u06EB\u06ED]/g;

function cleanGrammarDisplayText(s: string): string {
  return s
    .replace(QPC_DOT_GLYPH_RE, '')
    .replace(/[\u06F0-\u06F9]/g, (d) =>
      String.fromCharCode(0x0660 + (d.charCodeAt(0) - 0x06f0))
    )
    .replace(/\u064E(?=\u0670)/g, '')
    .trim();
}

function readCachedAnalysis(key: string): WordGrammarAnalysis | null {
  try {
    const raw = localStorage.getItem(GRAMMAR_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, WordGrammarAnalysis>;
    return map[key] ?? null;
  } catch {
    return null;
  }
}

function writeCachedAnalysis(key: string, val: WordGrammarAnalysis): void {
  try {
    const raw = localStorage.getItem(GRAMMAR_STORAGE_KEY);
    const map: Record<string, WordGrammarAnalysis> = raw
      ? (JSON.parse(raw) as Record<string, WordGrammarAnalysis>)
      : {};
    map[key] = val;
    const keys = Object.keys(map);
    if (keys.length > MAX_CACHED_WORDS) {
      for (let i = 0; i < keys.length - MAX_CACHED_WORDS; i++) {
        delete map[keys[i]];
      }
    }
    localStorage.setItem(GRAMMAR_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

type HarakatKind = 'fatha' | 'kasra' | 'damma' | 'sukun';

const HARAKAT_PREFIX_MAP: Array<{ token: string; kind: HarakatKind; label: string }> = [
  { token: '\u0640\u064E', kind: 'fatha', label: 'فَتْحَة' },
  { token: '\u0640\u0650', kind: 'kasra', label: 'كَسْرَة' },
  { token: '\u0640\u064F', kind: 'damma', label: 'ضَمَّة' },
  { token: '\u0640\u0652', kind: 'sukun', label: 'سُكُون' },
];

function DeletedCrossIcon() {
  return (
    <X
      aria-hidden="true"
      className="h-[14px] w-[14px] shrink-0 opacity-85 sm:h-[15px] sm:w-[15px]"
      strokeWidth={2.2}
    />
  );
}

function HarakatSignSvg({ kind, label }: { kind: HarakatKind; label: string }) {
  const baselineY = kind === 'kasra' ? 13 : kind === 'damma' ? 23 : kind === 'sukun' ? 22 : 21;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 52 34"
      className="inline-block h-[30px] w-[46px] shrink-0 align-middle sm:h-[34px] sm:w-[52px]"
      fill="none"
    >
      <line
        x1="3"
        y1={baselineY}
        x2="49"
        y2={baselineY}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {kind === 'fatha' && (
        <line
          x1="18"
          y1="14"
          x2="34"
          y2="7"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      )}
      {kind === 'kasra' && (
        <line
          x1="18"
          y1="27"
          x2="34"
          y2="20"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      )}
      {kind === 'damma' && (
        <path
          d="M27.5 13.6 C24.1 13.6 23.4 9.5 26.2 8.1 C28.8 6.8 30.8 9.2 29.8 12.5 C28.7 16 25.4 18.4 20.8 19.3"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {kind === 'sukun' && (
        <path
          d="M24.10 7.55 Q23.87 7.61 23.47 7.73 Q23.06 7.85 22.55 8.23 Q22.03 8.61 21.57 9.23 Q21.12 9.85 20.72 10.78 Q20.32 11.72 20.37 11.75 Q20.42 11.79 20.82 11.44 Q21.22 11.09 21.68 10.89 Q22.14 10.68 22.66 10.61 Q23.18 10.54 23.70 10.58 Q24.22 10.62 24.91 10.74 Q25.60 10.87 26.35 11.15 Q27.09 11.43 27.84 11.88 Q28.58 12.34 28.67 12.59 Q28.75 12.84 28.61 13.06 Q28.47 13.29 28.12 13.56 Q27.76 13.83 24.61 15.44 Q21.45 17.05 21.09 17.37 Q20.72 17.69 20.68 17.81 Q20.64 17.93 20.70 17.98 Q20.76 18.03 21.40 17.93 Q22.03 17.82 23.12 17.49 Q24.22 17.16 25.27 16.74 Q26.33 16.32 27.17 15.89 Q28.01 15.46 28.30 15.28 Q28.59 15.10 29.28 14.48 Q29.97 13.86 30.32 13.78 Q30.66 13.69 30.81 13.57 Q30.97 13.46 31.12 13.21 Q31.28 12.96 31.57 12.21 Q31.86 11.47 31.99 10.85 Q32.12 10.22 32.08 10.18 Q32.04 10.14 31.24 9.86 Q30.43 9.58 29.11 8.91 Q27.78 8.24 27.21 8.01 Q26.63 7.79 26.17 7.68 Q25.71 7.57 25.02 7.53 Q24.33 7.49 24.10 7.55 Z"
          fill="currentColor"
        />
      )}
    </svg>
  );
}

function renderAlamahCell(raw: string): React.ReactNode {
  const trimmed = raw.trim();

  if (trimmed.includes('حَذْفُ النُّونِ')) {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 align-middle" dir="rtl">
        <span>حَذْفُ النُّونِ</span>
        <span className="inline-flex items-center gap-1 whitespace-nowrap" dir="rtl">
          <span className="font-sans text-[18px] font-light leading-none opacity-55 sm:text-[20px]">(</span>
          <DeletedCrossIcon />
          <span className="-mt-0.5 text-[21px] leading-[1.2] sm:text-[23px]">ن</span>
          <span className="font-sans text-[18px] font-light leading-none opacity-55 sm:text-[20px]">)</span>
        </span>
      </span>
    );
  }

  if (trimmed.includes('حَذْفُ حَرْفِ الْعِلَّةِ')) {
    const match = trimmed.match(/\(([^)]+)\)/);
    const deletedLetter = match ? match[1].trim() : 'و/ا/ي';
    const isMulti = deletedLetter.length > 1;
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 align-middle" dir="rtl">
        <span>حَذْفُ حَرْفِ الْعِلَّةِ</span>
        <span className="inline-flex items-center gap-1 whitespace-nowrap" dir="rtl">
          <span className="font-sans text-[18px] font-light leading-none opacity-55 sm:text-[20px]">(</span>
          <DeletedCrossIcon />
          <span
            className={
              isMulti
                ? 'font-sans text-[15px] leading-none sm:text-[16px]'
                : '-mt-0.5 text-[21px] leading-[1.2] sm:text-[23px]'
            }
          >
            {deletedLetter}
          </span>
          <span className="font-sans text-[18px] font-light leading-none opacity-55 sm:text-[20px]">)</span>
        </span>
      </span>
    );
  }

  for (const entry of HARAKAT_PREFIX_MAP) {
    if (trimmed.startsWith(entry.token)) {
      const rest = trimmed.slice(entry.token.length).trim();
      return (
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 align-middle" dir="rtl">
          <HarakatSignSvg kind={entry.kind} label={entry.label} />
          {rest ? (
            <span className="text-xl leading-[1.9] sm:text-[23px]">{rest}</span>
          ) : null}
        </span>
      );
    }
  }

  return trimmed;
}

function getCaseColorStyle(
  grammaticalCase: GrammaticalCaseType,
  theme: ThemeMode
): {
  wordColor: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
} {
  // Mandatory color mapping:
  // Marfu / Mabni / Damir -> Red
  // Majrur -> Green
  // Mansub -> Blue
  // Majzum -> Golden
  switch (grammaticalCase) {
    case 'marfu':
    case 'mabni':
    case 'damir':
      return theme === 'dark'
        ? {
            wordColor: 'text-[#F87171]',
            badgeBg: 'bg-red-950/50',
            badgeBorder: 'border-red-800/70',
            badgeText: 'text-[#F87171]',
          }
        : {
            wordColor: 'text-[#DC2626]',
            badgeBg: 'bg-red-50',
            badgeBorder: 'border-red-200',
            badgeText: 'text-[#DC2626]',
          };
    case 'majrur':
      return theme === 'dark'
        ? {
            wordColor: 'text-[#4ADE80]',
            badgeBg: 'bg-emerald-950/50',
            badgeBorder: 'border-emerald-800/70',
            badgeText: 'text-[#4ADE80]',
          }
        : {
            wordColor: 'text-[#15803D]',
            badgeBg: 'bg-emerald-50',
            badgeBorder: 'border-emerald-200',
            badgeText: 'text-[#15803D]',
          };
    case 'mansub':
      return theme === 'dark'
        ? {
            wordColor: 'text-[#60A5FA]',
            badgeBg: 'bg-blue-950/50',
            badgeBorder: 'border-blue-800/70',
            badgeText: 'text-[#60A5FA]',
          }
        : {
            wordColor: 'text-[#2563EB]',
            badgeBg: 'bg-blue-50',
            badgeBorder: 'border-blue-200',
            badgeText: 'text-[#2563EB]',
          };
    case 'majzum':
      return theme === 'dark'
        ? {
            wordColor: 'text-[#D4A853]',
            badgeBg: 'bg-amber-950/50',
            badgeBorder: 'border-amber-700/70',
            badgeText: 'text-[#D4A853]',
          }
        : {
            wordColor: 'text-[#B45309]',
            badgeBg: 'bg-amber-50',
            badgeBorder: 'border-amber-200',
            badgeText: 'text-[#B45309]',
          };
    default:
      return theme === 'dark'
        ? {
            wordColor: 'text-[#EAE4D7]',
            badgeBg: 'bg-white/5',
            badgeBorder: 'border-white/15',
            badgeText: 'text-[#EAE4D7]',
          }
        : {
            wordColor: 'text-[#1C1917]',
            badgeBg: 'bg-neutral-100',
            badgeBorder: 'border-neutral-200',
            badgeText: 'text-[#1C1917]',
          };
  }
}

function splitAnalysisLines(rawArabic: string): string[] {
  const parts = rawArabic
    .split(/\n+/)
    .map(cleanGrammarDisplayText)
    .filter(Boolean);
  if (parts.length > 0) return parts;
  const fallback = cleanGrammarDisplayText(rawArabic);
  return fallback ? [fallback] : [];
}

export const ArabicGrammarModal: React.FC<ArabicGrammarModalProps> = ({
  target,
  theme,
  onSelectWord,
  onClose,
}) => {
  const { lang, uiFontClass, copy, surahName } = useAppLanguage();
  const [analysis, setAnalysis] = useState<WordGrammarAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const wordAudioRef = useRef<HTMLAudioElement | null>(null);
  const resolvedAudioUrlRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);
  const copyTimerRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const cacheKey = target
    ? `${target.surahId}:${target.ayahNumber}:${target.wordIndex}:${target.word}:${lang}`
    : '';

  useEffect(() => {
    setCopiedLink(false);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, [cacheKey]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const stopWordAudio = useCallback(() => {
    if (wordAudioRef.current) {
      wordAudioRef.current.pause();
      wordAudioRef.current.src = '';
      wordAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      stopWordAudio();
    };
  }, [stopWordAudio]);

  const tokens = useMemo(
    () => (target ? tokenizeArabicAyah(target.fullAyahText) : []),
    [target]
  );

  const contentWords = useMemo(
    () => tokens.filter((t) => !t.isWaqf),
    [tokens]
  );

  const currentContentIdx = useMemo(
    () =>
      target
        ? contentWords.findIndex((t) => t.wordIndex === target.wordIndex)
        : -1,
    [contentWords, target]
  );

  const prevWord =
    currentContentIdx > 0 ? contentWords[currentContentIdx - 1] : null;
  const nextWord =
    currentContentIdx >= 0 && currentContentIdx < contentWords.length - 1
      ? contentWords[currentContentIdx + 1]
      : null;

  const handleGoPrevWord = useCallback(() => {
    if (!target || !prevWord) return;
    onSelectWord({
      ...target,
      wordIndex: prevWord.wordIndex,
      word: prevWord.text,
    });
  }, [target, prevWord, onSelectWord]);

  const handleGoNextWord = useCallback(() => {
    if (!target || !nextWord) return;
    onSelectWord({
      ...target,
      wordIndex: nextWord.wordIndex,
      word: nextWord.text,
    });
  }, [target, nextWord, onSelectWord]);

  useEffect(() => {
    if (!target) {
      stopWordAudio();
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleGoPrevWord();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleGoNextWord();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, onClose, stopWordAudio, handleGoPrevWord, handleGoNextWord]);

  const fetchGrammar = useCallback(async (wordTarget: ArabicWordTarget) => {
    const reqId = ++requestIdRef.current;
    resolvedAudioUrlRef.current = null;

    const key = `${wordTarget.surahId}:${wordTarget.ayahNumber}:${wordTarget.wordIndex}:${wordTarget.word}:${lang}`;
    const cached = readCachedAnalysis(key);
    if (cached) {
      setAnalysis(cached);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    setAnalysis(null);
    setErrorMsg(null);
    setLoading(true);

    try {
      const { analysis: result, resolvedAudioUrl } = await analyzeWordHybrid(
        wordTarget,
        lang
      );

      if (reqId !== requestIdRef.current) {
        return;
      }

      resolvedAudioUrlRef.current = resolvedAudioUrl;
      writeCachedAnalysis(key, result);
      setAnalysis(result);
      setLoading(false);
      setErrorMsg(null);
    } catch (err) {
      if (reqId !== requestIdRef.current) {
        return;
      }
      setErrorMsg(
        err instanceof Error ? err.message : copy.grammarFetchError
      );
      setLoading(false);
    }
  }, [lang, copy.grammarFetchError]);

  useEffect(() => {
    if (!target) return;
    stopWordAudio();
    void fetchGrammar(target);
  }, [target, fetchGrammar, stopWordAudio]);

  const handlePlayWordVoice = useCallback(() => {
    if (!target) return;
    stopWordAudio();
    setIsSpeaking(true);

    const playSpeechFallback = () => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsSpeaking(false);
        return;
      }
      try {
        const cleanedWord = stripArabicWaqf(target.word);
        const utter = new SpeechSynthesisUtterance(cleanedWord || target.word);
        utter.lang = 'ar-SA';
        utter.rate = 0.85;
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    };

    try {
      const url =
        resolvedAudioUrlRef.current ||
        getQuranWbwAudioUrl(
          target.surahId,
          target.ayahNumber,
          target.wordIndex
        );
      const audioEl = new Audio(url);
      wordAudioRef.current = audioEl;
      let settled = false;

      const timeoutId = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          audioEl.pause();
          playSpeechFallback();
        }
      }, 3500);

      audioEl.onended = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        setIsSpeaking(false);
      };
      audioEl.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        playSpeechFallback();
      };

      const p = audioEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          playSpeechFallback();
        });
      }
    } catch {
      playSpeechFallback();
    }
  }, [target, stopWordAudio]);

  const irabLines = useMemo(
    () => (analysis?.irabArabic ? splitAnalysisLines(analysis.irabArabic) : []),
    [analysis?.irabArabic]
  );

  const morphologyLines = useMemo(
    () =>
      analysis?.morphologyArabic
        ? splitAnalysisLines(analysis.morphologyArabic)
        : [],
    [analysis?.morphologyArabic]
  );

  useModalBackHandler(Boolean(target), onClose);

  if (!target) return null;

  const surface =
    theme === 'paper'
      ? 'bg-[#FBF8F1] text-[#1C1917] border-[#E2D8C5]'
      : theme === 'white'
        ? 'bg-white text-neutral-900 border-neutral-200'
        : 'bg-[#181614] text-[#EAE4D7] border-[#2D2823]';

  const cardBg =
    theme === 'paper'
      ? 'bg-[#F5EFE2]/75 border-[#E2D8C5]'
      : theme === 'white'
        ? 'bg-neutral-50 border-neutral-200'
        : 'bg-[#201D19] border-[#2E2924]';

  const subCardBg =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#E2D8C5]'
      : theme === 'white'
        ? 'bg-white border-neutral-200'
        : 'bg-[#181614] border-[#2E2924]';

  const muted =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const borderCol =
    theme === 'paper'
      ? 'border-[#E7DEC9]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2B2621]';

  const accentText =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const btnBorder =
    theme === 'paper'
      ? 'border-[#DFD5C3] hover:bg-[#EFE8D8]'
      : theme === 'white'
        ? 'border-neutral-200 hover:bg-neutral-100'
        : 'border-[#2D2823] hover:bg-[#24201C]';

  const caseStyle = getCaseColorStyle(
    analysis?.grammaticalCase ?? 'none',
    theme
  );

  const handleCopyShareLink = async () => {
    const shareUrl = `${resolveClientAppBaseUrl()}/?surah=${target.surahId}&ayah=${target.ayahNumber}&word=${target.wordIndex + 1}&lang=${lang}`;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        ok = true;
      }
    } catch {
      // Fallback below
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedLink(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedLink(false);
        copyTimerRef.current = null;
      }, 1800);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) {
      return;
    }
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const elapsed = Date.now() - start.time;

    if (elapsed > 700) return;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;

    if (dx < -55) {
      handleGoNextWord();
    } else if (dx > 55) {
      handleGoPrevWord();
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="arabic-grammar-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`${uiFontClass} flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border shadow-2xl transition-all sm:rounded-2xl ${surface}`}
      >
        {/* Section A: Surah Number, Surah Name, Ayah Number, Word Number */}
        <div
          className={`flex shrink-0 items-center justify-between gap-3 border-b px-5 py-3.5 ${borderCol}`}
        >
          <div className="min-w-0">
            <h2
              id="arabic-grammar-modal-title"
              className={
                lang === 'ar'
                  ? 'font-qpc-nastaleeq truncate text-lg font-normal leading-[1.85] sm:text-xl'
                  : `${uiFontClass} truncate text-sm font-bold sm:text-base`
              }
            >
              {copy.grammarModalTitle(
                target.surahId,
                surahName(target.surahId, target.surahName),
                target.ayahNumber,
                target.wordIndex + 1
              )}
            </h2>
            <p
              className={
                lang === 'ar'
                  ? `font-qpc-nastaleeq mt-0.5 text-sm font-normal leading-[1.7] ${muted}`
                  : `mt-0.5 text-xs ${muted}`
              }
            >
              {copy.grammarModalSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeLabel}
            className={`shrink-0 rounded-full p-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${muted}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="toc-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Section B: Full Arabic Ayah with interactive word switching */}
          <div className={`rounded-xl border px-4 py-3 ${cardBg}`}>
            <div className={`mb-1.5 text-[11px] font-medium ${muted}`}>
              {copy.grammarFullAyahPrompt}
            </div>
            <div
              dir="rtl"
              lang="ar"
              className="font-qpc-nastaleeq text-right text-[28px] leading-[2.15] sm:text-[32px]"
            >
              {tokens.map((tok, idx) => {
                if (tok.isWaqf) {
                  return (
                    <span key={`w-${idx}`} className="mx-0.5">
                      {tok.text}
                    </span>
                  );
                }
                const isSelected = tok.wordIndex === target.wordIndex;
                return (
                  <React.Fragment key={`t-${idx}`}>
                    {idx > 0 ? ' ' : ''}
                    <button
                      type="button"
                      onClick={() => {
                        if (isSelected) return;
                        onSelectWord({
                          ...target,
                          wordIndex: tok.wordIndex,
                          word: tok.text,
                        });
                      }}
                      className={`inline-block cursor-pointer rounded-md px-1.5 py-0.5 transition-colors ${
                        isSelected
                          ? theme === 'dark'
                            ? 'bg-emerald-900/70 ring-1 ring-emerald-500/60'
                            : 'bg-[#14532D]/15 ring-1 ring-[#14532D]/35'
                          : 'hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      {tok.text}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* Hero Word Focus Card (Word + Meaning + D Voice + E Root) */}
          <div className={`rounded-xl border p-4 sm:p-5 ${cardBg}`}>
            {/* Case & POS Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {analysis ? (
                  lang === 'ar' ? (
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-qpc-nastaleeq text-xl font-normal leading-[1.85] sm:text-2xl"
                    >
                      {analysis.partOfSpeechAr || analysis.partOfSpeechBn}
                    </span>
                  ) : (
                    <>
                      <span className="font-semibold">
                        {analysis.partOfSpeechBn}
                      </span>
                      <span className={muted}>·</span>
                      <span
                        dir="rtl"
                        lang="ar"
                        className={`font-qpc-nastaleeq text-xl leading-[1.85] sm:text-2xl ${muted}`}
                      >
                        {analysis.partOfSpeechAr}
                      </span>
                    </>
                  )
                ) : (
                  <span className={`font-medium ${muted}`}>
                    {copy.grammarAnalyzingShort}
                  </span>
                )}
              </div>

              {analysis && analysis.caseLabelBn && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${caseStyle.badgeBg} ${caseStyle.badgeBorder} ${caseStyle.badgeText}`}
                >
                  {(() => {
                    const m = analysis.caseLabelBn.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
                    if (!m) return analysis.caseLabelBn;
                    if (lang === 'ar' || m[1].trim() === m[2].trim()) {
                      return (
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-qpc-nastaleeq text-lg font-normal leading-[1.7] sm:text-xl"
                        >
                          {m[2]}
                        </span>
                      );
                    }
                    return (
                      <>
                        <span>{m[1]}</span>
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-qpc-nastaleeq text-lg font-normal leading-[1.7] sm:text-xl"
                        >
                          ({m[2]})
                        </span>
                      </>
                    );
                  })()}
                </span>
              )}
            </div>

            {/* Highlighted Word & Meaning */}
            <div className="my-4 text-center">
              <div
                dir="rtl"
                lang="ar"
                className={`font-qpc-nastaleeq inline-block text-5xl leading-[1.9] sm:text-[54px] ${caseStyle.wordColor}`}
              >
                {stripArabicWaqf(target.word) || target.word}
              </div>

              {loading && (
                <div className="mt-2 flex items-center justify-center gap-2 text-sm">
                  <Loader2 className={`h-4 w-4 animate-spin ${accentText}`} />
                  <span className={muted}>
                    {copy.grammarAnalyzingFull}
                  </span>
                </div>
              )}

              {!loading && analysis && (
                <div className="mt-1.5">
                  <div
                    className={
                      lang === 'ar'
                        ? 'font-qpc-nastaleeq text-2xl font-normal leading-[1.9] sm:text-[26px]'
                        : 'text-lg font-bold sm:text-xl'
                    }
                  >
                    {cleanGrammarDisplayText(analysis.meaningBn)}
                  </div>
                  <div
                    className={`mt-1 ${
                      lang === 'ar'
                        ? 'font-qpc-nastaleeq text-base leading-[1.85] sm:text-lg'
                        : 'text-xs sm:text-sm'
                    } ${muted}`}
                  >
                    {copy.grammarRolePrefix}{' '}
                    <span
                      className={`${
                        lang === 'ar' ? 'font-normal' : 'font-semibold'
                      } ${caseStyle.badgeText}`}
                    >
                      {analysis.grammaticalRoleBn}
                    </span>
                    {analysis.grammaticalRoleAr && lang !== 'ar' ? (
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-qpc-nastaleeq ms-1.5 inline-block text-xl leading-[1.85] sm:text-2xl"
                      >
                        ({analysis.grammaticalRoleAr})
                      </span>
                    ) : null}
                  </div>
                </div>
              )}
            </div>

            {/* Offline Arabic Synonyms & Antonyms (side-by-side on larger screens when both exist) */}
            {!loading &&
              ((analysis?.synonyms && analysis.synonyms.length > 0) ||
                (analysis?.antonyms && analysis.antonyms.length > 0)) && (
                <div
                  className={`mb-2.5 grid gap-2.5 ${
                    analysis.synonyms?.length && analysis.antonyms?.length
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1'
                  }`}
                >
                  {analysis.synonyms && analysis.synonyms.length > 0 && (
                    <div
                      className={`flex h-full flex-col items-center justify-start gap-1.5 rounded-lg border px-3.5 py-2.5 text-center ${subCardBg}`}
                    >
                      <span className={`text-[11px] font-medium leading-tight ${muted}`}>
                        {lang === 'ar' ? (
                          copy.grammarSynonymsLabel
                        ) : (
                          <>
                            {copy.grammarSynonymsLabel} ·{' '}
                            <span className="font-qpc-nastaleeq text-base leading-none">
                              المُتَرَادِفَاتُ
                            </span>
                          </>
                        )}
                      </span>
                      <div
                        dir="rtl"
                        lang="ar"
                        className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1.5"
                      >
                        {analysis.synonyms.map((synWord, idx) => (
                          <React.Fragment key={`${synWord}-${idx}`}>
                            {idx > 0 && (
                              <span
                                aria-hidden="true"
                                className={`select-none text-sm leading-none ${muted}`}
                              >
                                ·
                              </span>
                            )}
                            <span
                              className={`font-qpc-nastaleeq whitespace-nowrap text-3xl font-normal leading-[1.9] sm:text-[32px] ${accentText}`}
                            >
                              {synWord}
                            </span>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  )}

                  {analysis.antonyms && analysis.antonyms.length > 0 && (
                    <div
                      className={`flex h-full flex-col items-center justify-start gap-1.5 rounded-lg border px-3.5 py-2.5 text-center ${subCardBg}`}
                    >
                      <span className={`text-[11px] font-medium leading-tight ${muted}`}>
                        {lang === 'ar' ? (
                          copy.grammarAntonymsLabel
                        ) : (
                          <>
                            {copy.grammarAntonymsLabel} ·{' '}
                            <span className="font-qpc-nastaleeq text-base leading-none">
                              الضِّدُّ
                            </span>
                          </>
                        )}
                      </span>
                      <div
                        dir="rtl"
                        lang="ar"
                        className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1.5"
                      >
                        {analysis.antonyms.map((antWord, idx) => (
                          <React.Fragment key={`${antWord}-${idx}`}>
                            {idx > 0 && (
                              <span
                                aria-hidden="true"
                                className={`select-none text-sm leading-none ${muted}`}
                              >
                                ·
                              </span>
                            )}
                            <span
                              className={`font-qpc-nastaleeq whitespace-nowrap text-3xl font-normal leading-[1.9] sm:text-[32px] ${
                                theme === 'dark'
                                  ? 'text-amber-300'
                                  : 'text-[#92400E]'
                              }`}
                            >
                              {antWord}
                            </span>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

            {/* Section D (Voice Play Icon) & Section E (Root + Lemma beside voice button) */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
              <div
                className={`flex flex-col justify-center rounded-lg border px-3 py-2.5 text-center ${subCardBg}`}
              >
                <span className={`text-[11px] font-medium ${muted}`}>
                  {copy.grammarLemmaLabel}
                </span>
                <span
                  dir="rtl"
                  lang="ar"
                  className={`font-qpc-nastaleeq mt-1 text-3xl font-normal leading-[1.95] ${accentText}`}
                >
                  {loading ? '···' : analysis?.lemma || '—'}
                </span>
              </div>

              <div
                className={`flex flex-col justify-center rounded-lg border px-3 py-2.5 text-center ${subCardBg}`}
              >
                <span className={`text-[11px] font-medium ${muted}`}>
                  {lang === 'ar' ? (
                    copy.grammarRootLabel
                  ) : (
                    <>
                      {copy.grammarRootLabel} ·{' '}
                      <span className="font-qpc-nastaleeq text-base">
                        الجذر
                      </span>
                    </>
                  )}
                </span>
                <span
                  dir="rtl"
                  lang="ar"
                  className={`font-qpc-nastaleeq mt-1 text-3xl font-normal leading-[1.95] tracking-wider ${accentText}`}
                >
                  {loading ? '···' : analysis?.root || '—'}
                </span>
              </div>

              <button
                type="button"
                onClick={handlePlayWordVoice}
                aria-label={copy.grammarPlayVoiceAria}
                title={copy.grammarPlayVoiceAria}
                className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 transition-colors sm:px-5 ${subCardBg} ${
                  isSpeaking
                    ? theme === 'dark'
                      ? 'border-emerald-500 text-emerald-400'
                      : 'border-[#14532D] text-[#14532D]'
                    : theme === 'dark'
                      ? 'hover:bg-[#29241F]'
                      : 'hover:bg-black/[0.04]'
                }`}
              >
                <Volume2
                  className={`h-5 w-5 ${isSpeaking ? 'animate-pulse' : ''}`}
                />
                <span className="text-xs font-semibold sm:hidden">
                  {copy.grammarListenVoiceMobile}
                </span>
              </button>
            </div>
          </div>

          {/* Error Banner with Real Retry */}
          {errorMsg && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400/50 bg-red-50 px-4 py-3 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300 sm:text-sm">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => void fetchGrammar(target)}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-400/60 px-3 py-1 text-xs font-semibold transition-colors hover:bg-red-100 dark:hover:bg-red-900/40"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{copy.grammarRetryBtn}</span>
              </button>
            </div>
          )}

          {/* Section C: Verb Baab & Conjugation (Madi - Mudari + Sarf forms) */}
          {!loading && analysis?.isVerb && analysis.verbDetails && (
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold sm:text-sm">
                    {copy.grammarSarfCardTitle}{' '}
                    {lang !== 'ar' && (
                      <>
                        <span className="font-qpc-nastaleeq text-lg font-normal">
                          الصرف
                        </span>{' '}
                      </>
                    )}
                    {copy.grammarSarfCardSuffix}
                  </div>
                  {analysis.verbDetails.babName && (
                    <div
                      className={`mt-0.5 ${
                        lang === 'ar'
                          ? 'font-qpc-nastaleeq text-base font-normal leading-[1.8]'
                          : 'text-xs font-semibold'
                      } ${accentText}`}
                    >
                      {(() => {
                        const m = analysis.verbDetails.babName.match(
                          /^(.*?)\s*\(([^)]+)\)(.*)$/
                        );
                        if (!m) return analysis.verbDetails.babName;
                        return (
                          <>
                            <span>{m[1]} </span>
                            <span
                              dir="rtl"
                              lang="ar"
                              className="font-qpc-nastaleeq text-lg font-normal leading-[1.7] sm:text-xl"
                            >
                              ({m[2]})
                            </span>
                            <span>{m[3]}</span>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {analysis.verbDetails.madi && analysis.verbDetails.mudari && (
                  <div
                    dir="rtl"
                    lang="ar"
                    className={`font-qpc-nastaleeq rounded-md border px-3 py-1 text-2xl leading-[1.95] sm:text-[26px] ${subCardBg}`}
                  >
                    ({analysis.verbDetails.madi}
                    <span className="font-ui-sans mx-1.5 text-base">—</span>
                    {analysis.verbDetails.mudari})
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  {
                    label: copy.grammarSarfMadi,
                    meaning: copy.grammarSarfMadiMeaning,
                    labelAr: 'الماضي',
                    val: analysis.verbDetails.madi,
                  },
                  {
                    label: copy.grammarSarfMudari,
                    meaning: copy.grammarSarfMudariMeaning,
                    labelAr: 'المضارع',
                    val: analysis.verbDetails.mudari,
                  },
                  {
                    label: copy.grammarSarfAmr,
                    meaning: copy.grammarSarfAmrMeaning,
                    labelAr: 'الأمر',
                    val: analysis.verbDetails.amr,
                  },
                  {
                    label: copy.grammarSarfFail,
                    meaning: copy.grammarSarfFailMeaning,
                    labelAr: 'اسم الفاعل',
                    val: analysis.verbDetails.activeParticiple,
                  },
                  {
                    label: copy.grammarSarfMaful,
                    meaning: copy.grammarSarfMafulMeaning,
                    labelAr: 'اسم المفعول',
                    val: analysis.verbDetails.passiveParticiple,
                  },
                  {
                    label: copy.grammarSarfMasdar,
                    meaning: copy.grammarSarfMasdarMeaning,
                    labelAr: 'المصدر',
                    val: analysis.verbDetails.masdar,
                  },
                ].map((item) => (
                  <div
                    key={item.labelAr}
                    className={`rounded-lg border px-3 py-2.5 text-center ${subCardBg}`}
                  >
                    <div className={`text-[11px] leading-snug ${muted}`}>
                      {lang === 'ar' ? (
                        <>
                          {item.label} ({item.meaning})
                        </>
                      ) : (
                        <>
                          {item.label} ·{' '}
                          <span className="font-qpc-nastaleeq text-base">
                            {item.labelAr}
                          </span>{' '}
                          ({item.meaning})
                        </>
                      )}
                    </div>
                    <div
                      dir="rtl"
                      lang="ar"
                      className="font-qpc-nastaleeq mt-1 text-[26px] font-normal leading-[1.95] sm:text-3xl"
                    >
                      {item.val || '—'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sentence / Clause Structure: Jumla Ismiyyah vs Jumla Fi'liyyah */}
          {!loading && analysis?.clauseInfo && (
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold sm:text-sm">
                  {copy.grammarClauseTypeTitle}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                    analysis.clauseInfo.clauseType === 'filiyyah'
                      ? theme === 'dark'
                        ? 'border-sky-700/70 bg-sky-950/50 text-sky-300'
                        : 'border-sky-200 bg-sky-50 text-sky-800'
                      : theme === 'dark'
                        ? 'border-emerald-700/70 bg-emerald-950/50 text-emerald-300'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {lang === 'ar' ? (
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-qpc-nastaleeq text-lg font-normal leading-[1.7] sm:text-xl"
                    >
                      {analysis.clauseInfo.labelAr || analysis.clauseInfo.labelBn}
                    </span>
                  ) : (
                    <>
                      <span>{analysis.clauseInfo.labelBn}</span>
                      <span>·</span>
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-qpc-nastaleeq text-lg font-normal leading-[1.7] sm:text-xl"
                      >
                        {analysis.clauseInfo.labelAr}
                      </span>
                    </>
                  )}
                </span>
              </div>

              {(analysis.clauseInfo.clauseWords?.length ||
                analysis.clauseInfo.clauseArabic) && (
                <div
                  dir="rtl"
                  lang="ar"
                  className={`font-qpc-nastaleeq rounded-lg border px-4 py-3 text-right text-2xl leading-[2.15] sm:text-[28px] ${subCardBg}`}
                >
                  {analysis.clauseInfo.clauseWords &&
                  analysis.clauseInfo.clauseWords.length > 0
                    ? analysis.clauseInfo.clauseWords.map((cw, idx) => {
                        const cwStyle = getCaseColorStyle(cw.grammaticalCase, theme);
                        const nextWordIdx =
                          typeof cw.wordIndex === 'number' ? cw.wordIndex : null;
                        const isClickable = nextWordIdx !== null;
                        return (
                          <React.Fragment key={`cw-${idx}`}>
                            {idx > 0 ? ' ' : ''}
                            <button
                              type="button"
                              disabled={!isClickable}
                              onClick={() => {
                                if (cw.isSelected || nextWordIdx === null) return;
                                const matchedTok = contentWords.find(
                                  (t) => t.wordIndex === nextWordIdx
                                );
                                onSelectWord({
                                  ...target,
                                  wordIndex: nextWordIdx,
                                  word: matchedTok?.text ?? cw.text,
                                });
                              }}
                              className={`inline-block rounded-md px-1 py-0.5 transition-colors ${
                                isClickable ? 'cursor-pointer' : 'cursor-default'
                              } ${
                                cw.grammaticalCase === 'none'
                                  ? ''
                                  : cwStyle.wordColor
                              } ${
                                cw.isSelected
                                  ? theme === 'dark'
                                    ? 'bg-white/[0.08] ring-1 ring-white/20'
                                    : 'bg-black/[0.05] ring-1 ring-black/15'
                                  : isClickable
                                    ? 'hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
                                    : ''
                              }`}
                            >
                              {cw.text}
                            </button>
                          </React.Fragment>
                        );
                      })
                    : analysis.clauseInfo.clauseArabic}
                </div>
              )}

              <p
                className={`mt-2.5 ${
                  lang === 'ar'
                    ? 'font-qpc-nastaleeq text-base font-normal leading-[1.95] sm:text-lg'
                    : 'text-xs leading-relaxed sm:text-sm'
                } ${muted}`}
              >
                {cleanGrammarDisplayText(analysis.clauseInfo.reasonBn)}
              </p>
            </div>
          )}

          {/* Selected Word Arabic Grammar Table (formerly Al-'Asr View) */}
          {!loading &&
            analysis?.alAsrView &&
            analysis.alAsrView.length > 0 &&
            (() => {
              const cols = analysis.alAsrView;
              const getReasonKind = (col: (typeof cols)[number]): 'adad' | 'sabab' => {
                if (col.reasonKind === 'adad' || col.reasonKind === 'sabab') {
                  return col.reasonKind;
                }
                const highlight = col.reasonHighlight?.trim() ?? '';
                if (
                  highlight === 'مُفْرَدٌ' ||
                  highlight === 'مُثَنًّى' ||
                  highlight === 'جَمْعُ تَكْسِيرٍ' ||
                  highlight === 'جَمْعُ الْمُذَكَّرِ السَّالِمُ' ||
                  highlight === 'جَمْعُ الْمُؤَنَّثِ السَّالِمُ'
                ) {
                  return 'adad';
                }
                return 'sabab';
              };
              const hasHal = cols.some((c) => Boolean(c.halAlKalimah?.trim()));
              const hasHukm = cols.some((c) => Boolean(c.hukmuha?.trim()));
              const hasAlamah = cols.some((c) => Boolean(c.alamatuha?.trim()));
              const hasAdad = cols.some(
                (c) =>
                  Boolean(c.reasonPrefix?.trim() || c.reasonHighlight?.trim()) &&
                  getReasonKind(c) === 'adad'
              );
              const hasSabab = cols.some(
                (c) =>
                  Boolean(c.reasonPrefix?.trim() || c.reasonHighlight?.trim()) &&
                  getReasonKind(c) === 'sabab'
              );

              return (
                <div className={`rounded-xl border p-4 ${cardBg}`}>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold sm:text-sm">
                      {copy.grammarWordTableTitle}
                    </span>
                    <span className={`text-[11px] font-medium ${muted}`}>
                      {copy.grammarWordTableSubtitle}
                    </span>
                  </div>

                  <div
                    className={`overflow-x-auto rounded-lg border ${borderCol} ${subCardBg}`}
                  >
                    <table
                      dir="rtl"
                      lang="ar"
                      className="font-qpc-nastaleeq w-full border-collapse text-center font-normal"
                    >
                      <thead>
                        <tr
                          className={`border-b ${borderCol} ${
                            theme === 'dark' ? 'bg-white/[0.02]' : 'bg-black/[0.015]'
                          }`}
                        >
                          <th
                            scope="col"
                            className={`w-[130px] px-3 py-2 text-right text-xl font-normal leading-[1.9] whitespace-nowrap sm:w-[165px] sm:text-2xl ${muted} ${
                              theme === 'dark' ? 'bg-white/[0.03]' : 'bg-black/[0.025]'
                            }`}
                          >
                            الْكَلِمَةُ
                          </th>
                          {cols.map((col, idx) => {
                            const colStyle = getCaseColorStyle(col.grammaticalCase, theme);
                            return (
                              <th
                                key={`seg-${idx}`}
                                scope="col"
                                className={`border-s px-3 py-2 text-2xl font-normal leading-[2.05] sm:text-[28px] ${borderCol} ${
                                  col.grammaticalCase === 'none' ? '' : colStyle.wordColor
                                }`}
                              >
                                {col.segmentText}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody
                        className={`divide-y ${
                          theme === 'dark' ? 'divide-white/[0.08]' : 'divide-black/[0.08]'
                        }`}
                      >
                        {/* Row 1: حال الكلمة */}
                        {hasHal && (
                          <tr>
                            <th
                              scope="row"
                              className={`w-[130px] px-3 py-2 text-right text-xl font-normal leading-[1.95] whitespace-nowrap sm:w-[165px] sm:text-2xl ${
                                theme === 'dark' ? 'bg-white/[0.03]' : 'bg-black/[0.025]'
                              }`}
                            >
                              حَالُ الْكَلِمَةِ
                            </th>
                            {cols.map((col, idx) => (
                              <td
                                key={`hal-${idx}`}
                                className={`border-s px-3 py-2 text-xl font-normal leading-[2.0] sm:text-[24px] ${borderCol}`}
                              >
                                {col.halAlKalimah || ''}
                              </td>
                            ))}
                          </tr>
                        )}

                        {/* Row 2: حكمها */}
                        {hasHukm && (
                          <tr>
                            <th
                              scope="row"
                              className={`w-[130px] px-3 py-2 text-right text-xl font-normal leading-[1.95] whitespace-nowrap sm:w-[165px] sm:text-2xl ${
                                theme === 'dark' ? 'bg-white/[0.03]' : 'bg-black/[0.025]'
                              }`}
                            >
                              حُكْمُهَا
                            </th>
                            {cols.map((col, idx) => {
                              const colStyle = getCaseColorStyle(col.grammaticalCase, theme);
                              return (
                                <td
                                  key={`hukm-${idx}`}
                                  className={`border-s px-3 py-2 text-xl font-normal leading-[2.0] sm:text-[24px] ${borderCol}`}
                                >
                                  {col.hukmuha ? (
                                    <span
                                      className={
                                        col.grammaticalCase === 'none'
                                          ? ''
                                          : colStyle.badgeText
                                      }
                                    >
                                      {col.hukmuha}
                                    </span>
                                  ) : null}
                                </td>
                              );
                            })}
                          </tr>
                        )}

                        {/* Row 3: علامتها */}
                        {hasAlamah && (
                          <tr>
                            <th
                              scope="row"
                              className={`w-[130px] px-3 py-2 text-right text-xl font-normal leading-[1.95] whitespace-nowrap sm:w-[165px] sm:text-2xl ${
                                theme === 'dark' ? 'bg-white/[0.03]' : 'bg-black/[0.025]'
                              }`}
                            >
                              عَلَامَتُهَا
                            </th>
                            {cols.map((col, idx) => {
                              const colStyle = getCaseColorStyle(col.grammaticalCase, theme);
                              const isCompactMark = Boolean(
                                col.alamatuha && col.alamatuha.trim().length <= 3
                              );
                              return (
                                <td
                                  key={`alamah-${idx}`}
                                  className={`border-s px-3 py-2 font-normal leading-[1.95] ${borderCol}`}
                                >
                                  {col.alamatuha ? (
                                    <span
                                      className={`inline-block ${
                                        isCompactMark
                                          ? 'text-3xl leading-[1.7] sm:text-[34px]'
                                          : 'text-xl leading-[2.0] sm:text-[24px]'
                                      } ${
                                        col.grammaticalCase === 'none'
                                          ? ''
                                          : colStyle.badgeText
                                      }`}
                                    >
                                      {renderAlamahCell(col.alamatuha)}
                                    </span>
                                  ) : null}
                                </td>
                              );
                            })}
                          </tr>
                        )}

                        {/* Row 4: عددها (when grammatical number is shown) */}
                        {hasAdad && (
                          <tr>
                            <th
                              scope="row"
                              className={`w-[130px] px-3 py-2 text-right text-xl font-normal leading-[1.95] whitespace-nowrap sm:w-[165px] sm:text-2xl ${
                                theme === 'dark' ? 'bg-white/[0.03]' : 'bg-black/[0.025]'
                              }`}
                            >
                              عَدَدُهَا
                            </th>
                            {cols.map((col, idx) => {
                              const colStyle = getCaseColorStyle(col.grammaticalCase, theme);
                              const showAdad =
                                getReasonKind(col) === 'adad' &&
                                Boolean(col.reasonPrefix || col.reasonHighlight);
                              return (
                                <td
                                  key={`adad-${idx}`}
                                  className={`border-s px-3 py-2 text-xl font-normal leading-[2.0] sm:text-[24px] ${borderCol}`}
                                >
                                  {showAdad ? (
                                    <span>
                                      {col.reasonPrefix && <span>{col.reasonPrefix}</span>}
                                      {col.reasonHighlight && (
                                        <span
                                          className={
                                            col.grammaticalCase === 'none'
                                              ? ''
                                              : colStyle.badgeText
                                          }
                                        >
                                          {col.reasonHighlight}
                                        </span>
                                      )}
                                    </span>
                                  ) : null}
                                </td>
                              );
                            })}
                          </tr>
                        )}

                        {/* Row 5: سببها (when grammatical reason is shown) */}
                        {hasSabab && (
                          <tr>
                            <th
                              scope="row"
                              className={`w-[130px] px-3 py-2 text-right text-xl font-normal leading-[1.95] whitespace-nowrap sm:w-[165px] sm:text-2xl ${
                                theme === 'dark' ? 'bg-white/[0.03]' : 'bg-black/[0.025]'
                              }`}
                            >
                              سَبَبُهَا
                            </th>
                            {cols.map((col, idx) => {
                              const colStyle = getCaseColorStyle(col.grammaticalCase, theme);
                              const showSabab =
                                getReasonKind(col) === 'sabab' &&
                                Boolean(col.reasonPrefix || col.reasonHighlight);
                              return (
                                <td
                                  key={`sabab-${idx}`}
                                  className={`border-s px-3 py-2 text-xl font-normal leading-[2.0] sm:text-[24px] ${borderCol}`}
                                >
                                  {showSabab ? (
                                    <span>
                                      {col.reasonPrefix && <span>{col.reasonPrefix}</span>}
                                      {col.reasonHighlight && (
                                        <span
                                          className={
                                            col.grammaticalCase === 'none'
                                              ? ''
                                              : colStyle.badgeText
                                          }
                                        >
                                          {col.reasonHighlight}
                                        </span>
                                      )}
                                    </span>
                                  ) : null}
                                </td>
                              );
                            })}
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

          {/* Detailed Arabic I'rab (Line-by-Line) & Localized Explanation */}
          {!loading && analysis && (
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold sm:text-sm">
                  {copy.grammarIrabCardTitle}{' '}
                  {lang !== 'ar' && (
                    <>
                      <span className="font-qpc-nastaleeq text-lg font-normal">
                        الإعراب
                      </span>{' '}
                    </>
                  )}
                  {copy.grammarIrabCardSuffix}
                </span>
                <span className={`text-[11px] font-medium ${muted}`}>
                  {cacheKey ? copy.grammarIrabMethodology : ''}
                </span>
              </div>

              {irabLines.length > 0 && (
                <div
                  dir="rtl"
                  lang="ar"
                  className={`font-qpc-nastaleeq divide-y rounded-lg border px-4 py-1 text-right text-2xl leading-[2.15] sm:text-[27px] ${
                    theme === 'dark'
                      ? 'divide-white/[0.06]'
                      : 'divide-black/[0.06]'
                  } ${subCardBg}`}
                >
                  {irabLines.map((clause, i) => (
                    <div key={i} className="py-2 leading-[2.15]">
                      {clause}
                    </div>
                  ))}
                </div>
              )}

              {analysis.irabExplanationBn?.trim() && (
                <p
                  className={`mt-3 text-justify ${
                    lang === 'ar'
                      ? 'font-qpc-nastaleeq text-base font-normal leading-[1.95] sm:text-lg'
                      : 'text-xs leading-relaxed sm:text-sm'
                  } ${muted}`}
                >
                  {cleanGrammarDisplayText(analysis.irabExplanationBn)}
                </p>
              )}
            </div>
          )}

          {/* Detailed Arabic Morphology / Sarf (Line-by-Line) & Localized Explanation */}
          {!loading &&
            analysis &&
            (morphologyLines.length > 0 ||
              Boolean(analysis.morphologyExplanationBn?.trim())) && (
              <div className={`rounded-xl border p-4 ${cardBg}`}>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold sm:text-sm">
                    {copy.grammarMorphCardTitle}{' '}
                    {lang !== 'ar' && (
                      <>
                        <span className="font-qpc-nastaleeq text-lg font-normal">
                          الصرف
                        </span>{' '}
                      </>
                    )}
                    {copy.grammarMorphCardSuffix}
                  </span>
                  <span className={`text-[11px] font-medium ${muted}`}>
                    {copy.grammarMorphCardSub}
                  </span>
                </div>

                {morphologyLines.length > 0 && (
                  <div
                    dir="rtl"
                    lang="ar"
                    className={`font-qpc-nastaleeq divide-y rounded-lg border px-4 py-1 text-right text-2xl leading-[2.15] sm:text-[27px] ${
                      theme === 'dark'
                        ? 'divide-white/[0.06]'
                        : 'divide-black/[0.06]'
                    } ${subCardBg}`}
                  >
                    {morphologyLines.map((line, i) => (
                      <div key={i} className="py-2 leading-[2.15]">
                        {line}
                      </div>
                    ))}
                  </div>
                )}

                {analysis.morphologyExplanationBn?.trim() && (
                  <p
                    className={`mt-3 text-justify ${
                      lang === 'ar'
                        ? 'font-qpc-nastaleeq text-base font-normal leading-[1.95] sm:text-lg'
                        : 'text-xs leading-relaxed sm:text-sm'
                    } ${muted}`}
                  >
                    {cleanGrammarDisplayText(analysis.morphologyExplanationBn)}
                  </p>
                )}
              </div>
            )}

          {/* Case Color Legend */}
          <div
            className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1 text-[11px] ${muted}`}
          >
            <span className="inline-flex items-center gap-1">
              <span
                className={`font-bold ${
                  theme === 'dark' ? 'text-[#F87171]' : 'text-[#DC2626]'
                }`}
              >
                ●
              </span>
              {copy.grammarLegendMarfu}
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`font-bold ${
                  theme === 'dark' ? 'text-[#4ADE80]' : 'text-[#15803D]'
                }`}
              >
                ●
              </span>
              {copy.grammarLegendMajrur}
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`font-bold ${
                  theme === 'dark' ? 'text-[#60A5FA]' : 'text-[#2563EB]'
                }`}
              >
                ●
              </span>
              {copy.grammarLegendMansub}
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`font-bold ${
                  theme === 'dark' ? 'text-[#D4A853]' : 'text-[#B45309]'
                }`}
              >
                ●
              </span>
              {copy.grammarLegendMajzum}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-t px-3.5 py-3 sm:px-5 ${borderCol}`}
        >
          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:px-3.5 sm:text-sm ${btnBorder}`}
          >
            {copiedLink ? (
              <Check className={`h-3.5 w-3.5 ${accentText}`} />
            ) : (
              <Link2 className="h-3.5 w-3.5" />
            )}
            <span>{copiedLink ? copy.grammarLinkCopied : copy.grammarCopyLink}</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleGoPrevWord}
              disabled={!prevWord}
              aria-label={copy.grammarPrevWord}
              title={copy.grammarPrevWord}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:px-3 sm:text-sm ${btnBorder}`}
            >
              <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span className="hidden sm:inline">{copy.grammarPrevWord}</span>
            </button>
            <button
              type="button"
              onClick={handleGoNextWord}
              disabled={!nextWord}
              aria-label={copy.grammarNextWord}
              title={copy.grammarNextWord}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:px-3 sm:text-sm ${btnBorder}`}
            >
              <span className="hidden sm:inline">{copy.grammarNextWord}</span>
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold text-white transition-colors sm:px-5 sm:text-sm ${
              theme === 'dark'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-[#1F6B3B] hover:bg-[#16532D]'
            }`}
          >
            {copy.closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
