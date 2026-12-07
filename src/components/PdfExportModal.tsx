import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import type {
  MergedSurah,
  PdfPageSize,
  ReadingLayout,
  ThemeMode,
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
  type PdfImageQuality,
} from '../utils/exportBookPdf';
import { toBengaliDigits } from '../utils/quranMerge';

function formatMbBn(mb: number): string {
  return toBengaliDigits(mb >= 100 ? String(Math.round(mb)) : mb.toFixed(1));
}

interface PdfExportModalProps {
  open: boolean;
  onClose: () => void;
  surahs: MergedSurah[];
  defaultLayout: ReadingLayout;
  defaultShowArabic?: boolean;
  defaultShowBengali?: boolean;
  theme: ThemeMode;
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
  defaultShowBengali = true,
  theme,
  onSuccessNotice,
}) => {
  const [pageSize, setPageSize] = useState<PdfPageSize>('B5');
  const [layout, setLayout] = useState<ReadingLayout>(defaultLayout);
  const [includeArabic, setIncludeArabic] = useState<boolean>(
    defaultShowArabic || !defaultShowBengali
  );
  const [includeBengali, setIncludeBengali] = useState<boolean>(
    defaultShowBengali || !defaultShowArabic
  );
  const [imageQuality, setImageQuality] = useState<PdfImageQuality>('high');
  const [fontsReady, setFontsReady] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(1); // default to TOC page (index 1)
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const [calibratedMbByQuality, setCalibratedMbByQuality] = useState<
    Partial<Record<PdfImageQuality, number>>
  >({});
  const abortRef = useRef<AbortController | null>(null);
  const imageQualityRef = useRef<PdfImageQuality>(imageQuality);
  imageQualityRef.current = imageQuality;

  useEffect(() => {
    if (!open) return;
    setLayout(defaultLayout);
    setIncludeArabic(defaultShowArabic || !defaultShowBengali);
    setIncludeBengali(defaultShowBengali || !defaultShowArabic);
    setErrorMsg(null);
    setPrintNotice(null);
    let active = true;
    void ensurePdfFontsLoaded().then(() => {
      if (active) setFontsReady(true);
    });
    return () => {
      active = false;
    };
  }, [open, defaultLayout, defaultShowArabic, defaultShowBengali]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const paginated = useMemo(() => {
    if (!open || surahs.length === 0 || !fontsReady) return null;
    return paginateBookForPdf(surahs, pageSize, layout, {
      includeArabic,
      includeBengali,
    });
  }, [open, surahs, pageSize, layout, includeArabic, includeBengali, fontsReady]);

  // Clamp previewIdx when paginated book changes
  useEffect(() => {
    if (!paginated) return;
    setPreviewIdx((prev) => {
      if (prev >= paginated.pages.length) return 1;
      return Math.max(0, prev);
    });
  }, [paginated]);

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
    const page = paginated.pages[previewIdx] ?? paginated.pages[0];
    if (!page) return '';
    return renderPdfPagePreviewUrl(page, paginated.spec, layout);
  }, [paginated, previewIdx, layout]);

  const getQualityMb = (qId: PdfImageQuality): number | null => {
    if (!paginated) return null;
    return (
      calibratedMbByQuality[qId] ??
      estimateImagePdfSizeMb(paginated, qId, { includeArabic, includeBengali })
    );
  };

  const activeImagePdfMb = getQualityMb(imageQuality);
  const vectorPdfMb = paginated
    ? estimateVectorPdfSizeMb(paginated, { includeArabic, includeBengali })
    : null;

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

  const handleClose = () => {
    if (isGenerating) {
      abortRef.current?.abort();
      setIsGenerating(false);
    }
    onClose();
  };

  const handleStartDownload = async () => {
    if (isGenerating || isPreparingPrint || surahs.length === 0) return;
    setErrorMsg(null);
    setPrintNotice(null);
    setIsGenerating(true);
    setProgress({ current: 0, total: paginated?.totalPages ?? 0 });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const total = await generateAndDownloadBookPdf(
        surahs,
        pageSize,
        layout,
        (current, totalCount) => setProgress({ current, total: totalCount }),
        controller.signal,
        imageQuality,
        { includeArabic, includeBengali }
      );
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

  const handlePrintVectorPdf = async () => {
    if (isGenerating || isPreparingPrint || surahs.length === 0) return;
    setErrorMsg(null);
    setPrintNotice(null);
    setIsPreparingPrint(true);
    try {
      const res = await printBookViaBrowser(surahs, pageSize, layout, {
        includeArabic,
        includeBengali,
      });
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

  const pct =
    progress.total > 0
      ? Math.min(100, Math.round((progress.current / progress.total) * 100))
      : 0;

  const firstSurahPageIdx = paginated ? 1 + paginated.tocPageCount : 4;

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
          className={`flex items-center justify-between border-b px-4 py-3 sm:px-6 ${borderClass}`}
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
        <div className="grid flex-1 gap-5 overflow-y-auto p-4 sm:grid-cols-[1fr_260px] sm:p-6">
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

              {/* Reading Layout */}
              <div>
                <div className="font-book-serif mb-2 text-sm font-semibold">
                  লেখার বিন্যাস
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setLayout('verse')}
                    className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
                      layout === 'verse'
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    আয়াত তালিকা
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setLayout('book')}
                    className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
                      layout === 'book'
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    বই ধারা
                  </button>
                </div>
              </div>

              {/* Arabic & Bengali Content Inclusion */}
              <div>
                <div className="font-book-serif mb-2 text-sm font-semibold">
                  বিষয়বস্তু নির্বাচন
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      if (includeArabic && !includeBengali) {
                        setIncludeArabic(false);
                        setIncludeBengali(true);
                      } else {
                        setIncludeArabic((prev) => !prev);
                      }
                    }}
                    className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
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
                      if (includeBengali && !includeArabic) {
                        setIncludeBengali(false);
                        setIncludeArabic(true);
                      } else {
                        setIncludeBengali((prev) => !prev);
                      }
                    }}
                    className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
                      includeBengali
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    {includeBengali ? '✓ বাংলা অনুবাদ' : 'বাংলা অনুবাদ'}
                  </button>
                </div>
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
                            ? `~${formatMbBn(qMb)} মেগাবাইট`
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
                      &ldquo;মুখতাসার বাংলা কুরআন&rdquo;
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
                      পিডিএফ প্রস্তুত হচ্ছে: {toBengaliDigits(progress.current)}{' '}
                      / {toBengaliDigits(progress.total)} পৃষ্ঠা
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
                        {pageSize} · {layout === 'book' ? 'বই ধারা' : 'আয়াত তালিকা'}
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
                            ? `~${formatMbBn(activeImagePdfMb)} মেগাবাইট`
                            : 'হিসাব হচ্ছে...'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={mutedClass}>
                          প্রিন্ট / টেক্সট PDF (কপিযোগ্য):
                        </span>
                        <span className="font-book-serif font-bold">
                          {vectorPdfMb !== null
                            ? `~${formatMbBn(vectorPdfMb)} মেগাবাইট`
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
                          ০ মেগাবাইট (ব্রাউজারেই তৈরি হয়)
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!paginated || isPreparingPrint}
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
                        ? ` (~${formatMbBn(activeImagePdfMb)} MB)`
                        : ' (.pdf)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!paginated || isPreparingPrint}
                    onClick={() => void handlePrintVectorPdf()}
                    className={`flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 sm:text-sm ${borderClass} ${
                      theme === 'dark'
                        ? 'hover:bg-[#24201C]'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <Printer className="h-4 w-4" />
                    <span className="font-book-serif">
                      {isPreparingPrint
                        ? `${pageSize} প্রিন্ট / টেক্সট PDF প্রস্তুত হচ্ছে...`
                        : `${pageSize} প্রিন্ট / টেক্সট PDF${
                            vectorPdfMb !== null
                              ? ` (~${formatMbBn(vectorPdfMb)} MB)`
                              : ' (কপিযোগ্য)'
                          }`}
                    </span>
                  </button>
                  <p className={`text-center text-[11px] leading-snug ${mutedClass}`}>
                    ইমেজ PDF ({PDF_IMAGE_QUALITY_SPECS[imageQuality].sublabel}) সরাসরি ডাউনলোড হয়; ভেক্টর টেক্সট চাইলে প্রিন্ট অপশন থেকে &ldquo;Save as PDF&rdquo; ব্যবহার করুন।
                  </p>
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
                    className={`rounded border px-1.5 py-0.5 text-[11px] ${borderClass}`}
                  >
                    প্রচ্ছদ
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewIdx(1)}
                    className={`rounded border px-1.5 py-0.5 text-[11px] ${borderClass}`}
                  >
                    সূচিপত্র
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewIdx(firstSurahPageIdx)}
                    className={`rounded border px-1.5 py-0.5 text-[11px] ${borderClass}`}
                  >
                    সূরা ১
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewIdx(paginated.totalPages - 1)}
                    className={`rounded border px-1.5 py-0.5 text-[11px] ${borderClass}`}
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
                  alt={`পৃষ্ঠা ${previewIdx + 1} নমুনা`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs text-neutral-500">
                  পৃষ্ঠা সাজানো হচ্ছে...
                </span>
              )}
            </div>

            {paginated && (
              <div className="mt-2.5 flex items-center gap-3 text-xs">
                <button
                  type="button"
                  disabled={previewIdx <= 0}
                  onClick={() => setPreviewIdx((p) => Math.max(0, p - 1))}
                  className={`rounded border p-1 disabled:opacity-35 ${borderClass}`}
                  aria-label="আগের পৃষ্ঠা"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="font-book-serif min-w-[90px] text-center font-medium">
                  পৃষ্ঠা {toBengaliDigits(previewIdx + 1)} /{' '}
                  {toBengaliDigits(paginated.totalPages)}
                </span>
                <button
                  type="button"
                  disabled={previewIdx >= paginated.totalPages - 1}
                  onClick={() =>
                    setPreviewIdx((p) =>
                      Math.min(paginated.totalPages - 1, p + 1)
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
