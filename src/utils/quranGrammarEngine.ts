import type {
  AlAsrColumn,
  ArabicWordTarget,
  ClauseWordItem,
  GrammaticalCaseType,
  SentenceClauseInfo,
  VerbDetails,
  WordGrammarAnalysis,
} from '../types/quran';
import {
  getQuranWbwAudioUrl,
  stripArabicWaqf,
  tokenizeArabicAyah,
} from './arabicWords';

/** [surfaceForm, posTag, featurePipeString] */
type MorphSegment = [string, string, string];
type SurahMorphMap = Record<string, MorphSegment[][]>;

/** Characters that KFGQPCNastaleeq-Regular maps to a solid black dotted circle placeholder glyph */
const QPC_UNSUPPORTED_DOT_RE = /[۞●•\u0602-\u0620\u0659-\u065F\u066A-\u066D\u06DF\u06E4\u06EA\u06EB\u06ED]/g;

function stripQpcDotGlyphs(text: string): string {
  return text
    .replace(QPC_UNSUPPORTED_DOT_RE, '')
    .replace(/\u064E(?=\u0670)/g, '');
}

interface VerbEntry {
  madi?: string;
  mudari?: string;
  amr?: string;
  act?: string;
  pass?: string;
  vn?: string;
  lem?: string;
}
type VerbMap = Record<string, VerbEntry>;

interface QuranComWord {
  position?: number;
  char_type_name?: string;
  text_uthmani?: string;
  audio_url?: string | null;
  translation?: {
    text?: string | null;
  };
  transliteration?: {
    text?: string | null;
  };
}

interface DynamicWbwWord {
  meaningBn: string;
  transliteration: string;
  audioUrl: string;
}

const surahMorphCache = new Map<number, SurahMorphMap>();
const surahMorphPending = new Map<number, Promise<SurahMorphMap>>();
let verbMapCache: VerbMap | null = null;
let verbMapPending: Promise<VerbMap> | null = null;

const dynamicAyahCache = new Map<string, Map<number, DynamicWbwWord>>();
const dynamicAyahPending = new Map<string, Promise<Map<number, DynamicWbwWord>>>();

const BAAB_NAMES: Record<string, string> = {
  '1': 'সুলাসি মুজাররাদ (ثُلَاثِيّ مُجَرَّد) — ফর্ম ১',
  '2': 'বাবে তাফ\'ঈল (تَفْعِيل) — ফর্ম ২',
  '3': 'বাবে মুফা\'আলাহ (مُفَاعَلَة) — ফর্ম ৩',
  '4': 'বাবে ইফ\'আল (إِفْعَال) — ফর্ম ৪',
  '5': 'বাবে তাফা\'উল (تَفَعُّل) — ফর্ম ৫',
  '6': 'বাবে তাফা\'উল (تَفَاعُل) — ফর্ম ৬',
  '7': 'বাবে ইনফি\'আল (اِنْفِعَال) — ফর্ম ৭',
  '8': 'বাবে ইফতি\'আল (اِفْتِعَال) — ফর্ম ৮',
  '9': 'বাবে ইফ\'ইলাল (اِفْعِلَال) — ফর্ম ৯',
  '10': 'বাবে ইসতিফ\'আল (اِسْتِفْعَال) — ফর্ম ১০',
  '11': 'বাবে ইফ\'ঈলাল (اِفْعِيلَال) — ফর্ম ১১',
  '12': 'বাবে ইফ\'আউ\'আল (اِفْعَوْعَال) — ফর্ম ১২',
};

const BAAB_ARABIC: Record<string, string> = {
  '1': 'الثُّلَاثِيُّ الْمُجَرَّدُ',
  '2': 'بَابُ التَّفْعِيلِ',
  '3': 'بَابُ الْمُفَاعَلَةِ',
  '4': 'بَابُ الْإِفْعَالِ',
  '5': 'بَابُ التَّفَعُّلِ',
  '6': 'بَابُ التَّفَاعُلِ',
  '7': 'بَابُ الِانْفِعَالِ',
  '8': 'بَابُ الِافْتِعَالِ',
  '9': 'بَابُ الِافْعِلَالِ',
  '10': 'بَابُ الِاسْتِفْعَالِ',
  '11': 'بَابُ الِافْعِيلَالِ',
  '12': 'بَابُ الِافْعَوْعَالِ',
};

const POS_LABELS: Record<string, { bn: string; ar: string }> = {
  N: { bn: 'ইসম (বিশেষ্য)', ar: 'اِسْمٌ' },
  PN: { bn: 'ইসমে আলাম (বিশেষ নাম)', ar: 'اِسْمُ عَلَمٍ' },
  ADJ: { bn: 'সিফাত / না\'ত (বিশেষণ)', ar: 'صِفَةٌ / نَعْتٌ' },
  PRON: { bn: 'দমির (সর্বনাম)', ar: 'ضَمِيرٌ' },
  REL: { bn: 'ইসমে মাওসূল (সম্বন্ধবাচক)', ar: 'اِسْمٌ مَوْصُولٌ' },
  DEM: { bn: 'ইসমে ইশারাহ (নির্দেশক)', ar: 'اِسْمُ إِشَارَةٍ' },
  T: { bn: 'যারফে যামান (কালবাচক অব্যয়)', ar: 'ظَرْفُ زَمَانٍ' },
  LOC: { bn: 'যারফে মাকান (স্থানবাচক অব্যয়)', ar: 'ظَرْفُ مَكَانٍ' },
  V: { bn: 'ফে\'ল (ক্রিয়া)', ar: 'فِعْلٌ' },
  P: { bn: 'হার্ফে জার (অব্যয়)', ar: 'حَرْفُ جَرٍّ' },
  CONJ: { bn: 'হার্ফে আতফ (সংযোজক অব্যয়)', ar: 'حَرْفُ عَطْفٍ' },
  NEG: { bn: 'হার্ফে নাফি (না-বাচক অব্যয়)', ar: 'حَرْفُ نَفْيٍ' },
  PRO: { bn: 'হার্ফে নাহি (নিষেধাজ্ঞামূলক অব্যয়)', ar: 'حَرْفُ نَهْيٍ' },
  COND: { bn: 'হার্ফে শর্ত (শর্তবাচক অব্যয়)', ar: 'حَرْفُ شَرْطٍ' },
  INTG: { bn: 'ইসতিফহাম (প্রশ্নবোধক অব্যয়)', ar: 'اِسْمُ / حَرْفُ اسْتِفْهَامٍ' },
  CERT: { bn: 'হার্ফে তাহকীক (নিশ্চয়তাবাচক অব্যয়)', ar: 'حَرْفُ تَحْقِيقٍ' },
  EMPH: { bn: 'হার্ফে তাওকীদ (জোরদার অব্যয়)', ar: 'حَرْفُ تَوْكِيدٍ' },
  ACC: { bn: 'হার্ফে নাসিখ (ইন্না-জাতীয় অব্যয়)', ar: 'حَرْفٌ نَاسِخٌ مُشَبَّهٌ بِالْفِعْلِ' },
  SUB: { bn: 'হার্ফে মাসদারিয়্যাহ ও নাসব (অব্যয়)', ar: 'حَرْفٌ مَصْدَرِيٌّ وَنَصْبٍ' },
  PRP: { bn: 'লামে তা\'লীল (কারণবাচক অব্যয়)', ar: 'لَامُ التَّعْلِيلِ' },
  FUT: { bn: 'হার্ফে ইসতিকবাল (ভবিষ্যৎ সূচক অব্যয়)', ar: 'حَرْفُ اسْتِقْبَالٍ' },
  VOC: { bn: 'হার্ফে নিদা (সম্বোধন অব্যয়)', ar: 'حَرْفُ نِدَاءٍ' },
  RES: { bn: 'আদাতু হাসর (সীমাবদ্ধতাবাচক অব্যয়)', ar: 'أَدَاةُ حَصْرٍ' },
  EXP: { bn: 'আদাতু ইসতিসনা (ব্যতিক্রমবাচক অব্যয়)', ar: 'أَدَاةُ اسْتِثْنَاءٍ' },
  EXH: { bn: 'হার্ফে তাহদীদ (উৎসাহমূলক অব্যয়)', ar: 'حَرْفُ تَحْضِيضٍ' },
  EXL: { bn: 'হার্ফে তাফসীর (ব্যাখ্যামূলক অব্যয়)', ar: 'حَرْفُ تَفْسِيرٍ' },
  REM: { bn: 'হার্ফে ইসতি\'নাফ (প্রারম্ভিক অব্যয়)', ar: 'حَرْفُ اسْتِئْنَافٍ' },
  RSLT: { bn: 'ফা-উল জাযা (ফলাফলবাচক অব্যয়)', ar: 'فَاءُ الْجَزَاءِ' },
  RET: { bn: 'হার্ফে রাদ\'আ (প্রত্যাখ্যানসূচক অব্যয়)', ar: 'حَرْفُ رَدْعٍ وَزَجْرٍ' },
  AMD: { bn: 'হার্ফে ইসতিদরাক (সংশোধনমূলক অব্যয়)', ar: 'حَرْفُ اسْتِدْرَاكٍ' },
  ANS: { bn: 'হার্ফে জাওয়াব (উত্তরবাচক অব্যয়)', ar: 'حَرْفُ جَوَابٍ' },
  ATT: { bn: 'হার্ফে তানবীহ (মনোযোগ আকর্ষক)', ar: 'حَرْفُ تَنْبِيهٍ' },
  AVR: { bn: 'হার্ফে রাদ\'আ (সতর্কতামূলক অব্যয়)', ar: 'حَرْفُ رَدْعٍ' },
  CAUS: { bn: 'হার্ফে সাবাবিয়্যাহ (কারণসূচক অব্যয়)', ar: 'حَرْفُ سَبَبِيَّةٍ' },
  CIRC: { bn: 'ওয়াও-উল হাল (অবস্থাসূচক অব্যয়)', ar: 'وَاوُ الْحَالِ' },
  COM: { bn: 'ওয়াও-উল মা\'ইয়্যাহ (সহগামী অব্যয়)', ar: 'وَاوُ الْمَعِيَّةِ' },
  EQ: { bn: 'হামযাতুত তাসউইয়াহ (সমতাবাচক অব্যয়)', ar: 'هَمْزَةُ التَّسْوِيَةِ' },
  INC: { bn: 'হার্ফে ইবতিদা (সূচনামূলক অব্যয়)', ar: 'حَرْفُ ابْتِدَاءٍ' },
  PREV: { bn: 'মা আল-কাফফাহ (বিরতকারী অব্যয়)', ar: 'مَا الْكَافَّةُ' },
  SUP: { bn: 'হার্ফ যায়েদ (অতিরিক্ত জোরদার অব্যয়)', ar: 'حَرْفٌ زَائِدٌ لِلتَّوْكِيدِ' },
  SUR: { bn: 'ইযা আল-ফুজা\'ইয়্যাহ (আকস্মিকতা অব্যয়)', ar: 'إِذَا الْفُجَائِيَّةُ' },
  INL: { bn: 'হুরুফে মুকাত্তাআত (বিচ্ছিন্ন অক্ষর)', ar: 'حُرُوفٌ مُقَطَّعَةٌ' },
  NV: { bn: 'ইসমে ফে\'ল (ক্রিয়াবাচক শব্দ)', ar: 'اِسْمُ فِعْلٍ' },
  DET: { bn: 'আল-তা\'রীফ (নির্দিষ্টতাবাচক উপসর্গ)', ar: 'أَلْ التَّعْرِيفِ' },
};

const PGN_BN: Record<string, string> = {
  '1S': 'মুতাকাল্লিম ওয়াহিদ (উত্তম পুরুষ একবচন — আমি)',
  '1P': 'মুতাকাল্লিম মা\'আল গাইর (উত্তম পুরুষ বহুবচন — আমরা)',
  '2MS': 'ওয়াহিদ মুযাক্কার হাযির (মধ্যম পুরুষ একবচন পুংলিঙ্গ — তুমি)',
  '2FS': 'ওয়াহিদ মুয়ান্নাস হাযির (মধ্যম পুরুষ একবচন স্ত্রীলিঙ্গ — তুমি)',
  '2MD': 'তাসনিয়া মুযাক্কার হাযির (মধ্যম পুরুষ দ্বিবচন পুংলিঙ্গ — তোমরা দুজন)',
  '2FD': 'তাসনিয়া মুয়ান্নাস হাযির (মধ্যম পুরুষ দ্বিবচন স্ত্রীলিঙ্গ — তোমরা দুজন)',
  '2D': 'তাসনিয়া হাযির (মধ্যম পুরুষ দ্বিবচন)',
  '2MP': 'জামা মুযাক্কার হাযির (মধ্যম পুরুষ বহুবচন পুংলিঙ্গ — তোমরা)',
  '2FP': 'জামা মুয়ান্নাস হাযির (মধ্যম পুরুষ বহুবচন স্ত্রীলিঙ্গ — তোমরা)',
  '3MS': 'ওয়াহিদ মুযাক্কার গায়েব (নাম পুরুষ একবচন পুংলিঙ্গ — সে/তিনি)',
  '3FS': 'ওয়াহিদ মুয়ান্নাস গায়েব (নাম পুরুষ একবচন স্ত্রীলিঙ্গ — সে)',
  '3MD': 'তাসনিয়া মুযাক্কার গায়েব (নাম পুরুষ দ্বিবচন পুংলিঙ্গ — তারা দুজন)',
  '3FD': 'তাসনিয়া মুয়ান্নাস গায়েব (নাম পুরুষ দ্বিবচন স্ত্রীলিঙ্গ — তারা দুজন)',
  '3D': 'তাসনিয়া গায়েব (নাম পুরুষ দ্বিবচন — তারা দুজন)',
  '3MP': 'জামা মুযাক্কার গায়েব (নাম পুরুষ বহুবচন পুংলিঙ্গ — তারা)',
  '3FP': 'জামা মুয়ান্নাস গায়েব (নাম পুরুষ বহুবচন স্ত্রীলিঙ্গ — তারা)',
};

const PGN_AR: Record<string, string> = {
  '1S': 'لِلْمُتَكَلِّمِ الْوَاحِدِ',
  '1P': 'لِلْمُتَكَلِّمِ مَعَ الْغَيْرِ',
  '2MS': 'لِلْمُخَاطَبِ الْمُفْرَدِ الْمُذَكَّرِ',
  '2FS': 'لِلْمُخَاطَبَةِ الْمُفْرَدَةِ الْمُؤَنَّثَةِ',
  '2MD': 'لِلْمُخَاطَبَيْنِ الْمُذَكَّرَيْنِ',
  '2FD': 'لِلْمُخَاطَبَتَيْنِ الْمُؤَنَّثَتَيْنِ',
  '2D': 'لِلْمُخَاطَبَيْنِ الْمُثَنَّى',
  '2MP': 'لِلْمُخَاطَبِينَ الْجَمْعِ الْمُذَكَّرِ',
  '2FP': 'لِلْمُخَاطَبَاتِ الْجَمْعِ الْمُؤَنَّثِ',
  '3MS': 'لِلْغَائِبِ الْمُفْرَدِ الْمُذَكَّرِ',
  '3FS': 'لِلْغَائِبَةِ الْمُفْرَدَةِ الْمُؤَنَّثَةِ',
  '3MD': 'لِلْغَائِبَيْنِ الْمُذَكَّرَيْنِ',
  '3FD': 'لِلْغَائِبَتَيْنِ الْمُؤَنَّثَتَيْنِ',
  '3D': 'لِلْغَائِبَيْنِ الْمُثَنَّى',
  '3MP': 'لِلْغَائِبِينَ الْجَمْعِ الْمُذَكَّرِ',
  '3FP': 'لِلْغَائِبَاتِ الْجَمْعِ الْمُؤَنَّثِ',
};

