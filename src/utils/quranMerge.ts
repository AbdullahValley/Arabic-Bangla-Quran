import type {
  ArabicVerseMap,
  ArabicVersePart,
  MergedAyah,
  MergedSurah,
  RawAyah,
  RawSurah,
  SearchMatch,
  TafsirLanguage,
} from '../types/quran';
import { SURAH_MEANINGS_BY_ID } from './surahMeanings';
import { SURAH_NAMES_BY_ID, type SurahNameEntry } from './surahNames';
import { getCachedMukhtasarMap, resolveMukhtasarFromMap } from './mukhtasarTafsir';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

const EN_TO_BN: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

const BN_TO_EN: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const AR_TO_EN: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

const ZH_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const ZH_DIGIT_VALS: Record<string, number> = {
  '〇': 0,
  '零': 0,
  '一': 1,
  '壹': 1,
  '二': 2,
  '两': 2,
  '兩': 2,
  '贰': 2,
  '三': 3,
  '叁': 3,
  '四': 4,
  '肆': 4,
  '五': 5,
  '伍': 5,
  '六': 6,
  '陆': 6,
  '七': 7,
  '柒': 7,
  '八': 8,
  '捌': 8,
  '九': 9,
  '玖': 9,
};
const ZH_UNIT_VALS: Record<string, number> = {
  '十': 10,
  '拾': 10,
  '百': 100,
  '佰': 100,
  '千': 1000,
  '仟': 1000,
};

let cachedArabicMap: ArabicVerseMap | null = null;

function parseChineseNumeralToken(token: string): string {
  if (!token) return token;
  if (!/[十拾百佰千仟]/.test(token)) {
    return Array.from(token)
      .map((ch) => (ch in ZH_DIGIT_VALS ? String(ZH_DIGIT_VALS[ch]) : ch))
      .join('');
  }
  let total = 0;
  let current = 0;
  for (const ch of token) {
    if (ch in ZH_DIGIT_VALS) {
      current = ZH_DIGIT_VALS[ch];
    } else if (ch in ZH_UNIT_VALS) {
      const unit = ZH_UNIT_VALS[ch];
      if (current === 0 && unit === 10) current = 1;
      total += current * unit;
      current = 0;
    }
  }
  total += current;
  return String(total);
}

