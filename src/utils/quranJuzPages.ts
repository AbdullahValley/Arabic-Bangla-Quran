import type { MergedSurah, TafsirLanguage } from '../types/quran';
import {
  formatDigitsByLang,
  matchesSurahQuery,
  toArabicDigits,
  toBengaliDigits,
  toChineseDigits,
  toEnglishDigits,
} from './quranMerge';
import { getLocalizedSurahName } from './surahMeanings';

export interface JuzInfo {
  juzNumber: number;
  nameAr: string;
  nameBn: string;
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
  startPage: number;
  endPage: number;
  surahIds: number[];
}

export const JUZ_NAMES_EN: Record<number, string> = {
  1: 'Alif-Lam-Mim',
  2: 'Sayaqul',
  3: 'Tilka ar-Rusul',
  4: 'Lan Tanalu',
  5: 'Wal-Muhsanat',
  6: 'La Yuhibbullah',
  7: 'Wa Idha Sami‘u',
  8: 'Wa Law Annana',
  9: 'Qala al-Mala’u',
  10: 'Wa‘lamu',
  11: 'Ya‘tadhirun',
  12: 'Wa Ma Min Dabbah',
  13: 'Wa Ma Ubarri’u',
  14: 'Rubama',
  15: 'Subhana al-Ladhi',
  16: 'Qala Alam',
  17: 'Iqtaraba lin-Nas',
  18: 'Qad Aflaha',
  19: 'Wa Qala al-Ladhina',
  20: 'Amman Khalaqa',
  21: 'Utlu Ma Uhiya',
  22: 'Wa Man Yaqnut',
  23: 'Wa Ma Liya',
  24: 'Faman Azlamu',
  25: 'Ilayhi Yuraddu',
  26: 'Ha-Mim',
  27: 'Qala Fama Khatbukum',
  28: 'Qad Sami‘allahu',
  29: 'Tabaraka al-Ladhi',
  30: '‘Amma',
};

export const JUZ_NAMES_ZH: Record<number, string> = {
  1: '艾利夫·拉姆·米姆',
  2: '赛叶古鲁',
  3: '梯勒凯·鲁苏卢',
  4: '兰·台纳鲁',
  5: '瓦勒·穆哈赛纳图',
  6: '拉·尤希布拉胡',
  7: '瓦·伊扎·赛米乌',
  8: '瓦·劳·安奈纳',
  9: '嘎来勒·麦莱乌',
  10: '瓦阿莱穆',
  11: '叶阿泰济鲁乃',
  12: '瓦·马·敏·达白廷',
  13: '瓦·马·乌白勒里乌',
  14: '鲁白马',
  15: '苏卜哈奈勒莱齐',
  16: '嘎来·艾莱姆',
  17: '伊格泰赖白·林纳斯',
  18: '嘎德·艾弗莱哈',
  19: '瓦·嘎来勒莱齐乃',
  20: '安曼·海莱嘎',
  21: '乌特鲁·马·乌希叶',
  22: '瓦·曼·叶格努特',
  23: '瓦·马·里叶',
  24: '法曼·艾兹莱穆',
  25: '伊莱希·尤勒杜',
  26: '哈·米姆',
  27: '嘎来·法马·海特布库姆',
  28: '嘎德·赛米阿拉胡',
  29: '台巴赖凯勒莱齐',
  30: '安麦',
};

export function getJuzDisplayName(
  juz: Pick<JuzInfo, 'juzNumber' | 'nameBn' | 'nameAr'>,
  lang: TafsirLanguage
): string {
  if (lang === 'ar') return juz.nameAr;
  if (lang === 'en') return JUZ_NAMES_EN[juz.juzNumber] ?? juz.nameBn;
  if (lang === 'zh') return JUZ_NAMES_ZH[juz.juzNumber] ?? juz.nameBn;
  return juz.nameBn;
}

export interface MushafPageInfo {
  pageNumber: number;
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
  juzNumber: number;
}

export const TOTAL_JUZ_COUNT = 30;
export const TOTAL_MUSHAF_PAGES = 604;

