export interface AudioTarget {
  surahId: number;
  ayah: number;
}

export interface AudioConfig {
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