function cleanWbwTranslation(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/^[\s"'“”«»]+|[\s"'“”«»]+$/g, '')
    .trim();
}

function normalizeBareArabic(input: string): string {
  return input
    .replace(/[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱء]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

function formatRootLetters(rawRoot: string): string {
  if (!rawRoot) return '—';
  return rawRoot.split('').join(' ');
}

function deriveStandardSarf(rootRaw: string, vf: string): VerbDetails {
  const letters = rootRaw.split('');
  const babName = BAAB_NAMES[vf] || `ফর্ম ${vf}`;
  if (letters.length !== 3) {
    return {
      babName,
      madi: '',
      mudari: '',
      amr: '',
      activeParticiple: '',
      passiveParticiple: '',
      masdar: '',
    };
  }
  const [f, a, l] = letters;
  const fBare = f === 'أ' ? 'أ' : f;
  switch (vf) {
    case '1':
      return {
        babName,
        madi: `${f}َ${a}َ${l}َ`,
        mudari: `يَ${f}ْ${a}ُ${l}ُ`,
        amr: `اُ${f}ْ${a}ُ${l}ْ`,
        activeParticiple: `${f}َا${a}ِ${l}`,
        passiveParticiple: `مَ${f}ْ${a}ُو${l}`,
        masdar: `${f}َ${a}ْ${l}`,
      };
    case '2':
      return {
        babName,
        madi: `${f}َ${a}َّ${l}َ`,
        mudari: `يُ${f}َ${a}ِّ${l}ُ`,
        amr: `${f}َ${a}ِّ${l}ْ`,
        activeParticiple: `مُ${f}َ${a}ِّ${l}`,
        passiveParticiple: `مُ${f}َ${a}َّ${l}`,
        masdar: `تَ${f}ْ${a}ِي${l}`,
      };
    case '3':
      return {
        babName,
        madi: `${f}َا${a}َ${l}َ`,
        mudari: `يُ${f}َا${a}ِ${l}ُ`,
        amr: `${f}َا${a}ِ${l}ْ`,
        activeParticiple: `مُ${f}َا${a}ِ${l}`,
        passiveParticiple: `مُ${f}َا${a}َ${l}`,
        masdar: `مُ${f}َا${a}َ${l}َة`,
      };
    case '4':
      return {
        babName,
        madi: fBare === 'أ' ? `آ${a}َ${l}َ` : `أَ${f}ْ${a}َ${l}َ`,
        mudari: `يُ${f}ْ${a}ِ${l}ُ`,
        amr: fBare === 'أ' ? `آمِ${l}ْ` : `أَ${f}ْ${a}ِ${l}ْ`,
        activeParticiple: `مُ${f}ْ${a}ِ${l}`,
        passiveParticiple: `مُ${f}ْ${a}َ${l}`,
        masdar: `إِ${f}ْ${a}َا${l}`,
      };
    case '5':
      return {
        babName,
        madi: `تَ${f}َ${a}َّ${l}َ`,
        mudari: `يَتَ${f}َ${a}َّ${l}ُ`,
        amr: `تَ${f}َ${a}َّ${l}ْ`,
        activeParticiple: `مُتَ${f}َ${a}ِّ${l}`,
        passiveParticiple: `مُتَ${f}َ${a}َّ${l}`,
        masdar: `تَ${f}َ${a}ُّ${l}`,
      };
    case '6':
      return {
        babName,
        madi: `تَ${f}َا${a}َ${l}َ`,
        mudari: `يَتَ${f}َا${a}َ${l}ُ`,
        amr: `تَ${f}َا${a}َ${l}ْ`,
        activeParticiple: `مُتَ${f}َا${a}ِ${l}`,
        passiveParticiple: `مُتَ${f}َا${a}َ${l}`,
        masdar: `تَ${f}َا${a}ُ${l}`,
      };
    case '7':
      return {
        babName,
        madi: `اِنْ${f}َ${a}َ${l}َ`,
        mudari: `يَنْ${f}َ${a}ِ${l}ُ`,
        amr: `اِنْ${f}َ${a}ِ${l}ْ`,
        activeParticiple: `مُنْ${f}َ${a}ِ${l}`,
        passiveParticiple: `مُنْ${f}َ${a}َ${l}`,
        masdar: `اِنْ${f}ِ${a}َا${l}`,
      };
    case '8':
      return {
        babName,
        madi: `اِ${f}ْتَ${a}َ${l}َ`,
        mudari: `يَ${f}ْتَ${a}ِ${l}ُ`,
        amr: `اِ${f}ْتَ${a}ِ${l}ْ`,
        activeParticiple: `مُ${f}ْتَ${a}ِ${l}`,
        passiveParticiple: `مُ${f}ْتَ${a}َ${l}`,
        masdar: `اِ${f}ْتِ${a}َا${l}`,
      };
    case '9':
      return {
        babName,
        madi: `اِ${f}ْ${a}َ${l}َّ`,
        mudari: `يَ${f}ْ${a}َ${l}ُّ`,
        amr: `اِ${f}ْ${a}َ${l}َّ`,
        activeParticiple: `مُ${f}ْ${a}َ${l}ّ`,
        passiveParticiple: '—',
        masdar: `اِ${f}ْ${a}ِ${l}َا${l}`,
      };
    case '10':
      return {
        babName,
        madi: `اِسْتَ${f}ْ${a}َ${l}َ`,
        mudari: `يَسْتَ${f}ْ${a}ِ${l}ُ`,
        amr: `اِسْتَ${f}ْ${a}ِ${l}ْ`,
        activeParticiple: `مُسْتَ${f}ْ${a}ِ${l}`,
        passiveParticiple: `مُسْتَ${f}ْ${a}َ${l}`,
        masdar: `اِسْتِ${f}ْ${a}َا${l}`,
      };
    default:
      return {
        babName,
        madi: '',
        mudari: '',
        amr: '',
        activeParticiple: '',
        passiveParticiple: '',
        masdar: '',
      };
  }
}

const MORPHOLOGY_BASE = `${import.meta.env.BASE_URL || '/'}data/morphology`;

async function loadSurahMorphology(surahId: number): Promise<SurahMorphMap> {
  const cached = surahMorphCache.get(surahId);
  if (cached) return cached;

  let pending = surahMorphPending.get(surahId);
  if (!pending) {
    pending = fetch(`${MORPHOLOGY_BASE}/${surahId}.json`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('শব্দের ব্যাকরণ ডেটা লোড করা যায়নি।');
        }
        const rawText = await res.text();
        if (rawText.trimStart().startsWith('<')) {
          throw new Error('শব্দের ব্যাকরণ JSON ফাইল সার্ভারে পাওয়া যায়নি।');
        }
        const data = JSON.parse(rawText) as SurahMorphMap;
        surahMorphCache.set(surahId, data);
        return data;
      })
      .finally(() => {
        surahMorphPending.delete(surahId);
      });
    surahMorphPending.set(surahId, pending);
  }
  return pending;
}

async function loadVerbMap(): Promise<VerbMap> {
  if (verbMapCache) return verbMapCache;
  if (!verbMapPending) {
    verbMapPending = fetch(`${MORPHOLOGY_BASE}/verbs.json`)
      .then(async (res) => {
        if (!res.ok) return {};
        const rawText = await res.text();
        if (rawText.trimStart().startsWith('<')) return {};
        const data = JSON.parse(rawText) as VerbMap;
        verbMapCache = data;
        return data;
      })
      .catch(() => ({}))
      .finally(() => {
        verbMapPending = null;
      });
  }
  return verbMapPending;
}

async function fetchQuranComAyahWbw(
  surahId: number,
  ayahNumber: number
): Promise<Map<number, DynamicWbwWord>> {
  const key = `${surahId}:${ayahNumber}`;
  const cached = dynamicAyahCache.get(key);
  if (cached) return cached;

  let pending = dynamicAyahPending.get(key);
  if (!pending) {
    pending = (async () => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(
          `https://api.quran.com/api/v4/verses/by_key/${surahId}:${ayahNumber}?words=true&language=bn&word_fields=text_uthmani,audio_url`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          return new Map<number, DynamicWbwWord>();
        }
        const rawText = await res.text();
        const json = JSON.parse(rawText) as {
          verse?: { words?: QuranComWord[] };
        };
        const map = new Map<number, DynamicWbwWord>();
        const words = json.verse?.words ?? [];
        let contentIdx = 0;
        for (const w of words) {
          if (w.char_type_name && w.char_type_name !== 'word') continue;
          const pos = typeof w.position === 'number' ? w.position - 1 : contentIdx;
          map.set(pos, {
            meaningBn: cleanWbwTranslation(w.translation?.text),
            transliteration: cleanWbwTranslation(w.transliteration?.text),
            audioUrl: w.audio_url
              ? `https://audio.qurancdn.com/${w.audio_url.replace(/^\/+/, '')}`
              : getQuranWbwAudioUrl(surahId, ayahNumber, pos),
          });
          contentIdx += 1;
        }
        dynamicAyahCache.set(key, map);
        return map;
      } catch {
        return new Map<number, DynamicWbwWord>();
      } finally {
        window.clearTimeout(timer);
        dynamicAyahPending.delete(key);
      }
    })();
    dynamicAyahPending.set(key, pending);
  }
  return pending;
}

/**
 * Aligns 0-based clickable wordIndex from IndoPak ayah text to the 0-based
 * index in Quranic Arabic Corpus & Quran.com (handles the 4 ayahs where IndoPak
 * splits بَعْدَ مَا or إِلْ يَاسِينَ into 2 tokens).
 */
function resolveAlignedWordIndex(
  target: ArabicWordTarget,
  corpusWordCount: number
): number {
  const tokens = tokenizeArabicAyah(target.fullAyahText).filter((t) => !t.isWaqf);
  if (tokens.length === corpusWordCount || corpusWordCount <= 0) {
    return Math.min(target.wordIndex, Math.max(0, corpusWordCount - 1));
  }

  let shift = 0;
  for (let i = 0; i < tokens.length - 1; i++) {
    const a = normalizeBareArabic(tokens[i].text);
    const b = normalizeBareArabic(tokens[i + 1].text);
    const isMergedPair =
      (a === 'بعد' && b === 'ما') || (a === 'ال' && b === 'ياسين');
    if (isMergedPair) {
      if (target.wordIndex === i || target.wordIndex === i + 1) {
        return Math.min(i - shift, corpusWordCount - 1);
      }
      if (target.wordIndex > i + 1) {
        shift += 1;
      }
    }
  }

  return Math.min(
    Math.max(0, target.wordIndex - shift),
    Math.max(0, corpusWordCount - 1)
  );
}

function getSpecificPosFromFeatures(pos: string, feats: string[]): string {
  for (const tag of feats) {
    if (tag !== 'PREF' && tag !== 'SUFF' && POS_LABELS[tag]) {
      return tag;
    }
  }
  return pos;
}

function detectPrefixMabniVowelAr(form: string): string {
  if (form.includes('\u0650')) return 'مَبْنِيٌّ عَلَى الْكَسْرِ';
  if (form.includes('\u064E')) return 'مَبْنِيٌّ عَلَى الْفَتْحِ';
  if (form.includes('\u064F')) return 'مَبْنِيٌّ عَلَى الضَّمِّ';
  if (form.includes('\u0652')) return 'مَبْنِيٌّ عَلَى السُّكُونِ';
  return 'مَبْنِيٌّ عَلَى السُّكُونِ';
}

function describePrefixSegment(form: string, pos: string, feats: string[]): {
  ar: string;
  bn: string;
} {
  const mabniVowelAr = detectPrefixMabniVowelAr(form);
  if (feats.includes('DET')) {
    return {
      ar: `${form} : حَرْفُ تَعْرِيفٍ (أَلْ) مَبْنِيٌّ عَلَى السُّكُونِ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`,
      bn: `"${form}" আল-তা'রীফ (নির্দিষ্টতাবাচক উপসর্গ — মতনুল আজুররূমিয়্যাহ অনুযায়ী ইসমের অন্যতম আলামত)`,
    };
  }
  if (feats.includes('CONJ')) {
    return {
      ar: `${form} : حَرْفُ عَطْفٍ ${mabniVowelAr} لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`,
      bn: `"${form}" হার্ফে আতফ (সংযোজক অব্যয়)`,
    };
  }
  if (feats.includes('PRP')) {
    return {
      ar: `${form} : لَامُ التَّعْلِيلِ (لَامُ كَيْ — مِنْ نَوَاصِبِ الْمُضَارِعِ) حَرْفٌ مَبْنِيٌّ عَلَى الْكَسْرِ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`,
      bn: `"${form}" লামে তা'লীল / লামে কাই (কারণবাচক ও নাসবদায়ী অব্যয়)`,
    };
  }
  if (feats.includes('EMPH')) {
    return {
      ar: `${form} : لَامُ التَّوْكِيدِ حَرْفٌ مَبْنِيٌّ عَلَى الْفَتْحِ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`,
      bn: `"${form}" লামে তাওকীদ (জোরদার অব্যয়)`,
    };
  }
  if (feats.includes('FUT')) {
    return {
      ar: `${form} : حَرْفُ تَنْفِيسٍ وَاسْتِقْبَالٍ مَبْنِيٌّ عَلَى الْفَتْحِ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`,
      bn: `"${form}" হার্ফে তানফীস ও ইসতিকবাল (ভবিষ্যৎ সূচক অব্যয়)`,
    };
  }
  if (feats.includes('INTG')) {
    return {
      ar: `${form} : هَمْزَةُ الِاسْتِفْهَامِ حَرْفٌ مَبْنِيٌّ عَلَى الْفَتْحِ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`,
      bn: `"${form}" হামযাতুল ইসতিফহাম (প্রশ্নবোধক হামযা)`,
    };
  }
  if (feats.includes('VOC')) {
    return {
      ar: `${form} : حَرْفُ نِدَاءٍ مَبْنِيٌّ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`,
      bn: `"${form}" হার্ফে নিদা (সম্বোধন অব্যয়)`,
    };
  }
  if (feats.includes('P')) {
    return {
      ar: `${form} : حَرْفُ خَفْضٍ (جَرٍّ) ${mabniVowelAr} لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`,
      bn: `"${form}" হার্ফে খাফদ / হার্ফে জার (সম্বন্ধ/অব্যয় পদ)`,
    };
  }
  const spec = getSpecificPosFromFeatures(pos, feats);
  const label = POS_LABELS[spec] ?? POS_LABELS[pos];
  return {
    ar: `${form} : ${label?.ar ?? 'حَرْفٌ'} ${mabniVowelAr} لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`,
    bn: `"${form}" ${label?.bn ?? 'উপসর্গ'}`,
  };
}

function getWordMainMeta(segs: MorphSegment[]): {
  pos: string;
  feats: string[];
  hasConjPref: boolean;
  hasRemOrRsltOrCirc: boolean;
  isPrepositional: boolean;
} {
  const parsed = segs.map(([form, pos, featStr]) => {
    const feats = featStr ? featStr.split('|').filter(Boolean) : [];
    return {
      form,
      pos,
      feats,
      isPref: feats.includes('PREF'),
      isSuff: feats.includes('SUFF'),
    };
  });
  const main =
    parsed.find((s) => !s.isPref && !s.isSuff) ??
    parsed.find((s) => s.pos === 'V' || s.pos === 'N') ??
    parsed[parsed.length - 1];
  const hasConjPref = parsed.some((s) => s.isPref && s.feats.includes('CONJ'));
  const hasRemOrRsltOrCirc = parsed.some(
    (s) =>
      s.feats.includes('REM') ||
      s.feats.includes('RSLT') ||
      s.feats.includes('CIRC') ||
      s.feats.includes('CAUS') ||
      s.feats.includes('COND')
  );
  const isPrepositional =
    parsed.some(
      (s) =>
        s.isPref &&
        !s.feats.includes('DET') &&
        (s.feats.includes('P') || s.feats.includes('PRP'))
    ) ||
    (main?.pos === 'P' && !main?.feats.includes('DET')) ||
    main?.pos === 'T' ||
    main?.pos === 'LOC';
  return {
    pos: main?.pos ?? 'N',
    feats: main?.feats ?? [],
    hasConjPref,
    hasRemOrRsltOrCirc,
    isPrepositional,
  };
}

const MAJOR_PAUSE_RE = /[\u06D6-\u06DC\u06D8]/;
const INTRO_PARTICLES = new Set([
  'P',
  'CONJ',
  'NEG',
  'PRO',
  'COND',
  'INTG',
  'CERT',
  'EMPH',
  'SUB',
  'FUT',
  'REM',
  'RSLT',
  'RET',
  'AMD',
  'ANS',
  'ATT',
  'AVR',
  'CAUS',
  'CIRC',
  'COM',
  'EQ',
  'INC',
  'PREV',
  'SUP',
  'SUR',
  'EXH',
  'EXL',
  'RES',
  'EXP',
  'VOC',
]);

