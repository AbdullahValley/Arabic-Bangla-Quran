import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Lock,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ARABIC_FONT_OPTIONS,
  DEFAULT_ARABIC_FONT_ID,
  DEFAULT_TRANSLATION_ORDER,
  type ArabicFontId,
  type MergedSurah,
  type PdfPageSize,
  type ReadingLayout,
  type ThemeMode,
  type TranslationLanguage,
} from '../types/quran';
import {
  calibrateImagePdfSizeMb,
  ensurePdfFontsLoaded,
  estimateImagePdfSizeMb,
  estimateVectorPdfSizeMb,
  generateAndDownloadBookPdf,
  paginateBookForPdf,
  PDF_IMAGE_QUALITY_SPECS,
  PDF_SIZE_SPECS,
  printBookViaBrowser,
  renderPdfPagePreviewUrl,
  type PdfContentOptions,
  type PdfImageQuality,
} from '../utils/exportBookPdf';
import {
  getCachedMukhtasarMap,
  loadMukhtasarMap,
  type RawMukhtasarMap,
} from '../utils/mukhtasarTafsir';
import {
  ensureQcfPdfPageFontLoaded,
  loadAllQcfVersesBulk,
  loadQcfPdfPagesBatch,
} from '../utils/qcfV4Font';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { PDF_PRINT_SECRET_PASSWORD } from '../utils/pdfCoupons';
import { toBengaliDigits } from '../utils/quranMerge';
import { TajweedIcon } from './TajweedIcon';

function formatFileSizeBn(
  mb: number,
  unitStyle: 'long' | 'short' = 'long'
): string {
  if (mb >= 999.5) {
    const gb = mb / 1000;
    const num =
      gb >= 10
        ? gb.toFixed(1).replace(/\.0$/, '')
        : gb.toFixed(2).replace(/\.00$/, '');
    const unit = unitStyle === 'short' ? 'GB' : 'গিগাবাইট';
    return `${toBengaliDigits(num)} ${unit}`;
  }
  const num = mb >= 100 ? String(Math.round(mb)) : mb.toFixed(1);
  const unit = unitStyle === 'short' ? 'MB' : 'মেগাবাইট';
  return `${toBengaliDigits(num)} ${unit}`;
}

interface PdfExportModalProps {
  open: boolean;
  onClose: () => void;
  surahs: MergedSurah[];
  defaultLayout: ReadingLayout;
  defaultShowArabic?: boolean;
  defaultArabicFont?: ArabicFontId;
  defaultShowBengali?: boolean;
  defaultTajweedEnabled?: boolean;
  defaultSelectedTranslations?: TranslationLanguage[];
  translationOrder?: TranslationLanguage[];
  theme: ThemeMode;
  verifiedCouponCode: string | null;
  onConsumeCoupon: (code: string) => void;
  onSuccessNotice: (message: string) => void;
}

