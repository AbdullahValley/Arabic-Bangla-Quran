import {
  DEFAULT_ARABIC_FONT_ID,
  DEFAULT_TRANSLATION_ORDER,
  formatArabicTextForFont,
  type ArabicFontId,
  type ArabicVersePart,
  type MergedSurah,
  type PdfPageSize,
  type ReadingLayout,
  type TafsirLanguage,
  type TranslationLanguage,
} from '../types/quran';
import { getAppCopy } from './i18n';
import {
  formatAyahRangeByLang,
  resolveMukhtasarFromMap,
  type RawMukhtasarMap,
} from './mukhtasarTafsir';
import {
  formatDigitsByLang,
  normalizeQuranArabicForDisplay,
  toBengaliDigits,
} from './quranMerge';
import { resolveClientAppBaseUrl } from './seo';
import {
  getLocalizedRevelationType,
  getLocalizedSurahMeaning,
  getLocalizedSurahName,
} from './surahMeanings';
import { generateQrMatrixV2 } from './qrMatrix';
import {
  analyzeArabicTajweed,
  getTajweedRuleColor,
  type TajweedSegment,
  type TajweedWordToken,
} from './tajweed';
import {
  checkCanvasQcfSupport,
  ensureQcfPdfPageFontLoaded,
  getCachedAllQcfVersesBulk,
  getQcfPdfFontFamily,
  isQcfPdfPageFontLoaded,
  loadAllQcfVersesBulk,
  loadQcfPdfPagesBatch,
  QCF_V4_BISMILLAH_WORDS,
  type QcfBulkVerse,
} from './qcfV4Font';

export interface PdfRemoteTranslationMaps {
  en?: RawMukhtasarMap | null;
  ar?: RawMukhtasarMap | null;
  zh?: RawMukhtasarMap | null;
}

export interface PdfContentOptions {
  includeArabic: boolean;
  includeBengali: boolean;
  includeEnglish?: boolean;
  includeArabicTranslation?: boolean;
  includeChinese?: boolean;
  tajweedEnabled?: boolean;
  arabicFont?: ArabicFontId;
  translationOrder?: TranslationLanguage[];
  remoteMaps?: PdfRemoteTranslationMaps;
  uiLanguage?: TafsirLanguage;
}

export const DEFAULT_PDF_CONTENT_OPTIONS: PdfContentOptions = {
  includeArabic: true,
  includeBengali: true,
  includeEnglish: false,
  includeArabicTranslation: false,
  includeChinese: false,
  arabicFont: DEFAULT_ARABIC_FONT_ID,
  uiLanguage: 'bn',
};

export interface PdfSizeSpec {
  id: PdfPageSize;
  label: string;
  desc: string;
  widthMm: number;
  heightMm: number;
  marginXMm: number;
  marginTopMm: number;
  marginBottomMm: number;
  bodySizePx: number;
  lineHeightPx: number;
  arabicSizePx: number;
  arabicLineHeightPx: number;
  tocCols: 1 | 2;
  dpi: number;
}

export type PdfImageQuality = 'standard' | 'high' | 'ultra';

export interface PdfImageQualitySpec {
  id: PdfImageQuality;
  label: string;
  sublabel: string;
  dpi: number;
  jpegQuality: number;
}

export const PDF_IMAGE_QUALITY_SPECS: Record<
  PdfImageQuality,
  PdfImageQualitySpec
> = {
  standard: {
    id: 'standard',
    label: 'স্ট্যান্ডার্ড',
    sublabel: '২০০ DPI (দ্রুত)',
    dpi: 200,
    jpegQuality: 0.88,
  },
  high: {
    id: 'high',
    label: 'হাই HD',
    sublabel: '৩০০ DPI (প্রিন্ট মান)',
    dpi: 300,
    jpegQuality: 0.91,
  },
  ultra: {
    id: 'ultra',
    label: 'আল্ট্রা HD',
    sublabel: '৩৬০ DPI (সর্বোচ্চ)',
    dpi: 360,
    jpegQuality: 0.93,
  },
};

export const PDF_SIZE_SPECS: Record<PdfPageSize, PdfSizeSpec> = {
  B5: {
    id: 'B5',
    label: 'B5',
    desc: '১৭৬ × ২৫০ মিমি (বইয়ের আদর্শ মাপ)',
    widthMm: 176,
    heightMm: 250,
    marginXMm: 15,
    marginTopMm: 13,
    marginBottomMm: 13,
    bodySizePx: 14.5,
    lineHeightPx: 25.5,
    arabicSizePx: 19.5,
    arabicLineHeightPx: 32,
    tocCols: 2,
    dpi: 300,
  },
  A5: {
    id: 'A5',
    label: 'A5',
    desc: '১৪৮ × ২১০ মিমি (পকেট ও হ্যান্ডবুক)',
    widthMm: 148,
    heightMm: 210,
    marginXMm: 12,
    marginTopMm: 12,
    marginBottomMm: 12,
    bodySizePx: 13.5,
    lineHeightPx: 23.5,
    arabicSizePx: 17.5,
    arabicLineHeightPx: 29,
    tocCols: 2,
    dpi: 300,
  },
  A4: {
    id: 'A4',
    label: 'A4',
    desc: '২১০ × ২৯৭ মিমি (স্ট্যান্ডার্ড প্রিন্ট)',
    widthMm: 210,
    heightMm: 297,
    marginXMm: 18,
    marginTopMm: 14,
    marginBottomMm: 14,
    bodySizePx: 15.5,
    lineHeightPx: 27,
    arabicSizePx: 21,
    arabicLineHeightPx: 34.5,
    tocCols: 2,
    dpi: 300,
  },
};

const MM_TO_PX = 96 / 25.4;

interface WordToken {
  text: string;
  bold: boolean;
  width: number;
  spaceBefore?: boolean;
}

interface WrappedLine {
  tokens: WordToken[];
  isLastLine: boolean;
  surah: MergedSurah;
  lang?: 'bn' | 'en' | 'zh';
}

type ArabicSegment =
  | {
      kind: 'text';
      text: string;
      width: number;
      flushWithPrev?: boolean;
      tajweedSegments?: TajweedSegment[];
      qcfPage?: number;
      qcfTajweed?: boolean;
    }
  | { kind: 'amiri'; text: string; width: number; bold?: boolean; flushWithPrev?: boolean }
  | { kind: 'badge'; label: string; width: number; flushWithPrev?: boolean };

interface WrappedArabicLine {
  segments: ArabicSegment[];
  isLastLine: boolean;
  surah: MergedSurah;
  fontSizePx?: number;
  pendingQcfPages?: number[];
}

interface QcfBismillahGlyph {
  code: string;
  page: number;
  tajweed: boolean;
}

type PageBlock =
  | {
      kind: 'surah-plate';
      surah: MergedSurah;
      y: number;
      height: number;
    }
  | {
      kind: 'bismillah';
      surah: MergedSurah;
      y: number;
      height: number;
      tajweedTokens?: TajweedWordToken[];
      qcfWords?: QcfBismillahGlyph[];
      pendingQcfPage?: number;
    }
  | {
      kind: 'arabic-line';
      surah: MergedSurah;
      y: number;
      line: WrappedArabicLine;
    }
  | {
      kind: 'line';
      surah: MergedSurah;
      y: number;
      line: WrappedLine;
    }
  | {
      kind: 'verse-rule';
      surah: MergedSurah;
      y: number;
    }
  | {
      kind: 'translation-rule';
      surah: MergedSurah;
      y: number;
    };

export interface PaginatedSurahPage {
  kind: 'surah';
  pageNumber: number;
  runningSurah: MergedSurah;
  blocks: PageBlock[];
  pendingQcfPages?: number[];
}

export interface PaginatedTocPage {
  kind: 'toc';
  pageNumber: number;
  isFirstTocPage: boolean;
  entries: { surah: MergedSurah; startPage: number }[];
}

export interface PaginatedCoverPage {
  kind: 'cover';
  pageNumber: number;
  totalPages: number;
}

export interface PaginatedBackCoverPage {
  kind: 'back-cover';
}

export type BookPdfPage =
  | PaginatedCoverPage
  | PaginatedTocPage
  | PaginatedSurahPage
  | PaginatedBackCoverPage;

export interface PaginatedBookResult {
  spec: PdfSizeSpec;
  layout: ReadingLayout;
  arabicFont: ArabicFontId;
  uiLanguage: TafsirLanguage;
  pages: BookPdfPage[];
  surahStartPages: Map<number, number>;
  totalPages: number;
  tocPageCount: number;
  spaceWidth: number;
  enSpaceWidth: number;
  zhSpaceWidth: number;
}

const QPC_FALLBACK_PUNCT_SPLIT_RE = /([،؛؟«»﴿﴾():\-.!٪٫٬٭\u06F0-\u06F9]+)/g;
const QPC_FALLBACK_PUNCT_TEST_RE = /^[،؛؟«»﴿﴾():\-.!٪٫٬٭\u06F0-\u06F9]+$/;
const QPC_UI_PUNCT_SPLIT_RE = /([،؛؟«»﴿﴾٪٫٬٭\u06F0-\u06F9]+)/g;
const QPC_UI_PUNCT_TEST_RE = /^[،؛؟«»﴿﴾٪٫٬٭\u06F0-\u06F9]+$/;
const QPC_UI_PUNCT_HAS_RE = /[،؛؟«»﴿﴾٪٫٬٭\u06F0-\u06F9]/;

function getArabicPdfFontCssName(
  fontId: ArabicFontId = DEFAULT_ARABIC_FONT_ID
): string {
  return fontId === 'madina' ? 'madina-mushaf' : 'qpc-nastaleeq';
}

function getEnglishBodySizePx(bodySizePx: number): number {
  return Math.max(11.5, Math.round((bodySizePx - 1) * 10) / 10);
}

function getChineseBodySizePx(bodySizePx: number): number {
  return Math.max(12, Math.round((bodySizePx - 0.5) * 10) / 10);
}

function getArabicTafsirSizePx(arabicSizePx: number): number {
  return Math.max(14.5, Math.round(arabicSizePx * 0.88 * 10) / 10);
}

function createTextMeasurer(
  bodySizePx: number,
  arabicSizePx: number,
  arabicFontId: ArabicFontId = DEFAULT_ARABIC_FONT_ID
) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ক্যানভাস তৈরি করা যায়নি।');
  }

  const enSizePx = getEnglishBodySizePx(bodySizePx);
  const zhSizePx = getChineseBodySizePx(bodySizePx);
  const arTafsirSizePx = getArabicTafsirSizePx(arabicSizePx);
  const arFontCssName = getArabicPdfFontCssName(arabicFontId);

  const regularFont = `400 ${bodySizePx}px "Noto Serif Bengali", Georgia, serif`;
  const boldFont = `700 ${bodySizePx}px "Noto Serif Bengali", Georgia, serif`;
  const regularEnFont = `400 ${enSizePx}px "Noto Serif", Georgia, serif`;
  const boldEnFont = `700 ${enSizePx}px "Noto Serif", Georgia, serif`;
  const regularZhFont = `400 ${zhSizePx}px "Noto Serif SC", "PingFang SC", "Microsoft YaHei", serif`;
  const boldZhFont = `700 ${zhSizePx}px "Noto Serif SC", "PingFang SC", "Microsoft YaHei", serif`;
  const arabicFont = `400 ${arabicSizePx}px "${arFontCssName}", "Amiri", serif`;
  const arTafsirFont = `400 ${arTafsirSizePx}px "${arFontCssName}", "Amiri", serif`;
  const badgeFontFamily = `"Amiri", "Traditional Arabic", "Noto Naskh Arabic", "Geeza Pro", serif`;
  const makeBadgeFont = (labelLen: number) => {
    const scale = labelLen >= 3 ? 0.50 : 0.60;
    return `400 ${Math.round(arabicSizePx * scale * 10) / 10}px ${badgeFontFamily}`;
  };

  const regCache = new Map<string, number>();
  const boldCache = new Map<string, number>();
  const enRegCache = new Map<string, number>();
  const enBoldCache = new Map<string, number>();
  const zhRegCache = new Map<string, number>();
  const zhBoldCache = new Map<string, number>();

  ctx.font = regularFont;
  const spaceWidth = ctx.measureText(' ').width || bodySizePx * 0.28;
  ctx.font = regularEnFont;
  const enSpaceWidth = ctx.measureText(' ').width || enSizePx * 0.28;
  ctx.font = regularZhFont;
  const zhSpaceWidth = ctx.measureText(' ').width || zhSizePx * 0.3;

  function measure(text: string, bold: boolean): number {
    const cache = bold ? boldCache : regCache;
    const hit = cache.get(text);
    if (hit !== undefined) return hit;
    ctx!.font = bold ? boldFont : regularFont;
    const w = ctx!.measureText(text).width;
    cache.set(text, w);
    return w;
  }

  function measureEn(text: string, bold: boolean): number {
    const cache = bold ? enBoldCache : enRegCache;
    const hit = cache.get(text);
    if (hit !== undefined) return hit;
    ctx!.font = bold ? boldEnFont : regularEnFont;
    const w = ctx!.measureText(text).width;
    cache.set(text, w);
    return w;
  }

  function measureZh(text: string, bold: boolean): number {
    const cache = bold ? zhBoldCache : zhRegCache;
    const hit = cache.get(text);
    if (hit !== undefined) return hit;
    ctx!.font = bold ? boldZhFont : regularZhFont;
    const w = ctx!.measureText(text).width;
    cache.set(text, w);
    return w;
  }

  function measureArabicPhrase(text: string): number {
    ctx!.font = arabicFont;
    return ctx!.measureText(text).width;
  }

  function measureArabicTafsirText(text: string): number {
    ctx!.font = arTafsirFont;
    return ctx!.measureText(text).width;
  }

  function measureArabicTafsirAmiri(text: string, bold = false): number {
    ctx!.font = `${bold ? '600' : '400'} ${arTafsirSizePx}px ${badgeFontFamily}`;
    return ctx!.measureText(text).width;
  }

  function measureArabicBadge(label: string): number {
    ctx!.font = makeBadgeFont(label.length);
    const numW = ctx!.measureText(label).width;
    const minCircle = arabicSizePx * 0.96;
    return Math.max(minCircle, numW + arabicSizePx * 0.28);
  }

  function measureQcfGlyph(
    code: string,
    page: number,
    tajweed: boolean
  ): number {
    const qcfFamily = getQcfPdfFontFamily(page, tajweed);
    ctx!.font = `400 ${arabicSizePx}px "${qcfFamily}", "madina-mushaf", "Amiri", serif`;
    return ctx!.measureText(code).width;
  }

  return {
    measure,
    measureEn,
    measureZh,
    measureArabicPhrase,
    measureArabicTafsirText,
    measureArabicTafsirAmiri,
    measureArabicBadge,
    measureQcfGlyph,
    spaceWidth,
    enSpaceWidth,
    zhSpaceWidth,
    regularFont,
    boldFont,
  };
}

function wrapTokens(
  tokens: WordToken[],
  maxWidth: number,
  spaceWidth: number,
  surah: MergedSurah,
  lang: 'bn' | 'en' | 'zh' = 'bn'
): WrappedLine[] {
  if (tokens.length === 0) return [];
  const lines: WrappedLine[] = [];
  let current: WordToken[] = [];
  let currentW = 0;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const hasSpaceBefore =
      current.length > 0 && (tok.spaceBefore ?? (lang !== 'zh'));
    const needed = (hasSpaceBefore ? spaceWidth : 0) + tok.width;
    if (current.length > 0 && currentW + needed > maxWidth) {
      lines.push({
        tokens: current,
        isLastLine: false,
        surah,
        lang,
      });
      current = [tok];
      currentW = tok.width;
    } else {
      current.push(tok);
      currentW += needed;
    }
  }

  if (current.length > 0) {
    lines.push({
      tokens: current,
      isLastLine: true,
      surah,
      lang,
    });
  }

  return lines;
}

function wrapArabicParts(
  parts: ArabicVersePart[],
  maxWidth: number,
  surah: MergedSurah,
  arabicSizePx: number,
  measureArabicPhrase: (text: string) => number,
  measureArabicBadge: (label: string) => number,
  tajweedEnabled = false,
  arabicFont: ArabicFontId = DEFAULT_ARABIC_FONT_ID,
  qcfConfig?: {
    bulkMap: Map<string, QcfBulkVerse> | null;
    canvasReady: boolean;
    measureQcfGlyph: (code: string, page: number, tajweed: boolean) => number;
  }
): WrappedArabicLine[] {
  if (parts.length === 0) return [];
  const lines: WrappedArabicLine[] = [];
  const segGap = Math.max(4, arabicSizePx * 0.25);

  let currentSegments: ArabicSegment[] = [];
  let usedW = 0;
  let pendingPages = new Set<number>();

  const commitLine = (isLastLine: boolean) => {
    if (currentSegments.length > 0) {
      lines.push({
        segments: currentSegments,
        isLastLine,
        surah,
        pendingQcfPages:
          pendingPages.size > 0 ? Array.from(pendingPages) : undefined,
      });
      currentSegments = [];
      usedW = 0;
      pendingPages = new Set<number>();
    }
  };

  for (let p = 0; p < parts.length; p++) {
    const part = parts[p];
    const qcfEntry =
      arabicFont === 'madina' && qcfConfig?.bulkMap
        ? qcfConfig.bulkMap.get(`${surah.id}:${part.ayah}`)
        : undefined;

    if (
      qcfEntry &&
      qcfConfig?.canvasReady &&
      isQcfPdfPageFontLoaded(qcfEntry.page, tajweedEnabled)
    ) {
      for (let w = 0; w < qcfEntry.wordCodes.length; w++) {
        const code = qcfEntry.wordCodes[w];
        const wordW = qcfConfig.measureQcfGlyph(
          code,
          qcfEntry.page,
          tajweedEnabled
        );
        const totalWithWord = usedW > 0 ? usedW + segGap + wordW : wordW;
        if (currentSegments.length > 0 && totalWithWord > maxWidth) {
          commitLine(false);
        }
        currentSegments.push({
          kind: 'text',
          text: code,
          width: wordW,
          qcfPage: qcfEntry.page,
          qcfTajweed: tajweedEnabled,
        });
        usedW += (usedW > 0 ? segGap : 0) + wordW;
      }
    } else {
      if (qcfEntry && qcfConfig?.bulkMap) {
        pendingPages.add(qcfEntry.page);
      }
      const formattedPartText = formatArabicTextForFont(part.text, arabicFont);
      const wordEntries: Array<{
        text: string;
        tajweedSegments?: TajweedSegment[];
      }> = tajweedEnabled
        ? analyzeArabicTajweed(formattedPartText).tokens.map((tok) => ({
            text: tok.text,
            tajweedSegments: tok.segments,
          }))
        : formattedPartText
            .split(/\s+/)
            .filter(Boolean)
            .map((word) => ({ text: word }));

      for (let w = 0; w < wordEntries.length; w++) {
        const entry = wordEntries[w];
        const wordW = measureArabicPhrase(entry.text);
        const totalWithWord = usedW > 0 ? usedW + segGap + wordW : wordW;
        if (currentSegments.length > 0 && totalWithWord > maxWidth) {
          commitLine(false);
        }
        currentSegments.push({
          kind: 'text',
          text: entry.text,
          width: wordW,
          tajweedSegments: entry.tajweedSegments,
        });
        usedW += (usedW > 0 ? segGap : 0) + wordW;
      }
    }

    if (part.ayahAr) {
      const badgeW = measureArabicBadge(part.ayahAr);
      const totalWithBadge = usedW > 0 ? usedW + segGap + badgeW : badgeW;
      if (currentSegments.length > 0 && totalWithBadge > maxWidth) {
        commitLine(false);
      }
      currentSegments.push({
        kind: 'badge',
        label: part.ayahAr,
        width: badgeW,
      });
      usedW += (usedW > 0 ? segGap : 0) + badgeW;
    }
  }

  commitLine(true);
  return lines;
}

