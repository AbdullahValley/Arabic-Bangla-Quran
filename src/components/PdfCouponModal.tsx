import React, { useEffect, useRef, useState } from 'react';
import { Check, Info, Lock, ShieldCheck, X } from 'lucide-react';
import type { ThemeMode } from '../types/quran';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import {
  sanitizeCouponDigits,
  validatePdfCoupon,
} from '../utils/pdfCoupons';

const WHATSAPP_PREFILL_TEXT =
  'আসসালামু আলাইকুম, আমি আমার পছন্দমতো কুরআন PDF সংগ্রহের জন্য কুপন কোড নিতে চাচ্ছি।';
const WHATSAPP_UNIVERSAL_URL = `https://wa.me/GoAbdullah?text=${encodeURIComponent(
  WHATSAPP_PREFILL_TEXT
)}`;
const WHATSAPP_ANDROID_INTENT_URL = `intent://wa.me/GoAbdullah?text=${encodeURIComponent(
  WHATSAPP_PREFILL_TEXT
)}#Intent;scheme=https;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(
  WHATSAPP_UNIVERSAL_URL
)};end`;

function getWhatsAppDeepLink(): { href: string; openInNewTab: boolean } {
  if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)) {
    return { href: WHATSAPP_ANDROID_INTENT_URL, openInNewTab: false };
  }
  return { href: WHATSAPP_UNIVERSAL_URL, openInNewTab: true };
}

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
                আমার পছন্দের PDF তৈরি ও ডাউনলোড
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
            <div className={`flex items-start gap-1.5 font-semibold ${accentTextClass}`}>
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>আপনি পাবেন সম্পূর্ণ আপনার পছন্দমতো কাস্টম কুরআন</span>
            </div>

            <p className={`mt-1.5 ${mutedClass}`}>
              নিচের মূল আরবির ধরন ও অনুবাদগুলো থেকে পছন্দমতো মিলিয়ে PDF সাজাতে পারবেন:
            </p>

            {/* Arabic Font & Tajweed Options */}
            <div className="mt-2 space-y-1.5">
              <div className={`text-[11px] font-semibold ${mutedClass}`}>
                মূল আরবি (ফন্ট ও তাজউইদ বিকল্প):
              </div>
              <ul className="space-y-1.5 font-medium">
                <li className="flex items-start gap-1.5">
                  <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
                  <span>মূল আরবি - ক্যালিগ্রাফিক নাস্তালিক ফন্ট</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
                  <span>মূল আরবি - ক্যালিগ্রাফিক নাস্তালিক ফন্ট (তাজউইদ রং সহ)</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
                  <span>মূল আরবি - মাদানী উসমানি ফন্ট</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
                  <span>মূল আরবি - মাদানী উসমানি ফন্ট (তাজউইদ রং সহ)</span>
                </li>
              </ul>
            </div>

            {/* Translation Options */}
            <div className={`mt-2.5 border-t pt-2 ${borderClass}`}>
              <div className={`text-[11px] font-semibold ${mutedClass}`}>
                ঐচ্ছিক অনুবাদ (এক বা একাধিক):
              </div>
              <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-medium">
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
            </div>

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
          {(() => {
            const waLink = getWhatsAppDeepLink();
            return (
              <div
                className={`flex flex-wrap items-center justify-between gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${borderClass}`}
              >
                <span className={mutedClass}>
                  সহায়তা বা নতুন কুপন কোড প্রয়োজন?
                </span>
                <a
                  href={waLink.href}
                  target={waLink.openInNewTab ? '_blank' : undefined}
                  rel={waLink.openInNewTab ? 'noopener noreferrer' : undefined}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-2 text-xs font-semibold transition-colors sm:text-[13px] ${
                    theme === 'dark'
                      ? 'border-emerald-700/60 bg-emerald-950/60 text-emerald-300 hover:bg-emerald-900/70'
                      : 'border-[#B8C9BF] bg-[#E4ECE7] text-[#14532D] hover:bg-[#D7E4DC]'
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 fill-current"
                  >
                    <path d="M12.03 2C6.51 2 2.04 6.47 2.04 11.99c0 1.76.46 3.48 1.33 5l-1.41 5.15 5.27-1.38a9.95 9.95 0 0 0 4.8 1.23h.01c5.51 0 9.99-4.48 9.99-10C22.03 6.47 17.55 2 12.03 2Zm5.81 14.17c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.2-1.18-1.57-1.18-3 0-1.42.74-2.12 1.01-2.41.26-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.59.83 2.03.9 2.18.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.02 1.12 1 2.07 1.31 2.37 1.46.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.34.08.13.08.72-.16 1.4Z" />
                  </svg>
                  <span>WhatsApp করুন</span>
                </a>
              </div>
            );
          })()}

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