export const QURAN_JUZS: readonly JuzInfo[] = [
  {
    "juzNumber": 1,
    "nameAr": "آلَمّ",
    "nameBn": "আলিফ-লাম-মীম",
    "startSurah": 1,
    "startAyah": 1,
    "endSurah": 2,
    "endAyah": 141,
    "startPage": 1,
    "endPage": 21,
    "surahIds": [
      1,
      2
    ]
  },
  {
    "juzNumber": 2,
    "nameAr": "سَيَقُولُ",
    "nameBn": "সায়াক্বূলু",
    "startSurah": 2,
    "startAyah": 142,
    "endSurah": 2,
    "endAyah": 252,
    "startPage": 22,
    "endPage": 41,
    "surahIds": [
      2
    ]
  },
  {
    "juzNumber": 3,
    "nameAr": "تِلْكَ الرُّسُلُ",
    "nameBn": "তিলকার রুসুল",
    "startSurah": 2,
    "startAyah": 253,
    "endSurah": 3,
    "endAyah": 92,
    "startPage": 42,
    "endPage": 62,
    "surahIds": [
      2,
      3
    ]
  },
  {
    "juzNumber": 4,
    "nameAr": "لَنْ تَنَالُوا",
    "nameBn": "লান তানালু",
    "startSurah": 3,
    "startAyah": 93,
    "endSurah": 4,
    "endAyah": 23,
    "startPage": 62,
    "endPage": 81,
    "surahIds": [
      3,
      4
    ]
  },
  {
    "juzNumber": 5,
    "nameAr": "وَالْمُحْصَنَاتُ",
    "nameBn": "ওয়াল মুহ্‌সানাত",
    "startSurah": 4,
    "startAyah": 24,
    "endSurah": 4,
    "endAyah": 147,
    "startPage": 82,
    "endPage": 101,
    "surahIds": [
      4
    ]
  },
  {
    "juzNumber": 6,
    "nameAr": "لَا يُحِبُّ اللّٰهُ",
    "nameBn": "লা ইউহিব্বুল্লাহ",
    "startSurah": 4,
    "startAyah": 148,
    "endSurah": 5,
    "endAyah": 81,
    "startPage": 102,
    "endPage": 121,
    "surahIds": [
      4,
      5
    ]
  },
  {
    "juzNumber": 7,
    "nameAr": "وَإِذَا سَمِعُوا",
    "nameBn": "ওয়া ইযা সামিউ",
    "startSurah": 5,
    "startAyah": 82,
    "endSurah": 6,
    "endAyah": 110,
    "startPage": 121,
    "endPage": 141,
    "surahIds": [
      5,
      6
    ]
  },
  {
    "juzNumber": 8,
    "nameAr": "وَلَوْ أَنَّنَا",
    "nameBn": "ওয়া লাও আন্নানা",
    "startSurah": 6,
    "startAyah": 111,
    "endSurah": 7,
    "endAyah": 87,
    "startPage": 142,
    "endPage": 161,
    "surahIds": [
      6,
      7
    ]
  },
  {
    "juzNumber": 9,
    "nameAr": "قَالَ الْمَلَأُ",
    "nameBn": "ক্বালাল মালাউ",
    "startSurah": 7,
    "startAyah": 88,
    "endSurah": 8,
    "endAyah": 40,
    "startPage": 162,
    "endPage": 181,
    "surahIds": [
      7,
      8
    ]
  },
  {
    "juzNumber": 10,
    "nameAr": "وَاعْلَمُوا",
    "nameBn": "ওয়া'লামূ",
    "startSurah": 8,
    "startAyah": 41,
    "endSurah": 9,
    "endAyah": 92,
    "startPage": 182,
    "endPage": 201,
    "surahIds": [
      8,
      9
    ]
  },
  {
    "juzNumber": 11,
    "nameAr": "يَعْتَذِرُونَ",
    "nameBn": "ইয়া'তাযিরূন",
    "startSurah": 9,
    "startAyah": 93,
    "endSurah": 11,
    "endAyah": 5,
    "startPage": 201,
    "endPage": 221,
    "surahIds": [
      9,
      10,
      11
    ]
  },
  {
    "juzNumber": 12,
    "nameAr": "وَمَا مِنْ دَابَّةٍ",
    "nameBn": "ওয়া মা মিন দাব্বাহ",
    "startSurah": 11,
    "startAyah": 6,
    "endSurah": 12,
    "endAyah": 52,
    "startPage": 222,
    "endPage": 241,
    "surahIds": [
      11,
      12
    ]
  },
  {
    "juzNumber": 13,
    "nameAr": "وَمَا أُبَرِّئُ",
    "nameBn": "ওয়া মা উবাররিউ",
    "startSurah": 12,
    "startAyah": 53,
    "endSurah": 14,
    "endAyah": 52,
    "startPage": 242,
    "endPage": 261,
    "surahIds": [
      12,
      13,
      14
    ]
  },
  {
    "juzNumber": 14,
    "nameAr": "رُبَمَا",
    "nameBn": "রুবামা",
    "startSurah": 15,
    "startAyah": 1,
    "endSurah": 16,
    "endAyah": 128,
    "startPage": 262,
    "endPage": 281,
    "surahIds": [
      15,
      16
    ]
  },
  {
    "juzNumber": 15,
    "nameAr": "سُبْحَانَ الَّذِي",
    "nameBn": "সুবহানাল্লাযী",
    "startSurah": 17,
    "startAyah": 1,
    "endSurah": 18,
    "endAyah": 74,
    "startPage": 282,
    "endPage": 301,
    "surahIds": [
      17,
      18
    ]
  },
  {
    "juzNumber": 16,
    "nameAr": "قَالَ أَلَمْ",
    "nameBn": "ক্বালা আলাম",
    "startSurah": 18,
    "startAyah": 75,
    "endSurah": 20,
    "endAyah": 135,
    "startPage": 302,
    "endPage": 321,
    "surahIds": [
      18,
      19,
      20
    ]
  },
  {
    "juzNumber": 17,
    "nameAr": "اقْتَرَبَ لِلنَّاسِ",
    "nameBn": "ইক্বতারাবা লিন্নাস",
    "startSurah": 21,
    "startAyah": 1,
    "endSurah": 22,
    "endAyah": 78,
    "startPage": 322,
    "endPage": 341,
    "surahIds": [
      21,
      22
    ]
  },
  {
    "juzNumber": 18,
    "nameAr": "قَدْ أَفْلَحَ",
    "nameBn": "ক্বাদ আফলাহা",
    "startSurah": 23,
    "startAyah": 1,
    "endSurah": 25,
    "endAyah": 20,
    "startPage": 342,
    "endPage": 361,
    "surahIds": [
      23,
      24,
      25
    ]
  },
  {
    "juzNumber": 19,
    "nameAr": "وَقَالَ الَّذِينَ",
    "nameBn": "ওয়া ক্বালাল্লাযীনা",
    "startSurah": 25,
    "startAyah": 21,
    "endSurah": 27,
    "endAyah": 55,
    "startPage": 362,
    "endPage": 381,
    "surahIds": [
      25,
      26,
      27
    ]
  },
  {
    "juzNumber": 20,
    "nameAr": "أَمَّنْ خَلَقَ",
    "nameBn": "আম্মান খালাক্বা",
    "startSurah": 27,
    "startAyah": 56,
    "endSurah": 29,
    "endAyah": 45,
    "startPage": 382,
    "endPage": 401,
    "surahIds": [
      27,
      28,
      29
    ]
  },
  {
    "juzNumber": 21,
    "nameAr": "اتْلُ مَا أُوحِيَ",
    "nameBn": "উতলু মা উহিয়া",
    "startSurah": 29,
    "startAyah": 46,
    "endSurah": 33,
    "endAyah": 30,
    "startPage": 402,
    "endPage": 421,
    "surahIds": [
      29,
      30,
      31,
      32,
      33
    ]
  },
  {
    "juzNumber": 22,
    "nameAr": "وَمَنْ يَقْنُتْ",
    "nameBn": "ওয়া মান ইয়াক্বনুত",
    "startSurah": 33,
    "startAyah": 31,
    "endSurah": 36,
    "endAyah": 27,
    "startPage": 422,
    "endPage": 441,
    "surahIds": [
      33,
      34,
      35,
      36
    ]
  },
  {
    "juzNumber": 23,
    "nameAr": "وَمَا لِيَ",
    "nameBn": "ওয়া মা লিয়া",
    "startSurah": 36,
    "startAyah": 28,
    "endSurah": 39,
    "endAyah": 31,
    "startPage": 442,
    "endPage": 461,
    "surahIds": [
      36,
      37,
      38,
      39
    ]
  },
  {
    "juzNumber": 24,
    "nameAr": "فَمَنْ أَظْلَمُ",
    "nameBn": "ফামান আযলামু",
    "startSurah": 39,
    "startAyah": 32,
    "endSurah": 41,
    "endAyah": 46,
    "startPage": 462,
    "endPage": 481,
    "surahIds": [
      39,
      40,
      41
    ]
  },
  {
    "juzNumber": 25,
    "nameAr": "إِلَيْهِ يُرَدُّ",
    "nameBn": "ইলাইহি ইউরুদ্দু",
    "startSurah": 41,
    "startAyah": 47,
    "endSurah": 45,
    "endAyah": 37,
    "startPage": 482,
    "endPage": 502,
    "surahIds": [
      41,
      42,
      43,
      44,
      45
    ]
  },
  {
    "juzNumber": 26,
    "nameAr": "حم",
    "nameBn": "হা-মীম",
    "startSurah": 46,
    "startAyah": 1,
    "endSurah": 51,
    "endAyah": 30,
    "startPage": 502,
    "endPage": 521,
    "surahIds": [
      46,
      47,
      48,
      49,
      50,
      51
    ]
  },
  {
    "juzNumber": 27,
    "nameAr": "قَالَ فَمَا خَطْبُكُمْ",
    "nameBn": "ক্বালা ফামা খাতবুকুম",
    "startSurah": 51,
    "startAyah": 31,
    "endSurah": 57,
    "endAyah": 29,
    "startPage": 522,
    "endPage": 541,
    "surahIds": [
      51,
      52,
      53,
      54,
      55,
      56,
      57
    ]
  },
  {
    "juzNumber": 28,
    "nameAr": "قَدْ سَمِعَ اللّٰهُ",
    "nameBn": "ক্বাদ সামিআল্লাহ",
    "startSurah": 58,
    "startAyah": 1,
    "endSurah": 66,
    "endAyah": 12,
    "startPage": 542,
    "endPage": 561,
    "surahIds": [
      58,
      59,
      60,
      61,
      62,
      63,
      64,
      65,
      66
    ]
  },
  {
    "juzNumber": 29,
    "nameAr": "تَبَارَكَ الَّذِي",
    "nameBn": "তাবারাকাল্লাযী",
    "startSurah": 67,
    "startAyah": 1,
    "endSurah": 77,
    "endAyah": 50,
    "startPage": 562,
    "endPage": 581,
    "surahIds": [
      67,
      68,
      69,
      70,
      71,
      72,
      73,
      74,
      75,
      76,
      77
    ]
  },
  {
    "juzNumber": 30,
    "nameAr": "عَمَّ",
    "nameBn": "আম্মা",
    "startSurah": 78,
    "startAyah": 1,
    "endSurah": 114,
    "endAyah": 6,
    "startPage": 582,
    "endPage": 604,
    "surahIds": [
      78,
      79,
      80,
      81,
      82,
      83,
      84,
      85,
      86,
      87,
      88,
      89,
      90,
      91,
      92,
      93,
      94,
      95,
      96,
      97,
      98,
      99,
      100,
      101,
      102,
      103,
      104,
      105,
      106,
      107,
      108,
      109,
      110,
      111,
      112,
      113,
      114
    ]
  }
];