function wrapArabicTafsirItems(
  items: Array<{ labelNumber: string; text: string }>,
  maxWidth: number,
  surah: MergedSurah,
  arTafsirSizePx: number,
  measureArabicTafsirText: (text: string) => number,
  measureArabicTafsirAmiri: (text: string, bold?: boolean) => number,
  arabicFont: ArabicFontId = DEFAULT_ARABIC_FONT_ID
): WrappedArabicLine[] {
  if (items.length === 0) return [];
  const lines: WrappedArabicLine[] = [];
  const segGap = Math.max(3.5, arTafsirSizePx * 0.24);

  let currentSegments: ArabicSegment[] = [];
  let usedW = 0;

  const commitLine = (isLastLine: boolean) => {
    if (currentSegments.length > 0) {
      lines.push({
        segments: currentSegments,
        isLastLine,
        surah,
        fontSizePx: arTafsirSizePx,
      });
      currentSegments = [];
      usedW = 0;
    }
  };

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const numLabel = `(${item.labelNumber})`;
    const numW = measureArabicTafsirAmiri(numLabel, true);
    const totalWithNum = usedW > 0 ? usedW + segGap + numW : numW;
    if (currentSegments.length > 0 && totalWithNum > maxWidth) {
      commitLine(false);
    }
    currentSegments.push({
      kind: 'amiri',
      text: numLabel,
      width: numW,
      bold: true,
    });
    usedW += (usedW > 0 ? segGap : 0) + numW;

    const normalized = formatArabicTextForFont(
      normalizeQuranArabicForDisplay(item.text),
      arabicFont
    );
    const words = normalized.split(/\s+/).filter(Boolean);
    for (let w = 0; w < words.length; w++) {
      const rawWord = words[w];
      const subParts = rawWord.split(QPC_FALLBACK_PUNCT_SPLIT_RE).filter(Boolean);
      const wordSegs: ArabicSegment[] = [];
      let totalWordW = 0;
      for (let sp = 0; sp < subParts.length; sp++) {
        const part = subParts[sp];
        const isPunct = QPC_FALLBACK_PUNCT_TEST_RE.test(part);
        const wPart = isPunct
          ? measureArabicTafsirAmiri(part, false)
          : measureArabicTafsirText(part);
        totalWordW += wPart;
        wordSegs.push({
          kind: isPunct ? 'amiri' : 'text',
          text: part,
          width: wPart,
          flushWithPrev: sp > 0,
        });
      }
      if (wordSegs.length === 0) continue;

      const totalWithWord = usedW > 0 ? usedW + segGap + totalWordW : totalWordW;
      if (currentSegments.length > 0 && totalWithWord > maxWidth) {
        commitLine(false);
      }
      currentSegments.push(...wordSegs);
      usedW += (usedW > 0 ? segGap : 0) + totalWordW;
    }
  }

  commitLine(true);
  return lines;
}

export async function ensurePdfFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await document.fonts.ready;
    await Promise.all([
      document.fonts.load('400 18px "Noto Serif Bengali"', 'অ আ ক'),
      document.fonts.load('600 18px "Noto Serif Bengali"', 'অ আ ক'),
      document.fonts.load('700 18px "Noto Serif Bengali"', 'অ আ ক'),
      document.fonts.load('400 16px "Noto Serif"', 'A a 1'),
      document.fonts.load('500 16px "Noto Serif"', 'A a 1'),
      document.fonts.load('600 16px "Noto Serif"', 'A a 1'),
      document.fonts.load('700 16px "Noto Serif"', 'A a 1'),
      document.fonts.load('400 18px "Noto Serif SC"', '一二三古兰经以真主的尊名'),
      document.fonts.load('600 18px "Noto Serif SC"', '一二三古兰经目录'),
      document.fonts.load('700 18px "Noto Serif SC"', '一二三古兰经目录'),
      document.fonts.load('400 24px "qpc-nastaleeq"', 'فهرس السور ١١٤ بِسْمِ اللّٰهِ'),
      document.fonts.load('400 18px "qpc-nastaleeq"', 'فهرس السور ١١٤ بِسْمِ اللّٰهِ'),
      document.fonts.load('400 14px "qpc-nastaleeq"', 'فهرس السور ١١٤ بِسْمِ اللّٰهِ'),
      document.fonts.load('400 24px "madina-mushaf"', 'بِسْمِ اللّٰهِ'),
      document.fonts.load('400 18px "madina-mushaf"', 'بِسْمِ اللّٰهِ'),
      document.fonts.load('400 26px "Amiri"', '١ ٢ . : () ، ؛ ؟ « » ٪ بِسْمِ'),
      document.fonts.load('700 26px "Amiri"', '١ ٢ . : () ، ؛ ؟ « » ٪ بِسْمِ'),
    ]);
  } catch {
    // Continue even if remote font load times out; fallback serif still works.
  }
}

export function collectBookQcfPages(
  surahs: MergedSurah[],
  bulkMap: Map<string, QcfBulkVerse>
): number[] {
  const pageSet = new Set<number>([1]);
  for (let sIdx = 0; sIdx < surahs.length; sIdx++) {
    const surah = surahs[sIdx];
    for (let vIdx = 0; vIdx < surah.ayahs.length; vIdx++) {
      const ayah = surah.ayahs[vIdx];
      const partNums = ayah.arabicParts?.map((p) => p.ayah) ?? [ayah.ayah];
      for (let p = 0; p < partNums.length; p++) {
        const entry = bulkMap.get(`${surah.id}:${partNums[p]}`);
        if (entry?.page) pageSet.add(entry.page);
      }
    }
  }
  return Array.from(pageSet).sort((a, b) => a - b);
}

function getTocTypography(spec: PdfSizeSpec) {
  if (spec.id === 'A5') {
    return {
      fontPx: 11.5,
      iconSize: 10.5,
      colGap: 14,
      headingSize: 15.5,
      headingBlockH: 36,
    };
  }
  if (spec.id === 'B5') {
    return {
      fontPx: 13,
      iconSize: 12,
      colGap: 20,
      headingSize: 18,
      headingBlockH: 44,
    };
  }
  return {
    fontPx: 14.5,
    iconSize: 13,
    colGap: 26,
    headingSize: 20,
    headingBlockH: 48,
  };
}

type FlowRow =
  | { kind: 'arabic-line'; line: WrappedArabicLine; height: number }
  | { kind: 'line'; line: WrappedLine; height: number }
  | { kind: 'spacer'; height: number }
  | { kind: 'translation-rule'; height: number; lineYOffset: number };

