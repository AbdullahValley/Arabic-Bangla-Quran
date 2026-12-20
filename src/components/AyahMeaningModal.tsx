import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, Copy, Link2, X } from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import type {
  MergedAyah,
  MergedSurah,
  TafsirLanguage,
  ThemeMode,
} from '../types/quran';
import {
  formatAyahRangeByLang,
  getMukhtasarEntry,
  type MukhtasarTafsirResult,
} from '../utils/mukhtasarTafsir';
import { formatDigitsByLang } from '../utils/quranMerge';
import { resolveClientAppBaseUrl } from '../utils/seo';
import { ArabicTafsirText } from './ArabicTafsirText';

export interface AyahMeaningTarget {
  ayah: MergedAyah;
  partAyah: number;
}

interface AyahMeaningModalProps {
  target: AyahMeaningTarget | null;
  surah: MergedSurah;
  tafsirLanguage: TafsirLanguage;
  theme: ThemeMode;
  fontSize: number;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onClose: () => void;
}

export const AyahMeaningModal: React.FC<AyahMeaningModalProps> = ({
  target,
  surah,
  tafsirLanguage,
  theme,
  fontSize,
  isBookmarked,
  onToggleBookmark,
  onClose,
}) => {
  const { lang, uiFontClass, copy, n, surahName } = useAppLanguage();
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const copyLinkTimerRef = useRef<number | null>(null);
  const [remoteEntry, setRemoteEntry] = useState<MukhtasarTafsirResult | null>(
    null
  );
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [retrySeq, setRetrySeq] = useState(0);

  useEffect(() => {
    setCopied(false);
    setCopiedLink(false);
    if (copyLinkTimerRef.current !== null) {
      window.clearTimeout(copyLinkTimerRef.current);
      copyLinkTimerRef.current = null;
    }
  }, [target?.partAyah, surah.id, tafsirLanguage]);

  useEffect(() => {
    return () => {
      if (copyLinkTimerRef.current !== null) {
        window.clearTimeout(copyLinkTimerRef.current);
        copyLinkTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!target || tafsirLanguage === 'bn') {
      setRemoteEntry(null);
      setLoadingRemote(false);
      setRemoteError(null);
      return;
    }

    let cancelled = false;
    setLoadingRemote(true);
    setRemoteError(null);

    getMukhtasarEntry(tafsirLanguage, surah.id, target.partAyah, lang)
      .then((entry) => {
        if (cancelled) return;
        if (!entry) {
          setRemoteEntry(null);
          setRemoteError(copy.tafsirNotFound);
        } else {
          setRemoteEntry(entry);
          setRemoteError(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setRemoteEntry(null);
        setRemoteError(
          err instanceof Error ? err.message : copy.tafsirLoadError
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingRemote(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    target,
    surah.id,
    tafsirLanguage,
    lang,
    retrySeq,
    copy.tafsirNotFound,
    copy.tafsirLoadError,
  ]);

  useEffect(() => {
    if (!target) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, onClose]);

  useModalBackHandler(Boolean(target), onClose);

  if (!target) return null;

  const { ayah, partAyah } = target;

  const displayNumber =
    tafsirLanguage === 'bn'
      ? formatDigitsByLang(ayah.displayNumber, lang)
      : formatAyahRangeByLang(partAyah, remoteEntry?.ayahKeys, lang);

  const displayedText =
    tafsirLanguage === 'bn' ? ayah.text : (remoteEntry?.text ?? '');

  const paragraphs = displayedText
    ? displayedText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const copiedButtonLabel =
    lang === 'en'
      ? 'Copied'
      : lang === 'ar'
        ? 'تم النسخ'
        : lang === 'zh'
          ? '已复制'
          : 'কপি হয়েছে';

  const surface =
    theme === 'paper'
      ? 'bg-[#FBF8F1] text-[#1C1917] border-[#E2D8C5]'
      : theme === 'white'
        ? 'bg-white text-neutral-900 border-neutral-200'
        : 'bg-[#181614] text-[#EAE4D7] border-[#2D2823]';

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

  const goldClass = theme === 'dark' ? 'text-[#D4A853]' : 'text-[#855E22]';
  const accentClass = theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const btnBorder =
    theme === 'paper'
      ? 'border-[#DFD5C3] hover:bg-[#EFE8D8]'
      : theme === 'white'
        ? 'border-neutral-200 hover:bg-neutral-100'
        : 'border-[#2D2823] hover:bg-[#24201C]';

  const handleCopyMeaning = async () => {
    if (!displayedText) return;
    const formatted = `${displayedText}\n— ${copy.copyCitationSurahWord} ${surahName(surah)} (${n(surah.id)}:${displayNumber})`;

    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(formatted);
        ok = true;
      }
    } catch {
      // Fallback below
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = formatted;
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
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleCopyShareLink = async () => {
    const langParam = tafsirLanguage !== 'bn' ? `&lang=${tafsirLanguage}` : '';
    const shareUrl = `${resolveClientAppBaseUrl()}/?surah=${surah.id}&ayah=${partAyah}&modal=meaning${langParam}`;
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
      if (copyLinkTimerRef.current !== null) {
        window.clearTimeout(copyLinkTimerRef.current);
      }
      copyLinkTimerRef.current = window.setTimeout(() => {
        setCopiedLink(false);
        copyLinkTimerRef.current = null;
      }, 1800);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ayah-meaning-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`${uiFontClass} flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border shadow-2xl transition-all sm:rounded-2xl ${surface}`}
      >
        {/* Top bar */}
        <div
          className={`flex shrink-0 items-center justify-between gap-3 border-b px-5 py-3.5 ${borderCol}`}
        >
          <div className="min-w-0">
            <h2
              id="ayah-meaning-modal-title"
              className={
                lang === 'ar'
                  ? 'font-qpc-nastaleeq truncate text-xl font-normal leading-[1.85] sm:text-2xl'
                  : `${uiFontClass} truncate text-base font-bold sm:text-lg`
              }
            >
              {copy.copyCitationSurahWord} {surahName(surah)} · {copy.ayahWord}{' '}
              {displayNumber}
            </h2>
            <p
              className={
                lang === 'ar'
                  ? `font-qpc-nastaleeq mt-0.5 text-sm font-normal leading-[1.7] ${muted}`
                  : `mt-0.5 text-xs ${muted}`
              }
            >
              {copy.tafsirTitleMukhtasar}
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
        <div className="toc-scroll flex-1 overflow-y-auto px-5 py-5">
          {tafsirLanguage !== 'bn' && loadingRemote ? (
            <div className={`py-8 text-center text-sm ${muted}`}>
              {copy.tafsirLoading}
            </div>
          ) : tafsirLanguage !== 'bn' && remoteError ? (
            <div className="py-6 text-center">
              <p className="text-sm font-medium text-red-700 dark:text-red-400">
                {remoteError}
              </p>
              <button
                type="button"
                onClick={() => setRetrySeq((s) => s + 1)}
                className={`mt-3 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${btnBorder}`}
              >
                {copy.retryBtn}
              </button>
            </div>
          ) : tafsirLanguage === 'ar' ? (
            <div
              dir="rtl"
              lang="ar"
              className="font-qpc-nastaleeq space-y-3 text-right font-normal"
              style={{
                fontSize: `${Math.max(24, Math.min(34, fontSize + 5))}px`,
                lineHeight: 2.18,
              }}
            >
              {paragraphs.map((p, idx) => (
                <p key={idx}>
                  <ArabicTafsirText text={p} />
                </p>
              ))}
            </div>
          ) : tafsirLanguage === 'en' ? (
            <div
              dir="ltr"
              lang="en"
              className="font-english-serif space-y-3.5 text-justify tracking-[0.005em]"
              style={{
                fontSize: `${Math.max(16, Math.min(20, fontSize - 2))}px`,
                lineHeight: 1.78,
              }}
            >
              {paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          ) : tafsirLanguage === 'zh' ? (
            <div
              dir="ltr"
              lang="zh"
              className="font-chinese-serif space-y-3 text-justify"
              style={{
                fontSize: `${Math.max(16, Math.min(22, fontSize - 1))}px`,
                lineHeight: 1.88,
              }}
            >
              {paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          ) : (
            <div
              className="font-book-serif space-y-3 text-justify"
              style={{
                fontSize: `${Math.max(16, Math.min(22, fontSize))}px`,
                lineHeight: 1.9,
              }}
            >
              {paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div
          className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-3.5 sm:px-5 ${borderCol}`}
        >
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onToggleBookmark}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${btnBorder} ${
                isBookmarked ? goldClass : ''
              }`}
            >
              <Bookmark
                className="h-3.5 w-3.5"
                fill={isBookmarked ? 'currentColor' : 'none'}
              />
              <span>
                {isBookmarked ? copy.bookmarkSavedLabel : copy.bookmarkSaveLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyMeaning()}
              disabled={!displayedText || loadingRemote}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${btnBorder}`}
            >
              {copied ? (
                <Check className={`h-3.5 w-3.5 ${accentClass}`} />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? copiedButtonLabel : copy.copyLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${btnBorder}`}
            >
              {copiedLink ? (
                <Check className={`h-3.5 w-3.5 ${accentClass}`} />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedLink ? copy.grammarLinkCopied : copy.grammarCopyLink}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold text-white transition-colors sm:text-sm ${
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