const PAGE_SIZES: PdfPageSize[] = ['B5', 'A5', 'A4'];
const QUALITY_OPTIONS: PdfImageQuality[] = ['standard', 'high', 'ultra'];

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  open,
  onClose,
  surahs,
  defaultLayout,
  defaultShowArabic = true,
  defaultArabicFont = DEFAULT_ARABIC_FONT_ID,
  defaultShowBengali = true,
  defaultTajweedEnabled = false,
  defaultSelectedTranslations,
  translationOrder = DEFAULT_TRANSLATION_ORDER,
  theme,
  verifiedCouponCode,
  onConsumeCoupon,
  onSuccessNotice,
}) => {
  const initialSelected =
    defaultSelectedTranslations ?? (defaultShowBengali ? ['bn'] : []);
  const initialHasAnyTrans = initialSelected.length > 0;

  const [pageSize, setPageSize] = useState<PdfPageSize>('B5');
  const [includeArabic, setIncludeArabic] = useState<boolean>(
    defaultShowArabic || !initialHasAnyTrans
  );
  const [tajweedEnabled, setTajweedEnabled] = useState<boolean>(
    defaultTajweedEnabled
  );
  const [includeBengali, setIncludeBengali] = useState<boolean>(
    initialSelected.includes('bn') || (!defaultShowArabic && !initialHasAnyTrans)
  );
  const [includeEnglish, setIncludeEnglish] = useState<boolean>(
    initialSelected.includes('en')
  );
  const [includeArabicTranslation, setIncludeArabicTranslation] =
    useState<boolean>(initialSelected.includes('ar'));
  const [remoteMaps, setRemoteMaps] = useState<{
    en: RawMukhtasarMap | null;
    ar: RawMukhtasarMap | null;
  }>(() => ({
    en: getCachedMukhtasarMap('en'),
    ar: getCachedMukhtasarMap('ar'),
  }));
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [remoteRetrySeq, setRemoteRetrySeq] = useState(0);

  const hasAnyTranslation =
    includeBengali || includeEnglish || includeArabicTranslation;
  const layout: ReadingLayout =
    !includeArabic && hasAnyTranslation ? 'verse' : 'book';
  const [imageQuality, setImageQuality] = useState<PdfImageQuality>('high');
  const [fontsReady, setFontsReady] = useState(false);
  const [qcfTick, setQcfTick] = useState(0);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);
  const [progressPhase, setProgressPhase] = useState<'fonts' | 'pages'>('pages');
  const [progress, setProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const [vectorUnlocked, setVectorUnlocked] = useState(false);
  const [showVectorPasswordPrompt, setShowVectorPasswordPrompt] = useState(false);
  const [vectorPasswordInput, setVectorPasswordInput] = useState('');
  const [vectorPasswordError, setVectorPasswordError] = useState<string | null>(null);
  const [sessionConsumed, setSessionConsumed] = useState(false);
  const [calibratedMbByQuality, setCalibratedMbByQuality] = useState<
    Partial<Record<PdfImageQuality, number>>
  >({});
  const abortRef = useRef<AbortController | null>(null);
  const attemptedQcfKeysRef = useRef<Set<string>>(new Set());
  const imageQualityRef = useRef<PdfImageQuality>(imageQuality);
  imageQualityRef.current = imageQuality;

  useEffect(() => {
    if (!open) return;
    const nextSelected =
      defaultSelectedTranslations ?? (defaultShowBengali ? ['bn'] : []);
    const nextHasAnyTrans = nextSelected.length > 0;
    const nextIncludeArabic = defaultShowArabic || !nextHasAnyTrans;
    setIncludeArabic(nextIncludeArabic);
    setTajweedEnabled(defaultTajweedEnabled);
    setIncludeBengali(
      nextSelected.includes('bn') || (!defaultShowArabic && !nextHasAnyTrans)
    );
    setIncludeEnglish(nextSelected.includes('en'));
    setIncludeArabicTranslation(nextSelected.includes('ar'));
    setPreviewIdx(null);
    setErrorMsg(null);
    setPrintNotice(null);
    setRemoteError(null);
    setVectorUnlocked(false);
    setShowVectorPasswordPrompt(false);
    setVectorPasswordInput('');
    setVectorPasswordError(null);
    setSessionConsumed(false);
    setFontsReady(false);
    let active = true;
    const needsQcf = defaultArabicFont === 'madina' && nextIncludeArabic;
    const activeTajweed = nextIncludeArabic && defaultTajweedEnabled;
    void Promise.all([
      ensurePdfFontsLoaded(),
      needsQcf ? loadAllQcfVersesBulk() : Promise.resolve(null),
      needsQcf
        ? loadQcfPdfPagesBatch([1, 2, 3, 4], activeTajweed)
        : Promise.resolve(0),
    ]).then(() => {
      if (active) {
        setFontsReady(true);
        if (needsQcf) {
          setQcfTick((t) => t + 1);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [
    open,
    defaultLayout,
    defaultShowArabic,
    defaultArabicFont,
    defaultShowBengali,
    defaultTajweedEnabled,
    defaultSelectedTranslations,
  ]);

  useEffect(() => {
    if (!open) return;
    const needed: Array<'en' | 'ar'> = [];
    if (includeEnglish && !getCachedMukhtasarMap('en')) needed.push('en');
    if (includeArabicTranslation && !getCachedMukhtasarMap('ar')) needed.push('ar');

    setRemoteMaps({
      en: includeEnglish ? getCachedMukhtasarMap('en') : null,
      ar: includeArabicTranslation ? getCachedMukhtasarMap('ar') : null,
    });

    if (needed.length === 0) {
      setRemoteLoading(false);
      setRemoteError(null);
      return;
    }

    let cancelled = false;
    setRemoteLoading(true);
    setRemoteError(null);

    Promise.all(needed.map((lang) => loadMukhtasarMap(lang)))
      .then(() => {
        if (cancelled) return;
        setRemoteMaps({
          en: includeEnglish ? getCachedMukhtasarMap('en') : null,
          ar: includeArabicTranslation ? getCachedMukhtasarMap('ar') : null,
        });
        setRemoteError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setRemoteError(
          err instanceof Error
            ? err.message
            : 'অনুবাদ ফাইল লোড করতে সমস্যা হয়েছে।'
        );
      })
      .finally(() => {
        if (!cancelled) setRemoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, includeEnglish, includeArabicTranslation, remoteRetrySeq]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const remoteReady =
    (!includeEnglish || Boolean(remoteMaps.en)) &&
    (!includeArabicTranslation || Boolean(remoteMaps.ar));

  const pdfContentOptions: PdfContentOptions = useMemo(
    () => ({
      includeArabic,
      includeBengali,
      includeEnglish,
      includeArabicTranslation,
      tajweedEnabled: includeArabic && tajweedEnabled,
      arabicFont: defaultArabicFont,
      translationOrder,
      remoteMaps,
    }),
    [
      includeArabic,
      includeBengali,
      includeEnglish,
      includeArabicTranslation,
      tajweedEnabled,
      defaultArabicFont,
      translationOrder,
      remoteMaps,
    ]
  );

  // Ensure QCF bulk map + opening pages load if user toggles Arabic/Tajweed inside the modal
  useEffect(() => {
    if (!open || !includeArabic || defaultArabicFont !== 'madina') return;
    let active = true;
    const activeTajweed = includeArabic && tajweedEnabled;
    void Promise.all([
      loadAllQcfVersesBulk(),
      loadQcfPdfPagesBatch([1, 2, 3, 4], activeTajweed),
    ]).then(() => {
      if (active) setQcfTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [open, includeArabic, defaultArabicFont, tajweedEnabled]);

  const paginated = useMemo(() => {
    if (!open || surahs.length === 0 || !fontsReady || !remoteReady) {
      return null;
    }
    return paginateBookForPdf(surahs, pageSize, layout, pdfContentOptions);
  }, [
    open,
    surahs,
    pageSize,
    layout,
    pdfContentOptions,
    fontsReady,
    remoteReady,
    qcfTick,
  ]);

  const firstSurahPageIdx = paginated ? 1 + paginated.tocPageCount : 4;
  const effectivePreviewIdx = paginated
    ? Math.max(0, Math.min(paginated.pages.length - 1, previewIdx ?? firstSurahPageIdx))
    : 0;

  // Clamp previewIdx when paginated book changes
  useEffect(() => {
    if (!paginated || previewIdx === null) return;
    if (previewIdx >= paginated.pages.length) {
      setPreviewIdx(Math.max(0, paginated.pages.length - 1));
    }
  }, [paginated, previewIdx]);

  // Load any pending QCF fonts needed for the currently viewed preview page on demand
  useEffect(() => {
    if (!open || !paginated || !includeArabic || defaultArabicFont !== 'madina') {
      return;
    }
    const page = paginated.pages[effectivePreviewIdx];
    if (!page || page.kind !== 'surah' || !page.pendingQcfPages?.length) {
      return;
    }
    const activeTajweed = includeArabic && tajweedEnabled;
    const toFetch = page.pendingQcfPages.filter((p) => {
      const k = `${activeTajweed ? 1 : 0}:${p}`;
      if (attemptedQcfKeysRef.current.has(k)) return false;
      attemptedQcfKeysRef.current.add(k);
      return true;
    });
    if (toFetch.length === 0) return;

    let active = true;
    void Promise.all(
      toFetch.map((p) => ensureQcfPdfPageFontLoaded(p, activeTajweed))
    ).then((results) => {
      if (active && results.some(Boolean)) {
        setQcfTick((t) => t + 1);
      }
    });
    return () => {
      active = false;
    };
  }, [
    open,
    paginated,
    effectivePreviewIdx,
    includeArabic,
    defaultArabicFont,
    tajweedEnabled,
  ]);

  useEffect(() => {
    if (!open || !paginated) {
      setCalibratedMbByQuality({});
      return;
    }
    setCalibratedMbByQuality({});
    let active = true;
    const preferred = imageQualityRef.current;
    const orderedQualities: PdfImageQuality[] = [
      preferred,
      ...QUALITY_OPTIONS.filter((q) => q !== preferred),
    ];

    void (async () => {
      for (const qId of orderedQualities) {
        if (!active) return;
        const measured = await calibrateImagePdfSizeMb(paginated, qId);
        if (!active) return;
        if (measured !== null) {
          setCalibratedMbByQuality((prev) => ({ ...prev, [qId]: measured }));
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [open, paginated]);

  const previewUrl = useMemo(() => {
    if (!paginated) return '';
    const page = paginated.pages[effectivePreviewIdx] ?? paginated.pages[0];
    if (!page) return '';
    return renderPdfPagePreviewUrl(
      page,
      paginated.spec,
      layout,
      paginated.arabicFont
    );
  }, [paginated, effectivePreviewIdx, layout]);

  const getQualityMb = (qId: PdfImageQuality): number | null => {
    if (!paginated) return null;
    return (
      calibratedMbByQuality[qId] ??
      estimateImagePdfSizeMb(paginated, qId, pdfContentOptions)
    );
  };

  const activeImagePdfMb = getQualityMb(imageQuality);
  const vectorPdfMb = paginated
    ? estimateVectorPdfSizeMb(paginated, pdfContentOptions)
    : null;

  const handleClose = () => {
    if (isGenerating) {
      abortRef.current?.abort();
      setIsGenerating(false);
    }
    onClose();
  };

  useModalBackHandler(open, handleClose);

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

  const handleStartDownload = async () => {
    if (isGenerating || isPreparingPrint || surahs.length === 0) return;
    if (sessionConsumed || !verifiedCouponCode) {
      setErrorMsg(
        'এই কুপন কোডটি ইতোমধ্যে একবার ব্যবহার করা হয়েছে। নতুন ডাউনলোডের জন্য আরেকটি কুপন কোড ব্যবহার করুন।'
      );
      return;
    }
    setErrorMsg(null);
    setPrintNotice(null);
    setIsGenerating(true);
    setProgressPhase(
      includeArabic && defaultArabicFont === 'madina' ? 'fonts' : 'pages'
    );
    setProgress({ current: 0, total: paginated?.totalPages ?? 0 });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const total = await generateAndDownloadBookPdf(
        surahs,
        pageSize,
        layout,
        undefined,
        controller.signal,
        imageQuality,
        pdfContentOptions,
        (phase, current, totalCount) => {
          setProgressPhase(phase);
          setProgress({ current, total: totalCount });
        }
      );
      setSessionConsumed(true);
      onConsumeCoupon(verifiedCouponCode);
      onSuccessNotice(
        `${pageSize} মাপে (${PDF_IMAGE_QUALITY_SPECS[imageQuality].sublabel}) ${toBengaliDigits(total)} পৃষ্ঠার PDF ডাউনলোড হয়েছে।`
      );
      setIsGenerating(false);
      onClose();
    } catch (err) {
      setIsGenerating(false);
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'পিডিএফ তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
    }
  };

  const handlePrintVectorPdf = async (couponOverride?: string) => {
    const activeCoupon = couponOverride ?? verifiedCouponCode;
    if (isGenerating || isPreparingPrint || surahs.length === 0) return;
    if (sessionConsumed || !activeCoupon) {
      setErrorMsg(
        'এই কুপন কোডটি ইতোমধ্যে একবার ব্যবহার করা হয়েছে। নতুন ডাউনলোডের জন্য আরেকটি কুপন কোড ব্যবহার করুন।'
      );
      return;
    }
    setErrorMsg(null);
    setPrintNotice(null);
    setIsPreparingPrint(true);
    try {
      const res = await printBookViaBrowser(
        surahs,
        pageSize,
        layout,
        pdfContentOptions
      );
      setSessionConsumed(true);
      onConsumeCoupon(activeCoupon);
      if (res.mode === 'fallback-downloaded') {
        setPrintNotice(
          `প্রিভিউ ফ্রেমে ব্রাউজার সরাসরি প্রিন্ট ডায়ালগ ব্লক করেছে, তাই প্রিন্ট-রেডি ফাইল (${res.fallbackFileName}) ডাউনলোড হয়েছে। ফাইলটি ব্রাউজারে খুললেই প্রিন্ট / Save as PDF ডায়ালগ চালু হবে।`
        );
      } else {
        onSuccessNotice(
          `${pageSize} মাপের কপিযোগ্য প্রিন্ট সংস্করণ (${toBengaliDigits(res.totalPages)} পৃষ্ঠা) প্রস্তুত হয়েছে।`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'প্রিন্ট ডায়ালগ খোলা যায়নি।'
      );
    } finally {
      setIsPreparingPrint(false);
    }
  };

  const handleVectorButtonClick = () => {
    if (sessionConsumed || !verifiedCouponCode) {
      setErrorMsg(
        'এই কুপন কোডটি ইতোমধ্যে একবার ব্যবহার করা হয়েছে। নতুন ডাউনলোডের জন্য আরেকটি কুপন কোড ব্যবহার করুন।'
      );
      return;
    }
    if (!vectorUnlocked) {
      setVectorPasswordError(null);
      setVectorPasswordInput('');
      setShowVectorPasswordPrompt((prev) => !prev);
      return;
    }
    void handlePrintVectorPdf();
  };

  const handleVerifyVectorPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (vectorPasswordInput !== PDF_PRINT_SECRET_PASSWORD) {
      setVectorPasswordError(
        'গোপন পাসওয়ার্ড সঠিক নয় (বড় ও ছোট হাতের অক্ষর সঠিকভাবে লিখুন)। অনুগ্রহ করে সঠিক পাসওয়ার্ড দিন।'
      );
      return;
    }
    setVectorPasswordError(null);
    setVectorUnlocked(true);
    setShowVectorPasswordPrompt(false);
    void handlePrintVectorPdf(verifiedCouponCode ?? undefined);
  };

  const pct =
    progress.total > 0
      ? Math.min(100, Math.round((progress.current / progress.total) * 100))
      : 0;

  const activeArabicFontLabel =
    ARABIC_FONT_OPTIONS.find((f) => f.id === defaultArabicFont)?.labelBn ??
    ARABIC_FONT_OPTIONS[0].labelBn;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[1px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-modal-title"
    >
      <div
        className={`flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border shadow-2xl ${surfaceClass}`}
      >
        {/* Header */}
        <div
          className={`flex shrink-0 items-center justify-between border-b px-4 py-3 sm:px-6 ${borderClass}`}
        >
          <div className="flex items-center gap-2">
            <FileText
              className={`h-5 w-5 ${
                theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]'
              }`}
            />
            <h2
              id="pdf-modal-title"
              className="font-book-serif text-base font-bold sm:text-lg"
            >
              পিডিএফ (PDF) বই ডাউনলোড
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="বন্ধ করুন"
            className={`rounded p-1 transition-colors ${
              theme === 'dark' ? 'hover:bg-[#24201C]' : 'hover:bg-black/5'
            }`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="toc-scroll grid flex-1 gap-5 overflow-y-auto p-4 sm:grid-cols-[1fr_260px] sm:p-6">
          {/* Left Controls */}
          <div className="flex flex-col justify-between gap-5">
            <div className="space-y-5">
              {/* Page size selection: B5, A5, A4 */}
              <div>
                <div className="font-book-serif mb-2 text-sm font-semibold">
                  পৃষ্ঠার মাপ নির্বাচন করুন
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {PAGE_SIZES.map((sz) => {
                    const spec = PDF_SIZE_SPECS[sz];
                    const selected = pageSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        disabled={isGenerating}
                        onClick={() => setPageSize(sz)}
                        className={`rounded-md border px-3 py-2.5 text-left transition-colors disabled:opacity-60 ${
                          selected
                            ? theme === 'dark'
                              ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                              : 'border-[#14532D] bg-[#14532D] text-white'
                            : borderClass
                        }`}
                      >
                        <div className="font-book-serif text-base font-bold">
                          {spec.label}
                        </div>
                        <div
                          className={`mt-0.5 text-[11px] leading-tight ${
                            selected
                              ? theme === 'dark'
                                ? 'text-emerald-200/80'
                                : 'text-white/85'
                              : mutedClass
                          }`}
                        >
                          {spec.widthMm} × {spec.heightMm} মিমি
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className={`mt-1.5 text-xs ${mutedClass}`}>
                  {PDF_SIZE_SPECS[pageSize].desc}
                </p>
              </div>

              {/* Content Inclusion: Arabic Quran + Bengali / English / Arabic Translations */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="font-book-serif text-sm font-semibold">
                    বিষয়বস্তু নির্বাচন
                  </div>
                  {includeArabic && (
                    <span className={`text-[11px] font-medium ${mutedClass}`}>
                      আরবি ফন্ট: <strong className="font-semibold">{activeArabicFontLabel}</strong>
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      const activeCount =
                        Number(includeArabic) +
                        Number(includeBengali) +
                        Number(includeEnglish) +
                        Number(includeArabicTranslation);
                      if (includeArabic && activeCount <= 1) {
                        setIncludeArabic(false);
                        setIncludeBengali(true);
                      } else {
                        setIncludeArabic((prev) => !prev);
                      }
                    }}
                    className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                      includeArabic
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    {includeArabic ? '✓ আরবি কুরআন' : 'আরবি কুরআন'}
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      const activeCount =
                        Number(includeArabic) +
                        Number(includeBengali) +
                        Number(includeEnglish) +
                        Number(includeArabicTranslation);
                      if (includeBengali && activeCount <= 1) {
                        setIncludeBengali(false);
                        setIncludeArabic(true);
                      } else {
                        setIncludeBengali((prev) => !prev);
                      }
                    }}
                    className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                      includeBengali
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    {includeBengali ? '✓ বাংলা অনুবাদ' : 'বাংলা অনুবাদ'}
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      const activeCount =
                        Number(includeArabic) +
                        Number(includeBengali) +
                        Number(includeEnglish) +
                        Number(includeArabicTranslation);
                      if (includeEnglish && activeCount <= 1) {
                        setIncludeEnglish(false);
                        setIncludeArabic(true);
                      } else {
                        setIncludeEnglish((prev) => !prev);
                      }
                    }}
                    className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                      includeEnglish
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    {includeEnglish ? '✓ ইংরেজি অনুবাদ' : 'ইংরেজি অনুবাদ'}
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      const activeCount =
                        Number(includeArabic) +
                        Number(includeBengali) +
                        Number(includeEnglish) +
                        Number(includeArabicTranslation);
                      if (includeArabicTranslation && activeCount <= 1) {
                        setIncludeArabicTranslation(false);
                        setIncludeArabic(true);
                      } else {
                        setIncludeArabicTranslation((prev) => !prev);
                      }
                    }}
                    className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                      includeArabicTranslation
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    {includeArabicTranslation ? '✓ আরবি অনুবাদ' : 'আরবি অনুবাদ'}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={!includeArabic || isGenerating}
                  onClick={() => setTajweedEnabled((prev) => !prev)}
                  className={`mt-2 flex w-full items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm ${
                    includeArabic && tajweedEnabled
                      ? theme === 'dark'
                        ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                        : 'border-[#14532D] bg-[#14532D] text-white'
                      : borderClass
                  }`}
                >
                  <TajweedIcon
                    active={includeArabic && tajweedEnabled}
                    theme={theme}
                  />
                  <span>
                    {includeArabic && tajweedEnabled
                      ? '✓ তাজউইদ কালার যুক্ত (আরবি)'
                      : 'তাজউইদ কালার যুক্ত করুন (আরবি)'}
                  </span>
                </button>
                {remoteError && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded border border-red-400/50 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700 dark:bg-red-950/40 dark:text-red-300">
                    <span>{remoteError}</span>
                    <button
                      type="button"
                      onClick={() => setRemoteRetrySeq((s) => s + 1)}
                      className="shrink-0 font-semibold underline"
                    >
                      আবার চেষ্টা করুন
                    </button>
                  </div>
                )}
              </div>

              {/* Image PDF Quality */}
              <div>
                <div className="font-book-serif mb-2 text-sm font-semibold">
                  ইমেজ PDF কোয়ালিটি
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {QUALITY_OPTIONS.map((qId) => {
                    const qSpec = PDF_IMAGE_QUALITY_SPECS[qId];
                    const selected = imageQuality === qId;
                    const qMb = getQualityMb(qId);
                    return (
                      <button
                        key={qId}
                        type="button"
                        disabled={isGenerating}
                        onClick={() => setImageQuality(qId)}
                        className={`rounded-md border px-2.5 py-2 text-left transition-colors disabled:opacity-60 ${
                          selected
                            ? theme === 'dark'
                              ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                              : 'border-[#14532D] bg-[#14532D] text-white'
                            : borderClass
                        }`}
                      >
                        <div className="font-book-serif text-xs font-bold sm:text-sm">
                          {qSpec.label}
                        </div>
                        <div
                          className={`mt-0.5 text-[10px] leading-tight ${
                            selected
                              ? theme === 'dark'
                                ? 'text-emerald-200/80'
                                : 'text-white/85'
                              : mutedClass
                          }`}
                        >
                          {qSpec.sublabel}
                        </div>
                        <div
                          className={`font-book-serif mt-1.5 text-[11px] font-semibold ${
                            selected
                              ? theme === 'dark'
                                ? 'text-emerald-300'
                                : 'text-emerald-100'
                              : theme === 'dark'
                                ? 'text-emerald-400'
                                : 'text-[#14532D]'
                          }`}
                        >
                          {qMb !== null
                            ? `~${formatFileSizeBn(qMb)}`
                            : 'হিসাব হচ্ছে...'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PDF Structure Summary */}
              <div
                className={`rounded-md border p-3.5 text-xs leading-relaxed ${borderClass} ${
                  theme === 'dark' ? 'bg-[#141210]' : 'bg-black/[0.02]'
                }`}
              >
                <div className="font-book-serif mb-1.5 font-semibold">
                  এই পিডিএফ সংস্করণে যা থাকছে:
                </div>
                <ul className={`space-y-1 ${mutedClass}`}>
                  <li>
                    • শুরুতে পৃষ্ঠা নম্বরসহ ১১৪ সূরার পূর্ণাঙ্গ{' '}
                    <strong className="font-semibold">সূচিপত্র</strong>
                    {paginated
                      ? ` (${toBengaliDigits(paginated.tocPageCount)} পৃষ্ঠা)`
                      : ''}
                  </li>
                  <li>
                    • প্রতিটি সূরার পৃষ্ঠার শীর্ষে{' '}
                    <strong className="font-semibold">
                      &ldquo;তাদাব্বুর কুরআনুল কারীম&rdquo;
                    </strong>
                    , চলমান সূরার নাম ও মাক্কী/মাদানী তথ্য
                  </li>
                  <li>
                    • প্রচ্ছদ ও সূচিপত্র বাদে মূল সূরার প্রতিটি পৃষ্ঠায় নম্বর
                    {paginated
                      ? ` (মোট ${toBengaliDigits(paginated.totalPages)} পৃষ্ঠা)`
                      : ''}
                  </li>
                </ul>
              </div>
            </div>

            {/* Progress or Action */}
            <div className="space-y-2.5">
              {errorMsg && (
                <div className="rounded border border-red-400/50 bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              {printNotice && (
                <div
                  className={`rounded border px-3 py-2 text-xs leading-relaxed ${
                    theme === 'dark'
                      ? 'border-emerald-700/60 bg-emerald-950/50 text-emerald-200'
                      : 'border-emerald-700/30 bg-emerald-50 text-emerald-950'
                  }`}
                >
                  <div>{printNotice}</div>
                  {typeof window !== 'undefined' && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-block font-semibold underline"
                    >
                      অথবা সরাসরি প্রিন্ট করতে নতুন ট্যাবে খুলুন
                    </a>
                  )}
                </div>
              )}

              {isGenerating ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span>
                      {progressPhase === 'fonts'
                        ? `${activeArabicFontLabel} ফন্ট প্রস্তুত হচ্ছে: ${toBengaliDigits(progress.current)} / ${toBengaliDigits(progress.total)}`
                        : `পিডিএফ প্রস্তুত হচ্ছে: ${toBengaliDigits(progress.current)} / ${toBengaliDigits(progress.total)} পৃষ্ঠা`}
                    </span>
                    <span className="font-book-serif font-bold">
                      {toBengaliDigits(pct)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                    <div
                      className={`h-full transition-all duration-150 ${
                        theme === 'dark' ? 'bg-emerald-500' : 'bg-[#14532D]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className={`w-full rounded-md border py-2 text-xs font-medium ${borderClass}`}
                  >
                    বাতিল করুন
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {/* Live File Size & Data Cost Box */}
                  <div
                    className={`rounded-md border px-3.5 py-2.5 text-xs ${borderClass} ${
                      theme === 'dark'
                        ? 'bg-[#141210]'
                        : 'bg-[#14532D]/[0.04]'
                    }`}
                  >
                    <div className="font-book-serif mb-1.5 flex items-center justify-between gap-2 font-semibold">
                      <span>ডাউনলোড ফাইলের আকার ও ডেটা খরচ</span>
                      <span className={`text-[11px] font-normal ${mutedClass}`}>
                        {pageSize} ·{' '}
                        {[
                          includeArabic
                            ? `আরবি কুরআন (${activeArabicFontLabel}${tajweedEnabled ? ' · তাজউইদ' : ''})`
                            : null,
                          ...translationOrder
                            .filter(
                              (l) =>
                                (l === 'bn' && includeBengali) ||
                                (l === 'en' && includeEnglish) ||
                                (l === 'ar' && includeArabicTranslation)
                            )
                            .map((l) =>
                              l === 'bn'
                                ? 'বাংলা'
                                : l === 'en'
                                  ? 'ইংরেজি'
                                  : 'আরবি অনুবাদ'
                            ),
                        ]
                          .filter(Boolean)
                          .join(' + ')}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={mutedClass}>
                          ইমেজ PDF ({PDF_IMAGE_QUALITY_SPECS[imageQuality].label} ·{' '}
                          {PDF_IMAGE_QUALITY_SPECS[imageQuality].sublabel}):
                        </span>
                        <span
                          className={`font-book-serif font-bold ${
                            theme === 'dark'
                              ? 'text-emerald-400'
                              : 'text-[#14532D]'
                          }`}
                        >
                          {activeImagePdfMb !== null
                            ? `~${formatFileSizeBn(activeImagePdfMb)}`
                            : 'হিসাব হচ্ছে...'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={mutedClass}>
                          প্রিন্ট / টেক্সট PDF (কপিযোগ্য):
                        </span>
                        <span className="font-book-serif font-bold">
                          {vectorPdfMb !== null
                            ? `~${formatFileSizeBn(vectorPdfMb)}`
                            : 'হিসাব হচ্ছে...'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-black/10 pt-1 dark:border-white/10">
                        <span className={mutedClass}>ইন্টারনেট ডেটা খরচ:</span>
                        <span
                          className={`font-book-serif font-bold ${
                            theme === 'dark'
                              ? 'text-emerald-400'
                              : 'text-[#14532D]'
                          }`}
                        >
                          {includeArabic && defaultArabicFont === 'madina'
                            ? 'ফন্ট একবার ~৫০ MB (ক্যাশ থাকলে ০ MB)'
                            : '০ মেগাবাইট (ব্রাউজারেই তৈরি হয়)'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!paginated || isPreparingPrint || sessionConsumed}
                    onClick={() => void handleStartDownload()}
                    className={`flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${
                      theme === 'dark'
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : 'bg-[#14532D] text-white hover:bg-[#166534]'
                    }`}
                  >
                    <Download className="h-4 w-4" />
                    <span className="font-book-serif">
                      {pageSize} ইমেজ PDF ডাউনলোড
                      {activeImagePdfMb !== null
                        ? ` (~${formatFileSizeBn(activeImagePdfMb, 'short')})`
                        : ' (.pdf)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!paginated || isPreparingPrint || sessionConsumed}
                    onClick={handleVectorButtonClick}
                    className={`flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 sm:text-sm ${borderClass} ${
                      theme === 'dark'
                        ? 'hover:bg-[#24201C]'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    {vectorUnlocked ? (
                      <Printer className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                    <span className="font-book-serif">
                      {isPreparingPrint
                        ? `${pageSize} প্রিন্ট / টেক্সট PDF প্রস্তুত হচ্ছে...`
                        : `${pageSize} প্রিন্ট / টেক্সট PDF${
                            vectorPdfMb !== null
                              ? ` (~${formatFileSizeBn(vectorPdfMb, 'short')})`
                              : ' (কপিযোগ্য)'
                          }`}
                    </span>
                  </button>

                  {showVectorPasswordPrompt && !vectorUnlocked && !sessionConsumed && (
                    <form
                      onSubmit={handleVerifyVectorPassword}
                      className={`space-y-2.5 rounded-md border p-3 ${borderClass} ${
                        theme === 'dark' ? 'bg-[#141210]' : 'bg-black/[0.03]'
                      }`}
                    >
                      <div className="font-book-serif text-xs font-semibold">
                        ধাপ ২: প্রিন্ট / টেক্সট PDF-এর গোপন পাসওয়ার্ড দিন
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="password"
                          autoComplete="off"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          value={vectorPasswordInput}
                          onChange={(e) => {
                            setVectorPasswordError(null);
                            setVectorPasswordInput(e.target.value);
                          }}
                          placeholder="গোপন পাসওয়ার্ড লিখুন"
                          className={`flex-1 rounded border px-3 py-1.5 text-center font-mono text-sm tracking-wide outline-none ${borderClass} ${
                            theme === 'dark'
                              ? 'bg-[#1C1916] text-[#EAE4D7] focus:border-emerald-500'
                              : 'bg-white text-[#1C1917] focus:border-[#14532D]'
                          }`}
                        />
                        <button
                          type="submit"
                          className={`inline-flex shrink-0 items-center gap-1 rounded px-3 py-1.5 text-xs font-semibold text-white transition-colors ${
                            theme === 'dark'
                              ? 'bg-emerald-600 hover:bg-emerald-500'
                              : 'bg-[#14532D] hover:bg-[#166534]'
                          }`}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>আনলক</span>
                        </button>
                      </div>
                      {vectorPasswordError && (
                        <p className="text-[11px] leading-snug text-red-600 dark:text-red-400">
                          {vectorPasswordError}
                        </p>
                      )}
                    </form>
                  )}

                  {sessionConsumed ? (
                    <p className="text-center text-[11px] font-medium text-amber-700 dark:text-amber-400">
                      এই কুপন কোডটি ব্যবহার হয়ে গেছে। আবার ডাউনলোড করতে নতুন কুপন কোড দিয়ে প্রবেশ করুন।
                    </p>
                  ) : (
                    <p className={`text-center text-[11px] leading-snug ${mutedClass}`}>
                      ইমেজ PDF ({PDF_IMAGE_QUALITY_SPECS[imageQuality].sublabel}) সরাসরি ডাউনলোড হয়; প্রিন্ট / কপিযোগ্য টেক্সট PDF পেতে ২য় ধাপে আলাদা গোপন পাসওয়ার্ড দিয়ে আনলক করুন।
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Live Page Preview */}
          <div className="flex flex-col items-center">
            <div className="mb-2 flex w-full items-center justify-between text-xs">
              <span className={`font-book-serif font-semibold ${mutedClass}`}>
                পৃষ্ঠার নমুনা ({pageSize})
              </span>
              {paginated && (
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewIdx(0)}
                    className={`rounded border px-1.5 py-0.5 text-[11px] ${
                      effectivePreviewIdx === 0
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    প্রচ্ছদ
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewIdx(1)}
                    className={`rounded border px-1.5 py-0.5 text-[11px] ${
                      effectivePreviewIdx >= 1 &&
                      effectivePreviewIdx <= paginated.tocPageCount
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    সূচিপত্র
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewIdx(firstSurahPageIdx)}
                    className={`rounded border px-1.5 py-0.5 text-[11px] ${
                      effectivePreviewIdx === firstSurahPageIdx
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    সূরা ১
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewIdx(paginated.totalPages - 1)}
                    className={`rounded border px-1.5 py-0.5 text-[11px] ${
                      effectivePreviewIdx === paginated.totalPages - 1
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    শেষ পৃষ্ঠা
                  </button>
                </div>
              )}
            </div>

            <div
              className={`flex aspect-[176/250] w-full max-w-[250px] items-center justify-center overflow-hidden rounded border bg-white shadow-md ${borderClass}`}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`পৃষ্ঠা ${effectivePreviewIdx + 1} নমুনা`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="px-3 text-center text-xs text-neutral-500">
                  {remoteLoading
                    ? 'ইংরেজি ও আরবি অনুবাদ লোড হচ্ছে...'
                    : 'পৃষ্ঠা সাজানো হচ্ছে...'}
                </span>
              )}
            </div>

            {paginated && (
              <div className="mt-2.5 flex items-center gap-3 text-xs">
                <button
                  type="button"
                  disabled={effectivePreviewIdx <= 0}
                  onClick={() =>
                    setPreviewIdx((prev) =>
                      Math.max(0, (prev ?? effectivePreviewIdx) - 1)
                    )
                  }
                  className={`rounded border p-1 disabled:opacity-35 ${borderClass}`}
                  aria-label="আগের পৃষ্ঠা"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="font-book-serif min-w-[90px] text-center font-medium">
                  পৃষ্ঠা {toBengaliDigits(effectivePreviewIdx + 1)} /{' '}
                  {toBengaliDigits(paginated.totalPages)}
                </span>
                <button
                  type="button"
                  disabled={effectivePreviewIdx >= paginated.totalPages - 1}
                  onClick={() =>
                    setPreviewIdx((prev) =>
                      Math.min(
                        paginated.totalPages - 1,
                        (prev ?? effectivePreviewIdx) + 1
                      )
                    )
                  }
                  className={`rounded border p-1 disabled:opacity-35 ${borderClass}`}
                  aria-label="পরের পৃষ্ঠা"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
