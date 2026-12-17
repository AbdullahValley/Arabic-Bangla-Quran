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
import { useAppLanguage } from '../contexts/AppLanguageContext';
import {
  DEFAULT_ARABIC_FONT_ID,
  DEFAULT_TRANSLATION_ORDER,
  type ArabicFontId,
  type MergedSurah,
  type PdfPageSize,
  type ReadingLayout,
  type TafsirLanguage,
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
  PDF_SIZE_SPECS,
  printBookViaBrowser,
  renderPdfPagePreviewUrl,
  type PdfContentOptions,
  type PdfImageQuality,
} from '../utils/exportBookPdf';
import {
  getArabicFontOptionCopy,
  getPdfQualityCopy,
  getPdfSizeDesc,
  getTranslationOptionLabel,
} from '../utils/i18n';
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
import { formatDigitsByLang } from '../utils/quranMerge';
import { TajweedIcon } from './TajweedIcon';

function formatFileSizeByLang(
  mb: number,
  lang: TafsirLanguage,
  unitStyle: 'long' | 'short' = 'long'
): string {
  if (mb >= 999.5) {
    const gb = mb / 1000;
    const num =
      gb >= 10
        ? gb.toFixed(1).replace(/\.0$/, '')
        : gb.toFixed(2).replace(/\.00$/, '');
    const unit =
      unitStyle === 'short' || lang === 'en' || lang === 'zh'
        ? 'GB'
        : lang === 'ar'
          ? 'جيجابايت'
          : 'গিগাবাইট';
    return `${formatDigitsByLang(num, lang)} ${unit}`;
  }
  const num = mb >= 100 ? String(Math.round(mb)) : mb.toFixed(1);
  const unit =
    unitStyle === 'short' || lang === 'en' || lang === 'zh'
      ? 'MB'
      : lang === 'ar'
        ? 'ميجابايت'
        : 'মেগাবাইট';
  return `${formatDigitsByLang(num, lang)} ${unit}`;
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
  const { lang, uiFontClass, copy, n } = useAppLanguage();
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
  const [includeChinese, setIncludeChinese] = useState<boolean>(
    initialSelected.includes('zh')
  );
  const [remoteMaps, setRemoteMaps] = useState<{
    en: RawMukhtasarMap | null;
    ar: RawMukhtasarMap | null;
    zh: RawMukhtasarMap | null;
  }>(() => ({
    en: getCachedMukhtasarMap('en'),
    ar: getCachedMukhtasarMap('ar'),
    zh: getCachedMukhtasarMap('zh'),
  }));
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [remoteRetrySeq, setRemoteRetrySeq] = useState(0);

  const hasAnyTranslation =
    includeBengali ||
    includeEnglish ||
    includeArabicTranslation ||
    includeChinese;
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
    setIncludeChinese(nextSelected.includes('zh'));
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
    const needed: Array<'en' | 'ar' | 'zh'> = [];
    if (includeEnglish && !getCachedMukhtasarMap('en')) needed.push('en');
    if (includeArabicTranslation && !getCachedMukhtasarMap('ar')) needed.push('ar');
    if (includeChinese && !getCachedMukhtasarMap('zh')) needed.push('zh');

    setRemoteMaps({
      en: includeEnglish ? getCachedMukhtasarMap('en') : null,
      ar: includeArabicTranslation ? getCachedMukhtasarMap('ar') : null,
      zh: includeChinese ? getCachedMukhtasarMap('zh') : null,
    });

    if (needed.length === 0) {
      setRemoteLoading(false);
      setRemoteError(null);
      return;
    }

    let cancelled = false;
    setRemoteLoading(true);
    setRemoteError(null);

    Promise.all(needed.map((trLang) => loadMukhtasarMap(trLang, lang)))
      .then(() => {
        if (cancelled) return;
        setRemoteMaps({
          en: includeEnglish ? getCachedMukhtasarMap('en') : null,
          ar: includeArabicTranslation ? getCachedMukhtasarMap('ar') : null,
          zh: includeChinese ? getCachedMukhtasarMap('zh') : null,
        });
        setRemoteError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setRemoteError(
          err instanceof Error ? err.message : copy.languageLoadError
        );
      })
      .finally(() => {
        if (!cancelled) setRemoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    includeEnglish,
    includeArabicTranslation,
    includeChinese,
    remoteRetrySeq,
    lang,
    copy.languageLoadError,
  ]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const remoteReady =
    (!includeEnglish || Boolean(remoteMaps.en)) &&
    (!includeArabicTranslation || Boolean(remoteMaps.ar)) &&
    (!includeChinese || Boolean(remoteMaps.zh));

  const pdfContentOptions: PdfContentOptions = useMemo(
    () => ({
      includeArabic,
      includeBengali,
      includeEnglish,
      includeArabicTranslation,
      includeChinese,
      tajweedEnabled: includeArabic && tajweedEnabled,
      arabicFont: defaultArabicFont,
      translationOrder,
      remoteMaps,
      uiLanguage: lang,
    }),
    [
      includeArabic,
      includeBengali,
      includeEnglish,
      includeArabicTranslation,
      includeChinese,
      tajweedEnabled,
      defaultArabicFont,
      translationOrder,
      remoteMaps,
      lang,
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
      paginated.arabicFont,
      paginated.uiLanguage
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

  const couponConsumedError =
    lang === 'en'
      ? 'This coupon code has already been used once. Please enter another coupon code for a new download.'
      : lang === 'ar'
        ? 'تم استخدام رمز القسيمة هذا من قبل. يُرجى استخدام رمز جديد لتنزيل آخر.'
        : lang === 'zh'
          ? '此兑换码已使用过一次，请输入新的兑换码以再次下载。'
          : 'এই কুপন কোডটি ইতোমধ্যে একবার ব্যবহার করা হয়েছে। নতুন ডাউনলোডের জন্য আরেকটি কুপন কোড ব্যবহার করুন।';

  const handleStartDownload = async () => {
    if (isGenerating || isPreparingPrint || surahs.length === 0) return;
    if (sessionConsumed || !verifiedCouponCode) {
      setErrorMsg(couponConsumedError);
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
      const qSub = getPdfQualityCopy(imageQuality, lang).sublabel;
      onSuccessNotice(
        lang === 'en'
          ? `Downloaded ${pageSize} (${qSub}) ${total}-page PDF.`
          : lang === 'ar'
            ? `تم تنزيل ملف PDF بمقاس ${pageSize} (${qSub}) من ${n(total)} صفحة.`
            : lang === 'zh'
              ? `已成功下载 ${pageSize}（${qSub}）共 ${n(total)} 页 PDF。`
              : `${pageSize} মাপে (${qSub}) ${n(total)} পৃষ্ঠার PDF ডাউনলোড হয়েছে।`
      );
      setIsGenerating(false);
      onClose();
    } catch (err) {
      setIsGenerating(false);
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setErrorMsg(
        err instanceof Error ? err.message : copy.pdfErrorFallback
      );
    }
  };

  const handlePrintVectorPdf = async (couponOverride?: string) => {
    const activeCoupon = couponOverride ?? verifiedCouponCode;
    if (isGenerating || isPreparingPrint || surahs.length === 0) return;
    if (sessionConsumed || !activeCoupon) {
      setErrorMsg(couponConsumedError);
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
          lang === 'en'
            ? `The browser preview blocked the direct print dialog, so a print-ready file (${res.fallbackFileName}) was downloaded. Open it in your browser to Print or Save as PDF.`
            : lang === 'ar'
              ? `حظر إطار المعاينة نافذة الطباعة المباشرة، لذا تم تنزيل ملف جاهز للطباعة (${res.fallbackFileName}). افتحه في المتصفح للطباعة أو الحفظ كـ PDF.`
              : lang === 'zh'
                ? `预览窗口拦截了直接打印对话框，已为您下载可打印文件（${res.fallbackFileName}）。请在浏览器中打开该文件即可打印或另存为 PDF。`
                : `প্রিভিউ ফ্রেমে ব্রাউজার সরাসরি প্রিন্ট ডায়ালগ ব্লক করেছে, তাই প্রিন্ট-রেডি ফাইল (${res.fallbackFileName}) ডাউনলোড হয়েছে। ফাইলটি ব্রাউজারে খুললেই প্রিন্ট / Save as PDF ডায়ালগ চালু হবে।`
        );
      } else {
        onSuccessNotice(
          lang === 'en'
            ? `${pageSize} selectable text/print edition (${res.totalPages} pages) is ready.`
            : lang === 'ar'
              ? `نسخة الطباعة والنص القابل للنسخ بمقاس ${pageSize} (${n(res.totalPages)} صفحة) جاهزة.`
              : lang === 'zh'
                ? `${pageSize} 可复制文本/打印版（共 ${n(res.totalPages)} 页）已准备就绪。`
                : `${pageSize} মাপের কপিযোগ্য প্রিন্ট সংস্করণ (${n(res.totalPages)} পৃষ্ঠা) প্রস্তুত হয়েছে।`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Could not open the print dialog.'
            : lang === 'ar'
              ? 'تعذّر فتح نافذة الطباعة.'
              : lang === 'zh'
                ? '无法打开打印对话框。'
                : 'প্রিন্ট ডায়ালগ খোলা যায়নি।'
      );
    } finally {
      setIsPreparingPrint(false);
    }
  };

  const handleVectorButtonClick = () => {
    if (sessionConsumed || !verifiedCouponCode) {
      setErrorMsg(couponConsumedError);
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
        lang === 'en'
          ? 'Incorrect secret password (case-sensitive). Please try again.'
          : lang === 'ar'
            ? 'كلمة المرور السرية غير صحيحة (حساسة لحالة الأحرف). يُرجى المحاولة مجدداً.'
            : lang === 'zh'
              ? '密码不正确（区分大小写），请重试。'
              : 'গোপন পাসওয়ার্ড সঠিক নয় (বড় ও ছোট হাতের অক্ষর সঠিকভাবে লিখুন)। অনুগ্রহ করে সঠিক পাসওয়ার্ড দিন।'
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

  const activeArabicFontLabel = getArabicFontOptionCopy(
    defaultArabicFont,
    lang
  ).label;

  const mmUnit =
    lang === 'en'
      ? 'mm'
      : lang === 'ar'
        ? 'مم'
        : lang === 'zh'
          ? '毫米'
          : 'মিমি';
  const calculatingLabel =
    lang === 'en'
      ? 'Calculating...'
      : lang === 'ar'
        ? 'جارٍ الحساب...'
        : lang === 'zh'
          ? '计算中...'
          : 'হিসাব হচ্ছে...';
  const t =
    lang === 'en'
      ? {
          arabicQuranLabel: 'Arabic Quran',
          arabicFontPrefix: 'Arabic Font:',
          tajweedShort: 'Tajweed',
          summaryBullet1Before: 'Full 114-Surah ',
          summaryBullet1Strong: 'Table of Contents',
          summaryBullet1After: ' with page numbers',
          summaryBullet2Before: 'Running header showing ',
          summaryBullet2After: ', current Surah name & Makki/Madani info',
          summaryBullet3: 'Page numbers on every Surah page (excluding cover & index)',
          totalWord: 'Total',
          preparingFonts: `${activeArabicFontLabel} fonts: ${progress.current} / ${progress.total}`,
          preparingPages: `Generating PDF: ${progress.current} / ${progress.total} pages`,
          sizeCostHeading: 'File Size & Data Usage',
          imagePdfRow: `Image PDF (${getPdfQualityCopy(imageQuality, 'en').label} · ${getPdfQualityCopy(imageQuality, 'en').sublabel}):`,
          vectorPdfRow: 'Print / Text PDF (Selectable):',
          dataCostRow: 'Internet Data Usage:',
          dataCostMadina: 'Fonts ~50 MB once (0 MB if cached)',
          dataCostZero: '0 MB (Generated locally in browser)',
          downloadImageBtn: `${pageSize} Image PDF Download`,
          preparingPrintBtn: `Preparing ${pageSize} Print / Text PDF...`,
          vectorPdfBtn: `${pageSize} Print / Text PDF`,
          copyableTag: '(Selectable)',
          step2Heading: 'Step 2: Enter secret password for Print / Text PDF',
          passwordPlaceholder: 'Enter secret password',
          unlockBtn: 'Unlock',
          consumedMsg:
            'This coupon code has been used. Enter a new coupon code to download again.',
          footerHint: `Image PDF (${getPdfQualityCopy(imageQuality, 'en').sublabel}) downloads directly; unlock Step 2 with the separate password for Print / selectable text PDF.`,
          openNewTabPrint: 'Or open in a new tab to print directly',
          pageSampleHeading: `Page Sample (${pageSize})`,
          loadingTranslations: 'Loading English, Arabic & Chinese translations...',
          arrangingPages: 'Laying out pages...',
          prevPageAria: 'Previous Page',
          nextPageAria: 'Next Page',
        }
      : lang === 'ar'
        ? {
            arabicQuranLabel: 'القرآن الكريم',
            arabicFontPrefix: 'الخط القرآني:',
            tajweedShort: 'تجويد',
            summaryBullet1Before: 'فهرس كامل للسور الـ ١١٤ ',
            summaryBullet1Strong: 'الفهرس',
            summaryBullet1After: ' مع أرقام الصفحات',
            summaryBullet2Before: 'ترويسة أعلى كل صفحة باسم ',
            summaryBullet2After: ' واسم السورة ومكية/مدنية',
            summaryBullet3: 'ترقيم تلقائي لجميع صفحات السور (عدا الغلاف والفهرس)',
            totalWord: 'الإجمالي',
            preparingFonts: `تجهيز خطوط ${activeArabicFontLabel}: ${n(progress.current)} / ${n(progress.total)}`,
            preparingPages: `جارٍ إنشاء ملف PDF: ${n(progress.current)} / ${n(progress.total)} صفحة`,
            sizeCostHeading: 'حجم الملف واستهلاك البيانات',
            imagePdfRow: `PDF مصوّر (${getPdfQualityCopy(imageQuality, 'ar').label} · ${getPdfQualityCopy(imageQuality, 'ar').sublabel}):`,
            vectorPdfRow: 'PDF للطباعة / نصي (قابل للنسخ):',
            dataCostRow: 'استهلاك الإنترنت:',
            dataCostMadina: 'الخطوط مرة واحدة ~٥٠ MB (٠ MB إذا محفوظة)',
            dataCostZero: '٠ ميجابايت (يُنشأ محلياً في المتصفح)',
            downloadImageBtn: `تنزيل PDF المصوّر (${pageSize})`,
            preparingPrintBtn: `جارٍ تجهيز PDF الطباعة (${pageSize})...`,
            vectorPdfBtn: `PDF للطباعة / نصي (${pageSize})`,
            copyableTag: '(قابل للنسخ)',
            step2Heading: 'الخطوة ٢: أدخل كلمة المرور السرية لملف الطباعة / النص',
            passwordPlaceholder: 'أدخل كلمة المرور السرية',
            unlockBtn: 'فتح القفل',
            consumedMsg:
              'تم استخدام رمز القسيمة هذا. أدخل رمزاً جديداً للتنزيل مرة أخرى.',
            footerHint: `ملف PDF المصوّر (${getPdfQualityCopy(imageQuality, 'ar').sublabel}) يُنزّل مباشرة؛ وللحصول على نسخة الطباعة والنص القابل للنسخ أدخل كلمة المرور في الخطوة ٢.`,
            openNewTabPrint: 'أو افتح في تبويب جديد للطباعة مباشرة',
            pageSampleHeading: `معاينة الصفحة (${pageSize})`,
            loadingTranslations: 'جارٍ تحميل الترجمات والتفسير...',
            arrangingPages: 'جارٍ تنسيق الصفحات...',
            prevPageAria: 'الصفحة السابقة',
            nextPageAria: 'الصفحة التالية',
          }
        : lang === 'zh'
          ? {
              arabicQuranLabel: '阿拉伯语原文',
              arabicFontPrefix: '阿语字体：',
              tajweedShort: '泰吉威德',
              summaryBullet1Before: '开篇附全经 114 章含页码 ',
              summaryBullet1Strong: '完整目录',
              summaryBullet1After: '',
              summaryBullet2Before: '每页页眉自动标注 ',
              summaryBullet2After: '、当前章名及麦加/麦地那降示信息',
              summaryBullet3: '除封面和目录外，每页均附清晰页码',
              totalWord: '总计',
              preparingFonts: `正在准备${activeArabicFontLabel}字体：${n(progress.current)} / ${n(progress.total)}`,
              preparingPages: `正在生成 PDF：${n(progress.current)} / ${n(progress.total)} 页`,
              sizeCostHeading: '文件体积与流量消耗',
              imagePdfRow: `图像版 PDF（${getPdfQualityCopy(imageQuality, 'zh').label} · ${getPdfQualityCopy(imageQuality, 'zh').sublabel}）：`,
              vectorPdfRow: '打印 / 可复制文本版 PDF：',
              dataCostRow: '网络流量消耗：',
              dataCostMadina: '字体首次约 50 MB（缓存后 0 MB）',
              dataCostZero: '0 MB（在浏览器本地直接生成）',
              downloadImageBtn: `下载 ${pageSize} 图像版 PDF`,
              preparingPrintBtn: `正在准备 ${pageSize} 打印/文本版 PDF...`,
              vectorPdfBtn: `${pageSize} 打印 / 文本版 PDF`,
              copyableTag: '（可复制文本）',
              step2Heading: '第 2 步：输入打印 / 文本版 PDF 的解锁密码',
              passwordPlaceholder: '请输入解锁密码',
              unlockBtn: '解锁',
              consumedMsg: '此兑换码已使用，请输入新的兑换码以再次下载。',
              footerHint: `图像版 PDF（${getPdfQualityCopy(imageQuality, 'zh').sublabel}）可直接下载；如需打印与可复制文本版 PDF，请在下方第 2 步输入专用密码解锁。`,
              openNewTabPrint: '或在新标签页中打开并直接打印',
              pageSampleHeading: `页面排版预览（${pageSize}）`,
              loadingTranslations: '正在加载多语种译文...',
              arrangingPages: '正在排版页面...',
              prevPageAria: '上一页',
              nextPageAria: '下一页',
            }
          : {
              arabicQuranLabel: 'আরবি কুরআন',
              arabicFontPrefix: 'আরবি ফন্ট:',
              tajweedShort: 'তাজউইদ',
              summaryBullet1Before: 'শুরুতে পৃষ্ঠা নম্বরসহ ১১৪ সূরার পূর্ণাঙ্গ ',
              summaryBullet1Strong: 'সূচিপত্র',
              summaryBullet1After: '',
              summaryBullet2Before: 'প্রতিটি সূরার পৃষ্ঠার শীর্ষে ',
              summaryBullet2After: ', চলমান সূরার নাম ও মাক্কী/মাদানী তথ্য',
              summaryBullet3: 'প্রচ্ছদ ও সূচিপত্র বাদে মূল সূরার প্রতিটি পৃষ্ঠায় নম্বর',
              totalWord: 'মোট',
              preparingFonts: `${activeArabicFontLabel} ফন্ট প্রস্তুত হচ্ছে: ${n(progress.current)} / ${n(progress.total)}`,
              preparingPages: `পিডিএফ প্রস্তুত হচ্ছে: ${n(progress.current)} / ${n(progress.total)} পৃষ্ঠা`,
              sizeCostHeading: 'ডাউনলোড ফাইলের আকার ও ডেটা খরচ',
              imagePdfRow: `ইমেজ PDF (${getPdfQualityCopy(imageQuality, 'bn').label} · ${getPdfQualityCopy(imageQuality, 'bn').sublabel}):`,
              vectorPdfRow: 'প্রিন্ট / টেক্সট PDF (কপিযোগ্য):',
              dataCostRow: 'ইন্টারনেট ডেটা খরচ:',
              dataCostMadina: 'ফন্ট একবার ~৫০ MB (ক্যাশ থাকলে ০ MB)',
              dataCostZero: '০ মেগাবাইট (ব্রাউজারেই তৈরি হয়)',
              downloadImageBtn: `${pageSize} ইমেজ PDF ডাউনলোড`,
              preparingPrintBtn: `${pageSize} প্রিন্ট / টেক্সট PDF প্রস্তুত হচ্ছে...`,
              vectorPdfBtn: `${pageSize} প্রিন্ট / টেক্সট PDF`,
              copyableTag: '(কপিযোগ্য)',
              step2Heading: 'ধাপ ২: প্রিন্ট / টেক্সট PDF-এর গোপন পাসওয়ার্ড দিন',
              passwordPlaceholder: 'গোপন পাসওয়ার্ড লিখুন',
              unlockBtn: 'আনলক',
              consumedMsg:
                'এই কুপন কোডটি ব্যবহার হয়ে গেছে। আবার ডাউনলোড করতে নতুন কুপন কোড দিয়ে প্রবেশ করুন।',
              footerHint: `ইমেজ PDF (${getPdfQualityCopy(imageQuality, 'bn').sublabel}) সরাসরি ডাউনলোড হয়; প্রিন্ট / কপিযোগ্য টেক্সট PDF পেতে ২য় ধাপে আলাদা গোপন পাসওয়ার্ড দিয়ে আনলক করুন।`,
              openNewTabPrint: 'অথবা সরাসরি প্রিন্ট করতে নতুন ট্যাবে খুলুন',
              pageSampleHeading: `পৃষ্ঠার নমুনা (${pageSize})`,
              loadingTranslations: 'অনুবাদ লোড হচ্ছে...',
              arrangingPages: 'পৃষ্ঠা সাজানো হচ্ছে...',
              prevPageAria: 'আগের পৃষ্ঠা',
              nextPageAria: 'পরের পৃষ্ঠা',
            };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[1px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-modal-title"
    >
      <div
        className={`${uiFontClass} flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border shadow-2xl ${surfaceClass}`}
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
              className={`${uiFontClass} text-base font-bold sm:text-lg`}
            >
              {copy.pdfModalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={copy.closeLabel}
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
                <div className={`${uiFontClass} mb-2 text-sm font-semibold`}>
                  {copy.pdfPaperSizeHeading}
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
                        className={`rounded-md border px-3 py-2.5 text-start transition-colors disabled:opacity-60 ${
                          selected
                            ? theme === 'dark'
                              ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                              : 'border-[#14532D] bg-[#14532D] text-white'
                            : borderClass
                        }`}
                      >
                        <div className={`${uiFontClass} text-base font-bold`}>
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
                          {n(spec.widthMm)} × {n(spec.heightMm)} {mmUnit}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className={`mt-1.5 text-xs ${mutedClass}`}>
                  {getPdfSizeDesc(pageSize, lang)}
                </p>
              </div>

              {/* Content Inclusion: Arabic Quran + Bengali / English / Arabic Translations */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className={`${uiFontClass} text-sm font-semibold`}>
                    {copy.pdfContentHeading}
                  </div>
                  {includeArabic && (
                    <span className={`text-[11px] font-medium ${mutedClass}`}>
                      {t.arabicFontPrefix}{' '}
                      <strong className="font-semibold">{activeArabicFontLabel}</strong>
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
                        Number(includeArabicTranslation) +
                        Number(includeChinese);
                      if (includeArabic && activeCount <= 1) {
                        setIncludeArabic(false);
                        if (lang === 'zh') setIncludeChinese(true);
                        else if (lang === 'en') setIncludeEnglish(true);
                        else if (lang === 'ar') setIncludeArabicTranslation(true);
                        else setIncludeBengali(true);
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
                    {includeArabic ? `✓ ${t.arabicQuranLabel}` : t.arabicQuranLabel}
                  </button>
                  <button
                    type="button"
                    disabled={!includeArabic || isGenerating}
                    onClick={() => setTajweedEnabled((prev) => !prev)}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm ${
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
                        ? `✓ ${copy.pdfContentTajweedLabel}`
                        : copy.pdfContentTajweedLabel}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      const activeCount =
                        Number(includeArabic) +
                        Number(includeBengali) +
                        Number(includeEnglish) +
                        Number(includeArabicTranslation) +
                        Number(includeChinese);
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
                    {includeBengali
                      ? `✓ ${getTranslationOptionLabel('bn', lang)}`
                      : getTranslationOptionLabel('bn', lang)}
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      const activeCount =
                        Number(includeArabic) +
                        Number(includeBengali) +
                        Number(includeEnglish) +
                        Number(includeArabicTranslation) +
                        Number(includeChinese);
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
                    {includeEnglish
                      ? `✓ ${getTranslationOptionLabel('en', lang)}`
                      : getTranslationOptionLabel('en', lang)}
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      const activeCount =
                        Number(includeArabic) +
                        Number(includeBengali) +
                        Number(includeEnglish) +
                        Number(includeArabicTranslation) +
                        Number(includeChinese);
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
                    {includeArabicTranslation
                      ? `✓ ${getTranslationOptionLabel('ar', lang)}`
                      : getTranslationOptionLabel('ar', lang)}
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      const activeCount =
                        Number(includeArabic) +
                        Number(includeBengali) +
                        Number(includeEnglish) +
                        Number(includeArabicTranslation) +
                        Number(includeChinese);
                      if (includeChinese && activeCount <= 1) {
                        setIncludeChinese(false);
                        setIncludeArabic(true);
                      } else {
                        setIncludeChinese((prev) => !prev);
                      }
                    }}
                    className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                      includeChinese
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : borderClass
                    }`}
                  >
                    {includeChinese
                      ? `✓ ${getTranslationOptionLabel('zh', lang)}`
                      : getTranslationOptionLabel('zh', lang)}
                  </button>
                </div>
                {remoteError && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded border border-red-400/50 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700 dark:bg-red-950/40 dark:text-red-300">
                    <span>{remoteError}</span>
                    <button
                      type="button"
                      onClick={() => setRemoteRetrySeq((s) => s + 1)}
                      className="shrink-0 font-semibold underline"
                    >
                      {copy.retryBtn}
                    </button>
                  </div>
                )}
              </div>

              {/* Image PDF Quality */}
              <div>
                <div className={`${uiFontClass} mb-2 text-sm font-semibold`}>
                  {copy.pdfImageQualityHeading}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {QUALITY_OPTIONS.map((qId) => {
                    const qCopy = getPdfQualityCopy(qId, lang);
                    const selected = imageQuality === qId;
                    const qMb = getQualityMb(qId);
                    return (
                      <button
                        key={qId}
                        type="button"
                        disabled={isGenerating}
                        onClick={() => setImageQuality(qId)}
                        className={`rounded-md border px-2.5 py-2 text-start transition-colors disabled:opacity-60 ${
                          selected
                            ? theme === 'dark'
                              ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                              : 'border-[#14532D] bg-[#14532D] text-white'
                            : borderClass
                        }`}
                      >
                        <div className={`${uiFontClass} text-xs font-bold sm:text-sm`}>
                          {qCopy.label}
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
                          {qCopy.sublabel}
                        </div>
                        <div
                          className={`${uiFontClass} mt-1.5 text-[11px] font-semibold ${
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
                            ? `~${formatFileSizeByLang(qMb, lang)}`
                            : calculatingLabel}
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
                <div className={`${uiFontClass} mb-1.5 font-semibold`}>
                  {copy.pdfSummaryHeading}
                </div>
                <ul className={`space-y-1 ${mutedClass}`}>
                  <li>
                    • {t.summaryBullet1Before}
                    <strong className="font-semibold">{t.summaryBullet1Strong}</strong>
                    {t.summaryBullet1After}
                    {paginated
                      ? ` (${copy.pdfEstimatedPages(paginated.tocPageCount)})`
                      : ''}
                  </li>
                  <li>
                    • {t.summaryBullet2Before}
                    <strong className="font-semibold">
                      &ldquo;{copy.brandFull}&rdquo;
                    </strong>
                    {t.summaryBullet2After}
                  </li>
                  <li>
                    • {t.summaryBullet3}
                    {paginated
                      ? ` (${t.totalWord} ${copy.pdfEstimatedPages(paginated.totalPages)})`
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
                      {t.openNewTabPrint}
                    </a>
                  )}
                </div>
              )}

              {isGenerating ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span>
                      {progressPhase === 'fonts'
                        ? t.preparingFonts
                        : t.preparingPages}
                    </span>
                    <span className={`${uiFontClass} font-bold`}>
                      {n(pct)}%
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
                    {copy.pdfCancelBtn}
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
                    <div className={`${uiFontClass} mb-1.5 flex items-center justify-between gap-2 font-semibold`}>
                      <span>{t.sizeCostHeading}</span>
                      <span className={`text-[11px] font-normal ${mutedClass}`}>
                        {pageSize} ·{' '}
                        {[
                          includeArabic
                            ? `${t.arabicQuranLabel} (${activeArabicFontLabel}${tajweedEnabled ? ` · ${t.tajweedShort}` : ''})`
                            : null,
                          ...translationOrder
                            .filter(
                              (l) =>
                                (l === 'bn' && includeBengali) ||
                                (l === 'en' && includeEnglish) ||
                                (l === 'ar' && includeArabicTranslation) ||
                                (l === 'zh' && includeChinese)
                            )
                            .map((l) => getTranslationOptionLabel(l, lang)),
                        ]
                          .filter(Boolean)
                          .join(' + ')}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={mutedClass}>{t.imagePdfRow}</span>
                        <span
                          className={`${uiFontClass} font-bold ${
                            theme === 'dark'
                              ? 'text-emerald-400'
                              : 'text-[#14532D]'
                          }`}
                        >
                          {activeImagePdfMb !== null
                            ? `~${formatFileSizeByLang(activeImagePdfMb, lang)}`
                            : calculatingLabel}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={mutedClass}>{t.vectorPdfRow}</span>
                        <span className={`${uiFontClass} font-bold`}>
                          {vectorPdfMb !== null
                            ? `~${formatFileSizeByLang(vectorPdfMb, lang)}`
                            : calculatingLabel}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-black/10 pt-1 dark:border-white/10">
                        <span className={mutedClass}>{t.dataCostRow}</span>
                        <span
                          className={`${uiFontClass} font-bold ${
                            theme === 'dark'
                              ? 'text-emerald-400'
                              : 'text-[#14532D]'
                          }`}
                        >
                          {includeArabic && defaultArabicFont === 'madina'
                            ? t.dataCostMadina
                            : t.dataCostZero}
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
                    <span className={uiFontClass}>
                      {t.downloadImageBtn}
                      {activeImagePdfMb !== null
                        ? ` (~${formatFileSizeByLang(activeImagePdfMb, lang, 'short')})`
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
                    <span className={uiFontClass}>
                      {isPreparingPrint
                        ? t.preparingPrintBtn
                        : `${t.vectorPdfBtn}${
                            vectorPdfMb !== null
                              ? ` (~${formatFileSizeByLang(vectorPdfMb, lang, 'short')})`
                              : ` ${t.copyableTag}`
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
                      <div className={`${uiFontClass} text-xs font-semibold`}>
                        {t.step2Heading}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          dir="ltr"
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
                          placeholder={t.passwordPlaceholder}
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
                          <span>{t.unlockBtn}</span>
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
                      {t.consumedMsg}
                    </p>
                  ) : (
                    <p className={`text-center text-[11px] leading-snug ${mutedClass}`}>
                      {t.footerHint}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Live Page Preview */}
          <div className="flex flex-col items-center">
            <div className="mb-2 flex w-full items-center justify-between text-xs">
              <span className={`${uiFontClass} font-semibold ${mutedClass}`}>
                {t.pageSampleHeading}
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
                    {copy.pdfPreviewCover}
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
                    {copy.pdfPreviewIndex}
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
                    {copy.surahLabel(1)}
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
                    {copy.pdfPreviewLast}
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
                  alt={copy.pagePrefix(effectivePreviewIdx + 1)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="px-3 text-center text-xs text-neutral-500">
                  {remoteLoading ? t.loadingTranslations : t.arrangingPages}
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
                  aria-label={t.prevPageAria}
                >
                  <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                </button>
                <span className={`${uiFontClass} min-w-[90px] text-center font-medium`}>
                  {copy.pagePrefix(effectivePreviewIdx + 1)} /{' '}
                  {n(paginated.totalPages)}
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
                  aria-label={t.nextPageAria}
                >
                  <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