export function intToChineseNumeral(num: number): string {
  if (!Number.isFinite(num) || num < 0) return String(num);
  const n = Math.floor(num);
  if (n === 0) return '〇';
  if (n < 10) return ZH_DIGITS[n];
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${tens === 1 ? '' : ZH_DIGITS[tens]}十${ones > 0 ? ZH_DIGITS[ones] : ''}`;
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rest = n % 100;
    if (rest === 0) return `${ZH_DIGITS[hundreds]}百`;
    if (rest < 10) return `${ZH_DIGITS[hundreds]}百〇${ZH_DIGITS[rest]}`;
    const restStr = rest < 20 ? `一${intToChineseNumeral(rest)}` : intToChineseNumeral(rest);
    return `${ZH_DIGITS[hundreds]}百${restStr}`;
  }
  if (n < 10000) {
    const thousands = Math.floor(n / 1000);
    const rest = n % 1000;
    if (rest === 0) return `${ZH_DIGITS[thousands]}千`;
    if (rest < 100) {
      const restStr = rest >= 10 && rest < 20 ? `一${intToChineseNumeral(rest)}` : intToChineseNumeral(rest);
      return `${ZH_DIGITS[thousands]}千〇${restStr}`;
    }
    return `${ZH_DIGITS[thousands]}千${intToChineseNumeral(rest)}`;
  }
  return String(n).replace(/[0-9]/g, (d) => ZH_DIGITS[Number(d)] ?? d);
}

export function toEnglishDigits(input: string | number): string {
  return String(input)
    .replace(/[০-৯]/g, (d) => BN_TO_EN[d] ?? d)
    .replace(/[٠-٩۰-۹]/g, (d) => AR_TO_EN[d] ?? d)
    .replace(
      /(^|[\s:\-–—/])([〇零一二两兩三四五六七八九十百千壹貳贰叁肆伍陆柒捌玖拾佰仟]+)(?=$|[\s:\-–—/])/g,
      (_full, prefix: string, tok: string) => `${prefix}${parseChineseNumeralToken(tok)}`
    );
}

export function toBengaliDigits(input: string | number): string {
  return toEnglishDigits(input).replace(/[0-9]/g, (d) => EN_TO_BN[d] ?? d);
}

export function toArabicDigits(input: string | number): string {
  return toEnglishDigits(input).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)] ?? d);
}

export function toChineseDigits(input: string | number): string {
  const en = toEnglishDigits(input);
  return en.replace(/\d+/g, (digits, offset: number, whole: string) => {
    const prevChar = offset > 0 ? whole[offset - 1] : '';
    const nextChar = offset + digits.length < whole.length ? whole[offset + digits.length] : '';
    // Keep decimal fractional parts or zero-padded clock segments digit-by-digit
    if (prevChar === '.' || (digits.length > 1 && digits.startsWith('0') && (prevChar === ':' || nextChar === ':'))) {
      return digits.replace(/[0-9]/g, (d) => ZH_DIGITS[Number(d)] ?? d);
    }
    const parsed = Number.parseInt(digits, 10);
    if (!Number.isFinite(parsed) || parsed >= 10000) {
      return digits.replace(/[0-9]/g, (d) => ZH_DIGITS[Number(d)] ?? d);
    }
    return intToChineseNumeral(parsed);
  });
}

export function formatDigitsByLang(
  input: string | number,
  lang: TafsirLanguage
): string {
  if (lang === 'ar') return toArabicDigits(input);
  if (lang === 'en') return toEnglishDigits(input);
  if (lang === 'zh') return toChineseDigits(input);
  return toBengaliDigits(input);
}

export function parseBengaliInt(input: string | number): number {
  const num = parseInt(toEnglishDigits(input).replace(/[^\d]/g, ''), 10);
  return Number.isNaN(num) ? 0 : num;
}

export function cleanAyahText(rawText: string): string {
  return rawText
    .normalize('NFC')
    .replace(/^\s*[০-৯0-9]+(?:\s*-\s*[০-৯0-9]+)?\.\s*/, '')
    .trim();
}

function parseAyahGroupRange(ayah: number, group?: string): number[] {
  if (!group) return [ayah];
  const parts = toEnglishDigits(group)
    .split('-')
    .map((p) => parseInt(p.trim(), 10))
    .filter((n) => !Number.isNaN(n));
  if (parts.length === 2 && parts[1] >= parts[0] && parts[1] - parts[0] <= 20) {
    const out: number[] = [];
    for (let v = parts[0]; v <= parts[1]; v++) {
      out.push(v);
    }
    return out;
  }
  return [ayah];
}

function normalizeArabicForSearch(text: string): string {
  return text
    .replace(/[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىيی]/g, 'ي')
    .replace(/[ةہۃ]/g, 'ه')
    .replace(/ک/g, 'ك')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeQuranArabicForDisplay(text: string): string {
  // KFGQPC Nastaleeq positions U+064E (fatha) and U+0670 (khara zabar) at the same anchor on non-joining letters,
  // causing them to overlap/collide (e.g. ذَٰلِكَ, صِرَٰطَ). Keep khara zabar alone (ذٰلِكَ, صِرٰطَ).
  // Also normalize Extended Arabic-Indic digits (۰-۹) to Arabic-Indic digits (٠-٩) supported natively by Mushaf fonts.
  return text
    .replace(/\u064E(?=\u0670)/g, '')
    .replace(/[\u06F0-\u06F9]/g, (d) =>
      String.fromCharCode(0x0660 + (d.charCodeAt(0) - 0x06f0))
    );
}

const BASE_URL =
  import.meta.env?.BASE_URL === '/' ? './' : import.meta.env?.BASE_URL || './';

async function parseJsonResponse<T>(res: Response, label: string): Promise<T> {
  const rawText = await res.text();
  if (rawText.trimStart().startsWith('<')) {
    throw new Error(
      `${label} জেসন ফাইলটি সার্ভারে পাওয়া যায়নি (public/assets/aistudio/ ফোল্ডার যাচাই করুন)।`
    );
  }
  return JSON.parse(rawText) as T;
}

export async function loadArabicQuranMap(): Promise<ArabicVerseMap> {
  if (cachedArabicMap) return cachedArabicMap;
  const res = await fetch(`${BASE_URL}assets/aistudio/arabic_indopak_6236.json?v=3`);
  if (!res.ok) {
    throw new Error('কুরআনের আরবি ডেটা লোড করতে সমস্যা হয়েছে।');
  }
  const rawMap = await parseJsonResponse<ArabicVerseMap>(res, 'কুরআনের আরবি');
  const normalizedMap: ArabicVerseMap = {};
  for (const [key, value] of Object.entries(rawMap)) {
    normalizedMap[key] = typeof value === 'string' ? normalizeQuranArabicForDisplay(value) : value;
  }
  cachedArabicMap = normalizedMap;
  return normalizedMap;
}

export function mergeQuranDatasets(
  rawSurahs: RawSurah[],
  rawAyahs: RawAyah[],
  arabicMap?: ArabicVerseMap
): MergedSurah[] {
  const resolvedArabicMap = arabicMap ?? cachedArabicMap ?? undefined;
  const ayahsBySurah = new Map<number, MergedAyah[]>();

  for (const item of rawAyahs) {
    if (!item || typeof item.sura !== 'number') continue;
    const rawText = typeof item.text === 'string' ? item.text.trim() : '';
    // Skip empty placeholder items inside grouped ayahs (e.g., 3:4 in group "3-4")
    if (!rawText) continue;

    const displayNumber = item.group
      ? toBengaliDigits(item.group)
      : toBengaliDigits(item.ayah);

    const cleaned = cleanAyahText(rawText);
    if (!cleaned) continue;

    const range = parseAyahGroupRange(item.ayah, item.group);
    const arabicParts: ArabicVersePart[] = [];
    if (resolvedArabicMap) {
      for (const verseNum of range) {
        const rawAr = resolvedArabicMap[`${item.sura}:${verseNum}`];
        if (rawAr) {
          arabicParts.push({
            ayah: verseNum,
            ayahAr: toArabicDigits(verseNum),
            text: normalizeQuranArabicForDisplay(rawAr),
          });
        }
      }
    }

    const arabicText =
      arabicParts.length > 0
        ? arabicParts.map((p) => `${p.text} ${p.ayahAr}`).join(' ')
        : undefined;

    const list = ayahsBySurah.get(item.sura) ?? [];
    list.push({
      ayah: item.ayah,
      displayNumber,
      group: item.group,
      text: cleaned,
      arabicText,
      arabicParts: arabicParts.length > 0 ? arabicParts : undefined,
    });
    ayahsBySurah.set(item.sura, list);
  }

  const merged: MergedSurah[] = rawSurahs.map((s) => {
    const id = parseBengaliInt(s.সিরিয়াল_নম্বর);
    const ayahs = (ayahsBySurah.get(id) ?? []).sort((a, b) => a.ayah - b.ayah);
    const ayahCount = parseBengaliInt(s.আয়াত_সংখ্যা) || ayahs.length;

    return {
      id,
      serialBn: s.সিরিয়াল_নম্বর || toBengaliDigits(id),
      name: s.নাম,
      revelationType: s.ধরন,
      ayahCount,
      ayahCountBn: s.আয়াত_সংখ্যা || toBengaliDigits(ayahCount),
      nameMeaning: s.নামের_অর্থ,
      // Surah 1 already opens with Bismillah as verse 1; Surah 9 omits Bismillah
      hasBismillah: id !== 1 && id !== 9,
      ayahs,
    };
  });

  return merged.sort((a, b) => a.id - b.id);
}

export async function loadDefaultMergedQuran(): Promise<MergedSurah[]> {
  const [surahRes, ayahRes, arabicMap] = await Promise.all([
    fetch(`${BASE_URL}assets/aistudio/surahs_fa8c1836.json`),
    fetch(`${BASE_URL}assets/aistudio/ayahs_2a4ffc89.json`),
    loadArabicQuranMap(),
  ]);

  if (!surahRes.ok || !ayahRes.ok) {
    throw new Error('কুরআনের জেসন ফাইল লোড করতে সমস্যা হয়েছে।');
  }

  const [rawSurahs, rawAyahs] = await Promise.all([
    parseJsonResponse<RawSurah[]>(surahRes, 'সূরা তালিকা'),
    parseJsonResponse<RawAyah[]>(ayahRes, 'আয়াত ডেটা'),
  ]);

  return mergeQuranDatasets(rawSurahs, rawAyahs, arabicMap);
}

export function detectJsonKind(data: unknown): 'surahs' | 'ayahs' | 'unknown' {
  if (!Array.isArray(data) || data.length === 0) return 'unknown';
  const first = data[0] as Record<string, unknown>;
  if (first && typeof first === 'object') {
    if ('সিরিয়াল_নম্বর' in first && 'নাম' in first) return 'surahs';
    if ('sura' in first && 'ayah' in first && 'text' in first) return 'ayahs';
  }
  return 'unknown';
}

export function searchAyahs(
  surahs: MergedSurah[],
  query: string,
  limit = 60
): SearchMatch[] {
  const q = query.trim().normalize('NFC').toLowerCase();
  if (!q || q.length < 2) return [];

  const qEn = toEnglishDigits(q);
  const refMatch = qEn.match(/^(\d{1,3})\s*[:ঃ]\s*(\d{1,3})$/);
  if (refMatch) {
    const targetSurahId = Number(refMatch[1]);
    const targetAyahNum = Number(refMatch[2]);
    const surah = surahs.find((s) => s.id === targetSurahId);
    if (surah) {
      const matched = surah.ayahs.find(
        (a) =>
          a.ayah === targetAyahNum ||
          (a.arabicParts?.some((p) => p.ayah === targetAyahNum) ?? false)
      );
      if (matched) {
        return [
          {
            suraId: surah.id,
            surahName: surah.name,
            surahSerialBn: surah.serialBn,
            ayah: matched.ayah,
            displayNumber: matched.displayNumber,
            text: matched.text,
            arabicText: matched.arabicText,
          },
        ];
      }
    }
  }

  const qAr = normalizeArabicForSearch(query);
  const hasArabicQuery = /[\u0600-\u06FF]/.test(qAr);
  const hasChineseQuery = /[\u4E00-\u9FFF]/.test(q);
  const cachedZhMap = getCachedMukhtasarMap('zh');
  const cachedEnMap = getCachedMukhtasarMap('en');
  const results: SearchMatch[] = [];

  for (const surah of surahs) {
    for (const ayah of surah.ayahs) {
      const zhEntry = cachedZhMap
        ? resolveMukhtasarFromMap(cachedZhMap, 'zh', surah.id, ayah.ayah)
        : null;
      const enEntry = cachedEnMap
        ? resolveMukhtasarFromMap(cachedEnMap, 'en', surah.id, ayah.ayah)
        : null;

      const matchesBn =
        ayah.text.normalize('NFC').toLowerCase().includes(q) ||
        ayah.displayNumber.includes(q) ||
        String(ayah.ayah) === qEn;

      const matchesZh =
        Boolean(zhEntry?.text && zhEntry.text.includes(q.trim())) ||
        (hasChineseQuery && formatDigitsByLang(ayah.ayah, 'zh') === q.trim());

      const matchesEn = Boolean(
        enEntry?.text && enEntry.text.toLowerCase().includes(q)
      );

      const matchesAr =
        hasArabicQuery &&
        qAr.length >= 2 &&
        ayah.arabicText != null &&
        normalizeArabicForSearch(ayah.arabicText).includes(qAr);

      if (matchesBn || matchesZh || matchesEn || matchesAr) {
        results.push({
          suraId: surah.id,
          surahName: surah.name,
          surahSerialBn: surah.serialBn,
          ayah: ayah.ayah,
          displayNumber: ayah.displayNumber,
          text: zhEntry?.text && matchesZh ? zhEntry.text : enEntry?.text && matchesEn ? enEntry.text : ayah.text,
          arabicText: ayah.arabicText,
        });
        if (results.length >= limit) {
          return results;
        }
      }
    }
  }

  return results;
}

export function formatBengaliNumber(n: number): string {
  return String(n)
    .split('')
    .map((ch) => BN_DIGITS[Number(ch)] ?? ch)
    .join('');
}

export interface TextHighlightSegment {
  text: string;
  highlighted: boolean;
}

export interface PreviewWithHighlightsResult {
  segments: TextHighlightSegment[];
  truncatedStart: boolean;
  truncatedEnd: boolean;
}

const ARABIC_STRIP_CHAR_RE =
  /[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/;

function normalizeArabicChar(ch: string): string {
  if (ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ٱ') return 'ا';
  if (ch === 'ى' || ch === 'ي' || ch === 'ی') return 'ي';
  if (ch === 'ة' || ch === 'ہ' || ch === 'ۃ') return 'ه';
  if (ch === 'ک') return 'ك';
  return ch;
}

function findArabicMatchRanges(
  arabicText: string,
  query: string
): Array<[number, number]> {
  const qAr = normalizeArabicForSearch(query);
  if (qAr.length < 2 || !/[\u0600-\u06FF]/.test(qAr)) return [];

  const normChars: string[] = [];
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  for (let i = 0; i < arabicText.length; i++) {
    const ch = arabicText[i];
    if (ARABIC_STRIP_CHAR_RE.test(ch)) {
      if (normChars.length > 0 && normChars[normChars.length - 1] !== ' ') {
        origEnds[origEnds.length - 1] = i + 1;
      }
      continue;
    }
    if (/\s/.test(ch)) {
      if (normChars.length === 0 || normChars[normChars.length - 1] === ' ') {
        continue;
      }
      normChars.push(' ');
      origStarts.push(i);
      origEnds.push(i + 1);
      continue;
    }
    normChars.push(normalizeArabicChar(ch));
    origStarts.push(i);
    origEnds.push(i + 1);
  }

  while (normChars.length > 0 && normChars[normChars.length - 1] === ' ') {
    normChars.pop();
    origStarts.pop();
    origEnds.pop();
  }

  const normStr = normChars.join('');
  const ranges: Array<[number, number]> = [];
  let searchFrom = 0;

  while (searchFrom <= normStr.length - qAr.length) {
    const idx = normStr.indexOf(qAr, searchFrom);
    if (idx === -1) break;
    const origStart = origStarts[idx];
    const origEnd = origEnds[idx + qAr.length - 1];
    ranges.push([origStart, origEnd]);
    searchFrom = idx + qAr.length;
  }

  return ranges;
}

function buildWindowedSegments(
  text: string,
  ranges: Array<[number, number]>,
  maxLength: number
): PreviewWithHighlightsResult {
  let winStart = 0;
  let winEnd = text.length;

  if (text.length > maxLength) {
    if (ranges.length > 0) {
      const [firstStart, firstEnd] = ranges[0];
      if (firstEnd <= maxLength) {
        winStart = 0;
        const spaceIdx = text.lastIndexOf(' ', maxLength);
        winEnd = spaceIdx >= firstEnd ? spaceIdx : Math.min(text.length, Math.max(maxLength, firstEnd));
      } else {
        const span = firstEnd - firstStart;
        const pad = Math.max(36, Math.floor((maxLength - span) / 2));
        const rawStart = Math.max(0, firstStart - pad);
        if (rawStart > 0) {
          const nextSpace = text.indexOf(' ', rawStart);
          winStart =
            nextSpace !== -1 && nextSpace + 1 <= firstStart
              ? nextSpace + 1
              : rawStart;
        }
        const rawEnd = Math.min(text.length, winStart + maxLength);
        if (rawEnd < text.length) {
          const prevSpace = text.lastIndexOf(' ', rawEnd);
          winEnd = prevSpace >= firstEnd ? prevSpace : Math.max(rawEnd, firstEnd);
        } else {
          winEnd = rawEnd;
        }
      }
    } else {
      const spaceIdx = text.lastIndexOf(' ', maxLength);
      winEnd = spaceIdx > maxLength * 0.6 ? spaceIdx : maxLength;
    }
  }

  const segments: TextHighlightSegment[] = [];
  let cursor = winStart;

  for (const [rawS, rawE] of ranges) {
    const s = Math.max(winStart, rawS);
    const e = Math.min(winEnd, rawE);
    if (e <= s) continue;
    if (s > cursor) {
      segments.push({ text: text.slice(cursor, s), highlighted: false });
    }
    segments.push({ text: text.slice(s, e), highlighted: true });
    cursor = e;
  }

  if (cursor < winEnd) {
    segments.push({ text: text.slice(cursor, winEnd), highlighted: false });
  }

  return {
    segments,
    truncatedStart: winStart > 0,
    truncatedEnd: winEnd < text.length,
  };
}

export function getArabicPreviewWithHighlights(
  arabicText: string,
  query: string,
  maxLength = 380
): PreviewWithHighlightsResult {
  const ranges = findArabicMatchRanges(arabicText, query);
  return buildWindowedSegments(arabicText, ranges, maxLength);
}

export function getBengaliPreviewWithHighlights(
  text: string,
  query: string,
  maxLength = 260
): PreviewWithHighlightsResult {
  const nfcText = text.normalize('NFC');
  const q = query.trim().normalize('NFC');
  const isTextQuery =
    q.length >= 2 &&
    !/^[0-9০-৯٠-٩〇零一二两兩三四五六七八九十百千\s:ঃ-]+$/.test(q) &&
    !/[\u0600-\u06FF]/.test(q);

  if (!isTextQuery) {
    return buildWindowedSegments(nfcText, [], maxLength);
  }

  const lowerText = nfcText.toLowerCase();
  const lowerQuery = q.toLowerCase();
  const ranges: Array<[number, number]> = [];
  let from = 0;

  while (from <= lowerText.length - lowerQuery.length) {
    const idx = lowerText.indexOf(lowerQuery, from);
    if (idx === -1) break;
    ranges.push([idx, idx + lowerQuery.length]);
    from = idx + lowerQuery.length;
  }

  return buildWindowedSegments(nfcText, ranges, maxLength);
}

function normalizeLatinSurahQuery(input: string): string {
  return input
    .toLowerCase()
    .replace(/['‘’`]/g, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripSurahPrefixEn(norm: string): string {
  return norm
    .replace(/^(?:surah|sura)\s+/i, '')
    .replace(/^(?:al|an|ar|as|at|az|ash|adh|ad)\s+/i, '')
    .trim();
}

