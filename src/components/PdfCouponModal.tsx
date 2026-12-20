import React, { useEffect, useState } from 'react';
import { Check, Info, Lock, ShieldCheck, X } from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import type { ThemeMode } from '../types/quran';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import {
  buildWhatsAppDeepLink,
  getWhatsAppPdfCouponMessage,
} from '../utils/whatsappLink';
import {
  ensureQcfV4PageFontLoaded,
  getQcfV4FontFamily,
  getQcfV4PaletteName,
  isQcfV4PageFontLoaded,
  QCF_V4_BISMILLAH_WORDS,
} from '../utils/qcfV4Font';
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
  const { lang, uiFontClass, copy } = useAppLanguage();
  const [code, setCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qcfP1Ready, setQcfP1Ready] = useState<boolean>(() =>
    isQcfV4PageFontLoaded(1)
  );

  useEffect(() => {
    if (!open) return;
    setCode('');
    setErrorMsg(null);

    let cancelled = false;
    if (!isQcfV4PageFontLoaded(1)) {
      void ensureQcfV4PageFontLoaded(1).then((ok) => {
        if (ok && !cancelled) setQcfP1Ready(true);
      });
    } else {
      setQcfP1Ready(true);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  useModalBackHandler(open, onClose);

  if (!open) return null;

  const t =
    lang === 'en'
      ? {
          subtitle: 'Enter the 6-digit secret coupon code before downloading',
          waBtnShort: 'Message on WhatsApp',
          featureToc: 'Indexed Table of Contents',
          featureB5: 'Print-ready B5 PDF',
          inputLabel: 'Enter 6-digit coupon code',
          fontTitle: 'Arabic Script (Font & Tajweed Options)',
          fontDesc:
            'Available in both Classic Nastaliq and Madani Uthmani scripts, with optional color-coded Tajweed.',
          nastaliqName: 'Classic Nastaliq Font',
          madinaName: 'Madani Uthmani Font',
          variantPlain: 'Plain',
          variantTajweed: 'Color Tajweed',
          transTitle:
            'Mukhtasar Translation / Tafsir (Bengali, English, Arabic, Chinese)',
          transBn: 'Mukhtasar Bengali',
          transEn: 'Mukhtasar English',
          transAr: 'Mukhtasar Arabic',
          transZh: 'Mukhtasar Chinese',
          noGrammarBullet:
            'The word-by-word Arabic grammar section is not included in the PDF.',
          oneTimeBefore: 'One coupon code allows up to ',
          oneTimeStrong: '1 PDF download',
          oneTimeAfter: '.',
          verifyBtn: 'Verify',
          errFormat: 'Please enter a valid 6-digit coupon code.',
          errUsed:
            'This coupon code has already been used once. Each coupon is valid for 1 PDF download — please use a new code.',
          errInvalid:
            'Invalid coupon code. Please enter a valid 6-digit code or request one via WhatsApp above.',
        }
      : lang === 'ar'
        ? {
            subtitle: 'أدخل رمز القسيمة السري المكوّن من ٦ أرقام قبل التنزيل',
            waBtnShort: 'تواصل عبر واتساب',
            featureToc: 'فهرس منسق بأرقام الصفحات',
            featureB5: 'ملف PDF مقاس B5 للطباعة',
            inputLabel: 'أدخل رمز القسيمة (٦ أرقام)',
            fontTitle: 'النص القرآني (خيارات الخط والتجويد)',
            fontDesc:
              'يتوفر كل من الخط النستعليق الشائع والخط المدني العثماني بالنسخة العادية أو بألوان التجويد.',
            nastaliqName: 'الخط النستعليق الشائع',
            madinaName: 'المدني العثماني',
            variantPlain: 'عادي',
            variantTajweed: 'تجويد ملون',
            transTitle:
              'التفسير المختصر (البنغالية والإنجليزية والعربية والصينية)',
            transBn: 'المختصر البنغالي',
            transEn: 'المختصر الإنجليزي',
            transAr: 'المختصر العربي',
            transZh: 'المختصر الصيني',
            noGrammarBullet:
              'قسم الإعراب التفصيلي للكلمات غير مضمّن في ملف PDF.',
            oneTimeBefore: 'يسمح الرمز الواحد بتنزيل ملف PDF ',
            oneTimeStrong: 'مرة واحدة فقط',
            oneTimeAfter: '.',
            verifyBtn: 'تحقق',
            errFormat: 'يُرجى إدخال رمز قسيمة صحيح مكوّن من ٦ أرقام.',
            errUsed:
              'تم استخدام رمز القسيمة هذا من قبل. كل رمز صالح لتنزيل واحد فقط — يُرجى استخدام رمز جديد.',
            errInvalid:
              'رمز القسيمة غير صحيح. يُرجى إدخال رمز مكوّن من ٦ أرقام أو طلبه عبر رابط واتساب أعلاه.',
          }
        : lang === 'zh'
          ? {
              subtitle: '下载前请输入 6 位秘密兑换码',
              waBtnShort: '通过 WhatsApp 联系',
              featureToc: '含页码清晰目录',
              featureB5: '印刷级 B5 PDF',
              inputLabel: '输入 6 位兑换码',
              fontTitle: '阿拉伯语原文（字体与泰吉威德选项）',
              fontDesc:
                '支持经典常用纳斯塔利格体与麦地那奥斯曼体两种字体，并可选择常规版或彩色泰吉威德诵读标注版。',
              nastaliqName: '常用纳斯塔利格字体',
              madinaName: '麦地那奥斯曼体',
              variantPlain: '常规',
              variantTajweed: '彩色泰吉威德',
              transTitle: '简明经注 / 译文（孟加拉语、英语、阿拉伯语、中文）',
              transBn: '简明孟加拉语译注',
              transEn: '简明英语译注',
              transAr: '简明阿拉伯语经注',
              transZh: '简明中文译注',
              noGrammarBullet: 'PDF 电子书中不包含逐词阿拉伯语语法解析部分。',
              oneTimeBefore: '每个兑换码最多仅可下载 ',
              oneTimeStrong: '1 次 PDF',
              oneTimeAfter: '。',
              verifyBtn: '验证',
              errFormat: '请输入有效的 6 位数字兑换码。',
              errUsed:
                '此兑换码已被使用过一次。每个兑换码仅限下载 1 次 PDF，请使用新的兑换码。',
              errInvalid:
                '兑换码无效。请输入正确的 6 位兑换码，或通过上方 WhatsApp 链接获取。',
            }
          : {
              subtitle: 'ডাউনলোডের আগে ৬ সংখ্যার গোপন কুপন কোড দিন',
              waBtnShort: 'WhatsApp করুন',
              featureToc: 'পৃষ্ঠা নম্বরসহ গোছানো সূচিপত্র',
              featureB5: 'B5 সাইজের প্রিন্ট-রেডি PDF',
              inputLabel: '৬ সংখ্যার কুপন কোড লিখুন',
              fontTitle: 'মূল আরবি (ফন্ট ও তাজউইদ বিকল্প)',
              fontDesc:
                'প্রচলিত নাস্তালিক ফন্ট ও আরব দেশীয় মাদানী উসমানি—এই দুই ফন্টেই সাধারণ এবং রঙিন তাজউইদসহ কুরআন বেছে নেওয়ার সুবিধা রয়েছে।',
              nastaliqName: 'প্রচলিত নাস্তালিক ফন্ট',
              madinaName: 'মাদানী উসমানি ফন্ট',
              variantPlain: 'সাধারণ',
              variantTajweed: 'রঙিন তাজউইদ',
              transBn: 'বাংলা অর্থ',
              transEn: 'ইংরেজি অর্থ',
              transAr: 'আরবি অর্থ',
              transZh: 'চাইনিজ অর্থ',
              noGrammarBullet: 'এই পিডিএফে আরবি গ্রামার অংশটি থাকবে না।',
              oneTimeBefore: 'একটি কুপন কোড দিয়ে সর্বোচ্চ ',
              oneTimeStrong: '১ বারই',
              oneTimeAfter: ' PDF ডাউনলোড করা যাবে।',
              verifyBtn: 'যাচাই করুন',
              errFormat: 'অনুগ্রহ করে ৬ সংখ্যার সঠিক কুপন কোড লিখুন।',
              errUsed:
                'এই কুপন কোডটি ইতোমধ্যে একবার ব্যবহার করা হয়েছে। ১টি কুপন দিয়ে ১ বারই PDF ডাউনলোড করা যায় — অনুগ্রহ করে নতুন কুপন কোড ব্যবহার করুন।',
              errInvalid:
                'কুপন কোডটি সঠিক নয়। অনুগ্রহ করে সঠিক ৬ সংখ্যার কোড দিন অথবা নিচের হোয়াটসঅ্যাপ লিংক থেকে কোড সংগ্রহ করুন।',
            };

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
        setErrorMsg(t.errFormat);
      } else if (res.reason === 'used') {
        setErrorMsg(t.errUsed);
      } else {
        setErrorMsg(t.errInvalid);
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
        className={`${uiFontClass} flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border shadow-2xl sm:rounded-xl ${surfaceClass}`}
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
                className={`${uiFontClass} text-base font-bold sm:text-lg`}
              >
                {copy.pdfCouponModalTitle}
              </h2>
              <p className={`text-xs ${mutedClass}`}>
                {t.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeLabel}
            className={`rounded-full p-1.5 transition-colors ${
              theme === 'dark' ? 'hover:bg-[#24201C]' : 'hover:bg-black/5'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="toc-scroll flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {/* Top WhatsApp Help, Sample Preview & Coupon Link */}
          {(() => {
            const waLink = buildWhatsAppDeepLink(getWhatsAppPdfCouponMessage(lang));
            return (
              <div
                className={`flex flex-wrap items-center justify-between gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${borderClass}`}
              >
                <span className={`min-w-0 flex-1 ${mutedClass}`}>
                  {copy.pdfCouponWhatsappPrompt}
                </span>
                <a
                  href={waLink.href}
                  target={waLink.openInNewTab ? '_blank' : undefined}
                  rel={waLink.openInNewTab ? 'noopener noreferrer' : undefined}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-[13px] ${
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
                  <span>{t.waBtnShort}</span>
                </a>
              </div>
            );
          })()}

          <div>
            <label
              htmlFor="pdf-coupon-single-input"
              className={`${uiFontClass} mb-1.5 block text-xs font-semibold sm:text-sm`}
            >
              {t.inputLabel}
            </label>
            <input
              id="pdf-coupon-single-input"
              dir="ltr"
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
            className={`rounded-lg border px-3.5 py-3.5 text-xs leading-relaxed ${noteBoxClass}`}
          >
            <div className={`flex items-start gap-2 font-medium leading-relaxed ${accentTextClass}`}>
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {copy.pdfCouponDesc}
              </span>
            </div>

            <div className="no-scrollbar mt-2 flex flex-nowrap items-center justify-center gap-4 overflow-x-auto text-[10.5px] font-semibold whitespace-nowrap sm:gap-5 sm:text-[11.5px]">
              <span className="inline-flex shrink-0 items-center gap-1">
                <Check className={`h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
                <span>{t.featureToc}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1">
                <Check className={`h-3.5 w-3.5 shrink-0 ${accentTextClass}`} />
                <span>{t.featureB5}</span>
              </span>
            </div>

            {/* Arabic Font & Tajweed Options */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div
                className={`flex flex-col items-center rounded-md border px-2.5 py-2.5 text-center transition-colors ${
                  theme === 'dark'
                    ? 'border-[#332E29] bg-[#161411]'
                    : theme === 'white'
                      ? 'border-neutral-200 bg-white'
                      : 'border-[#E2D8C5] bg-[#FBF8F1]'
                }`}
              >
                <div
                  dir="rtl"
                  lang="ar"
                  className={`font-qpc-nastaleeq mb-1.5 flex h-[44px] w-full items-center justify-center border-b pb-1 text-center text-[22px] leading-none sm:text-[24px] ${borderClass} ${
                    theme === 'dark' ? 'text-[#EAE4D7]' : 'text-[#1C1917]'
                  }`}
                >
                  بِسْمِ اللّٰهِ
                </div>
                <div className="text-[11px] leading-snug font-semibold">
                  {t.nastaliqName}
                </div>
                <div
                  className={`mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[10px] leading-tight ${mutedClass}`}
                >
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        theme === 'dark' ? 'bg-[#A39A8C]' : 'bg-[#44403C]'
                      }`}
                    />
                    {t.variantPlain}
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center -space-x-0.5"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#C81E1E]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                    </span>
                    {t.variantTajweed}
                  </span>
                </div>
              </div>

              <div
                className={`flex flex-col items-center rounded-md border px-2.5 py-2.5 text-center transition-colors ${
                  theme === 'dark'
                    ? 'border-[#332E29] bg-[#161411]'
                    : theme === 'white'
                      ? 'border-neutral-200 bg-white'
                      : 'border-[#E2D8C5] bg-[#FBF8F1]'
                }`}
              >
                <div
                  dir="rtl"
                  lang="ar"
                  style={
                    qcfP1Ready
                      ? ({
                          fontFamily: `'${getQcfV4FontFamily(1)}', var(--font-madina-mushaf)`,
                          fontPalette: getQcfV4PaletteName(
                            1,
                            theme === 'dark' ? 'plain-dark' : 'plain-light'
                          ),
                        } as React.CSSProperties)
                      : ({
                          fontFamily: 'var(--font-madina-mushaf)',
                        } as React.CSSProperties)
                  }
                  className={`mb-1.5 flex h-[44px] w-full items-center justify-center border-b pb-1 text-center text-[22px] leading-none sm:text-[24px] ${borderClass} ${
                    theme === 'dark' ? 'text-[#EAE4D7]' : 'text-[#1C1917]'
                  }`}
                >
                  {qcfP1Ready
                    ? `${QCF_V4_BISMILLAH_WORDS[0].code} ${QCF_V4_BISMILLAH_WORDS[1].code}`
                    : 'بِسْمِ ٱللَّهِ'}
                </div>
                <div className="text-[11px] leading-snug font-semibold">
                  {t.madinaName}
                </div>
                <div
                  className={`mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[10px] leading-tight ${mutedClass}`}
                >
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        theme === 'dark' ? 'bg-[#A39A8C]' : 'bg-[#44403C]'
                      }`}
                    />
                    {t.variantPlain}
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center -space-x-0.5"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#C81E1E]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                    </span>
                    {t.variantTajweed}
                  </span>
                </div>
              </div>
            </div>

            {/* Mukhtasar Translation Options */}
            <div
              className={`mt-2.5 rounded-md border p-2.5 ${
                theme === 'dark'
                  ? 'border-[#332E29] bg-[#161411]'
                  : theme === 'white'
                    ? 'border-neutral-200 bg-white'
                    : 'border-[#E2D8C5] bg-[#FBF8F1]'
              }`}
            >
              <ul className="no-scrollbar flex flex-nowrap items-center justify-between gap-2 overflow-x-auto text-[10.5px] font-medium whitespace-nowrap sm:text-[11.5px]">
                <li className="flex shrink-0 items-center gap-1">
                  <Check className={`h-3 w-3 shrink-0 ${accentTextClass}`} />
                  <span>{t.transBn}</span>
                </li>
                <li className="flex shrink-0 items-center gap-1">
                  <Check className={`h-3 w-3 shrink-0 ${accentTextClass}`} />
                  <span>{t.transAr}</span>
                </li>
                <li className="flex shrink-0 items-center gap-1">
                  <Check className={`h-3 w-3 shrink-0 ${accentTextClass}`} />
                  <span>{t.transEn}</span>
                </li>
                <li className="flex shrink-0 items-center gap-1">
                  <Check className={`h-3 w-3 shrink-0 ${accentTextClass}`} />
                  <span>{t.transZh}</span>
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
                <span>{t.noGrammarBullet}</span>
              </div>
              <div className={`flex items-start gap-2 ${mutedClass}`}>
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    theme === 'dark' ? 'bg-emerald-400' : 'bg-[#14532D]'
                  }`}
                />
                <span>
                  {t.oneTimeBefore}
                  <span className="font-semibold">{t.oneTimeStrong}</span>
                  {t.oneTimeAfter}
                </span>
              </div>
            </div>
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
              {copy.pdfCancelBtn}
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
              <span>{t.verifyBtn}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
