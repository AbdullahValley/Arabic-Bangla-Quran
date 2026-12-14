export interface QcfV4Word {
  code: string;
  page: number;
  position: number;
  textUthmani: string;
}

export interface QcfV4Ayah {
  ayahNumber: number;
  words: QcfV4Word[];
  endMarker: { code: string; page: number } | null;
  pages: number[];
}

export type QcfV4SurahMap = Map<number, QcfV4Ayah>;

export type QcfV4PaletteMode =
  | 'tajweed-light'
  | 'tajweed-dark'
  | 'plain-light'
  | 'plain-dark'
  | 'active-light'
  | 'active-dark'
  | 'selected-light'
  | 'selected-dark';

/** Exact QCF V4 (p1) glyphs for Bismillah (1:1 words 1..4). */
export const QCF_V4_BISMILLAH_WORDS: readonly { code: string; page: number }[] = [
  { code: '\uFC41', page: 1 },
  { code: '\uFC42', page: 1 },
  { code: '\uFC43', page: 1 },
  { code: '\uFC44', page: 1 },
];

const QCF_CACHE_NAME = 'mukhtasar-quran-qcf-v4-v1';
const QCF_API_BASE = 'https://api.quran.com/api/v4/verses/by_chapter';
const QCF_FONT_BASE =
  'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2';

interface ApiWordPayload {
  position?: number;
  char_type_name?: string;
  code_v2?: string;
  v2_page?: number;
  page_number?: number;
  text_uthmani?: string;
}

interface ApiVersePayload {
  verse_number: number;
  v2_page?: number;
  page_number?: number;
  words?: ApiWordPayload[];
}

interface ApiChapterResponse {
  verses?: ApiVersePayload[];
  pagination?: {
    next_page?: number | null;
  };
}

const surahMapCache = new Map<number, QcfV4SurahMap>();
const surahPendingCache = new Map<number, Promise<QcfV4SurahMap | null>>();

const loadedPagesSet = new Set<number>();
const pageLoadPending = new Map<number, Promise<boolean>>();
const pageSampleGlyph = new Map<number, string>();

const ALL_PALETTE_INDICES_LIGHT_ACTIVE = Array.from(
  { length: 16 },
  (_, i) => `${i} #357A4A`
).join(', ');
const ALL_PALETTE_INDICES_DARK_ACTIVE = Array.from(
  { length: 16 },
  (_, i) => `${i} #34d399`
).join(', ');
const ALL_PALETTE_INDICES_LIGHT_SELECTED = Array.from(
  { length: 16 },
  (_, i) => `${i} #14532D`
).join(', ');
const ALL_PALETTE_INDICES_DARK_SELECTED = Array.from(
  { length: 16 },
  (_, i) => `${i} #6ee7b7`
).join(', ');

export function getQcfV4FontFamily(page: number): string {
  return `QCF_V4_p${page}`;
}

export function getQcfV4PaletteName(
  page: number,
  mode: QcfV4PaletteMode
): string {
  switch (mode) {
    case 'tajweed-light':
      return `--qcf-p${page}-tl`;
    case 'tajweed-dark':
      return `--qcf-p${page}-td`;
    case 'plain-light':
      return `--qcf-p${page}-pl`;
    case 'plain-dark':
      return `--qcf-p${page}-pd`;
    case 'active-light':
      return `--qcf-p${page}-al`;
    case 'active-dark':
      return `--qcf-p${page}-ad`;
    case 'selected-light':
      return `--qcf-p${page}-sl`;
    case 'selected-dark':
      return `--qcf-p${page}-sd`;
  }
}

export function isQcfV4PageFontLoaded(page: number): boolean {
  return loadedPagesSet.has(page);
}

export function getCachedQcfV4Surah(surahId: number): QcfV4SurahMap | null {
  return surahMapCache.get(surahId) ?? null;
}