export function getSurahExtraInfo(surahId: number): SurahNameEntry | undefined {
  return SURAH_NAMES_BY_ID[surahId];
}

export function matchesSurahQuery(surah: MergedSurah, query: string): boolean {
  const qRaw = query.trim();
  if (!qRaw) return true;

  const qNfc = qRaw.normalize('NFC').toLowerCase();
  const qEnDigits = toEnglishDigits(qNfc);

  // Bengali name / meaning / serial number / English, Arabic, or Chinese digit serial
  if (
    surah.name.normalize('NFC').toLowerCase().includes(qNfc) ||
    surah.nameMeaning.normalize('NFC').toLowerCase().includes(qNfc) ||
    surah.serialBn.includes(qNfc) ||
    String(surah.id) === qEnDigits
  ) {
    return true;
  }

  const entry = SURAH_NAMES_BY_ID[surah.id];
  const meaningEntry = SURAH_MEANINGS_BY_ID[surah.id];
  if (!entry) return false;

  // Chinese Surah name & meaning match
  if (/[\u4E00-\u9FFF]/.test(qRaw)) {
    const qZh = qRaw.replace(/^第/, '').replace(/章$/, '').trim();
    const targetZh = entry.zh ?? '';
    const meaningZh = meaningEntry?.zh ?? '';
    if (
      (targetZh && (targetZh.includes(qRaw) || (qZh.length >= 1 && targetZh.includes(qZh)))) ||
      (meaningZh && meaningZh.includes(qRaw))
    ) {
      return true;
    }
  }

  // Arabic Surah name & meaning match
  if (/[\u0600-\u06FF]/.test(qRaw)) {
    const qAr = normalizeArabicForSearch(qRaw).replace(/^(?:سوره|سورة)\s+/, '').trim();
    const targetAr = normalizeArabicForSearch(entry.ar);
    const targetNoAl = targetAr.startsWith('ال') ? targetAr.slice(2) : targetAr;
    const qNoAl = qAr.startsWith('ال') ? qAr.slice(2) : qAr;

    if (qAr.length === 1) {
      if (targetAr === qAr) return true;
    } else if (qAr.length >= 2) {
      if (
        targetAr.includes(qAr) ||
        (qNoAl.length >= 2 && targetNoAl.includes(qNoAl)) ||
        (meaningEntry && normalizeArabicForSearch(meaningEntry.ar).includes(qAr))
      ) {
        return true;
      }
    }
  }

  // English Surah name, aliases & meaning match
  if (/[a-z]/i.test(qRaw)) {
    const qLat = normalizeLatinSurahQuery(qRaw);
    const qBase = stripSurahPrefixEn(qLat);
    const candidates = [
      entry.en,
      ...(entry.aliases ?? []),
      ...(meaningEntry ? [meaningEntry.en] : []),
    ];

    for (const candidate of candidates) {
      const cLat = normalizeLatinSurahQuery(candidate);
      const cBase = stripSurahPrefixEn(cLat);
      if (qLat.length >= 3 && cLat.includes(qLat)) {
        return true;
      }
      if (qBase.length >= 2 && (cBase.includes(qBase) || cLat === qLat)) {
        return true;
      }
    }
  }

  return false;
}

export function resolveAyahTargetNumber(
  surah: MergedSurah,
  requestedAyah: number
): number {
  const maxAyah = surah.ayahCount || surah.ayahs.length || 1;
  const clamped = Math.max(1, Math.min(maxAyah, Math.floor(requestedAyah)));
  const direct = surah.ayahs.find((a) => a.ayah === clamped);
  if (direct) return direct.ayah;
  const inParts = surah.ayahs.find((a) =>
    a.arabicParts?.some((p) => p.ayah === clamped)
  );
  if (inParts) return inParts.ayah;
  return surah.ayahs[0]?.ayah ?? clamped;
}
