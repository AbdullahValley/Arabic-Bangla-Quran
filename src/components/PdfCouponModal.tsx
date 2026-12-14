import React, { useEffect, useRef, useState } from 'react';
import { Check, Info, Lock, MessageCircle, ShieldCheck, X } from 'lucide-react';
import type { ThemeMode } from '../types/quran';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import {
  sanitizeCouponDigits,
  validatePdfCoupon,
} from '../utils/pdfCoupons';

interface PdfCouponModalProps {
  open: boolean;
  onClose: () => void;
  onVerified: (couponCode: string) => void;
  theme: ThemeMode;
}

export const PdfCouponModal: React.FC<PdfCouponModalProps> = ({
  open,
  onClose,
  onVerified,
  theme,
}) => {
  const [code, setCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setCode('');
    setErrorMsg(null);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  useModalBackHandler(open, onClose);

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

  const noteBoxClass =
    theme === 'paper'
      ? 'border-[#E2D8C5] bg-[#F4EEE0]/80'
      : theme === 'white'
        ? 'border-neutral-200 bg-neutral-50'
        : 'border-[#2E2924] bg-[#1E1B18]';

  const inputBgClass =
    theme === 'paper'
      ? 'bg-white border-[#D6C9B0] text-[#1C1917] focus:border-[#14532D]'
      : theme === 'white'
        ? 'bg-neutral-50 border-neutral-300 text-neutral-950 focus:border-[#14532D]'
        : 'bg-[#11100E] border-[#38312A] text-[#EAE4D7] focus:border-emerald-500';

  const accentTextClass =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const handleChange = (rawValue: string) => {
    setErrorMsg(null);
    setCode(sanitizeCouponDigits(rawValue));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validatePdfCoupon(code);

    if (!res.valid) {
      if (res.reason === 'empty' || res.reason === 'format') {
        setErrorMsg('অনুগ্রহ করে ৬ সংখ্যার সঠিক কুপন কোড লিখুন।');
      } else if (res.reason === 'used') {
        setErrorMsg(
          'এই কুপন কোডটি ইতোমধ্যে একবার ব্যবহার করা হয়েছে। ১টি কুপন দিয়ে ১ বারই PDF ডাউনলোড করা যায় — অনুগ্রহ করে নতুন কুপন কোড ব্যবহার করুন।'
        );
      } else {
        setErrorMsg(
          'কুপন কোডটি সঠিক নয়। অনুগ্রহ করে সঠিক ৬ সংখ্যার কোড দিন অথবা নিচের হোয়াটসঅ্যাপ লিংক থেকে কোড সংগ্রহ করুন।'
        );
      }
      return;
    }

    setErrorMsg(null);
    onVerified(res.normalized);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-coupon-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`font-book-serif flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border shadow-2xl sm:rounded-xl ${surfaceClass}`}
      >
        {/* Header */}
        <div
          className={`flex shrink-0 items-center justify-between border-b px-5 py-3.5 ${borderClass}`}
        >
          <div className="flex items-center gap-2.5">
            <Lock className={`h-5 w-5 shrink-0 ${accentTextClass}`} />
            <div>
              <h2
                id="pdf-coupon-modal-title"
                className="font-book-serif text-base font-bold sm:text-lg"
              >
                PDF ডাউনলোড কুপন যাচাইকরণ
              </h2>
              <p className={`text-xs ${mutedClass}`}>
                ডাউনলোডের আগে ৬ সংখ্যার গোপন কুপন কোড দিন
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className={`rounded-full p-1.5 transition-colors ${
              theme === 'dark' ? 'hover:bg-[#24201C]' : 'hover:bg-black/5'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="toc-scroll flex-1 space-y-4 overflow-y-auto px-5 py-5">
          <div>
            <label
              htmlFor="pdf-coupon-single-input"
              className="font-book-serif mb-1.5 block text-xs font-semibold sm:text-sm"
            >
              ৬ সংখ্যার কুপন কোড লিখুন
            </label>
            <input
              ref={inputRef}
              id="pdf-coupon-single-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              maxLength={12}
              value={code}
              onChange={(e) => handleChange(e.target.value)}
              placeholder="• • • • • •"
              className={`w-full rounded-lg border px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.35em] outline-none transition-colors sm:text-xl ${inputBgClass}`}
            />
          </div>

          {/* Scannable Note Card */}
          <div
            className={`rounded-lg border px-3.5 py-3 text-xs leading-relaxed ${noteBoxClass}`}
          >
            <div className={`flex items-center gap-1.5 font-semibold ${accentTextClass}`}>
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>গুরুত্বপূর্ণ নোট</span>
            </div>

            <p className={`mt-1.5 ${mutedClass}`}>
              পছন্দমতো এক বা একাধিক বিষয় মিলিয়ে আপনার PDF বই সাজাতে পারবেন:
            </p>

            <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 font-medium">
              <li className="flex items-center gap-1.5">
                <Check className={`h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
                <span>মূল আরবি (তাজউইদসহ)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Check className={`h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
                <span>বাংলা অনুবাদ</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Check className={`h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
                <span>ইংরেজি অনুবাদ</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Check className={`h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
                <span>আরবি অনুবাদ</span>
              </li>
            </ul>

            <div className={`mt-2.5 space-y-1.5 border-t pt-2.5 ${borderClass}`}>
              <div className={`flex items-start gap-2 ${mutedClass}`}>
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    theme === 'dark' ? 'bg-emerald-400' : 'bg-[#14532D]'
                  }`}
                />
                <span>এই পিডিএফে আরবি গ্রামার অংশটি থাকবে না।</span>
              </div>
              <div className={`flex items-start gap-2 ${mutedClass}`}>
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    theme === 'dark' ? 'bg-emerald-400' : 'bg-[#14532D]'
                  }`}
                />
                <span>
                  একটি কুপন কোড দিয়ে সর্বোচ্চ{' '}
                  <span className="font-semibold">১ বারই</span> PDF ডাউনলোড করা যাবে।
                </span>
              </div>
            </div>
          </div>

          {/* WhatsApp Help / Coupon Request Link */}
          <div
            className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${borderClass}`}
          >
            <span className={mutedClass}>
              সহায়তা বা নতুন কুপন কোড প্রয়োজন?
            </span>
            <a
              href="https://wa.me/GoAbdullah"
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-white transition-colors ${
                theme === 'dark'
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-[#14532D] hover:bg-[#166534]'
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp করুন</span>
            </a>
          </div>

          {errorMsg && (
            <div className="rounded-md border border-red-400/50 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className={`rounded-md border px-4 py-2 text-xs font-medium transition-colors sm:text-sm ${borderClass} ${
                theme === 'dark' ? 'hover:bg-[#24201C]' : 'hover:bg-black/5'
              }`}
            >
              বাতিল
            </button>
            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white transition-colors sm:text-sm ${
                theme === 'dark'
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-[#14532D] hover:bg-[#166534]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>যাচাই করুন</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