// [startSurah, startAyah, endSurah, endAyah, juzNumber] for Madinah Mushaf pages 1..604
const RAW_MUSHAF_PAGES: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [1,1,1,7,1], [2,1,2,5,1], [2,6,2,16,1], [2,17,2,24,1], [2,25,2,29,1], [2,30,2,37,1],
  [2,38,2,48,1], [2,49,2,57,1], [2,58,2,61,1], [2,62,2,69,1], [2,70,2,76,1], [2,77,2,83,1],
  [2,84,2,88,1], [2,89,2,93,1], [2,94,2,101,1], [2,102,2,105,1], [2,106,2,112,1], [2,113,2,119,1],
  [2,120,2,126,1], [2,127,2,134,1], [2,135,2,141,1], [2,142,2,145,2], [2,146,2,153,2], [2,154,2,163,2],
  [2,164,2,169,2], [2,170,2,176,2], [2,177,2,181,2], [2,182,2,186,2], [2,187,2,190,2], [2,191,2,196,2],
  [2,197,2,202,2], [2,203,2,210,2], [2,211,2,215,2], [2,216,2,219,2], [2,220,2,224,2], [2,225,2,230,2],
  [2,231,2,233,2], [2,234,2,237,2], [2,238,2,245,2], [2,246,2,248,2], [2,249,2,252,2], [2,253,2,256,3],
  [2,257,2,259,3], [2,260,2,264,3], [2,265,2,269,3], [2,270,2,274,3], [2,275,2,281,3], [2,282,2,282,3],
  [2,283,2,286,3], [3,1,3,9,3], [3,10,3,15,3], [3,16,3,22,3], [3,23,3,29,3], [3,30,3,37,3],
  [3,38,3,45,3], [3,46,3,52,3], [3,53,3,61,3], [3,62,3,70,3], [3,71,3,77,3], [3,78,3,83,3],
  [3,84,3,91,3], [3,92,3,100,3], [3,101,3,108,4], [3,109,3,115,4], [3,116,3,121,4], [3,122,3,132,4],
  [3,133,3,140,4], [3,141,3,148,4], [3,149,3,153,4], [3,154,3,157,4], [3,158,3,165,4], [3,166,3,173,4],
  [3,174,3,180,4], [3,181,3,186,4], [3,187,3,194,4], [3,195,3,200,4], [4,1,4,6,4], [4,7,4,11,4],
  [4,12,4,14,4], [4,15,4,19,4], [4,20,4,23,4], [4,24,4,26,5], [4,27,4,33,5], [4,34,4,37,5],
  [4,38,4,44,5], [4,45,4,51,5], [4,52,4,59,5], [4,60,4,65,5], [4,66,4,74,5], [4,75,4,79,5],
  [4,80,4,86,5], [4,87,4,91,5], [4,92,4,94,5], [4,95,4,101,5], [4,102,4,105,5], [4,106,4,113,5],
  [4,114,4,121,5], [4,122,4,127,5], [4,128,4,134,5], [4,135,4,140,5], [4,141,4,147,5], [4,148,4,154,6],
  [4,155,4,162,6], [4,163,4,170,6], [4,171,4,175,6], [4,176,5,2,6], [5,3,5,5,6], [5,6,5,9,6],
  [5,10,5,13,6], [5,14,5,17,6], [5,18,5,23,6], [5,24,5,31,6], [5,32,5,36,6], [5,37,5,41,6],
  [5,42,5,45,6], [5,46,5,50,6], [5,51,5,57,6], [5,58,5,64,6], [5,65,5,70,6], [5,71,5,77,6],
  [5,78,5,83,6], [5,84,5,90,7], [5,91,5,95,7], [5,96,5,103,7], [5,104,5,108,7], [5,109,5,113,7],
  [5,114,5,120,7], [6,1,6,8,7], [6,9,6,18,7], [6,19,6,27,7], [6,28,6,35,7], [6,36,6,44,7],
  [6,45,6,52,7], [6,53,6,59,7], [6,60,6,68,7], [6,69,6,73,7], [6,74,6,81,7], [6,82,6,90,7],
  [6,91,6,94,7], [6,95,6,101,7], [6,102,6,110,7], [6,111,6,118,8], [6,119,6,124,8], [6,125,6,130,8],
  [6,131,6,137,8], [6,138,6,142,8], [6,143,6,146,8], [6,147,6,151,8], [6,152,6,157,8], [6,158,6,165,8],
  [7,1,7,11,8], [7,12,7,22,8], [7,23,7,30,8], [7,31,7,37,8], [7,38,7,43,8], [7,44,7,51,8],
  [7,52,7,57,8], [7,58,7,67,8], [7,68,7,73,8], [7,74,7,81,8], [7,82,7,87,8], [7,88,7,95,9],
  [7,96,7,104,9], [7,105,7,120,9], [7,121,7,130,9], [7,131,7,137,9], [7,138,7,143,9], [7,144,7,149,9],
  [7,150,7,155,9], [7,156,7,159,9], [7,160,7,163,9], [7,164,7,170,9], [7,171,7,178,9], [7,179,7,187,9],
  [7,188,7,195,9], [7,196,7,206,9], [8,1,8,8,9], [8,9,8,16,9], [8,17,8,25,9], [8,26,8,33,9],
  [8,34,8,40,9], [8,41,8,45,10], [8,46,8,52,10], [8,53,8,61,10], [8,62,8,69,10], [8,70,8,75,10],
  [9,1,9,6,10], [9,7,9,13,10], [9,14,9,20,10], [9,21,9,26,10], [9,27,9,31,10], [9,32,9,36,10],
  [9,37,9,40,10], [9,41,9,47,10], [9,48,9,54,10], [9,55,9,61,10], [9,62,9,68,10], [9,69,9,72,10],
  [9,73,9,79,10], [9,80,9,86,10], [9,87,9,93,10], [9,94,9,99,11], [9,100,9,106,11], [9,107,9,111,11],
  [9,112,9,117,11], [9,118,9,122,11], [9,123,9,129,11], [10,1,10,6,11], [10,7,10,14,11], [10,15,10,20,11],
  [10,21,10,25,11], [10,26,10,33,11], [10,34,10,42,11], [10,43,10,53,11], [10,54,10,61,11], [10,62,10,70,11],
  [10,71,10,78,11], [10,79,10,88,11], [10,89,10,97,11], [10,98,10,106,11], [10,107,11,5,11], [11,6,11,12,12],
  [11,13,11,19,12], [11,20,11,28,12], [11,29,11,37,12], [11,38,11,45,12], [11,46,11,53,12], [11,54,11,62,12],
  [11,63,11,71,12], [11,72,11,81,12], [11,82,11,88,12], [11,89,11,97,12], [11,98,11,108,12], [11,109,11,117,12],
  [11,118,12,4,12], [12,5,12,14,12], [12,15,12,22,12], [12,23,12,30,12], [12,31,12,37,12], [12,38,12,43,12],
  [12,44,12,52,12], [12,53,12,63,13], [12,64,12,69,13], [12,70,12,78,13], [12,79,12,86,13], [12,87,12,95,13],
  [12,96,12,103,13], [12,104,12,111,13], [13,1,13,5,13], [13,6,13,13,13], [13,14,13,18,13], [13,19,13,28,13],
  [13,29,13,34,13], [13,35,13,42,13], [13,43,14,5,13], [14,6,14,10,13], [14,11,14,18,13], [14,19,14,24,13],
  [14,25,14,33,13], [14,34,14,42,13], [14,43,14,52,13], [15,1,15,15,14], [15,16,15,31,14], [15,32,15,51,14],
  [15,52,15,70,14], [15,71,15,90,14], [15,91,16,6,14], [16,7,16,14,14], [16,15,16,26,14], [16,27,16,34,14],
  [16,35,16,42,14], [16,43,16,54,14], [16,55,16,64,14], [16,65,16,72,14], [16,73,16,79,14], [16,80,16,87,14],
  [16,88,16,93,14], [16,94,16,102,14], [16,103,16,110,14], [16,111,16,118,14], [16,119,16,128,14], [17,1,17,7,15],
  [17,8,17,17,15], [17,18,17,27,15], [17,28,17,38,15], [17,39,17,49,15], [17,50,17,58,15], [17,59,17,66,15],
  [17,67,17,75,15], [17,76,17,86,15], [17,87,17,96,15], [17,97,17,104,15], [17,105,18,4,15], [18,5,18,15,15],
  [18,16,18,20,15], [18,21,18,27,15], [18,28,18,34,15], [18,35,18,45,15], [18,46,18,53,15], [18,54,18,61,15],
  [18,62,18,74,15], [18,75,18,83,16], [18,84,18,97,16], [18,98,18,110,16], [19,1,19,11,16], [19,12,19,25,16],
  [19,26,19,38,16], [19,39,19,51,16], [19,52,19,64,16], [19,65,19,76,16], [19,77,19,95,16], [19,96,20,12,16],
  [20,13,20,37,16], [20,38,20,51,16], [20,52,20,64,16], [20,65,20,76,16], [20,77,20,87,16], [20,88,20,98,16],
  [20,99,20,113,16], [20,114,20,125,16], [20,126,20,135,16], [21,1,21,10,17], [21,11,21,24,17], [21,25,21,35,17],
  [21,36,21,44,17], [21,45,21,57,17], [21,58,21,72,17], [21,73,21,81,17], [21,82,21,90,17], [21,91,21,101,17],
  [21,102,21,112,17], [22,1,22,5,17], [22,6,22,15,17], [22,16,22,23,17], [22,24,22,30,17], [22,31,22,38,17],
  [22,39,22,46,17], [22,47,22,55,17], [22,56,22,64,17], [22,65,22,72,17], [22,73,22,78,17], [23,1,23,17,18],
  [23,18,23,27,18], [23,28,23,42,18], [23,43,23,59,18], [23,60,23,74,18], [23,75,23,89,18], [23,90,23,104,18],
  [23,105,23,118,18], [24,1,24,10,18], [24,11,24,20,18], [24,21,24,27,18], [24,28,24,31,18], [24,32,24,36,18],
  [24,37,24,43,18], [24,44,24,53,18], [24,54,24,58,18], [24,59,24,61,18], [24,62,25,2,18], [25,3,25,11,18],
  [25,12,25,20,18], [25,21,25,32,19], [25,33,25,43,19], [25,44,25,55,19], [25,56,25,67,19], [25,68,25,77,19],
  [26,1,26,19,19], [26,20,26,39,19], [26,40,26,60,19], [26,61,26,83,19], [26,84,26,111,19], [26,112,26,136,19],
  [26,137,26,159,19], [26,160,26,183,19], [26,184,26,206,19], [26,207,26,227,19], [27,1,27,13,19], [27,14,27,22,19],
  [27,23,27,35,19], [27,36,27,44,19], [27,45,27,55,19], [27,56,27,63,20], [27,64,27,76,20], [27,77,27,88,20],
  [27,89,28,5,20], [28,6,28,13,20], [28,14,28,21,20], [28,22,28,28,20], [28,29,28,35,20], [28,36,28,43,20],
  [28,44,28,50,20], [28,51,28,59,20], [28,60,28,70,20], [28,71,28,77,20], [28,78,28,84,20], [28,85,29,6,20],
  [29,7,29,14,20], [29,15,29,23,20], [29,24,29,30,20], [29,31,29,38,20], [29,39,29,45,20], [29,46,29,52,21],
  [29,53,29,63,21], [29,64,30,5,21], [30,6,30,15,21], [30,16,30,24,21], [30,25,30,32,21], [30,33,30,41,21],
  [30,42,30,50,21], [30,51,30,60,21], [31,1,31,11,21], [31,12,31,19,21], [31,20,31,28,21], [31,29,31,34,21],
  [32,1,32,11,21], [32,12,32,20,21], [32,21,32,30,21], [33,1,33,6,21], [33,7,33,15,21], [33,16,33,22,21],
  [33,23,33,30,21], [33,31,33,35,22], [33,36,33,43,22], [33,44,33,50,22], [33,51,33,54,22], [33,55,33,62,22],
  [33,63,33,73,22], [34,1,34,7,22], [34,8,34,14,22], [34,15,34,22,22], [34,23,34,31,22], [34,32,34,39,22],
  [34,40,34,48,22], [34,49,35,3,22], [35,4,35,11,22], [35,12,35,18,22], [35,19,35,30,22], [35,31,35,38,22],
  [35,39,35,44,22], [35,45,36,12,22], [36,13,36,27,22], [36,28,36,40,23], [36,41,36,54,23], [36,55,36,70,23],
  [36,71,36,83,23], [37,1,37,24,23], [37,25,37,51,23], [37,52,37,76,23], [37,77,37,102,23], [37,103,37,126,23],
  [37,127,37,153,23], [37,154,37,182,23], [38,1,38,16,23], [38,17,38,26,23], [38,27,38,42,23], [38,43,38,61,23],
  [38,62,38,83,23], [38,84,39,5,23], [39,6,39,10,23], [39,11,39,21,23], [39,22,39,31,23], [39,32,39,40,24],
  [39,41,39,47,24], [39,48,39,56,24], [39,57,39,67,24], [39,68,39,74,24], [39,75,40,7,24], [40,8,40,16,24],
  [40,17,40,25,24], [40,26,40,33,24], [40,34,40,40,24], [40,41,40,49,24], [40,50,40,58,24], [40,59,40,66,24],
  [40,67,40,77,24], [40,78,40,85,24], [41,1,41,11,24], [41,12,41,20,24], [41,21,41,29,24], [41,30,41,38,24],
  [41,39,41,46,24], [41,47,41,54,25], [42,1,42,10,25], [42,11,42,15,25], [42,16,42,22,25], [42,23,42,31,25],
  [42,32,42,44,25], [42,45,42,51,25], [42,52,43,10,25], [43,11,43,22,25], [43,23,43,33,25], [43,34,43,47,25],
  [43,48,43,60,25], [43,61,43,73,25], [43,74,43,89,25], [44,1,44,18,25], [44,19,44,39,25], [44,40,44,59,25],
  [45,1,45,13,25], [45,14,45,22,25], [45,23,45,32,25], [45,33,46,5,25], [46,6,46,14,26], [46,15,46,20,26],
  [46,21,46,28,26], [46,29,46,35,26], [47,1,47,11,26], [47,12,47,19,26], [47,20,47,29,26], [47,30,47,38,26],
  [48,1,48,9,26], [48,10,48,15,26], [48,16,48,23,26], [48,24,48,28,26], [48,29,49,4,26], [49,5,49,11,26],
  [49,12,49,18,26], [50,1,50,15,26], [50,16,50,35,26], [50,36,51,6,26], [51,7,51,30,26], [51,31,51,51,27],
  [51,52,52,14,27], [52,15,52,31,27], [52,32,52,49,27], [53,1,53,26,27], [53,27,53,44,27], [53,45,54,6,27],
  [54,7,54,27,27], [54,28,54,49,27], [54,50,55,18,27], [55,19,55,41,27], [55,42,55,69,27], [55,70,56,16,27],
  [56,17,56,50,27], [56,51,56,76,27], [56,77,57,3,27], [57,4,57,11,27], [57,12,57,18,27], [57,19,57,24,27],
  [57,25,57,29,27], [58,1,58,6,28], [58,7,58,11,28], [58,12,58,21,28], [58,22,59,3,28], [59,4,59,9,28],
  [59,10,59,16,28], [59,17,59,24,28], [60,1,60,5,28], [60,6,60,11,28], [60,12,61,5,28], [61,6,61,14,28],
  [62,1,62,8,28], [62,9,63,4,28], [63,5,63,11,28], [64,1,64,9,28], [64,10,64,18,28], [65,1,65,5,28],
  [65,6,65,12,28], [66,1,66,7,28], [66,8,66,12,28], [67,1,67,12,29], [67,13,67,26,29], [67,27,68,16,29],
  [68,17,68,42,29], [68,43,69,8,29], [69,9,69,35,29], [69,36,70,10,29], [70,11,70,40,29], [70,41,71,10,29],
  [71,11,71,28,29], [72,1,72,13,29], [72,14,72,28,29], [73,1,73,19,29], [73,20,74,18,29], [74,19,74,47,29],
  [74,48,75,19,29], [75,20,76,5,29], [76,6,76,25,29], [76,26,77,19,29], [77,20,77,50,29], [78,1,78,30,30],
  [78,31,79,16,30], [79,17,79,46,30], [80,1,80,40,30], [80,41,81,29,30], [82,1,83,4,30], [83,5,83,33,30],
  [83,34,84,24,30], [84,25,85,22,30], [86,1,87,10,30], [87,11,88,22,30], [88,23,89,22,30], [89,23,90,18,30],
  [90,19,92,9,30], [92,10,94,2,30], [94,3,96,12,30], [96,13,98,5,30], [98,6,100,5,30], [100,6,102,8,30],
  [103,1,105,5,30], [106,1,108,3,30], [109,1,111,5,30], [112,1,114,6,30],
];

