export type ReciterId = 'husary' | 'ayman_sowaid';

export interface ReciterInfo {
  id: ReciterId;
  shortNameBn: string;
  fullNameBn: string;
  everyAyahFolder: string;
}

export const DEFAULT_RECITER_ID: ReciterId = 'husary';

export const RECITERS: readonly ReciterInfo[] = [
  {
    id: 'husary',
    shortNameBn: 'মাহমূদ খলিল হুসারি',
    fullNameBn: 'শাইখ মাহমূদ খলিল আল-হুসারি',
    everyAyahFolder: 'Husary_128kbps',
  },
  {
    id: 'ayman_sowaid',
    shortNameBn: 'আয়মান সুওয়াইদ',
    fullNameBn: 'ড. আয়মান রুশদী সুওয়াইদ',
    everyAyahFolder: 'Ayman_Sowaid_64kbps',
  },
] as const;

export function isValidReciterId(value: unknown): value is ReciterId {
  return value === 'husary' || value === 'ayman_sowaid';
}

export function getReciterInfo(id?: ReciterId | null): ReciterInfo {
  return RECITERS.find((r) => r.id === id) ?? RECITERS[0];
}

export interface AudioTarget {
  surahId: number;
  ayah: number;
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
