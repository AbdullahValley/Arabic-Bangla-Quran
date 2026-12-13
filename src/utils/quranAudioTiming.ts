import type { ReciterId } from '../types/audio';
import { tokenizeArabicAyah } from './arabicWords';

export interface WordTimingSegment {
  wordIndex: number; // 0-based index among API words
  startMs: number;
  endMs: number;
}

export interface AyahTimingEntry {
  wordCount: number;
  segments: WordTimingSegment[];
}

export type SurahWordSegmentsMap = Record<number, AyahTimingEntry>;

const WORD_SEGMENTS_CACHE_NAME = 'mukhtasar-quran-word-segments-v1';
const HUSARY_RECITATION_ID = 6;

const memoryCache = new Map<number, SurahWordSegmentsMap>();
const inflightRequests = new Map<number, Promise<SurahWordSegmentsMap | null>>();

function getChapterSegmentsUrl(surahId: number): string {
  return `https://api.quran.com/api/v4/recitations/${HUSARY_RECITATION_ID}/by_chapter/${surahId}?fields=segments&per_page=300`;
}

interface RawAudioFileItem {
  verse_key?: string;
  segments?: unknown[];
}

interface RawChapterRecitationResponse {
  audio_files?: RawAudioFileItem[];
}

function parseChapterResponse(data: RawChapterRecitationResponse): SurahWordSegmentsMap {
  const map: SurahWordSegmentsMap = {};
  const files = Array.isArray(data?.audio_files) ? data.audio_files : [];

  for (const item of files) {
    if (!item || typeof item.verse_key !== 'string') continue;
    const parts = item.verse_key.split(':');
    const ayahNum = Number(parts[1]);
    if (!Number.isFinite(ayahNum) || ayahNum <= 0) continue;

    const rawSegs = Array.isArray(item.segments) ? item.segments : [];
    const parsed: WordTimingSegment[] = [];
    let maxWordCount = 0;

    for (const seg of rawSegs) {
      if (!Array.isArray(seg) || seg.length < 4) continue;
      const wordPos = Number(seg[1]);
      const startMs = Number(seg[2]);
      const endMs = Number(seg[3]);
      if (
        !Number.isFinite(wordPos) ||
        !Number.isFinite(startMs) ||
        !Number.isFinite(endMs) ||
        wordPos < 1
      ) {
        continue;
      }
      if (wordPos > maxWordCount) maxWordCount = wordPos;
      parsed.push({
        wordIndex: wordPos - 1,
        startMs: Math.max(0, startMs),
        endMs: Math.max(startMs, endMs),
      });
    }

    if (parsed.length > 0) {
      parsed.sort((a, b) => a.startMs - b.startMs);
      map[ayahNum] = {
        wordCount: maxWordCount,
        segments: parsed,
      };
    }
  }

  return map;
}

export function getCachedSurahHusarySegments(
  surahId: number
): SurahWordSegmentsMap | null {
  return memoryCache.get(surahId) ?? null;
}

export async function loadSurahHusarySegments(
  surahId: number
): Promise<SurahWordSegmentsMap | null> {
  if (!Number.isFinite(surahId) || surahId < 1 || surahId > 114) {
    return null;
  }

  const cached = memoryCache.get(surahId);
  if (cached) return cached;

  const existingPromise = inflightRequests.get(surahId);
  if (existingPromise) return existingPromise;

  const url = getChapterSegmentsUrl(surahId);

  const task = (async (): Promise<SurahWordSegmentsMap | null> => {
    try {
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(WORD_SEGMENTS_CACHE_NAME);
          const match = await cache.match(url);
          if (match) {
            const json = (await match.json()) as RawChapterRecitationResponse;
            const parsed = parseChapterResponse(json);
            if (Object.keys(parsed).length > 0) {
              memoryCache.set(surahId, parsed);
              return parsed;
            }
          }
        } catch {
          // Ignore Cache API read errors
        }
      }

      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) return null;

      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(WORD_SEGMENTS_CACHE_NAME);
          await cache.put(url, res.clone());
        } catch {
          // Ignore Cache API write errors
        }
      }

      const json = (await res.json()) as RawChapterRecitationResponse;
      const parsed = parseChapterResponse(json);
      if (Object.keys(parsed).length > 0) {
        memoryCache.set(surahId, parsed);
        return parsed;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(surahId);
    }
  })();

  inflightRequests.set(surahId, task);
  return task;
}

const ARABIC_BASE_LETTER_RE = /[\u0621-\u064A\u0671]/g;
const ARABIC_LONG_VOWEL_RE = /[\u0627\u0648\u0649\u064A\u0670\u06E5\u06E6]/g;
const ARABIC_MADDAH_RE = /[\u0622\u0653]/g;
const ARABIC_SHADDA_RE = /\u0651/g;
const ARABIC_WAQF_HINT_RE = /[\u06D6-\u06DC]/;

