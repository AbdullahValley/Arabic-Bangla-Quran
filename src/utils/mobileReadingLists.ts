import type {
  FavoriteAyahItem,
  LastReadAyahItem,
  MergedSurah,
  TafsirLanguage,
} from '../types/quran';
import { formatDigitsByLang } from './quranMerge';
import { getLocalizedSurahName } from './surahMeanings';

export const MAX_LAST_READ_AYAHS = 5;
export const MAX_FAVORITE_AYAHS = 10;

const STORAGE_LAST_READ_AYAHS = 'tadabbur_last_read_ayahs_v1';
const STORAGE_FAVORITE_AYAHS = 'tadabbur_favorite_ayahs_v1';

export const DEFAULT_FAVORITE_AYAHS: readonly FavoriteAyahItem[] = [
  { surahId: 2, ayahNumber: 255 },
  { surahId: 1, ayahNumber: 1 },
  { surahId: 67, ayahNumber: 1 },
  { surahId: 18, ayahNumber: 10 },
  { surahId: 36, ayahNumber: 1 },
  { surahId: 2, ayahNumber: 286 },
  { surahId: 94, ayahNumber: 5 },
  { surahId: 112, ayahNumber: 1 },
  { surahId: 55, ayahNumber: 13 },
  { surahId: 13, ayahNumber: 28 },
];

function isValidPair(surahId: unknown, ayahNumber: unknown): boolean {
  return (
    typeof surahId === 'number' &&
    Number.isInteger(surahId) &&
    surahId >= 1 &&
    surahId <= 114 &&
    typeof ayahNumber === 'number' &&
    Number.isInteger(ayahNumber) &&
    ayahNumber >= 1 &&
    ayahNumber <= 286
  );
}

export function loadLastReadAyahs(fallbackSurahId: number): LastReadAyahItem[] {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(STORAGE_LAST_READ_AYAHS);
      if (raw !== null) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const seenSurahs = new Set<number>();
          const valid: LastReadAyahItem[] = [];
          for (const item of parsed) {
            if (!item || typeof item !== 'object') continue;
            const candidate = item as LastReadAyahItem;
            if (!isValidPair(candidate.surahId, candidate.ayahNumber)) continue;
            if (seenSurahs.has(candidate.surahId)) continue;
            seenSurahs.add(candidate.surahId);
            valid.push(candidate);
            if (valid.length >= MAX_LAST_READ_AYAHS) break;
          }
          if (valid.length > 0) {
            return valid;
          }
        }
      }
    } catch {
      // Ignore malformed stored JSON
    }
  }
  const safeSurahId =
    fallbackSurahId >= 1 && fallbackSurahId <= 114 ? fallbackSurahId : 1;
  return [{ surahId: safeSurahId, ayahNumber: 1, updatedAt: Date.now() }];
}

export function saveLastReadAyahs(items: LastReadAyahItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      STORAGE_LAST_READ_AYAHS,
      JSON.stringify(items.slice(0, MAX_LAST_READ_AYAHS))
    );
  } catch {
    // Ignore storage write errors
  }
}

export function upsertLastReadAyah(
  list: LastReadAyahItem[],
  surahId: number,
  ayahNumber: number
): LastReadAyahItem[] {
  if (!isValidPair(surahId, ayahNumber)) return list;
  const filtered = list.filter((item) => item.surahId !== surahId);
  return [
    { surahId, ayahNumber, updatedAt: Date.now() },
    ...filtered,
  ].slice(0, MAX_LAST_READ_AYAHS);
}

export function loadFavoriteAyahs(): FavoriteAyahItem[] {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(STORAGE_FAVORITE_AYAHS);
      if (raw !== null) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const seen = new Set<string>();
          const valid: FavoriteAyahItem[] = [];
          for (const item of parsed) {
            if (!item || typeof item !== 'object') continue;
            const candidate = item as FavoriteAyahItem;
            if (!isValidPair(candidate.surahId, candidate.ayahNumber)) continue;
            const key = `${candidate.surahId}:${candidate.ayahNumber}`;
            if (seen.has(key)) continue;
            seen.add(key);
            valid.push({
              surahId: candidate.surahId,
              ayahNumber: candidate.ayahNumber,
            });
            if (valid.length >= MAX_FAVORITE_AYAHS) break;
          }
          return valid;
        }
      }
    } catch {
      // Ignore malformed stored JSON
    }
  }
  return DEFAULT_FAVORITE_AYAHS.map((item) => ({ ...item }));
}

export function saveFavoriteAyahs(items: FavoriteAyahItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      STORAGE_FAVORITE_AYAHS,
      JSON.stringify(items.slice(0, MAX_FAVORITE_AYAHS))
    );
  } catch {
    // Ignore storage write errors
  }
}

export function formatSurahAyahLabel(
  surahs: MergedSurah[],
  surahId: number,
  ayahNumber: number,
  lang: TafsirLanguage = 'bn'
): string {
  const surah = surahs.find((s) => s.id === surahId);
  const name = surah
    ? getLocalizedSurahName(surah, lang)
    : lang === 'zh'
      ? `第${formatDigitsByLang(surahId, lang)}章`
      : `${lang === 'en' ? 'Surah' : lang === 'ar' ? 'سورة' : 'সূরা'} ${formatDigitsByLang(surahId, lang)}`;
  return `${name} ${formatDigitsByLang(surahId, lang)}:${formatDigitsByLang(ayahNumber, lang)}`;
}