function resolveWordGrammaticalCase(segments: MorphSegment[]): {
  grammaticalCase: GrammaticalCaseType;
  caseLabelBn: string;
} {
  if (!segments || segments.length === 0) {
    return { grammaticalCase: 'none', caseLabelBn: '' };
  }

  const parsedSegs = segments.map(([rawForm, pos, featStr]) => {
    const form = stripQpcDotGlyphs(rawForm);
    const feats = featStr ? featStr.split('|').filter(Boolean) : [];
    return {
      form,
      pos,
      feats,
      isPref: feats.includes('PREF'),
      isSuff: feats.includes('SUFF'),
    };
  });

  const mainSeg =
    parsedSegs.find((s) => !s.isPref && !s.isSuff) ??
    parsedSegs.find((s) => s.pos === 'V' || s.pos === 'N') ??
    parsedSegs[parsedSegs.length - 1];

  const mainFeats = mainSeg.feats;
  const specPos = getSpecificPosFromFeatures(mainSeg.pos, mainFeats);
  const isVerb = mainSeg.pos === 'V';
  const isParticle = mainSeg.pos === 'P';

  if (
    (!isParticle && mainFeats.includes('NOM')) ||
    mainFeats.includes('MOOD:IND')
  ) {
    return { grammaticalCase: 'marfu', caseLabelBn: 'মারফু (مرفوع)' };
  }
  if (
    (!isParticle && mainFeats.includes('ACC')) ||
    mainFeats.includes('MOOD:SUBJ')
  ) {
    return { grammaticalCase: 'mansub', caseLabelBn: 'মানসুব (منصوب)' };
  }
  if (!isParticle && mainFeats.includes('GEN')) {
    return { grammaticalCase: 'majrur', caseLabelBn: 'মাজরুর (مجرور)' };
  }
  if (mainFeats.includes('MOOD:JUS') || mainFeats.includes('IMPV')) {
    return {
      grammaticalCase: 'majzum',
      caseLabelBn: mainFeats.includes('IMPV')
        ? 'মাজযুম · মাবনি (مجزوم)'
        : 'মাজযুম (مجزوم)',
    };
  }
  if (mainFeats.includes('PRON') || specPos === 'PRON') {
    if (normalizeBareArabic(mainSeg.form).startsWith('ايا')) {
      return {
        grammaticalCase: 'mansub',
        caseLabelBn: 'দমির মানসুব (في محل نصب)',
      };
    }
    return { grammaticalCase: 'damir', caseLabelBn: 'দমির (ضمير)' };
  }
  if (
    isVerb ||
    isParticle ||
    specPos === 'REL' ||
    specPos === 'DEM' ||
    specPos === 'COND' ||
    specPos === 'INTG' ||
    specPos === 'NEG' ||
    specPos === 'INL' ||
    mainFeats.length > 0
  ) {
    return { grammaticalCase: 'mabni', caseLabelBn: 'মাবনি (مبني)' };
  }

  return { grammaticalCase: 'none', caseLabelBn: '' };
}

function detectSentenceClauseInfo(
  ayahWords: MorphSegment[][],
  target: ArabicWordTarget,
  alignedIdx: number
): SentenceClauseInfo | undefined {
  if (ayahWords.length === 0) return undefined;

  const rawParts = target.fullAyahText.trim().split(/\s+/).filter(Boolean);
  const allTokens = tokenizeArabicAyah(target.fullAyahText);
  const wordTokens = allTokens.filter((t) => !t.isWaqf);

  // Track which corpus word indices are followed by a major pause waqf mark
  const pauseAfterTokenIdx = new Set<number>();
  let wCursor = -1;
  let prevBareWord = '';
  const hasSplitMismatch = wordTokens.length !== ayahWords.length;
  for (let i = 0; i < allTokens.length; i++) {
    const tok = allTokens[i];
    if (!tok.isWaqf) {
      const bare = normalizeBareArabic(tok.text);
      const isSecondOfSplit =
        hasSplitMismatch &&
        ((prevBareWord === 'بعد' && bare === 'ما') ||
          (prevBareWord === 'ال' && bare === 'ياسين'));
      if (!isSecondOfSplit) {
        wCursor += 1;
      }
      prevBareWord = bare;
      if (MAJOR_PAUSE_RE.test(tok.text)) {
        pauseAfterTokenIdx.add(wCursor);
      }
    } else if (wCursor >= 0 && MAJOR_PAUSE_RE.test(tok.text)) {
      pauseAfterTokenIdx.add(wCursor);
    }
  }

  const metas = ayahWords.map(getWordMainMeta);
  const isInnaSister = (m: ReturnType<typeof getWordMainMeta>) =>
    (m.pos === 'P' && m.feats.includes('ACC')) || m.feats.includes('FAM:إِنّ');

  const isClauseOpener = (idx: number): boolean => {
    if (idx <= 0) return true;
    if (pauseAfterTokenIdx.has(idx - 1)) return true;
    const m = metas[idx];
    const prev = metas[idx - 1];
    if (m.hasRemOrRsltOrCirc) return true;
    if (isInnaSister(m)) return true;
    if (
      m.hasConjPref &&
      (m.pos === 'V' ||
        m.feats.includes('PRON') ||
        m.feats.includes('DEM') ||
        isInnaSister(m) ||
        m.feats.includes('NEG') ||
        m.feats.includes('COND'))
    ) {
      return true;
    }
    if (m.pos === 'V' && (prev.pos === 'REL' || prev.feats.includes('REL'))) {
      return true;
    }
    return false;
  };

  let clauseStart = alignedIdx;
  while (clauseStart > 0 && !isClauseOpener(clauseStart)) {
    clauseStart -= 1;
  }

  let clauseEnd = alignedIdx;
  while (clauseEnd + 1 < ayahWords.length && !isClauseOpener(clauseEnd + 1)) {
    clauseEnd += 1;
  }

  // Build aligned IndoPak display tokens so even the 4 split-token ayahs slice cleanly
  const alignedDisplayTokens: string[] = [];
  const alignedWordIndices: number[] = [];
  if (wordTokens.length === ayahWords.length) {
    for (const t of wordTokens) {
      alignedDisplayTokens.push(stripArabicWaqf(t.text) || t.text);
      alignedWordIndices.push(t.wordIndex);
    }
  } else {
    for (let i = 0; i < wordTokens.length; i++) {
      const curr = stripArabicWaqf(wordTokens[i].text) || wordTokens[i].text;
      if (i + 1 < wordTokens.length) {
        const next = stripArabicWaqf(wordTokens[i + 1].text) || wordTokens[i + 1].text;
        const a = normalizeBareArabic(curr);
        const b = normalizeBareArabic(next);
        if ((a === 'بعد' && b === 'ما') || (a === 'ال' && b === 'ياسين')) {
          alignedDisplayTokens.push(`${curr} ${next}`);
          alignedWordIndices.push(wordTokens[i].wordIndex);
          i += 1;
          continue;
        }
      }
      alignedDisplayTokens.push(curr);
      alignedWordIndices.push(wordTokens[i].wordIndex);
    }
  }
  const hasAlignedMatch = alignedDisplayTokens.length === ayahWords.length;
  const fallbackTokens = hasAlignedMatch
    ? alignedDisplayTokens
    : rawParts
        .filter((p) => !/^[\u06D6-\u06ED\u0615-\u061E]+$/.test(p))
        .map((p) => stripArabicWaqf(p) || p);
  const clauseArabic = fallbackTokens.slice(clauseStart, clauseEnd + 1).join(' ');
  const clauseWords: ClauseWordItem[] = [];
  for (let i = clauseStart; i <= clauseEnd; i++) {
    const text = fallbackTokens[i] ?? '';
    if (!text) continue;
    const { grammaticalCase } = resolveWordGrammaticalCase(ayahWords[i] ?? []);
    clauseWords.push({
      text,
      wordIndex: hasAlignedMatch ? (alignedWordIndices[i] ?? i) : i,
      grammaticalCase,
      isSelected: i === alignedIdx,
    });
  }

  // Skip leading particles to find the grammatical head of this clause
  let headIdx = clauseStart;
  while (headIdx <= clauseEnd) {
    const m = metas[headIdx];
    const spec = getSpecificPosFromFeatures(m.pos, m.feats);
    // Stop at Harf Mushabbah bil-Fi'l (إِنَّ / أَنَّ) -> always Jumla Ismiyyah
    if (isInnaSister(m) || spec === 'ACC') {
      return {
        clauseType: 'ismiyyah',
        labelBn: 'জুমলা ইসমিয়া (নামবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn: 'এই অংশটি হার্ফ মুশাব্বাহ বিল-ফে’ল (إِنَّ / أَنَّ — ইন্না/আন্না জাতীয় অব্যয়) ও ইসম (নামপদ) দিয়ে গঠিত হওয়ায় এটি জুমলা ইসমিয়া (নামবাচক বাক্য)।',
      };
    }
    // Stop at core verb, noun, pronoun, demonstrative, relative, or prepositional phrase
    if (m.pos === 'V') {
      const isIncompleteKaan = m.feats.some((f) => f === 'FAM:كَان' || f === 'FAM:كَاد');
      return {
        clauseType: 'filiyyah',
        labelBn: isIncompleteKaan
          ? 'জুমলা ফেলিয়া · ফে’লে নাকিস (ক্রিয়াবাচক বাক্য)'
          : 'জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ فِعْلِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn: isIncompleteKaan
          ? 'এই অংশটি ফে’লে নাকিস (অসম্পূর্ণ ক্রিয়া — কানা ও তার সমগোত্রীয়) দিয়ে শুরু হওয়ায় এটি জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য) হিসেবে গণ্য।'
          : 'এই অংশটি ফে’ল (ক্রিয়া) দিয়ে শুরু হয়েছে, তাই এটি জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)।',
      };
    }
    if (m.pos === 'N' && !m.isPrepositional) {
      // Check if an object/pronoun precedes an immediate verb (e.g. إِيَّاكَ نَعْبُدُ)
      const nextMeta = headIdx + 1 <= clauseEnd ? metas[headIdx + 1] : undefined;
      if (
        (m.feats.includes('PRON') || m.feats.includes('ACC')) &&
        !m.feats.includes('NOM') &&
        nextMeta?.pos === 'V'
      ) {
        return {
          clauseType: 'filiyyah',
          labelBn: 'জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)',
          labelAr: 'جُمْلَةٌ فِعْلِيَّةٌ',
          clauseArabic,
          clauseWords,
          reasonBn: 'এখানে মাফ’উল/দমির (কর্ম/সর্বনাম) আগে এলেও মূল বাক্যটি পরবর্তী ফে’ল (ক্রিয়া)-এর ওপর ভিত্তি করে গঠিত জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)।',
        };
      }
      return {
        clauseType: 'ismiyyah',
        labelBn: 'জুমলা ইসমিয়া (নামবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn: 'এই অংশটি ইসম/মুবতাদা (বিশেষ্য বা সর্বনাম) দিয়ে শুরু হয়েছে, তাই এটি জুমলা ইসমিয়া (নামবাচক বাক্য)।',
      };
    }
    if (m.isPrepositional && m.pos === 'N') {
      // Check whether the clause contains a verb vs a nominative subject (Khabar Muqaddam + Mubtada Mu'akhkhar)
      const sliceMetas = metas.slice(headIdx, clauseEnd + 1);
      const hasNomSubject = sliceMetas.some(
        (x) => x.pos === 'N' && (x.feats.includes('NOM') || x.feats.includes('PRON'))
      );
      const firstVerbIdx = sliceMetas.findIndex((x) => x.pos === 'V');
      if (firstVerbIdx !== -1 && !hasNomSubject) {
        return {
          clauseType: 'filiyyah',
          labelBn: 'জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)',
          labelAr: 'جُمْلَةٌ فِعْلِيَّةٌ',
          clauseArabic,
          clauseWords,
          reasonBn: 'শুরুতে মুতাআল্লিক (অব্যয়যুক্ত পদ) থাকলেও মূল বাক্যটি ফে’ল (ক্রিয়া)-কেন্দ্রিক হওয়ায় এটি জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)।',
        };
      }
      return {
        clauseType: 'ismiyyah',
        labelBn: 'জুমলা ইসমিয়া · শিবহু জুমলা (নামবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn: 'এই অংশটি জার-মাজরুর / শিবহু জুমলা (অব্যয়যুক্ত পদগুচ্ছ) ও ইসম (নামবাচক) কাঠামোতে গঠিত হওয়ায় জুমলা ইসমিয়া শ্রেণিভুক্ত।',
      };
    }
    if (!INTRO_PARTICLES.has(spec) && !INTRO_PARTICLES.has(m.pos)) {
      break;
    }
    headIdx += 1;
  }

  const hasAnyVerb = metas.slice(clauseStart, clauseEnd + 1).some((x) => x.pos === 'V');
  return hasAnyVerb
    ? {
        clauseType: 'filiyyah',
        labelBn: 'জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ فِعْلِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn: 'এই অংশে ফে’ল (ক্রিয়াপদ) প্রধান ভূমিকা পালন করছে, তাই এটি জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)।',
      }
    : {
        clauseType: 'ismiyyah',
        labelBn: 'জুমলা ইসমিয়া (নামবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn: 'এই অংশটি ইসম (নামবাচক পদ) ভিত্তিক হওয়ায় এটি জুমলা ইসমিয়া (নামবাচক বাক্য)।',
      };
}

const BAAB_SHORT_AR: Record<string, string> = {
  '1': 'فَعَلَ - يَفْعُلُ / ثُلَاثِيّ مُجَرَّد',
  '2': 'فَعَّلَ (التَّفْعِيل)',
  '3': 'فَاعَلَ (الْمُفَاعَلَة)',
  '4': 'أَفْعَلَ (الْإِفْعَال)',
  '5': 'تَفَعَّلَ (التَّفَعُّل)',
  '6': 'تَفَاعَلَ (التَّفَاعُل)',
  '7': 'اِنْفَعَلَ (الِانْفِعَال)',
  '8': 'اِفْتَعَلَ (الِافْتِعَال)',
  '9': 'اِفْعَلَّ (الِافْعِلَال)',
  '10': 'اِسْتَفْعَلَ (الِاسْتِفْعَال)',
  '11': 'اِفْعَالَّ (الِافْعِيلَال)',
  '12': 'اِفْعَوْعَلَ (الِافْعَوْعَال)',
};

const MAZID_DESC: Record<string, { ar: string; bn: string }> = {
  '1': {
    ar: 'ثُلَاثِيٌّ مُجَرَّدٌ (خَالٍ مِنَ الزِّيَادَةِ)',
    bn: 'সুলাসী মুজাররাদ (৩ অক্ষরের মূল ধাতু — অতিরিক্ত অক্ষর নেই)',
  },
  '2': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفٍ: تَضْعِيفِ الْعَيْنِ',
    bn: 'সুলাসী মাযীদ ফীহ (১ অক্ষর বৃদ্ধি — আইন কালিমায় তাশদীদ)',
  },
  '3': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفٍ: الْأَلِفِ بَعْدَ الْفَاءِ',
    bn: 'সুলাসী মাযীদ ফীহ (১ অক্ষর বৃদ্ধি — ফা কালিমার পর আলিফ)',
  },
  '4': {
    ar: 'رُبَاعِيٌّ مَزِيدٌ بِحَرْفٍ (ثُلَاثِيٌّ مَزِيدٌ بِهَمْزَةِ الْإِفْعَالِ)',
    bn: 'সুলাসী মাযীদ ফীহ (৪ অক্ষরের কাঠামো — শুরুতে ইফ\'আলের হামযা যুক্ত)',
  },
  '5': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفَيْنِ: التَّاءِ وَالتَّضْعِيفِ',
    bn: 'সুলাসী মাযীদ ফীহ (২ অক্ষর বৃদ্ধি — তা ও তাশদীদ)',
  },
  '6': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفَيْنِ: التَّاءِ وَالْأَلِفِ',
    bn: 'সুলাসী মাযীদ ফীহ (২ অক্ষর বৃদ্ধি — তা ও আলিফ)',
  },
  '7': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفَيْنِ: الْهَمْزَةِ وَالنُّونِ',
    bn: 'সুলাসী মাযীদ ফীহ (২ অক্ষর বৃদ্ধি — আলিফ ও নূন)',
  },
  '8': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفَيْنِ: الْهَمْزَةِ وَالتَّاءِ',
    bn: 'সুলাসী মাযীদ ফীহ (২ অক্ষর বৃদ্ধি — আলিফ ও তা)',
  },
  '9': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفَيْنِ: الْهَمْزَةِ وَتَضْعِيفِ اللَّامِ',
    bn: 'সুলাসী মাযীদ ফীহ (২ অক্ষর বৃদ্ধি — আলিফ ও লাম কালিমার দ্বিত্ব)',
  },
  '10': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِثَلَاثَةِ أَحْرُفٍ: الْهَمْزَةِ وَالسِّينِ وَالتَّاءِ',
    bn: 'সুলাসী মাযীদ ফীহ (৩ অক্ষর বৃদ্ধি — আলিফ, সীন ও তা)',
  },
};

const LATENT_PRONOUN_AR: Record<string, { ar: string; bn: string }> = {
  '3MS': { ar: 'هُوَ', bn: 'হুয়া (সে/তিনি)' },
  '3FS': { ar: 'هِيَ', bn: 'হিয়া (সে/তিনি স্ত্রী)' },
  '2MS': { ar: 'أَنْتَ', bn: 'আনতা (তুমি)' },
  '1S': { ar: 'أَنَا', bn: 'আনা (আমি)' },
  '1P': { ar: 'نَحْنُ', bn: 'নাহনু (আমরা)' },
};

const AFAL_AL_KHAMSAH_PGN = new Set(['3MP', '2MP', '3MD', '2MD', '3FD', '2FD', '2FS']);

function isHamzaLetter(ch: string): boolean {
  return ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ء';
}

function isWeakLetter(ch: string): boolean {
  return ch === 'و' || ch === 'ي';
}

interface RootNatureInfo {
  ar: string;
  bn: string;
  isHamzatedFirst: boolean;
  isHamzatedMid: boolean;
  isHamzatedLast: boolean;
  isMithal: boolean;
  isAjwaf: boolean;
  isNaqis: boolean;
  isDoubled: boolean;
  weakMidLetter: string;
  weakLastLetter: string;
}

