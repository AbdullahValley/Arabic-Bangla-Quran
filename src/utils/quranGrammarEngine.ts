import type {
  ArabicWordTarget,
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
  N: { bn: 'বিশেষ্য (ইসম)', ar: 'اِسْمٌ' },
  PN: { bn: 'বিশেষ নাম (ইসমে আলাম)', ar: 'اِسْمُ عَلَمٍ' },
  ADJ: { bn: 'বিশেষণ (সিফাত)', ar: 'صِفَةٌ / نَعْتٌ' },
  PRON: { bn: 'সর্বনাম (দমির)', ar: 'ضَمِيرٌ' },
  REL: { bn: 'সম্বন্ধবাচক (ইসম মাওসুল)', ar: 'اِسْمٌ مَوْصُولٌ' },
  DEM: { bn: 'নির্দেশক (ইসম ইশারা)', ar: 'اِسْمُ إِشَارَةٍ' },
  T: { bn: 'কালবাচক অব্যয় (জার্ফে জামান)', ar: 'ظَرْفُ زَمَانٍ' },
  LOC: { bn: 'স্থানবাচক অব্যয় (জার্ফে মাকান)', ar: 'ظَرْفُ مَكَانٍ' },
  V: { bn: 'ক্রিয়া (ফে\'ল)', ar: 'فِعْلٌ' },
  P: { bn: 'অব্যয় (হার্ফে জার)', ar: 'حَرْفُ جَرٍّ' },
  CONJ: { bn: 'সংযোজক অব্যয় (আতফ)', ar: 'حَرْفُ عَطْفٍ' },
  NEG: { bn: 'না-বাচক অব্যয় (নাফি)', ar: 'حَرْفُ نَفْيٍ' },
  PRO: { bn: 'নিষেধাজ্ঞামূলক অব্যয় (নাহি)', ar: 'حَرْفُ نَهْيٍ' },
  COND: { bn: 'শর্তবাচক অব্যয় (শর্ত)', ar: 'حَرْفُ شَرْطٍ' },
  INTG: { bn: 'প্রশ্নবোধক অব্যয় (ইসতিফহাম)', ar: 'اِسْمُ / حَرْفُ اسْتِفْهَامٍ' },
  CERT: { bn: 'নিশ্চয়তাবাচক অব্যয় (তাহকীক)', ar: 'حَرْفُ تَحْقِيقٍ' },
  EMPH: { bn: 'জোরদার অব্যয় (তাওকীদ)', ar: 'حَرْفُ تَوْكِيدٍ' },
  ACC: { bn: 'ইন্না/নাসব কারক অব্যয়', ar: 'حَرْفٌ نَاسِخٌ مُشَبَّهٌ بِالْفِعْلِ' },
  SUB: { bn: 'মাসদারিয়্যাহ/নাসব অব্যয়', ar: 'حَرْفٌ مَصْدَرِيٌّ وَنَصْبٍ' },
  PRP: { bn: 'কারণবাচক অব্যয় (তা\'লীল)', ar: 'لَامُ التَّعْلِيلِ' },
  FUT: { bn: 'ভবিষ্যৎ সূচক অব্যয়', ar: 'حَرْفُ اسْتِقْبَالٍ' },
  VOC: { bn: 'সম্বোধন অব্যয় (নিদা)', ar: 'حَرْفُ نِدَاءٍ' },
  RES: { bn: 'সীমাবদ্ধতাবাচক অব্যয় (হাসর)', ar: 'أَدَاةُ حَصْرٍ' },
  EXP: { bn: 'ব্যতিক্রমবাচক অব্যয় (ইসতিসনা)', ar: 'أَدَاةُ اسْتِثْنَاءٍ' },
  EXH: { bn: 'উৎসাহমূলক অব্যয় (তাহদীদ)', ar: 'حَرْفُ تَحْضِيضٍ' },
  EXL: { bn: 'ব্যাখ্যামূলক অব্যয় (তাফসীর)', ar: 'حَرْفُ تَفْسِيرٍ' },
  REM: { bn: 'প্রারম্ভিক অব্যয় (ইসতি\'নাফ)', ar: 'حَرْفُ اسْتِئْنَافٍ' },
  RSLT: { bn: 'ফলাফলবাচক অব্যয় (জাওয়াব)', ar: 'فَاءُ الْجَزَاءِ' },
  RET: { bn: 'প্রত্যাখ্যানসূচক অব্যয় (রাদ\'আ)', ar: 'حَرْفُ رَدْعٍ وَزَجْرٍ' },
  AMD: { bn: 'সংশোধনমূলক অব্যয় (ইসতিদরাক)', ar: 'حَرْفُ اسْتِدْرَاكٍ' },
  ANS: { bn: 'উত্তরবাচক অব্যয় (জাওয়াব)', ar: 'حَرْفُ جَوَابٍ' },
  ATT: { bn: 'মনোযোগ আকর্ষক (তানবীহ)', ar: 'حَرْفُ تَنْبِيهٍ' },
  AVR: { bn: 'সতর্কতামূলক অব্যয় (রাদ\'আ)', ar: 'حَرْفُ رَدْعٍ' },
  CAUS: { bn: 'কারণসূচক অব্যয় (সাবাবিয়্যাহ)', ar: 'حَرْفُ سَبَبِيَّةٍ' },
  CIRC: { bn: 'অবস্থাসূচক অব্যয় (হাল)', ar: 'وَاوُ الْحَالِ' },
  COM: { bn: 'সহগামী অব্যয় (মা\'ইয়্যাহ)', ar: 'وَاوُ الْمَعِيَّةِ' },
  EQ: { bn: 'সমতাবাচক অব্যয় (তাসউইয়াহ)', ar: 'هَمْزَةُ التَّسْوِيَةِ' },
  INC: { bn: 'সূচনামূলক অব্যয় (ইবতিদা)', ar: 'حَرْفُ ابْتِدَاءٍ' },
  PREV: { bn: 'বিরতকারী অব্যয় (কাফফাহ)', ar: 'مَا الْكَافَّةُ' },
  SUP: { bn: 'অতিরিক্ত/সৌন্দর্যবর্ধক অব্যয়', ar: 'حَرْفٌ زَائِدٌ لِلتَّوْكِيدِ' },
  SUR: { bn: 'বিস্ময়/আকস্মিকতা অব্যয়', ar: 'إِذَا الْفُجَائِيَّةُ' },
  INL: { bn: 'হুরুফে মুকাত্তাআত', ar: 'حُرُوفٌ مُقَطَّعَةٌ' },
  NV: { bn: 'ইসমে ফে\'ল (ক্রিয়াবাচক শব্দ)', ar: 'اِسْمُ فِعْلٍ' },
  DET: { bn: 'নির্দিষ্টতাবাচক উপসর্গ (আল)', ar: 'أَلْ التَّعْرِيفِ' },
};