export const MUSHAF_PAGES: readonly MushafPageInfo[] = RAW_MUSHAF_PAGES.map(
  ([startSurah, startAyah, endSurah, endAyah, juzNumber], idx) => ({
    pageNumber: idx + 1,
    startSurah,
    startAyah,
    endSurah,
    endAyah,
    juzNumber,
  })
);

export function buildSurahsByIdMap(
  surahs: MergedSurah[]
): Map<number, MergedSurah> {
  const map = new Map<number, MergedSurah>();
  for (const s of surahs) {
    map.set(s.id, s);
  }
  return map;
}

export function parsePositiveIntInput(raw: string): number | null {
  const digits = toEnglishDigits(raw).replace(/[^\d]/g, '');
  if (!digits) return null;
  const num = Number.parseInt(digits, 10);
  return Number.isFinite(num) && num >= 1 ? num : null;
}

export function formatVerseRangeLabel(
  surahsById: Map<number, MergedSurah>,
  startSurah: number,
  startAyah: number,
  endSurah: number,
  endAyah: number,
  lang: TafsirLanguage = 'bn'
): string {
  const s1 = surahsById.get(startSurah);
  const s2 = surahsById.get(endSurah);
  const fallbackWord =
    lang === 'en' ? 'Surah' : lang === 'ar' ? 'سورة' : lang === 'zh' ? '第' : 'সূরা';
  const name1 = s1
    ? getLocalizedSurahName(s1, lang)
    : lang === 'zh'
      ? `第${formatDigitsByLang(startSurah, lang)}章`
      : `${fallbackWord} ${formatDigitsByLang(startSurah, lang)}`;
  const name2 = s2
    ? getLocalizedSurahName(s2, lang)
    : lang === 'zh'
      ? `第${formatDigitsByLang(endSurah, lang)}章`
      : `${fallbackWord} ${formatDigitsByLang(endSurah, lang)}`;
  const a1 = formatDigitsByLang(startAyah, lang);
  const a2 = formatDigitsByLang(endAyah, lang);
  if (startSurah === endSurah) {
    return `${name1} ${a1}–${a2}`;
  }
  return `${name1} ${a1} — ${name2} ${a2}`;
}