export function paginateBookForPdf(
  surahs: MergedSurah[],
  pageSize: PdfPageSize,
  layout: ReadingLayout,
  contentOptions: PdfContentOptions = DEFAULT_PDF_CONTENT_OPTIONS,
  allowQcf = true
): PaginatedBookResult {
  const uiLanguage: TafsirLanguage = contentOptions.uiLanguage ?? 'bn';
  const includeBengali = Boolean(contentOptions.includeBengali);
  const includeEnglish = Boolean(contentOptions.includeEnglish);
  const includeArabicTranslation = Boolean(
    contentOptions.includeArabicTranslation
  );
  const includeChinese = Boolean(contentOptions.includeChinese);
  const hasAnyTranslation =
    includeBengali ||
    includeEnglish ||
    includeArabicTranslation ||
    includeChinese;
  const includeArabic = contentOptions.includeArabic || !hasAnyTranslation;
  const arabicFont: ArabicFontId =
    contentOptions.arabicFont ?? DEFAULT_ARABIC_FONT_ID;
  const tajweedEnabled = includeArabic && Boolean(contentOptions.tajweedEnabled);
  const qcfBulkMap =
    allowQcf && includeArabic && arabicFont === 'madina'
      ? getCachedAllQcfVersesBulk()
      : null;
  const qcfCanvasReady =
    allowQcf &&
    includeArabic &&
    arabicFont === 'madina' &&
    Boolean(qcfBulkMap) &&
    isQcfPdfPageFontLoaded(1, tajweedEnabled) &&
    checkCanvasQcfSupport(tajweedEnabled);
  const bismillahQcfWords: QcfBismillahGlyph[] | undefined = qcfCanvasReady
    ? QCF_V4_BISMILLAH_WORDS.map((w) => ({
        code: w.code,
        page: w.page,
        tajweed: tajweedEnabled,
      }))
    : undefined;
  const bismillahTajweedTokens =
    tajweedEnabled && !bismillahQcfWords
      ? analyzeArabicTajweed('بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ').tokens
      : undefined;
  const translationOrder = (
    contentOptions.translationOrder ?? DEFAULT_TRANSLATION_ORDER
  ).filter(
    (lang) =>
      (lang === 'bn' && includeBengali) ||
      (lang === 'en' && includeEnglish) ||
      (lang === 'ar' && includeArabicTranslation) ||
      (lang === 'zh' && includeChinese)
  );
  const effectiveLayout: ReadingLayout =
    !includeArabic && hasAnyTranslation
      ? 'verse'
      : translationOrder.length > 1
        ? 'verse'
        : layout;

  const spec = PDF_SIZE_SPECS[pageSize];
  const pageW = spec.widthMm * MM_TO_PX;
  const pageH = spec.heightMm * MM_TO_PX;
  const marginX = spec.marginXMm * MM_TO_PX;
  const marginTop = spec.marginTopMm * MM_TO_PX;
  const marginBottom = spec.marginBottomMm * MM_TO_PX;

  const headerZoneH = 30;
  const footerZoneH = 26;
  const contentTop = marginTop + headerZoneH;
  const contentBottom = pageH - marginBottom - footerZoneH;
  const contentW = pageW - marginX * 2;
  const contentH = contentBottom - contentTop;

  // TOC pages do not show a bottom footer/page number, so use full bottom margin
  const tocContentBottom = pageH - marginBottom - 8;
  const tocContentH = tocContentBottom - contentTop;

  const tocStyle = getTocTypography(spec);
  const tocPageCount = 3;

  const tocBuckets: MergedSurah[][] = [];
  const pageHeights: number[] = [];
  for (let p = 0; p < tocPageCount; p++) {
    const h =
      p === 0
        ? Math.max(1, tocContentH - tocStyle.headingBlockH - 4)
        : Math.max(1, tocContentH - 4);
    pageHeights.push(h);
  }

  let cursorIdx = 0;
  for (let p = 0; p < tocPageCount; p++) {
    if (p === tocPageCount - 1) {
      tocBuckets.push(surahs.slice(cursorIdx));
    } else {
      const remainingItems = surahs.length - cursorIdx;
      const remainingH = pageHeights.slice(p).reduce((a, b) => a + b, 0);
      const rawShare = (remainingItems * pageHeights[p]) / remainingH;
      let count = Math.round(rawShare / spec.tocCols) * spec.tocCols;
      count = Math.max(spec.tocCols, Math.min(remainingItems, count));
      tocBuckets.push(surahs.slice(cursorIdx, cursorIdx + count));
      cursorIdx += count;
    }
  }

  const firstSurahPageNum = 1;

  const {
    measure,
    measureEn,
    measureZh,
    measureArabicPhrase,
    measureArabicTafsirText,
    measureArabicTafsirAmiri,
    measureArabicBadge,
    measureQcfGlyph,
    spaceWidth,
    enSpaceWidth,
    zhSpaceWidth,
  } = createTextMeasurer(spec.bodySizePx, spec.arabicSizePx, arabicFont);

  const plateHeight = spec.id === 'A5' ? 82 : 90;
  const plateGapAfter = 12;
  const surahGapBefore = 18;
  const verseGap = spec.id === 'A5' ? 10 : 12;
  const bookBilingualGap = 8;
  const lineH = spec.lineHeightPx;
  const enLineH = Math.round(spec.lineHeightPx * 0.92 * 10) / 10;
  const zhLineH = Math.round(spec.lineHeightPx * 0.94 * 10) / 10;
  const arTafsirSizePx = getArabicTafsirSizePx(spec.arabicSizePx);
  const arTafsirLineH = Math.round(spec.arabicLineHeightPx * 0.9 * 10) / 10;
  const arabicLineH = !hasAnyTranslation
    ? Math.round(spec.arabicLineHeightPx * 1.32)
    : spec.arabicLineHeightPx;
  const bismillahH = (!hasAnyTranslation ? arabicLineH : spec.arabicLineHeightPx) + 6;

  const surahStartPages = new Map<number, number>();
  const surahPages: PaginatedSurahPage[] = [];

  let currentPageNum = firstSurahPageNum;
  let currentBlocks: PageBlock[] = [];
  let y = contentTop;

  const flushPage = () => {
    if (currentBlocks.length === 0) return;
    let runningSurah = currentBlocks[0].surah;
    if (currentBlocks[0].kind !== 'surah-plate') {
      const weights = new Map<number, { surah: MergedSurah; score: number }>();
      for (let i = 0; i < currentBlocks.length; i++) {
        const b = currentBlocks[i];
        const add =
          b.kind === 'surah-plate'
            ? 4
            : b.kind === 'line' || b.kind === 'arabic-line'
              ? 1
              : 0;
        if (add === 0) continue;
        const prev = weights.get(b.surah.id);
        if (prev) {
          prev.score += add;
        } else {
          weights.set(b.surah.id, { surah: b.surah, score: add });
        }
      }
      let bestScore = -1;
      weights.forEach((entry) => {
        if (entry.score > bestScore) {
          bestScore = entry.score;
          runningSurah = entry.surah;
        }
      });
    }
    const pendingSet = new Set<number>();
    for (let i = 0; i < currentBlocks.length; i++) {
      const b = currentBlocks[i];
      if (b.kind === 'bismillah' && b.pendingQcfPage) {
        pendingSet.add(b.pendingQcfPage);
      } else if (b.kind === 'arabic-line' && b.line.pendingQcfPages) {
        for (const p of b.line.pendingQcfPages) {
          pendingSet.add(p);
        }
      }
    }
    surahPages.push({
      kind: 'surah',
      pageNumber: currentPageNum,
      runningSurah,
      blocks: currentBlocks,
      pendingQcfPages:
        pendingSet.size > 0 ? Array.from(pendingSet) : undefined,
    });
    currentPageNum += 1;
    currentBlocks = [];
    y = contentTop;
  };

  const buildBengaliLines = (
    surah: MergedSurah,
    ayahSlice: MergedSurah['ayahs']
  ): WrappedLine[] => {
    const tokens: WordToken[] = [];
    for (let vIdx = 0; vIdx < ayahSlice.length; vIdx++) {
      const ayah = ayahSlice[vIdx];
      const numText = `${ayah.displayNumber}.`;
      tokens.push({
        text: numText,
        bold: true,
        width: measure(numText, true),
      });
      const words = ayah.text.split(/\s+/).filter(Boolean);
      for (let w = 0; w < words.length; w++) {
        tokens.push({
          text: words[w],
          bold: false,
          width: measure(words[w], false),
        });
      }
    }
    return wrapTokens(tokens, contentW, spaceWidth, surah, 'bn');
  };

  const resolveRemoteItemsForAyah = (
    surah: MergedSurah,
    ayah: MergedSurah['ayahs'][number],
    lang: 'en' | 'ar' | 'zh',
    map: RawMukhtasarMap | null | undefined,
    seenKeys: Set<string>
  ): Array<{ labelNumber: string; text: string }> => {
    if (!map) return [];
    const partNumbers = ayah.arabicParts?.map((p) => p.ayah) ?? [ayah.ayah];
    const items: Array<{ labelNumber: string; text: string }> = [];
    for (let p = 0; p < partNumbers.length; p++) {
      const partNum = partNumbers[p];
      const res = resolveMukhtasarFromMap(map, lang, surah.id, partNum);
      if (!res || seenKeys.has(res.resolvedKey)) continue;
      seenKeys.add(res.resolvedKey);
      items.push({
        labelNumber: formatAyahRangeByLang(partNum, res.ayahKeys, lang),
        text: res.text,
      });
    }
    return items;
  };

  const buildEnglishLines = (
    surah: MergedSurah,
    items: Array<{ labelNumber: string; text: string }>
  ): WrappedLine[] => {
    if (items.length === 0) return [];
    const tokens: WordToken[] = [];
    for (let i = 0; i < items.length; i++) {
      const numText = `${items[i].labelNumber}.`;
      tokens.push({
        text: numText,
        bold: true,
        width: measureEn(numText, true),
      });
      const words = items[i].text.split(/\s+/).filter(Boolean);
      for (let w = 0; w < words.length; w++) {
        tokens.push({
          text: words[w],
          bold: false,
          width: measureEn(words[w], false),
        });
      }
    }
    return wrapTokens(tokens, contentW, enSpaceWidth, surah, 'en');
  };

  const buildChineseLines = (
    surah: MergedSurah,
    items: Array<{ labelNumber: string; text: string }>
  ): WrappedLine[] => {
    if (items.length === 0) return [];
    const tokens: WordToken[] = [];
    const openPunctRe = /^[「『（《“‘【〔〈(\[]$/;
    const closePunctRe = /^[，。、；：！？）」』》”’】〕〉…—·,.;:!?)\]]$/;
    const cjkCharRe = /[\u4E00-\u9FFF\u3400-\u4DBF]/;

    for (let i = 0; i < items.length; i++) {
      const numText = `${items[i].labelNumber}.`;
      tokens.push({
        text: numText,
        bold: true,
        width: measureZh(numText, true),
        spaceBefore: i > 0,
      });

      const body = items[i].text.replace(/\s+/g, ' ').trim();
      const rawUnits: Array<{ text: string; spaceBefore: boolean }> = [];
      let pendingSpace = true;
      let idx = 0;

      while (idx < body.length) {
        const ch = body[idx];
        if (ch === ' ') {
          pendingSpace = true;
          idx++;
          continue;
        }
        if (openPunctRe.test(ch)) {
          let unit = ch;
          idx++;
          if (idx < body.length && body[idx] !== ' ') {
            if (cjkCharRe.test(body[idx]) || closePunctRe.test(body[idx])) {
              unit += body[idx];
              idx++;
            } else {
              while (
                idx < body.length &&
                body[idx] !== ' ' &&
                !cjkCharRe.test(body[idx]) &&
                !openPunctRe.test(body[idx]) &&
                !closePunctRe.test(body[idx])
              ) {
                unit += body[idx];
                idx++;
              }
            }
          }
          while (idx < body.length && closePunctRe.test(body[idx])) {
            unit += body[idx];
            idx++;
          }
          rawUnits.push({ text: unit, spaceBefore: pendingSpace });
          pendingSpace = false;
        } else if (closePunctRe.test(ch)) {
          if (rawUnits.length > 0 && !pendingSpace) {
            rawUnits[rawUnits.length - 1].text += ch;
          } else {
            rawUnits.push({ text: ch, spaceBefore: pendingSpace });
            pendingSpace = false;
          }
          idx++;
        } else if (cjkCharRe.test(ch)) {
          let unit = ch;
          idx++;
          while (idx < body.length && closePunctRe.test(body[idx])) {
            unit += body[idx];
            idx++;
          }
          rawUnits.push({ text: unit, spaceBefore: pendingSpace });
          pendingSpace = false;
        } else {
          let unit = ch;
          idx++;
          while (
            idx < body.length &&
            body[idx] !== ' ' &&
            !cjkCharRe.test(body[idx]) &&
            !openPunctRe.test(body[idx]) &&
            !closePunctRe.test(body[idx])
          ) {
            unit += body[idx];
            idx++;
          }
          while (idx < body.length && closePunctRe.test(body[idx])) {
            unit += body[idx];
            idx++;
          }
          rawUnits.push({ text: unit, spaceBefore: pendingSpace });
          pendingSpace = false;
        }
      }

      for (let u = 0; u < rawUnits.length; u++) {
        tokens.push({
          text: rawUnits[u].text,
          bold: false,
          width: measureZh(rawUnits[u].text, false),
          spaceBefore: rawUnits[u].spaceBefore,
        });
      }
    }
    return wrapTokens(tokens, contentW, zhSpaceWidth, surah, 'zh');
  };

  const buildArabicLinesForAyahs = (
    surah: MergedSurah,
    ayahSlice: MergedSurah['ayahs']
  ): WrappedArabicLine[] => {
    const combinedParts: ArabicVersePart[] = [];
    for (let i = 0; i < ayahSlice.length; i++) {
      const ayah = ayahSlice[i];
      if (ayah.arabicParts && ayah.arabicParts.length > 0) {
        combinedParts.push(...ayah.arabicParts);
      } else if (ayah.arabicText) {
        combinedParts.push({
          ayah: ayah.ayah,
          ayahAr: '',
          text: ayah.arabicText,
        });
      }
    }
    return wrapArabicParts(
      combinedParts,
      contentW,
      surah,
      spec.arabicSizePx,
      measureArabicPhrase,
      measureArabicBadge,
      tajweedEnabled,
      arabicFont,
      arabicFont === 'madina' && qcfBulkMap
        ? {
            bulkMap: qcfBulkMap,
            canvasReady: qcfCanvasReady,
            measureQcfGlyph,
          }
        : undefined
    );
  };

  const groupHeight = (rows: FlowRow[]): number => {
    let h = 0;
    for (let i = 0; i < rows.length; i++) h += rows[i].height;
    return h;
  };

  const enMap = contentOptions.remoteMaps?.en;
  const arMap = contentOptions.remoteMaps?.ar;
  const zhMap = contentOptions.remoteMaps?.zh;

  for (let sIdx = 0; sIdx < surahs.length; sIdx++) {
    const surah = surahs[sIdx];
    const verseGroups: FlowRow[][] = [];
    const seenEnKeys = new Set<string>();
    const seenArKeys = new Set<string>();
    const seenZhKeys = new Set<string>();

    if (
      hasAnyTranslation &&
      (includeArabic ||
        translationOrder.length > 1 ||
        includeEnglish ||
        includeArabicTranslation ||
        includeChinese)
    ) {
      // Per-ayah structured layout: optional Arabic Quran followed by active translation(s) in order
      for (let vIdx = 0; vIdx < surah.ayahs.length; vIdx++) {
        const ayah = surah.ayahs[vIdx];
        const rows: FlowRow[] = [];

        if (includeArabic) {
          const arLines = buildArabicLinesForAyahs(surah, [ayah]);
          for (let a = 0; a < arLines.length; a++) {
            rows.push({
              kind: 'arabic-line',
              line: arLines[a],
              height: arabicLineH,
            });
          }
          if (arLines.length > 0) {
            rows.push({ kind: 'spacer', height: 4 });
          }
        }

        let addedTranslationBlocks = 0;
        for (let tIdx = 0; tIdx < translationOrder.length; tIdx++) {
          const lang = translationOrder[tIdx];
          if (lang === 'bn') {
            const bnLines = buildBengaliLines(surah, [ayah]);
            if (bnLines.length > 0) {
              if (addedTranslationBlocks > 0) {
                rows.push({ kind: 'translation-rule', height: 9, lineYOffset: 2.5 });
              }
              for (let b = 0; b < bnLines.length; b++) {
                rows.push({
                  kind: 'line',
                  line: bnLines[b],
                  height: lineH,
                });
              }
              addedTranslationBlocks++;
            }
          } else if (lang === 'en') {
            const enItems = resolveRemoteItemsForAyah(
              surah,
              ayah,
              'en',
              enMap,
              seenEnKeys
            );
            const enLines = buildEnglishLines(surah, enItems);
            if (enLines.length > 0) {
              if (addedTranslationBlocks > 0) {
                rows.push({ kind: 'translation-rule', height: 9, lineYOffset: 2.5 });
              }
              for (let e = 0; e < enLines.length; e++) {
                rows.push({
                  kind: 'line',
                  line: enLines[e],
                  height: enLineH,
                });
              }
              addedTranslationBlocks++;
            }
          } else if (lang === 'zh') {
            const zhItems = resolveRemoteItemsForAyah(
              surah,
              ayah,
              'zh',
              zhMap,
              seenZhKeys
            );
            const zhLines = buildChineseLines(surah, zhItems);
            if (zhLines.length > 0) {
              if (addedTranslationBlocks > 0) {
                rows.push({ kind: 'translation-rule', height: 9, lineYOffset: 2.5 });
              }
              for (let z = 0; z < zhLines.length; z++) {
                rows.push({
                  kind: 'line',
                  line: zhLines[z],
                  height: zhLineH,
                });
              }
              addedTranslationBlocks++;
            }
          } else if (lang === 'ar') {
            const arItems = resolveRemoteItemsForAyah(
              surah,
              ayah,
              'ar',
              arMap,
              seenArKeys
            );
            const arTafsirLines = wrapArabicTafsirItems(
              arItems,
              contentW,
              surah,
              arTafsirSizePx,
              measureArabicTafsirText,
              measureArabicTafsirAmiri,
              arabicFont
            );
            if (arTafsirLines.length > 0) {
              if (addedTranslationBlocks > 0) {
                rows.push({ kind: 'translation-rule', height: 9, lineYOffset: 2.5 });
              }
              for (let a = 0; a < arTafsirLines.length; a++) {
                rows.push({
                  kind: 'arabic-line',
                  line: arTafsirLines[a],
                  height: arTafsirLineH,
                });
              }
              addedTranslationBlocks++;
            }
          }
        }

        if (rows.length > 0) {
          verseGroups.push(rows);
        }
      }
    } else if (includeArabic && !hasAnyTranslation) {
      // Arabic-only Mushaf
      if (layout === 'verse') {
        for (let vIdx = 0; vIdx < surah.ayahs.length; vIdx++) {
          const arLines = buildArabicLinesForAyahs(surah, [surah.ayahs[vIdx]]);
          if (arLines.length > 0) {
            verseGroups.push(
              arLines.map((line) => ({
                kind: 'arabic-line' as const,
                line,
                height: arabicLineH,
              }))
            );
          }
        }
      } else {
        const arLines = buildArabicLinesForAyahs(surah, surah.ayahs);
        if (arLines.length > 0) {
          verseGroups.push(
            arLines.map((line) => ({
              kind: 'arabic-line' as const,
              line,
              height: arabicLineH,
            }))
          );
        }
      }
    } else {
      // Bengali-only list format
      if (effectiveLayout === 'verse') {
        for (let vIdx = 0; vIdx < surah.ayahs.length; vIdx++) {
          const bnLines = buildBengaliLines(surah, [surah.ayahs[vIdx]]);
          if (bnLines.length > 0) {
            verseGroups.push(
              bnLines.map((line) => ({
                kind: 'line' as const,
                line,
                height: lineH,
              }))
            );
          }
        }
      } else {
        const bnLines = buildBengaliLines(surah, surah.ayahs);
        if (bnLines.length > 0) {
          verseGroups.push(
            bnLines.map((line) => ({
              kind: 'line' as const,
              line,
              height: lineH,
            }))
          );
        }
      }
    }

    if (currentBlocks.length > 0) {
      y += surahGapBefore;
    }

    const showBismillah = includeArabic && surah.hasBismillah;
    const bisBlockH = showBismillah ? bismillahH : 0;
    const interGroupGap =
      effectiveLayout === 'verse'
        ? verseGap
        : includeArabic && hasAnyTranslation
          ? bookBilingualGap
          : 0;

    let totalRowsH = 0;
    let minOpeningH = 0;
    let openedGroups = 0;
    const firstGroupH = verseGroups[0] ? groupHeight(verseGroups[0]) : 0;

    for (let g = 0; g < verseGroups.length; g++) {
      const gH = groupHeight(verseGroups[g]);
      totalRowsH += gH;
      if (minOpeningH < lineH * 3) {
        if (openedGroups > 0) minOpeningH += interGroupGap;
        minOpeningH += gH;
        openedGroups++;
      }
    }
    if (firstGroupH > minOpeningH && firstGroupH <= lineH * 8.5) {
      minOpeningH = firstGroupH;
    }

    const minOpeningHeight =
      plateHeight + plateGapAfter + bisBlockH + Math.min(minOpeningH, contentH * 0.55);

    const isLastSurah = sIdx === surahs.length - 1;
    const totalSurahHeight =
      plateHeight +
      plateGapAfter +
      bisBlockH +
      totalRowsH +
      Math.max(0, verseGroups.length - 1) * interGroupGap;

    if (
      currentBlocks.length > 0 &&
      (y + minOpeningHeight > contentBottom ||
        (isLastSurah &&
          totalSurahHeight <= contentH &&
          y + totalSurahHeight > contentBottom))
    ) {
      flushPage();
    }

    surahStartPages.set(surah.id, currentPageNum);
    currentBlocks.push({
      kind: 'surah-plate',
      surah,
      y,
      height: plateHeight,
    });
    y += plateHeight + plateGapAfter;

    if (showBismillah) {
      if (y + bisBlockH > contentBottom) {
        flushPage();
      }
      currentBlocks.push({
        kind: 'bismillah',
        surah,
        y,
        height: bismillahH,
        tajweedTokens: bismillahTajweedTokens,
        qcfWords: bismillahQcfWords,
        pendingQcfPage:
          arabicFont === 'madina' &&
          qcfBulkMap &&
          !bismillahQcfWords &&
          !isQcfPdfPageFontLoaded(1, tajweedEnabled)
            ? 1
            : undefined,
      });
      y += bismillahH;
    }

    for (let gIdx = 0; gIdx < verseGroups.length; gIdx++) {
      const rows = verseGroups[gIdx];
      if (rows.length === 0) continue;

      const gH = groupHeight(rows);
      const isBilingualVerse = includeArabic && hasAnyTranslation;
      const keepTogetherThreshold = isBilingualVerse ? contentH * 0.42 : lineH * 8.5;

      if (
        (effectiveLayout === 'verse' || isBilingualVerse) &&
        gH <= keepTogetherThreshold
      ) {
        if (y + gH > contentBottom && currentBlocks.length > 0) {
          flushPage();
        }
      } else if (contentBottom - y < lineH * 2.5 && gH >= lineH * 3) {
        flushPage();
      }

      let rIdx = 0;
      while (rIdx < rows.length) {
        const row = rows[rIdx];
        if (row.kind === 'spacer') {
          if (y + row.height <= contentBottom) {
            y += row.height;
          }
          rIdx++;
          continue;
        }

        if (row.kind === 'translation-rule') {
          if (currentBlocks.length === 0 || y <= contentTop) {
            rIdx++;
            continue;
          }
          let remainingAfter = 0;
          let remainingH = 0;
          for (let k = rIdx + 1; k < rows.length; k++) {
            if (rows[k].kind !== 'spacer' && rows[k].kind !== 'translation-rule') {
              remainingAfter++;
            }
            remainingH += rows[k].height;
          }
          const nextRow = rows[rIdx + 1];
          const minNeeded =
            remainingAfter <= 3
              ? row.height + remainingH
              : row.height + (nextRow ? nextRow.height : 0);
          if (y + minNeeded > contentBottom) {
            flushPage();
            rIdx++;
            continue;
          }
          currentBlocks.push({
            kind: 'translation-rule',
            surah,
            y: y + row.lineYOffset,
          });
          y += row.height;
          rIdx++;
          continue;
        }

        if (y + row.height > contentBottom) {
          flushPage();
          continue;
        }

        // Widow control when splitting a long multi-row ayah across pages:
        // if 3 or fewer non-spacer rows remain and won't all fit here, move them together to next page
        if (currentBlocks.length > 0 && y > contentTop) {
          let remainingNonSpacer = 0;
          let fitFromHere = 0;
          let scanY = y;
          for (let k = rIdx; k < rows.length; k++) {
            if (rows[k].kind !== 'spacer' && rows[k].kind !== 'translation-rule') {
              remainingNonSpacer++;
            }
          }
          if (remainingNonSpacer <= 3) {
            for (let k = rIdx; k < rows.length; k++) {
              if (scanY + rows[k].height <= contentBottom) {
                scanY += rows[k].height;
                if (rows[k].kind !== 'spacer' && rows[k].kind !== 'translation-rule') {
                  fitFromHere++;
                }
              } else {
                break;
              }
            }
            if (fitFromHere < remainingNonSpacer) {
              flushPage();
              continue;
            }
          }
        }

        currentBlocks.push(
          row.kind === 'arabic-line'
            ? {
                kind: 'arabic-line',
                surah,
                y,
                line: row.line,
              }
            : {
                kind: 'line',
                surah,
                y,
                line: row.line,
              }
        );
        y += row.height;
        rIdx++;
      }

      if (interGroupGap > 0 && gIdx < verseGroups.length - 1) {
        const nextRows = verseGroups[gIdx + 1];
        const nextH = nextRows ? groupHeight(nextRows) : 0;
        const nextMinNeeded =
          nextH <= keepTogetherThreshold ? nextH : lineH * 2.5;
        if (y + interGroupGap + nextMinNeeded <= contentBottom) {
          if (effectiveLayout === 'verse') {
            currentBlocks.push({
              kind: 'verse-rule',
              surah,
              y: y + interGroupGap * 0.45,
            });
          }
          y += interGroupGap;
        } else {
          flushPage();
        }
      }
    }
  }

  flushPage();

  const totalPages = 1 + tocPageCount + surahPages.length + 1;

  const coverPage: PaginatedCoverPage = {
    kind: 'cover',
    pageNumber: 1,
    totalPages,
  };

  const backCoverPage: PaginatedBackCoverPage = {
    kind: 'back-cover',
  };

  const tocPages: PaginatedTocPage[] = tocBuckets.map((bucket, idx) => ({
    kind: 'toc',
    pageNumber: 2 + idx,
    isFirstTocPage: idx === 0,
    entries: bucket.map((s) => ({
      surah: s,
      startPage: surahStartPages.get(s.id) ?? firstSurahPageNum,
    })),
  }));

  const allPages: BookPdfPage[] = [
    coverPage,
    ...tocPages,
    ...surahPages,
    backCoverPage,
  ];

  return {
    spec,
    layout: effectiveLayout,
    arabicFont,
    uiLanguage,
    pages: allPages,
    surahStartPages,
    totalPages,
    tocPageCount,
    spaceWidth,
    enSpaceWidth,
    zhSpaceWidth,
  };
}