function classifyRootNature(rootRaw: string): RootNatureInfo | null {
  const letters = rootRaw.split('').filter(Boolean);
  if (letters.length === 0) return null;

  if (letters.length >= 4) {
    return {
      ar: 'رُبَاعِيٌّ مُجَرَّدُ الْأَصْلِ',
      bn: 'রুবায়ী মুজাররাদ (৪ অক্ষরের মূল ধাতু)',
      isHamzatedFirst: isHamzaLetter(letters[0]),
      isHamzatedMid: false,
      isHamzatedLast: false,
      isMithal: false,
      isAjwaf: false,
      isNaqis: false,
      isDoubled: false,
      weakMidLetter: '',
      weakLastLetter: '',
    };
  }

  if (letters.length !== 3) return null;

  const [f, a, l] = letters;
  const hamF = isHamzaLetter(f);
  const hamA = isHamzaLetter(a);
  const hamL = isHamzaLetter(l);
  const weakF = isWeakLetter(f);
  const weakA = isWeakLetter(a);
  const weakL = isWeakLetter(l);
  const doubled = a === l && !weakA;

  const partsAr: string[] = [];
  const partsBn: string[] = [];

  if (weakF && weakL) {
    partsAr.push('مُعْتَلٌّ لَفِيفٌ مَفْرُوقٌ');
    partsBn.push('লাফীফে মাফরূক (প্রথম ও শেষ অক্ষর দুর্বল)');
  } else if (weakA && weakL) {
    partsAr.push('مُعْتَلٌّ لَفِيفٌ مَقْرُونٌ');
    partsBn.push('লাফীফে মাকরূন (মধ্য ও শেষ অক্ষর দুর্বল)');
  } else {
    if (weakF) {
      partsAr.push(`مُعْتَلٌّ مِثَالٌ ${f === 'و' ? 'وَاوِيٌّ' : 'يَائِيٌّ'}`);
      partsBn.push(`মিসাল ${f === 'و' ? 'ওয়াওয়ী' : 'ইয়ায়ী'} (প্রথম অক্ষরে হরফে ইল্লাত)`);
    }
    if (weakA) {
      partsAr.push(`مُعْتَلٌّ أَجْوَفُ ${a === 'و' ? 'وَاوِيٌّ' : 'يَائِيٌّ'}`);
      partsBn.push(`আজওয়াফ ${a === 'و' ? 'ওয়াওয়ী' : 'ইয়ায়ী'} (মধ্য অক্ষরে হরফে ইল্লাত)`);
    }
    if (weakL) {
      partsAr.push(`مُعْتَلٌّ نَاقِصٌ ${l === 'و' ? 'وَاوِيٌّ' : 'يَائِيٌّ'}`);
      partsBn.push(`নাকিস ${l === 'و' ? 'ওয়াওয়ী' : 'ইয়ায়ী'} (শেষ অক্ষরে হরফে ইল্লাত)`);
    }
  }

  if (doubled) {
    partsAr.push('مُضَاعَفٌ ثُلَاثِيٌّ');
    partsBn.push('মুদাআফ (শেষ দুটি অক্ষর একই)');
  }

  if (hamF) {
    partsAr.push(partsAr.length === 0 ? 'صَحِيحٌ مَهْمُوزُ الْفَاءِ' : 'مَهْمُوزُ الْفَاءِ');
    partsBn.push('মাহমুযুল ফা (প্রথম অক্ষরে হামযা)');
  }
  if (hamA) {
    partsAr.push(partsAr.length === 0 ? 'صَحِيحٌ مَهْمُوزُ الْعَيْنِ' : 'مَهْمُوزُ الْعَيْنِ');
    partsBn.push('মাহমুযুল আইন (মধ্য অক্ষরে হামযা)');
  }
  if (hamL) {
    partsAr.push(partsAr.length === 0 ? 'صَحِيحٌ مَهْمُوزُ اللَّامِ' : 'مَهْمُوزُ اللَّامِ');
    partsBn.push('মাহমুযুল লাম (শেষ অক্ষরে হামযা)');
  }

  if (partsAr.length === 0) {
    partsAr.push('صَحِيحٌ سَالِمٌ');
    partsBn.push('সহীহ সালিম (হামযা, দ্বিত্ব ও দুর্বল অক্ষরমুক্ত)');
  }

  return {
    ar: partsAr.join(' '),
    bn: partsBn.join(' ও '),
    isHamzatedFirst: hamF,
    isHamzatedMid: hamA,
    isHamzatedLast: hamL,
    isMithal: weakF,
    isAjwaf: weakA,
    isNaqis: weakL,
    isDoubled: doubled,
    weakMidLetter: weakA ? a : '',
    weakLastLetter: weakL ? l : '',
  };
}

function getVerbWaznAndAsl(
  rootRaw: string,
  vf: string,
  tense: 'PERF' | 'IMPF' | 'IMPV',
  isPass: boolean,
  pgn: string | undefined,
  surfaceWord: string,
  rootNature: RootNatureInfo | null
): {
  aslAr?: string;
  waznAr?: string;
  ilalAr?: string;
  ilalBn?: string;
} {
  const letters = rootRaw.split('').filter(Boolean);
  if (letters.length !== 3) return {};
  const [f, a, l] = letters;
  const pgnSafe = pgn || '3MS';

  // Form-based morphological meters (الميزان الصرفي) for imperfect/perfect/imperative
  const impfPrefix =
    pgnSafe === '1S'
      ? 'أَ'
      : pgnSafe === '1P'
        ? 'نَ'
        : pgnSafe === '3FS' || pgnSafe.startsWith('2')
          ? 'تَ'
          : 'يَ';
  const sufWazn =
    pgnSafe === '3MP' || pgnSafe === '2MP'
      ? 'ُونَ'
      : pgnSafe === '3MD' || pgnSafe === '2MD' || pgnSafe === '3FD' || pgnSafe === '2FD'
        ? 'َانِ'
        : pgnSafe === '2FS'
          ? 'ِينَ'
          : pgnSafe === '3FP' || pgnSafe === '2FP'
            ? 'ْنَ'
            : 'ُ';

  let waznAr = '';
  if (tense === 'IMPF') {
    const p = isPass || vf === '2' || vf === '3' || vf === '4' ? impfPrefix.replace('َ', 'ُ') : impfPrefix;
    const baseByVf: Record<string, string> = {
      '1': `${p}فْعُل${sufWazn}`,
      '2': `${p}فَعِّل${sufWazn}`,
      '3': `${p}فَاعِل${sufWazn}`,
      '4': `${p}فْعِل${sufWazn}`,
      '5': `${impfPrefix}تَفَعَّل${sufWazn}`,
      '6': `${impfPrefix}تَفَاعَل${sufWazn}`,
      '7': `${impfPrefix}نْفَعِل${sufWazn}`,
      '8': `${impfPrefix}فْتَعِل${sufWazn}`,
      '9': `${impfPrefix}فْعَلّ${sufWazn}`,
      '10': `${impfPrefix}سْتَفْعِل${sufWazn}`,
    };
    waznAr = baseByVf[vf] || '';
  } else if (tense === 'PERF') {
    const basePerf: Record<string, string> = {
      '1': isPass ? 'فُعِلَ' : 'فَعَلَ',
      '2': isPass ? 'فُعِّلَ' : 'فَعَّلَ',
      '3': isPass ? 'فُوعِلَ' : 'فَاعَلَ',
      '4': isPass ? 'أُفْعِلَ' : 'أَفْعَلَ',
      '5': 'تَفَعَّلَ',
      '6': 'تَفَاعَلَ',
      '7': 'اِنْفَعَلَ',
      '8': 'اِفْتَعَلَ',
      '9': 'اِفْعَلَّ',
      '10': 'اِسْتَفْعَلَ',
    };
    waznAr = basePerf[vf] || '';
  } else if (tense === 'IMPV') {
    const baseImpv: Record<string, string> = {
      '1': 'اُفْعُلْ / اِفْعِلْ',
      '2': 'فَعِّلْ',
      '3': 'فَاعِلْ',
      '4': 'أَفْعِلْ',
      '5': 'تَفَعَّلْ',
      '6': 'تَفَاعَلْ',
      '7': 'اِنْفَعِلْ',
      '8': 'اِفْتَعِلْ',
      '10': 'اِسْتَفْعِلْ',
    };
    waznAr = baseImpv[vf] || '';
  }

  // Specific classical I'lal & Asl rules
  if (vf === '4' && rootNature?.isHamzatedFirst) {
    if (tense === 'IMPF') {
      const barePre =
        pgnSafe === '1S' ? 'أُ' : pgnSafe === '1P' ? 'نُ' : pgnSafe === '3FS' || pgnSafe.startsWith('2') ? 'تُ' : 'يُ';
      const endForm = sufWazn === 'ُ' ? 'ُ' : sufWazn;
      return {
        aslAr: `${barePre}ؤَ${f}ْ${a}ِ${l}${endForm}`,
        waznAr: `${barePre}ؤَفْعِل${endForm}`,
        ilalAr: 'فِيهِ إِعْلَالٌ بِحَذْفِ حَرْفِ الْهَمْزَةِ لِلتَّخْفِيفِ',
        ilalBn: 'তা\'লীল (ই\'লাল): পাশাপাশি দুটি হামযা এড়াতে ও উচ্চারণ সহজ করতে বাবে ইফ\'আলের অতিরিক্ত হামযাটি বিলুপ্ত করা হয়েছে (তাখফীফ)',
      };
    }
    if (tense === 'PERF') {
      return {
        aslAr: `أَأْ${a}َ${l}َ`,
        waznAr,
        ilalAr: 'فِيهِ إِبْدَالُ الْهَمْزَةِ الثَّانِيَةِ أَلِفًا لِاجْتِمَاعِ هَمْزَتَيْنِ',
        ilalBn: 'তা\'লীল (ইবদাল): পরপর দুটি হামযা একত্র হওয়ায় দ্বিতীয় সাকিনযুক্ত হামযাটিকে আলিফে পরিবর্তন করে মাদ্দ করা হয়েছে',
      };
    }
  }

  if (rootNature?.isAjwaf) {
    if (vf === '4' && tense === 'IMPF') {
      const midLetterAr = rootNature.weakMidLetter === 'و' ? 'الْوَاوِ' : 'الْيَاءِ';
      return {
        aslAr: `${impfPrefix.replace('َ', 'ُ')}${f}ْ${rootNature.weakMidLetter}ِ${l}${sufWazn}`,
        waznAr,
        ilalAr: `فِيهِ إِعْلَالٌ بِالنَّقْلِ وَالْقَلْبِ (نُقِلَتْ حَرَكَةُ ${midLetterAr} إِلَى الْفَاءِ ثُمَّ قُلِبَتْ يَاءً)`,
        ilalBn: `তা\'লীল (নকল ও কলব): দুর্বল মধ্য-অক্ষর (${rootNature.weakMidLetter})-এর হরকত পূর্ববর্তী অক্ষরে স্থানান্তর করে সেটিকে আলিফ/ইয়ায় রূপান্তর করা হয়েছে`,
      };
    }
    return {
      aslAr: tense === 'PERF' && vf === '1' ? `${f}َ${rootNature.weakMidLetter}َ${l}َ` : undefined,
      waznAr,
      ilalAr: 'فِيهِ إِعْلَالٌ فِي عَيْنِ الْكَلِمَةِ (أَجْوَفُ)',
      ilalBn: 'তা\'লীল: মধ্য অক্ষরটি হরফে ইল্লাত (আজওয়াফ) হওয়ায় নিয়ম অনুযায়ী ই\'লাল/রূপান্তর ঘটেছে',
    };
  }

  if (rootNature?.isMithal && vf === '1' && tense === 'IMPF' && rootNature.ar.includes('وَاوِيٌّ')) {
    return {
      aslAr: `${impfPrefix}وْ${a}ِ${l}ُ`,
      waznAr: `${impfPrefix}عِلُ`,
      ilalAr: 'فِيهِ إِعْلَالٌ بِحَذْفِ فَاءِ الْكَلِمَةِ (الْوَاوِ) لِوُقُوعِهَا بَيْنَ يَاءِ الْمُضَارَعَةِ وَالْكَسْرَةِ',
      ilalBn: 'তা\'লীল (হযফ): মুদারির আলামত ও কাসরার মাঝে পড়ায় প্রথম অক্ষর (ওয়াও) বিলুপ্ত হয়েছে',
    };
  }

  if (rootNature?.isNaqis) {
    return {
      waznAr,
      ilalAr: 'فِيهِ إِعْلَالٌ فِي لَامِ الْكَلِمَةِ (نَاقِصٌ)',
      ilalBn: 'তা\'লীল: শেষ অক্ষরটি হরফে ইল্লাত (নাকিস) হওয়ায় প্রয়োজনীয় ই\'লাল বা বিলুপ্তি ঘটেছে',
    };
  }

  if (rootNature?.isDoubled) {
    return {
      waznAr,
      ilalAr: 'فِيهِ إِدْغَامُ الْمِثْلَيْنِ (تَضْعِيفُ الْعَيْنِ وَاللَّامِ)',
      ilalBn: 'ইদগাম: শেষ দুটি সমজাতীয় অক্ষর একত্রে মিলিয়ে তাশদীদ করা হয়েছে',
    };
  }

  if (vf === '8' && (rootNature?.isMithal || f === 'ص' || f === 'ض' || f === 'ط' || f === 'ظ' || f === 'د' || f === 'ذ' || f === 'ز')) {
    return {
      waznAr,
      ilalAr: 'فِيهِ إِبْدَالٌ فِي فَائِهِ أَوْ تَاءِ الِافْتِعَالِ',
      ilalBn: 'ইবদাল: বাবে ইফতি\'আলের উচ্চারণ সামঞ্জস্যের জন্য হরফ পরিবর্তন/ইদগাম ঘটেছে',
    };
  }

  return {
    waznAr,
    ilalAr: 'سَالِمٌ مِنَ الْإِعْلَالِ وَالْإِبْدَالِ',
    ilalBn: 'শব্দটি ই\'লাল ও ইবদালমুক্ত (নিয়মিত রূপ)',
  };
}

