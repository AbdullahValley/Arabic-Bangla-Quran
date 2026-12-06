export interface RawSurah {
  সিরিয়াল_নম্বর: string;
  নাম: string;
  ধরন: string;
  আয়াত_সংখ্যা: string;
  নামের_অর্থ: string;
}

export interface RawAyah {
  sura: number;
  ayah: number;
  text: string;
  group?: string;
}

export interface ArabicVersePart {
  ayah: number;
  ayahAr: string;
  text: string;
}

export type ArabicVerseMap = Record<string, string>;

export interface MergedAyah {
  ayah: number;
  displayNumber: string;
  group?: string;
  text: string;
  arabicText?: string;
  arabicParts?: ArabicVersePart[];
}

export interface MergedSurah {
  id: number;
  serialBn: string;
  name: string;
  revelationType: string;
  ayahCount: number;
  ayahCountBn: string;
  nameMeaning: string;
  hasBismillah: boolean;
  ayahs: MergedAyah[];
}

export type ThemeMode = 'paper' | 'white' | 'dark';
export type ReadingLayout = 'book' | 'verse';
export type ActiveView = 'reader' | 'index';
export type PdfPageSize = 'B5' | 'A5' | 'A4';

export interface BookmarkItem {
  suraId: number;
  ayah: number;
  displayNumber: string;
  surahName: string;
  snippet: string;
  savedAt: number;
}

export interface SearchMatch {
  suraId: number;
  surahName: string;
  surahSerialBn: string;
  ayah: number;
  displayNumber: string;
  text: string;
  arabicText?: string;
}