function drawRevelationIcon(
  ctx: CanvasRenderingContext2D,
  type: string,
  x: number,
  y: number,
  size: number
) {
  const s = size / 16;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';

  if (type === 'মাদানী') {
    // Spire
    ctx.beginPath();
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.moveTo(6.5, 2);
    ctx.lineTo(6.5, 3.8);
    ctx.stroke();

    // Dome + body
    ctx.beginPath();
    ctx.moveTo(2.2, 9.2);
    ctx.bezierCurveTo(2.2, 6.5, 4.1, 4.4, 6.5, 3.8);
    ctx.bezierCurveTo(8.9, 4.4, 10.8, 6.5, 10.8, 9.2);
    ctx.lineTo(10.8, 13.6);
    ctx.lineTo(2.2, 13.6);
    ctx.closePath();
    ctx.fill();

    // Door cutout
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5.6, 10.6, 1.8, 3.0);

    // Minaret
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.moveTo(12.9, 2);
    ctx.lineTo(13.9, 4.3);
    ctx.lineTo(13.9, 13.6);
    ctx.lineTo(11.9, 13.6);
    ctx.lineTo(11.9, 4.3);
    ctx.closePath();
    ctx.fill();
  } else {
    // Kaaba
    ctx.fillRect(2.5, 2.5, 11, 11);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2.5, 4.8, 11, 1.3);
    ctx.fillRect(8.5, 8.6, 2.1, 4.9);
  }
  ctx.restore();
}

function fitTextWithEllipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ell = '…';
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(trimmed + ell).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed.trimEnd() + ell;
}

function getPdfUiFontFamily(uiLang: TafsirLanguage): string {
  if (uiLang === 'en') {
    return '"Noto Serif", Georgia, serif';
  }
  if (uiLang === 'ar') {
    return '"qpc-nastaleeq", "Amiri", "Noto Serif", "Traditional Arabic", "Noto Naskh Arabic", serif';
  }
  if (uiLang === 'zh') {
    return '"Noto Serif SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", serif';
  }
  return '"Noto Serif Bengali", Georgia, serif';
}

const AMIRI_FALLBACK_FONT_FAMILY =
  '"Amiri", "Traditional Arabic", "Noto Naskh Arabic", "Geeza Pro", serif';

function measureArabicUiTextOnCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: string,
  sizePx: number,
  uiFontFamily: string
): number {
  const mainFont = `${weight} ${sizePx}px ${uiFontFamily}`;
  if (!QPC_UI_PUNCT_HAS_RE.test(text) || /[A-Za-z0-9]/.test(text)) {
    ctx.font = mainFont;
    return ctx.measureText(text).width;
  }
  const amiriFont = `${weight} ${sizePx}px ${AMIRI_FALLBACK_FONT_FAMILY}`;
  const parts = text.split(QPC_UI_PUNCT_SPLIT_RE).filter(Boolean);
  let totalW = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    ctx.font = QPC_UI_PUNCT_TEST_RE.test(part) ? amiriFont : mainFont;
    totalW += ctx.measureText(part).width;
  }
  return totalW;
}

function drawArabicUiTextOnCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  yBaseline: number,
  weight: string,
  sizePx: number,
  uiFontFamily: string,
  align: 'center' | 'right' | 'left',
  maxWidth?: number
): void {
  const mainFont = `${weight} ${sizePx}px ${uiFontFamily}`;
  if (!QPC_UI_PUNCT_HAS_RE.test(text) || /[A-Za-z0-9]/.test(text)) {
    ctx.font = mainFont;
    ctx.textAlign = align;
    if (typeof maxWidth === 'number') {
      ctx.fillText(text, x, yBaseline, maxWidth);
    } else {
      ctx.fillText(text, x, yBaseline);
    }
    return;
  }

  const amiriFont = `${weight} ${sizePx}px ${AMIRI_FALLBACK_FONT_FAMILY}`;
  const parts = text.split(QPC_UI_PUNCT_SPLIT_RE).filter(Boolean);
  const segs = parts.map((part) => {
    const font = QPC_UI_PUNCT_TEST_RE.test(part) ? amiriFont : mainFont;
    ctx.font = font;
    return { text: part, font, width: ctx.measureText(part).width };
  });
  const totalW = segs.reduce((sum, s) => sum + s.width, 0);
  const compress =
    typeof maxWidth === 'number' && maxWidth > 0 && totalW > maxWidth
      ? maxWidth / totalW
      : 1;

  let cursorX =
    align === 'center'
      ? x + (totalW * compress) / 2
      : align === 'right'
        ? x
        : x + totalW * compress;

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    ctx.font = seg.font;
    const drawW = seg.width * compress;
    if (compress < 1) {
      ctx.fillText(seg.text, cursorX, yBaseline, Math.max(1, drawW));
    } else {
      ctx.fillText(seg.text, cursorX, yBaseline);
    }
    cursorX -= drawW;
  }
  ctx.restore();
}

function getPdfBookCopy(uiLang: TafsirLanguage) {
  const appCopy = getAppCopy(uiLang);
  if (uiLang === 'en') {
    return {
      brandTitle: appCopy.brandFull,
      coverTopSubtitle: 'May be read anytime, even without Wudu',
      coverMainTitle: appCopy.brandFull,
      coverBottomSubtitle: 'تَدَبُّر اَلْقُرْاٰنُ · The Noble Quran',
      tocRunningTitle: 'Table of Contents',
      tocHeading: 'Table of Contents (114 Surahs)',
      backQuoteLines: [
        'Allah did not reveal the Noble Quran merely for recitation,',
        'but so that people may deeply reflect upon its verses',
        'and reform their lives by its timeless guidance.',
      ],
      backGiftPrompt: 'Scan the QR Code to gift this book',
      surahLabel: (s: MergedSurah) => `Surah ${s.id}`,
      surahName: (s: MergedSurah) => getLocalizedSurahName(s, 'en'),
      surahHeaderTitle: (s: MergedSurah) =>
        `Surah ${getLocalizedSurahName(s, 'en')} · ${getLocalizedRevelationType(s.revelationType, 'en')}`,
      surahMetaLeft: (s: MergedSurah) =>
        `Meaning: ${getLocalizedSurahMeaning(s, 'en')} · `,
      surahMetaRight: (s: MergedSurah) =>
        `${getLocalizedRevelationType(s.revelationType, 'en')} · ${s.ayahCount} Ayahs`,
      serialLabel: (s: MergedSurah) => `${s.id}.`,
      pageNumberLabel: (n: number) => String(n),
    };
  }
  if (uiLang === 'ar') {
    return {
      brandTitle: appCopy.brandFull,
      coverTopSubtitle: 'متاح للقراءة والتدبّر في كل وقت',
      coverMainTitle: appCopy.brandFull,
      coverBottomSubtitle: 'Tadabbur Al-Quran · المصحف الشريف',
      tocRunningTitle: 'الفهرس',
      tocHeading: 'فهرس السور (١١٤ سورة)',
      backQuoteLines: [
        'لم يُنزل الله القرآن الكريم لمجرّد التلاوة فحسب،',
        'بل ليتدبّر الناس آياته بعمقٍ وتفكّر،',
        'وليُصلحوا به حياتهم ويهتدوا بنوره.',
      ],
      backGiftPrompt: 'امسح رمز QR لإهداء هذا المصحف',
      surahLabel: (s: MergedSurah) =>
        `سورة ${formatDigitsByLang(s.id, 'ar')}`,
      surahName: (s: MergedSurah) => getLocalizedSurahName(s, 'ar'),
      surahHeaderTitle: (s: MergedSurah) =>
        `سورة ${getLocalizedSurahName(s, 'ar')} · ${getLocalizedRevelationType(s.revelationType, 'ar')}`,
      surahMetaLeft: (s: MergedSurah) =>
        `المعنى: ${getLocalizedSurahMeaning(s, 'ar')} · `,
      surahMetaRight: (s: MergedSurah) =>
        `${getLocalizedRevelationType(s.revelationType, 'ar')} · ${formatDigitsByLang(s.ayahCount, 'ar')} آية`,
      serialLabel: (s: MergedSurah) => `${formatDigitsByLang(s.id, 'ar')}.`,
      pageNumberLabel: (n: number) => formatDigitsByLang(n, 'ar'),
    };
  }
  if (uiLang === 'zh') {
    return {
      brandTitle: appCopy.brandFull,
      coverTopSubtitle: '随时随地皆可恭敬诵读与参悟',
      coverMainTitle: appCopy.brandFull,
      coverBottomSubtitle: 'تَدَبُّر اَلْقُرْاٰنُ · 尊贵古兰经',
      tocRunningTitle: '目录',
      tocHeading: `全经目录（${formatDigitsByLang(114, 'zh')} 章）`,
      backQuoteLines: [
        '真主降示《古兰经》，不仅是为了让人诵读而已，',
        '更是为了让人深入参悟其中的经文与哲理，',
        '并依此端正自身言行、追随光明正道。',
      ],
      backGiftPrompt: '扫描二维码赠阅此书',
      surahLabel: (s: MergedSurah) => `第 ${formatDigitsByLang(s.id, 'zh')} 章`,
      surahName: (s: MergedSurah) => getLocalizedSurahName(s, 'zh'),
      surahHeaderTitle: (s: MergedSurah) =>
        `${getLocalizedSurahName(s, 'zh')} · ${getLocalizedRevelationType(s.revelationType, 'zh')}`,
      surahMetaLeft: (s: MergedSurah) =>
        `章义：${getLocalizedSurahMeaning(s, 'zh')} · `,
      surahMetaRight: (s: MergedSurah) =>
        `${getLocalizedRevelationType(s.revelationType, 'zh')} · ${formatDigitsByLang(s.ayahCount, 'zh')} 节经文`,
      serialLabel: (s: MergedSurah) => `${formatDigitsByLang(s.id, 'zh')}.`,
      pageNumberLabel: (n: number) => formatDigitsByLang(n, 'zh'),
    };
  }
  return {
    brandTitle: 'তাদাব্বুর কুরআনুল কারীম',
    coverTopSubtitle: 'অজু ছাড়াই যে কোন সময় পড়া যায়',
    coverMainTitle: 'তাদাব্বুর কুরআনুল কারীম',
    coverBottomSubtitle: 'تَدَبُّر اَلْقُرْاٰنُ · Tadabbur Al Quran',
    tocRunningTitle: 'সূচিপত্র',
    tocHeading: 'সূচিপত্র (১১৪টি সূরা)',
    backQuoteLines: [
      'আল্লাহ কুরআনকে শুধুমাত্র তেলাওয়াতের জন্য প্রেরণ করেননি।',
      'কুরআন নিয়ে মানুষ গভীরভাবে চিন্তা গবেষণা করবে এবং',
      'সেই অনুযায়ী নিজেদের জীবন সংশোধন করবে।',
    ],
    backGiftPrompt: 'এই বইটি উপহার দিতে QR Code স্ক্যান করুন',
    surahLabel: (s: MergedSurah) => `সূরা ${s.serialBn}`,
    surahName: (s: MergedSurah) => s.name,
    surahHeaderTitle: (s: MergedSurah) =>
      `সূরা ${s.name} · ${s.revelationType}`,
    surahMetaLeft: (s: MergedSurah) => `নামের অর্থ: ${s.nameMeaning} · `,
    surahMetaRight: (s: MergedSurah) =>
      `${s.revelationType} · ${s.ayahCountBn}টি আয়াত`,
    serialLabel: (s: MergedSurah) => `${s.serialBn}.`,
    pageNumberLabel: (n: number) => toBengaliDigits(n),
  };
}

