import type {
  ArabicVerseMap,
  ArabicVersePart,
  MergedAyah,
  MergedSurah,
  RawAyah,
  RawSurah,
  SearchMatch,
} from '../types/quran';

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

let cachedArabicMap: ArabicVerseMap | null = null;

export function toEnglishDigits(input: string | number): string {
  return String(input).replace(/[০-৯]/g, (d) => BN_TO_EN[d] ?? d);
}

export function toBengaliDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => EN_TO_BN[d] ?? d);
}

export function toArabicDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)] ?? d);
}

export function parseBengaliInt(input: string | number): number {
  const num = parseInt(toEnglishDigits(input).replace(/[^\d]/g, ''), 10);
  return Number.isNaN(num) ? 0 : num;
}

export function cleanAyahText(rawText: string): string {
  return rawText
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

export async function loadArabicQuranMap(): Promise<ArabicVerseMap> {
  if (cachedArabicMap) return cachedArabicMap;
  const res = await fetch('/assets/aistudio/arabic_indopak_6236.json?v=3');
  if (!res.ok) {
    throw new Error('কুরআনের আরবি ডেটা লোড করতে সমস্যা হয়েছে।');
  }
  const map = (await res.json()) as ArabicVerseMap;
  cachedArabicMap = map;
  return map;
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
        const ar = resolvedArabicMap[`${item.sura}:${verseNum}`];
        if (ar) {
          arabicParts.push({
            ayah: verseNum,
            ayahAr: toArabicDigits(verseNum),
            text: ar,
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
    fetch('/assets/aistudio/surahs_fa8c1836.json'),
    fetch('/assets/aistudio/ayahs_2a4ffc89.json'),
    loadArabicQuranMap(),
  ]);

  if (!surahRes.ok || !ayahRes.ok) {
    throw new Error('কুরআনের জেসন ফাইল লোড করতে সমস্যা হয়েছে।');
  }

  const [rawSurahs, rawAyahs] = (await Promise.all([
    surahRes.json(),
    ayahRes.json(),
  ])) as [RawSurah[], RawAyah[]];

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
  const q = query.trim().toLowerCase();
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
  const results: SearchMatch[] = [];

  for (const surah of surahs) {
    for (const ayah of surah.ayahs) {
      const matchesBn =
        ayah.text.toLowerCase().includes(q) ||
        ayah.displayNumber.includes(q) ||
        String(ayah.ayah) === qEn;

      const matchesAr =
        hasArabicQuery &&
        qAr.length >= 2 &&
        ayah.arabicText != null &&
        normalizeArabicForSearch(ayah.arabicText).includes(qAr);

      if (matchesBn || matchesAr) {
        results.push({
          suraId: surah.id,
          surahName: surah.name,
          surahSerialBn: surah.serialBn,
          ayah: ayah.ayah,
          displayNumber: ayah.displayNumber,
          text: ayah.text,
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
