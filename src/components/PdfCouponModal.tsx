import React, { useEffect, useRef, useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import type { ThemeMode } from '../types/quran';
import { toEnglishDigits } from '../utils/quranMerge';

interface PdfCouponModalProps {
  open: boolean;
  onClose: () => void;
  onVerified: () => void;
  theme: ThemeMode;
}

const EXPECTED_CODES: readonly [string, string, string] = [
  '373128',
  '229976',
  '426194',
];

export const PdfCouponModal: React.FC<PdfCouponModalProps> = ({
  open,
  onClose,
  onVerified,
  theme,
}) => {
  const [codes, setCodes] = useState<[string, string, string]>(['', '', '']);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRefs = [
    useRef<HTMLInputElement | null>(null),
    useRef<HTMLInputElement | null>(null),
    useRef<HTMLInputElement | null>(null),
  ];

  useEffect(() => {
    if (!open) return;
    setCodes(['', '', '']);
    setErrorMsg(null);
    const timer = window.setTimeout(() => {
      inputRefs[0].current?.focus();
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

  const inputBgClass =
    theme === 'paper'
      ? 'bg-white border-[#D6C9B0] text-[#1C1917] focus:border-[#14532D]'
      : theme === 'white'
        ? 'bg-neutral-50 border-neutral-300 text-neutral-950 focus:border-[#14532D]'
        : 'bg-[#11100E] border-[#38312A] text-[#EAE4D7] focus:border-emerald-500';

  const accentTextClass =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const sanitizeDigits = (raw: string) =>
    toEnglishDigits(raw).replace(/\D/g, '');

  const handleChange = (idx: 0 | 1 | 2, rawValue: string) => {
    setErrorMsg(null);
    const digitsOnly = sanitizeDigits(rawValue);

    // If user typed/pasted multiple codes into one field (e.g., "373128,229976,426194")
    const splitParts = toEnglishDigits(rawValue)
      .split(/[\s,;|\-/]+/)
      .map((p) => p.replace(/\D/g, ''))
      .filter(Boolean);

    if (idx === 0 && splitParts.length === 3) {
      setCodes([
        splitParts[0].slice(0, 6),
        splitParts[1].slice(0, 6),
        splitParts[2].slice(0, 6),
      ]);
      inputRefs[2].current?.focus();
      return;
    }

    if (idx === 0 && digitsOnly.length > 6) {
      const c0 = digitsOnly.slice(0, 6);
      const c1 = digitsOnly.slice(6, 12);
      const c2 = digitsOnly.slice(12, 18);
      setCodes([c0, c1, c2]);
      if (c2.length > 0) {
        inputRefs[2].current?.focus();
      } else if (c1.length > 0) {
        inputRefs[1].current?.focus();
      }
      return;
    }

    const nextDigit = digitsOnly.slice(0, 6);
    setCodes((prev) => {
      const copy: [string, string, string] = [...prev] as [
        string,
        string,
        string,
      ];
      copy[idx] = nextDigit;
      return copy;
    });

    if (nextDigit.length === 6 && idx < 2) {
      inputRefs[idx + 1].current?.focus();
    }
  };

  const handleInputKeyDown = (
    idx: 0 | 1 | 2,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'Backspace' && codes[idx].length === 0 && idx > 0) {
      inputRefs[idx - 1].current?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codes.map((c) => sanitizeDigits(c).trim());

    if (cleaned.some((c) => c.length !== 6)) {
      setErrorMsg('অনুগ্রহ করে ৩টি বক্সেই সঠিক ৬ সংখ্যার গোপন নম্বর লিখুন।');
      return;
    }

    const isMatch =
      cleaned[0] === EXPECTED_CODES[0] &&
      cleaned[1] === EXPECTED_CODES[1] &&
      cleaned[2] === EXPECTED_CODES[2];

    if (!isMatch) {
      setErrorMsg(
        'গোপন কুপন কোড সঠিক হয়নি। অনুগ্রহ করে ৩টি সঠিক নম্বর যাচাই করে আবার দিন।'
      );
      return;
    }

    setErrorMsg(null);
    onVerified();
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
        className={`font-book-serif flex w-full max-w-md flex-col overflow-hidden rounded-t-2xl border shadow-2xl sm:rounded-xl ${surfaceClass}`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between border-b px-5 py-3.5 ${borderClass}`}
        >
          <div className="flex items-center gap-2.5">
            <Lock className={`h-5 w-5 shrink-0 ${accentTextClass}`} />
            <div>
              <h2
                id="pdf-coupon-modal-title"
                className="font-book-serif text-base font-bold sm:text-lg"
              >
                গোপন কুপন কোড যাচাইকরণ
              </h2>
              <p className={`text-xs ${mutedClass}`}>
                পিডিএফ ডাউনলোড ও প্রিন্টের জন্য কুপন কোড প্রয়োজন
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
        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5">
          <p className={`text-xs leading-relaxed sm:text-sm ${mutedClass}`}>
            পিডিএফ (PDF) ডাউনলোড অপশন খুলতে অনুগ্রহ করে নির্ধারিত ৩টি গোপন কুপন
            নম্বর নিচের ঘরে লিখুন:
          </p>

          <div className="grid grid-cols-3 gap-2.5">
            {([0, 1, 2] as const).map((idx) => (
              <div key={idx}>
                <label
                  htmlFor={`pdf-coupon-input-${idx}`}
                  className={`font-book-serif mb-1 block text-center text-[11px] font-semibold ${mutedClass}`}
                >
                  নম্বর {idx === 0 ? '১' : idx === 1 ? '২' : '৩'}
                </label>
                <input
                  ref={inputRefs[idx]}
                  id={`pdf-coupon-input-${idx}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={idx === 0 ? 24 : 6}
                  value={codes[idx]}
                  onChange={(e) => handleChange(idx, e.target.value)}
                  onKeyDown={(e) => handleInputKeyDown(idx, e)}
                  placeholder="••••••"
                  className={`w-full rounded-md border px-2 py-2.5 text-center font-mono text-sm font-semibold tracking-widest outline-none transition-colors sm:text-base ${inputBgClass}`}
                />
              </div>
            ))}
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
