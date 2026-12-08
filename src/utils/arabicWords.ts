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