function describeSuffixDetailed(
  form: string,
  feats: string[],
  mainPos: string,
  isMainPassive: boolean,
  hasInnaPrefix: boolean,
  isPerfVerb: boolean,
  mainPgnTag?: string
): {
  ar: string;
  bn: string;
  isSubjectPronoun: boolean;
} {
  // Normalize Uthmani dagger alef (\u0670) -> 'ا' so 'نَٰ' matches 'نا'
  const bare = normalizeBareArabic(form.replace(/\u0670/g, 'ا'));
  const pgnTag = feats.find((f) => PGN_AR[f]);
  const pgnAr = pgnTag ? ` ${PGN_AR[pgnTag]}` : '';
  const pgnBn = pgnTag ? ` (${PGN_BN[pgnTag]})` : '';

  if (mainPos === 'V') {
    const isNaSubject = isPerfVerb && bare === 'نا' && mainPgnTag === '1P' && pgnTag === '1P';
    const isSubject =
      bare === 'ون' ||
      bare === 'و' ||
      bare === 'وا' ||
      bare === 'ان' ||
      bare === 'ا' ||
      bare === 'ين' ||
      (bare === 'ي' && pgnTag === '2FS') ||
      bare === 'ت' ||
      bare === 'تم' ||
      bare === 'تما' ||
      bare === 'تن' ||
      isNaSubject ||
      (bare === 'ن' && (pgnTag === '3FP' || pgnTag === '2FP'));

    if (isSubject) {
      let pronounTitleAr = 'ضَمِيرٌ مُتَّصِلٌ';
      let pronounTitleBn = '';
      let mabniOnAr = 'عَلَى السُّكُونِ';
      let mabniOnBn = 'সুকুন';

      if (bare === 'ون' || bare === 'و' || bare === 'وا') {
        pronounTitleAr = 'وَاوُ الْجَمَاعَةِ';
        pronounTitleBn = 'ওয়াউল জামাআহ (বহুবচনের সর্বনাম)';
        mabniOnAr = 'عَلَى السُّكُونِ';
        mabniOnBn = 'সুকুন';
      } else if (bare === 'ان' || bare === 'ا') {
        pronounTitleAr = 'أَلِفُ الِاثْنَيْنِ';
        pronounTitleBn = 'আলিফুল ইসনাইন (দ্বিবচনের সর্বনাম)';
        mabniOnAr = 'عَلَى السُّكُونِ';
        mabniOnBn = 'সুকুন';
      } else if (bare === 'ين' || bare === 'ي') {
        pronounTitleAr = 'يَاءُ الْمُخَاطَبَةِ';
        pronounTitleBn = 'ইয়াউল মুখাতাবাহ';
        mabniOnAr = 'عَلَى السُّكُونِ';
        mabniOnBn = 'সুকুন';
      } else if (bare === 'ن') {
        pronounTitleAr = 'نُونُ النِّسْوَةِ';
        pronounTitleBn = 'নূনুন নিসওয়াহ';
        mabniOnAr = 'عَلَى الْفَتْحِ';
        mabniOnBn = 'ফাতহাহ (যবর)';
      } else if (bare === 'نا') {
        pronounTitleAr = 'نَا الْفَاعِلِينَ';
        pronounTitleBn = 'না-ফা\'ইলীন';
        mabniOnAr = 'عَلَى السُّكُونِ';
        mabniOnBn = 'সুকুন';
      } else {
        pronounTitleAr = 'تَاءُ الْفَاعِلِ';
        pronounTitleBn = 'তা-উল ফা\'ইল';
        if (bare === 'ت') {
          if (form.includes('\u064F')) {
            mabniOnAr = 'عَلَى الضَّمِّ';
            mabniOnBn = 'দম্মাহ (পেশ)';
          } else if (form.includes('\u0650')) {
            mabniOnAr = 'عَلَى الْكَسْرِ';
            mabniOnBn = 'কাসরাহ (যের)';
          } else {
            mabniOnAr = 'عَلَى الْفَتْحِ';
            mabniOnBn = 'ফাতহাহ (যবর)';
          }
        } else {
          mabniOnAr = 'عَلَى السُّكُونِ';
          mabniOnBn = 'সুকুন';
        }
      }

      const roleAr = isMainPassive ? 'نَائِبُ فَاعِلٍ' : 'فَاعِلٌ';
      const roleBn = isMainPassive ? 'নায়েবে ফা\'ইল (কর্মকর্তা)' : 'ফা\'ইল (কর্তা)';

      return {
        ar: `وَ(${form} : ${pronounTitleAr}) ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ ${mabniOnAr} فِي مَحَلِّ رَفْعٍ ${roleAr}`,
        bn: `দমির মুত্তাসিল "${form}"${pronounTitleBn ? ` — ${pronounTitleBn}` : ' (যুক্ত সর্বনাম)'} — ${mabniOnBn}-এর ওপর মাবনি (অপরিবর্তনীয়) এবং মারফু স্থানে ${roleBn} হিসেবে ব্যবহৃত${pgnBn}`,
        isSubjectPronoun: true,
      };
    }

    // Object pronoun attached to verb
    return {
      ar: `وَ(${form}) ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ فِي مَحَلِّ نَصْبٍ مَفْعُولٌ بِهِ${pgnAr}`,
      bn: `দমির মুত্তাসিল "${form}" (যুক্ত সর্বনাম) মানসুব স্থানে মাফ'উল বিহী (কর্মপদ) হিসেবে বসেছে${pgnBn}`,
      isSubjectPronoun: false,
    };
  }

  if (mainPos === 'P' || hasInnaPrefix) {
    if (hasInnaPrefix) {
      return {
        ar: `وَ(${form}) ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ فِي مَحَلِّ نَصْبٍ اسْمُ إِنَّ (أَوْ أَخَوَاتِهَا)${pgnAr}`,
        bn: `দমির মুত্তাসিল "${form}" (যুক্ত সর্বনাম) হার্ফে নাসিখের (ইন্না ও তার সমগোত্রীয়) ইসম হিসেবে মানসুব স্থানে রয়েছে${pgnBn}`,
        isSubjectPronoun: false,
      };
    }
    return {
      ar: `وَ(${form}) ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ فِي مَحَلِّ خَفْضٍ (جَرٍّ) بِحَرْفِ الْخَفْضِ${pgnAr}`,
      bn: `দমির মুত্তাসিল "${form}" (যুক্ত সর্বনাম) হার্ফে খাফদ / জারের কারণে মাজরুর (মাখফুদ) স্থানে রয়েছে${pgnBn}`,
      isSubjectPronoun: false,
    };
  }

  return {
    ar: `وَ(${form}) ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ فِي مَحَلِّ خَفْضٍ (جَرٍّ) مُضَافٌ إِلَيْهِ${pgnAr}`,
    bn: `দমির মুত্তাসিল "${form}" (যুক্ত সর্বনাম) মাখফুদ (মাজরুর) স্থানে মুদাফ ইলাইহি (সম্বন্ধ পদ) হিসেবে ব্যবহৃত${pgnBn}`,
    isSubjectPronoun: false,
  };
}

