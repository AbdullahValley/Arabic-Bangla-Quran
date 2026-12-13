import { toArabicDigits, toBengaliDigits } from './quranMerge';

export type RemoteTafsirLanguage = 'ar' | 'en';

interface RawMukhtasarObject {
  text: string;
  ayah_keys?: string[];
}

export type RawMukhtasarEntry = string | RawMukhtasarObject;
export type RawMukhtasarMap = Record<string, RawMukhtasarEntry>;

export interface MukhtasarTafsirResult {
  resolvedKey: string;
  text: string;
  ayahKeys?: string[];
}

const BASE_URL = import.meta.env.BASE_URL || '/';

const TAFSIR_ASSET_PATHS: Record<RemoteTafsirLanguage, string> = {
  ar: `${BASE_URL}assets/aistudio/Arabic-Mukhtasar_646145a4.json`,
  en: `${BASE_URL}assets/aistudio/English-Mukhtasar_8f30054e.json`,
};

const cachedMaps: Partial<Record<RemoteTafsirLanguage, RawMukhtasarMap>> = {};
const pendingLoads: Partial<
  Record<RemoteTafsirLanguage, Promise<RawMukhtasarMap>>
> = {};

function cleanMukhtasarText(rawText: string, lang: RemoteTafsirLanguage): string {
  let text = rawText
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");

  if (lang === 'en') {
    text = text
      .replace(/\u00AC\s*/g, '')
      .replace(/^\s*&\s*\d+\.\s*/, '');
  }

  return text
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function getCachedMukhtasarMap(
  lang: RemoteTafsirLanguage
): RawMukhtasarMap | null {
  return cachedMaps[lang] ?? null;
}

export async function loadMukhtasarMap(
  lang: RemoteTafsirLanguage
): Promise<RawMukhtasarMap> {
  const existing = cachedMaps[lang];
  if (existing) return existing;

  const inflight = pendingLoads[lang];
  if (inflight) return inflight;

  const promise = (async () => {
    const res = await fetch(TAFSIR_ASSET_PATHS[lang]);
    if (!res.ok) {
      throw new Error(
        lang === 'ar'
          ? 'আরবি তাফসীর ফাইল লোড করতে সমস্যা হয়েছে।'
          : 'ইংরেজি তাফসীর ফাইল লোড করতে সমস্যা হয়েছে।'
      );
    }
    const rawText = await res.text();
    if (rawText.trimStart().startsWith('<')) {
      throw new Error(
        lang === 'ar'
          ? 'আরবি তাফসীর JSON ফাইলটি সার্ভারে পাওয়া যায়নি (public/assets/aistudio/ ফোল্ডার যাচাই করুন)।'
          : 'ইংরেজি তাফসীর JSON ফাইলটি সার্ভারে পাওয়া যায়নি (public/assets/aistudio/ ফোল্ডার যাচাই করুন)।'
      );
    }
    const parsed = JSON.parse(rawText) as RawMukhtasarMap;
    cachedMaps[lang] = parsed;
    return parsed;
  })();

  pendingLoads[lang] = promise;
  try {
    return await promise;
  } finally {
    delete pendingLoads[lang];
  }
}

export function resolveMukhtasarFromMap(
  map: RawMukhtasarMap,
  lang: RemoteTafsirLanguage,
  surahId: number,
  ayahNumber: number
): MukhtasarTafsirResult | null {
  let key = `${surahId}:${ayahNumber}`;
  const visited = new Set<string>();

  for (let hop = 0; hop < 6; hop++) {
    if (visited.has(key)) return null;
    visited.add(key);

    const entry = map[key];
    if (!entry) return null;

    if (typeof entry === 'string') {
      key = entry;
      continue;
    }

    if (typeof entry.text === 'string') {
      return {
        resolvedKey: key,
        text: cleanMukhtasarText(entry.text, lang),
        ayahKeys: Array.isArray(entry.ayah_keys) ? entry.ayah_keys : undefined,
      };
    }

    return null;
  }

  return null;
}

export async function getMukhtasarEntry(
  lang: RemoteTafsirLanguage,
  surahId: number,
  ayahNumber: number
): Promise<MukhtasarTafsirResult | null> {
  const map = await loadMukhtasarMap(lang);
  return resolveMukhtasarFromMap(map, lang, surahId, ayahNumber);
}

function formatDigitByLang(num: number, digitLang: 'bn' | 'en' | 'ar'): string {
  if (digitLang === 'ar') return toArabicDigits(num);
  if (digitLang === 'en') return String(num);
  return toBengaliDigits(num);
}

export function formatAyahRangeByLang(
  partAyah: number,
  ayahKeys: string[] | undefined,
  digitLang: 'bn' | 'en' | 'ar'
): string {
  if (ayahKeys && ayahKeys.length > 1) {
    const nums = ayahKeys
      .map((k) => Number(k.split(':')[1]))
      .filter((n) => Number.isInteger(n) && n > 0)
      .sort((a, b) => a - b);

    if (nums.length >= 2) {
      const first = nums[0];
      const last = nums[nums.length - 1];
      if (first !== last) {
        return `${formatDigitByLang(first, digitLang)}-${formatDigitByLang(last, digitLang)}`;
      }
    }
  }

  return formatDigitByLang(partAyah, digitLang);
}

export function formatTafsirAyahDisplayBn(
  partAyah: number,
  ayahKeys?: string[]
): string {
  return formatAyahRangeByLang(partAyah, ayahKeys, 'bn');
}
