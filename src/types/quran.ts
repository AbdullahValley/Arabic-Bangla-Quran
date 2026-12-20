import { stripArabicHarakat } from '../utils/arabicWords';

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
export type TafsirLanguage = 'ar' | 'en' | 'bn' | 'zh';
export type ArabicFontId = 'nastaleeq' | 'madina';

export interface ArabicFontOption {
  id: ArabicFontId;
  labelBn: string;
  labelEn: string;
  labelAr: string;
  labelZh: string;
  descriptionBn: string;
  descriptionEn: string;
  descriptionAr: string;
  descriptionZh: string;
}

export const DEFAULT_ARABIC_FONT_ID: ArabicFontId = 'nastaleeq';

export const ARABIC_FONT_OPTIONS: readonly ArabicFontOption[] = [
  {
    id: 'nastaleeq',
    labelBn: 'নাস্তালিক খত',
    labelEn: 'Nastaleeq Script',
    labelAr: 'الخط النستعليق',
    labelZh: '纳斯塔利格体',
    descriptionBn: 'প্রচলিত ক্যালিগ্রাফিক ফন্ট',
    descriptionEn: 'Classic calligraphic font',
    descriptionAr: 'الخط الكلاسيكي الشائع',
    descriptionZh: '经典书法体',
  },
  {
    id: 'madina',
    labelBn: 'মাদানী উসমানি',
    labelEn: 'Madinah Uthmani',
    labelAr: 'مصحف المدينة العثماني',
    labelZh: '麦地那奥斯曼体',
    descriptionBn: 'মদীনা মুসহাফ',
    descriptionEn: 'Madinah Mushaf script',
    descriptionAr: 'خط مصحف المدينة المنورة',
    descriptionZh: '麦地那穆斯哈夫体',
  },
] as const;

export function isValidArabicFontId(value: unknown): value is ArabicFontId {
  return value === 'nastaleeq' || value === 'madina';
}

export function formatArabicTextForFont(
  text: string,
  fontId: ArabicFontId,
  showHarakat = true
): string {
  const formatted =
    fontId === 'madina'
      ? // 11:41 uses subscript alef (U+0656) in IndoPak source; Hafs Madina Mushaf uses Imalah dot (U+065C).
        text.replace(/\u0656/g, '\u065C')
      : text;
  if (!showHarakat) {
    return stripArabicHarakat(formatted);
  }
  return formatted;
}

export interface TafsirOption {
  id: TafsirLanguage;
  labelBn: string;
  labelEn: string;
  labelAr: string;
  labelZh: string;
  nativeLabel: string;
}

export const TAFSIR_LANGUAGES: TafsirOption[] = [
  { id: 'ar', labelBn: 'আরবি', labelEn: 'Arabic', labelAr: 'العربية', labelZh: '阿拉伯语', nativeLabel: 'العربية' },
  { id: 'en', labelBn: 'ইংরেজি', labelEn: 'English', labelAr: 'الإنجليزية', labelZh: '英语', nativeLabel: 'English' },
  { id: 'bn', labelBn: 'বাংলা', labelEn: 'Bengali', labelAr: 'البنغالية', labelZh: '孟加拉语', nativeLabel: 'বাংলা' },
  { id: 'zh', labelBn: 'চাইনিজ', labelEn: 'Chinese', labelAr: 'الصينية', labelZh: '中文', nativeLabel: '中文' },
];

export type TranslationLanguage = 'bn' | 'en' | 'ar' | 'zh';

export interface InlineTranslationOption {
  id: TranslationLanguage;
  labelBn: string;
  labelEn: string;
  labelAr: string;
  labelZh: string;
}

export const INLINE_TRANSLATION_OPTIONS: InlineTranslationOption[] = [
  { id: 'bn', labelBn: 'বাংলা', labelEn: 'Bengali', labelAr: 'البنغالية', labelZh: '孟加拉语' },
  { id: 'en', labelBn: 'ইংরেজি', labelEn: 'English', labelAr: 'الإنجليزية', labelZh: '英语' },
  { id: 'ar', labelBn: 'আরবি', labelEn: 'Arabic', labelAr: 'العربية', labelZh: '阿拉伯语' },
  { id: 'zh', labelBn: 'চাইনিজ', labelEn: 'Chinese', labelAr: 'الصينية', labelZh: '中文' },
];

export const DEFAULT_TRANSLATION_ORDER: TranslationLanguage[] = ['bn', 'en', 'ar', 'zh'];

export interface BookmarkItem {
  suraId: number;
  ayah: number;
  displayNumber: string;
  surahName: string;
  snippet: string;
  savedAt: number;
}

export interface LastReadAyahItem {
  surahId: number;
  ayahNumber: number;
  updatedAt: number;
}

export interface FavoriteAyahItem {
  surahId: number;
  ayahNumber: number;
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
  reasonKind?: 'adad' | 'sabab';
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
  synonyms?: string[];
  antonyms?: string[];
}
