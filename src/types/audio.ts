import type { TafsirLanguage } from './quran';

export type ReciterId = 'husary' | 'ayman_sowaid';

export interface ReciterInfo {
  id: ReciterId;
  shortNameBn: string;
  shortNameEn: string;
  shortNameAr: string;
  shortNameZh: string;
  fullNameBn: string;
  fullNameEn: string;
  fullNameAr: string;
  fullNameZh: string;
  everyAyahFolder: string;
}

export const DEFAULT_RECITER_ID: ReciterId = 'husary';

export const RECITERS: readonly ReciterInfo[] = [
  {
    id: 'husary',
    shortNameBn: 'মাহমূদ খলিল হুসারি',
    shortNameEn: 'Mahmoud Khalil Al-Husary',
    shortNameAr: 'محمود خليل الحصري',
    shortNameZh: '马哈茂德·哈利勒·胡萨里',
    fullNameBn: 'মাহমুদ খলিল আল-হুসারী',
    fullNameEn: 'Shaykh Mahmoud Khalil Al-Husary',
    fullNameAr: 'الشيخ محمود خليل الحصري',
    fullNameZh: '谢赫·马哈茂德·哈利勒·胡萨里',
    everyAyahFolder: 'Husary_128kbps',
  },
  {
    id: 'ayman_sowaid',
    shortNameBn: 'ড. আয়মান সুওয়াইদ',
    shortNameEn: 'Dr. Ayman Suwayd',
    shortNameAr: 'د. أيمن سويد',
    shortNameZh: '艾曼·苏韦德博士',
    fullNameBn: 'ড. আয়মান রুশদী সুওয়াইদ',
    fullNameEn: 'Dr. Ayman Rushdi Suwayd',
    fullNameAr: 'د. أيمن رشدي سويد',
    fullNameZh: '艾曼·鲁什迪·苏韦德博士',
    everyAyahFolder: 'Ayman_Sowaid_64kbps',
  },
] as const;

export function isValidReciterId(value: unknown): value is ReciterId {
  return value === 'husary' || value === 'ayman_sowaid';
}

export function getReciterInfo(id?: ReciterId | null): ReciterInfo {
  return RECITERS.find((r) => r.id === id) ?? RECITERS[0];
}

export function getReciterDisplayName(
  reciter: ReciterInfo,
  lang: TafsirLanguage,
  variant: 'short' | 'full' = 'short'
): string {
  if (lang === 'en') return variant === 'full' ? reciter.fullNameEn : reciter.shortNameEn;
  if (lang === 'ar') return variant === 'full' ? reciter.fullNameAr : reciter.shortNameAr;
  if (lang === 'zh') return variant === 'full' ? reciter.fullNameZh : reciter.shortNameZh;
  return variant === 'full' ? reciter.fullNameBn : reciter.shortNameBn;
}

export const BISMILLAH_AYAH = 0;

export interface AudioTarget {
  surahId: number;
  ayah: number; // BISMILLAH_AYAH (0) represents Bismillah recited before a Surah
}

export interface AudioConfig {
  reciterId: ReciterId;
  startSurahId: number;
  startAyah: number;
  endSurahId: number;
  endAyah: number;
  playbackRate: number;
  rangeRepeat: number; // 0 = unlimited
  ayahRepeat: number;
  streamWithoutDownload: boolean;
  scrollWhilePlaying: boolean;
}

export type AudioPlayMode = 'idle' | 'single' | 'range';
