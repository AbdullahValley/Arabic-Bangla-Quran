import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  HardDrive,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { ReadingLayout, ThemeMode } from '../types/quran';

interface OfflineHtmlModalProps {
  open: boolean;
  onClose: () => void;
  onConfirmDownload: () => Promise<void>;
  theme: ThemeMode;
  showArabic: boolean;
  showBengali: boolean;
  readingLayout: ReadingLayout;
  arabicFontSize: number;
  fontSize: number;
}

export const OfflineHtmlModal: React.FC<OfflineHtmlModalProps> = ({
  open,
  onClose,
  onConfirmDownload,
  theme,
  showArabic,
  showBengali,
  readingLayout,
  arabicFontSize,
  fontSize,
}) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDownloading) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isDownloading, onClose]);

  if (!open) return null;

  const surfaceClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#DFD5C3] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-950'
        : 'bg-[#181614] border-[#2D2823] text-[#EAE4D7]';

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

  const cardBgClass =
    theme === 'paper'
      ? 'bg-[#F4EEE0]/75 border-[#E2D8C5]'
      : theme === 'white'
        ? 'bg-neutral-50 border-neutral-200'
        : 'bg-[#1F1C18] border-[#2D2823]';

  const accentTextClass =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const handleStart = async () => {
    if (isDownloading) return;
    setErrorMsg(null);
    setIsDownloading(true);
    try {
      await onConfirmDownload();
      setIsDownloading(false);
      onClose();
    } catch (err) {
      setIsDownloading(false);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ফাইল ডাউনলোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-html-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDownloading) onClose();
      }}
    >
      <div
        className={`font-book-serif flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border shadow-2xl sm:rounded-xl ${surfaceClass}`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between border-b px-5 py-3.5 ${borderClass}`}
        >
          <div className="flex items-center gap-2.5">
            <FileCode2 className={`h-5 w-5 shrink-0 ${accentTextClass}`} />
            <div>
              <h2
                id="offline-html-modal-title"
                className="font-book-serif text-base font-bold sm:text-lg"
              >
                অফলাইন HTML বই ডাউনলোড
              </h2>
              <p className={`text-xs ${mutedClass}`}>
                ইন্টারনেট ছাড়াই যেকোনো ডিভাইসে পড়ার একক সংস্করণ
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isDownloading}
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className={`rounded-full p-1.5 transition-colors disabled:opacity-40 ${
              theme === 'dark' ? 'hover:bg-[#24201C]' : 'hover:bg-black/5'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Internet Data Cost & File Size Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className={`rounded-lg border p-3.5 ${cardBgClass}`}>
              <div className="flex items-center gap-2">
                <Wifi className={`h-4 w-4 shrink-0 ${accentTextClass}`} />
                <span className="text-xs font-semibold">
                  ডাউনলোডে ইন্টারনেট খরচ
                </span>
              </div>
              <div className={`mt-1.5 text-lg font-bold ${accentTextClass}`}>
                প্রায় ০.২৫ মেগাবাইট
              </div>
              <p className={`mt-1 text-[11px] leading-relaxed ${mutedClass}`}>
                সম্পূর্ণ কুরআন আগেই লোড থাকায় ফাইলটি আপনার ব্রাউজারেই তৈরি হয়।
                আরবি ফন্ট ক্যাশ করা থাকলে বাড়তি কোনো ইন্টারনেটও খরচ হয় না।
              </p>
            </div>

            <div className={`rounded-lg border p-3.5 ${cardBgClass}`}>
              <div className="flex items-center gap-2">
                <HardDrive className={`h-4 w-4 shrink-0 ${accentTextClass}`} />
                <span className="text-xs font-semibold">
                  সংরক্ষিত ফাইলের আকার
                </span>
              </div>
              <div className="mt-1.5 text-lg font-bold">
                প্রায় ১৩.৫ মেগাবাইট
              </div>
              <p className={`mt-1 text-[11px] leading-relaxed ${mutedClass}`}>
                ১১৪টি সূরা, আরবি নাস্তালিক ফন্ট ও ৬,২৩৬টি আয়াত একসাথে{' '}
                <span className="font-semibold">
                  Mukhtasar-Bangla-Quran.html
                </span>{' '}
                ফাইলে সেভ হবে।
              </p>
            </div>
          </div>

          {/* Step-by-step Offline Usage Guide */}
          <div className={`rounded-lg border p-4 ${borderClass}`}>
            <div className="mb-2.5 flex items-center gap-2 text-sm font-bold">
              <Smartphone className={`h-4 w-4 shrink-0 ${accentTextClass}`} />
              <span>ডাউনলোড করে কীভাবে অফলাইনে ব্যবহার করবেন?</span>
            </div>

            <ol className={`space-y-2 text-xs leading-relaxed sm:text-[13px] ${mutedClass}`}>
              <li className="flex items-start gap-2">
                <span className={`font-bold ${accentTextClass}`}>১.</span>
                <span>
                  নিচের <strong className="font-semibold">“ডাউনলোড শুরু করুন”</strong>{' '}
                  বাটনে ক্লিক করলে ফাইলটি আপনার ফোনের বা কম্পিউটারের{' '}
                  <strong className="font-semibold">Downloads</strong> ফোল্ডারে সেভ হবে।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className={`font-bold ${accentTextClass}`}>২.</span>
                <span>
                  এরপর ফোনের <strong className="font-semibold">Files / My Files</strong>{' '}
                  অথবা কম্পিউটারের ফোল্ডার থেকে ফাইলটির উপর ট্যাপ বা ডাবল-ক্লিক করুন এবং{' '}
                  <strong className="font-semibold">Chrome / Safari / Firefox</strong>{' '}
                  ব্রাউজারে খুলুন।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className={`font-bold ${accentTextClass}`}>৩.</span>
                <span>
                  একবার সেভ হয়ে গেলে মোবাইল ডেটা বা ওয়াইফাই পুরোপুরি বন্ধ থাকলেও{' '}
                  <strong className="font-semibold">আজীবন সম্পূর্ণ অফলাইনে</strong>{' '}
                  আরবি-বাংলা পড়া, বাংলা অর্থ পপ-আপ, সূচিপত্র অনুসন্ধান ও বুকমার্ক ব্যবহার
                  করতে পারবেন।
                </span>
              </li>
            </ol>
          </div>

          {/* Features & Current Settings Badge */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${cardBgClass}`}
          >
            <div className="flex items-center gap-1.5 font-medium">
              <WifiOff className={`h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
              <span>অফলাইন ফাইলে যুক্ত বর্তমান সেটিংস:</span>
            </div>
            <div className={`flex flex-wrap items-center gap-2 text-[11px] ${mutedClass}`}>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                {readingLayout === 'book' ? 'বই ধারা' : 'আয়াত তালিকা'}
              </span>
              <span>·</span>
              <span>
                {showArabic && showBengali
                  ? 'আরবি ও বাংলা'
                  : showArabic
                    ? 'শুধু আরবি'
                    : showBengali
                      ? 'শুধু বাংলা'
                      : 'উভয় বন্ধ'}
              </span>
              <span>·</span>
              <span>আরবি {arabicFontSize}px / বাংলা {fontSize}px</span>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-md border border-red-400/50 bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className={`flex items-center justify-end gap-2.5 border-t px-5 py-3.5 ${borderClass}`}
        >
          <button
            type="button"
            disabled={isDownloading}
            onClick={onClose}
            className={`rounded-md border px-4 py-2 text-xs font-medium transition-colors disabled:opacity-40 sm:text-sm ${borderClass} ${
              theme === 'dark' ? 'hover:bg-[#24201C]' : 'hover:bg-black/5'
            }`}
          >
            বাতিল করুন
          </button>

          <button
            type="button"
            disabled={isDownloading}
            onClick={() => void handleStart()}
            className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60 sm:text-sm ${
              theme === 'dark'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-[#14532D] hover:bg-[#166534]'
            }`}
          >
            <Download className="h-4 w-4" />
            <span>
              {isDownloading ? 'ফাইল প্রস্তুত হচ্ছে...' : 'ডাউনলোড শুরু করুন (.html)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
