import React, { useEffect, useState } from 'react';
import { Bookmark, Check, Copy, X } from 'lucide-react';
import type { MergedAyah, MergedSurah, ThemeMode } from '../types/quran';

interface AyahMeaningModalProps {
  ayah: MergedAyah | null;
  surah: MergedSurah;
  theme: ThemeMode;
  fontSize: number;
  arabicFontSize: number;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onClose: () => void;
}

export const AyahMeaningModal: React.FC<AyahMeaningModalProps> = ({
  ayah,
  surah,
  theme,
  fontSize,
  arabicFontSize,
  isBookmarked,
  onToggleBookmark,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [ayah?.ayah, surah.id]);

  useEffect(() => {
    if (!ayah) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ayah, onClose]);

  if (!ayah) return null;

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

  const arabicCardBg =
    theme === 'paper'
      ? 'bg-[#F4EEE0]/80 border-[#E7DEC9]'
      : theme === 'white'
        ? 'bg-neutral-50 border-neutral-200'
        : 'bg-[#201C18] border-[#2D2823]';

  const goldClass = theme === 'dark' ? 'text-[#D4A853]' : 'text-[#855E22]';
  const accentClass = theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const btnBorder =
    theme === 'paper'
      ? 'border-[#DFD5C3] hover:bg-[#EFE8D8]'
      : theme === 'white'
        ? 'border-neutral-200 hover:bg-neutral-100'
        : 'border-[#2D2823] hover:bg-[#24201C]';

  const handleCopyMeaning = async () => {
    const parts: string[] = [];
    if (ayah.arabicText) parts.push(ayah.arabicText);
    if (ayah.text) parts.push(`${ayah.displayNumber}. ${ayah.text}`);
    const formatted = `${parts.join('\n')}\n— সূরা ${surah.name} (${surah.serialBn}:${ayah.displayNumber})`;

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
        className={`font-book-serif flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border shadow-2xl transition-all sm:rounded-2xl ${surface}`}
      >
        {/* Top bar */}
        <div
          className={`flex items-center justify-between gap-3 border-b px-5 py-3.5 ${borderCol}`}
        >
          <div className="min-w-0">
            <h2
              id="ayah-meaning-modal-title"
              className="font-book-serif truncate text-base font-bold sm:text-lg"
            >
              সূরা {surah.name} · আয়াত {ayah.displayNumber}
            </h2>
            <p className={`mt-0.5 text-xs ${muted}`}>
              বাংলা অনুবাদ ও তাফসীর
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
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {ayah.arabicText && (
            <div
              dir="rtl"
              lang="ar"
              className={`font-qpc-nastaleeq quran-text rounded-xl border px-4 py-3 text-right ${arabicCardBg} ${
                theme === 'dark' ? 'text-[#F5EFE4]' : 'text-[#141210]'
              }`}
              style={{
                fontSize: `${Math.min(34, Math.max(22, arabicFontSize * 0.85))}px`,
                lineHeight: 2.1,
              }}
            >
              {ayah.arabicText}
            </div>
          )}

          <div
            className="font-book-serif text-justify"
            style={{
              fontSize: `${Math.max(16, Math.min(22, fontSize))}px`,
              lineHeight: 1.9,
            }}
          >
            <span className={`mr-2 font-bold ${goldClass}`}>
              {ayah.displayNumber}.
            </span>
            <span>{ayah.text}</span>
          </div>
        </div>

        {/* Footer actions */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5 ${borderCol}`}
        >
          <div className="flex items-center gap-2">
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
              <span>{isBookmarked ? 'সংরক্ষিত' : 'সংরক্ষণ করুন'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyMeaning()}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${btnBorder}`}
            >
              {copied ? (
                <Check className={`h-3.5 w-3.5 ${accentClass}`} />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'কপি হয়েছে' : 'কপি করুন'}</span>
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
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};
