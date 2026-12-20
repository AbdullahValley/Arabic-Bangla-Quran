export interface ArabicToken {
  text: string;
  isWaqf: boolean;
  wordIndex: number; // 0-based index among non-waqf clickable words; -1 if waqf
}

const STANDALONE_WAQF_REGEX = /^[\u06D6-\u06ED\u0615-\u061E]+$/;
const WAQF_STRIP_REGEX = /[\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED\u0615-\u061E]/g;

export function tokenizeArabicAyah(text: string): ArabicToken[] {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  let wordIdx = 0;
  return parts.map((tok) => {
    const isWaqf = STANDALONE_WAQF_REGEX.test(tok);
    if (isWaqf) {
      return { text: tok, isWaqf: true, wordIndex: -1 };
    }
    const currentIdx = wordIdx;
    wordIdx += 1;
    return { text: tok, isWaqf: false, wordIndex: currentIdx };
  });
}

export function stripArabicWaqf(text: string): string {
  return text.replace(WAQF_STRIP_REGEX, '').trim();
}

const HARAKAT_STRIP_REGEX =
  /[\u064B-\u0653\u0656-\u065F\u0670\u06DF-\u06E8\u06EA-\u06ED]/g;

/**
 * Strips Arabic harakat/tashkeel marks (fatha, kasra, damma, tanween, shadda,
 * sukun, maddah, dagger alef, small high/low marks, and stray tatweel) and
 * normalizes alef wasla to plain alef, while preserving base letters, hamza
 * carriers (ـٔ), small-letter carriers (ـۧ / ـۥ / ـۨ), and waqf pause marks
 * for accurate unvowelled reading in both IndoPak and Madina fonts.
 */
export function stripArabicHarakat(text: string): string {
  return text
    .replace(/\u0640\u06E7/g, '\u064A') // e.g., إِبْرَٰهِـۧمَ -> إبرهيم, ٱلنَّبِيِّـۧنَ -> النبيين
    .replace(/\u0640\u06E5/g, '\u0648') // e.g., لِيَسُـۥٓـُٔوا -> ليسوـٔوا
    .replace(/\u0640\u06E8/g, '\u0646') // e.g., نُـۨجِى -> ننجى
    .replace(/\u0670\u0654/g, '\u0640\u0654') // 2:72 فَٱدَّٰرَْٰٔتُمْ -> فادرـٔتم
    .replace(/\u0640(?!\u0654)/g, '') // strip tatweel except when carrying hamza above (ـٔ)
    .replace(HARAKAT_STRIP_REGEX, '')
    .replace(/\u0671/g, '\u0627');
}

export function pad3(num: number): string {
  return String(num).padStart(3, '0');
}

export function getQuranWbwAudioUrl(
  surahId: number,
  ayahNumber: number,
  wordIndexZeroBased: number
): string {
  return `https://audio.qurancdn.com/wbw/${pad3(surahId)}_${pad3(
    ayahNumber
  )}_${pad3(wordIndexZeroBased + 1)}.mp3`;
}
