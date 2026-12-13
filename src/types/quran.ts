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
export type ReadingLayout = 'book' | 'verse' | 'read';
export type ActiveView = 'reader' | 'index';
export type PdfPageSize = 'B5' | 'A5' | 'A4';
export type TafsirLanguage = 'ar' | 'en' | 'bn';

export interface TafsirOption {
  id: TafsirLanguage;
  labelBn: string;
}

export const TAFSIR_LANGUAGES: TafsirOption[] = [
  { id: 'ar', labelBn: 'আরবি' },
  { id: 'en', labelBn: 'ইংরেজি' },
  { id: 'bn', labelBn: 'বাংলা' },
];

export type TranslationDisplayMode = 'none' | 'bn' | 'en' | 'ar';

export interface TranslationDisplayOption {
  id: TranslationDisplayMode;
  labelBn: string;
}

export const TRANSLATION_DISPLAY_OPTIONS: TranslationDisplayOption[] = [
  { id: 'none', labelBn: 'সব অনুবাদ বন্ধ' },
  { id: 'bn', labelBn: 'বাংলা অনুবাদ চালু' },
  { id: 'en', labelBn: 'ইংরেজি অনুবাদ চালু' },
  { id: 'ar', labelBn: 'আরবি অনুবাদ চালু' },
];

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

export type GrammaticalCaseType =
  | 'marfu'
  | 'mansub'
  | 'majrur'
  | 'majzum'
  | 'mabni'
  | 'damir'
  | 'none';

export interface ArabicWordTarget {
  surahId: number;
  surahSerialBn: string;
  surahName: string;
  ayahNumber: number;
  ayahNumberAr: string;
  wordIndex: number; // 0-based among non-waqf content words in that ayah part
  word: string;
  fullAyahText: string;
}

export interface VerbDetails {
  babName: string;
  madi: string;
  mudari: string;
  amr: string;
  activeParticiple: string;
  passiveParticiple: string;
  masdar: string;
}

export interface ClauseWordItem {
  text: string;
  wordIndex: number;
  grammaticalCase: GrammaticalCaseType;
  isSelected: boolean;
}

export interface SentenceClauseInfo {
  clauseType: 'ismiyyah' | 'filiyyah';
  labelBn: string;
  labelAr: string;
  clauseArabic: string;
  clauseWords?: ClauseWordItem[];
  reasonBn: string;
}

export interface AlAsrColumn {
  segmentText: string;
  grammaticalCase: GrammaticalCaseType;
  halAlKalimah: string;
  hukmuha?: string;
  alamatuha?: string;
  reasonPrefix?: string;
  reasonHighlight?: string;
}

export interface WordGrammarAnalysis {
  word: string;
  meaningBn: string;
  partOfSpeechBn: string;
  partOfSpeechAr: string;
  grammaticalCase: GrammaticalCaseType;
  caseLabelBn: string;
  grammaticalRoleBn: string;
  grammaticalRoleAr: string;
  root: string;
  lemma: string;
  isVerb: boolean;
  verbDetails: VerbDetails;
  irabArabic: string;
  irabExplanationBn: string;
  morphologyArabic?: string;
  morphologyExplanationBn?: string;
  clauseInfo?: SentenceClauseInfo;
  alAsrView?: AlAsrColumn[];
}
