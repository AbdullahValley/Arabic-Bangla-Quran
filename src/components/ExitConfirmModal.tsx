import React, { useEffect } from 'react';
import { BookOpen, Heart, LogOut, Sparkles, X } from 'lucide-react';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import type { ThemeMode } from '../types/quran';

interface ExitConfirmModalProps {
  open: boolean;
  theme: ThemeMode;
  onStay: () => void;
  onConfirmExit: () => void;
}

export const ExitConfirmModal: React.FC<ExitConfirmModalProps> = ({
  open,
  theme,
  onStay,
  onConfirmExit,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onStay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onStay]);

  useModalBackHandler(open, onStay);

  if (!open) return null;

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

  const highlightBox =
    theme === 'paper'
      ? 'border-[#D7C49E] bg-gradient-to-br from-[#F4EBD7] via-[#F8F1E1] to-[#EEF5EF] text-[#3B2A14]'
      : theme === 'white'
        ? 'border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 via-amber-50/60 to-emerald-50 text-emerald-950'
        : 'border-[#4A3B28] bg-gradient-to-br from-[#262017] via-[#201C17] to-[#16231B] text-[#F1E6CC]';

  const secondaryBtn =
    theme === 'paper'
      ? 'border-[#D9CEB8] text-[#5C5347] hover:bg-[#EFE7D6]'
      : theme === 'white'
        ? 'border-neutral-300 text-neutral-700 hover:bg-neutral-100'
        : 'border-[#332D26] text-[#BFB5A4] hover:bg-[#24201C]';

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onStay();
      }}
    >
      <div
        className={`font-book-serif w-full max-w-md overflow-hidden rounded-t-2xl border shadow-2xl transition-all sm:rounded-2xl ${surface}`}
      >
        {/* Top Bar */}
        <div
          className={`flex items-center justify-between gap-3 border-b px-5 py-3.5 ${borderCol}`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${
                theme === 'dark'
                  ? 'bg-emerald-950/70 text-emerald-400'
                  : 'bg-[#14532D]/10 text-[#14532D]'
              }`}
            >
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold sm:text-base">তাদাব্বুর</span>
          </div>

          <button
            type="button"
            onClick={onStay}
            aria-label="বন্ধ করুন"
            className={`rounded-full p-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${muted}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-5 text-center sm:px-6 sm:py-6">
          <h2
            id="exit-confirm-modal-title"
            className="text-lg font-bold leading-snug sm:text-xl"
          >
            আপনি কি সত্যিই &ldquo;তাদাব্বুর&rdquo; থেকে বের হতে চাচ্ছেন?
          </h2>

          <p className={`mt-2 text-xs leading-relaxed sm:text-sm ${muted}`}>
            কুরআনুল কারীমের আয়াত, অর্থ ও ব্যাকরণের এই শান্ত পাঠশালা থেকে এখনই বিদায় নিলে আপনার পড়া এখানেই থেমে যাবে।
          </p>

          {/* Highlighted Emotional Message */}
          <div
            className={`mt-4 rounded-xl border px-4 py-3.5 text-center shadow-sm ${highlightBox}`}
          >
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold tracking-wide sm:text-sm">
              <Heart
                className={`h-4 w-4 shrink-0 ${
                  theme === 'dark' ? 'text-rose-400' : 'text-rose-600'
                }`}
                fill="currentColor"
              />
              <span>আমরা আপনাকে খুব মিস করবো!</span>
              <Sparkles
                className={`h-4 w-4 shrink-0 ${
                  theme === 'dark' ? 'text-[#D4A853]' : 'text-[#9A6B21]'
                }`}
              />
            </div>
            <p className="mt-1.5 text-sm font-semibold leading-relaxed sm:text-base">
              প্লিজ কাম ব্যাক সুন — কুরআনের আলোয় আপনার পথচলা আবারও পূর্ণ হোক!
            </p>
            <p className={`mt-1 text-[11px] sm:text-xs ${muted}`}>
              আপনার ফিরে আসার অপেক্ষায় রইলাম।
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`flex flex-col-reverse gap-2.5 border-t px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between ${borderCol}`}
        >
          <button
            type="button"
            onClick={onConfirmExit}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors sm:w-auto sm:text-sm ${secondaryBtn}`}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>হ্যাঁ, বেরিয়ে যান</span>
          </button>

          <button
            type="button"
            onClick={onStay}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition-colors sm:w-auto sm:text-sm ${
              theme === 'dark'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-[#1F6B3B] hover:bg-[#16532D]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>না, পড়া চালিয়ে যান</span>
          </button>
        </div>
      </div>
    </div>
  );
};