function parseApiVersesToSurahMap(verses: ApiVersePayload[]): QcfV4SurahMap {
  const map: QcfV4SurahMap = new Map();

  for (const verse of verses) {
    const fallbackPage = verse.v2_page ?? verse.page_number ?? 1;
    const words: QcfV4Word[] = [];
    let endMarker: { code: string; page: number } | null = null;
    const pageSet = new Set<number>();

    for (const rawWord of verse.words ?? []) {
      const code = rawWord.code_v2 ?? '';
      if (!code) continue;
      const page =
        rawWord.v2_page ?? rawWord.page_number ?? fallbackPage ?? 1;
      pageSet.add(page);
      if (!pageSampleGlyph.has(page)) {
        pageSampleGlyph.set(page, code);
      }

      if (rawWord.char_type_name === 'end') {
        endMarker = { code, page };
      } else {
        words.push({
          code,
          page,
          position: rawWord.position ?? words.length + 1,
          textUthmani: rawWord.text_uthmani ?? '',
        });
      }
    }

    map.set(verse.verse_number, {
      ayahNumber: verse.verse_number,
      words,
      endMarker,
      pages: Array.from(pageSet),
    });
  }

  return map;
}

async function fetchChapterVerses(surahId: number): Promise<ApiVersePayload[]> {
  const cacheKey = `${QCF_API_BASE}/${surahId}?words=true&word_fields=code_v2,v2_page,text_uthmani&per_page=300`;

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(QCF_CACHE_NAME);
      const cached = await cache.match(cacheKey);
      if (cached) {
        const json = (await cached.json()) as ApiVersePayload[];
        if (Array.isArray(json) && json.length > 0) {
          return json;
        }
      }
    } catch {
      // Ignore cache read failures
    }
  }

  const allVerses: ApiVersePayload[] = [];
  let page = 1;
  while (true) {
    const url =
      page === 1 ? cacheKey : `${cacheKey}&page=${page}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`QCF V4 HTTP ${res.status}`);
    }
    const data = (await res.json()) as ApiChapterResponse;
    const chunk = Array.isArray(data.verses) ? data.verses : [];
    allVerses.push(...chunk);

    const nextPage = data.pagination?.next_page;
    if (!nextPage || nextPage <= page) {
      break;
    }
    page = nextPage;
  }

  if (typeof caches !== 'undefined' && allVerses.length > 0) {
    try {
      const cache = await caches.open(QCF_CACHE_NAME);
      await cache.put(
        cacheKey,
        new Response(JSON.stringify(allVerses), {
          headers: { 'Content-Type': 'application/json' },
        })
      );
    } catch {
      // Ignore cache write failures
    }
  }

  return allVerses;
}

export async function loadQcfV4Surah(
  surahId: number
): Promise<QcfV4SurahMap | null> {
  const existing = surahMapCache.get(surahId);
  if (existing) return existing;

  const pending = surahPendingCache.get(surahId);
  if (pending) return pending;

  const promise = fetchChapterVerses(surahId)
    .then((verses) => {
      const map = parseApiVersesToSurahMap(verses);
      if (map.size > 0) {
        surahMapCache.set(surahId, map);
      }
      return map.size > 0 ? map : null;
    })
    .catch(() => null)
    .finally(() => {
      surahPendingCache.delete(surahId);
    });

  surahPendingCache.set(surahId, promise);
  return promise;
}

function injectQcfV4PageStyle(page: number): void {
  if (typeof document === 'undefined') return;
  const styleId = `qcf-v4-style-p${page}`;
  if (document.getElementById(styleId)) return;

  const family = getQcfV4FontFamily(page);
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = `
@font-face {
  font-family: '${family}';
  src: url('${QCF_FONT_BASE}/p${page}.woff2') format('woff2');
  font-weight: normal;
  font-style: normal;
  font-display: swap;
}
@font-palette-values --qcf-p${page}-tl {
  font-family: '${family}';
  base-palette: 0;
}
@font-palette-values --qcf-p${page}-td {
  font-family: '${family}';
  base-palette: 1;
}
@font-palette-values --qcf-p${page}-pl {
  font-family: '${family}';
  base-palette: 3;
}
@font-palette-values --qcf-p${page}-pd {
  font-family: '${family}';
  base-palette: 4;
}
@font-palette-values --qcf-p${page}-al {
  font-family: '${family}';
  base-palette: 3;
  override-colors: ${ALL_PALETTE_INDICES_LIGHT_ACTIVE};
}
@font-palette-values --qcf-p${page}-ad {
  font-family: '${family}';
  base-palette: 4;
  override-colors: ${ALL_PALETTE_INDICES_DARK_ACTIVE};
}
@font-palette-values --qcf-p${page}-sl {
  font-family: '${family}';
  base-palette: 3;
  override-colors: ${ALL_PALETTE_INDICES_LIGHT_SELECTED};
}
@font-palette-values --qcf-p${page}-sd {
  font-family: '${family}';
  base-palette: 4;
  override-colors: ${ALL_PALETTE_INDICES_DARK_SELECTED};
}
[data-qcf-page="${page}"].qcf-grammar-plain-light:hover {
  font-palette: --qcf-p${page}-sl !important;
}
[data-qcf-page="${page}"].qcf-grammar-plain-dark:hover {
  font-palette: --qcf-p${page}-sd !important;
}
`;
  document.head.appendChild(style);
}

export async function ensureQcfV4PageFontLoaded(page: number): Promise<boolean> {
  if (loadedPagesSet.has(page)) return true;
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return false;
  }

  const pending = pageLoadPending.get(page);
  if (pending) return pending;

  const promise = (async () => {
    try {
      injectQcfV4PageStyle(page);
      const family = getQcfV4FontFamily(page);
      const sampleText = pageSampleGlyph.get(page) ?? '\uFC41';
      const loadedFaces = await document.fonts.load(
        `400 24px "${family}"`,
        sampleText
      );
      if (loadedFaces.length > 0) {
        await Promise.all(loadedFaces.map((f) => f.loaded));
        const ok = loadedFaces.some((f) => f.status === 'loaded');
        if (ok) {
          loadedPagesSet.add(page);
          return true;
        }
      }
      return false;
    } catch {
      return false;
    } finally {
      pageLoadPending.delete(page);
    }
  })();

  pageLoadPending.set(page, promise);
  return promise;
}

export async function preloadQcfV4Pages(
  pages: number[],
  onPageReady: (page: number) => void,
  signal: { cancelled: boolean }
): Promise<void> {
  const uniqueSorted = Array.from(new Set(pages)).sort((a, b) => a - b);
  const batchSize = 4;

  for (let i = 0; i < uniqueSorted.length; i += batchSize) {
    if (signal.cancelled) return;
    const batch = uniqueSorted.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (page) => {
        const ok = await ensureQcfV4PageFontLoaded(page);
        if (ok && !signal.cancelled) {
          onPageReady(page);
        }
      })
    );
  }
}

export function mapLocalWordIndexToQcf(
  localWordIndex: number,
  localWordCount: number,
  qcfWordCount: number
): number {
  if (qcfWordCount <= 1 || localWordCount <= 1) return 0;
  if (qcfWordCount === localWordCount) {
    return Math.max(0, Math.min(qcfWordCount - 1, localWordIndex));
  }
  const clamped = Math.max(0, Math.min(localWordCount - 1, localWordIndex));
  return Math.round((clamped * (qcfWordCount - 1)) / (localWordCount - 1));
}

export function mapQcfWordIndexToLocal(
  qcfWordIndex: number,
  qcfWordCount: number,
  localWordCount: number
): number {
  if (localWordCount <= 1 || qcfWordCount <= 1) return 0;
  if (qcfWordCount === localWordCount) {
    return Math.max(0, Math.min(localWordCount - 1, qcfWordIndex));
  }
  const clamped = Math.max(0, Math.min(qcfWordCount - 1, qcfWordIndex));
  return Math.round((clamped * (localWordCount - 1)) / (qcfWordCount - 1));
}

export interface QcfBulkVerse {
  surahId: number;
  ayah: number;
  page: number;
  wordCodes: string[];
}

const QCF_BULK_API_URL =
  'https://api.quran.com/api/v4/quran/verses/code_v2';
const QCF_V2_FONT_BASE =
  'https://verses.quran.foundation/fonts/quran/hafs/v2/woff2';

interface BulkApiVerse {
  verse_key: string;
  code_v2?: string;
  v2_page?: number;
}

interface BulkApiResponse {
  verses?: BulkApiVerse[];
}

let bulkVersesCache: Map<string, QcfBulkVerse> | null = null;
let bulkVersesPending: Promise<Map<string, QcfBulkVerse> | null> | null = null;

const pdfLoadedFonts = new Set<string>();
const pdfPendingFonts = new Map<string, Promise<boolean>>();
let cachedColrv1Support: boolean | null = null;
let cachedQcfV2Support: boolean | null = null;

export function getCachedAllQcfVersesBulk(): Map<string, QcfBulkVerse> | null {
  return bulkVersesCache;
}

function parseBulkVerses(verses: BulkApiVerse[]): Map<string, QcfBulkVerse> {
  const map = new Map<string, QcfBulkVerse>();
  for (const v of verses) {
    if (!v.verse_key || !v.code_v2 || !v.v2_page) continue;
    const colon = v.verse_key.indexOf(':');
    if (colon <= 0) continue;
    const surahId = Number(v.verse_key.slice(0, colon));
    const ayah = Number(v.verse_key.slice(colon + 1));
    if (!surahId || !ayah) continue;
    const tokens = v.code_v2.trim().split(/\s+/).filter(Boolean);
    // Strip the final end-of-ayah medallion glyph so our circular ayah badge is used
    const wordCodes = tokens.length > 1 ? tokens.slice(0, -1) : tokens;
    map.set(v.verse_key, {
      surahId,
      ayah,
      page: v.v2_page,
      wordCodes,
    });
  }
  return map;
}

export async function loadAllQcfVersesBulk(): Promise<
  Map<string, QcfBulkVerse> | null
> {
  if (bulkVersesCache) return bulkVersesCache;
  if (bulkVersesPending) return bulkVersesPending;

  bulkVersesPending = (async () => {
    try {
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(QCF_CACHE_NAME);
          const cached = await cache.match(QCF_BULK_API_URL);
          if (cached) {
            const json = (await cached.json()) as BulkApiVerse[];
            if (Array.isArray(json) && json.length > 0) {
              const map = parseBulkVerses(json);
              if (map.size > 0) {
                bulkVersesCache = map;
                return map;
              }
            }
          }
        } catch {
          // Ignore cache read failures
        }
      }

      const res = await fetch(QCF_BULK_API_URL);
      if (!res.ok) {
        throw new Error(`QCF bulk HTTP ${res.status}`);
      }
      const data = (await res.json()) as BulkApiResponse;
      const verses = Array.isArray(data.verses) ? data.verses : [];
      if (verses.length === 0) return null;

      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(QCF_CACHE_NAME);
          await cache.put(
            QCF_BULK_API_URL,
            new Response(JSON.stringify(verses), {
              headers: { 'Content-Type': 'application/json' },
            })
          );
        } catch {
          // Ignore cache write failures
        }
      }

      const map = parseBulkVerses(verses);
      if (map.size > 0) {
        bulkVersesCache = map;
        return map;
      }
      return null;
    } catch {
      return null;
    } finally {
      bulkVersesPending = null;
    }
  })();

  return bulkVersesPending;
}

export function getQcfPdfFontFamily(page: number, tajweed: boolean): string {
  return tajweed ? `QCF_PDF_V4_p${page}` : `QCF_PDF_V2_p${page}`;
}

export function isQcfPdfPageFontLoaded(
  page: number,
  tajweed: boolean
): boolean {
  return pdfLoadedFonts.has(getQcfPdfFontFamily(page, tajweed));
}

export async function ensureQcfPdfPageFontLoaded(
  page: number,
  tajweed: boolean
): Promise<boolean> {
  const family = getQcfPdfFontFamily(page, tajweed);
  if (pdfLoadedFonts.has(family)) return true;
  if (
    typeof document === 'undefined' ||
    typeof FontFace === 'undefined' ||
    !('fonts' in document)
  ) {
    return false;
  }

  const pending = pdfPendingFonts.get(family);
  if (pending) return pending;

  const fontUrl = tajweed
    ? `${QCF_FONT_BASE}/p${page}.woff2`
    : `${QCF_V2_FONT_BASE}/p${page}.woff2`;

  const promise = (async () => {
    try {
      let buffer: ArrayBuffer | null = null;
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(QCF_CACHE_NAME);
          const cached = await cache.match(fontUrl);
          if (cached) {
            buffer = await cached.arrayBuffer();
          }
        } catch {
          // Ignore cache read failures
        }
      }

      if (!buffer) {
        const res = await fetch(fontUrl);
        if (!res.ok) return false;
        const clone = res.clone();
        buffer = await res.arrayBuffer();
        if (typeof caches !== 'undefined') {
          try {
            const cache = await caches.open(QCF_CACHE_NAME);
            await cache.put(fontUrl, clone);
          } catch {
            // Ignore cache write failures
          }
        }
      }

      const face = new FontFace(family, buffer, {
        weight: '400',
        style: 'normal',
      });
      await face.load();
      document.fonts.add(face);
      pdfLoadedFonts.add(family);
      return true;
    } catch {
      return false;
    } finally {
      pdfPendingFonts.delete(family);
    }
  })();

  pdfPendingFonts.set(family, promise);
  return promise;
}

export async function loadQcfPdfPagesBatch(
  pages: number[],
  tajweed: boolean,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<number> {
  const unique = Array.from(new Set(pages)).sort((a, b) => a - b);
  const total = unique.length;
  let done = 0;

  const missing: number[] = [];
  for (const p of unique) {
    if (isQcfPdfPageFontLoaded(p, tajweed)) {
      done++;
    } else {
      missing.push(p);
    }
  }
  onProgress?.(done, total);

  const batchSize = 16;
  for (let i = 0; i < missing.length; i += batchSize) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const batch = missing.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (pg) => {
        await ensureQcfPdfPageFontLoaded(pg, tajweed);
        done++;
      })
    );
    onProgress?.(Math.min(done, total), total);
  }

  return done;
}

export function checkCanvasQcfSupport(tajweed: boolean): boolean {
  if (typeof document === 'undefined') return false;
  if (tajweed && cachedColrv1Support !== null) return cachedColrv1Support;
  if (!tajweed && cachedQcfV2Support !== null) return cachedQcfV2Support;
  if (!isQcfPdfPageFontLoaded(1, tajweed)) return false;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const family = getQcfPdfFontFamily(1, tajweed);
    ctx.clearRect(0, 0, 48, 48);
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `400 28px "${family}"`;
    // \uFC44 is word 4 of 1:1 (ٱلرَّحِيمِ), which contains colored madd/shaddah in COLRv1
    ctx.fillText('\uFC44', 24, 24);
    const data = ctx.getImageData(0, 0, 48, 48).data;
    let hasInk = false;
    let hasColor = false;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a > 20) {
        hasInk = true;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (Math.max(r, g, b) - Math.min(r, g, b) > 16) {
          hasColor = true;
          break;
        }
      }
    }
    if (tajweed) {
      cachedColrv1Support = hasInk && hasColor;
      return cachedColrv1Support;
    }
    cachedQcfV2Support = hasInk;
    return cachedQcfV2Support;
  } catch {
    return false;
  }
}
