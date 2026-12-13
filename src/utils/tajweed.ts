import type { ThemeMode } from '../types/quran';

export type TajweedRule =
  | 'madd-long'
  | 'madd-tabii'
  | 'ghunnah'
  | 'iqlab'
  | 'qalqalah'
  | 'silent';

export interface TajweedSegment {
  text: string;
  rule: TajweedRule | null;
}

export interface TajweedWordToken {
  text: string;
  isWaqf: boolean;
  wordIndex: number; // 0-based index among non-waqf clickable words; -1 if waqf
  segments: TajweedSegment[];
}

export interface TajweedAnalysisResult {
  segments: TajweedSegment[];
  tokens: TajweedWordToken[];
}

const STANDALONE_WAQF_REGEX = /^[\u06D6-\u06ED\u0615-\u061E]+$/;
const COMBINING_MARK_REGEX =
  /[\u064B-\u0656\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7-\u06E9\u06EC]/;

const HAS_VOWEL_OR_SUKOON_OR_SHADDA_REGEX = /[\u064B-\u0652]/;
const HAS_TANWEEN_REGEX = /[\u064B-\u064D]/;
const FATHA = '\u064E';
const DAMMA = '\u064F';
const KASRA = '\u0650';
const SHADDA = '\u0651';
const SUKOON = '\u0652';
const MADDAH = '\u0653';
const SMALL_ALEF = '\u0670';
const SUB_ALEF = '\u0656';
const IQLAB_MEEM = '\u06E2';
const SMALL_HIGH_ZERO = '\u06E0';
const SMALL_HIGH_YEH = '\u06E7';
const SMALL_HIGH_NOON = '\u06E8';
const SMALL_WAW = '\u06E5';
const SMALL_YEH = '\u06E6';
const HAMZATUL_WASL = '\u0671';

const QALQALAH_LETTERS = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
const IDGHAM_GHUNNAH_LETTERS = new Set(['ي', 'ن', 'م', 'و']);
const IDGHAM_NO_GHUNNAH_LETTERS = new Set(['ل', 'ر']);
const IKHFA_LETTERS = new Set([
  'ت',
  'ث',
  'ج',
  'د',
  'ذ',
  'ز',
  'س',
  'ش',
  'ص',
  'ض',
  'ط',
  'ظ',
  'ف',
  'ق',
  'ك',
]);

const LIGHT_COLORS: Record<TajweedRule, string> = {
  'madd-long': '#C81E1E',
  'madd-tabii': '#C25E00',
  ghunnah: '#15803D',
  iqlab: '#0F766E',
  qalqalah: '#1D4ED8',
  silent: '#8C857B',
};

const DARK_COLORS: Record<TajweedRule, string> = {
  'madd-long': '#F87171',
  'madd-tabii': '#FBBF24',
  ghunnah: '#4ADE80',
  iqlab: '#2DD4BF',
  qalqalah: '#60A5FA',
  silent: '#78716C',
};

export function getTajweedRuleColor(
  rule: TajweedRule | null,
  theme: ThemeMode
): string | undefined {
  if (!rule) return undefined;
  return theme === 'dark' ? DARK_COLORS[rule] : LIGHT_COLORS[rule];
}

interface ParsedCluster {
  tokenIndex: number;
  base: string;
  marks: string;
  raw: string;
  rule: TajweedRule | null;
}

function splitWordIntoClusters(word: string, tokenIndex: number): ParsedCluster[] {
  const clusters: ParsedCluster[] = [];
  let i = 0;
  while (i < word.length) {
    const base = word[i];
    let j = i + 1;
    while (j < word.length && COMBINING_MARK_REGEX.test(word[j])) {
      j += 1;
    }
    const marks = word.slice(i + 1, j);
    clusters.push({
      tokenIndex,
      base,
      marks,
      raw: word.slice(i, j),
      rule: null,
    });
    i = j;
  }
  return clusters;
}

function normalizeLetterForRule(base: string): string {
  if (base === 'أ' || base === 'إ' || base === 'آ' || base === 'ٱ') return 'ا';
  return base;
}

function mergeSegments(
  items: Array<{ text: string; rule: TajweedRule | null }>
): TajweedSegment[] {
  const out: TajweedSegment[] = [];
  for (const item of items) {
    if (!item.text) continue;
    const prev = out[out.length - 1];
    if (prev && prev.rule === item.rule) {
      prev.text += item.text;
    } else {
      out.push({ text: item.text, rule: item.rule });
    }
  }
  return out;
}