function computeArabicWordWeight(word: string, isLastWord: boolean): number {
  const letters = (word.match(ARABIC_BASE_LETTER_RE) ?? []).length;
  const longVowels = (word.match(ARABIC_LONG_VOWEL_RE) ?? []).length;
  const maddah = (word.match(ARABIC_MADDAH_RE) ?? []).length;
  const shadda = (word.match(ARABIC_SHADDA_RE) ?? []).length;
  const hasWaqfHint = ARABIC_WAQF_HINT_RE.test(word) ? 1 : 0;

  const weight =
    Math.max(1.2, letters * 0.95) +
    longVowels * 0.65 +
    maddah * 2.4 +
    shadda * 0.75 +
    hasWaqfHint * 0.8 +
    (isLastWord ? 1.15 : 0);

  return Math.max(1, weight);
}

function estimatePhoneticWordIndex(
  words: string[],
  currentTimeMs: number,
  durationMs: number
): number | null {
  if (words.length === 0) return null;
  if (words.length === 1) return 0;
  if (durationMs <= 0) return 0;

  const leadMs = durationMs > 900 ? Math.min(200, durationMs * 0.04) : 0;
  const tailMs = durationMs > 900 ? Math.min(460, durationMs * 0.08) : 0;
  const spanMs = Math.max(200, durationMs - leadMs - tailMs);

  if (currentTimeMs < leadMs) return 0;
  if (currentTimeMs >= leadMs + spanMs) return words.length - 1;

  const weights = words.map((w, idx) =>
    computeArabicWordWeight(w, idx === words.length - 1)
  );
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const progressRatio = (currentTimeMs - leadMs) / spanMs;
  const targetWeight = progressRatio * totalWeight;

  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (targetWeight <= acc) {
      return i;
    }
  }
  return words.length - 1;
}

function mapApiWordIndexToLocal(
  apiWordIndex: number,
  apiWordCount: number,
  localWordCount: number
): number {
  if (localWordCount <= 1) return 0;
  if (apiWordCount <= 1 || apiWordCount === localWordCount) {
    return Math.min(localWordCount - 1, Math.max(0, apiWordIndex));
  }
  return Math.min(
    localWordCount - 1,
    Math.max(0, Math.round((apiWordIndex * (localWordCount - 1)) / (apiWordCount - 1)))
  );
}

function findSegmentIndexAtTime(
  segments: WordTimingSegment[],
  timeMs: number
): number {
  if (segments.length === 0) return -1;

  const first = segments[0];
  if (timeMs < first.startMs - 45) {
    return first.startMs <= 300 ? 0 : -1;
  }

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const next = segments[i + 1];

    if (timeMs >= seg.startMs - 45 && timeMs <= seg.endMs) {
      return i;
    }

    if (next && timeMs > seg.endMs && timeMs < next.startMs - 45) {
      return i;
    }
  }

  return segments.length - 1;
}

export function resolveActiveAudioWordIndex(params: {
  reciterId: ReciterId;
  arabicText: string | undefined;
  surahSegments: SurahWordSegmentsMap | null;
  ayahNumber: number;
  currentTimeMs: number;
  durationMs: number;
}): number | null {
  const {
    reciterId,
    arabicText,
    surahSegments,
    ayahNumber,
    currentTimeMs,
    durationMs,
  } = params;

  if (!arabicText) return null;
  const contentWords = tokenizeArabicAyah(arabicText).filter((t) => !t.isWaqf);
  const localWordCount = contentWords.length;
  if (localWordCount === 0) return null;

  const ayahTiming = surahSegments?.[ayahNumber];
  if (ayahTiming && ayahTiming.segments.length > 0) {
    const segs = ayahTiming.segments;

    if (reciterId === 'husary') {
      const idx = findSegmentIndexAtTime(segs, currentTimeMs);
      if (idx < 0) return null;
      return mapApiWordIndexToLocal(
        segs[idx].wordIndex,
        ayahTiming.wordCount,
        localWordCount
      );
    }

    // Scale Husary's Tajweed-accurate word rhythm proportionally onto another reciter's duration
    if (durationMs > 0) {
      const speechStart = segs[0].startMs;
      const speechEnd = segs[segs.length - 1].endMs;
      const refSpan = Math.max(1, speechEnd - speechStart);

      const leadMs = durationMs > 900 ? Math.min(220, durationMs * 0.04) : 0;
      const tailMs = durationMs > 900 ? Math.min(480, durationMs * 0.085) : 0;
      const targetSpan = Math.max(200, durationMs - leadMs - tailMs);

      const clampedRatio = Math.min(
        1,
        Math.max(0, (currentTimeMs - leadMs) / targetSpan)
      );
      const mappedRefMs = speechStart + clampedRatio * refSpan;
      const idx = findSegmentIndexAtTime(segs, mappedRefMs);
      if (idx >= 0) {
        return mapApiWordIndexToLocal(
          segs[idx].wordIndex,
          ayahTiming.wordCount,
          localWordCount
        );
      }
    }
  }

  return estimatePhoneticWordIndex(
    contentWords.map((t) => t.text),
    currentTimeMs,
    durationMs
  );
}