const PGN_BN: Record<string, string> = {
  '1S': 'উত্তম পুরুষ একবচন (আমি)',
  '1P': 'উত্তম পুরুষ বহুবচন (আমরা)',
  '2MS': 'মধ্যম পুরুষ একবচন পুংলিঙ্গ (তুমি)',
  '2FS': 'মধ্যম পুরুষ একবচন স্ত্রীলিঙ্গ (তুমি)',
  '2MD': 'মধ্যম পুরুষ দ্বিবচন পুংলিঙ্গ (তোমরা দুজন)',
  '2FD': 'মধ্যম পুরুষ দ্বিবচন স্ত্রীলিঙ্গ (তোমরা দুজন)',
  '2D': 'মধ্যম পুরুষ দ্বিবচন',
  '2MP': 'মধ্যম পুরুষ বহুবচন পুংলিঙ্গ (তোমরা)',
  '2FP': 'মধ্যম পুরুষ বহুবচন স্ত্রীলিঙ্গ (তোমরা)',
  '3MS': 'নাম পুরুষ একবচন পুংলিঙ্গ (সে/তিনি)',
  '3FS': 'নাম পুরুষ একবচন স্ত্রীলিঙ্গ (সে)',
  '3MD': 'নাম পুরুষ দ্বিবচন পুংলিঙ্গ (তারা দুজন)',
  '3FD': 'নাম পুরুষ দ্বিবচন স্ত্রীলিঙ্গ (তারা দুজন)',
  '3D': 'নাম পুরুষ দ্বিবচন (তারা দুজন)',
  '3MP': 'নাম পুরুষ বহুবচন পুংলিঙ্গ (তারা)',
  '3FP': 'নাম পুরুষ বহুবচন স্ত্রীলিঙ্গ (তারা)',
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

async function loadSurahMorphology(surahId: number): Promise<SurahMorphMap> {
  const cached = surahMorphCache.get(surahId);
  if (cached) return cached;

  let pending = surahMorphPending.get(surahId);
  if (!pending) {
    pending = fetch(`/data/morphology/${surahId}.json`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('শব্দের ব্যাকরণ ডেটা লোড করা যায়নি।');
        }
        const data = (await res.json()) as SurahMorphMap;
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
    verbMapPending = fetch('/data/morphology/verbs.json')
      .then(async (res) => {
        if (!res.ok) return {};
        const data = (await res.json()) as VerbMap;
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

function describePrefixSegment(form: string, pos: string, feats: string[]): {
  ar: string;
  bn: string;
} {
  if (feats.includes('DET')) {
    return {
      ar: `${form} : أَلْ التَّعْرِيفِ`,
      bn: `"${form}" নির্দিষ্টতাবাচক উপসর্গ (আল-তারিফ)`,
    };
  }
  if (feats.includes('CONJ')) {
    return {
      ar: `${form} : حَرْفُ عَطْفٍ مَبْنِيٌّ`,
      bn: `"${form}" সংযোজক অব্যয় (হার্ফে আতফ)`,
    };
  }
  if (feats.includes('PRP')) {
    return {
      ar: `${form} : لَامُ التَّعْلِيلِ`,
      bn: `"${form}" কারণবাচক লাম (লামে তা'লীল)`,
    };
  }
  if (feats.includes('EMPH')) {
    return {
      ar: `${form} : لَامُ التَّوْكِيدِ`,
      bn: `"${form}" জোরদার লাম (লামে তাওকীদ)`,
    };
  }
  if (feats.includes('FUT')) {
    return {
      ar: `${form} : حَرْفُ اسْتِقْبَالٍ`,
      bn: `"${form}" ভবিষ্যৎ সূচক অব্যয়`,
    };
  }
  if (feats.includes('INTG')) {
    return {
      ar: `${form} : هَمْزَةُ الِاسْتِفْهَامِ`,
      bn: `"${form}" প্রশ্নবোধক হামযা`,
    };
  }
  if (feats.includes('VOC')) {
    return {
      ar: `${form} : حَرْفُ نِدَاءٍ`,
      bn: `"${form}" সম্বোধন অব্যয় (ইয়া/আয়া)`,
    };
  }
  if (pos === 'P' || feats.includes('P')) {
    return {
      ar: `${form} : حَرْفُ جَرٍّ مَبْنِيٌّ`,
      bn: `"${form}" অব্যয় (হার্ফে জার)`,
    };
  }
  const spec = getSpecificPosFromFeatures(pos, feats);
  const label = POS_LABELS[spec] ?? POS_LABELS[pos];
  return {
    ar: `${form} : ${label?.ar ?? 'حَرْفٌ'} مَبْنِيٌّ`,
    bn: `"${form}" ${label?.bn ?? 'উপসর্গ'}`,
  };
}

function describeSuffixPronoun(form: string, feats: string[]): {
  ar: string;
  bn: string;
  isVerbSubject: boolean;
} {
  const pgnTag = feats.find((f) => PGN_AR[f]);
  const pgnAr = pgnTag ? ` ${PGN_AR[pgnTag]}` : '';
  const pgnBn = pgnTag ? ` (${PGN_BN[pgnTag]})` : '';
  return {
    ar: `${form} : ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ${pgnAr}`,
    bn: `"${form}" যুক্ত সর্বনাম (দমির মুত্তাসিল)${pgnBn}`,
    isVerbSubject: false,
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
  if (wordTokens.length === ayahWords.length) {
    for (const t of wordTokens) {
      alignedDisplayTokens.push(stripArabicWaqf(t.text) || t.text);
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
          i += 1;
          continue;
        }
      }
      alignedDisplayTokens.push(curr);
    }
  }
  const fallbackTokens =
    alignedDisplayTokens.length === ayahWords.length
      ? alignedDisplayTokens
      : rawParts
          .filter((p) => !/^[\u06D6-\u06ED\u0615-\u061E]+$/.test(p))
          .map((p) => stripArabicWaqf(p) || p);
  const clauseArabic = fallbackTokens.slice(clauseStart, clauseEnd + 1).join(' ');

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
        reasonBn: 'এই অংশটি ইন্না/আন্না-জাতীয় অব্যয় (حَرْفٌ مُشَبَّهٌ بِالْفِعْلِ) ও ইসম দিয়ে গঠিত হওয়ায় এটি জুমলা ইসমিয়া।',
      };
    }
    // Stop at core verb, noun, pronoun, demonstrative, relative, or prepositional phrase
    if (m.pos === 'V') {
      const isIncompleteKaan = m.feats.some((f) => f === 'FAM:كَان' || f === 'FAM:كَاد');
      return {
        clauseType: 'filiyyah',
        labelBn: isIncompleteKaan
          ? 'জুমলা ফেলিয়া (ফে’লে নাকিস)'
          : 'জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ فِعْلِيَّةٌ',
        clauseArabic,
        reasonBn: isIncompleteKaan
          ? 'এই অংশটি ফে’লে নাকিস (কানা ও তার সমগোত্রীয় ক্রিয়া) দিয়ে শুরু হওয়ায় এটি জুমলা ফেলিয়া (ক্রিয়া-ভিত্তিক) হিসেবে গণ্য।'
          : 'এই অংশটি ক্রিয়া (ফে’ল) দিয়ে শুরু হয়েছে, তাই এটি জুমলা ফেলিয়া।',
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
          reasonBn: 'এখানে কর্ম/সর্বনাম আগে এলেও মূল বাক্যটি পরবর্তী ক্রিয়া (ফে’ল)-এর ওপর ভিত্তি করে গঠিত জুমলা ফেলিয়া।',
        };
      }
      return {
        clauseType: 'ismiyyah',
        labelBn: 'জুমলা ইসমিয়া (নামবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        reasonBn: 'এই অংশটি বিশেষ্য বা সর্বনাম (ইসম/মুবতাদা) দিয়ে শুরু হয়েছে, তাই এটি জুমলা ইসমিয়া।',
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
          reasonBn: 'শুরুতে অব্যয়যুক্ত পদ (মুতাআল্লিক) থাকলেও মূল বাক্যটি ক্রিয়া (ফে’ল)-কেন্দ্রিক হওয়ায় এটি জুমলা ফেলিয়া।',
        };
      }
      return {
        clauseType: 'ismiyyah',
        labelBn: 'জুমলা ইসমিয়া (শিবহু জুমলা / নামবাচক)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        reasonBn: 'এই অংশটি যার-মাজরুর (শিবহু জুমলা) ও নামবাচক কাঠামোতে গঠিত হওয়ায় জুমলা ইসমিয়া শ্রেণিভুক্ত।',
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
        reasonBn: 'এই অংশে ক্রিয়াপদ (ফে’ল) প্রধান ভূমিকা পালন করছে, তাই এটি জুমলা ফেলিয়া।',
      }
    : {
        clauseType: 'ismiyyah',
        labelBn: 'জুমলা ইসমিয়া (নামবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        reasonBn: 'এই অংশটি নামবাচক পদ (ইসম) ভিত্তিক হওয়ায় এটি জুমলা ইসমিয়া।',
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

  const cleanWord = stripArabicWaqf(target.word) || target.word;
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

  const parsedSegs = segments.map(([form, pos, featStr]) => {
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
  const rootTag = mainFeats.find((f) => f.startsWith('ROOT:'))?.slice(5) ?? '';
  const lemTag = mainFeats.find((f) => f.startsWith('LEM:'))?.slice(4) ?? '';
  const vfTag = mainFeats.find((f) => f.startsWith('VF:'))?.slice(3) ?? '';
  const pgnTag = mainFeats.find((f) => PGN_AR[f]);

  const isVerb = mainSeg.pos === 'V';
  const hasPrepPrefix = parsedSegs.some(
    (s) => s.isPref && (s.pos === 'P' || s.feats.includes('P'))
  );

  // Grammatical Case / Mood mapping -> Mandatory UI colors
  let grammaticalCase: GrammaticalCaseType = 'none';
  let caseLabelBn = '';

  if (mainFeats.includes('NOM') || mainFeats.includes('MOOD:IND')) {
    grammaticalCase = 'marfu';
    caseLabelBn = 'মারফু (مرفوع)';
  } else if (mainFeats.includes('ACC') || mainFeats.includes('MOOD:SUBJ')) {
    grammaticalCase = 'mansub';
    caseLabelBn = 'মানসুব (منصوب)';
  } else if (mainFeats.includes('GEN')) {
    grammaticalCase = 'majrur';
    caseLabelBn = 'মাজরুর (مجرور)';
  } else if (mainFeats.includes('MOOD:JUS')) {
    grammaticalCase = 'majzum';
    caseLabelBn = 'মাজ্জুম (مجزوم)';
  } else if (mainFeats.includes('PRON') || specPos === 'PRON') {
    grammaticalCase = 'damir';
    caseLabelBn = 'দমির (ضمير)';
  } else if (
    isVerb ||
    mainSeg.pos === 'P' ||
    specPos === 'REL' ||
    specPos === 'DEM' ||
    specPos === 'COND' ||
    specPos === 'INTG' ||
    specPos === 'NEG' ||
    specPos === 'INL' ||
    mainFeats.length > 0
  ) {
    grammaticalCase = 'mabni';
    caseLabelBn = 'মাবনি (مبني)';
  }

  // POS Bengali & Arabic
  let partOfSpeechBn = POS_LABELS[specPos]?.bn ?? POS_LABELS[mainSeg.pos]?.bn ?? 'শব্দ';
  let partOfSpeechAr = POS_LABELS[specPos]?.ar ?? POS_LABELS[mainSeg.pos]?.ar ?? 'كَلِمَةٌ';

  if (isVerb) {
    if (mainFeats.includes('PERF')) {
      partOfSpeechBn = 'অতীতকালের ক্রিয়া (ফে\'লে মাদী)';
      partOfSpeechAr = mainFeats.includes('PASS')
        ? 'فِعْلٌ مَاضٍ مَبْنِيٌّ لِلْمَجْهُولِ'
        : 'فِعْلٌ مَاضٍ';
    } else if (mainFeats.includes('IMPF')) {
      partOfSpeechBn = 'বর্তমান/ভবিষ্যৎ ক্রিয়া (ফে\'লে মুদারি)';
      partOfSpeechAr = mainFeats.includes('PASS')
        ? 'فِعْلٌ مُضَارِعٌ مَبْنِيٌّ لِلْمَجْهُولِ'
        : 'فِعْلٌ مُضَارِعٌ';
    } else if (mainFeats.includes('IMPV')) {
      partOfSpeechBn = 'আদেশসূচক ক্রিয়া (ফে\'লে আমর)';
      partOfSpeechAr = 'فِعْلُ أَمْرٍ';
    }
  } else if (mainFeats.includes('ACT_PCPL')) {
    partOfSpeechBn = 'কর্তৃবাচক বিশেষ্য (ইসমে ফায়েল)';
    partOfSpeechAr = 'اِسْمُ فَاعِلٍ';
  } else if (mainFeats.includes('PASS_PCPL')) {
    partOfSpeechBn = 'কর্মবাচক বিশেষ্য (ইসমে মাফউল)';
    partOfSpeechAr = 'اِسْمُ مَفْعُولٍ';
  } else if (mainFeats.includes('VN')) {
    partOfSpeechBn = 'ক্রিয়াবিশেষ্য (মাসদার)';
    partOfSpeechAr = 'مَصْدَرٌ';
  }

  // Syntactic Role (concise label)
  let grammaticalRoleBn = partOfSpeechBn;
  let grammaticalRoleAr = partOfSpeechAr;

  if (hasPrepPrefix && grammaticalCase === 'majrur') {
    grammaticalRoleBn = 'জার ও মাজরুর (অব্যয়যুক্ত বিশেষ্য)';
    grammaticalRoleAr = 'جَارٌّ وَمَجْرُورٌ';
  } else if (grammaticalCase === 'marfu' && !isVerb) {
    grammaticalRoleBn =
      specPos === 'ADJ'
        ? 'মারফু বিশেষণ (না\'ত মারফু)'
        : 'মারফু বিশেষ্য (কর্তা/উদ্দেশ্য পদ)';
    grammaticalRoleAr = specPos === 'ADJ' ? 'نَعْتٌ مَرْفُوعٌ' : 'اِسْمٌ مَرْفُوعٌ';
  } else if (grammaticalCase === 'mansub' && !isVerb) {
    grammaticalRoleBn =
      specPos === 'ADJ'
        ? 'মানসুব বিশেষণ (না\'ত মানসুব)'
        : 'মানসুব বিশেষ্য (কর্ম/অবস্থা পদ)';
    grammaticalRoleAr = specPos === 'ADJ' ? 'نَعْتٌ مَنْصُوبٌ' : 'اِسْمٌ مَنْصُوبٌ';
  } else if (grammaticalCase === 'majrur' && !isVerb) {
    grammaticalRoleBn =
      specPos === 'ADJ'
        ? 'মাজরুর বিশেষণ (না\'ত মাজরুর)'
        : 'মাজরুর বিশেষ্য (সম্বন্ধ/ইদাফাহ পদ)';
    grammaticalRoleAr = specPos === 'ADJ' ? 'نَعْتٌ مَجْرُورٌ' : 'اِسْمٌ مَجْرُورٌ';
  } else if (isVerb) {
    grammaticalRoleBn =
      grammaticalCase === 'marfu'
        ? 'ফে\'ল মুদারি মারফু'
        : grammaticalCase === 'mansub'
          ? 'ফে\'ল মুদারি মানসুব'
          : grammaticalCase === 'majzum'
            ? 'ফে\'ল মুদারি মাজ্জুম'
            : mainFeats.includes('IMPV')
              ? 'ফে\'লে আমর (আদেশ)'
              : 'ফে\'লে মাদী (অতীত)';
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
      madi: attested?.madi || lemSafeMadi || synth.madi || '—',
      mudari: attested?.mudari || synth.mudari || '—',
      amr: attested?.amr || synth.amr || '—',
      activeParticiple: attested?.act || synth.activeParticiple || '—',
      passiveParticiple: attested?.pass || synth.passiveParticiple || '—',
      masdar: attested?.vn || synth.masdar || '—',
    };
  }

  // Construct Clause-by-Clause Arabic I'rab (separated by Arabic comma '،') & Bengali Explanation
  const irabClausesAr: string[] = [];
  const bnNotes: string[] = [];

  for (const seg of parsedSegs) {
    if (seg.isPref) {
      const desc = describePrefixSegment(seg.form, seg.pos, seg.feats);
      irabClausesAr.push(desc.ar);
      bnNotes.push(desc.bn);
    } else if (seg.isSuff) {
      const desc = describeSuffixPronoun(seg.form, seg.feats);
      irabClausesAr.push(desc.ar);
      bnNotes.push(desc.bn);
    } else {
      // Main stem Arabic I'rab
      const stemPartsAr: string[] = [];
      if (isVerb) {
        stemPartsAr.push(`${seg.form} : ${partOfSpeechAr}`);
        if (mainFeats.includes('MOOD:IND')) {
          stemPartsAr.push('مَرْفُوعٌ');
        } else if (mainFeats.includes('MOOD:SUBJ')) {
          stemPartsAr.push('مَنْصُوبٌ');
        } else if (mainFeats.includes('MOOD:JUS')) {
          stemPartsAr.push('مَجْزُومٌ');
        } else {
          stemPartsAr.push('مَبْنِيٌّ');
        }
        if (vfTag && BAAB_ARABIC[vfTag]) {
          stemPartsAr.push(`(${BAAB_ARABIC[vfTag]})`);
        }
        if (pgnTag && PGN_AR[pgnTag]) {
          irabClausesAr.push(stemPartsAr.join(' '));
          irabClausesAr.push(`وَالصِّيغَةُ ${PGN_AR[pgnTag]}`);
        } else {
          irabClausesAr.push(stemPartsAr.join(' '));
        }

        const pgnTextBn = pgnTag && PGN_BN[pgnTag] ? `, সিগাহ: ${PGN_BN[pgnTag]}` : '';
        const moodTextBn =
          grammaticalCase === 'marfu'
            ? 'মারফু'
            : grammaticalCase === 'mansub'
              ? 'মানসুব'
              : grammaticalCase === 'majzum'
                ? 'মাজ্জুম'
                : 'মাবনি';
        bnNotes.push(
          `মূল ক্রিয়া "${seg.form}" হলো ${partOfSpeechBn} (${moodTextBn} অবস্থায়${pgnTextBn})`
        );
      } else {
        stemPartsAr.push(`${seg.form} : ${partOfSpeechAr}`);
        if (mainFeats.includes('NOM')) stemPartsAr.push('مَرْفُوعٌ');
        else if (mainFeats.includes('ACC')) stemPartsAr.push('مَنْصُوبٌ');
        else if (mainFeats.includes('GEN')) stemPartsAr.push('مَجْرُورٌ');
        else stemPartsAr.push('مَبْنِيٌّ');

        if (pgnTag && PGN_AR[pgnTag]) {
          stemPartsAr.push(PGN_AR[pgnTag]);
        }
        irabClausesAr.push(stemPartsAr.join(' '));

        const numGenderBn = pgnTag && PGN_BN[pgnTag] ? ` (${PGN_BN[pgnTag]})` : '';
        bnNotes.push(
          `মূল শব্দ "${seg.form}" হলো ${partOfSpeechBn}${
            caseLabelBn ? `, অবস্থা: ${caseLabelBn}` : ''
          }${numGenderBn}`
        );
      }
    }
  }

  if (rootTag) {
    bnNotes.push(`রুট অক্ষর (মাদ্দা): ${formatRootLetters(rootTag)}`);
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
      irabArabic: irabClausesAr.join('، '),
      irabExplanationBn: `${translitNote}${bnNotes.join('। ')}।`,
      clauseInfo,
    },
  };
}