function drawRunningHeaderFooter(
  ctx: CanvasRenderingContext2D,
  pageW: number,
  pageH: number,
  marginX: number,
  marginTop: number,
  marginBottom: number,
  pageNumber: number,
  rightTitle: string,
  revelationType: string | null,
  showFooter = true,
  uiLang: TafsirLanguage = 'bn'
) {
  const rightEdge = pageW - marginX;
  const contentW = rightEdge - marginX;
  const headerBaseline = marginTop + 13;
  const fontFamily = getPdfUiFontFamily(uiLang);
  const bookCopy = getPdfBookCopy(uiLang);
  const isAr = uiLang === 'ar';
  const brandFont = `${isAr ? '400 14px' : '700 10.5px'} ${fontFamily}`;
  const secondaryFont = `${isAr ? '400 13px' : '500 10px'} ${fontFamily}`;

  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'alphabetic';

  if (isAr) {
    ctx.direction = 'rtl';
    ctx.font = brandFont;
    ctx.textAlign = 'right';
    ctx.fillText(bookCopy.brandTitle, rightEdge, headerBaseline);
    const brandW = ctx.measureText(bookCopy.brandTitle).width;

    ctx.font = secondaryFont;
    const iconSize = revelationType ? 10 : 0;
    const iconSpace = revelationType ? iconSize + 5 : 0;
    const maxSecondaryW = Math.max(80, contentW - brandW - iconSpace - 14);
    const fittedSecondary = fitTextWithEllipsis(ctx, rightTitle, maxSecondaryW);
    const secondaryW = ctx.measureText(fittedSecondary).width;

    ctx.textAlign = 'left';
    ctx.fillText(fittedSecondary, marginX, headerBaseline);
    if (revelationType) {
      const iconX = marginX + secondaryW + 5;
      drawRevelationIcon(ctx, revelationType, iconX, headerBaseline - 9, iconSize);
    }
  } else {
    ctx.direction = 'ltr';
    ctx.font = brandFont;
    ctx.textAlign = 'left';
    ctx.fillText(bookCopy.brandTitle, marginX, headerBaseline);
    const brandW = ctx.measureText(bookCopy.brandTitle).width;

    ctx.font = secondaryFont;
    const iconSize = revelationType ? 10 : 0;
    const iconSpace = revelationType ? iconSize + 5 : 0;
    const maxRightW = Math.max(80, contentW - brandW - iconSpace - 14);
    const fittedRight = fitTextWithEllipsis(ctx, rightTitle, maxRightW);
    const rightTextW = ctx.measureText(fittedRight).width;

    if (revelationType) {
      const iconX = rightEdge - rightTextW - iconSize - 5;
      drawRevelationIcon(ctx, revelationType, iconX, headerBaseline - 9, iconSize);
    }
    ctx.textAlign = 'right';
    ctx.fillText(fittedRight, rightEdge, headerBaseline);
  }
  ctx.restore();

  // Header divider rule
  ctx.strokeStyle = '#bbbbbb';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(marginX, marginTop + 21);
  ctx.lineTo(rightEdge, marginTop + 21);
  ctx.stroke();

  if (!showFooter) return;

  // Footer divider rule & centered page number
  const footerRuleY = pageH - marginBottom - 19;
  ctx.strokeStyle = '#d4d4d4';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(marginX, footerRuleY);
  ctx.lineTo(rightEdge, footerRuleY);
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.font = `${isAr ? '400 13.5px' : '600 10.5px'} ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(
    bookCopy.pageNumberLabel(pageNumber),
    pageW / 2,
    pageH - marginBottom - 4
  );
  ctx.restore();
}

const NON_LEFT_JOINING_ARABIC = new Set([
  'ا',
  'أ',
  'إ',
  'آ',
  'ٱ',
  'د',
  'ذ',
  'ر',
  'ز',
  'و',
  'ؤ',
  'ى',
  'ة',
  'ء',
  'ۥ',
  'ۦ',
]);
const ARABIC_COMBINING_RE =
  /[\u064B-\u0656\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7-\u06E9\u06EC]/;

function getLastBaseChar(str: string): string {
  for (let i = str.length - 1; i >= 0; i--) {
    if (!ARABIC_COMBINING_RE.test(str[i])) return str[i];
  }
  return '';
}

function getFirstBaseChar(str: string): string {
  for (let i = 0; i < str.length; i++) {
    if (!ARABIC_COMBINING_RE.test(str[i])) return str[i];
  }
  return '';
}

function drawTajweedArabicWordOnCanvas(
  ctx: CanvasRenderingContext2D,
  word: string,
  wordWidth: number,
  tajweedSegments: TajweedSegment[] | undefined,
  rightEdgeX: number,
  yBaseline: number,
  arabicSizePx: number
) {
  if (!tajweedSegments || tajweedSegments.length === 0) {
    ctx.fillStyle = '#000000';
    ctx.fillText(word, rightEdgeX, yBaseline);
    return;
  }

  const firstRule = tajweedSegments[0].rule;
  const allSameRule = tajweedSegments.every((s) => s.rule === firstRule);
  if (allSameRule || tajweedSegments.length === 1) {
    ctx.fillStyle = getTajweedRuleColor(firstRule, 'paper') ?? '#000000';
    ctx.fillText(word, rightEdgeX, yBaseline);
    return;
  }

  // Compute split offsets from the right edge while preserving cursive joining across segments
  const splitOffsetsFromRight: number[] = [0];
  let rightAcc = '';
  for (let s = 0; s < tajweedSegments.length - 1; s++) {
    rightAcc += tajweedSegments[s].text;
    let leftAcc = '';
    for (let k = s + 1; k < tajweedSegments.length; k++) {
      leftAcc += tajweedSegments[k].text;
    }

    const lastRightBase = getLastBaseChar(rightAcc);
    const firstLeftBase = getFirstBaseChar(leftAcc);
    const joinsAcross =
      Boolean(lastRightBase) &&
      Boolean(firstLeftBase) &&
      firstLeftBase !== 'ء' &&
      !NON_LEFT_JOINING_ARABIC.has(lastRightBase);

    const wRight = ctx.measureText(
      joinsAcross ? `${rightAcc}\u200D` : rightAcc
    ).width;
    const wLeft = ctx.measureText(
      joinsAcross ? `\u200D${leftAcc}` : leftAcc
    ).width;
    const sum = wRight + wLeft;
    const offset = sum > 0 ? wordWidth * (wRight / sum) : 0;
    const prevOffset = splitOffsetsFromRight[splitOffsetsFromRight.length - 1];
    splitOffsetsFromRight.push(Math.max(prevOffset, Math.min(wordWidth, offset)));
  }
  splitOffsetsFromRight.push(wordWidth);

  const clipPadX = Math.max(4, arabicSizePx * 0.28);
  const clipTop = yBaseline - arabicSizePx * 1.45;
  const clipHeight = arabicSizePx * 2.2;

  for (let s = 0; s < tajweedSegments.length; s++) {
    const seg = tajweedSegments[s];
    const startFromRight = splitOffsetsFromRight[s];
    const endFromRight = splitOffsetsFromRight[s + 1];
    const clipRight =
      s === 0 ? rightEdgeX + clipPadX : rightEdgeX - startFromRight;
    const clipLeft =
      s === tajweedSegments.length - 1
        ? rightEdgeX - wordWidth - clipPadX
        : rightEdgeX - endFromRight;
    const clipWidth = clipRight - clipLeft;
    if (clipWidth <= 0) continue;

    ctx.save();
    ctx.beginPath();
    ctx.rect(clipLeft, clipTop, clipWidth, clipHeight);
    ctx.clip();
    ctx.fillStyle = getTajweedRuleColor(seg.rule, 'paper') ?? '#000000';
    ctx.fillText(word, rightEdgeX, yBaseline);
    ctx.restore();
  }
}

function drawBismillahOnCanvas(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  yBaseline: number,
  arabicSizePx: number,
  tajweedTokens?: TajweedWordToken[],
  arabicFontId: ArabicFontId = DEFAULT_ARABIC_FONT_ID,
  qcfWords?: QcfBismillahGlyph[]
) {
  const bismillahText = 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ';
  const bisSize = arabicSizePx + 1.5;
  const arFontCssName = getArabicPdfFontCssName(arabicFontId);
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textBaseline = 'alphabetic';

  if (qcfWords && qcfWords.length > 0) {
    const wordWidths = qcfWords.map((w) => {
      ctx.font = `400 ${bisSize}px "${getQcfPdfFontFamily(w.page, w.tajweed)}", "madina-mushaf", "Amiri", serif`;
      return ctx.measureText(w.code).width;
    });
    const spaceW = Math.max(4, bisSize * 0.24);
    const totalW =
      wordWidths.reduce((a, b) => a + b, 0) +
      Math.max(0, qcfWords.length - 1) * spaceW;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#000000';
    let cursorX = centerX + totalW / 2;
    for (let i = 0; i < qcfWords.length; i++) {
      const w = qcfWords[i];
      ctx.font = `400 ${bisSize}px "${getQcfPdfFontFamily(w.page, w.tajweed)}", "madina-mushaf", "Amiri", serif`;
      ctx.fillText(w.code, cursorX, yBaseline);
      cursorX -= wordWidths[i] + spaceW;
    }
    ctx.restore();
    return;
  }

  ctx.font = `400 ${bisSize}px "${arFontCssName}", "Amiri", serif`;

  if (!tajweedTokens || tajweedTokens.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000000';
    ctx.fillText(bismillahText, centerX, yBaseline);
    ctx.restore();
    return;
  }

  const totalW = ctx.measureText(bismillahText).width;
  const spaceW = ctx.measureText(' ').width || bisSize * 0.26;
  const wordWidths = tajweedTokens.map((t) => ctx.measureText(t.text).width);
  const sumWordsW =
    wordWidths.reduce((a, b) => a + b, 0) +
    Math.max(0, tajweedTokens.length - 1) * spaceW;
  const effectiveSpaceW =
    tajweedTokens.length > 1 && totalW > sumWordsW
      ? (totalW - wordWidths.reduce((a, b) => a + b, 0)) /
        (tajweedTokens.length - 1)
      : spaceW;

  ctx.textAlign = 'right';
  let cursorX = centerX + totalW / 2;
  for (let i = 0; i < tajweedTokens.length; i++) {
    const tok = tajweedTokens[i];
    const w = wordWidths[i];
    drawTajweedArabicWordOnCanvas(
      ctx,
      tok.text,
      w,
      tok.segments,
      cursorX,
      yBaseline,
      bisSize
    );
    cursorX -= w + effectiveSpaceW;
  }
  ctx.restore();
}

function drawArabicLineOnCanvas(
  ctx: CanvasRenderingContext2D,
  line: WrappedArabicLine,
  rightEdgeX: number,
  yBaseline: number,
  contentW: number,
  defaultArabicSizePx: number,
  arabicFontId: ArabicFontId = DEFAULT_ARABIC_FONT_ID
) {
  const segs = line.segments;
  if (segs.length === 0) return;

  const arabicSizePx = line.fontSizePx ?? defaultArabicSizePx;
  const arFontCssName = getArabicPdfFontCssName(arabicFontId);
  const arabicFont = `400 ${arabicSizePx}px "${arFontCssName}", "Amiri", serif`;
  const badgeFontFamily = `"Amiri", "Traditional Arabic", "Noto Naskh Arabic", "Geeza Pro", serif`;
  const segGap = Math.max(3.5, arabicSizePx * 0.25);
  const badgeD = arabicSizePx * 0.96;

  let gapCount = 0;
  for (let i = 1; i < segs.length; i++) {
    if (!segs[i].flushWithPrev) gapCount++;
  }

  let gap = segGap;
  if (!line.isLastLine && gapCount > 0) {
    let segsTotalW = 0;
    for (let i = 0; i < segs.length; i++) {
      segsTotalW += segs[i].width;
    }
    const computed = (contentW - segsTotalW) / gapCount;
    if (computed > 0) {
      gap = Math.max(segGap * 0.85, Math.min(arabicSizePx * 1.45, computed));
    }
  }

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#000000';

  let cursorX = rightEdgeX;
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    const nextFlush = Boolean(segs[i + 1]?.flushWithPrev);
    const stepGap = nextFlush ? 0 : gap;

    if (seg.kind === 'text') {
      if (seg.qcfPage) {
        const qcfFamily = getQcfPdfFontFamily(
          seg.qcfPage,
          Boolean(seg.qcfTajweed)
        );
        ctx.font = `400 ${arabicSizePx}px "${qcfFamily}", "madina-mushaf", "Amiri", serif`;
        ctx.fillStyle = '#000000';
        ctx.fillText(seg.text, cursorX, yBaseline);
      } else {
        ctx.font = arabicFont;
        drawTajweedArabicWordOnCanvas(
          ctx,
          seg.text,
          seg.width,
          seg.tajweedSegments,
          cursorX,
          yBaseline,
          arabicSizePx
        );
      }
      ctx.fillStyle = '#000000';
      cursorX -= seg.width + stepGap;
    } else if (seg.kind === 'amiri') {
      ctx.font = `${seg.bold ? '600' : '400'} ${arabicSizePx}px ${badgeFontFamily}`;
      ctx.fillText(seg.text, cursorX, yBaseline);
      cursorX -= seg.width + stepGap;
    } else {
      const cx = cursorX - seg.width / 2;
      const cy = yBaseline - arabicSizePx * 0.24;
      const r = badgeD / 2;
      ctx.save();
      ctx.fillStyle = '#F4F4F5';
      ctx.strokeStyle = '#D4D4D8';
      ctx.lineWidth = 1;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.08)';
      ctx.shadowBlur = 2.5;
      ctx.shadowOffsetY = 1;
      ctx.beginPath();
      if (seg.width <= badgeD * 1.06) {
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      } else {
        const left = cursorX - seg.width;
        const top = cy - r;
        ctx.roundRect(left, top, seg.width, badgeD, r);
      }
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.stroke();
      ctx.restore();

      const scale = seg.label.length >= 3 ? 0.50 : 0.60;
      const badgeFontPx = Math.round(arabicSizePx * scale * 10) / 10;
      ctx.save();
      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = `400 ${badgeFontPx}px ${badgeFontFamily}`;
      ctx.fillStyle = '#141210';
      const tm = ctx.measureText(seg.label);
      const yOffset =
        typeof tm.actualBoundingBoxAscent === 'number' &&
        typeof tm.actualBoundingBoxDescent === 'number'
          ? (tm.actualBoundingBoxAscent - tm.actualBoundingBoxDescent) / 2
          : badgeFontPx * 0.25;
      ctx.fillText(seg.label, cx, cy + yOffset);
      ctx.restore();

      cursorX -= seg.width + stepGap;
    }
  }

  ctx.restore();
}

function drawLineOnCanvas(
  ctx: CanvasRenderingContext2D,
  line: WrappedLine,
  xStart: number,
  yBaseline: number,
  contentW: number,
  bodySizePx: number
) {
  const tokens = line.tokens;
  if (tokens.length === 0) return;

  const isEn = line.lang === 'en';
  const isZh = line.lang === 'zh';
  const sizePx = isEn
    ? getEnglishBodySizePx(bodySizePx)
    : isZh
      ? getChineseBodySizePx(bodySizePx)
      : bodySizePx;
  const fontFamily = isEn
    ? '"Noto Serif", Georgia, serif'
    : isZh
      ? '"Noto Serif SC", "PingFang SC", "Microsoft YaHei", serif'
      : '"Noto Serif Bengali", Georgia, serif';
  const regularFont = `400 ${sizePx}px ${fontFamily}`;
  const boldFont = `700 ${sizePx}px ${fontFamily}`;

  ctx.font = regularFont;
  const normalSpace = ctx.measureText(' ').width || sizePx * 0.28;

  ctx.fillStyle = '#000000';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  if (isZh) {
    let wordsTotalW = 0;
    let baseSpacesW = 0;
    for (let i = 0; i < tokens.length; i++) {
      wordsTotalW += tokens[i].width;
      if (i > 0 && tokens[i].spaceBefore) {
        baseSpacesW += normalSpace;
      }
    }
    let extraTracking = 0;
    if (!line.isLastLine && tokens.length > 1) {
      const leftover = contentW - wordsTotalW - baseSpacesW;
      if (leftover > 0) {
        extraTracking = Math.min(sizePx * 0.25, leftover / (tokens.length - 1));
      }
    }

    let x = xStart;
    for (let i = 0; i < tokens.length; i++) {
      if (i > 0) {
        x += (tokens[i].spaceBefore ? normalSpace : 0) + extraTracking;
      }
      const tok = tokens[i];
      ctx.font = tok.bold ? boldFont : regularFont;
      ctx.fillText(tok.text, x, yBaseline);
      x += tok.width;
    }
    return;
  }

  let gap = normalSpace;
  if (!line.isLastLine && tokens.length > 1) {
    let wordsTotalW = 0;
    for (let i = 0; i < tokens.length; i++) {
      wordsTotalW += tokens[i].width;
    }
    const extra = contentW - wordsTotalW;
    const computed = extra / (tokens.length - 1);
    if (computed > 0) {
      gap = Math.min(normalSpace * 3.2, computed);
    }
  }

  let x = xStart;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    ctx.font = tok.bold ? boldFont : regularFont;
    ctx.fillText(tok.text, x, yBaseline);
    x += tok.width + gap;
  }
}

const BACK_COVER_QR_URL = 'https://wa.me/GoAbdullah';

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function renderPdfPageToCanvas(
  ctx: CanvasRenderingContext2D,
  page: BookPdfPage,
  spec: PdfSizeSpec,
  _layout: ReadingLayout,
  arabicFont: ArabicFontId = DEFAULT_ARABIC_FONT_ID,
  uiLang: TafsirLanguage = 'bn'
) {
  const pageW = spec.widthMm * MM_TO_PX;
  const pageH = spec.heightMm * MM_TO_PX;
  const marginX = spec.marginXMm * MM_TO_PX;
  const marginTop = spec.marginTopMm * MM_TO_PX;
  const marginBottom = spec.marginBottomMm * MM_TO_PX;
  const contentW = pageW - marginX * 2;
  const contentTop = marginTop + 30;
  const scale = spec.dpi / 96;
  const uiFontFamily = getPdfUiFontFamily(uiLang);
  const bookCopy = getPdfBookCopy(uiLang);
  const isAr = uiLang === 'ar';
  const medWeight = isAr ? '400' : '500';
  const semiWeight = isAr ? '400' : '600';
  const boldWeight = isAr ? '400' : '700';

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, pageW, pageH);

  if (page.kind === 'cover') {
    const centerX = pageW / 2;
    const frameTop = marginTop + 6;
    const frameBottom = pageH - marginBottom - 6;
    const frameH = frameBottom - frameTop;
    const centerY = frameTop + frameH * 0.49;
    const topInset = Math.round(frameH * 0.145);
    const bottomInset = Math.round(frameH * 0.135);

    const outerR = spec.id === 'A5' ? 14 : spec.id === 'B5' ? 16 : 18;
    const innerR = outerR - 4;

    // Gentle rounded double editorial border on cover (no header, no page number)
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.4;
    traceRoundedRect(ctx, marginX + 6, frameTop, contentW - 12, frameH, outerR);
    ctx.stroke();

    ctx.strokeStyle = '#555555';
    ctx.lineWidth = 0.5;
    traceRoundedRect(
      ctx,
      marginX + 11,
      frameTop + 5,
      contentW - 22,
      frameH - 10,
      innerR
    );
    ctx.stroke();

    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (isAr) ctx.direction = 'rtl';

    // Top line inside cover (spaced comfortably below top border)
    const baseSubSize = spec.id === 'A5' ? 15 : spec.id === 'B5' ? 16.5 : 18;
    const subSize = isAr ? baseSubSize + 5 : baseSubSize;
    ctx.font = `${medWeight} ${subSize}px ${uiFontFamily}`;
    ctx.fillText(
      bookCopy.coverTopSubtitle,
      centerX,
      frameTop + topInset,
      contentW - 48
    );

    // Main title in center on ONE single line
    const baseTitleSize = spec.id === 'A5' ? 25 : spec.id === 'B5' ? 29 : 33;
    const titleSize = isAr ? baseTitleSize + 9 : baseTitleSize;
    ctx.font = `${boldWeight} ${titleSize}px ${uiFontFamily}`;
    ctx.fillText(
      bookCopy.coverMainTitle,
      centerX,
      centerY - 4,
      contentW - 44
    );

    // Decorative hairline with centered diamond ornament
    const lineY = centerY + 26;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(centerX - 85, lineY);
    ctx.lineTo(centerX - 11, lineY);
    ctx.moveTo(centerX + 11, lineY);
    ctx.lineTo(centerX + 85, lineY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(centerX, lineY - 4.5);
    ctx.lineTo(centerX + 4.5, lineY);
    ctx.lineTo(centerX, lineY + 4.5);
    ctx.lineTo(centerX - 4.5, lineY);
    ctx.closePath();
    ctx.fill();

    // Bottom line inside cover (lifted comfortably above bottom border)
    ctx.direction = 'ltr';
    ctx.font = `${isAr ? '400' : '500'} ${isAr ? baseSubSize + 1 : baseSubSize}px ${
      uiLang === 'bn'
        ? '"Noto Serif Bengali", Georgia, serif'
        : uiLang === 'zh'
          ? '"Noto Serif SC", "qpc-nastaleeq", "Amiri", Georgia, serif'
          : '"Noto Serif", "qpc-nastaleeq", "Amiri", Georgia, serif'
    }`;
    ctx.fillText(
      bookCopy.coverBottomSubtitle,
      centerX,
      frameBottom - bottomInset,
      contentW - 48
    );
    ctx.restore();
    return;
  }

  if (page.kind === 'back-cover') {
    const centerX = pageW / 2;
    const frameTop = marginTop + 6;
    const frameBottom = pageH - marginBottom - 6;
    const frameH = frameBottom - frameTop;
    const outerR = spec.id === 'A5' ? 14 : spec.id === 'B5' ? 16 : 18;
    const innerR = outerR - 4;

    // Gentle rounded double editorial border (no header, no page number)
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.4;
    traceRoundedRect(ctx, marginX + 6, frameTop, contentW - 12, frameH, outerR);
    ctx.stroke();

    ctx.strokeStyle = '#555555';
    ctx.lineWidth = 0.5;
    traceRoundedRect(
      ctx,
      marginX + 11,
      frameTop + 5,
      contentW - 22,
      frameH - 10,
      innerR
    );
    ctx.stroke();

    ctx.save();
    if (isAr) ctx.direction = 'rtl';

    // Top reflection quote strictly in 3 lines
    const baseQuoteSize = spec.id === 'A5' ? 14.5 : spec.id === 'B5' ? 17.5 : 19.5;
    let quoteSize = isAr ? baseQuoteSize + 5 : baseQuoteSize;
    const maxQuoteW = contentW - 44;
    const widestLineW = Math.max(
      ...bookCopy.backQuoteLines.map((l) =>
        isAr
          ? measureArabicUiTextOnCanvas(ctx, l, medWeight, quoteSize, uiFontFamily)
          : (() => {
              ctx.font = `${medWeight} ${quoteSize}px ${uiFontFamily}`;
              return ctx.measureText(l).width;
            })()
      )
    );
    if (widestLineW > maxQuoteW && widestLineW > 0) {
      quoteSize = Math.floor(quoteSize * (maxQuoteW / widestLineW) * 10) / 10;
    }
    ctx.font = `${medWeight} ${quoteSize}px ${uiFontFamily}`;
    const quoteLineH = Math.round(quoteSize * (isAr ? 1.9 : 1.75));
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    let qY = frameTop + Math.round(frameH * 0.17);
    for (let i = 0; i < bookCopy.backQuoteLines.length; i++) {
      if (isAr) {
        drawArabicUiTextOnCanvas(
          ctx,
          bookCopy.backQuoteLines[i],
          centerX,
          qY,
          medWeight,
          quoteSize,
          uiFontFamily,
          'center',
          maxQuoteW
        );
      } else {
        ctx.fillText(bookCopy.backQuoteLines[i], centerX, qY, maxQuoteW);
      }
      qY += quoteLineH;
    }

    // Subtle diamond hairline below quote
    const divY = qY + 14;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(centerX - 65, divY);
    ctx.lineTo(centerX - 10, divY);
    ctx.moveTo(centerX + 10, divY);
    ctx.lineTo(centerX + 65, divY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(centerX, divY - 4);
    ctx.lineTo(centerX + 4, divY);
    ctx.lineTo(centerX, divY + 4);
    ctx.lineTo(centerX - 4, divY);
    ctx.closePath();
    ctx.fill();

    // Bottom prompt + centered sample QR code
    const qrBoxSize = spec.id === 'A5' ? 90 : spec.id === 'B5' ? 102 : 116;
    const bottomPad = Math.round(frameH * 0.115);
    const qrTop = frameBottom - bottomPad - qrBoxSize;
    const qrLeft = centerX - qrBoxSize / 2;

    const baseGiftSize = spec.id === 'A5' ? 16 : spec.id === 'B5' ? 18 : 20;
    const giftSize = isAr ? baseGiftSize + 4 : baseGiftSize;
    ctx.fillStyle = '#000000';
    if (isAr) {
      drawArabicUiTextOnCanvas(
        ctx,
        bookCopy.backGiftPrompt,
        centerX,
        qrTop - 18,
        semiWeight,
        giftSize,
        uiFontFamily,
        'center',
        contentW - 44
      );
    } else {
      ctx.font = `${semiWeight} ${giftSize}px ${uiFontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText(bookCopy.backGiftPrompt, centerX, qrTop - 18, contentW - 44);
    }
    ctx.restore();

    // QR frame
    traceRoundedRect(ctx, qrLeft, qrTop, qrBoxSize, qrBoxSize, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    const matrix = generateQrMatrixV2(BACK_COVER_QR_URL);
    const n = matrix.length;
    const qrPad = Math.round(qrBoxSize * 0.085);
    const qrInner = qrBoxSize - qrPad * 2;
    const cell = qrInner / n;
    ctx.fillStyle = '#000000';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c]) {
          ctx.fillRect(
            qrLeft + qrPad + c * cell,
            qrTop + qrPad + r * cell,
            cell + 0.15,
            cell + 0.15
          );
        }
      }
    }
    return;
  }

  if (page.kind === 'toc') {
    drawRunningHeaderFooter(
      ctx,
      pageW,
      pageH,
      marginX,
      marginTop,
      marginBottom,
      page.pageNumber,
      bookCopy.tocRunningTitle,
      null,
      false,
      uiLang
    );

    const tocStyle = getTocTypography(spec);
    let y = contentTop + 4;
    if (page.isFirstTocPage) {
      ctx.save();
      if (isAr) ctx.direction = 'rtl';
      ctx.fillStyle = '#000000';
      ctx.font = `${boldWeight} ${isAr ? tocStyle.headingSize + 5 : tocStyle.headingSize}px ${uiFontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(
        bookCopy.tocHeading,
        pageW / 2,
        y + tocStyle.headingSize + (isAr ? 1 : 0)
      );
      ctx.restore();

      const ruleY = y + tocStyle.headingBlockH - 10;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(marginX, ruleY);
      ctx.lineTo(pageW - marginX, ruleY);
      ctx.stroke();
      y += tocStyle.headingBlockH;
    }

    const contentBottom = pageH - marginBottom - 8;
    const availTocH = Math.max(100, contentBottom - y - 4);
    const cols = spec.tocCols;
    const colGap = tocStyle.colGap;
    const colW = (contentW - colGap * (cols - 1)) / cols;
    const rowsPerCol = Math.max(1, Math.ceil(page.entries.length / cols));
    const rowH = Math.max(22, availTocH / rowsPerCol);
    const tocFontPx = isAr ? tocStyle.fontPx + 3 : tocStyle.fontPx;
    const tocRegFont = `${medWeight} ${tocFontPx}px ${uiFontFamily}`;
    const tocBoldFont = `${boldWeight} ${tocFontPx}px ${uiFontFamily}`;

    ctx.save();
    ctx.textBaseline = 'alphabetic';
    if (isAr) ctx.direction = 'rtl';

    for (let i = 0; i < page.entries.length; i++) {
      const entry = page.entries[i];
      const colIdx = Math.floor(i / rowsPerCol);
      const visualColIdx = isAr ? cols - 1 - colIdx : colIdx;
      const rowIdx = i % rowsPerCol;
      const xLeft = marginX + visualColIdx * (colW + colGap);
      const xRight = xLeft + colW;
      const rowY = y + rowIdx * rowH + rowH * 0.62;

      const pageNumText = bookCopy.pageNumberLabel(entry.startPage);
      const serialText = bookCopy.serialLabel(entry.surah);
      const locSurahName = bookCopy.surahName(entry.surah);
      const iconSize = tocStyle.iconSize;

      if (isAr) {
        // Right-to-left row: [Serial.] [Icon] [Surah Name] ...... [PageNum]
        ctx.font = tocBoldFont;
        const pageNumW = ctx.measureText(pageNumText).width;
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'left';
        ctx.fillText(pageNumText, xLeft, rowY);

        ctx.font = tocRegFont;
        const serialW = ctx.measureText(serialText).width;
        ctx.textAlign = 'right';
        ctx.fillText(serialText, xRight, rowY);

        const iconX = xRight - serialW - 5 - iconSize;
        drawRevelationIcon(
          ctx,
          entry.surah.revelationType,
          iconX,
          rowY - iconSize * 0.85,
          iconSize
        );

        const nameX = iconX - 6;
        const maxNameW = Math.max(40, nameX - (xLeft + pageNumW + 14));
        const nameText = fitTextWithEllipsis(ctx, locSurahName, maxNameW);
        const nameW = ctx.measureText(nameText).width;
        ctx.fillText(nameText, nameX, rowY);

        const dotStart = xLeft + pageNumW + 5;
        const dotEnd = nameX - nameW - 5;
        if (dotEnd > dotStart + 6) {
          ctx.save();
          ctx.strokeStyle = '#999999';
          ctx.lineWidth = 0.8;
          ctx.setLineDash([1.5, 3]);
          ctx.beginPath();
          ctx.moveTo(dotStart, rowY - 1);
          ctx.lineTo(dotEnd, rowY - 1);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // Left-to-right row: [Serial.] [Icon] [Surah Name] ...... [PageNum]
        ctx.font = tocBoldFont;
        const rightW = ctx.measureText(pageNumText).width;
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'right';
        ctx.fillText(pageNumText, xRight, rowY);

        ctx.font = tocRegFont;
        const serialW = ctx.measureText(serialText).width;
        ctx.textAlign = 'left';
        ctx.fillText(serialText, xLeft, rowY);

        const iconX = xLeft + serialW + 5;
        drawRevelationIcon(
          ctx,
          entry.surah.revelationType,
          iconX,
          rowY - iconSize * 0.85,
          iconSize
        );

        const nameX = iconX + iconSize + 6;
        const maxNameW = Math.max(40, xRight - rightW - 14 - nameX);
        const nameText = fitTextWithEllipsis(ctx, locSurahName, maxNameW);
        const nameW = ctx.measureText(nameText).width;
        ctx.fillText(nameText, nameX, rowY);

        const dotStart = nameX + nameW + 5;
        const dotEnd = xRight - rightW - 5;
        if (dotEnd > dotStart + 6) {
          ctx.save();
          ctx.strokeStyle = '#999999';
          ctx.lineWidth = 0.8;
          ctx.setLineDash([1.5, 3]);
          ctx.beginPath();
          ctx.moveTo(dotStart, rowY - 1);
          ctx.lineTo(dotEnd, rowY - 1);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();
    return;
  }

  // Surah page
  const rs = page.runningSurah;
  drawRunningHeaderFooter(
    ctx,
    pageW,
    pageH,
    marginX,
    marginTop,
    marginBottom,
    page.pageNumber,
    bookCopy.surahHeaderTitle(rs),
    rs.revelationType,
    true,
    uiLang
  );

  for (let i = 0; i < page.blocks.length; i++) {
    const block = page.blocks[i];
    if (block.kind === 'surah-plate') {
      const s = block.surah;
      const cx = pageW / 2;
      const topY = block.y;
      const h = block.height;

      // Top & bottom plate rules
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(marginX, topY + 2);
      ctx.lineTo(pageW - marginX, topY + 2);
      ctx.moveTo(marginX, topY + h - 4);
      ctx.lineTo(pageW - marginX, topY + h - 4);
      ctx.stroke();

      ctx.save();
      if (isAr) ctx.direction = 'rtl';
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';

      ctx.font = `${boldWeight} ${isAr ? 15 : 11}px ${uiFontFamily}`;
      ctx.fillText(bookCopy.surahLabel(s), cx, topY + (isAr ? 20 : 19));

      ctx.font = `${boldWeight} ${isAr ? 29 : 22}px ${uiFontFamily}`;
      ctx.fillText(bookCopy.surahName(s), cx, topY + (isAr ? 48 : 47), contentW - 24);

      const metaLeft = bookCopy.surahMetaLeft(s);
      const metaRight = bookCopy.surahMetaRight(s);
      ctx.font = `${medWeight} ${isAr ? 14.5 : 11}px ${uiFontFamily}`;
      const wLeft = ctx.measureText(metaLeft).width;
      const wRight = ctx.measureText(metaRight).width;
      const iconW = 11;
      const iconGap = 3;
      const totalMetaW = wLeft + iconW + iconGap + wRight;
      const metaY = topY + (isAr ? 71 : 69);

      if (isAr) {
        const metaEndX = cx + totalMetaW / 2;
        ctx.textAlign = 'right';
        ctx.fillText(metaLeft, metaEndX, metaY);
        drawRevelationIcon(
          ctx,
          s.revelationType,
          metaEndX - wLeft - iconW,
          metaY - 9.5,
          iconW
        );
        ctx.fillText(metaRight, metaEndX - wLeft - iconW - iconGap, metaY);
      } else {
        const metaStartX = cx - totalMetaW / 2;
        ctx.textAlign = 'left';
        ctx.fillText(metaLeft, metaStartX, metaY);
        drawRevelationIcon(
          ctx,
          s.revelationType,
          metaStartX + wLeft,
          metaY - 9.5,
          iconW
        );
        ctx.fillText(metaRight, metaStartX + wLeft + iconW + iconGap, metaY);
      }
      ctx.restore();
    } else if (block.kind === 'bismillah') {
      drawBismillahOnCanvas(
        ctx,
        pageW / 2,
        block.y + spec.arabicSizePx,
        spec.arabicSizePx,
        block.tajweedTokens,
        arabicFont,
        block.qcfWords
      );
    } else if (block.kind === 'arabic-line') {
      const lineFontPx = block.line.fontSizePx ?? spec.arabicSizePx;
      drawArabicLineOnCanvas(
        ctx,
        block.line,
        pageW - marginX,
        block.y + lineFontPx,
        contentW,
        spec.arabicSizePx,
        arabicFont
      );
    } else if (block.kind === 'line') {
      const lineFontPx =
        block.line.lang === 'en'
          ? getEnglishBodySizePx(spec.bodySizePx)
          : block.line.lang === 'zh'
            ? getChineseBodySizePx(spec.bodySizePx)
            : spec.bodySizePx;
      drawLineOnCanvas(
        ctx,
        block.line,
        marginX,
        block.y + lineFontPx,
        contentW,
        spec.bodySizePx
      );
    } else if (block.kind === 'verse-rule') {
      ctx.strokeStyle = '#e2e2e2';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(marginX, block.y);
      ctx.lineTo(pageW - marginX, block.y);
      ctx.stroke();
    } else if (block.kind === 'translation-rule') {
      ctx.save();
      ctx.strokeStyle = '#d4d4d4';
      ctx.lineWidth = 0.7;
      ctx.setLineDash([3.5, 3]);
      ctx.beginPath();
      ctx.moveTo(marginX, block.y);
      ctx.lineTo(pageW - marginX, block.y);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('ক্যানভাস থেকে ইমেজ তৈরি করা যায়নি।'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      quality
    );
  });
}

function readJpegInfo(
  bytes: Uint8Array,
  fallbackWidth: number,
  fallbackHeight: number
): {
  width: number;
  height: number;
  colorSpace: '/DeviceGray' | '/DeviceRGB' | '/DeviceCMYK';
} {
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = bytes[offset + 1];
      if (marker === 0xff) {
        offset++;
        continue;
      }
      if (
        marker === 0x00 ||
        marker === 0x01 ||
        (marker >= 0xd0 && marker <= 0xd9)
      ) {
        offset += 2;
        continue;
      }
      const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
      const isSof =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc;
      if (isSof && offset + 9 < bytes.length) {
        const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
        const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
        const comps = bytes[offset + 9];
        const colorSpace =
          comps === 1
            ? '/DeviceGray'
            : comps === 4
              ? '/DeviceCMYK'
              : '/DeviceRGB';
        return { width, height, colorSpace };
      }
      if (segLen < 2) break;
      offset += 2 + segLen;
    }
  }
  return {
    width: fallbackWidth,
    height: fallbackHeight,
    colorSpace: '/DeviceRGB',
  };
}

export async function generateAndDownloadBookPdf(
  surahs: MergedSurah[],
  pageSize: PdfPageSize,
  layout: ReadingLayout,
  onProgress?: (current: number, total: number) => void,
  signal?: AbortSignal,
  quality: PdfImageQuality = 'high',
  contentOptions: PdfContentOptions = DEFAULT_PDF_CONTENT_OPTIONS,
  onPhaseProgress?: (phase: 'fonts' | 'pages', current: number, total: number) => void
): Promise<number> {
  await ensurePdfFontsLoaded();
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const hasAnyTranslation =
    contentOptions.includeBengali ||
    Boolean(contentOptions.includeEnglish) ||
    Boolean(contentOptions.includeArabicTranslation) ||
    Boolean(contentOptions.includeChinese);
  const effectiveIncludeArabic =
    contentOptions.includeArabic || !hasAnyTranslation;
  const effectiveArabicFont =
    contentOptions.arabicFont ?? DEFAULT_ARABIC_FONT_ID;
  const effectiveTajweed =
    effectiveIncludeArabic && Boolean(contentOptions.tajweedEnabled);

  if (effectiveIncludeArabic && effectiveArabicFont === 'madina') {
    const bulkMap = await loadAllQcfVersesBulk();
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const p1Ok = await ensureQcfPdfPageFontLoaded(1, effectiveTajweed);
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    if (bulkMap && p1Ok && checkCanvasQcfSupport(effectiveTajweed)) {
      const neededPages = collectBookQcfPages(surahs, bulkMap);
      await loadQcfPdfPagesBatch(
        neededPages,
        effectiveTajweed,
        (done, total) => onPhaseProgress?.('fonts', done, total),
        signal
      );
    }
  }

  const qualitySpec = PDF_IMAGE_QUALITY_SPECS[quality];
  const paginated = paginateBookForPdf(surahs, pageSize, layout, contentOptions);
  const { spec: baseSpec, pages } = paginated;
  const spec: PdfSizeSpec = {
    ...baseSpec,
    dpi: qualitySpec.dpi,
  };

  const canvas = document.createElement('canvas');
  canvas.width = Math.round((spec.widthMm * spec.dpi) / 25.4);
  canvas.height = Math.round((spec.heightMm * spec.dpi) / 25.4);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('পিডিএফ রেন্ডার ক্যানভাস তৈরি করা যায়নি।');
  }

  // Stream PDF objects directly as BlobPart chunks to avoid contiguous string/buffer overflow
  const parts: BlobPart[] = [];
  let byteOffset = 0;
  const pushAscii = (str: string) => {
    parts.push(str);
    byteOffset += str.length;
  };
  const pushBytes = (bytes: Uint8Array<ArrayBuffer>) => {
    parts.push(bytes);
    byteOffset += bytes.byteLength;
  };

  const pushBlob = (blob: Blob) => {
    parts.push(blob);
    byteOffset += blob.size;
  };

  // PDF 1.4 binary header
  pushBytes(
    new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0xe2, 0xe3, 0xcf,
      0xd3, 0x0a,
    ])
  );

  const totalObjects = 2 + pages.length * 3;
  const offsets = new Array<number>(totalObjects + 1).fill(0);
  const pageRefs: string[] = [];

  offsets[1] = byteOffset;
  pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  const wPt = ((spec.widthMm * 72) / 25.4).toFixed(3);
  const hPt = ((spec.heightMm * 72) / 25.4).toFixed(3);

  onProgress?.(0, pages.length);
  onPhaseProgress?.('pages', 0, pages.length);

  try {
    for (let i = 0; i < pages.length; i++) {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      renderPdfPageToCanvas(
        ctx,
        pages[i],
        spec,
        layout,
        paginated.arabicFont,
        paginated.uiLanguage
      );
      const imgBlob = await canvasToJpegBlob(canvas, qualitySpec.jpegQuality);
      const headerBuf = await imgBlob.slice(0, 8192).arrayBuffer();
      const jpegInfo = readJpegInfo(
        new Uint8Array(headerBuf),
        canvas.width,
        canvas.height
      );

      const imgObjId = 3 + i * 3;
      const contentObjId = 4 + i * 3;
      const pageObjId = 5 + i * 3;
      pageRefs.push(`${pageObjId} 0 R`);

      offsets[imgObjId] = byteOffset;
      pushAscii(
        `${imgObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${jpegInfo.width} /Height ${jpegInfo.height} /ColorSpace ${jpegInfo.colorSpace} /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBlob.size} >>\nstream\n`
      );
      pushBlob(imgBlob);
      pushAscii('\nendstream\nendobj\n');

      const contentStream = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;
      offsets[contentObjId] = byteOffset;
      pushAscii(
        `${contentObjId} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
      );

      offsets[pageObjId] = byteOffset;
      pushAscii(
        `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 ${imgObjId} 0 R >> /ProcSet [/PDF /ImageC /ImageB] >> /Contents ${contentObjId} 0 R >>\nendobj\n`
      );

      if ((i + 1) % 2 === 0 || i === pages.length - 1) {
        onProgress?.(i + 1, pages.length);
        onPhaseProgress?.('pages', i + 1, pages.length);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  offsets[2] = byteOffset;
  pushAscii(
    `2 0 obj\n<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pages.length} >>\nendobj\n`
  );

  const xrefOffset = byteOffset;
  pushAscii(`xref\n0 ${totalObjects + 1}\n`);
  pushAscii('0000000000 65535 f \n');
  for (let objId = 1; objId <= totalObjects; objId++) {
    pushAscii(`${String(offsets[objId]).padStart(10, '0')} 00000 n \n`);
  }
  pushAscii(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const pdfBlob = new Blob(parts, { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(pdfBlob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `Tadabbur-Al-Quran-${pageSize}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);

  return pages.length;
}

export function renderPdfPagePreviewUrl(
  page: BookPdfPage,
  spec: PdfSizeSpec,
  layout: ReadingLayout,
  arabicFont: ArabicFontId = DEFAULT_ARABIC_FONT_ID,
  uiLanguage: TafsirLanguage = 'bn'
): string {
  const previewSpec: PdfSizeSpec = { ...spec, dpi: 150 };
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((previewSpec.widthMm * previewSpec.dpi) / 25.4);
  canvas.height = Math.round((previewSpec.heightMm * previewSpec.dpi) / 25.4);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return '';
  renderPdfPageToCanvas(ctx, page, previewSpec, layout, arabicFont, uiLanguage);
  return canvas.toDataURL('image/png');
}

function escHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function vectorRevIconSvg(type: string, sizePx = 11): string {
  const style = `width:${sizePx}px;height:${sizePx}px;display:inline-block;vertical-align:-1.5px;flex-shrink:0;color:#000;`;
  if (type === 'মাদানী') {
    return `<svg style="${style}" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.5 2V3.8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path fill-rule="evenodd" clip-rule="evenodd" d="M2.2 9.2C2.2 6.5 4.1 4.4 6.5 3.8C8.9 4.4 10.8 6.5 10.8 9.2V13.6H2.2V9.2ZM5.6 13.6V10.8C5.6 10.2 7.4 10.2 7.4 10.8V13.6H5.6Z" fill="currentColor"/><path d="M12.9 2L13.9 4.3V13.6H11.9V4.3L12.9 2Z" fill="currentColor"/></svg>`;
  }
  return `<svg style="${style}" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M2.5 2.5H13.5V13.5H2.5V2.5ZM2.5 4.8H13.5V6.1H2.5V4.8ZM8.5 8.6H10.6V13.5H8.5V8.6Z" fill="currentColor"/></svg>`;
}

function renderWrappedLineTokensHtml(line: WrappedLine): string {
  const defaultSpace = line.lang !== 'zh';
  let html = '';
  for (let i = 0; i < line.tokens.length; i++) {
    const tok = line.tokens[i];
    if (i > 0 && (tok.spaceBefore ?? defaultSpace)) {
      html += ' ';
    }
    const escaped = escHtml(tok.text);
    html += tok.bold ? `<strong>${escaped}</strong>` : escaped;
  }
  return html;
}

function renderTajweedSegmentsHtml(segments: TajweedSegment[]): string {
  return segments
    .map((seg) => {
      const escaped = escHtml(seg.text);
      const color = getTajweedRuleColor(seg.rule, 'paper');
      return color ? `<span style="color:${color};">${escaped}</span>` : escaped;
    })
    .join('');
}

function renderWrappedArabicLineHtml(
  line: WrappedArabicLine,
  defaultArabicSizePx: number
): string {
  const arabicSizePx = line.fontSizePx ?? defaultArabicSizePx;
  const badgeD = (arabicSizePx * 0.96).toFixed(1);
  const groups: string[] = [];
  let currentWordHtml = '';

  const flushWord = () => {
    if (currentWordHtml) {
      groups.push(`<span style="white-space:nowrap;">${currentWordHtml}</span>`);
      currentWordHtml = '';
    }
  };

  for (let i = 0; i < line.segments.length; i++) {
    const seg = line.segments[i];
    if (!seg.flushWithPrev) {
      flushWord();
    }
    if (seg.kind === 'text') {
      currentWordHtml += seg.tajweedSegments
        ? renderTajweedSegmentsHtml(seg.tajweedSegments)
        : escHtml(seg.text);
    } else if (seg.kind === 'amiri') {
      currentWordHtml += `<span style="font-family:'Amiri','Traditional Arabic','Noto Naskh Arabic','Geeza Pro',serif;${
        seg.bold ? 'font-weight:600;' : 'font-weight:400;'
      }">${escHtml(seg.text)}</span>`;
    } else {
      flushWord();
      const scale = seg.label.length >= 3 ? 0.50 : 0.60;
      const badgeFontPx = Math.round(arabicSizePx * scale * 10) / 10;
      groups.push(
        `<span style="display:inline-flex;align-items:center;justify-content:center;min-width:${badgeD}px;height:${badgeD}px;padding:0 2.5px;border:1px solid #D4D4D8;background:#F4F4F5;color:#141210;box-shadow:0 1px 2.5px rgba(0,0,0,0.08);border-radius:9999px;font-family:'Amiri','Traditional Arabic','Noto Naskh Arabic','Geeza Pro',serif;font-weight:400;font-size:${badgeFontPx}px;line-height:1;vertical-align:middle;margin:0 2px;box-sizing:border-box;flex-shrink:0;">${escHtml(seg.label)}</span>`
      );
    }
  }
  flushWord();
  return groups.join('');
}

export interface PrintBookResult {
  totalPages: number;
  mode: 'printed' | 'fallback-downloaded';
  fallbackFileName?: string;
}

function buildPrintableBookPayload(
  surahs: MergedSurah[],
  pageSize: PdfPageSize,
  layout: ReadingLayout,
  contentOptions: PdfContentOptions = DEFAULT_PDF_CONTENT_OPTIONS
) {
  const paginated = paginateBookForPdf(
    surahs,
    pageSize,
    layout,
    contentOptions,
    false
  );
  const { spec, pages, spaceWidth, enSpaceWidth, arabicFont, uiLanguage } =
    paginated;
  const arFontCssName = getArabicPdfFontCssName(arabicFont);
  const uiFontCss = getPdfUiFontFamily(uiLanguage);
  const bookCopy = getPdfBookCopy(uiLanguage);
  const isAr = uiLanguage === 'ar';
  const medWeight = isAr ? 400 : 500;
  const semiWeight = isAr ? 400 : 600;
  const boldWeight = isAr ? 400 : 700;

  const pageW = spec.widthMm * MM_TO_PX;
  const pageH = spec.heightMm * MM_TO_PX;
  const marginX = spec.marginXMm * MM_TO_PX;
  const marginTop = spec.marginTopMm * MM_TO_PX;
  const marginBottom = spec.marginBottomMm * MM_TO_PX;
  const contentW = pageW - marginX * 2;
  const contentTop = marginTop + 30;

  const renderHeaderHtml = (
    rightText: string,
    revelationType: string | null
  ): string => {
    const iconHtml = revelationType
      ? `<span style="${isAr ? 'margin-inline-start:4px;' : 'margin-right:4px;'}">${vectorRevIconSvg(revelationType, 10)}</span>`
      : '';
    return `
      <div dir="${isAr ? 'rtl' : 'ltr'}" style="position:absolute;top:${marginTop}px;left:${marginX}px;right:${marginX}px;height:22px;border-bottom:0.8px solid #bbbbbb;display:flex;align-items:baseline;justify-content:space-between;gap:12px;color:#000000;font-family:${uiFontCss};">
        <span style="font-weight:${boldWeight};font-size:${isAr ? 14 : 10.5}px;line-height:1.4;white-space:nowrap;">${escHtml(bookCopy.brandTitle)}</span>
        <span style="font-weight:${medWeight};font-size:${isAr ? 13 : 10}px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:inline-flex;align-items:center;">${isAr ? `${escHtml(rightText)}${iconHtml}` : `${iconHtml}${escHtml(rightText)}`}</span>
      </div>
    `;
  };

  const renderFooterHtml = (pageNumber: number): string => `
    <div style="position:absolute;bottom:${marginBottom}px;left:${marginX}px;right:${marginX}px;height:19px;border-top:0.7px solid #d4d4d4;display:flex;align-items:flex-end;justify-content:center;color:#000000;font-family:${uiFontCss};">
      <span style="font-weight:${semiWeight};font-size:${isAr ? 13.5 : 10.5}px;line-height:1;">${escHtml(bookCopy.pageNumberLabel(pageNumber))}</span>
    </div>
  `;

  const sheetsHtml = pages
    .map((page) => {
      if (page.kind === 'cover') {
        const frameTop = marginTop + 6;
        const frameH = pageH - marginBottom - 6 - frameTop;
        const outerR = spec.id === 'A5' ? 14 : spec.id === 'B5' ? 16 : 18;
        const innerR = outerR - 4;
        const padV = Math.round(frameH * 0.125);
        const baseSubSize = spec.id === 'A5' ? 15 : spec.id === 'B5' ? 16.5 : 18;
        const subSize = isAr ? baseSubSize + 5 : baseSubSize;
        const baseTitleSize = spec.id === 'A5' ? 25 : spec.id === 'B5' ? 29 : 33;
        const titleSize = isAr ? baseTitleSize + 9 : baseTitleSize;
        const bottomFontCss =
          uiLanguage === 'bn'
            ? '"Noto Serif Bengali", Georgia, serif'
            : uiLanguage === 'zh'
              ? '"Noto Serif SC", "qpc-nastaleeq", "Amiri", Georgia, serif'
              : '"Noto Serif", "qpc-nastaleeq", "Amiri", Georgia, serif';
        return `
          <section class="pdf-sheet" style="font-family:${uiFontCss};">
            <div style="position:absolute;top:${frameTop}px;left:${marginX + 6}px;width:${contentW - 12}px;height:${frameH}px;border:1.4px solid #000000;border-radius:${outerR}px;box-sizing:border-box;padding:5px;">
              <div dir="${isAr ? 'rtl' : 'ltr'}" style="width:100%;height:100%;border:0.5px solid #555555;border-radius:${innerR}px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:${padV}px 20px;text-align:center;color:#000000;">
                <div style="font-size:${subSize}px;font-weight:${medWeight};line-height:1.6;">${escHtml(bookCopy.coverTopSubtitle)}</div>
                <div>
                  <div style="font-size:${titleSize}px;font-weight:${boldWeight};line-height:1.45;white-space:nowrap;">${escHtml(bookCopy.coverMainTitle)}</div>
                  <div style="margin:18px auto 0;display:flex;align-items:center;justify-content:center;gap:10px;width:170px;">
                    <span style="flex:1;height:0.9px;background:#000000;"></span>
                    <span style="width:6.5px;height:6.5px;background:#000000;transform:rotate(45deg);display:inline-block;"></span>
                    <span style="flex:1;height:0.9px;background:#000000;"></span>
                  </div>
                </div>
                <div dir="ltr" style="font-family:${bottomFontCss};font-size:${isAr ? baseSubSize + 1 : baseSubSize}px;font-weight:${isAr ? 400 : 500};line-height:1.5;">${escHtml(bookCopy.coverBottomSubtitle)}</div>
              </div>
            </div>
          </section>
        `;
      }

      if (page.kind === 'back-cover') {
        const frameTop = marginTop + 6;
        const frameH = pageH - marginBottom - 6 - frameTop;
        const outerR = spec.id === 'A5' ? 14 : spec.id === 'B5' ? 16 : 18;
        const innerR = outerR - 4;
        const padTop = Math.round(frameH * 0.145);
        const padBottom = Math.round(frameH * 0.115);
        const baseQuoteSize = spec.id === 'A5' ? 14.5 : spec.id === 'B5' ? 17.5 : 19.5;
        const quoteSize = isAr ? baseQuoteSize + 5 : baseQuoteSize;
        const baseGiftSize = spec.id === 'A5' ? 16 : spec.id === 'B5' ? 18 : 20;
        const giftSize = isAr ? baseGiftSize + 4 : baseGiftSize;
        const qrBoxSize = spec.id === 'A5' ? 90 : spec.id === 'B5' ? 102 : 116;
        const qrPad = Math.round(qrBoxSize * 0.085);
        const qrInner = qrBoxSize - qrPad * 2;
        const matrix = generateQrMatrixV2(BACK_COVER_QR_URL);
        const n = matrix.length;
        const rects: string[] = [];
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            if (matrix[r][c]) {
              rects.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="#000000"/>`);
            }
          }
        }
        const qrSvg = `<svg width="${qrInner}" height="${qrInner}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" aria-label="QR Code">${rects.join('')}</svg>`;
        const quoteLinesHtml = bookCopy.backQuoteLines
          .map((line) => `<div style="white-space:nowrap;">${escHtml(line)}</div>`)
          .join('');

        return `
          <section class="pdf-sheet" style="font-family:${uiFontCss};">
            <div style="position:absolute;top:${frameTop}px;left:${marginX + 6}px;width:${contentW - 12}px;height:${frameH}px;border:1.4px solid #000000;border-radius:${outerR}px;box-sizing:border-box;padding:5px;">
              <div dir="${isAr ? 'rtl' : 'ltr'}" style="width:100%;height:100%;border:0.5px solid #555555;border-radius:${innerR}px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:${padTop}px 18px ${padBottom}px;text-align:center;color:#000000;">
                <div style="width:100%;">
                  <div style="font-size:${quoteSize}px;font-weight:${medWeight};line-height:${isAr ? 1.9 : 1.75};">${quoteLinesHtml}</div>
                  <div style="margin:22px auto 0;display:flex;align-items:center;justify-content:center;gap:10px;width:130px;">
                    <span style="flex:1;height:0.85px;background:#000000;"></span>
                    <span style="width:6px;height:6px;background:#000000;transform:rotate(45deg);display:inline-block;"></span>
                    <span style="flex:1;height:0.85px;background:#000000;"></span>
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;align-items:center;gap:16px;">
                  <div style="font-size:${giftSize}px;font-weight:${semiWeight};line-height:1.6;">${escHtml(bookCopy.backGiftPrompt)}</div>
                  <div style="width:${qrBoxSize}px;height:${qrBoxSize}px;padding:${qrPad}px;background:#ffffff;border:0.8px solid #cccccc;border-radius:8px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;">
                    ${qrSvg}
                  </div>
                </div>
              </div>
            </div>
          </section>
        `;
      }

      if (page.kind === 'toc') {
        const tocStyle = getTocTypography(spec);
        const tocFontPx = isAr ? tocStyle.fontPx + 3 : tocStyle.fontPx;
        const cols = spec.tocCols;
        const rowsPerCol = Math.max(1, Math.ceil(page.entries.length / cols));
        const colColumns: string[] = [];
        for (let c = 0; c < cols; c++) {
          const slice = page.entries.slice(
            c * rowsPerCol,
            (c + 1) * rowsPerCol
          );
          const rowsHtml = slice
            .map(
              (entry) => `
              <div dir="${isAr ? 'rtl' : 'ltr'}" style="display:flex;align-items:baseline;gap:5px;font-size:${tocFontPx}px;line-height:${isAr ? 1.55 : 1.35};color:#000000;min-width:0;">
                <span style="white-space:nowrap;">${escHtml(bookCopy.serialLabel(entry.surah))}</span>
                <span style="display:inline-flex;align-items:center;flex-shrink:0;">${vectorRevIconSvg(entry.surah.revelationType, tocStyle.iconSize)}</span>
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:1px 0;">${escHtml(bookCopy.surahName(entry.surah))}</span>
                <span style="flex:1;border-bottom:1px dotted #999999;min-width:8px;margin:0 4px;transform:translateY(-2px);"></span>
                <span style="font-weight:${boldWeight};white-space:nowrap;">${escHtml(bookCopy.pageNumberLabel(entry.startPage))}</span>
              </div>
            `
            )
            .join('');
          colColumns.push(
            `<div style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;">${rowsHtml}</div>`
          );
        }

        const headingHtml = page.isFirstTocPage
          ? `<div dir="${isAr ? 'rtl' : 'ltr'}" style="text-align:center;font-weight:${boldWeight};font-size:${isAr ? tocStyle.headingSize + 5 : tocStyle.headingSize}px;line-height:1.45;padding-bottom:8px;margin-bottom:12px;border-bottom:0.8px solid #000000;flex-shrink:0;">${escHtml(bookCopy.tocHeading)}</div>`
          : '';

        return `
          <section class="pdf-sheet" style="font-family:${uiFontCss};">
            ${renderHeaderHtml(bookCopy.tocRunningTitle, null)}
            <div style="position:absolute;top:${contentTop + 4}px;bottom:${marginBottom + 8}px;left:${marginX}px;right:${marginX}px;display:flex;flex-direction:column;">
              ${headingHtml}
              <div dir="${isAr ? 'rtl' : 'ltr'}" style="flex:1;display:flex;gap:${tocStyle.colGap}px;min-height:0;padding:4px 0;">
                ${colColumns.join('')}
              </div>
            </div>
          </section>
        `;
      }

      // Surah body page
      const rs = page.runningSurah;
      const blocksHtml = page.blocks
        .map((block) => {
          if (block.kind === 'surah-plate') {
            const s = block.surah;
            const relTop = block.y - contentTop;
            return `
              <div dir="${isAr ? 'rtl' : 'ltr'}" style="position:absolute;top:${relTop}px;left:0;width:100%;height:${block.height}px;border-top:0.9px solid #000000;border-bottom:0.9px solid #000000;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#000000;font-family:${uiFontCss};">
                <div style="font-size:${isAr ? 15 : 11}px;font-weight:${boldWeight};line-height:1.35;">${escHtml(bookCopy.surahLabel(s))}</div>
                <div style="font-size:${isAr ? 29 : 22}px;font-weight:${boldWeight};line-height:1.3;margin:1px 0;">${escHtml(bookCopy.surahName(s))}</div>
                <div style="font-size:${isAr ? 14.5 : 11}px;font-weight:${medWeight};line-height:1.35;display:inline-flex;align-items:center;gap:4px;">
                  <span>${escHtml(bookCopy.surahMetaLeft(s))}</span>
                  ${vectorRevIconSvg(s.revelationType, 11)}
                  <span>${escHtml(bookCopy.surahMetaRight(s))}</span>
                </div>
              </div>
            `;
          }
          if (block.kind === 'bismillah') {
            const relTop = block.y - contentTop;
            const bisHtml =
              block.tajweedTokens && block.tajweedTokens.length > 0
                ? block.tajweedTokens
                    .map((tok) => renderTajweedSegmentsHtml(tok.segments))
                    .join(' ')
                : 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ';
            return `<div dir="rtl" lang="ar" style="position:absolute;top:${relTop}px;left:0;width:100%;text-align:center;white-space:nowrap;font-family:'${arFontCssName}','Amiri',serif;font-size:${spec.arabicSizePx + 1.5}px;line-height:1.4;color:#000000;">${bisHtml}</div>`;
          }
          if (block.kind === 'arabic-line') {
            const relTop = block.y - contentTop;
            const arFontPx = block.line.fontSizePx ?? spec.arabicSizePx;
            const segGap = Math.max(3.5, arFontPx * 0.25);
            const segs = block.line.segments;
            let segsTotalW = 0;
            let wordGroupCount = 0;
            for (let s = 0; s < segs.length; s++) {
              segsTotalW += segs[s].width;
              if (!segs[s].flushWithPrev) wordGroupCount++;
            }
            const canJustify =
              !block.line.isLastLine &&
              wordGroupCount > 1 &&
              (contentW - segsTotalW) / (wordGroupCount - 1) <= arFontPx * 1.45;
            const flexLayoutStyle = canJustify
              ? 'justify-content:space-between;'
              : `justify-content:flex-start;gap:${segGap.toFixed(1)}px;`;
            return `<div dir="rtl" lang="ar" style="position:absolute;top:${relTop}px;left:0;width:100%;display:flex;align-items:baseline;${flexLayoutStyle}white-space:nowrap;font-family:'${arFontCssName}','Amiri',serif;font-size:${arFontPx}px;line-height:1.35;color:#000000;font-feature-settings:'kern' 1,'liga' 1,'calt' 1;">${renderWrappedArabicLineHtml(block.line, spec.arabicSizePx)}</div>`;
          }
          if (block.kind === 'line') {
            const relTop = block.y - contentTop;
            const line = block.line;
            const isEn = line.lang === 'en';
            const isZh = line.lang === 'zh';
            const baseSpace = isEn
              ? enSpaceWidth
              : isZh
                ? paginated.zhSpaceWidth
                : spaceWidth;
            const lineFontPx = isEn
              ? getEnglishBodySizePx(spec.bodySizePx)
              : isZh
                ? getChineseBodySizePx(spec.bodySizePx)
                : spec.bodySizePx;
            const fontStyle = isEn
              ? `font-family:'Noto Serif',Georgia,serif;`
              : isZh
                ? `font-family:'Noto Serif SC','PingFang SC','Microsoft YaHei',serif;`
                : '';
            let wordSpacingStyle = '';
            if (isZh) {
              if (!line.isLastLine && line.tokens.length > 1) {
                let wordsTotalW = 0;
                let baseSpacesW = 0;
                for (let i = 0; i < line.tokens.length; i++) {
                  wordsTotalW += line.tokens[i].width;
                  if (i > 0 && line.tokens[i].spaceBefore) {
                    baseSpacesW += baseSpace;
                  }
                }
                const leftover = contentW - wordsTotalW - baseSpacesW;
                if (leftover > 0) {
                  const charTracking = Math.min(
                    lineFontPx * 0.25,
                    leftover / (line.tokens.length - 1)
                  );
                  if (charTracking > 0.05) {
                    wordSpacingStyle = `letter-spacing:${charTracking.toFixed(2)}px;`;
                  }
                }
              }
            } else if (!line.isLastLine && line.tokens.length > 1) {
              let wordsTotalW = 0;
              for (let i = 0; i < line.tokens.length; i++) {
                wordsTotalW += line.tokens[i].width;
              }
              const computedGap =
                (contentW - wordsTotalW) / (line.tokens.length - 1);
              const delta = Math.max(
                -0.5,
                Math.min(baseSpace * 2.2, computedGap - baseSpace)
              );
              wordSpacingStyle = `word-spacing:${delta.toFixed(2)}px;`;
            }
            const htmlLangAttr = isEn ? 'en' : isZh ? 'zh' : 'bn';
            return `<div dir="ltr" lang="${htmlLangAttr}" style="position:absolute;top:${relTop}px;left:0;width:100%;white-space:nowrap;${fontStyle}font-size:${lineFontPx}px;line-height:1.35;color:#000000;${wordSpacingStyle}">${renderWrappedLineTokensHtml(line)}</div>`;
          }
          if (block.kind === 'translation-rule') {
            const relTop = block.y - contentTop;
            return `<div style="position:absolute;top:${relTop}px;left:0;width:100%;border-top:0.7px dashed #d4d4d4;"></div>`;
          }
          const relTop = block.y - contentTop;
          return `<div style="position:absolute;top:${relTop}px;left:0;width:100%;border-top:0.6px solid #e2e2e2;"></div>`;
        })
        .join('');

      return `
        <section class="pdf-sheet" style="font-family:${uiFontCss};">
          ${renderHeaderHtml(bookCopy.surahHeaderTitle(rs), rs.revelationType)}
          <div style="position:absolute;top:${contentTop}px;left:${marginX}px;width:${contentW}px;height:${pageH - marginBottom - 26 - contentTop}px;">
            ${blocksHtml}
          </div>
          ${renderFooterHtml(page.pageNumber)}
        </section>
      `;
    })
    .join('');

  return { spec, totalPages: pages.length, sheetsHtml, uiLanguage };
}

function downloadPrintableBookHtml(
  spec: PdfSizeSpec,
  sheetsHtml: string,
  uiLanguage: TafsirLanguage = 'bn'
): string {
  const fileName = `Tadabbur-Al-Quran-${spec.id}-Print.html`;
  const origin =
    typeof window !== 'undefined' && window.location
      ? resolveClientAppBaseUrl()
      : '';
  const uiFontCss = getPdfUiFontFamily(uiLanguage);
  const bookCopy = getPdfBookCopy(uiLanguage);
  const isAr = uiLanguage === 'ar';
  const toolbarUi =
    uiLanguage === 'en'
      ? {
          docTitle: `${bookCopy.brandTitle} — ${spec.id} Print / Selectable Text PDF Edition`,
          toolbarTitle: `${bookCopy.brandTitle} — ${spec.id} (${spec.widthMm}×${spec.heightMm} mm) Selectable Text PDF`,
          toolbarHint: 'In the Print dialog, set Destination to "Save as PDF" to save.',
          printBtn: 'Print / Save as PDF',
        }
      : uiLanguage === 'ar'
        ? {
            docTitle: `${bookCopy.brandTitle} — نسخة الطباعة والنص (${spec.id})`,
            toolbarTitle: `${bookCopy.brandTitle} — ${spec.id} (${formatDigitsByLang(spec.widthMm, 'ar')}×${formatDigitsByLang(spec.heightMm, 'ar')} مم) نسخة نصية للطباعة`,
            toolbarHint: 'في نافذة الطباعة اختر الوجهة "حفظ بصيغة PDF" (Save as PDF).',
            printBtn: 'طباعة / حفظ كـ PDF',
          }
        : uiLanguage === 'zh'
          ? {
              docTitle: `${bookCopy.brandTitle} — ${spec.id} 打印 / 可复制文本 PDF 版`,
              toolbarTitle: `${bookCopy.brandTitle} — ${spec.id}（${spec.widthMm}×${spec.heightMm} 毫米）可复制文本 PDF`,
              toolbarHint: '请在打印对话框中将目标打印机选择为“另存为 PDF (Save as PDF)”。',
              printBtn: '打印 / 另存为 PDF',
            }
          : {
              docTitle: `তাদাব্বুর কুরআনুল কারীম — ${spec.id} প্রিন্ট / টেক্সট PDF সংস্করণ`,
              toolbarTitle: `তাদাব্বুর কুরআনুল কারীম — ${spec.id} (${spec.widthMm}×${spec.heightMm} মিমি) কপিযোগ্য টেক্সট PDF`,
              toolbarHint: 'প্রিন্ট ডায়ালগে Destination হিসেবে "Save as PDF" নির্বাচন করে সেভ করুন।',
              printBtn: 'প্রিন্ট / Save as PDF করুন',
            };
  const fullDoc = `<!DOCTYPE html>
<html lang="${uiLanguage}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(toolbarUi.docTitle)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;600;700&family=Noto+Serif:wght@400;500;600;700&family=Noto+Serif+Bengali:wght@400;500;600;700&family=Noto+Serif+SC:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @font-face {
      font-family: 'qpc-nastaleeq';
      src: ${origin ? `url('${origin}/fonts/KFGQPCNastaleeq-Regular.ttf?v=3') format('truetype'), ` : ''}url('https://static-cdn.tarteel.ai/qul/fonts/nastaleeq/KFGQPCNastaleeq-Regular.ttf') format('truetype');
      font-weight: 100 900;
      font-style: normal;
      font-display: swap;
      unicode-range: U+0020, U+0030-0039, U+0600-0601, U+0621-063A, U+0640-0658, U+065C, U+065E, U+0660-0669, U+066E, U+0670-0671, U+06D4, U+06D6-06DE, U+06E0-06E3, U+06E5-06E9, U+06EC, U+200C-200F, U+FD30-FD35, U+FD50-FD8E, U+FD92-FDC7, U+FDF0-FDF5;
    }
    @font-face {
      font-family: 'madina-mushaf';
      src: ${
        origin
          ? `url('${origin}/fonts/UthmanicHafs-V22.ttf?v=1') format('truetype'), `
          : ''
      }url('https://raw.githubusercontent.com/nuqayah/qpc-fonts/master/text-mushafs/UthmanicHafs_V22/uthmanic_hafs_v22.ttf') format('truetype');
      font-weight: 400;
      font-style: normal;
      font-display: swap;
      unicode-range: U+0020, U+0028-0029, U+0030-0039, U+005B, U+005D, U+00A0, U+0600-0602, U+0620-0621, U+0623-063A, U+063F-0657, U+065E-0669, U+066E-0671, U+06D6-06ED, U+200C-200F, U+25CC, U+FC00-FD1D, U+FD50-FD7D;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #e9e6df;
      color: #000000;
      font-family: ${uiFontCss};
    }
    .print-toolbar {
      position: sticky;
      top: 0;
      z-index: 100;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 20px;
      background: #14532D;
      color: #ffffff;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
    }
    .print-toolbar button {
      border: none;
      border-radius: 6px;
      background: #ffffff;
      color: #14532D;
      font-family: inherit;
      font-size: 14px;
      font-weight: 700;
      padding: 8px 16px;
      cursor: pointer;
    }
    .print-sheets {
      padding: 20px 12px 40px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
    }
    .pdf-sheet {
      width: ${spec.widthMm}mm;
      height: ${spec.heightMm - 0.5}mm;
      overflow: hidden;
      position: relative;
      background: #ffffff;
      color: #000000;
      font-family: ${uiFontCss};
      box-shadow: 0 4px 18px rgba(0, 0, 0, 0.14);
    }
    @media print {
      @page {
        size: ${spec.widthMm}mm ${spec.heightMm}mm;
        margin: 0;
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .no-print {
        display: none !important;
      }
      .print-sheets {
        padding: 0 !important;
        gap: 0 !important;
        display: block !important;
      }
      .pdf-sheet {
        box-shadow: none !important;
        margin: 0 !important;
        page-break-after: always;
        break-after: page;
      }
      .pdf-sheet:last-child {
        page-break-after: auto;
        break-after: auto;
      }
    }
  </style>
</head>
<body>
  <div dir="${isAr ? 'rtl' : 'ltr'}" class="print-toolbar no-print">
    <div>
      <div style="font-weight:700;font-size:15px;">${escHtml(toolbarUi.toolbarTitle)}</div>
      <div style="font-size:12px;opacity:0.9;">${escHtml(toolbarUi.toolbarHint)}</div>
    </div>
    <button type="button" onclick="window.print()">${escHtml(toolbarUi.printBtn)}</button>
  </div>
  <main class="print-sheets">
    ${sheetsHtml}
  </main>
  <script>
    window.addEventListener('load', function () {
      var trigger = function () {
        setTimeout(function () { window.print(); }, 250);
      };
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(trigger);
      } else {
        trigger();
      }
    });
  </script>
</body>
</html>`;

  const blob = new Blob([fullDoc], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return fileName;
}

export async function printBookViaBrowser(
  surahs: MergedSurah[],
  pageSize: PdfPageSize,
  layout: ReadingLayout,
  contentOptions: PdfContentOptions = DEFAULT_PDF_CONTENT_OPTIONS
): Promise<PrintBookResult> {
  await ensurePdfFontsLoaded();
  // Yield one tick so UI loading feedback renders before building the full book DOM
  await new Promise((r) => setTimeout(r, 20));

  const { spec, totalPages, sheetsHtml, uiLanguage } = buildPrintableBookPayload(
    surahs,
    pageSize,
    layout,
    contentOptions
  );

  const oldPortal = document.getElementById('pdf-print-portal');
  if (oldPortal) oldPortal.remove();
  const oldStyle = document.getElementById('pdf-print-style');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'pdf-print-style';
  styleEl.textContent = `
    @media screen {
      #pdf-print-portal { display: none !important; }
    }
    @media print {
      @page {
        size: ${spec.widthMm}mm ${spec.heightMm}mm;
        margin: 0;
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      body > *:not(#pdf-print-portal) {
        display: none !important;
      }
      #pdf-print-portal {
        display: block !important;
        margin: 0;
        padding: 0;
      }
      .pdf-sheet {
        width: ${spec.widthMm}mm;
        height: ${spec.heightMm - 0.5}mm;
        overflow: hidden;
        position: relative;
        box-sizing: border-box;
        background: #ffffff;
        color: #000000;
        font-family: ${getPdfUiFontFamily(uiLanguage)};
        page-break-after: always;
        break-after: page;
      }
      .pdf-sheet:last-child {
        page-break-after: auto;
        break-after: auto;
      }
    }
  `;

  const portal = document.createElement('div');
  portal.id = 'pdf-print-portal';
  portal.innerHTML = sheetsHtml;

  document.head.appendChild(styleEl);
  document.body.appendChild(portal);

  let printDialogOpened = false;
  let cleanedUp = false;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    portal.remove();
    styleEl.remove();
    window.removeEventListener('beforeprint', onBeforePrint);
    window.removeEventListener('afterprint', onAfterPrint);
  };

  const onBeforePrint = () => {
    printDialogOpened = true;
  };
  const onAfterPrint = () => {
    printDialogOpened = true;
    cleanup();
  };

  window.addEventListener('beforeprint', onBeforePrint);
  window.addEventListener('afterprint', onAfterPrint);

  await new Promise((r) =>
    requestAnimationFrame(() => requestAnimationFrame(r))
  );

  const startedAt = performance.now();
  try {
    window.print();
  } catch {
    // Blocked by sandboxed iframe
  }
  const elapsed = performance.now() - startedAt;

  // Give Chrome/Firefox a brief moment to emit beforeprint if async;
  // if blocked by iframe sandbox (e.g. AI Studio preview), fall back to printable HTML download.
  if (!printDialogOpened && elapsed < 150) {
    cleanup();
    const fallbackFileName = downloadPrintableBookHtml(
      spec,
      sheetsHtml,
      uiLanguage
    );
    return {
      totalPages,
      mode: 'fallback-downloaded',
      fallbackFileName,
    };
  }

  return {
    totalPages,
    mode: 'printed',
  };
}

export function estimateImagePdfSizeMb(
  paginated: PaginatedBookResult,
  quality: PdfImageQuality,
  contentOptions: PdfContentOptions = DEFAULT_PDF_CONTENT_OPTIONS
): number {
  const { spec, totalPages } = paginated;
  const qSpec = PDF_IMAGE_QUALITY_SPECS[quality];
  const widthPx = (spec.widthMm * qSpec.dpi) / 25.4;
  const heightPx = (spec.heightMm * qSpec.dpi) / 25.4;
  const pixelsPerPage = widthPx * heightPx;

  const bytesPerPixel =
    quality === 'standard' ? 0.085 : quality === 'high' ? 0.095 : 0.105;
  const hasTranslation =
    contentOptions.includeBengali ||
    Boolean(contentOptions.includeEnglish) ||
    Boolean(contentOptions.includeArabicTranslation) ||
    Boolean(contentOptions.includeChinese);
  const contentFactor =
    contentOptions.includeArabic && hasTranslation
      ? 1.0
      : contentOptions.includeArabic
        ? 0.88
        : 0.94;

  const estimatedBytes =
    pixelsPerPage * bytesPerPixel * contentFactor * totalPages +
    totalPages * 512;
  return Math.max(0.5, estimatedBytes / (1024 * 1024));
}

export function estimateVectorPdfSizeMb(
  paginated: PaginatedBookResult,
  contentOptions: PdfContentOptions = DEFAULT_PDF_CONTENT_OPTIONS
): number {
  const hasTranslation =
    contentOptions.includeBengali ||
    Boolean(contentOptions.includeEnglish) ||
    Boolean(contentOptions.includeArabicTranslation) ||
    Boolean(contentOptions.includeChinese);
  const fontOverheadMb =
    contentOptions.includeArabic && hasTranslation
      ? 0.65
      : contentOptions.includeArabic
        ? 0.35
        : 0.45;
  const perPageMb =
    contentOptions.includeArabic && hasTranslation ? 0.01 : 0.008;
  return Math.max(0.5, fontOverheadMb + paginated.totalPages * perPageMb);
}

export async function calibrateImagePdfSizeMb(
  paginated: PaginatedBookResult,
  quality: PdfImageQuality
): Promise<number | null> {
  if (typeof document === 'undefined' || paginated.pages.length === 0) {
    return null;
  }
  const qSpec = PDF_IMAGE_QUALITY_SPECS[quality];
  const sampleSpec: PdfSizeSpec = { ...paginated.spec, dpi: qSpec.dpi };
  const sampleIdx = Math.min(
    paginated.pages.length - 1,
    1 + paginated.tocPageCount
  );
  const samplePage = paginated.pages[sampleIdx] ?? paginated.pages[0];
  if (!samplePage) return null;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round((sampleSpec.widthMm * sampleSpec.dpi) / 25.4);
  canvas.height = Math.round((sampleSpec.heightMm * sampleSpec.dpi) / 25.4);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;

  try {
    renderPdfPageToCanvas(
      ctx,
      samplePage,
      sampleSpec,
      paginated.layout,
      paginated.arabicFont,
      paginated.uiLanguage
    );
    const blob = await canvasToJpegBlob(canvas, qSpec.jpegQuality);
    // Dense Surah body sample adjusted slightly (0.93) for cover, TOC, and short chapter-ending pages
    const estTotalBytes =
      blob.size * paginated.totalPages * 0.93 + paginated.totalPages * 512;
    return Math.max(0.5, estTotalBytes / (1024 * 1024));
  } catch {
    return null;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}


