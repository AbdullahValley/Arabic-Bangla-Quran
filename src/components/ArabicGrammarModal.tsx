import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, RefreshCw, Volume2, X } from 'lucide-react';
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
import { toBengaliDigits } from '../utils/quranMerge';

interface ArabicGrammarModalProps {
  target: ArabicWordTarget | null;
  theme: ThemeMode;
  onSelectWord: (nextTarget: ArabicWordTarget) => void;
  onClose: () => void;
}

const GRAMMAR_STORAGE_KEY = 'quran_word_grammar_v1';
const MAX_CACHED_WORDS = 300;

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

function splitIrabLines(irabArabic: string): string[] {
  const parts = irabArabic
    .split(/[،,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [irabArabic.trim()].filter(Boolean);
}

export const ArabicGrammarModal: React.FC<ArabicGrammarModalProps> = ({
  target,
  theme,
  onSelectWord,
  onClose,
}) => {
  const [analysis, setAnalysis] = useState<WordGrammarAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const wordAudioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const cacheKey = target
    ? `${target.surahId}:${target.ayahNumber}:${target.wordIndex}:${target.word}`
    : '';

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
      abortControllerRef.current?.abort();
    };
  }, [stopWordAudio]);

  useEffect(() => {
    if (!target) {
      stopWordAudio();
      abortControllerRef.current?.abort();
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, onClose, stopWordAudio]);

  const fetchGrammar = useCallback(async (wordTarget: ArabicWordTarget) => {
    const reqId = ++requestIdRef.current;
    abortControllerRef.current?.abort();

    const key = `${wordTarget.surahId}:${wordTarget.ayahNumber}:${wordTarget.wordIndex}:${wordTarget.word}`;
    const cached = readCachedAnalysis(key);
    if (cached) {
      setAnalysis(cached);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 25000);

    setAnalysis(null);
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch('/api/grammar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          surahId: wordTarget.surahId,
          surahName: wordTarget.surahName,
          ayahNumber: wordTarget.ayahNumber,
          wordIndex: wordTarget.wordIndex,
          word: wordTarget.word,
          fullAyahText: wordTarget.fullAyahText,
        }),
      });

      const rawText = await res.text();
      let payload: WordGrammarAnalysis | { error?: string };
      try {
        payload = JSON.parse(rawText) as WordGrammarAnalysis | { error?: string };
      } catch {
        throw new Error('সার্ভার থেকে সঠিক ফরম্যাটে তথ্য আসেনি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }

      if (!res.ok) {
        const msg =
          payload && typeof payload === 'object' && 'error' in payload && payload.error
            ? payload.error
            : 'ব্যাকরণ বিশ্লেষণ লোড করা যায়নি।';
        throw new Error(msg);
      }

      const result = payload as WordGrammarAnalysis;
      if (!result || typeof result !== 'object' || typeof result.meaningBn !== 'string') {
        throw new Error('অসম্পূর্ণ ব্যাকরণ তথ্য পাওয়া গেছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }

      writeCachedAnalysis(key, result);
      if (reqId === requestIdRef.current) {
        setAnalysis(result);
        setLoading(false);
        setErrorMsg(null);
      }
    } catch (err) {
      if (reqId !== requestIdRef.current) {
        return;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (timedOut) {
          setErrorMsg('বিশ্লেষণ করতে বেশি সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
          setLoading(false);
        }
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'আরবি ব্যাকরণ বিশ্লেষণ আনতে সমস্যা হয়েছে।'
      );
      setLoading(false);
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    if (!target) return;
    stopWordAudio();
    void fetchGrammar(target);
    return () => {
      abortControllerRef.current?.abort();
    };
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
      const url = getQuranWbwAudioUrl(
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

  const tokens = useMemo(
    () => (target ? tokenizeArabicAyah(target.fullAyahText) : []),
    [target]
  );

  const irabLines = useMemo(
    () => (analysis?.irabArabic ? splitIrabLines(analysis.irabArabic) : []),
    [analysis?.irabArabic]
  );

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

  const caseStyle = getCaseColorStyle(
    analysis?.grammaticalCase ?? 'none',
    theme
  );

  const wordNumBn = toBengaliDigits(target.wordIndex + 1);
  const ayahNumBn = toBengaliDigits(target.ayahNumber);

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
        className={`font-book-serif flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border shadow-2xl transition-all sm:rounded-2xl ${surface}`}
      >
        {/* Section A: Surah Number, Surah Name, Ayah Number, Word Number */}
        <div
          className={`flex items-center justify-between gap-3 border-b px-5 py-3.5 ${borderCol}`}
        >
          <div className="min-w-0">
            <h2
              id="arabic-grammar-modal-title"
              className="font-book-serif truncate text-sm font-bold sm:text-base"
            >
              সূরা {target.surahSerialBn} · {target.surahName} · আয়াত{' '}
              {ayahNumBn} · শব্দ {wordNumBn}
            </h2>
            <p className={`mt-0.5 text-xs ${muted}`}>
              শব্দ বিশ্লেষণ, রূপতত্ত্ব (সরফ) ও ব্যাকরণ (ই&apos;রাব)
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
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
              সম্পূর্ণ আয়াত (যেকোনো শব্দে ক্লিক করে বিশ্লেষণ বদলান):
            </div>
            <div
              dir="rtl"
              lang="ar"
              className="font-qpc-nastaleeq quran-text text-right text-2xl leading-[2.1] sm:text-[28px]"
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
                  <>
                    <span className="font-semibold">
                      {analysis.partOfSpeechBn}
                    </span>
                    <span className={muted}>·</span>
                    <span
                      dir="rtl"
                      lang="ar"
                      className={`font-arabic text-sm ${muted}`}
                    >
                      {analysis.partOfSpeechAr}
                    </span>
                  </>
                ) : (
                  <span className={`font-medium ${muted}`}>
                    ব্যাকরণ বিশ্লেষণ...
                  </span>
                )}
              </div>

              {analysis && analysis.caseLabelBn && (
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${caseStyle.badgeBg} ${caseStyle.badgeBorder} ${caseStyle.badgeText}`}
                >
                  {analysis.caseLabelBn}
                </span>
              )}
            </div>

            {/* Highlighted Word & Meaning */}
            <div className="my-4 text-center">
              <div
                dir="rtl"
                lang="ar"
                className={`font-qpc-nastaleeq quran-text inline-block text-4xl leading-[1.85] sm:text-5xl ${caseStyle.wordColor}`}
              >
                {stripArabicWaqf(target.word) || target.word}
              </div>

              {loading && (
                <div className="mt-2 flex items-center justify-center gap-2 text-sm">
                  <Loader2 className={`h-4 w-4 animate-spin ${accentText}`} />
                  <span className={muted}>
                    শব্দের অর্থ, সরফ ও ই&apos;রাব বিশ্লেষণ করা হচ্ছে...
                  </span>
                </div>
              )}

              {!loading && analysis && (
                <div className="mt-1.5">
                  <div className="text-lg font-bold sm:text-xl">
                    {analysis.meaningBn}
                  </div>
                  <div className={`mt-1 text-xs sm:text-sm ${muted}`}>
                    বাক্যে ভূমিকা:{' '}
                    <span className={`font-semibold ${caseStyle.badgeText}`}>
                      {analysis.grammaticalRoleBn}
                    </span>
                    {analysis.grammaticalRoleAr ? (
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic ml-1.5 text-sm"
                      >
                        ({analysis.grammaticalRoleAr})
                      </span>
                    ) : null}
                  </div>
                </div>
              )}
            </div>

            {/* Section D (Voice Play Icon) & Section E (Root + Lemma beside voice button) */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
              <div
                className={`flex flex-col justify-center rounded-lg border px-3 py-2 text-center ${subCardBg}`}
              >
                <span className={`text-[11px] font-medium ${muted}`}>
                  মূল রূপ (Lemma)
                </span>
                <span
                  dir="rtl"
                  lang="ar"
                  className={`font-arabic mt-0.5 text-lg font-normal ${accentText}`}
                >
                  {loading ? '···' : analysis?.lemma || '—'}
                </span>
              </div>

              <div
                className={`flex flex-col justify-center rounded-lg border px-3 py-2 text-center ${subCardBg}`}
              >
                <span className={`text-[11px] font-medium ${muted}`}>
                  রুট অক্ষর (الجذر)
                </span>
                <span
                  dir="rtl"
                  lang="ar"
                  className={`font-arabic mt-0.5 text-lg font-normal tracking-wider ${accentText}`}
                >
                  {loading ? '···' : analysis?.root || '—'}
                </span>
              </div>

              <button
                type="button"
                onClick={handlePlayWordVoice}
                aria-label="শব্দের আরবি উচ্চারণ শুনুন"
                title="শব্দের আরবি উচ্চারণ শুনুন"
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
                  উচ্চারণ শুনুন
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
                <span>আবার চেষ্টা করুন</span>
              </button>
            </div>
          )}

          {/* Section C: Verb Baab & Conjugation (Madi - Mudari + Sarf forms) */}
          {!loading && analysis?.isVerb && analysis.verbDetails && (
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold sm:text-sm">
                    ক্রিয়া ও বাব পরিচিতি (الصرف)
                  </div>
                  {analysis.verbDetails.babName && (
                    <div className={`mt-0.5 text-xs font-semibold ${accentText}`}>
                      {analysis.verbDetails.babName}
                    </div>
                  )}
                </div>

                {analysis.verbDetails.madi && analysis.verbDetails.mudari && (
                  <div
                    dir="rtl"
                    lang="ar"
                    className={`font-arabic rounded-md border px-2.5 py-1 text-base ${subCardBg}`}
                  >
                    ({analysis.verbDetails.madi} — {analysis.verbDetails.mudari})
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  { label: 'মাদী (الماضي)', val: analysis.verbDetails.madi },
                  { label: 'মুদারি (المضارع)', val: analysis.verbDetails.mudari },
                  { label: 'আমর (الأمر)', val: analysis.verbDetails.amr },
                  {
                    label: 'ফায়েল (اسم الفاعل)',
                    val: analysis.verbDetails.activeParticiple,
                  },
                  {
                    label: 'মাফউল (اسم المفعول)',
                    val: analysis.verbDetails.passiveParticiple,
                  },
                  {
                    label: 'মাসদার (المصدر)',
                    val: analysis.verbDetails.masdar,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-lg border px-3 py-2 text-center ${subCardBg}`}
                  >
                    <div className={`text-[11px] ${muted}`}>{item.label}</div>
                    <div
                      dir="rtl"
                      lang="ar"
                      className="font-arabic mt-1 text-lg font-normal"
                    >
                      {item.val || '—'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Detailed Arabic I'rab (Line-by-Line on every comma) & Bengali Explanation */}
          {!loading && analysis && (
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold sm:text-sm">
                  বিস্তারিত ব্যাকরণ ও ই&apos;রাব (الإعراب)
                </span>
                <span className={`text-[11px] font-medium ${muted}`}>
                  {cacheKey ? 'আরবি · বাংলা ব্যাখ্যা' : ''}
                </span>
              </div>

              {/* Arabic I'rab rendered strictly line-by-line (split at every comma) */}
              {irabLines.length > 0 && (
                <div
                  dir="rtl"
                  lang="ar"
                  className={`font-arabic space-y-1.5 rounded-lg border px-4 py-3 text-right text-lg leading-relaxed sm:text-xl ${subCardBg}`}
                >
                  {irabLines.map((clause, i) => (
                    <div key={i} className="leading-[1.9]">
                      {clause}
                      {i < irabLines.length - 1 ? '،' : ''}
                    </div>
                  ))}
                </div>
              )}

              {/* Bengali explanation */}
              {analysis.irabExplanationBn && (
                <p
                  className={`mt-3 text-justify text-xs leading-relaxed sm:text-sm ${muted}`}
                >
                  {analysis.irabExplanationBn}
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
              মারফু / মাবনি / দমির
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`font-bold ${
                  theme === 'dark' ? 'text-[#4ADE80]' : 'text-[#15803D]'
                }`}
              >
                ●
              </span>
              মাজরুর
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`font-bold ${
                  theme === 'dark' ? 'text-[#60A5FA]' : 'text-[#2563EB]'
                }`}
              >
                ●
              </span>
              মানসুব
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`font-bold ${
                  theme === 'dark' ? 'text-[#D4A853]' : 'text-[#B45309]'
                }`}
              >
                ●
              </span>
              মাজ্জুম
            </span>
          </div>
        </div>

        {/* Footer */}
        <div
          className={`flex items-center justify-end border-t px-5 py-3 ${borderCol}`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`rounded-full px-5 py-1.5 text-xs font-semibold text-white transition-colors sm:text-sm ${
              theme === 'dark'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-[#1F6B3B] hover:bg-[#16532D]'
            }`}
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};