export function analyzeArabicTajweed(text: string): TajweedAnalysisResult {
  const rawTokens = text.trim().split(/\s+/).filter(Boolean);
  if (rawTokens.length === 0) {
    return { segments: [], tokens: [] };
  }

  let nextWordIdx = 0;
  const tokenMeta = rawTokens.map((tok) => {
    const isWaqf = STANDALONE_WAQF_REGEX.test(tok);
    const wordIndex = isWaqf ? -1 : nextWordIdx++;
    return { text: tok, isWaqf, wordIndex };
  });

  const clustersByToken: ParsedCluster[][] = tokenMeta.map((meta, tIdx) =>
    meta.isWaqf ? [] : splitWordIntoClusters(meta.text, tIdx)
  );

  // Build flat stream of non-waqf clusters with word-break tracking
  const flat: ParsedCluster[] = [];
  for (let t = 0; t < clustersByToken.length; t++) {
    for (const c of clustersByToken[t]) {
      flat.push(c);
    }
  }

  const hasWaqfBetweenTokens = (startTok: number, endTok: number): boolean => {
    for (let t = startTok + 1; t < endTok; t++) {
      if (tokenMeta[t].isWaqf) return true;
    }
    return false;
  };

  // Helper: find next cluster index across non-waqf boundaries (do NOT cross standalone waqf marks)
  const findNextPronouncedClusterIdx = (
    fromIdx: number,
    skipSilentTanweenSeat: boolean
  ): number | null => {
    let cur = fromIdx + 1;
    if (cur >= flat.length) return null;

    if (
      skipSilentTanweenSeat &&
      flat[cur].tokenIndex === flat[fromIdx].tokenIndex &&
      (flat[cur].base === 'ا' || flat[cur].base === 'ى') &&
      flat[cur].marks === ''
    ) {
      cur += 1;
      if (cur >= flat.length) return null;
    }

    if (hasWaqfBetweenTokens(flat[fromIdx].tokenIndex, flat[cur].tokenIndex)) {
      return null;
    }

    return cur;
  };

  const isFollowedByHamzatulWasl = (fromIdx: number): boolean => {
    let cur = fromIdx + 1;
    if (cur >= flat.length) return false;
    // Skip silent trailing Alif after plural Waw (e.g. عَمِلُوا ٱلصَّـٰلِحَـٰتِ)
    if (
      flat[cur].tokenIndex === flat[fromIdx].tokenIndex &&
      flat[cur].base === 'ا' &&
      flat[cur].marks === ''
    ) {
      cur += 1;
      if (cur >= flat.length) return false;
    }
    if (hasWaqfBetweenTokens(flat[fromIdx].tokenIndex, flat[cur].tokenIndex)) {
      return false;
    }
    return (
      flat[cur].tokenIndex !== flat[fromIdx].tokenIndex &&
      flat[cur].base === HAMZATUL_WASL
    );
  };

  for (let idx = 0; idx < flat.length; idx++) {
    const c = flat[idx];
    const prev = idx > 0 ? flat[idx - 1] : null;
    const sameWordPrev = prev && prev.tokenIndex === c.tokenIndex ? prev : null;
    const next = idx + 1 < flat.length ? flat[idx + 1] : null;
    const sameWordNext = next && next.tokenIndex === c.tokenIndex ? next : null;

    // 1. Long Madd (4-6 harakat): Maddah above (ٓ U+0653) or Alef Madda (آ)
    if (c.marks.includes(MADDAH) || c.base === 'آ') {
      c.rule = 'madd-long';
      // Keep Lam-Alif ligature colored uniformly so HarfBuzz never loses color on the ligature
      if (c.base === 'ا' && sameWordPrev && sameWordPrev.base === 'ل') {
        sameWordPrev.rule = 'madd-long';
      }
      continue;
    }

    // 2. Normal 2-count Uthmani Madd signs: Dagger Alef (ٰ), Subscript Alef (ٖ), Small High Yeh (ۧ), Madd Silah Sughra (ۥ / ۦ)
    if (
      c.marks.includes(SMALL_ALEF) ||
      c.marks.includes(SUB_ALEF) ||
      c.marks.includes(SMALL_HIGH_YEH) ||
      c.base === SMALL_WAW ||
      c.base === SMALL_YEH
    ) {
      const isAllahLam =
        c.base === 'ل' &&
        c.marks.includes(SHADDA) &&
        sameWordNext?.base === 'ه' &&
        sameWordPrev?.base === 'ل';
      if (!isAllahLam) {
        c.rule = 'madd-tabii';
        continue;
      }
    }

    // 3. Iqlab explicitly marked with small high Meem (ۢ U+06E2)
    if (c.marks.includes(IQLAB_MEEM)) {
      c.rule = 'iqlab';
      continue;
    }

    // 4. Small high Noon (ۨ U+06E8, e.g. نُـۨجِى 21:88) -> Ikhfa / Ghunnah
    if (c.marks.includes(SMALL_HIGH_NOON)) {
      c.rule = 'ghunnah';
      continue;
    }

    // 5. Ghunnah on Mushaddadah Noon / Meem (نّ / مّ)
    if ((c.base === 'ن' || c.base === 'م') && c.marks.includes(SHADDA)) {
      c.rule = 'ghunnah';
      continue;
    }

    // 6. Noon Sakin (bare ن without harakah/sukoon/shadda)
    if (c.base === 'ن' && !HAS_VOWEL_OR_SUKOON_OR_SHADDA_REGEX.test(c.marks)) {
      const targetIdx = findNextPronouncedClusterIdx(idx, false);
      if (targetIdx !== null) {
        const nextLetter = normalizeLetterForRule(flat[targetIdx].base);
        if (nextLetter === 'ب') {
          c.rule = 'iqlab';
          continue;
        }
        if (IDGHAM_GHUNNAH_LETTERS.has(nextLetter)) {
          c.rule = 'ghunnah';
          if (flat[targetIdx].rule === null) {
            flat[targetIdx].rule = 'ghunnah';
          }
          continue;
        }
        if (IDGHAM_NO_GHUNNAH_LETTERS.has(nextLetter)) {
          c.rule = 'silent';
          continue;
        }
        if (IKHFA_LETTERS.has(nextLetter)) {
          c.rule = 'ghunnah';
          continue;
        }
      }
    }

    // 7. Tanween (ً ٌ ٍ) before Iqlab / Idgham / Ikhfa
    if (HAS_TANWEEN_REGEX.test(c.marks)) {
      const targetIdx = findNextPronouncedClusterIdx(idx, true);
      if (targetIdx !== null) {
        const nextLetter = normalizeLetterForRule(flat[targetIdx].base);
        if (nextLetter === 'ب') {
          c.rule = 'iqlab';
          continue;
        }
        if (IDGHAM_GHUNNAH_LETTERS.has(nextLetter)) {
          c.rule = 'ghunnah';
          if (flat[targetIdx].rule === null) {
            flat[targetIdx].rule = 'ghunnah';
          }
          continue;
        }
        if (IDGHAM_NO_GHUNNAH_LETTERS.has(nextLetter)) {
          c.rule = 'silent';
          continue;
        }
        if (IKHFA_LETTERS.has(nextLetter)) {
          c.rule = 'ghunnah';
          continue;
        }
      }
    }

    // 8. Meem Sakin rules (bare م without harakah/sukoon/shadda): Ikhfa Shafawi (ب) / Idgham Shafawi (م)
    if (c.base === 'م' && !HAS_VOWEL_OR_SUKOON_OR_SHADDA_REGEX.test(c.marks)) {
      const targetIdx = findNextPronouncedClusterIdx(idx, false);
      if (targetIdx !== null) {
        const nextLetter = normalizeLetterForRule(flat[targetIdx].base);
        if (nextLetter === 'ب' || nextLetter === 'م') {
          c.rule = 'ghunnah';
          continue;
        }
      }
    }

    // 9. Qalqalah:
    // 9a. [ق ط ب ج د] with Sukoon (ْ U+0652)
    // 9b. Qalqalah Kubra on the final letter of the ayah when stopping
    if (
      QALQALAH_LETTERS.has(c.base) &&
      (c.marks.includes(SUKOON) || idx === flat.length - 1)
    ) {
      c.rule = 'qalqalah';
      continue;
    }

    // 10. Silent / Unpronounced Letters:
    // 10a. Mid-ayah Hamzatul Wasl (ٱ)
    if (c.base === HAMZATUL_WASL && idx > 0) {
      c.rule = 'silent';
      continue;
    }

    // 10b. Alif with upright rectangular zero (۠ U+06E0, e.g. أَنَا۠)
    if (c.marks.includes(SMALL_HIGH_ZERO)) {
      c.rule = 'silent';
      continue;
    }

    // 10c. Silent Alif after plural Waw (كَفَرُوا / تَوَاصَوْا)
    if (
      c.base === 'ا' &&
      c.marks === '' &&
      !sameWordNext &&
      sameWordPrev &&
      sameWordPrev.base === 'و' &&
      (sameWordPrev.marks === '' || sameWordPrev.marks === SUKOON)
    ) {
      c.rule = 'silent';
      continue;
    }

    // 10d. Silent Lam Shamsiyyah (bare ل after ٱ/ا before a shaddah sun letter, excluding الله ligature)
    if (
      c.base === 'ل' &&
      c.marks === '' &&
      sameWordPrev &&
      (sameWordPrev.base === HAMZATUL_WASL || sameWordPrev.base === 'ا') &&
      sameWordNext &&
      sameWordNext.marks.includes(SHADDA)
    ) {
      const afterNext =
        idx + 2 < flat.length && flat[idx + 2].tokenIndex === c.tokenIndex
          ? flat[idx + 2]
          : null;
      const isAllahWord = sameWordNext.base === 'ل' && afterNext?.base === 'ه';
      if (!isAllahWord) {
        c.rule = 'silent';
        continue;
      }
    }

    // 11. Natural 2-count Madd Tabi'i & Madd Arid lis-Sukun & Madd Leen:
    // 11a. Madd Alif (ا after Fatha), Madd Waw (و after Damma), Madd Yeh (ي/ى after Kasra)
    const isAlifMadd =
      c.base === 'ا' &&
      c.marks === '' &&
      Boolean(sameWordPrev && sameWordPrev.marks.includes(FATHA));
    const isWawMadd =
      c.base === 'و' &&
      c.marks === '' &&
      Boolean(sameWordPrev && sameWordPrev.marks.includes(DAMMA));
    const isYehMadd =
      (c.base === 'ي' || c.base === 'ى') &&
      c.marks === '' &&
      Boolean(sameWordPrev && sameWordPrev.marks.includes(KASRA));

    if (isAlifMadd || isWawMadd || isYehMadd) {
      // Dropped Madd before Hamzatul Wasl (Iltiqa as-Sakinayn, e.g. وَلَا ٱلضَّآلِّينَ, فِى ٱلْأَرْضِ, عَمِلُوا ٱلصَّـٰلِحَـٰتِ)
      const droppedBeforeWasl =
        (!sameWordNext ||
          (c.base === 'و' &&
            sameWordNext.base === 'ا' &&
            sameWordNext.marks === '' &&
            (idx + 2 >= flat.length || flat[idx + 2].tokenIndex !== c.tokenIndex))) &&
        isFollowedByHamzatulWasl(idx);

      if (droppedBeforeWasl) {
        if (!(isAlifMadd && sameWordPrev && sameWordPrev.base === 'ل')) {
          c.rule = 'silent';
        }
        continue;
      }

      c.rule = 'madd-tabii';
      // Color Lam-Alif ligature uniformly so HarfBuzz keeps the Madd color visible on لا
      if (isAlifMadd && sameWordPrev && sameWordPrev.base === 'ل') {
        sameWordPrev.rule = 'madd-tabii';
      }
      continue;
    }

    // 11b. Madd Iwad at end of ayah (Fathatan + trailing Alif, e.g. سَبَبًا, أَفْوَاجًا)
    if (
      idx === flat.length - 1 &&
      c.base === 'ا' &&
      c.marks === '' &&
      sameWordPrev &&
      sameWordPrev.marks.includes('\u064B')
    ) {
      c.rule = 'madd-tabii';
      continue;
    }

    // 11c. Madd Leen at end of ayah (وْ or يْ after Fatha right before the final letter of the ayah, e.g. قُرَيْشٍ, خَوْفٍ)
    if (
      (c.base === 'و' || c.base === 'ي') &&
      c.marks === SUKOON &&
      sameWordPrev &&
      sameWordPrev.marks.includes(FATHA) &&
      idx === flat.length - 2 &&
      sameWordNext !== null
    ) {
      c.rule = 'madd-tabii';
      continue;
    }
  }

  // Build per-token segments and full ayah segments
  const tokens: TajweedWordToken[] = tokenMeta.map((meta, tIdx) => {
    if (meta.isWaqf) {
      return {
        text: meta.text,
        isWaqf: true,
        wordIndex: -1,
        segments: [{ text: meta.text, rule: null }],
      };
    }
    const tokenClusters = clustersByToken[tIdx];
    const segments = mergeSegments(
      tokenClusters.map((cl) => ({ text: cl.raw, rule: cl.rule }))
    );
    return {
      text: meta.text,
      isWaqf: false,
      wordIndex: meta.wordIndex,
      segments,
    };
  });

  const fullParts: Array<{ text: string; rule: TajweedRule | null }> = [];
  for (let t = 0; t < tokens.length; t++) {
    if (t > 0) {
      fullParts.push({ text: ' ', rule: null });
    }
    for (const seg of tokens[t].segments) {
      fullParts.push(seg);
    }
  }

  return {
    segments: mergeSegments(fullParts),
    tokens,
  };
}