export function matchesJuzQuery(
  juz: JuzInfo,
  query: string,
  surahsById: Map<number, MergedSurah>
): boolean {
  const qRaw = query.trim();
  if (!qRaw) return true;
  const qNfc = qRaw.normalize('NFC').toLowerCase();
  const qEnDigits = toEnglishDigits(qNfc).replace(/[^\d]/g, '');
  if (qEnDigits && String(juz.juzNumber) === qEnDigits) return true;
  if (`পারা ${toBengaliDigits(juz.juzNumber)}`.includes(qNfc)) return true;
  if (`জুয ${toBengaliDigits(juz.juzNumber)}`.includes(qNfc)) return true;
  if (`juz ${juz.juzNumber}`.includes(qNfc)) return true;
  if (`الجزء ${toArabicDigits(juz.juzNumber)}`.includes(qRaw) || `جزء ${toArabicDigits(juz.juzNumber)}`.includes(qRaw)) {
    return true;
  }
  if (`第${toChineseDigits(juz.juzNumber)}卷`.includes(qRaw) || `${toChineseDigits(juz.juzNumber)}卷`.includes(qRaw)) {
    return true;
  }
  const nameEn = (JUZ_NAMES_EN[juz.juzNumber] ?? '').toLowerCase();
  const nameZh = JUZ_NAMES_ZH[juz.juzNumber] ?? '';
  if (juz.nameBn.toLowerCase().includes(qNfc) || nameEn.includes(qNfc) || juz.nameAr.includes(qRaw) || nameZh.includes(qRaw)) {
    return true;
  }
  for (const sId of juz.surahIds) {
    const s = surahsById.get(sId);
    if (s && matchesSurahQuery(s, qRaw)) return true;
  }
  return false;
}