export async function analyzeWordHybrid(target: ArabicWordTarget): Promise<{
  analysis: WordGrammarAnalysis;
  resolvedAudioUrl: string;
}> {
  const [surahMorph, verbMap, wbwMap] = await Promise.all([
    loadSurahMorphology(target.surahId),
    loadVerbMap(),
    fetchQuranComAyahWbw(target.surahId, target.ayahNumber),
  ]);

  const ayahWords = surahMorph[String(target.ayahNumber)] ?? [];
  const alignedIdx = resolveAlignedWordIndex(target, ayahWords.length);
  const segments: MorphSegment[] = ayahWords[alignedIdx] ?? [];
  const wbw = wbwMap.get(alignedIdx);

  const cleanWord = stripQpcDotGlyphs(stripArabicWaqf(target.word) || target.word);
  const resolvedAudioUrl =
    wbw?.audioUrl ||
    getQuranWbwAudioUrl(target.surahId, target.ayahNumber, alignedIdx);

  if (segments.length === 0) {
    return {
      resolvedAudioUrl,
      analysis: {
        word: cleanWord,
        meaningBn: wbw?.meaningBn || 'অর্থ পাওয়া যায়নি',
        partOfSpeechBn: 'শব্দ',
        partOfSpeechAr: 'كَلِمَةٌ',
        grammaticalCase: 'none',
        caseLabelBn: '',
        grammaticalRoleBn: wbw?.transliteration
          ? `উচ্চারণ: ${wbw.transliteration}`
          : 'কুরআনিক শব্দ',
        grammaticalRoleAr: '',
        root: '—',
        lemma: cleanWord,
        isVerb: false,
        verbDetails: {
          babName: '',
          madi: '',
          mudari: '',
          amr: '',
          activeParticiple: '',
          passiveParticiple: '',
          masdar: '',
        },
        irabArabic: `${cleanWord} : كَلِمَةٌ قُرْآنِيَّةٌ`,
        irabExplanationBn: 'এই শব্দের বিস্তারিত কর্পাস তথ্য পাওয়া যায়নি।',
      },
    };
  }

  const parsedSegs = segments.map(([rawForm, pos, featStr]) => {
    const form = stripQpcDotGlyphs(rawForm);
    const feats = featStr ? featStr.split('|').filter(Boolean) : [];
    const isPref = feats.includes('PREF');
    const isSuff = feats.includes('SUFF');
    return { form, pos, feats, isPref, isSuff };
  });

  // Identify primary stem segment (non-PREF and non-SUFF, preferring V or N)
  const mainSeg =
    parsedSegs.find((s) => !s.isPref && !s.isSuff) ??
    parsedSegs.find((s) => s.pos === 'V' || s.pos === 'N') ??
    parsedSegs[parsedSegs.length - 1];

  const mainFeats = mainSeg.feats;
  const specPos = getSpecificPosFromFeatures(mainSeg.pos, mainFeats);
  const rootTag = stripQpcDotGlyphs(mainFeats.find((f) => f.startsWith('ROOT:'))?.slice(5) ?? '');
  const lemTag = stripQpcDotGlyphs(mainFeats.find((f) => f.startsWith('LEM:'))?.slice(4) ?? '');
  const vfTag = mainFeats.find((f) => f.startsWith('VF:'))?.slice(3) ?? '';
  const pgnTag = mainFeats.find((f) => PGN_AR[f]);

  const isVerb = mainSeg.pos === 'V';
  const isPassive = mainFeats.includes('PASS');
  const hasPrepPrefix = parsedSegs.some(
    (s) => s.isPref && (s.pos === 'P' || s.feats.includes('P'))
  );
  const hasDetPrefix = parsedSegs.some(
    (s) => s.isPref && (s.feats.includes('DET') || s.pos === 'DET')
  );
  const hasInnaSister = mainSeg.pos === 'P' && (specPos === 'ACC' || mainFeats.includes('FAM:إِنّ'));

  // Grammatical Case / Mood mapping -> Mandatory UI colors
  const { grammaticalCase, caseLabelBn } = resolveWordGrammaticalCase(segments);

  // POS Bengali & Arabic
  let partOfSpeechBn = POS_LABELS[specPos]?.bn ?? POS_LABELS[mainSeg.pos]?.bn ?? 'শব্দ';
  let partOfSpeechAr = POS_LABELS[specPos]?.ar ?? POS_LABELS[mainSeg.pos]?.ar ?? 'كَلِمَةٌ';

  if (isVerb) {
    if (mainFeats.includes('PERF')) {
      partOfSpeechBn = 'ফে\'লে মাদী (অতীতকালের ক্রিয়া)';
      partOfSpeechAr = isPassive
        ? 'فِعْلٌ مَاضٍ مَبْنِيٌّ لِلْمَجْهُولِ'
        : 'فِعْلٌ مَاضٍ';
    } else if (mainFeats.includes('IMPF')) {
      partOfSpeechBn = 'ফে\'লে মুদারি (বর্তমান/ভবিষ্যৎ ক্রিয়া)';
      partOfSpeechAr = isPassive
        ? 'فِعْلٌ مُضَارِعٌ مَبْنِيٌّ لِلْمَجْهُولِ'
        : 'فِعْلٌ مُضَارِعٌ';
    } else if (mainFeats.includes('IMPV')) {
      partOfSpeechBn = 'ফে\'লে আমর (আদেশসূচক ক্রিয়া)';
      partOfSpeechAr = 'فِعْلُ أَمْرٍ';
    }
  } else if (mainFeats.includes('ACT_PCPL')) {
    partOfSpeechBn = 'ইসমে ফায়েল (কর্তৃবাচক বিশেষ্য)';
    partOfSpeechAr = 'اِسْمُ فَاعِلٍ';
  } else if (mainFeats.includes('PASS_PCPL')) {
    partOfSpeechBn = 'ইসমে মাফউল (কর্মবাচক বিশেষ্য)';
    partOfSpeechAr = 'اِسْمُ مَفْعُولٍ';
  } else if (mainFeats.includes('VN')) {
    partOfSpeechBn = 'মাসদার (ক্রিয়াবিশেষ্য)';
    partOfSpeechAr = 'مَصْدَرٌ';
  }

  // Syntactic Role (Arabic term first, Bengali meaning in brackets)
  let grammaticalRoleBn = partOfSpeechBn;
  let grammaticalRoleAr = partOfSpeechAr;

  if (hasPrepPrefix && grammaticalCase === 'majrur') {
    grammaticalRoleBn = 'জার ও মাজরুর (অব্যয়যুক্ত বিশেষ্য)';
    grammaticalRoleAr = 'جَارٌّ وَمَجْرُورٌ';
  } else if (grammaticalCase === 'marfu' && !isVerb) {
    grammaticalRoleBn =
      specPos === 'ADJ'
        ? 'না\'ত মারফু (মারফু বিশেষণ)'
        : 'ইসম মারফু (কর্তা / উদ্দেশ্য বিশেষ্য)';
    grammaticalRoleAr = specPos === 'ADJ' ? 'نَعْتٌ مَرْفُوعٌ' : 'اِسْمٌ مَرْفُوعٌ';
  } else if (grammaticalCase === 'mansub' && !isVerb) {
    grammaticalRoleBn =
      specPos === 'ADJ'
        ? 'না\'ত মানসুব (মানসুব বিশেষণ)'
        : 'ইসম মানসুব (কর্ম / অবস্থা বিশেষ্য)';
    grammaticalRoleAr = specPos === 'ADJ' ? 'نَعْتٌ مَنْصُوبٌ' : 'اِسْمٌ مَنْصُوبٌ';
  } else if (grammaticalCase === 'majrur' && !isVerb) {
    grammaticalRoleBn =
      specPos === 'ADJ'
        ? 'না\'ত মাজরুর (মাজরুর বিশেষণ)'
        : 'ইসম মাজরুর (সম্বন্ধ / ইদাফাহ বিশেষ্য)';
    grammaticalRoleAr = specPos === 'ADJ' ? 'نَعْتٌ مَجْرُورٌ' : 'اِسْمٌ مَجْرُورٌ';
  } else if (isVerb) {
    grammaticalRoleBn =
      grammaticalCase === 'marfu'
        ? 'ফে\'ল মুদারি মারফু (বর্তমান/ভবিষ্যৎ ক্রিয়া)'
        : grammaticalCase === 'mansub'
          ? 'ফে\'ল মুদারি মানসুব (নাসবযুক্ত ক্রিয়া)'
          : grammaticalCase === 'majzum'
            ? 'ফে\'ল মুদারি মাজযুম (জযমযুক্ত ক্রিয়া)'
            : mainFeats.includes('IMPV')
              ? 'ফে\'লে আমর (আদেশসূচক ক্রিয়া)'
              : 'ফে\'লে মাদী (অতীতকালের ক্রিয়া)';
    grammaticalRoleAr = partOfSpeechAr;
  }

  // Verb Sarf Details
  let verbDetails: VerbDetails = {
    babName: '',
    madi: '',
    mudari: '',
    amr: '',
    activeParticiple: '',
    passiveParticiple: '',
    masdar: '',
  };

  if (isVerb) {
    const vf = vfTag || '1';
    const attested = rootTag ? verbMap[`${rootTag}|${vf}`] : undefined;
    const synth = rootTag
      ? deriveStandardSarf(rootTag, vf)
      : deriveStandardSarf('', vf);

    const lemSafeMadi =
      lemTag && !lemTag.startsWith('ي') && !lemTag.startsWith('ت') && !lemTag.startsWith('ن')
        ? lemTag
        : '';

    verbDetails = {
      babName: BAAB_NAMES[vf] || `ফর্ম ${vf}`,
      madi: stripQpcDotGlyphs(attested?.madi || lemSafeMadi || synth.madi || '—'),
      mudari: stripQpcDotGlyphs(attested?.mudari || synth.mudari || '—'),
      amr: stripQpcDotGlyphs(attested?.amr || synth.amr || '—'),
      activeParticiple: stripQpcDotGlyphs(attested?.act || synth.activeParticiple || '—'),
      passiveParticiple: stripQpcDotGlyphs(attested?.pass || synth.passiveParticiple || '—'),
      masdar: stripQpcDotGlyphs(attested?.vn || synth.masdar || '—'),
    };
  }

  // Context clues from neighbouring words in ayahWords
  const prevWordMeta = alignedIdx > 0 ? getWordMainMeta(ayahWords[alignedIdx - 1]) : null;
  const prevWordIsRel = Boolean(
    prevWordMeta && (prevWordMeta.pos === 'REL' || prevWordMeta.feats.includes('REL'))
  );
  const prevWordIsPrep = Boolean(
    prevWordMeta &&
      prevWordMeta.pos === 'P' &&
      !prevWordMeta.feats.includes('CONJ') &&
      !prevWordMeta.feats.includes('REM') &&
      !prevWordMeta.feats.includes('ACC')
  );
  const prevWordIsInna = Boolean(
    prevWordMeta &&
      (prevWordMeta.feats.includes('ACC') && prevWordMeta.pos === 'P' ||
        prevWordMeta.feats.includes('FAM:إِنّ'))
  );

  const rootNature = classifyRootNature(rootTag);

  const isKaanSister = isVerb && mainFeats.some((f) => f === 'FAM:كَان' || f === 'FAM:كَاد');
  const prevWordIsGen = Boolean(prevWordMeta && prevWordMeta.feats.includes('GEN'));
  const prevWordIsNom = Boolean(prevWordMeta && prevWordMeta.feats.includes('NOM'));
  const prevWordIsAcc = Boolean(prevWordMeta && prevWordMeta.feats.includes('ACC'));
  const prevWordHasDet = Boolean(
    alignedIdx > 0 &&
      ayahWords[alignedIdx - 1].some(([, p, f]) => p === 'DET' || f.split('|').includes('DET'))
  );

  // =========================================================================
  // 1) Classical I'rab (الإعراب) Lines in the style of Matn al-Ajurrumiyyah
  // =========================================================================
  const irabClausesAr: string[] = [];
  const bnNotes: string[] = [];
  let attachedSubjectFound = false;

  for (const seg of parsedSegs) {
    if (seg.isPref) {
      const desc = describePrefixSegment(seg.form, seg.pos, seg.feats);
      irabClausesAr.push(desc.ar);
      bnNotes.push(desc.bn);
    } else if (seg.isSuff) {
      const desc = describeSuffixDetailed(
        seg.form,
        seg.feats,
        mainSeg.pos,
        isPassive,
        hasInnaSister,
        isVerb && mainFeats.includes('PERF'),
        pgnTag
      );
      if (desc.isSubjectPronoun) attachedSubjectFound = true;
      irabClausesAr.push(desc.ar);
      bnNotes.push(desc.bn);
    } else if (isVerb) {
      const isImpf = mainFeats.includes('IMPF');
      const isPerf = mainFeats.includes('PERF');
      const isImpv = mainFeats.includes('IMPV');
      const isAfalKhamsah = isImpf && Boolean(pgnTag && AFAL_AL_KHAMSAH_PGN.has(pgnTag));
      const hasNiswahAttach =
        isImpf &&
        (pgnTag === '3FP' || pgnTag === '2FP') &&
        parsedSegs.some((s) => s.isSuff && normalizeBareArabic(s.form) === 'ن');
      const bareForm = normalizeBareArabic(seg.form);
      const endsWithWeakAlif = /[ىا]$/.test(bareForm);
      const endsWithWeakWawOrYa = /[وي]$/.test(bareForm);
      const kaanNoteAr = isKaanSister
        ? 'نَاقِصٌ (مِنْ أَخَوَاتِ كَانَ) يَرْفَعُ الِاسْمَ وَيَنْصِبُ الْخَبَرَ '
        : '';

      if (isImpf) {
        if (hasNiswahAttach) {
          irabClausesAr.push(
            `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَبْنِيٌّ عَلَى السُّكُونِ لِاتِّصَالِهِ بِنُونِ النِّسْوَةِ`.replace(/\s+/g, ' ').trim()
          );
          bnNotes.push(
            `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn}; নূনুন নিসওয়াহ (স্ত্রী-বহুবচনের নূন) যুক্ত হওয়ায় এটি সুকুনের ওপর মাবনি`
          );
        } else if (mainFeats.includes('MOOD:IND')) {
          if (isAfalKhamsah) {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَرْفُوعٌ لِتَجَرُّدِهِ عَنِ النَّاصِبِ وَالْجَازِمِ - وَعَلَامَةُ رَفْعِهِ ثُبُوتُ النُّونِ نِيَابَةً عَنِ الضَّمَّةِ لِأَنَّهُ مِنَ الْأَفْعَالِ الْخَمْسَةِ`.replace(/\s+/g, ' ').trim()
            );
            bnNotes.push(
              `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn}; পূর্বে নাসিব বা জাযিম না থাকায় মারফু এবং আফ'আলুল খামসাহ হওয়ায় এর রাফ-এর চিহ্ন থুবুতুন নূন — শেষে নূন (ن) বহাল থাকা`
            );
          } else if (rootNature?.isNaqis && (endsWithWeakAlif || endsWithWeakWawOrYa)) {
            const muqaddarReasonAr = endsWithWeakAlif
              ? 'الضَّمَّةُ الْمُقَدَّرَةُ عَلَى الْأَلِفِ مَنَعَ مِنْ ظُهُورِهَا التَّعَذُّرُ'
              : 'الضَّمَّةُ الْمُقَدَّرَةُ عَلَى آخِرِهِ مَنَعَ مِنْ ظُهُورِهَا الثِّقَلُ';
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَرْفُوعٌ لِتَجَرُّدِهِ عَنِ النَّاصِبِ وَالْجَازِمِ - وَعَلَامَةُ رَفْعِهِ ${muqaddarReasonAr}`.replace(/\s+/g, ' ').trim()
            );
            bnNotes.push(
              `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn}; পূর্বে নাসিব বা জাযিম না থাকায় মারফু এবং শেষে হরফে ইল্লাত থাকায় এর রাফ-এর চিহ্ন দম্মাহ মুকাদ্দারাহ (উহ্য পেশ)`
            );
          } else {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَرْفُوعٌ لِتَجَرُّدِهِ عَنِ النَّاصِبِ وَالْجَازِمِ - وَعَلَامَةُ رَفْعِهِ الضَّمَّةُ الظَّاهِرَةُ فِي آخِرِهِ`.replace(/\s+/g, ' ').trim()
            );
            bnNotes.push(
              `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn}; পূর্বে নাসিব বা জাযিম না থাকায় মারফু এবং এর রাফ-এর চিহ্ন শেষ অক্ষরে স্পষ্ট দম্মাহ (পেশ)`
            );
          }
        } else if (mainFeats.includes('MOOD:SUBJ')) {
          if (isAfalKhamsah) {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَنْصُوبٌ - وَعَلَامَةُ نَصْبِهِ حَذْفُ النُّونِ نِيَابَةً عَنِ الْفَتْحَةِ لِأَنَّهُ مِنَ الْأَفْعَالِ الْخَمْسَةِ`.replace(/\s+/g, ' ').trim()
            );
            bnNotes.push(
              `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — মানসুব; আফ'আলুল খামসাহ হওয়ায় নাসব অবস্থায় হযফুন নূন (শেষের নূন ন-এর বিলুপ্তি) হয়েছে`
            );
          } else {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَنْصُوبٌ - وَعَلَامَةُ نَصْبِهِ الْفَتْحَةُ ${
                endsWithWeakAlif
                  ? 'الْمُقَدَّرَةُ عَلَى الْأَلِفِ مَنَعَ مِنْ ظُهُورِهَا التَّعَذُّرُ'
                  : 'الظَّاهِرَةُ فِي آخِرِهِ'
              }`.replace(/\s+/g, ' ').trim()
            );
            bnNotes.push(
              `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — মানসুব; এর নাসব-এর চিহ্ন হলো ফাতহাহ (যবর)`
            );
          }
        } else if (mainFeats.includes('MOOD:JUS')) {
          if (isAfalKhamsah) {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَجْزُومٌ - وَعَلَامَةُ جَزْمِهِ حَذْفُ النُّونِ نِيَابَةً عَنِ السُّكُونِ لِأَنَّهُ مِنَ الْأَفْعَالِ الْخَمْسَةِ`.replace(/\s+/g, ' ').trim()
            );
            bnNotes.push(
              `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — মাজযুম; আফ'আলুল খামসাহ হওয়ায় জযম অবস্থায় হযফুন নূন (শেষের নূন ন-এর বিলুপ্তি) হয়েছে`
            );
          } else if (rootNature?.isNaqis) {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَجْزُومٌ - وَعَلَامَةُ جَزْمِهِ حَذْفُ حَرْفِ الْعِلَّةِ لِأَنَّهُ مُعْتَلُّ الْآخِرِ`.replace(/\s+/g, ' ').trim()
            );
            bnNotes.push(
              `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — মাজযুম; মু'তাল্লুল আখির (শেষ অক্ষর দুর্বল) হওয়ায় জযম অবস্থায় হযফে হরফে ইল্লাত হয়েছে`
            );
          } else {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَجْزُومٌ - وَعَلَامَةُ جَزْمِهِ السُّكُونُ الظَّاهِرُ فِي آخِرِهِ لِأَنَّهُ صَحِيحُ الْآخِرِ`.replace(/\s+/g, ' ').trim()
            );
            bnNotes.push(
              `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — মাজযুম; সহীহুল আখির হওয়ায় এর জযমের চিহ্ন হলো স্পষ্ট সুকুন (হলন্ত)`
            );
          }
        } else {
          irabClausesAr.push(`${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَبْنِيٌّ`.replace(/\s+/g, ' ').trim());
          bnNotes.push(`মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn}`);
        }
      } else if (isPerf) {
        const hasWaaw = parsedSegs.some(
          (s) => s.isSuff && (normalizeBareArabic(s.form) === 'و' || normalizeBareArabic(s.form) === 'وا')
        );
        const hasSubjSuff = parsedSegs.some(
          (s) =>
            s.isSuff &&
            ['ت', 'تم', 'تما', 'تن', 'نا', 'ن'].includes(normalizeBareArabic(s.form))
        );
        const mabniSignAr = hasWaaw
          ? 'مَبْنِيٌّ عَلَى الضَّمِّ لِاتِّصَالِهِ بِوَاوِ الْجَمَاعَةِ'
          : hasSubjSuff
            ? 'مَبْنِيٌّ عَلَى السُّكُونِ لِاتِّصَالِهِ بِضَمِيرِ رَفْعٍ مُتَحَرِّكٍ'
            : 'مَبْنِيٌّ عَلَى الْفَتْحِ';
        const mabniSignBn = hasWaaw
          ? 'ওয়াউল জামাআহ যুক্ত হওয়ায় দম্মাহ (পেশ)-র ওপর মাবনি'
          : hasSubjSuff
            ? 'মুতারাহরিক ফা\'ইল দমির (কর্তা সর্বনাম) যুক্ত হওয়ায় সুকুনের ওপর মাবনি'
            : 'মতনুল আজুররূমিয়্যাহ অনুযায়ী ফে\'লে মাদী ফাতহাহ (যবর)-র ওপর মাবনি';
        irabClausesAr.push(
          `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}${mabniSignAr} - لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`.replace(/\s+/g, ' ').trim()
        );
        bnNotes.push(`মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} (${mabniSignBn})`);
      } else if (isImpv) {
        const isPluralImpv = Boolean(
          pgnTag && ['2MP', '2MD', '2FD', '2FS'].includes(pgnTag)
        );
        const impvSignAr = isPluralImpv
          ? 'مَبْنِيٌّ عَلَى حَذْفِ النُّونِ لِأَنَّ مُضَارِعَهُ مِنَ الْأَفْعَالِ الْخَمْسَةِ'
          : rootNature?.isNaqis
            ? 'مَبْنِيٌّ عَلَى حَذْفِ حَرْفِ الْعِلَّةِ'
            : 'مَبْنِيٌّ عَلَى السُّكُونِ';
        irabClausesAr.push(
          `${seg.form} : ${partOfSpeechAr} ${impvSignAr} (وَمَجْزُومٌ عِنْدَ ابْنِ آجُرُّومَ) - لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`
        );
        bnNotes.push(
          `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — সুকুন/হযফের ওপর মাবনি (মতনুল আজুররূমিয়্যাহ অনুযায়ী ফে'লে আমর সর্বদা মাজযুম)`
        );
      }
    } else {
      // Non-verb stem (Noun, Adjective, Pronoun, Relative, Particle, etc.)
      const numGender =
        mainFeats.includes('MP')
          ? 'MP'
          : mainFeats.includes('FP')
            ? 'FP'
            : mainFeats.includes('MD') || mainFeats.includes('FD') || mainFeats.includes('D')
              ? 'D'
              : '';
      const bareForm = normalizeBareArabic(seg.form);
      const bareLem = normalizeBareArabic(lemTag);
      const endsWithNun = /ن$/.test(bareForm);
      const isAsmaKhamsah =
        !numGender &&
        (bareLem === 'ذو' || bareLem === 'اب' || bareLem === 'اخ' || bareLem === 'حم' || bareLem === 'فم' || bareLem === 'فو');
      const isDiptoteGen =
        mainFeats.includes('GEN') &&
        !numGender &&
        !hasDetPrefix &&
        /\u064E$/.test(seg.form.trim()) &&
        !/[\u064B\u064C\u064D\u0650]$/.test(seg.form.trim());
      const isMaqsur =
        !numGender &&
        mainSeg.pos === 'N' &&
        specPos !== 'PRON' &&
        specPos !== 'REL' &&
        specPos !== 'DEM' &&
        /[ىا]$/.test(bareForm) &&
        bareLem !== 'الله' &&
        !/[\u064E\u064F\u0650\u064B\u064C\u064D]$/.test(seg.form.trim());
      const isManqus =
        !numGender &&
        mainSeg.pos === 'N' &&
        specPos !== 'PRON' &&
        specPos !== 'REL' &&
        specPos !== 'DEM' &&
        /ي$/.test(bareForm) &&
        !/[\u064E\u064F\u0650\u064B\u064C\u064D]$/.test(seg.form.trim());

      let caseAr = 'مَبْنِيٌّ';
      let signAr = '';
      let signBn = '';
      let ajurRoleNoteAr = '';

      if (hasInnaSister) {
        caseAr = 'مَنْصُوبُ الِاسْمِ';
        ajurRoleNoteAr =
          'حَرْفُ تَوْكِيدٍ وَنَصْبٍ (مِنْ أَخَوَاتِ إِنَّ) يَنْصِبُ الِاسْمَ وَيَرْفَعُ الْخَبَرَ - مَبْنِيٌّ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ';
      } else if (mainFeats.includes('NOM')) {
        caseAr = 'مَرْفُوعٌ';
        if (specPos === 'ADJ' && prevWordIsNom) {
          ajurRoleNoteAr = 'نَعْتٌ (صِفَةٌ) ';
        }
        if (numGender === 'MP') {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ رَفْعِهِ الْوَاوُ نِيَابَةً عَنِ الضَّمَّةِ لِأَنَّهُ جَمْعُ مُذَكَّرٍ سَالِمٌ${nunNote}`;
          signBn = 'জামা মুযাক্কার সালিম (নিয়মিত পুং-বহুবচন) হওয়ায় দম্মাহ-র পরিবর্তে রাফ-এর চিহ্ন ওয়াও (و)';
        } else if (numGender === 'D') {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ رَفْعِهِ الْأَلِفُ نِيَابَةً عَنِ الضَّمَّةِ لِأَنَّهُ مُثَنًّى${nunNote}`;
          signBn = 'মুসান্না (দ্বিবচন) হওয়ায় দম্মাহ-র পরিবর্তে রাফ-এর চিহ্ন আলিফ (ا)';
        } else if (isAsmaKhamsah && bareForm.endsWith('و')) {
          signAr = 'وَعَلَامَةُ رَفْعِهِ الْوَاوُ نِيَابَةً عَنِ الضَّمَّةِ لِأَنَّهُ مِنَ الْأَسْمَاءِ الْخَمْسَةِ';
          signBn = 'আসমা-উল খামসাহ হওয়ায় দম্মাহ-র পরিবর্তে রাফ-এর চিহ্ন ওয়াও (و)';
        } else if (isMaqsur) {
          signAr = 'وَعَلَامَةُ رَفْعِهِ الضَّمَّةُ الْمُقَدَّرَةُ عَلَى الْأَلِفِ مَنَعَ مِنْ ظُهُورِهَا التَّعَذُّرُ (اِسْمٌ مَقْصُورٌ)';
          signBn = 'ইসমে মাকসূর হওয়ায় তা\'আযযুর-এর কারণে রাফ-এর চিহ্ন দম্মাহ মুকাদ্দারাহ (উহ্য পেশ)';
        } else if (isManqus) {
          signAr = 'وَعَلَامَةُ رَفْعِهِ الضَّمَّةُ الْمُقَدَّرَةُ عَلَى الْيَاءِ مَنَعَ مِنْ ظُهُورِهَا الثِّقَلُ (اِسْمٌ مَنْقُوصٌ)';
          signBn = 'ইসমে মানকূস হওয়ায় সিকাল-এর কারণে রাফ-এর চিহ্ন দম্মাহ মুকাদ্দারাহ (উহ্য পেশ)';
        } else {
          signAr = 'وَعَلَامَةُ رَفْعِهِ الضَّمَّةُ الظَّاهِرَةُ فِي آخِرِهِ';
          signBn = 'রাফ-এর চিহ্ন শেষ অক্ষরে স্পষ্ট দম্মাহ (পেশ)';
        }
      } else if (mainFeats.includes('ACC')) {
        caseAr = 'مَنْصُوبٌ';
        if (prevWordIsInna) {
          ajurRoleNoteAr = 'اِسْمُ إِنَّ (أَوْ أَخَوَاتِهَا) ';
        } else if (specPos === 'ADJ' && prevWordIsAcc) {
          ajurRoleNoteAr = 'نَعْتٌ (صِفَةٌ) ';
        }
        if (numGender === 'MP') {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ نَصْبِهِ الْيَاءُ نِيَابَةً عَنِ الْفَتْحَةِ لِأَنَّهُ جَمْعُ مُذَكَّرٍ سَالِمٌ${nunNote}`;
          signBn = 'জামা মুযাক্কার সালিম হওয়ায় ফাতহাহ-র পরিবর্তে নাসবের চিহ্ন ইয়া (ي)';
        } else if (numGender === 'FP') {
          signAr = 'وَعَلَامَةُ نَصْبِهِ الْكَسْرَةُ نِيَابَةً عَنِ الْفَتْحَةِ لِأَنَّهُ جَمْعُ مُؤَنَّثٍ سَالِمٌ';
          signBn = 'জামা মুয়ান্নাস সালিম (নিয়মিত স্ত্রী-বহুবচন) হওয়ায় ফাতহাহ (যবর)-র পরিবর্তে কাসরাহ (যের) দ্বারা মানসুব';
        } else if (numGender === 'D') {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ نَصْبِهِ الْيَاءُ نِيَابَةً عَنِ الْفَتْحَةِ لِأَنَّهُ مُثَنًّى${nunNote}`;
          signBn = 'মুসান্না (দ্বিবচন) হওয়ায় ফাতহাহ-র পরিবর্তে নাসবের চিহ্ন ইয়া (ي)';
        } else if (isAsmaKhamsah && bareForm.endsWith('ا')) {
          signAr = 'وَعَلَامَةُ نَصْبِهِ الْأَلِفُ نِيَابَةً عَنِ الْفَتْحَةِ لِأَنَّهُ مِنَ الْأَسْمَاءِ الْخَمْسَةِ';
          signBn = 'আসমা-উল খামসাহ হওয়ায় ফাতহাহ-র পরিবর্তে নাসবের চিহ্ন আলিফ (ا)';
        } else if (isMaqsur) {
          signAr = 'وَعَلَامَةُ نَصْبِهِ الْفَتْحَةُ الْمُقَدَّرَةُ عَلَى الْأَلِفِ مَنَعَ مِنْ ظُهُورِهَا التَّعَذُّرُ (اِسْمٌ مَقْصُورٌ)';
          signBn = 'ইসমে মাকসূর হওয়ায় নাসবের চিহ্ন ফাতহাহ মুকাদ্দারাহ (উহ্য যবর)';
        } else {
          signAr = 'وَعَلَامَةُ نَصْبِهِ الْفَتْحَةُ الظَّاهِرَةُ فِي آخِرِهِ';
          signBn = 'নাসবের চিহ্ন শেষ অক্ষরে স্পষ্ট ফাতহাহ (যবর)';
        }
      } else if (mainFeats.includes('GEN')) {
        caseAr = 'مَخْفُوضٌ (مَجْرُورٌ)';
        if (hasPrepPrefix || prevWordIsPrep) {
          ajurRoleNoteAr = 'بِحَرْفِ الْخَفْضِ ';
        } else if (specPos === 'ADJ' && prevWordIsGen) {
          ajurRoleNoteAr = 'نَعْتٌ (صِفَةٌ) ';
        } else if (prevWordMeta?.pos === 'N' && !prevWordHasDet && !prevWordMeta.feats.includes('PRON')) {
          ajurRoleNoteAr = 'بِالْإِضَافَةِ (مُضَافٌ إِلَيْهِ) ';
        }
        if (numGender === 'MP') {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ خَفْضِهِ الْيَاءُ نِيَابَةً عَنِ الْكَسْرَةِ لِأَنَّهُ جَمْعُ مُذَكَّرٍ سَالِمٌ${nunNote}`;
          signBn = 'জামা মুযাক্কার সালিম হওয়ায় কাসরাহ-র পরিবর্তে খাফদ (জার)-এর চিহ্ন ইয়া (ي)';
        } else if (numGender === 'D') {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ خَفْضِهِ الْيَاءُ نِيَابَةً عَنِ الْكَسْرَةِ لِأَنَّهُ مُثَنًّى${nunNote}`;
          signBn = 'মুসান্না (দ্বিবচন) হওয়ায় কাসরাহ-র পরিবর্তে খাফদ (জার)-এর চিহ্ন ইয়া (ي)';
        } else if (isAsmaKhamsah && bareForm.endsWith('ي')) {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْيَاءُ نِيَابَةً عَنِ الْكَسْرَةِ لِأَنَّهُ مِنَ الْأَسْمَاءِ الْخَمْسَةِ';
          signBn = 'আসমা-উল খামসাহ হওয়ায় কাসরাহ-র পরিবর্তে খাফদ (জার)-এর চিহ্ন ইয়া (ي)';
        } else if (isDiptoteGen) {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْفَتْحَةُ نِيَابَةً عَنِ الْكَسْرَةِ لِأَنَّهُ اسْمٌ لَا يَنْصَرِفُ (مَمْنُوعٌ مِنَ الصَّرْفِ)';
          signBn = 'গাইর মুনসারিফ (যার ওপর কাসরাহ বসে না) হওয়ায় কাসরাহ-র পরিবর্তে খাফদ (জার)-এর চিহ্ন ফাতহাহ (যবর)';
        } else if (isMaqsur) {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْكَسْرَةُ الْمُقَدَّرَةُ عَلَى الْأَلِفِ مَنَعَ مِنْ ظُهُورِهَا التَّعَذُّرُ (اِسْمٌ مَقْصُورٌ)';
          signBn = 'ইসমে মাকসূর হওয়ায় তা\'আযযুর-এর কারণে খাফদ (জার)-এর চিহ্ন কাসরাহ মুকাদ্দারাহ (উহ্য যের)';
        } else if (isManqus) {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْكَسْرَةُ الْمُقَدَّرَةُ عَلَى الْيَاءِ مَنَعَ مِنْ ظُهُورِهَا الثِّقَلُ (اِسْمٌ مَنْقُوصٌ)';
          signBn = 'ইসমে মানকূস হওয়ায় সিকাল-এর কারণে খাফদ (জার)-এর চিহ্ন কাসরাহ মুকাদ্দারাহ (উহ্য যের)';
        } else {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْكَسْرَةُ الظَّاهِرَةُ فِي آخِرِهِ';
          signBn = 'খাফদ (জার)-এর চিহ্ন শেষ অক্ষরে স্পষ্ট কাসরাহ (যের)';
        }
      } else {
        // Mabni non-verb word (Particles, Pronouns, Relatives, Demonstratives)
        const isNominalMabni =
          mainFeats.includes('PRON') ||
          specPos === 'PRON' ||
          specPos === 'REL' ||
          specPos === 'DEM' ||
          specPos === 'T' ||
          specPos === 'LOC';
        signAr = isNominalMabni
          ? 'فِي مَحَلِّ رَفْعٍ أَوْ نَصْبٍ أَوْ خَفْضٍ بِحَسَبِ الْعَامِلِ'
          : 'لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ';
      }

      if (hasInnaSister) {
        irabClausesAr.push(`${seg.form} : ${ajurRoleNoteAr}`);
      } else if (mainFeats.includes('GEN') && (hasPrepPrefix || prevWordIsPrep || ajurRoleNoteAr.includes('إِضَافَةِ'))) {
        irabClausesAr.push(
          `${seg.form} : ${partOfSpeechAr} ${caseAr} ${ajurRoleNoteAr}${signAr}`.replace(/\s+/g, ' ').trim()
        );
      } else {
        irabClausesAr.push(
          `${seg.form} : ${partOfSpeechAr} ${ajurRoleNoteAr}${caseAr} ${signAr}`.replace(/\s+/g, ' ').trim()
        );
      }

      bnNotes.push(
        `মূল কালিমাহ (শব্দ) "${seg.form}" হলো ${partOfSpeechBn}${
          caseLabelBn ? ` — ${caseLabelBn}` : ''
        }${signBn ? `; ${signBn}` : ''}`
      );
    }
  }

  // Add latent (Mustatir) subject pronoun if verb had no attached subject suffix
  if (isVerb && !attachedSubjectFound) {
    const latent = pgnTag ? LATENT_PRONOUN_AR[pgnTag] : undefined;
    if (latent) {
      const roleAr = isPassive ? 'وَنَائِبُ الْفَاعِلِ' : 'وَالْفَاعِلُ';
      const roleBn = isPassive ? 'নায়েবে ফা\'ইল (কর্মকর্তা)' : 'ফা\'ইল (কর্তা)';
      const jawazanOrWujuban =
        pgnTag === '3MS' || pgnTag === '3FS' ? 'جَوَازًا' : 'وُجُوبًا';
      const jawazanBn =
        jawazanOrWujuban === 'جَوَازًا' ? 'জাওয়াযান (ঐচ্ছিকভাবে)' : 'উজূবান (আবশ্যিকভাবে)';
      irabClausesAr.push(
        `${roleAr} ضَمِيرٌ مُسْتَتِرٌ ${jawazanOrWujuban} تَقْدِيرُهُ (${latent.ar})`
      );
      bnNotes.push(
        `এর ${roleBn} দমির মুসতাতির — ${jawazanBn} উহ্য সর্বনাম: "${latent.bn}"`
      );
    }
  }

  // Contextual sentence I'rab line (Ajurrumiyyah clause connection)
  if (isVerb && prevWordIsRel) {
    irabClausesAr.push('وَالْجُمْلَةُ صِلَةُ الْمَوْصُولِ لَا مَحَلَّ لَهَا مِنَ الْإِعْرَابِ');
    bnNotes.push(
      'পূর্ববর্তী ইসমে মাওসূল (الَّذِي/الَّذِينَ)-এর পরে আসায় এই অংশটি "সিলাতুল মাওসূল" (সম্বন্ধ-বাক্যাংশ), যার স্বাধীন ই\'রাব-স্থান (محل) নেই'
    );
  } else if ((hasPrepPrefix || prevWordIsPrep) && grammaticalCase === 'majrur') {
    irabClausesAr.push('وَشِبْهُ الْجُمْلَةِ (الْجَارُّ وَالْمَجْرُورُ) مُتَعَلِّقٌ بِمَا قَبْلَهُ');
    bnNotes.push('জার-মাজরুর · শিবহু জুমলা (অব্যয়যুক্ত পদগুচ্ছ) মিলিতভাবে পূর্ববর্তী পদের সাথে মুতাআল্লিক (সম্পর্কযুক্ত)');
  }

  // =========================================================================
  // 1B) Al-'Asr View (Tabular I'rab: حال الكلمة / حكمها / علامتها / عددها أو سببها)
  // =========================================================================
  const alAsrView: AlAsrColumn[] = [];
  let detPrefixBuffer = '';
  let mainColumnIdx = -1;

  for (const seg of parsedSegs) {
    if (seg.isPref) {
      if (seg.feats.includes('DET') || seg.pos === 'DET') {
        detPrefixBuffer += seg.form;
        continue;
      }
      const barePref = normalizeBareArabic(seg.form);
      let halPref = '';
      if (seg.feats.includes('CONJ')) {
        halPref = 'حَرْفُ عَطْفٍ';
      } else if (seg.feats.includes('PRP')) {
        halPref = 'لَامُ التَّعْلِيلِ';
      } else if (seg.feats.includes('EMPH')) {
        halPref = 'لَامُ التَّوْكِيدِ';
      } else if (seg.feats.includes('FUT')) {
        halPref = 'حَرْفُ اسْتِقْبَالٍ';
      } else if (seg.feats.includes('INTG')) {
        halPref = 'هَمْزَةُ الِاسْتِفْهَامِ';
      } else if (seg.feats.includes('VOC')) {
        halPref = 'حَرْفُ نِدَاءٍ';
      } else if (seg.feats.includes('RSLT')) {
        halPref = 'فَاءُ الْجَزَاءِ';
      } else if (seg.feats.includes('REM')) {
        halPref = 'حَرْفُ اسْتِئْنَافٍ';
      } else if (seg.feats.includes('P') || seg.pos === 'P') {
        halPref = barePref === 'و' || barePref === 'ت' ? 'حَرْفُ قَسَمٍ وَجَرٍّ' : 'حَرْفُ جَرٍّ';
      } else {
        const spec = getSpecificPosFromFeatures(seg.pos, seg.feats);
        halPref = POS_LABELS[spec]?.ar ?? POS_LABELS[seg.pos]?.ar ?? 'حَرْفٌ';
      }
      alAsrView.push({
        segmentText: seg.form,
        grammaticalCase: 'mabni',
        halAlKalimah: halPref,
      });
    } else if (seg.isSuff) {
      const bareSuff = normalizeBareArabic(seg.form.replace(/\u0670/g, 'ا'));
      const isImpfAfalKhamsah =
        isVerb &&
        mainFeats.includes('IMPF') &&
        Boolean(pgnTag && AFAL_AL_KHAMSAH_PGN.has(pgnTag));
      const isAfalSubjectEnding =
        isImpfAfalKhamsah &&
        ['ون', 'ان', 'ين', 'وا', 'ا', 'ي'].includes(bareSuff);

      if (isAfalSubjectEnding && mainColumnIdx !== -1) {
        alAsrView[mainColumnIdx].segmentText += seg.form;
        continue;
      }

      const suffDesc = describeSuffixDetailed(
        seg.form,
        seg.feats,
        mainSeg.pos,
        isPassive,
        hasInnaSister,
        isVerb && mainFeats.includes('PERF'),
        pgnTag
      );

      let halSuff = 'ضَمِيرٌ مُتَّصِلٌ';
      let hukmSuff = 'فِي مَحَلِّ جَرٍّ';
      let caseSuff: GrammaticalCaseType = 'majrur';

      if (mainSeg.pos === 'V') {
        if (suffDesc.isSubjectPronoun) {
          halSuff = isPassive ? 'نَائِبُ فَاعِلٍ (ضَمِيرٌ)' : 'فَاعِلٌ (ضَمِيرٌ)';
          hukmSuff = 'فِي مَحَلِّ رَفْعٍ';
          caseSuff = 'marfu';
        } else {
          halSuff = 'مَفْعُولٌ بِهِ (ضَمِيرٌ)';
          hukmSuff = 'فِي مَحَلِّ نَصْبٍ';
          caseSuff = 'mansub';
        }
      } else if (hasInnaSister) {
        halSuff = 'اسْمُ إِنَّ (ضَمِيرٌ)';
        hukmSuff = 'فِي مَحَلِّ نَصْبٍ';
        caseSuff = 'mansub';
      } else if (mainSeg.pos === 'P') {
        halSuff = 'اِسْمٌ مَجْرُورٌ (ضَمِيرٌ)';
        hukmSuff = 'فِي مَحَلِّ جَرٍّ';
        caseSuff = 'majrur';
      } else {
        halSuff = 'مُضَافٌ إِلَيْهِ (ضَمِيرٌ)';
        hukmSuff = 'فِي مَحَلِّ جَرٍّ';
        caseSuff = 'majrur';
      }

      alAsrView.push({
        segmentText: seg.form,
        grammaticalCase: caseSuff,
        halAlKalimah: halSuff,
        hukmuha: hukmSuff,
        reasonPrefix: 'لِأَنَّهُ ',
        reasonHighlight: 'ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ',
      });
    } else {
      const displaySegText = `${detPrefixBuffer}${seg.form}`;
      detPrefixBuffer = '';
      mainColumnIdx = alAsrView.length;

      if (isVerb) {
        const isImpf = mainFeats.includes('IMPF');
        const isPerf = mainFeats.includes('PERF');
        const isImpv = mainFeats.includes('IMPV');
        const isAfalKhamsah = isImpf && Boolean(pgnTag && AFAL_AL_KHAMSAH_PGN.has(pgnTag));
        const hasNiswahAttach =
          isImpf &&
          (pgnTag === '3FP' || pgnTag === '2FP') &&
          parsedSegs.some((s) => s.isSuff && normalizeBareArabic(s.form) === 'ن');
        const bareForm = normalizeBareArabic(seg.form);
        const endsWithWeakAlif = /[ىا]$/.test(bareForm);
        const endsWithWeakWawOrYa = /[وي]$/.test(bareForm);
        const isWeakImpf = Boolean(rootNature?.isNaqis && (endsWithWeakAlif || endsWithWeakWawOrYa));

        if (isPerf) {
          alAsrView.push({
            segmentText: displaySegText,
            grammaticalCase: 'mabni',
            halAlKalimah: isPassive ? 'فِعْلٌ مَاضٍ (لِلْمَجْهُولِ)' : 'فِعْلٌ مَاضٍ',
          });
        } else if (isImpv) {
          const isPluralImpv = Boolean(
            pgnTag && ['2MP', '2MD', '2FD', '2FS'].includes(pgnTag)
          );
          alAsrView.push({
            segmentText: displaySegText,
            grammaticalCase: 'majzum',
            halAlKalimah: 'فِعْلُ أَمْرٍ',
            hukmuha: 'مَجْزُومٌ (مَبْنِيٌّ)',
            alamatuha: isPluralImpv
              ? 'حَذْفُ النُّونِ'
              : rootNature?.isNaqis
                ? 'حَذْفُ حَرْفِ الْعِلَّةِ'
                : 'ـْ',
            reasonPrefix: isPluralImpv ? 'لِأَنَّ مُضَارِعَهُ ' : 'لِأَنَّهُ ',
            reasonHighlight: isPluralImpv
              ? 'مِنَ الْأَفْعَالِ الْخَمْسَةِ'
              : rootNature?.isNaqis
                ? 'مُعْتَلُّ الْآخِرِ'
                : 'صَحِيحُ الْآخِرِ',
          });
        } else if (isImpf) {
          const verbHal = isPassive
            ? 'فِعْلٌ مُضَارِعٌ (لِلْمَجْهُولِ)'
            : 'فِعْلٌ مُضَارِعٌ';
          if (hasNiswahAttach) {
            alAsrView.push({
              segmentText: displaySegText,
              grammaticalCase: 'mabni',
              halAlKalimah: verbHal,
              hukmuha: 'مَبْنِيٌّ',
              alamatuha: 'ـْ',
              reasonPrefix: 'لِاتِّصَالِهِ ',
              reasonHighlight: 'بِنُونِ النِّسْوَةِ',
            });
          } else if (mainFeats.includes('MOOD:IND')) {
            alAsrView.push({
              segmentText: displaySegText,
              grammaticalCase: 'marfu',
              halAlKalimah: verbHal,
              hukmuha: 'مَرْفُوعٌ',
              alamatuha: isAfalKhamsah
                ? 'ثُبُوتُ النُّونِ (ن)'
                : isWeakImpf
                  ? 'ـُ (مُقَدَّرَةٌ)'
                  : 'ـُ',
              reasonPrefix: 'لِأَنَّهُ ',
              reasonHighlight: isAfalKhamsah
                ? 'مِنَ الْأَفْعَالِ الْخَمْسَةِ'
                : isWeakImpf
                  ? 'مُعْتَلُّ الْآخِرِ'
                  : 'لَمْ يَتَّصِلْ بِآخِرِهِ شَيْءٌ',
            });
          } else if (mainFeats.includes('MOOD:SUBJ')) {
            alAsrView.push({
              segmentText: displaySegText,
              grammaticalCase: 'mansub',
              halAlKalimah: verbHal,
              hukmuha: 'مَنْصُوبٌ',
              alamatuha: isAfalKhamsah
                ? 'حَذْفُ النُّونِ'
                : endsWithWeakAlif
                  ? 'ـَ (مُقَدَّرَةٌ)'
                  : 'ـَ',
              reasonPrefix: 'لِأَنَّهُ ',
              reasonHighlight: isAfalKhamsah
                ? 'مِنَ الْأَفْعَالِ الْخَمْسَةِ'
                : endsWithWeakAlif
                  ? 'مُعْتَلُّ الْآخِرِ'
                  : 'صَحِيحُ الْآخِرِ',
            });
          } else if (mainFeats.includes('MOOD:JUS')) {
            alAsrView.push({
              segmentText: displaySegText,
              grammaticalCase: 'majzum',
              halAlKalimah: verbHal,
              hukmuha: 'مَجْزُومٌ',
              alamatuha: isAfalKhamsah
                ? 'حَذْفُ النُّونِ'
                : rootNature?.isNaqis
                  ? 'حَذْفُ حَرْفِ الْعِلَّةِ'
                  : 'ـْ',
              reasonPrefix: 'لِأَنَّهُ ',
              reasonHighlight: isAfalKhamsah
                ? 'مِنَ الْأَفْعَالِ الْخَمْسَةِ'
                : rootNature?.isNaqis
                  ? 'مُعْتَلُّ الْآخِرِ'
                  : 'صَحِيحُ الْآخِرِ',
            });
          } else {
            alAsrView.push({
              segmentText: displaySegText,
              grammaticalCase: 'mabni',
              halAlKalimah: verbHal,
            });
          }
        }
      } else {
        const isNom = mainFeats.includes('NOM');
        const isAcc = mainFeats.includes('ACC') && !hasInnaSister;
        const isGen = mainFeats.includes('GEN');

        if (isNom || isAcc || isGen) {
          const numGender = mainFeats.includes('MP')
            ? 'MP'
            : mainFeats.includes('FP')
              ? 'FP'
              : mainFeats.includes('MD') || mainFeats.includes('FD') || mainFeats.includes('D')
                ? 'D'
                : mainFeats.includes('P')
                  ? 'P'
                  : '';
          const bareForm = normalizeBareArabic(seg.form);
          const bareLem = normalizeBareArabic(lemTag);
          const isAsmaKhamsah =
            !numGender &&
            (bareLem === 'ذو' ||
              bareLem === 'اب' ||
              bareLem === 'اخ' ||
              bareLem === 'حم' ||
              bareLem === 'فم' ||
              bareLem === 'فو');
          const isDiptoteGen =
            isGen &&
            !numGender &&
            !hasDetPrefix &&
            /\u064E$/.test(seg.form.trim()) &&
            !/[\u064B\u064C\u064D\u0650]$/.test(seg.form.trim());
          const isMaqsur =
            !numGender &&
            mainSeg.pos === 'N' &&
            specPos !== 'PRON' &&
            specPos !== 'REL' &&
            specPos !== 'DEM' &&
            /[ىا]$/.test(bareForm) &&
            bareLem !== 'الله' &&
            !/[\u064E\u064F\u0650\u064B\u064C\u064D]$/.test(seg.form.trim());
          const isManqus =
            !numGender &&
            mainSeg.pos === 'N' &&
            specPos !== 'PRON' &&
            specPos !== 'REL' &&
            specPos !== 'DEM' &&
            /ي$/.test(bareForm) &&
            !/[\u064E\u064F\u0650\u064B\u064C\u064D]$/.test(seg.form.trim());

          const isMudafIlayhi =
            isGen &&
            !hasPrepPrefix &&
            !prevWordIsPrep &&
            specPos !== 'ADJ' &&
            Boolean(
              prevWordMeta?.pos === 'N' &&
                !prevWordHasDet &&
                !prevWordMeta.feats.includes('PRON')
            );

          let halNoun = isNom
            ? 'اِسْمٌ مَرْفُوعٌ'
            : isAcc
              ? 'اِسْمٌ مَنْصُوبٌ'
              : 'اِسْمٌ مَجْرُورٌ';

          if (isAcc && prevWordIsInna) {
            halNoun = 'اسْمُ إِنَّ';
          } else if (specPos === 'ADJ') {
            halNoun = 'نَعْتٌ (صِفَةٌ)';
          } else if (isMudafIlayhi) {
            halNoun = 'مُضَافٌ إِلَيْهِ';
          } else if (specPos === 'T' || specPos === 'LOC') {
            halNoun = isAcc ? 'ظَرْفٌ مَنْصُوبٌ' : 'ظَرْفٌ';
          } else if (specPos === 'PN' && bareLem === 'الله') {
            halNoun = isNom
              ? 'لَفْظُ الْجَلَالَةِ (مَرْفُوعٌ)'
              : isAcc
                ? 'لَفْظُ الْجَلَالَةِ (مَنْصُوبٌ)'
                : 'لَفْظُ الْجَلَالَةِ (مَجْرُورٌ)';
          }

          const hukmNoun = isNom ? 'مَرْفُوعٌ' : isAcc ? 'مَنْصُوبٌ' : 'مَجْرُورٌ';
          const caseNoun: GrammaticalCaseType = isNom
            ? 'marfu'
            : isAcc
              ? 'mansub'
              : 'majrur';

          let signCell = isNom ? 'ـُ' : isAcc ? 'ـَ' : 'ـِ';
          let reasonPrefix = 'لِأَنَّهُ ';
          let reasonHighlight = 'مُفْرَدٌ';

          if (numGender === 'MP') {
            signCell = isNom ? 'و' : 'ي';
            reasonHighlight = 'جَمْعُ الْمُذَكَّرِ السَّالِمُ';
          } else if (numGender === 'D') {
            signCell = isNom ? 'ا' : 'ي';
            reasonHighlight = 'مُثَنًّى';
          } else if (numGender === 'FP') {
            signCell = isNom ? 'ـُ' : 'ـِ';
            reasonHighlight = 'جَمْعُ الْمُؤَنَّثِ السَّالِمُ';
          } else if (numGender === 'P') {
            signCell = isNom ? 'ـُ' : isAcc ? 'ـَ' : 'ـِ';
            reasonHighlight = 'جَمْعُ تَكْسِيرٍ';
          } else if (
            isAsmaKhamsah &&
            ((isNom && bareForm.endsWith('و')) ||
              (isAcc && bareForm.endsWith('ا')) ||
              (isGen && bareForm.endsWith('ي')))
          ) {
            signCell = isNom ? 'و' : isAcc ? 'ا' : 'ي';
            reasonPrefix = 'لِأَنَّهُ ';
            reasonHighlight = 'مِنَ الْأَسْمَاءِ الْخَمْسَةِ';
          } else if (isDiptoteGen) {
            signCell = 'ـَ';
            reasonHighlight = 'مَمْنُوعٌ مِنَ الصَّرْفِ';
          } else if (isMaqsur) {
            signCell = isNom
              ? 'ـُ (مُقَدَّرَةٌ)'
              : isAcc
                ? 'ـَ (مُقَدَّرَةٌ)'
                : 'ـِ (مُقَدَّرَةٌ)';
            reasonHighlight = 'اِسْمٌ مَقْصُورٌ';
          } else if (isManqus && (isNom || isGen)) {
            signCell = isNom ? 'ـُ (مُقَدَّرَةٌ)' : 'ـِ (مُقَدَّرَةٌ)';
            reasonHighlight = 'اِسْمٌ مَنْقُوصٌ';
          }

          alAsrView.push({
            segmentText: displaySegText,
            grammaticalCase: caseNoun,
            halAlKalimah: halNoun,
            hukmuha: hukmNoun,
            alamatuha: signCell,
            reasonPrefix,
            reasonHighlight,
          });
        } else if (mainFeats.includes('PRON') || specPos === 'PRON') {
          const barePron = normalizeBareArabic(seg.form);
          const isIyyaka = barePron.startsWith('ايا');
          alAsrView.push({
            segmentText: displaySegText,
            grammaticalCase: isIyyaka ? 'mansub' : 'damir',
            halAlKalimah: 'ضَمِيرٌ مُنْفَصِلٌ',
            hukmuha: isIyyaka ? 'فِي مَحَلِّ نَصْبٍ' : 'فِي مَحَلِّ رَفْعٍ',
            reasonPrefix: 'لِأَنَّهُ ',
            reasonHighlight: 'ضَمِيرٌ مَبْنِيٌّ',
          });
        } else {
          const halOther = hasInnaSister
            ? 'حَرْفٌ نَاسِخٌ (مِنْ أَخَوَاتِ إِنَّ)'
            : POS_LABELS[specPos]?.ar ?? POS_LABELS[mainSeg.pos]?.ar ?? 'كَلِمَةٌ';
          alAsrView.push({
            segmentText: displaySegText,
            grammaticalCase: 'mabni',
            halAlKalimah: halOther,
          });
        }
      }
    }
  }

  // =========================================================================
  // 2) Rich Morphology / Sarf (الصرف) Lines in Arabic & Bengali
  // =========================================================================
  const morphLinesAr: string[] = [];
  const morphNotesBn: string[] = [];

  if (isVerb) {
    const tense: 'PERF' | 'IMPF' | 'IMPV' = mainFeats.includes('IMPV')
      ? 'IMPV'
      : mainFeats.includes('PERF')
        ? 'PERF'
        : 'IMPF';
    const baseVerbType =
      tense === 'PERF' ? 'فِعْلٌ مَاضٍ' : tense === 'IMPV' ? 'فِعْلُ أَمْرٍ' : 'فِعْلٌ مُضَارِعٌ';
    const pgnArShort = pgnTag && PGN_AR[pgnTag] ? ` ${PGN_AR[pgnTag]}` : '';
    morphLinesAr.push(`${baseVerbType}${pgnArShort}`);
    morphNotesBn.push(
      `সিগাহ ও যামান (ক্রিয়ার রূপ ও কাল): ${partOfSpeechBn}${pgnTag && PGN_BN[pgnTag] ? ` — ${PGN_BN[pgnTag]}` : ''}`
    );

    morphLinesAr.push(isPassive ? 'مَبْنِيٌّ لِلْمَجْهُولِ - مُتَصَرِّفٌ' : 'مَبْنِيٌّ لِلْمَعْلُومِ - مُتَصَرِّفٌ');
    morphNotesBn.push(
      isPassive
        ? 'সিগাহ: মাবনি লিল-মাজহূল (কর্মবাচ্য) এবং মুতাসাররিফ (রূপান্তরশীল)'
        : 'সিগাহ: মাবনি লিল-মা\'লূম (কর্তৃবাচ্য) এবং মুতাসাররিফ (রূপান্তরশীল)'
    );

    if (rootNature) {
      morphLinesAr.push(`${rootNature.ar} : (${cleanWord})`);
      morphNotesBn.push(`হাপ্তে আকসাম (ধাতুর প্রকৃতি): ${rootNature.bn}`);
    }

    const vf = vfTag || '1';
    if (MAZID_DESC[vf]) {
      morphLinesAr.push(MAZID_DESC[vf].ar);
      morphNotesBn.push(`তাজরীদ ও যিয়াদাহ (অক্ষর বৃদ্ধি): ${MAZID_DESC[vf].bn}`);
    }

    if (BAAB_SHORT_AR[vf]) {
      morphLinesAr.push(`مِنْ بَابِ: (${BAAB_SHORT_AR[vf]})`);
    }

    const sarfRule = getVerbWaznAndAsl(
      rootTag,
      vf,
      tense,
      isPassive,
      pgnTag,
      cleanWord,
      rootNature
    );

    if (sarfRule.aslAr) {
      morphLinesAr.push(`أَصْلُهُ: (${sarfRule.aslAr})`);
    }
    if (sarfRule.waznAr) {
      morphLinesAr.push(`عَلَى وَزْنِ: (${sarfRule.waznAr})`);
    }
    if (sarfRule.ilalAr) {
      morphLinesAr.push(sarfRule.ilalAr);
    }
    if (sarfRule.ilalBn) {
      morphNotesBn.push(sarfRule.ilalBn);
    }
  } else {
    // Detailed Morphology for Nouns & Particles
    const numAr = mainFeats.includes('MP') || mainFeats.includes('FP') || mainFeats.includes('P')
      ? 'جَمْعٌ'
      : mainFeats.includes('MD') || mainFeats.includes('FD') || mainFeats.includes('D')
        ? 'مُثَنًّى'
        : mainFeats.includes('MS') || mainFeats.includes('FS') || mainFeats.includes('M') || mainFeats.includes('F')
          ? 'مُفْرَدٌ'
          : '';
    const genAr =
      mainFeats.includes('F') || mainFeats.includes('FS') || mainFeats.includes('FD') || mainFeats.includes('FP')
        ? 'مُؤَنَّثٌ'
        : mainFeats.includes('M') || mainFeats.includes('MS') || mainFeats.includes('MD') || mainFeats.includes('MP')
          ? 'مُذَكَّرٌ'
          : '';
    const defAr =
      hasDetPrefix || specPos === 'PN' || specPos === 'PRON' || specPos === 'REL' || specPos === 'DEM'
        ? 'مَعْرِفَةٌ'
        : mainFeats.includes('INDEF')
          ? 'نَكِرَةٌ'
          : '';

    const nounHeaderParts = [partOfSpeechAr, numAr, genAr, defAr].filter(Boolean);
    morphLinesAr.push(nounHeaderParts.join(' - '));
    morphNotesBn.push(
      `কালিমাহর ধরন (শব্দ শ্রেণি): ${partOfSpeechBn}${
        defAr === 'مَعْرِفَةٌ' ? ' — মা\'রিফাহ (নির্দিষ্ট)' : defAr === 'نَكِرَةٌ' ? ' — নাকিরাহ (অনির্দিষ্ট)' : ''
      }`
    );

    const isDerivedNoun =
      mainFeats.includes('ACT_PCPL') ||
      mainFeats.includes('PASS_PCPL') ||
      mainFeats.includes('VN');
    if (mainSeg.pos === 'N' || mainSeg.pos === 'ADJ') {
      morphLinesAr.push(
        `${grammaticalCase === 'mabni' || grammaticalCase === 'damir' ? 'مَبْنِيٌّ' : 'مُعْرَبٌ'} - ${
          isDerivedNoun ? 'مُشْتَقٌّ (مِنْ أَصْلٍ فِعْلِيٍّ)' : 'اِسْمٌ صَرِيحٌ / مَصْدَرٌ'
        }`
      );
      morphNotesBn.push(
        grammaticalCase === 'mabni' || grammaticalCase === 'damir'
          ? 'হালত (পরিবর্তনশীলতা): মাবনি (অপরিবর্তনীয় কাঠামো)'
          : 'হালত (পরিবর্তনশীলতা): মু\'রাব (বাক্যের অবস্থান ভেদে শেষের হরকত পরিবর্তিত হয়)'
      );
    }

    if (rootNature) {
      morphLinesAr.push(`${rootNature.ar} : (${cleanWord})`);
      morphNotesBn.push(`হাপ্তে আকসাম (ধাতুর প্রকৃতি): ${rootNature.bn}`);
    }

    if (vfTag && BAAB_SHORT_AR[vfTag]) {
      morphLinesAr.push(`مِنْ بَابِ: (${BAAB_SHORT_AR[vfTag]})`);
      morphNotesBn.push(`বাব (ক্রিয়া শ্রেণি): ${BAAB_NAMES[vfTag] || ''}`);
    }
  }

  if (rootTag) {
    morphLinesAr.push(`مِنْ مَادَّةِ: (${rootTag})`);
    morphNotesBn.push(`মাদ্দাহ (মূল ধাতু অক্ষর): ${formatRootLetters(rootTag)}`);
  }

  const translitNote = wbw?.transliteration
    ? `উচ্চারণ: "${wbw.transliteration}"। `
    : '';
  const meaningBn =
    wbw?.meaningBn ||
    (partOfSpeechBn ? `[${partOfSpeechBn}]` : 'অর্থ পাওয়া যায়নি');

  const clauseInfo = detectSentenceClauseInfo(ayahWords, target, alignedIdx);

  return {
    resolvedAudioUrl,
    analysis: {
      word: cleanWord,
      meaningBn,
      partOfSpeechBn,
      partOfSpeechAr,
      grammaticalCase,
      caseLabelBn,
      grammaticalRoleBn,
      grammaticalRoleAr,
      root: formatRootLetters(rootTag),
      lemma: lemTag || mainSeg.form || cleanWord,
      isVerb,
      verbDetails,
      irabArabic: irabClausesAr.join('\n'),
      irabExplanationBn: `${translitNote}${bnNotes.join('। ')}।`,
      morphologyArabic: morphLinesAr.join('\n'),
      morphologyExplanationBn: morphNotesBn.length > 0 ? `${morphNotesBn.join('। ')}।` : undefined,
      clauseInfo,
      alAsrView: alAsrView.length > 0 ? alAsrView : undefined,
    },
  };
}