export function matchesPageQuery(
  page: MushafPageInfo,
  query: string,
  surahsById: Map<number, MergedSurah>
): boolean {
  const qRaw = query.trim();
  if (!qRaw) return true;
  const qNfc = qRaw.normalize('NFC').toLowerCase();
  const qEnDigits = toEnglishDigits(qNfc).replace(/[^\d]/g, '');
  if (qEnDigits && String(page.pageNumber) === qEnDigits) return true;
  if (qEnDigits && String(page.pageNumber).startsWith(qEnDigits)) return true;
  if (`পৃষ্ঠা ${toBengaliDigits(page.pageNumber)}`.includes(qNfc)) return true;
  if (`page ${page.pageNumber}`.includes(qNfc)) return true;
  if (`صفحة ${toArabicDigits(page.pageNumber)}`.includes(qRaw)) return true;
  if (`第${toChineseDigits(page.pageNumber)}页`.includes(qRaw) || `${toChineseDigits(page.pageNumber)}页`.includes(qRaw)) {
    return true;
  }
  for (let sId = page.startSurah; sId <= page.endSurah; sId++) {
    const s = surahsById.get(sId);
    if (s && matchesSurahQuery(s, qRaw)) return true;
  }
  return false;
}

export function getPageAndJuzForVerse(
  surahId: number,
  ayahNumber = 1
): { pageNumber: number; juzNumber: number } {
  const targetVal = surahId * 1000 + ayahNumber;
  let pageNumber = 1;
  let juzNumber = 1;

  for (const page of MUSHAF_PAGES) {
    const startVal = page.startSurah * 1000 + page.startAyah;
    const endVal = page.endSurah * 1000 + page.endAyah;
    if (targetVal >= startVal && targetVal <= endVal) {
      pageNumber = page.pageNumber;
      juzNumber = page.juzNumber;
      break;
    }
  }

  for (const juz of QURAN_JUZS) {
    const startVal = juz.startSurah * 1000 + juz.startAyah;
    const endVal = juz.endSurah * 1000 + juz.endAyah;
    if (targetVal >= startVal && targetVal <= endVal) {
      juzNumber = juz.juzNumber;
      break;
    }
  }

  return { pageNumber, juzNumber };
}


