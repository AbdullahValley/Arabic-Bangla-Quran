import type {
  AlAsrColumn,
  ArabicWordTarget,
  ClauseWordItem,
  GrammaticalCaseType,
  SentenceClauseInfo,
  TafsirLanguage,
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

/** Characters that KFGQPCNastaleeq-Regular maps to a solid black dotted circle placeholder glyph (excluding ،؛؟ which fall back cleanly to Amiri) */
const QPC_UNSUPPORTED_DOT_RE =
  /[۞●•\u0602-\u060B\u060D-\u061A\u061C-\u061E\u0620\u063B-\u063F\u0659-\u065B\u065D\u065F\u066A-\u066D\u066F\u06DF\u06E4\u06EA\u06EB\u06ED]/g;

function stripQpcDotGlyphs(text: string): string {
  return text
    .replace(QPC_UNSUPPORTED_DOT_RE, '')
    .replace(/[\u06F0-\u06F9]/g, (d) =>
      String.fromCharCode(0x0660 + (d.charCodeAt(0) - 0x06f0))
    )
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

type SynonymMap = Record<string, string[]>;

const surahMorphCache = new Map<number, SurahMorphMap>();
const surahMorphPending = new Map<number, Promise<SurahMorphMap>>();
let verbMapCache: VerbMap | null = null;
let verbMapPending: Promise<VerbMap> | null = null;
let synonymMapCache: SynonymMap | null = null;
let synonymMapPending: Promise<SynonymMap> | null = null;
let antonymMapCache: SynonymMap | null = null;
let antonymMapPending: Promise<SynonymMap> | null = null;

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

const BAAB_NAMES_EN: Record<string, string> = {
  '1': 'Form I (Thulathi Mujarrad)',
  '2': "Form II (Bab Taf'il)",
  '3': "Form III (Bab Mufa'alah)",
  '4': "Form IV (Bab If'al)",
  '5': "Form V (Bab Tafa''ul)",
  '6': "Form VI (Bab Tafa'ul)",
  '7': "Form VII (Bab Infi'al)",
  '8': "Form VIII (Bab Ifti'al)",
  '9': "Form IX (Bab If'ilal)",
  '10': "Form X (Bab Istif'al)",
  '11': "Form XI (Bab If'ilal)",
  '12': "Form XII (Bab If'aw'al)",
};

const BAAB_NAMES_ZH: Record<string, string> = {
  '1': '第一式（简式三母动词）',
  '2': '第二式（重中母派生式）',
  '3': '第三式（加艾利夫互动式）',
  '4': '第四式（加海姆宰使动式）',
  '5': '第五式（自复重中母式）',
  '6': '第六式（相互互动式）',
  '7': '第七式（加努恩被动/自复式）',
  '8': '第八式（嵌塔伊自复式）',
  '9': '第九式（颜色特征重尾式）',
  '10': '第十式（求动派生式）',
  '11': '第十一式（强化重尾式）',
  '12': '第十二式（罕见增字式）',
};

const POS_LABELS: Record<string, { bn: string; en: string; ar: string; zh: string }> = {
  N: { bn: 'ইসম (বিশেষ্য)', en: 'Noun', ar: 'اِسْمٌ', zh: '名词' },
  PN: { bn: 'ইসমে আলাম (বিশেষ নাম)', en: 'Proper Noun', ar: 'اِسْمُ عَلَمٍ', zh: '专有名词' },
  ADJ: { bn: 'সিফাত / না\'ত (বিশেষণ)', en: 'Adjective', ar: 'صِفَةٌ / نَعْتٌ', zh: '形容词（修饰语）' },
  PRON: { bn: 'দমির (সর্বনাম)', en: 'Pronoun', ar: 'ضَمِيرٌ', zh: '代词' },
  REL: { bn: 'ইসমে মাওসূল (সম্বন্ধবাচক)', en: 'Relative Pronoun', ar: 'اِسْمٌ مَوْصُولٌ', zh: '关系代词' },
  DEM: { bn: 'ইসমে ইশারাহ (নির্দেশক)', en: 'Demonstrative Pronoun', ar: 'اِسْمُ إِشَارَةٍ', zh: '指示代词' },
  T: { bn: 'যারফে যামান (কালবাচক অব্যয়)', en: 'Time Adverb', ar: 'ظَرْفُ زَمَانٍ', zh: '时间状语名词' },
  LOC: { bn: 'যারফে মাকান (স্থানবাচক অব্যয়)', en: 'Location Adverb', ar: 'ظَرْفُ مَكَانٍ', zh: '地点状语名词' },
  V: { bn: 'ফে\'ল (ক্রিয়া)', en: 'Verb', ar: 'فِعْلٌ', zh: '动词' },
  P: { bn: 'হার্ফে জার (অব্যয়)', en: 'Preposition', ar: 'حَرْفُ جَرٍّ', zh: '介词（属格虚词）' },
  CONJ: { bn: 'হার্ফে আতফ (সংযোজক অব্যয়)', en: 'Conjunction', ar: 'حَرْفُ عَطْفٍ', zh: '并列连词' },
  NEG: { bn: 'হার্ফে নাফি (না-বাচক অব্যয়)', en: 'Negative Particle', ar: 'حَرْفُ نَفْيٍ', zh: '否定虚词' },
  PRO: { bn: 'হার্ফে নাহি (নিষেধাজ্ঞামূলক অব্যয়)', en: 'Prohibition Particle', ar: 'حَرْفُ نَهْيٍ', zh: '禁止虚词' },
  COND: { bn: 'হার্ফে শর্ত (শর্তবাচক অব্যয়)', en: 'Conditional Particle', ar: 'حَرْفُ شَرْطٍ', zh: '条件虚词' },
  INTG: { bn: 'ইসতিফহাম (প্রশ্নবোধক অব্যয়)', en: 'Interrogative Particle', ar: 'اِسْمُ / حَرْفُ اسْتِفْهَامٍ', zh: '疑问虚词' },
  CERT: { bn: 'হার্ফে তাহকীক (নিশ্চয়তাবাচক অব্যয়)', en: 'Particle of Certainty', ar: 'حَرْفُ تَحْقِيقٍ', zh: '肯定强调虚词' },
  EMPH: { bn: 'হার্ফে তাওকীদ (জোরদার অব্যয়)', en: 'Emphatic Particle', ar: 'حَرْفُ تَوْكِيدٍ', zh: '强调虚词' },
  ACC: { bn: 'হার্ফে নাসিখ (ইন্না-জাতীয় অব্যয়)', en: 'Accusative Particle', ar: 'حَرْفٌ نَاسِخٌ مُشَبَّهٌ بِالْفِعْلِ', zh: '使名词宾格的虚词（如 إِنَّ）' },
  SUB: { bn: 'হার্ফে মাসদারিয়্যাহ ও নাসব (অব্যয়)', en: 'Subordinating Particle', ar: 'حَرْفٌ مَصْدَرِيٌّ وَنَصْبٍ', zh: '词源从属/宾格虚词' },
  PRP: { bn: 'লামে তা\'লীল (কারণবাচক অব্যয়)', en: 'Particle of Purpose', ar: 'لَامُ التَّعْلِيلِ', zh: '目的原因拉姆' },
  FUT: { bn: 'হার্ফে ইসতিকবাল (ভবিষ্যৎ সূচক অব্যয়)', en: 'Future Particle', ar: 'حَرْفُ اسْتِقْبَالٍ', zh: '将来时虚词' },
  VOC: { bn: 'হার্ফে নিদা (সম্বোধন অব্যয়)', en: 'Vocative Particle', ar: 'حَرْفُ نِدَاءٍ', zh: '呼唤虚词' },
  RES: { bn: 'আদাতু হাসর (সীমাবদ্ধতাবাচক অব্যয়)', en: 'Restriction Particle', ar: 'أَدَاةُ حَصْرٍ', zh: '限定虚词' },
  EXP: { bn: 'আদাতু ইসতিসনা (ব্যতিক্রমবাচক অব্যয়)', en: 'Exceptive Particle', ar: 'أَدَاةُ اسْتِثْنَاءٍ', zh: '除外虚词' },
  EXH: { bn: 'হার্ফে তাহদীদ (উৎসাহমূলক অব্যয়)', en: 'Exhortation Particle', ar: 'حَرْفُ تَحْضِيضٍ', zh: '敦促虚词' },
  EXL: { bn: 'হার্ফে তাফসীর (ব্যাখ্যামূলক অব্যয়)', en: 'Explanation Particle', ar: 'حَرْفُ تَفْسِيرٍ', zh: '解释虚词' },
  REM: { bn: 'হার্ফে ইসতি\'নাফ (প্রারম্ভিক অব্যয়)', en: 'Resumption Particle', ar: 'حَرْفُ اسْتِئْنَافٍ', zh: '起首续句虚词' },
  RSLT: { bn: 'ফা-উল জাযা (ফলাফলবাচক অব্যয়)', en: 'Result Particle', ar: 'فَاءُ الْجَزَاءِ', zh: '条件结果连词' },
  RET: { bn: 'হার্ফে রাদ\'আ (প্রত্যাখ্যানসূচক অব্যয়)', en: 'Retraction Particle', ar: 'حَرْفُ رَدْعٍ وَزَجْرٍ', zh: '反驳虚词' },
  AMD: { bn: 'হার্ফে ইসতিদরাক (সংশোধনমূলক অব্যয়)', en: 'Amendment Particle', ar: 'حَرْفُ اسْتِدْرَاكٍ', zh: '转折修正虚词' },
  ANS: { bn: 'হার্ফে জাওয়াব (উত্তরবাচক অব্যয়)', en: 'Answer Particle', ar: 'حَرْفُ جَوَابٍ', zh: '应答虚词' },
  ATT: { bn: 'হার্ফে তানবীহ (মনোযোগ আকর্ষক)', en: 'Attention Particle', ar: 'حَرْفُ تَنْبِيهٍ', zh: '提醒唤起虚词' },
  AVR: { bn: 'হার্ফে রাদ\'আ (সতর্কতামূলক অব্যয়)', en: 'Aversion Particle', ar: 'حَرْفُ رَدْعٍ', zh: '警示阻止虚词' },
  CAUS: { bn: 'হার্ফে সাবাবিয়্যাহ (কারণসূচক অব্যয়)', en: 'Particle of Cause', ar: 'حَرْفُ سَبَبِيَّةٍ', zh: '因果连词' },
  CIRC: { bn: 'ওয়াও-উল হাল (অবস্থাসূচক অব্যয়)', en: 'Circumstantial Particle', ar: 'وَاوُ الْحَالِ', zh: '情状瓦乌' },
  COM: { bn: 'ওয়াও-উল মা\'ইয়্যাহ (সহগামী অব্যয়)', en: 'Comitative Particle', ar: 'وَاوُ الْمَعِيَّةِ', zh: '伴随瓦乌' },
  EQ: { bn: 'হামযাতুত তাসউইয়াহ (সমতাবাচক অব্যয়)', en: 'Equalization Particle', ar: 'هَمْزَةُ التَّسْوِيَةِ', zh: '对等海姆宰' },
  INC: { bn: 'হার্ফে ইবতিদা (সূচনামূলক অব্যয়)', en: 'Inceptive Particle', ar: 'حَرْفُ ابْتِدَاءٍ', zh: '句首强调虚词' },
  PREV: { bn: 'মা আল-কাফফাহ (বিরতকারী অব্যয়)', en: 'Preventive Particle', ar: 'مَا الْكَافَّةُ', zh: '阻格虚词 مَا' },
  SUP: { bn: 'হার্ফ যায়েদ (অতিরিক্ত জোরদার অব্যয়)', en: 'Supplemental Particle', ar: 'حَرْفٌ زَائِدٌ لِلتَّوْكِيدِ', zh: '加强语气的冗余虚词' },
  SUR: { bn: 'ইযা আল-ফুজা\'ইয়্যাহ (আকস্মিকতা অব্যয়)', en: 'Surprise Particle', ar: 'إِذَا الْفُجَائِيَّةُ', zh: '突发虚词 إِذَا' },
  INL: { bn: 'হুরুফে মুকাত্তাআত (বিচ্ছিন্ন অক্ষর)', en: 'Quranic Initials', ar: 'حُرُوفٌ مُقَطَّعَةٌ', zh: '章节首字母' },
  NV: { bn: 'ইসমে ফে\'ল (ক্রিয়াবাচক শব্দ)', en: 'Verbal Noun Interjection', ar: 'اِسْمُ فِعْلٍ', zh: '动词性名词' },
  DET: { bn: 'আল-তা\'রীফ (নির্দিষ্টতাবাচক উপসর্গ)', en: 'Definite Article (Al-)', ar: 'أَلْ التَّعْرِيفِ', zh: '定冠词（أَلْ）' },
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

const PGN_EN: Record<string, string> = {
  '1S': '1st person singular (I)',
  '1P': '1st person plural (We)',
  '2MS': '2nd person masc. singular (You)',
  '2FS': '2nd person fem. singular (You)',
  '2MD': '2nd person masc. dual (You two)',
  '2FD': '2nd person fem. dual (You two)',
  '2D': '2nd person dual (You two)',
  '2MP': '2nd person masc. plural (You all)',
  '2FP': '2nd person fem. plural (You all)',
  '3MS': '3rd person masc. singular (He / It)',
  '3FS': '3rd person fem. singular (She / It)',
  '3MD': '3rd person masc. dual (They two)',
  '3FD': '3rd person fem. dual (They two)',
  '3D': '3rd person dual (They two)',
  '3MP': '3rd person masc. plural (They)',
  '3FP': '3rd person fem. plural (They)',
};

const PGN_ZH: Record<string, string> = {
  '1S': '第一人称单数（我）',
  '1P': '第一人称复数（我们）',
  '2MS': '第二人称阳性单数（你）',
  '2FS': '第二人称阴性单数（你）',
  '2MD': '第二人称阳性双数（你们俩）',
  '2FD': '第二人称阴性双数（你们俩）',
  '2D': '第二人称双数（你们俩）',
  '2MP': '第二人称阳性复数（你们）',
  '2FP': '第二人称阴性复数（你们）',
  '3MS': '第三人称阳性单数（他 / 它）',
  '3FS': '第三人称阴性单数（她 / 它）',
  '3MD': '第三人称阳性双数（他们俩）',
  '3FD': '第三人称阴性双数（她们俩）',
  '3D': '第三人称双数（他们俩）',
  '3MP': '第三人称阳性复数（他们）',
  '3FP': '第三人称阴性复数（她们）',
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
  return stripQpcDotGlyphs(raw)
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

function deriveStandardSarf(rootRaw: string, vf: string, lang: TafsirLanguage = 'bn'): VerbDetails {
  const letters = rootRaw.split('');
  const babName =
    lang === 'en'
      ? BAAB_NAMES_EN[vf] || `Form ${vf}`
      : lang === 'ar'
        ? BAAB_SHORT_AR[vf] || `الباب ${vf}`
        : lang === 'zh'
          ? BAAB_NAMES_ZH[vf] || `第 ${vf} 式`
          : BAAB_NAMES[vf] || `ফর্ম ${vf}`;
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

const APP_BASE =
  import.meta.env.BASE_URL === '/' ? './' : import.meta.env.BASE_URL || './';
const MORPHOLOGY_BASE = `${APP_BASE}data/morphology`;
const SYNONYMS_URL = `${APP_BASE}data/synonyms.json`;
const ANTONYMS_URL = `${APP_BASE}data/antonyms.json`;

async function loadSurahMorphology(
  surahId: number,
  lang: TafsirLanguage = 'bn'
): Promise<SurahMorphMap> {
  const cached = surahMorphCache.get(surahId);
  if (cached) return cached;

  let pending = surahMorphPending.get(surahId);
  if (!pending) {
    pending = fetch(`${MORPHOLOGY_BASE}/${surahId}.json`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(
            lang === 'en'
              ? 'Unable to load word morphology data.'
              : lang === 'ar'
                ? 'تعذّر تحميل بيانات صرف الكلمات.'
                : lang === 'zh'
                  ? '无法加载词汇词法分析数据。'
                  : 'শব্দের ব্যাকরণ ডেটা লোড করা যায়নি।'
          );
        }
        const rawText = await res.text();
        if (rawText.trimStart().startsWith('<')) {
          throw new Error(
            lang === 'en'
              ? 'Word morphology JSON file was not found on the server.'
              : lang === 'ar'
                ? 'لم يتم العثور على ملف الصرف على الخادم.'
                : lang === 'zh'
                  ? '服务器上未找到词汇词法分析 JSON 文件。'
                  : 'শব্দের ব্যাকরণ JSON ফাইল সার্ভারে পাওয়া যায়নি।'
          );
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

async function loadSynonymsMap(): Promise<SynonymMap> {
  if (synonymMapCache) return synonymMapCache;
  if (!synonymMapPending) {
    synonymMapPending = fetch(SYNONYMS_URL)
      .then(async (res) => {
        if (!res.ok) return {};
        const rawText = await res.text();
        if (rawText.trimStart().startsWith('<')) return {};
        const data = JSON.parse(rawText) as SynonymMap;
        synonymMapCache = data;
        return data;
      })
      .catch(() => ({}))
      .finally(() => {
        synonymMapPending = null;
      });
  }
  return synonymMapPending;
}

async function loadAntonymsMap(): Promise<SynonymMap> {
  if (antonymMapCache) return antonymMapCache;
  if (!antonymMapPending) {
    antonymMapPending = fetch(ANTONYMS_URL)
      .then(async (res) => {
        if (!res.ok) return {};
        const rawText = await res.text();
        if (rawText.trimStart().startsWith('<')) return {};
        const data = JSON.parse(rawText) as SynonymMap;
        antonymMapCache = data;
        return data;
      })
      .catch(() => ({}))
      .finally(() => {
        antonymMapPending = null;
      });
  }
  return antonymMapPending;
}

function normalizeSynonymKeyPart(input: string): string {
  return input
    .replace(/[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .trim();
}

function lookupSynonyms(
  map: SynonymMap,
  pos: string,
  feats: string[],
  lemTag: string
): string[] | undefined {
  if (pos !== 'N' && pos !== 'V') return undefined;
  if (!lemTag) return undefined;
  if (
    feats.some(
      (f) => f === 'PRON' || f === 'REL' || f === 'DEM' || f === 'PN'
    )
  ) {
    return undefined;
  }

  const exactLem = stripQpcDotGlyphs(lemTag)
    .replace(/\u0671/g, 'ا')
    .replace(/\u0640/g, '')
    .replace(/([\u064B-\u0650])\u0651/g, '\u0651$1')
    .trim();
  const exactHit = map[`${pos}:${exactLem}`];
  if (exactHit && exactHit.length > 0) return exactHit;

  const normLem = normalizeSynonymKeyPart(exactLem);
  if (normLem) {
    const normHit = map[`${pos}:${normLem}`];
    if (normHit && normHit.length > 0) return normHit;
  }
  return undefined;
}

async function fetchQuranComAyahWbw(
  surahId: number,
  ayahNumber: number,
  lang: TafsirLanguage = 'bn'
): Promise<Map<number, DynamicWbwWord>> {
  const apiLang = lang === 'en' ? 'en' : lang === 'ar' ? 'ar' : lang === 'zh' ? 'zh' : 'bn';
  const key = `${surahId}:${ayahNumber}:${apiLang}`;
  const cached = dynamicAyahCache.get(key);
  if (cached) return cached;

  let pending = dynamicAyahPending.get(key);
  if (!pending) {
    pending = (async () => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(
          `https://api.quran.com/api/v4/verses/by_key/${surahId}:${ayahNumber}?words=true&language=${apiLang}&word_fields=text_uthmani,audio_url`,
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
    if (tag === 'PREF' || tag === 'SUFF') continue;
    // 'ACC' in POS_LABELS describes an Inna-sister particle; on nouns/adjectives it marks accusative case.
    if (tag === 'ACC' && pos !== 'P') continue;
    if (POS_LABELS[tag]) {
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

function describePrefixSegment(
  form: string,
  pos: string,
  feats: string[],
  lang: TafsirLanguage = 'bn'
): {
  ar: string;
  bn: string;
} {
  const mabniVowelAr = detectPrefixMabniVowelAr(form);
  if (feats.includes('DET')) {
    const ar = `${form} : حَرْفُ تَعْرِيفٍ (أَلْ) مَبْنِيٌّ عَلَى السُّكُونِ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`;
    return {
      ar,
      bn:
        lang === 'en'
          ? `"${form}" Al-Ta'rif (definite article "the" — a classic sign of a noun)`
          : lang === 'ar'
            ? ar
            : lang === 'zh'
              ? `“${form}”定冠词（أَلْ — 名词的典型标志）`
              : `"${form}" আল-তা'রীফ (নির্দিষ্টতাবাচক উপসর্গ — মতনুল আজুররূমিয়্যাহ অনুযায়ী ইসমের অন্যতম আলামত)`,
    };
  }
  if (feats.includes('CONJ')) {
    const ar = `${form} : حَرْفُ عَطْفٍ ${mabniVowelAr} لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`;
    return {
      ar,
      bn:
        lang === 'en'
          ? `"${form}" Harf 'Atf (coordinating conjunction)`
          : lang === 'ar'
            ? ar
            : lang === 'zh'
              ? `“${form}”并列连词`
              : `"${form}" হার্ফে আতফ (সংযোজক অব্যয়)`,
    };
  }
  if (feats.includes('PRP')) {
    const ar = `${form} : لَامُ التَّعْلِيلِ (لَامُ كَيْ — مِنْ نَوَاصِبِ الْمُضَارِعِ) حَرْفٌ مَبْنِيٌّ عَلَى الْكَسْرِ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`;
    return {
      ar,
      bn:
        lang === 'en'
          ? `"${form}" Lam al-Ta'lil (particle of purpose causing subjunctive mood)`
          : lang === 'ar'
            ? ar
            : lang === 'zh'
              ? `“${form}”目的拉姆（使现在式动词变为宾格）`
              : `"${form}" লামে তা'লীল / লামে কাই (কারণবাচক ও নাসবদায়ী অব্যয়)`,
    };
  }
  if (feats.includes('EMPH')) {
    const ar = `${form} : لَامُ التَّوْكِيدِ حَرْفٌ مَبْنِيٌّ عَلَى الْفَتْحِ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`;
    return {
      ar,
      bn:
        lang === 'en'
          ? `"${form}" Lam al-Tawkid (emphatic particle)`
          : lang === 'ar'
            ? ar
            : lang === 'zh'
              ? `“${form}”强调拉姆`
              : `"${form}" লামে তাওকীদ (জোরদার অব্যয়)`,
    };
  }
  if (feats.includes('FUT')) {
    const ar = `${form} : حَرْفُ تَنْفِيسٍ وَاسْتِقْبَالٍ مَبْنِيٌّ عَلَى الْفَتْحِ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`;
    return {
      ar,
      bn:
        lang === 'en'
          ? `"${form}" Future particle (indicates upcoming action)`
          : lang === 'ar'
            ? ar
            : lang === 'zh'
              ? `“${form}”将来时虚词（表示即将发生的动作）`
              : `"${form}" হার্ফে তানফীস ও ইসতিকবাল (ভবিষ্যৎ সূচক অব্যয়)`,
    };
  }
  if (feats.includes('INTG')) {
    const ar = `${form} : هَمْزَةُ الِاسْتِفْهَامِ حَرْفٌ مَبْنِيٌّ عَلَى الْفَتْحِ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`;
    return {
      ar,
      bn:
        lang === 'en'
          ? `"${form}" Interrogative Hamza (question particle)`
          : lang === 'ar'
            ? ar
            : lang === 'zh'
              ? `“${form}”疑问海姆宰`
              : `"${form}" হামযাতুল ইসতিফহাম (প্রশ্নবোধক হামযা)`,
    };
  }
  if (feats.includes('VOC')) {
    const ar = `${form} : حَرْفُ نِدَاءٍ مَبْنِيٌّ لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`;
    return {
      ar,
      bn:
        lang === 'en'
          ? `"${form}" Harf Nida' (vocative particle)`
          : lang === 'ar'
            ? ar
            : lang === 'zh'
              ? `“${form}”呼唤虚词`
              : `"${form}" হার্ফে নিদা (সম্বোধন অব্যয়)`,
    };
  }
  if (feats.includes('P')) {
    const ar = `${form} : حَرْفُ خَفْضٍ (جَرٍّ) ${mabniVowelAr} لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`;
    return {
      ar,
      bn:
        lang === 'en'
          ? `"${form}" Harf Jarr / Khafd (preposition causing genitive case)`
          : lang === 'ar'
            ? ar
            : lang === 'zh'
              ? `“${form}”介词（使其后名词变为属格）`
              : `"${form}" হার্ফে খাফদ / হার্ফে জার (সম্বন্ধ/অব্যয় পদ)`,
    };
  }
  const spec = getSpecificPosFromFeatures(pos, feats);
  const label = POS_LABELS[spec] ?? POS_LABELS[pos];
  const ar = `${form} : ${label?.ar ?? 'حَرْفٌ'} ${mabniVowelAr} لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`;
  return {
    ar,
    bn:
      lang === 'en'
        ? `"${form}" ${label?.en ?? 'Prefix particle'}`
        : lang === 'ar'
          ? ar
          : lang === 'zh'
            ? `“${form}”${label?.zh ?? '前缀虚词'}`
            : `"${form}" ${label?.bn ?? 'উপসর্গ'}`,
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

function resolveWordGrammaticalCase(
  segments: MorphSegment[],
  lang: TafsirLanguage = 'bn'
): {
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
    return {
      grammaticalCase: 'marfu',
      caseLabelBn:
        lang === 'en'
          ? "Marfu' (مرفوع)"
          : lang === 'ar'
            ? 'مَرْفُوعٌ'
            : lang === 'zh'
              ? '主格 (مرفوع)'
              : 'মারফু (مرفوع)',
    };
  }
  if (
    (!isParticle && mainFeats.includes('ACC')) ||
    mainFeats.includes('MOOD:SUBJ')
  ) {
    return {
      grammaticalCase: 'mansub',
      caseLabelBn:
        lang === 'en'
          ? 'Mansub (منصوب)'
          : lang === 'ar'
            ? 'مَنْصُوبٌ'
            : lang === 'zh'
              ? '宾格 (منصوب)'
              : 'মানসুব (منصوب)',
    };
  }
  if (!isParticle && mainFeats.includes('GEN')) {
    return {
      grammaticalCase: 'majrur',
      caseLabelBn:
        lang === 'en'
          ? 'Majrur (مجرور)'
          : lang === 'ar'
            ? 'مَجْرُورٌ'
            : lang === 'zh'
              ? '属格 (مجرور)'
              : 'মাজরুর (مجرور)',
    };
  }
  if (mainFeats.includes('MOOD:JUS') || mainFeats.includes('IMPV')) {
    return {
      grammaticalCase: 'majzum',
      caseLabelBn: mainFeats.includes('IMPV')
        ? lang === 'en'
          ? 'Majzum · Mabni (مجزوم)'
          : lang === 'ar'
            ? 'مَجْزُومٌ · مَبْنِيٌّ'
            : lang === 'zh'
              ? '切格 · 固定词 (مجزوم)'
              : 'মাজযুম · মাবনি (مجزوم)'
        : lang === 'en'
          ? 'Majzum (مجزوم)'
          : lang === 'ar'
            ? 'مَجْزُومٌ'
            : lang === 'zh'
              ? '切格 (مجزوم)'
              : 'মাজযুম (مجزوم)',
    };
  }
  if (mainFeats.includes('PRON') || specPos === 'PRON') {
    if (normalizeBareArabic(mainSeg.form).startsWith('ايا')) {
      return {
        grammaticalCase: 'mansub',
        caseLabelBn:
          lang === 'en'
            ? 'Mansub Pronoun (في محل نصب)'
            : lang === 'ar'
              ? 'ضَمِيرٌ فِي مَحَلِّ نَصْبٍ'
              : lang === 'zh'
                ? '宾格代词 (في محل نصب)'
                : 'দমির মানসুব (في محل نصب)',
      };
    }
    return {
      grammaticalCase: 'damir',
      caseLabelBn:
        lang === 'en'
          ? 'Pronoun (ضمير)'
          : lang === 'ar'
            ? 'ضَمِيرٌ'
            : lang === 'zh'
              ? '代词 (ضمير)'
              : 'দমির (ضمير)',
    };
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
    return {
      grammaticalCase: 'mabni',
      caseLabelBn:
        lang === 'en'
          ? 'Mabni / Indeclinable (مبني)'
          : lang === 'ar'
            ? 'مَبْنِيٌّ'
            : lang === 'zh'
              ? '固定词 / 无词尾变化 (مبني)'
              : 'মাবনি (مبني)',
    };
  }

  return { grammaticalCase: 'none', caseLabelBn: '' };
}

type SyntacticRoleKey =
  | 'mubtada'
  | 'mubtada_muakhkhar'
  | 'khabar'
  | 'ism_inna'
  | 'ism_inna_muakhkhar'
  | 'khabar_inna'
  | 'ism_kaan'
  | 'khabar_kaan'
  | 'fail'
  | 'naib_fail'
  | 'maful_bihi'
  | 'maful_mutlaq'
  | 'hal'
  | 'munada'
  | 'nact'
  | 'matuf'
  | 'badal'
  | 'badal_or_khabar'
  | 'mudaf_ilayhi'
  | 'ism_majrur'
  | 'zarf';

interface ResolvedSyntacticRole {
  key: SyntacticRoleKey;
  halAr: string;
  roleAr: string;
  roleLocalized: string;
  caseArOverride?: string;
  isMudaf?: boolean;
}

function findAyahClauseBounds(
  ayahWords: MorphSegment[][],
  fullAyahText: string,
  alignedIdx: number
): {
  clauseStart: number;
  clauseEnd: number;
  metas: ReturnType<typeof getWordMainMeta>[];
  pauseAfterTokenIdx: Set<number>;
} {
  const allTokens = tokenizeArabicAyah(fullAyahText);
  const wordTokens = allTokens.filter((t) => !t.isWaqf);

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

  return { clauseStart, clauseEnd, metas, pauseAfterTokenIdx };
}

function getSyntacticRoleDisplay(
  key: SyntacticRoleKey,
  lang: TafsirLanguage,
  options: {
    isAllah?: boolean;
    isPron?: boolean;
    isDem?: boolean;
    isRel?: boolean;
    isAcc?: boolean;
    isGen?: boolean;
    isMudaf?: boolean;
  } = {}
): ResolvedSyntacticRole {
  const { isAllah, isPron, isDem, isRel, isAcc, isGen, isMudaf } = options;
  const wrapSpecial = (baseAr: string): string => {
    if (isAllah) return `لَفْظُ الْجَلَالَةِ (${baseAr})`;
    if (isPron) return `ضَمِيرٌ مُنْفَصِلٌ (${baseAr})`;
    if (isDem) return `اِسْمُ إِشَارَةٍ (${baseAr})`;
    if (isRel) return `اِسْمٌ مَوْصُولٌ (${baseAr})`;
    return baseAr;
  };

  const dict: Record<
    SyntacticRoleKey,
    { halAr: string; roleAr: string; bn: string; en: string; zh: string }
  > = {
    mubtada: {
      halAr: wrapSpecial('مُبْتَدَأٌ'),
      roleAr: isPron || isDem || isRel ? `${wrapSpecial('مُبْتَدَأٌ')} فِي مَحَلِّ رَفْعٍ` : 'مُبْتَدَأٌ مَرْفُوعٌ',
      bn: 'মুবতাদা (বাক্যের উদ্দেশ্য / কর্তাপদ)',
      en: 'Mubtada (Nominal Subject)',
      zh: '起语 / 名词句主语（Mubtada）',
    },
    mubtada_muakhkhar: {
      halAr: wrapSpecial('مُبْتَدَأٌ مُؤَخَّرٌ'),
      roleAr: 'مُبْتَدَأٌ مُؤَخَّرٌ مَرْفُوعٌ',
      bn: 'মুবতাদা মুআখখার (বিলম্বিত উদ্দেশ্য)',
      en: 'Delayed Subject (Mubtada Mu’akhkhar)',
      zh: '后置起语（Mubtada Mu’akhkhar）',
    },
    khabar: {
      halAr: wrapSpecial('خَبَرٌ'),
      roleAr: isPron || isDem || isRel ? `${wrapSpecial('خَبَرٌ')} فِي مَحَلِّ رَفْعٍ` : 'خَبَرٌ مَرْفُوعٌ',
      bn: 'খবর (বিধেয়)',
      en: 'Khabar (Predicate)',
      zh: '谓语 / 述语（Khabar）',
    },
    ism_inna: {
      halAr: wrapSpecial('اسْمُ إِنَّ'),
      roleAr: 'اسْمُ إِنَّ مَنْصُوبٌ',
      bn: 'ইসমু ইন্না (ইন্নার বিশেষ্য)',
      en: 'Subject of Inna (Ism Inna)',
      zh: 'إِنَّ 的名词（Ism Inna）',
    },
    ism_inna_muakhkhar: {
      halAr: wrapSpecial('اسْمُ إِنَّ مُؤَخَّرٌ'),
      roleAr: 'اسْمُ إِنَّ مُؤَخَّرٌ مَنْصُوبٌ',
      bn: 'ইসমু ইন্না মুআখখার (বিলম্বিত ইসমু ইন্না)',
      en: 'Delayed Subject of Inna',
      zh: '后置的 إِنَّ 名词',
    },
    khabar_inna: {
      halAr: wrapSpecial('خَبَرُ إِنَّ'),
      roleAr: 'خَبَرُ إِنَّ مَرْفُوعٌ',
      bn: 'খবরু ইন্না (ইন্নার বিধেয়)',
      en: 'Predicate of Inna (Khabar Inna)',
      zh: 'إِنَّ 的谓语（Khabar Inna）',
    },
    ism_kaan: {
      halAr: wrapSpecial('اسْمُ كَانَ'),
      roleAr: 'اسْمُ كَانَ مَرْفُوعٌ',
      bn: 'ইসমু কানা (কানার বিশেষ্য)',
      en: 'Subject of Kana (Ism Kana)',
      zh: 'كَانَ 的名词（Ism Kana）',
    },
    khabar_kaan: {
      halAr: wrapSpecial('خَبَرُ كَانَ'),
      roleAr: 'خَبَرُ كَانَ مَنْصُوبٌ',
      bn: 'খবরু কানা (কানার বিধেয়)',
      en: 'Predicate of Kana (Khabar Kana)',
      zh: 'كَانَ 的谓语（Khabar Kana）',
    },
    fail: {
      halAr: wrapSpecial('فَاعِلٌ'),
      roleAr: 'فَاعِلٌ مَرْفُوعٌ',
      bn: "ফা'ইল (ক্রিয়ার কর্তা)",
      en: "Subject / Doer (Fa'il)",
      zh: "施事主语（Fa'il）",
    },
    naib_fail: {
      halAr: wrapSpecial('نَائِبُ فَاعِلٍ'),
      roleAr: 'نَائِبُ فَاعِلٍ مَرْفُوعٌ',
      bn: "নায়েবে ফা'ইল (কর্মকর্তা)",
      en: "Deputy Subject (Na'ib Fa'il)",
      zh: "代主语（Na'ib Fa'il）",
    },
    maful_bihi: {
      halAr: wrapSpecial('مَفْعُولٌ بِهِ'),
      roleAr: isPron ? 'ضَمِيرٌ مُنْفَصِلٌ فِي مَحَلِّ نَصْبٍ مَفْعُولٌ بِهِ' : 'مَفْعُولٌ بِهِ مَنْصُوبٌ',
      bn: "মাফ'উল বিহি (ক্রিয়ার কর্ম)",
      en: "Direct Object (Maf'ul Bihi)",
      zh: "直接宾语（Maf'ul Bihi）",
    },
    maful_mutlaq: {
      halAr: 'مَفْعُولٌ مُطْلَقٌ',
      roleAr: 'مَفْعُولٌ مُطْلَقٌ مَنْصُوبٌ',
      bn: "মাফ'উল মুতলাক (ক্রিয়াজাত জোরালো কর্ম)",
      en: "Cognate Accusative (Maf'ul Mutlaq)",
      zh: "同源宾语（Maf'ul Mutlaq）",
    },
    hal: {
      halAr: 'حَالٌ',
      roleAr: 'حَالٌ مَنْصُوبٌ',
      bn: 'হাল (অবস্থাবাচক পদ)',
      en: 'Circumstantial Adverb (Hal)',
      zh: '状语（Hal）',
    },
    munada: {
      halAr: 'مُنَادًى',
      roleAr: 'مُنَادًى',
      bn: 'মুনাদা (সম্বোধিত পদ)',
      en: 'Vocative Noun (Munada)',
      zh: '呼格名词（Munada）',
    },
    nact: {
      halAr: 'نَعْتٌ (صِفَةٌ)',
      roleAr: 'نَعْتٌ (صِفَةٌ)',
      bn: "না'ত / সিফাত (বিশেষণ)",
      en: "Adjective (Na't / Sifah)",
      zh: "定语形容词（Na't）",
    },
    matuf: {
      halAr: 'مَعْطُوفٌ',
      roleAr: 'مَعْطُوفٌ',
      bn: "মা'তুফ (সংযোজিত পদ)",
      en: "Conjoined Element (Ma'tuf)",
      zh: "并列连接词（Ma'tuf）",
    },
    badal: {
      halAr: wrapSpecial('بَدَلٌ'),
      roleAr:
        isPron || isDem || isRel
          ? `${wrapSpecial('بَدَلٌ')} ${isGen ? 'فِي مَحَلِّ جَرٍّ' : isAcc ? 'فِي مَحَلِّ نَصْبٍ' : 'فِي مَحَلِّ رَفْعٍ'}`
          : `بَدَلٌ ${isGen ? 'مَجْرُورٌ' : isAcc ? 'مَنْصُوبٌ' : 'مَرْفُوعٌ'}`,
      bn: 'বদল (প্রতিস্থাপিত / স্পষ্টীকরণমূলক পদ)',
      en: 'Appositive / Substitute (Badal)',
      zh: '同位替代语（Badal）',
    },
    badal_or_khabar: {
      halAr: 'بَدَلٌ أَوْ خَبَرٌ',
      roleAr: 'بَدَلٌ أَوْ خَبَرٌ مَرْفُوعٌ',
      bn: 'বদল অথবা খবর (ইসমুল ইশারার পর আলিফ-লাম যুক্ত বিশেষ্য)',
      en: 'Badal or Khabar (Definite Noun after Demonstrative)',
      zh: '同位替代语或谓语（Badal / Khabar）',
    },
    mudaf_ilayhi: {
      halAr: isAllah ? 'لَفْظُ الْجَلَالَةِ (مُضَافٌ إِلَيْهِ)' : 'مُضَافٌ إِلَيْهِ',
      roleAr: 'مُضَافٌ إِلَيْهِ مَجْرُورٌ',
      bn: 'মুদাফ ইলাইহি (সম্বন্ধ পদ)',
      en: 'Possessive / Genitive Construct (Mudaf Ilayhi)',
      zh: '正偏组合后词（Mudaf Ilayhi）',
    },
    ism_majrur: {
      halAr: wrapSpecial('اِسْمٌ مَجْرُورٌ'),
      roleAr: 'اِسْمٌ مَجْرُورٌ',
      bn: 'ইসম মাজরুর (অব্যয়শাসিত বিশেষ্য)',
      en: 'Prepositional Object (Ism Majrur)',
      zh: '介词宾语（Ism Majrur）',
    },
    zarf: {
      halAr: isAcc ? 'ظَرْفٌ مَنْصُوبٌ' : 'ظَرْفٌ',
      roleAr: isAcc ? 'ظَرْفٌ مَنْصُوبٌ' : 'ظَرْفٌ',
      bn: 'যরফ (কাল বা স্থানবাচক পদ)',
      en: 'Adverb of Time/Place (Zarf)',
      zh: '时空状语（Zarf）',
    },
  };

  const entry = dict[key];
  const halAr = isMudaf
    ? key === 'ism_majrur'
      ? 'مُضَافٌ'
      : `${entry.halAr}، مُضَافٌ`
    : entry.halAr;
  const roleAr = isMudaf ? `${entry.roleAr} وَهُوَ مُضَافٌ` : entry.roleAr;
  return {
    key,
    halAr,
    roleAr,
    isMudaf,
    roleLocalized:
      lang === 'en'
        ? entry.en
        : lang === 'ar'
          ? roleAr
          : lang === 'zh'
            ? entry.zh
            : entry.bn,
  };
}

function resolveCrossAyahBadalRole(
  ayahWords: MorphSegment[][],
  prevAyahWords: MorphSegment[][] | undefined,
  alignedIdx: number,
  lang: TafsirLanguage = 'bn'
): ResolvedSyntacticRole | undefined {
  if (
    !prevAyahWords ||
    prevAyahWords.length === 0 ||
    alignedIdx !== 0 ||
    ayahWords.length === 0
  ) {
    return undefined;
  }

  const parseSegs = (segs: MorphSegment[]) =>
    segs.map(([rawForm, pos, featStr]) => {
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

  const currParsed = parseSegs(ayahWords[0] ?? []);
  const currMain =
    currParsed.find((s) => !s.isPref && !s.isSuff) ??
    currParsed.find((s) => s.pos === 'N');
  if (!currMain || currMain.pos !== 'N') return undefined;

  const currFeats = currMain.feats;
  const currSpec = getSpecificPosFromFeatures(currMain.pos, currFeats);
  if (
    currSpec === 'ADJ' ||
    currSpec === 'PRON' ||
    currSpec === 'DEM' ||
    currSpec === 'REL' ||
    currSpec === 'T' ||
    currSpec === 'LOC' ||
    currFeats.includes('ADJ') ||
    currFeats.includes('INDEF')
  ) {
    return undefined;
  }

  const hasBlockingPref = currParsed.some(
    (s) =>
      s.isPref &&
      (s.feats.includes('CONJ') ||
        s.feats.includes('P') ||
        s.feats.includes('PRP') ||
        s.feats.includes('REM') ||
        s.feats.includes('VOC') ||
        s.feats.includes('DET') ||
        s.pos === 'DET')
  );
  if (hasBlockingPref) return undefined;

  const isNom = currFeats.includes('NOM');
  const isAcc = currFeats.includes('ACC');
  const isGen = currFeats.includes('GEN');
  if ((isNom ? 1 : 0) + (isAcc ? 1 : 0) + (isGen ? 1 : 0) !== 1) return undefined;
  const targetCase: 'NOM' | 'ACC' | 'GEN' = isNom ? 'NOM' : isAcc ? 'ACC' : 'GEN';

  const currHasTanween = /[\u064B\u064C\u064D]/.test(currMain.form);
  if (currHasTanween) return undefined;

  const currHasPronSuff = currParsed.some(
    (s) => s.isSuff && (s.pos === 'PRON' || s.feats.includes('PRON'))
  );
  const nextSegs = ayahWords[1] ?? [];
  const nextMeta = nextSegs.length ? getWordMainMeta(nextSegs) : null;
  const nextHasBlockingPref = nextSegs.some(([, , featStr]) => {
    const fs = featStr ? featStr.split('|') : [];
    return (
      fs.includes('PREF') &&
      (fs.includes('CONJ') ||
        fs.includes('P') ||
        fs.includes('PRP') ||
        fs.includes('REM'))
    );
  });
  const nextHasDet = nextSegs.some(([, , featStr]) =>
    (featStr ? featStr.split('|') : []).includes('DET')
  );
  const isMudafByNext = Boolean(
    !currFeats.includes('PN') &&
      nextMeta &&
      !nextHasBlockingPref &&
      !(
        nextMeta.feats.includes('ADJ') &&
        !nextHasDet &&
        !nextMeta.feats.includes('PN')
      ) &&
      ((nextMeta.feats.includes('GEN') &&
        !nextMeta.feats.includes('NOM') &&
        !nextMeta.feats.includes('ACC')) ||
        ((nextMeta.feats.includes('PRON') ||
          nextMeta.feats.includes('DEM') ||
          nextMeta.feats.includes('REL')) &&
          !nextMeta.feats.includes('NOM') &&
          !nextMeta.feats.includes('ACC') &&
          !nextMeta.feats.includes('GEN')))
  );
  const isMudaf = currHasPronSuff || isMudafByNext;
  if (!isMudaf) return undefined;

  const currLemRaw = currFeats.find((f) => f.startsWith('LEM:'))?.slice(4) ?? '';
  const currLemBare = normalizeBareArabic(stripQpcDotGlyphs(currLemRaw));
  const currRoot = stripQpcDotGlyphs(
    currFeats.find((f) => f.startsWith('ROOT:'))?.slice(5) ?? ''
  );
  const currBareKey = normalizeBareArabic(currMain.form).replace(/ا/g, '');
  if (!currLemBare && !currRoot) return undefined;

  const hasMatchingAntecedent = prevAyahWords.some((wordSegs) => {
    const parsed = parseSegs(wordSegs);
    const main =
      parsed.find((s) => !s.isPref && !s.isSuff) ??
      parsed.find((s) => s.pos === 'N');
    if (!main || main.pos !== 'N') return false;
    if (!main.feats.includes(targetCase)) return false;

    const isDefinite =
      parsed.some((s) => s.isPref && (s.feats.includes('DET') || s.pos === 'DET')) ||
      main.feats.includes('PN') ||
      parsed.some((s) => s.isSuff && (s.pos === 'PRON' || s.feats.includes('PRON')));
    if (!isDefinite) return false;

    const prevLemRaw = main.feats.find((f) => f.startsWith('LEM:'))?.slice(4) ?? '';
    const prevLemBare = normalizeBareArabic(stripQpcDotGlyphs(prevLemRaw));
    if (currLemBare && prevLemBare && currLemBare === prevLemBare) return true;

    const prevRoot = stripQpcDotGlyphs(
      main.feats.find((f) => f.startsWith('ROOT:'))?.slice(5) ?? ''
    );
    const prevBareKey = normalizeBareArabic(main.form).replace(/ا/g, '');
    return Boolean(
      currRoot &&
        prevRoot &&
        currRoot === prevRoot &&
        currBareKey.length >= 2 &&
        currBareKey === prevBareKey
    );
  });

  if (!hasMatchingAntecedent) return undefined;

  return getSyntacticRoleDisplay('badal', lang, {
    isAllah: currSpec === 'PN' && currLemBare === 'الله',
    isAcc,
    isGen,
    isMudaf,
  });
}

function resolveClauseSyntacticRole(
  ayahWords: MorphSegment[][],
  target: ArabicWordTarget,
  alignedIdx: number,
  lang: TafsirLanguage = 'bn'
): ResolvedSyntacticRole | undefined {
  if (ayahWords.length === 0 || alignedIdx < 0 || alignedIdx >= ayahWords.length) {
    return undefined;
  }

  let { clauseStart, clauseEnd } = findAyahClauseBounds(
    ayahWords,
    target.fullAyahText,
    alignedIdx
  );

  // If clauseStart stopped at a verb right after REL (e.g. كَفَرُوا in إِنَّ الَّذِينَ كَفَرُوا سَوَاءٌ),
  // include the preceding REL (+ إِنَّ/أَنَّ if present) so خَبَرُ إِنَّ is resolved accurately.
  if (clauseStart >= 2) {
    const prevM = getWordMainMeta(ayahWords[clauseStart - 1]);
    const prev2M = getWordMainMeta(ayahWords[clauseStart - 2]);
    const prev2IsInna =
      (prev2M.pos === 'P' && prev2M.feats.includes('ACC')) ||
      prev2M.feats.includes('FAM:إِنّ');
    if ((prevM.pos === 'REL' || prevM.feats.includes('REL')) && prev2IsInna) {
      clauseStart -= 2;
    }
  }

  interface RichWord {
    idx: number;
    pos: string;
    feats: string[];
    specPos: string;
    rootTag: string;
    lemBare: string;
    bareForm: string;
    pgnTag?: string;
    hasDetPref: boolean;
    hasPrepPref: boolean;
    hasVocPref: boolean;
    hasConjPref: boolean;
    hasPronSuff: boolean;
    hasVerbSubjSuff: boolean;
    hasVerbObjSuff: boolean;
    isVerb: boolean;
    isPassive: boolean;
    isInnaSister: boolean;
    hasPrevKaffah: boolean;
    isKaanSister: boolean;
    isVocParticle: boolean;
    isPrepStandalone: boolean;
    isConjStandalone: boolean;
    isStandaloneParticle: boolean;
    isZarf: boolean;
    isNom: boolean;
    isAcc: boolean;
    isGen: boolean;
    isDefinite: boolean;
    isPron: boolean;
    isDem: boolean;
    isRel: boolean;
    isAllah: boolean;
    canTakeMudafIlayhi: boolean;
  }

  const words: RichWord[] = [];
  for (let i = clauseStart; i <= clauseEnd; i++) {
    const segs = ayahWords[i] ?? [];
    const parsed = segs.map(([rawForm, pos, featStr]) => {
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
    const main =
      parsed.find((s) => !s.isPref && !s.isSuff) ??
      parsed.find((s) => s.pos === 'V' || s.pos === 'N') ??
      parsed[parsed.length - 1];
    const pos = main?.pos ?? 'N';
    const feats = main?.feats ?? [];
    const specPos = getSpecificPosFromFeatures(pos, feats);
    const rootTag = stripQpcDotGlyphs(
      feats.find((f) => f.startsWith('ROOT:'))?.slice(5) ?? ''
    );
    const lemTag = stripQpcDotGlyphs(
      feats.find((f) => f.startsWith('LEM:'))?.slice(4) ?? ''
    );
    const lemBare = normalizeBareArabic(lemTag);
    const bareForm = normalizeBareArabic(main?.form ?? '');
    const pgnTag = feats.find((f) => PGN_AR[f]);
    const isVerb = pos === 'V';
    const isPassive = feats.includes('PASS');
    const isInnaSister =
      (pos === 'P' && feats.includes('ACC')) || feats.includes('FAM:إِنّ');
    const hasPrevKaffah = parsed.some((s) => s.feats.includes('PREV'));
    const isKaanSister =
      isVerb && feats.some((f) => f === 'FAM:كَان' || f === 'FAM:كَاد');
    const hasDetPref = parsed.some(
      (s) => s.isPref && (s.feats.includes('DET') || s.pos === 'DET')
    );
    const hasPrepPref = parsed.some(
      (s) =>
        s.isPref &&
        !s.feats.includes('DET') &&
        !s.feats.includes('CONJ') &&
        !s.feats.includes('REM') &&
        !s.feats.includes('RSLT') &&
        !s.feats.includes('EMPH') &&
        !s.feats.includes('FUT') &&
        !s.feats.includes('INTG') &&
        !s.feats.includes('VOC') &&
        !s.feats.includes('NEG') &&
        (s.feats.includes('P') || (!isVerb && s.feats.includes('PRP')))
    );
    const hasVocPref = parsed.some(
      (s) => s.isPref && (s.feats.includes('VOC') || s.pos === 'VOC')
    );
    const hasConjPref = parsed.some(
      (s) => s.isPref && s.feats.includes('CONJ')
    );
    const hasPronSuff = parsed.some(
      (s) => s.isSuff && (s.feats.includes('PRON') || s.pos === 'PRON')
    );

    let hasVerbSubjSuff = false;
    let hasVerbObjSuff = false;
    if (isVerb) {
      for (const s of parsed) {
        if (!s.isSuff) continue;
        const d = describeSuffixDetailed(
          s.form,
          s.feats,
          'V',
          isPassive,
          false,
          feats.includes('PERF'),
          pgnTag,
          lang
        );
        if (d.isSubjectPronoun) hasVerbSubjSuff = true;
        else if (s.feats.includes('PRON') || s.pos === 'PRON') hasVerbObjSuff = true;
      }
    }

    const isVocParticle =
      pos === 'P' && (specPos === 'VOC' || feats.includes('VOC'));
    const isConjStandalone =
      pos === 'P' && (specPos === 'CONJ' || feats.includes('CONJ'));
    const isPrepStandalone =
      pos === 'P' &&
      !isInnaSister &&
      !isVocParticle &&
      !isConjStandalone &&
      (specPos === 'P' || feats.includes('P')) &&
      !feats.includes('NEG') &&
      !feats.includes('INTG') &&
      !feats.includes('COND') &&
      !feats.includes('SUB') &&
      !feats.includes('REM') &&
      !feats.includes('CERT');

    const isZarf = specPos === 'T' || specPos === 'LOC';
    const isPron = specPos === 'PRON' || feats.includes('PRON');
    const isDem = specPos === 'DEM';
    const isRel = specPos === 'REL';
    const isParticle = pos === 'P';
    const isStandaloneParticle =
      isParticle ||
      (!isVerb &&
        !isZarf &&
        !isPron &&
        !isDem &&
        !isRel &&
        (specPos === 'NEG' ||
          specPos === 'INTG' ||
          specPos === 'COND' ||
          specPos === 'SUB' ||
          specPos === 'VOC' ||
          specPos === 'CERT' ||
          specPos === 'RET' ||
          specPos === 'EXL' ||
          specPos === 'EXP'));

    const isNom = !isParticle && !isVerb && feats.includes('NOM');
    const isAcc =
      !isParticle &&
      !isVerb &&
      (feats.includes('ACC') || (isPron && bareForm.startsWith('ايا')));
    const isGen = !isParticle && !isVerb && feats.includes('GEN');
    const isAllah = specPos === 'PN' && lemBare === 'الله';
    const isDefinite =
      hasDetPref ||
      hasPronSuff ||
      specPos === 'PN' ||
      isPron ||
      isRel ||
      isDem;

    const hasTanweenOnStem = /[\u064B\u064C\u064D]/.test(main?.form ?? '');
    const canTakeMudafIlayhi =
      !isVerb &&
      !isStandaloneParticle &&
      !hasTanweenOnStem &&
      !feats.includes('INDEF') &&
      ((pos === 'N' && !isDefinite) || isZarf);

    words.push({
      idx: i,
      pos,
      feats,
      specPos,
      rootTag,
      lemBare,
      bareForm,
      pgnTag,
      hasDetPref,
      hasPrepPref,
      hasVocPref,
      hasConjPref,
      hasPronSuff,
      hasVerbSubjSuff,
      hasVerbObjSuff,
      isVerb,
      isPassive,
      isInnaSister,
      hasPrevKaffah,
      isKaanSister,
      isVocParticle,
      isPrepStandalone,
      isConjStandalone,
      isStandaloneParticle,
      isZarf,
      isNom,
      isAcc,
      isGen,
      isDefinite,
      isPron,
      isDem,
      isRel,
      isAllah,
      canTakeMudafIlayhi,
    });
  }

  let activeInna = false;
  let isLaNafiya = false;
  let shibhuJumlaAfterInna = false;
  let foundIsmInna = false;
  let foundKhabarInna = false;
  let activeKaan = false;
  let kaanHasSubj = false;
  let foundKhabarKaan = false;
  let activeVerb: RichWord | null = null;
  let verbHasSubj = false;
  let verbHasObj = false;
  let foundMubtada = false;
  let foundKhabar = false;
  let openedWithShibhuJumla = false;
  let insideRelClause = false;
  let lastWasRel = false;
  let lastContentCase: 'NOM' | 'ACC' | 'GEN' | null = null;
  let lastContentDefinite: boolean | null = null;
  let lastWasVocParticle = false;
  let lastWasPrepStandalone = false;
  let lastWasConjStandalone = false;
  let lastCanTakeMudafIlayhi = false;

  const resetClauseState = () => {
    activeInna = false;
    isLaNafiya = false;
    shibhuJumlaAfterInna = false;
    foundIsmInna = false;
    foundKhabarInna = false;
    activeKaan = false;
    kaanHasSubj = false;
    foundKhabarKaan = false;
    activeVerb = null;
    verbHasSubj = false;
    verbHasObj = false;
    foundMubtada = false;
    foundKhabar = false;
    openedWithShibhuJumla = false;
    insideRelClause = false;
    lastWasRel = false;
    lastContentCase = null;
    lastContentDefinite = null;
    lastWasVocParticle = false;
    lastWasPrepStandalone = false;
    lastWasConjStandalone = false;
    lastCanTakeMudafIlayhi = false;
  };

  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    const w = words[wIdx];

    if (w.isStandaloneParticle) {
      if (w.isInnaSister) {
        if (!w.hasPrevKaffah) {
          resetClauseState();
          activeInna = true;
          isLaNafiya = w.feats.includes('NEG');
          if (w.hasPronSuff) {
            foundIsmInna = true;
          }
        }
      } else {
        lastWasVocParticle = w.isVocParticle;
        lastWasPrepStandalone = w.isPrepStandalone;
        lastWasConjStandalone = w.isConjStandalone;
        if (w.isPrepStandalone) {
          if (activeInna && isLaNafiya && foundIsmInna) {
            // Shibhu jumla (e.g. فِيهِ in لَا رَيْبَ فِيهِ) completes La's predicate
            activeInna = false;
            isLaNafiya = false;
          } else if (activeInna && !foundIsmInna) {
            shibhuJumlaAfterInna = true;
          } else if (!foundMubtada && !activeVerb && !activeKaan && !activeInna) {
            openedWithShibhuJumla = true;
          }
        }
      }
      lastCanTakeMudafIlayhi = false;
      continue;
    }

    // Handle embedded nominal clause inside reported speech after قَالَ / قُلْ / يَقُولُ
    if (
      activeVerb &&
      activeVerb.rootTag === 'قول' &&
      (w.isPron || w.isDem) &&
      !w.hasPrepPref &&
      !lastWasPrepStandalone
    ) {
      resetClauseState();
    }

    // Handle conjunctive nominal opener (e.g. وَاللَّهُ عَلِيمٌ) after a completed clause
    if (
      !w.isVerb &&
      w.hasConjPref &&
      w.isNom &&
      (activeVerb || foundKhabar || foundKhabarInna || foundKhabarKaan)
    ) {
      const nextW = words[wIdx + 1];
      if (
        nextW &&
        (nextW.isVerb ||
          (nextW.isNom && !nextW.isDefinite) ||
          nextW.isPrepStandalone ||
          nextW.hasPrepPref)
      ) {
        resetClauseState();
      }
    }

    if (w.isVerb) {
      if (lastWasRel || (activeInna && foundIsmInna && !foundKhabarInna)) {
        insideRelClause = true;
      }
      if (w.isKaanSister) {
        activeKaan = true;
        kaanHasSubj =
          w.hasVerbSubjSuff ||
          Boolean(w.pgnTag && w.pgnTag !== '3MS' && w.pgnTag !== '3FS');
        foundKhabarKaan = false;
        activeVerb = null;
      } else {
        activeVerb = w;
        verbHasSubj =
          w.hasVerbSubjSuff ||
          Boolean(w.pgnTag && w.pgnTag !== '3MS' && w.pgnTag !== '3FS');
        verbHasObj = w.hasVerbObjSuff;
        activeKaan = false;
      }
      lastWasVocParticle = false;
      lastWasPrepStandalone = false;
      lastWasConjStandalone = false;
      lastCanTakeMudafIlayhi = false;
      lastWasRel = false;
      lastContentCase = null;
      lastContentDefinite = null;
      continue;
    }

    if (w.hasPrepPref) {
      if (activeInna && isLaNafiya && foundIsmInna) {
        activeInna = false;
        isLaNafiya = false;
      } else if (activeInna && !foundIsmInna) {
        shibhuJumlaAfterInna = true;
      } else if (!foundMubtada && !activeVerb && !activeKaan && !activeInna) {
        openedWithShibhuJumla = true;
      }
    }

    const hasUpcomingVerbBeforeNewClause = words
      .slice(wIdx + 1)
      .some((u) => u.isVerb && !u.isKaanSister);

    let roleKey: SyntacticRoleKey | undefined;

    if (w.hasVocPref || lastWasVocParticle) {
      roleKey = 'munada';
    } else if (w.isGen && (w.hasPrepPref || lastWasPrepStandalone)) {
      roleKey = 'ism_majrur';
    } else if (
      (w.isPron || w.isDem || w.isRel) &&
      (w.hasPrepPref || lastWasPrepStandalone)
    ) {
      roleKey = 'ism_majrur';
    } else if (
      (w.isGen || w.isPron || w.isDem || w.isRel) &&
      lastCanTakeMudafIlayhi &&
      !w.hasConjPref &&
      !lastWasConjStandalone &&
      !w.hasPrepPref &&
      !lastWasPrepStandalone &&
      !w.isNom &&
      !w.isAcc
    ) {
      roleKey = 'mudaf_ilayhi';
    } else if (w.isGen && lastCanTakeMudafIlayhi && !w.hasConjPref && !lastWasConjStandalone) {
      roleKey = 'mudaf_ilayhi';
    } else if (w.isZarf) {
      roleKey = 'zarf';
    } else if (activeInna) {
      if (
        !foundIsmInna &&
        (w.isAcc || w.isRel || w.isDem || (w.isPron && !w.hasPrepPref)) &&
        !w.hasConjPref &&
        !lastWasConjStandalone
      ) {
        roleKey = shibhuJumlaAfterInna ? 'ism_inna_muakhkhar' : 'ism_inna';
        foundIsmInna = true;
      } else if (
        foundIsmInna &&
        w.isAcc &&
        lastContentCase === 'ACC' &&
        w.specPos === 'ADJ' &&
        w.isDefinite === lastContentDefinite
      ) {
        roleKey = 'nact';
      } else if (
        foundIsmInna &&
        w.isAcc &&
        (w.hasConjPref || lastWasConjStandalone) &&
        lastContentCase === 'ACC'
      ) {
        roleKey = 'matuf';
      } else if (
        foundIsmInna &&
        !foundKhabarInna &&
        w.isNom &&
        !w.hasPrepPref &&
        !lastWasPrepStandalone
      ) {
        roleKey = 'khabar_inna';
        foundKhabarInna = true;
        insideRelClause = false;
      } else if (
        foundKhabarInna &&
        w.isNom &&
        w.specPos === 'ADJ' &&
        lastContentCase === 'NOM' &&
        w.isDefinite === lastContentDefinite
      ) {
        roleKey = 'nact';
      } else if (
        foundKhabarInna &&
        w.isNom &&
        (w.hasConjPref || lastWasConjStandalone) &&
        lastContentCase === 'NOM'
      ) {
        roleKey = 'matuf';
      } else if (insideRelClause && w.isAcc) {
        roleKey = 'maful_bihi';
      }
    } else if (activeKaan) {
      if (!kaanHasSubj && w.isNom && !w.hasPrepPref && !lastWasPrepStandalone) {
        roleKey = 'ism_kaan';
        kaanHasSubj = true;
      } else if (
        kaanHasSubj &&
        w.isNom &&
        w.specPos === 'ADJ' &&
        lastContentCase === 'NOM' &&
        w.isDefinite === lastContentDefinite
      ) {
        roleKey = 'nact';
      } else if (kaanHasSubj && w.isNom && (w.hasConjPref || lastWasConjStandalone) && lastContentCase === 'NOM') {
        roleKey = 'matuf';
      } else if (!foundKhabarKaan && w.isAcc) {
        roleKey = 'khabar_kaan';
        foundKhabarKaan = true;
      } else if (
        foundKhabarKaan &&
        w.isAcc &&
        w.specPos === 'ADJ' &&
        lastContentCase === 'ACC' &&
        w.isDefinite === lastContentDefinite
      ) {
        roleKey = 'nact';
      } else if (
        foundKhabarKaan &&
        w.isAcc &&
        (w.hasConjPref || lastWasConjStandalone) &&
        lastContentCase === 'ACC'
      ) {
        roleKey = 'matuf';
      }
    } else if (activeVerb !== null) {
      if (w.isNom) {
        if (!verbHasSubj && !w.hasPrepPref && !lastWasPrepStandalone) {
          roleKey = activeVerb.isPassive ? 'naib_fail' : 'fail';
          verbHasSubj = true;
        } else if (
          w.specPos === 'ADJ' &&
          lastContentCase === 'NOM' &&
          w.isDefinite === lastContentDefinite
        ) {
          roleKey = 'nact';
        } else if ((w.hasConjPref || lastWasConjStandalone) && lastContentCase === 'NOM') {
          roleKey = 'matuf';
        }
      } else if (w.isAcc) {
        if (
          w.feats.includes('VN') &&
          activeVerb.rootTag &&
          w.rootTag === activeVerb.rootTag
        ) {
          roleKey = 'maful_mutlaq';
        } else if (
          (w.specPos === 'ADJ' || w.feats.includes('ADJ')) &&
          lastContentCase === 'ACC' &&
          w.isDefinite === lastContentDefinite
        ) {
          roleKey = 'nact';
        } else if ((w.hasConjPref || lastWasConjStandalone) && lastContentCase === 'ACC') {
          roleKey = 'matuf';
        } else if (
          !w.isDefinite &&
          (w.specPos === 'ADJ' ||
            w.feats.includes('ACT_PCPL') ||
            w.feats.includes('PASS_PCPL')) &&
          (verbHasObj || activeVerb.isPassive)
        ) {
          roleKey = 'hal';
        } else {
          roleKey = 'maful_bihi';
          verbHasObj = true;
        }
      }
    } else {
      // Nominal clause (Jumla Ismiyyah) or pre-verb element
      if (w.isAcc && hasUpcomingVerbBeforeNewClause) {
        roleKey = 'maful_bihi';
      } else if (!foundMubtada) {
        if (openedWithShibhuJumla && w.isNom && !hasUpcomingVerbBeforeNewClause) {
          roleKey = 'mubtada_muakhkhar';
          foundMubtada = true;
        } else if (
          (w.isNom ||
            (w.isPron && !w.bareForm.startsWith('ايا')) ||
            w.isDem ||
            w.isRel) &&
          !w.hasPrepPref &&
          !lastWasPrepStandalone
        ) {
          roleKey = 'mubtada';
          foundMubtada = true;
        }
      } else if (w.isNom) {
        if (
          (w.specPos === 'ADJ' || w.feats.includes('ADJ')) &&
          lastContentCase === 'NOM' &&
          w.isDefinite === lastContentDefinite
        ) {
          roleKey = 'nact';
        } else if (
          (w.hasConjPref || lastWasConjStandalone) &&
          lastContentCase === 'NOM' &&
          foundKhabar
        ) {
          roleKey = 'matuf';
        } else if (!foundKhabar) {
          const prevW = words[wIdx - 1];
          if (prevW?.isDem && w.hasDetPref && w.pos === 'N' && w.specPos !== 'ADJ') {
            roleKey = 'badal_or_khabar';
          } else {
            roleKey = 'khabar';
          }
          foundKhabar = true;
        } else if (w.specPos === 'ADJ' || w.feats.includes('ADJ') || !w.isDefinite) {
          roleKey = 'khabar';
        }
      }
    }

    if (!roleKey && w.isGen) {
      if (
        (w.specPos === 'ADJ' || w.feats.includes('ADJ')) &&
        lastContentCase === 'GEN' &&
        w.isDefinite === lastContentDefinite
      ) {
        roleKey = 'nact';
      } else if ((w.hasConjPref || lastWasConjStandalone) && lastContentCase === 'GEN') {
        roleKey = 'matuf';
      } else if (w.hasPrepPref || lastWasPrepStandalone) {
        roleKey = 'ism_majrur';
      }
    }

    if (
      !roleKey &&
      w.isAcc &&
      (w.specPos === 'ADJ' || w.feats.includes('ADJ') || w.feats.includes('ACT_PCPL'))
    ) {
      if (lastContentCase === 'ACC' && w.isDefinite === lastContentDefinite) {
        roleKey = 'nact';
      }
    }

    if (w.idx === alignedIdx) {
      if (!roleKey) return undefined;
      const nextW = words[wIdx + 1];
      const stemForm = stripQpcDotGlyphs(
        (ayahWords[w.idx] ?? []).find(([, , featStr]) => {
          const fs = featStr ? featStr.split('|') : [];
          return !fs.includes('PREF') && !fs.includes('SUFF');
        })?.[0] ?? ''
      );
      const hasTanweenOnW = /[\u064B\u064C\u064D]/.test(stemForm);
      const isMudafByNext = Boolean(
        w.canTakeMudafIlayhi &&
          !hasTanweenOnW &&
          nextW &&
          !nextW.hasConjPref &&
          !nextW.hasPrepPref &&
          !(nextW.specPos === 'ADJ' && !nextW.isDefinite) &&
          ((nextW.isGen && !nextW.isNom && !nextW.isAcc) ||
            ((nextW.isPron || nextW.isDem || nextW.isRel) &&
              !nextW.isNom &&
              !nextW.isAcc &&
              !nextW.isGen))
      );
      const isMudaf =
        Boolean(w.hasPronSuff && (w.pos === 'N' || w.isZarf)) || isMudafByNext;
      return getSyntacticRoleDisplay(roleKey, lang, {
        isAllah: w.isAllah,
        isPron: w.isPron,
        isDem: w.isDem,
        isRel: w.isRel,
        isAcc: w.isAcc,
        isMudaf,
      });
    }

    lastWasVocParticle = false;
    lastWasPrepStandalone = false;
    lastWasConjStandalone = false;
    lastWasRel = w.isRel;
    lastCanTakeMudafIlayhi = w.canTakeMudafIlayhi;
    lastContentCase = w.isNom ? 'NOM' : w.isAcc ? 'ACC' : w.isGen ? 'GEN' : null;
    lastContentDefinite = w.isDefinite;
  }

  return undefined;
}

function detectSentenceClauseInfo(
  ayahWords: MorphSegment[][],
  target: ArabicWordTarget,
  alignedIdx: number,
  lang: TafsirLanguage = 'bn'
): SentenceClauseInfo | undefined {
  if (ayahWords.length === 0) return undefined;

  const rawParts = target.fullAyahText.trim().split(/\s+/).filter(Boolean);
  const allTokens = tokenizeArabicAyah(target.fullAyahText);
  const wordTokens = allTokens.filter((t) => !t.isWaqf);

  const { clauseStart, clauseEnd, metas } = findAyahClauseBounds(
    ayahWords,
    target.fullAyahText,
    alignedIdx
  );
  const isInnaSister = (m: ReturnType<typeof getWordMainMeta>) =>
    (m.pos === 'P' && m.feats.includes('ACC')) || m.feats.includes('FAM:إِنّ');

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
        labelBn:
          lang === 'en'
            ? 'Jumla Ismiyyah (Nominal Clause)'
            : lang === 'ar'
              ? 'جُمْلَةٌ اسْمِيَّةٌ'
              : lang === 'zh'
                ? '名词句（جملة اسمية）'
                : 'জুমলা ইসমিয়া (নামবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn:
          lang === 'en'
            ? 'This clause is introduced by an Inna-type particle (إِنَّ / أَنَّ) followed by a noun, forming a nominal sentence (Jumla Ismiyyah).'
            : lang === 'ar'
              ? 'تَصَدَّرَتْ هذه الجملةُ حرفًا ناسخًا مشبَّهًا بالفعل (من أخوات إنَّ) واسمه، فهي جملةٌ اسميَّةٌ.'
              : lang === 'zh'
                ? '该从句以使名词变为宾格的虚词（如 إِنَّ / أَنَّ）及其名词起首，因此属于名词句。'
                : 'এই অংশটি হার্ফ মুশাব্বাহ বিল-ফে’ল (إِنَّ / أَنَّ — ইন্না/আন্না জাতীয় অব্যয়) ও ইসম (নামপদ) দিয়ে গঠিত হওয়ায় এটি জুমলা ইসমিয়া (নামবাচক বাক্য)।',
      };
    }
    // Stop at core verb, noun, pronoun, demonstrative, relative, or prepositional phrase
    if (m.pos === 'V') {
      const isIncompleteKaan = m.feats.some((f) => f === 'FAM:كَان' || f === 'FAM:كَاد');
      return {
        clauseType: 'filiyyah',
        labelBn: isIncompleteKaan
          ? lang === 'en'
            ? "Jumla Fi'liyyah · Incomplete Verb (Kana)"
            : lang === 'ar'
              ? 'جُمْلَةٌ فِعْلِيَّةٌ (فِعْلٌ نَاقِصٌ)'
              : lang === 'zh'
                ? '动词句 · 残缺动词（كان 及其同类词）'
                : 'জুমলা ফেলিয়া · ফে’লে নাকিস (ক্রিয়াবাচক বাক্য)'
          : lang === 'en'
            ? "Jumla Fi'liyyah (Verbal Clause)"
            : lang === 'ar'
              ? 'جُمْلَةٌ فِعْلِيَّةٌ'
              : lang === 'zh'
                ? '动词句（جملة فعلية）'
                : 'জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ فِعْلِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn: isIncompleteKaan
          ? lang === 'en'
            ? "This clause begins with an incomplete verb (Fi'l Naqis such as Kana and its sisters), making it a verbal clause structure."
            : lang === 'ar'
              ? 'بُدِئت هذه الجملةُ بفعلٍ ناقصٍ (من أخوات كان)، فهي جملةٌ فعليَّةٌ.'
              : lang === 'zh'
                ? '该从句以残缺动词（كان 及其同类词）引导，在传统语法中归类为动词句结构。'
                : 'এই অংশটি ফে’লে নাকিস (অসম্পূর্ণ ক্রিয়া — কানা ও তার সমগোত্রীয়) দিয়ে শুরু হওয়ায় এটি জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য) হিসেবে গণ্য।'
          : lang === 'en'
            ? "This clause opens with a verb (Fi'l), so it is classified as a Jumla Fi'liyyah (verbal sentence)."
            : lang === 'ar'
              ? 'بُدِئت هذه الجملةُ بفعلٍ صريحٍ، ولذلك فهي جملةٌ فعليَّةٌ.'
              : lang === 'zh'
                ? '该从句以显性动词（فِعْل）起首，因此属于动词句。'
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
          labelBn:
            lang === 'en'
              ? "Jumla Fi'liyyah (Verbal Clause)"
              : lang === 'ar'
                ? 'جُمْلَةٌ فِعْلِيَّةٌ'
                : lang === 'zh'
                  ? '动词句（جملة فعلية）'
                  : 'জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)',
          labelAr: 'جُمْلَةٌ فِعْلِيَّةٌ',
          clauseArabic,
          clauseWords,
          reasonBn:
            lang === 'en'
              ? "Although an object pronoun precedes here, the clause is governed by the immediately following verb (Jumla Fi'liyyah)."
              : lang === 'ar'
                ? 'تقدَّم المفعولُ به هنا، وبُنيت الجملةُ على الفعلِ الذي بعده فهي جملةٌ فعليَّةٌ.'
                : lang === 'zh'
                  ? '此处宾语代词前置，但全句语法核心为紧随其后的动词，故仍属动词句。'
                  : 'এখানে মাফ’উল/দমির (কর্ম/সর্বনাম) আগে এলেও মূল বাক্যটি পরবর্তী ফে’ল (ক্রিয়া)-এর ওপর ভিত্তি করে গঠিত জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)।',
        };
      }
      return {
        clauseType: 'ismiyyah',
        labelBn:
          lang === 'en'
            ? 'Jumla Ismiyyah (Nominal Clause)'
            : lang === 'ar'
              ? 'جُمْلَةٌ اسْمِيَّةٌ'
              : lang === 'zh'
                ? '名词句（جملة اسمية）'
                : 'জুমলা ইসমিয়া (নামবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn:
          lang === 'en'
            ? 'This clause starts with a noun or pronoun acting as subject (Mubtada), making it a Jumla Ismiyyah (nominal sentence).'
            : lang === 'ar'
              ? 'بُدِئت هذه الجملةُ باسمٍ أو ضميرٍ في محلِّ رفع مبتدأ، فهي جملةٌ اسميَّةٌ.'
              : lang === 'zh'
                ? '该从句以作起语（主语）的名词或代词起首，因此属于名词句。'
                : 'এই অংশটি ইসম/মুবতাদা (বিশেষ্য বা সর্বনাম) দিয়ে শুরু হয়েছে, তাই এটি জুমলা ইসমিয়া (নামবাচক বাক্য)।',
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
          labelBn:
            lang === 'en'
              ? "Jumla Fi'liyyah (Verbal Clause)"
              : lang === 'ar'
                ? 'جُمْلَةٌ فِعْلِيَّةٌ'
                : lang === 'zh'
                  ? '动词句（جملة فعلية）'
                  : 'জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)',
          labelAr: 'جُمْلَةٌ فِعْلِيَّةٌ',
          clauseArabic,
          clauseWords,
          reasonBn:
            lang === 'en'
              ? "Even with an opening prepositional phrase, the clause revolves around the verb (Jumla Fi'liyyah)."
              : lang === 'ar'
                ? 'مع تقدُّم شبه الجملة (الجار والمجرور)، فإنَّ ركن الإسناد الأصلي هو الفعل، فهي جملةٌ فعليَّةٌ.'
                : lang === 'zh'
                  ? '虽然介词短语位于句首，但该从句的述谓核心是动词，因此属于动词句。'
                  : 'শুরুতে মুতাআল্লিক (অব্যয়যুক্ত পদ) থাকলেও মূল বাক্যটি ফে’ল (ক্রিয়া)-কেন্দ্রিক হওয়ায় এটি জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)।',
        };
      }
      return {
        clauseType: 'ismiyyah',
        labelBn:
          lang === 'en'
            ? 'Jumla Ismiyyah · Shibhu Jumla (Nominal Clause)'
            : lang === 'ar'
              ? 'جُمْلَةٌ اسْمِيَّةٌ (شِبْهُ جُمْلَةٍ)'
              : lang === 'zh'
                ? '名词句 · 准句子（介词短语）'
                : 'জুমলা ইসমিয়া · শিবহু জুমলা (নামবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn:
          lang === 'en'
            ? 'This clause is structured with a prepositional phrase (Shibhu Jumla) and nominal subject, classifying it as Jumla Ismiyyah.'
            : lang === 'ar'
              ? 'تتكوَّن هذه الجملةُ من شبه جملة (جار ومجرور) ومسند إليه اسمي، فهي جملةٌ اسميَّةٌ.'
              : lang === 'zh'
                ? '该从句由准句子（介词短语）与名词性主语构成，因此属于名词句结构。'
                : 'এই অংশটি জার-মাজরুর / শিবহু জুমলা (অব্যয়যুক্ত পদগুচ্ছ) ও ইসম (নামবাচক) কাঠামোতে গঠিত হওয়ায় জুমলা ইসমিয়া শ্রেণিভুক্ত।',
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
        labelBn:
          lang === 'en'
            ? "Jumla Fi'liyyah (Verbal Clause)"
            : lang === 'ar'
              ? 'جُمْلَةٌ فِعْلِيَّةٌ'
              : lang === 'zh'
                ? '动词句（جملة فعلية）'
                : 'জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ فِعْلِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn:
          lang === 'en'
            ? "A verb plays the primary syntactic role in this segment, so it is Jumla Fi'liyyah."
            : lang === 'ar'
              ? 'الفعلُ هو العمودُ الأساسُ في هذا المقطع، ولذلك فهي جملةٌ فعليَّةٌ.'
              : lang === 'zh'
                ? '动词在该语段中起核心句法作用，因此属于动词句。'
                : 'এই অংশে ফে’ল (ক্রিয়াপদ) প্রধান ভূমিকা পালন করছে, তাই এটি জুমলা ফেলিয়া (ক্রিয়াবাচক বাক্য)।',
      }
    : {
        clauseType: 'ismiyyah',
        labelBn:
          lang === 'en'
            ? 'Jumla Ismiyyah (Nominal Clause)'
            : lang === 'ar'
              ? 'جُمْلَةٌ اسْمِيَّةٌ'
              : lang === 'zh'
                ? '名词句（جملة اسمية）'
                : 'জুমলা ইসমিয়া (নামবাচক বাক্য)',
        labelAr: 'جُمْلَةٌ اسْمِيَّةٌ',
        clauseArabic,
        clauseWords,
        reasonBn:
          lang === 'en'
            ? 'This segment is built on a nominal structure (Ism), so it is Jumla Ismiyyah.'
            : lang === 'ar'
              ? 'بُني هذا المقطعُ على بنيةٍ اسميَّةٍ، ولذلك فهو جملةٌ اسميَّةٌ.'
              : lang === 'zh'
                ? '该语段以名词性结构为基础，因此属于名词句。'
                : 'এই অংশটি ইসম (নামবাচক পদ) ভিত্তিক হওয়ায় এটি জুমলা ইসমিয়া (নামবাচক বাক্য)।',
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

const MAZID_DESC: Record<string, { ar: string; bn: string; en: string; zh: string }> = {
  '1': {
    ar: 'ثُلَاثِيٌّ مُجَرَّدٌ (خَالٍ مِنَ الزِّيَادَةِ)',
    bn: 'সুলাসী মুজাররাদ (৩ অক্ষরের মূল ধাতু — অতিরিক্ত অক্ষর নেই)',
    en: 'Thulathi Mujarrad (unaugmented 3-letter root)',
    zh: '简式三母动词（无附加字母的三字母词根）',
  },
  '2': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفٍ: تَضْعِيفِ الْعَيْنِ',
    bn: 'সুলাসী মাযীদ ফীহ (১ অক্ষর বৃদ্ধি — আইন কালিমায় তাশদীদ)',
    en: 'Form II (augmented by doubling the middle radical)',
    zh: '第二式派生动词（中母重叠）',
  },
  '3': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفٍ: الْأَلِفِ بَعْدَ الْفَاءِ',
    bn: 'সুলাসী মাযীদ ফীহ (১ অক্ষর বৃদ্ধি — ফা কালিমার পর আলিফ)',
    en: 'Form III (augmented by Alif after the first radical)',
    zh: '第三式派生动词（首字母后加 ا）',
  },
  '4': {
    ar: 'رُبَاعِيٌّ مَزِيدٌ بِحَرْفٍ (ثُلَاثِيٌّ مَزِيدٌ بِهَمْزَةِ الْإِفْعَالِ)',
    bn: 'সুলাসী মাযীদ ফীহ (৪ অক্ষরের কাঠামো — শুরুতে ইফ\'আলের হামযা যুক্ত)',
    en: 'Form IV (augmented with initial Hamza of If\'al)',
    zh: '第四式派生动词（词首加使动海姆宰 أ）',
  },
  '5': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفَيْنِ: التَّاءِ وَالتَّضْعِيفِ',
    bn: 'সুলাসী মাযীদ ফীহ (২ অক্ষর বৃদ্ধি — তা ও তাশদীদ)',
    en: 'Form V (augmented by Ta prefix and doubling)',
    zh: '第五式派生动词（词首加 ت 且中母重叠）',
  },
  '6': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفَيْنِ: التَّاءِ وَالْأَلِفِ',
    bn: 'সুলাসী মাযীদ ফীহ (২ অক্ষর বৃদ্ধি — তা ও আলিফ)',
    en: 'Form VI (augmented by Ta and Alif)',
    zh: '第六式派生动词（词首加 ت 与 ا）',
  },
  '7': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفَيْنِ: الْهَمْزَةِ وَالنُّونِ',
    bn: 'সুলাসী মাযীদ ফীহ (২ অক্ষর বৃদ্ধি — আলিফ ও নূন)',
    en: 'Form VII (augmented by Alif and Nun)',
    zh: '第七式派生动词（加 اِنْ 前缀）',
  },
  '8': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفَيْنِ: الْهَمْزَةِ وَالتَّاءِ',
    bn: 'সুলাসী মাযীদ ফীহ (২ অক্ষর বৃদ্ধি — আলিফ ও তা)',
    en: 'Form VIII (augmented by Alif and infixed Ta)',
    zh: '第八式派生动词（加词首 ا 与中缀 ت）',
  },
  '9': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِحَرْفَيْنِ: الْهَمْزَةِ وَتَضْعِيفِ اللَّامِ',
    bn: 'সুলাসী মাযীদ ফীহ (২ অক্ষর বৃদ্ধি — আলিফ ও লাম কালিমার দ্বিত্ব)',
    en: 'Form IX (augmented by Alif and doubling the final radical)',
    zh: '第九式派生动词（加词首 ا 且尾字母重叠）',
  },
  '10': {
    ar: 'ثُلَاثِيٌّ مَزِيدٌ بِثَلَاثَةِ أَحْرُفٍ: الْهَمْزَةِ وَالسِّينِ وَالتَّاءِ',
    bn: 'সুলাসী মাযীদ ফীহ (৩ অক্ষর বৃদ্ধি — আলিফ, সীন ও তা)',
    en: 'Form X (augmented by Alif, Sin, and Ta)',
    zh: '第十式派生动词（加 اِسْتَ 前缀）',
  },
};

const LATENT_PRONOUN_AR: Record<string, { ar: string; bn: string; en: string; zh: string }> = {
  '3MS': { ar: 'هُوَ', bn: 'হুয়া (সে/তিনি)', en: 'Huwa (He / It)', zh: 'هُوَ（他 / 它）' },
  '3FS': { ar: 'هِيَ', bn: 'হিয়া (সে/তিনি স্ত্রী)', en: 'Hiya (She / It)', zh: 'هِيَ（她 / 它）' },
  '2MS': { ar: 'أَنْتَ', bn: 'আনতা (তুমি)', en: 'Anta (You)', zh: 'أَنْتَ（你）' },
  '1S': { ar: 'أَنَا', bn: 'আনা (আমি)', en: 'Ana (I)', zh: 'أَنَا（我）' },
  '1P': { ar: 'نَحْنُ', bn: 'নাহনু (আমরা)', en: 'Nahnu (We)', zh: 'نَحْنُ（我们）' },
};

const AFAL_AL_KHAMSAH_PGN = new Set(['3MP', '2MP', '3MD', '2MD', '3FD', '2FD', '2FS']);

function isHamzaLetter(ch: string): boolean {
  return ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ء';
}

function isWeakLetter(ch: string): boolean {
  return ch === 'و' || ch === 'ي';
}

function getDeletedWeakLetter(
  segForm: string,
  lemTag: string,
  rootNature: RootNatureInfo | null
): string {
  const cleaned = segForm.replace(/[\u0610-\u061A\u06D6-\u06ED]/g, '').trim();
  const trailingMarksMatch = cleaned.match(/[\u064B-\u0652]+$/);
  const trailingMarks = trailingMarksMatch ? trailingMarksMatch[0] : '';
  if (trailingMarks.includes('\u064F')) return 'و';
  if (trailingMarks.includes('\u0650')) return 'ي';
  if (trailingMarks.includes('\u064E')) return 'ا';
  const bareLem = normalizeBareArabic(lemTag);
  if (/[ىا]$/.test(bareLem)) return 'ا';
  if (rootNature?.weakLastLetter === 'و') return 'و';
  if (rootNature?.weakLastLetter === 'ي') return 'ي';
  return 'و/ا/ي';
}

interface RootNatureInfo {
  ar: string;
  bn: string;
  en: string;
  zh: string;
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
      en: "Ruba'i Mujarrad (4-letter root)",
      zh: '简式四母词根（四字母词根）',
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
  const partsEn: string[] = [];
  const partsZh: string[] = [];

  if (weakF && weakL) {
    partsAr.push('مُعْتَلٌّ لَفِيفٌ مَفْرُوقٌ');
    partsBn.push('লাফীফে মাফরূক (প্রথম ও শেষ অক্ষর দুর্বল)');
    partsEn.push('Lafif Mafruq (weak 1st and 3rd radicals)');
    partsZh.push('分双柔词（首尾字母为弱字母）');
  } else if (weakA && weakL) {
    partsAr.push('مُعْتَلٌّ لَفِيفٌ مَقْرُونٌ');
    partsBn.push('লাফীফে মাকরূন (মধ্য ও শেষ অক্ষর দুর্বল)');
    partsEn.push('Lafif Maqrun (weak 2nd and 3rd radicals)');
    partsZh.push('连双柔词（中尾字母为弱字母）');
  } else {
    if (weakF) {
      partsAr.push(`مُعْتَلٌّ مِثَالٌ ${f === 'و' ? 'وَاوِيٌّ' : 'يَائِيٌّ'}`);
      partsBn.push(`মিসাল ${f === 'و' ? 'ওয়াওয়ী' : 'ইয়ায়ী'} (প্রথম অক্ষরে হরফে ইল্লাত)`);
      partsEn.push(`Mithal ${f === 'و' ? 'Wawi' : "Ya'i"} (weak 1st radical)`);
      partsZh.push(`首弱词（${f === 'و' ? 'و' : 'ي'} 为首字母）`);
    }
    if (weakA) {
      partsAr.push(`مُعْتَلٌّ أَجْوَفُ ${a === 'و' ? 'وَاوِيٌّ' : 'يَائِيٌّ'}`);
      partsBn.push(`আজওয়াফ ${a === 'و' ? 'ওয়াওয়ী' : 'ইয়ায়ী'} (মধ্য অক্ষরে হরফে ইল্লাত)`);
      partsEn.push(`Ajwaf ${a === 'و' ? 'Wawi' : "Ya'i"} (hollow root, weak middle radical)`);
      partsZh.push(`中空弱词（${a === 'و' ? 'و' : 'ي'} 为中字母）`);
    }
    if (weakL) {
      partsAr.push(`مُعْتَلٌّ نَاقِصٌ ${l === 'و' ? 'وَاوِيٌّ' : 'يَائِيٌّ'}`);
      partsBn.push(`নাকিস ${l === 'و' ? 'ওয়াওয়ী' : 'ইয়ায়ী'} (শেষ অক্ষরে হরফে ইল্লাত)`);
      partsEn.push(`Naqis ${l === 'و' ? 'Wawi' : "Ya'i"} (defective root, weak final radical)`);
      partsZh.push(`尾弱词（${l === 'و' ? 'و' : 'ي'} 为尾字母）`);
    }
  }

  if (doubled) {
    partsAr.push('مُضَاعَفٌ ثُلَاثِيٌّ');
    partsBn.push('মুদাআফ (শেষ দুটি অক্ষর একই)');
    partsEn.push("Muda'af (geminate/doubled 2nd & 3rd radicals)");
    partsZh.push('叠母词（第二、三字母相同）');
  }

  if (hamF) {
    partsAr.push(partsAr.length === 0 ? 'صَحِيحٌ مَهْمُوزُ الْفَاءِ' : 'مَهْمُوزُ الْفَاءِ');
    partsBn.push('মাহমুযুল ফা (প্রথম অক্ষরে হামযা)');
    partsEn.push("Mahmuz al-Fa' (initial Hamza)");
    partsZh.push('首海姆宰词');
  }
  if (hamA) {
    partsAr.push(partsAr.length === 0 ? 'صَحِيحٌ مَهْمُوزُ الْعَيْنِ' : 'مَهْمُوزُ الْعَيْنِ');
    partsBn.push('মাহমুযুল আইন (মধ্য অক্ষরে হামযা)');
    partsEn.push("Mahmuz al-'Ayn (medial Hamza)");
    partsZh.push('中海姆宰词');
  }
  if (hamL) {
    partsAr.push(partsAr.length === 0 ? 'صَحِيحٌ مَهْمُوزُ اللَّامِ' : 'مَهْمُوزُ اللَّامِ');
    partsBn.push('মাহমুযুল লাম (শেষ অক্ষরে হামযা)');
    partsEn.push('Mahmuz al-Lam (final Hamza)');
    partsZh.push('尾海姆宰词');
  }

  if (partsAr.length === 0) {
    partsAr.push('صَحِيحٌ سَالِمٌ');
    partsBn.push('সহীহ সালিম (হামযা, দ্বিত্ব ও দুর্বল অক্ষরমুক্ত)');
    partsEn.push('Sahih Salim (sound root, free of weak/hamza letters)');
    partsZh.push('健全词根（无弱字母、叠母及海姆宰）');
  }

  return {
    ar: partsAr.join(' '),
    bn: partsBn.join(' ও '),
    en: partsEn.join(' & '),
    zh: partsZh.join('、'),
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
  _surfaceWord: string,
  rootNature: RootNatureInfo | null,
  lang: TafsirLanguage = 'bn'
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
      const ilalAr = 'فِيهِ إِعْلَالٌ بِحَذْفِ حَرْفِ الْهَمْزَةِ لِلتَّخْفِيفِ';
      return {
        aslAr: `${barePre}ؤَ${f}ْ${a}ِ${l}${endForm}`,
        waznAr: `${barePre}ؤَفْعِل${endForm}`,
        ilalAr,
        ilalBn:
          lang === 'en'
            ? "I'lal (elision): The extra Form IV Hamza is dropped to avoid two adjacent Hamzas for ease of pronunciation."
            : lang === 'ar'
              ? ilalAr
              : lang === 'zh'
                ? '音变（省略）：为避免连续两个海姆宰而使读音顺畅，省略第四式的附加海姆宰。'
                : 'তা\'লীল (ই\'লাল): পাশাপাশি দুটি হামযা এড়াতে ও উচ্চারণ সহজ করতে বাবে ইফ\'আলের অতিরিক্ত হামযাটি বিলুপ্ত করা হয়েছে (তাখফীফ)',
      };
    }
    if (tense === 'PERF') {
      const ilalAr = 'فِيهِ إِبْدَالُ الْهَمْزَةِ الثَّانِيَةِ أَلِفًا لِاجْتِمَاعِ هَمْزَتَيْنِ';
      return {
        aslAr: `أَأْ${a}َ${l}َ`,
        waznAr,
        ilalAr,
        ilalBn:
          lang === 'en'
            ? "Ibdal: Because two Hamzas met sequentially, the second quiescent Hamza changed into a lengthened Alif."
            : lang === 'ar'
              ? ilalAr
              : lang === 'zh'
                ? '音变（替换）：因连续出现两个海姆宰，第二个静止海姆宰变为长音艾利夫。'
                : 'তা\'লীল (ইবদাল): পরপর দুটি হামযা একত্র হওয়ায় দ্বিতীয় সাকিনযুক্ত হামযাটিকে আলিফে পরিবর্তন করে মাদ্দ করা হয়েছে',
      };
    }
  }

  if (rootNature?.isAjwaf) {
    if (vf === '4' && tense === 'IMPF') {
      const midLetterAr = rootNature.weakMidLetter === 'و' ? 'الْوَاوِ' : 'الْيَاءِ';
      const ilalAr = `فِيهِ إِعْلَالٌ بِالنَّقْلِ وَالْقَلْبِ (نُقِلَتْ حَرَكَةُ ${midLetterAr} إِلَى الْفَاءِ ثُمَّ قُلِبَتْ يَاءً)`;
      return {
        aslAr: `${impfPrefix.replace('َ', 'ُ')}${f}ْ${rootNature.weakMidLetter}ِ${l}${sufWazn}`,
        waznAr,
        ilalAr,
        ilalBn:
          lang === 'en'
            ? `I'lal (vowel transfer & conversion): The vowel on the weak middle radical (${rootNature.weakMidLetter}) shifts onto the first radical.`
            : lang === 'ar'
              ? ilalAr
              : lang === 'zh'
                ? `音变（移位与转换）：中间弱字母（${rootNature.weakMidLetter}）的动符移至首字母并发生相应柔音变化。`
                : `তা\'লীল (নকল ও কলব): দুর্বল মধ্য-অক্ষর (${rootNature.weakMidLetter})-এর হরকত পূর্ববর্তী অক্ষরে স্থানান্তর করে সেটিকে আলিফ/ইয়ায় রূপান্তর করা হয়েছে`,
      };
    }
    const ilalAr = 'فِيهِ إِعْلَالٌ فِي عَيْنِ الْكَلِمَةِ (أَجْوَفُ)';
    return {
      aslAr: tense === 'PERF' && vf === '1' ? `${f}َ${rootNature.weakMidLetter}َ${l}َ` : undefined,
      waznAr,
      ilalAr,
      ilalBn:
        lang === 'en'
          ? "I'lal: Because the middle radical is weak (Ajwaf), standard morpho-phonological assimilation occurs."
          : lang === 'ar'
            ? ilalAr
            : lang === 'zh'
              ? '音变：由于词根中间字母为弱字母（中空词），按阿拉伯语词法规则发生音变。'
              : 'তা\'লীল: মধ্য অক্ষরটি হরফে ইল্লাত (আজওয়াফ) হওয়ায় নিয়ম অনুযায়ী ই\'লাল/রূপান্তর ঘটেছে',
    };
  }

  if (rootNature?.isMithal && vf === '1' && tense === 'IMPF' && rootNature.ar.includes('وَاوِيٌّ')) {
    const ilalAr = 'فِيهِ إِعْلَالٌ بِحَذْفِ فَاءِ الْكَلِمَةِ (الْوَاوِ) لِوُقُوعِهَا بَيْنَ يَاءِ الْمُضَارَعَةِ وَالْكَسْرَةِ';
    return {
      aslAr: `${impfPrefix}وْ${a}ِ${l}ُ`,
      waznAr: `${impfPrefix}عِلُ`,
      ilalAr,
      ilalBn:
        lang === 'en'
          ? "I'lal (elision): The initial weak Waw is dropped between the imperfect prefix and kasra."
          : lang === 'ar'
            ? ilalAr
            : lang === 'zh'
              ? '音变（省略）：词首弱字母 و 位于现在式前缀与齐齿符之间，因此被省略。'
              : 'তা\'লীল (হযফ): মুদারির আলামত ও কাসরার মাঝে পড়ায় প্রথম অক্ষর (ওয়াও) বিলুপ্ত হয়েছে',
    };
  }

  if (rootNature?.isNaqis) {
    const ilalAr = 'فِيهِ إِعْلَالٌ فِي لَامِ الْكَلِمَةِ (نَاقِصٌ)';
    return {
      waznAr,
      ilalAr,
      ilalBn:
        lang === 'en'
          ? "I'lal: Because the final radical is weak (Naqis), final vowel elision/conversion applies."
          : lang === 'ar'
            ? ilalAr
            : lang === 'zh'
              ? '音变：由于词根尾字母为弱字母（尾弱词），按规则发生词尾音变或省略。'
              : 'তা\'লীল: শেষ অক্ষরটি হরফে ইল্লাত (নাকিস) হওয়ায় প্রয়োজনীয় ই\'লাল বা বিলুপ্তি ঘটেছে',
    };
  }

  if (rootNature?.isDoubled) {
    const ilalAr = 'فِيهِ إِدْغَامُ الْمِثْلَيْنِ (تَضْعِيفُ الْعَيْنِ وَاللَّامِ)';
    return {
      waznAr,
      ilalAr,
      ilalBn:
        lang === 'en'
          ? 'Idgham: The identical second and third radicals are merged with shaddah.'
          : lang === 'ar'
            ? ilalAr
            : lang === 'zh'
              ? '叠音（Idgham）：相同的第二、三字母合并并加叠音符（شَدَّة）。'
              : 'ইদগাম: শেষ দুটি সমজাতীয় অক্ষর একত্রে মিলিয়ে তাশদীদ করা হয়েছে',
    };
  }

  if (vf === '8' && (rootNature?.isMithal || f === 'ص' || f === 'ض' || f === 'ط' || f === 'ظ' || f === 'د' || f === 'ذ' || f === 'ز')) {
    const ilalAr = 'فِيهِ إِبْدَالٌ فِي فَائِهِ أَوْ تَاءِ الِافْتِعَالِ';
    return {
      waznAr,
      ilalAr,
      ilalBn:
        lang === 'en'
          ? "Ibdal: Phonetic assimilation occurred in Form VIII's infixed Ta or initial radical."
          : lang === 'ar'
            ? ilalAr
            : lang === 'zh'
              ? '同化音变（Ibdal）：第八式中缀 ت 与词根首字母之间发生发音同化。'
              : 'ইবদাল: বাবে ইফতি\'আলের উচ্চারণ সামঞ্জস্যের জন্য হরফ পরিবর্তন/ইদগাম ঘটেছে',
    };
  }

  const ilalAr = 'سَالِمٌ مِنَ الْإِعْلَالِ وَالْإِبْدَالِ';
  return {
    waznAr,
    ilalAr,
    ilalBn:
      lang === 'en'
        ? 'Regular sound morphology without weak-letter shifts.'
        : lang === 'ar'
          ? ilalAr
          : lang === 'zh'
            ? '规则健全词形，无弱字母音变或替换。'
            : 'শব্দটি ই\'লাল ও ইবদালমুক্ত (নিয়মিত রূপ)',
  };
}

function describeSuffixDetailed(
  form: string,
  feats: string[],
  mainPos: string,
  isMainPassive: boolean,
  hasInnaPrefix: boolean,
  isPerfVerb: boolean,
  mainPgnTag?: string,
  lang: TafsirLanguage = 'bn'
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
  const pgnEn = pgnTag ? ` (${PGN_EN[pgnTag]})` : '';
  const pgnZh = pgnTag ? `（${PGN_ZH[pgnTag]}）` : '';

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
      let pronounTitleEn = 'attached subject pronoun';
      let pronounTitleZh = '接尾主格代词';
      let mabniOnAr = 'عَلَى السُّكُونِ';
      let mabniOnBn = 'সুকুন';
      let mabniOnEn = 'sukun';
      let mabniOnZh = '静符（Sukun）';

      if (bare === 'ون' || bare === 'و' || bare === 'وا') {
        pronounTitleAr = 'وَاوُ الْجَمَاعَةِ';
        pronounTitleBn = 'ওয়াউল জামাআহ (বহুবচনের সর্বনাম)';
        pronounTitleEn = "Waw al-Jama'ah (plural subject pronoun)";
        pronounTitleZh = '复数瓦乌（Waw al-Jama\'ah）';
        mabniOnAr = 'عَلَى السُّكُونِ';
        mabniOnBn = 'সুকুন';
        mabniOnEn = 'sukun';
        mabniOnZh = '静符（Sukun）';
      } else if (bare === 'ان' || bare === 'ا') {
        pronounTitleAr = 'أَلِفُ الِاثْنَيْنِ';
        pronounTitleBn = 'আলিফুল ইসনাইন (দ্বিবচনের সর্বনাম)';
        pronounTitleEn = 'Alif al-Ithnayn (dual subject pronoun)';
        pronounTitleZh = '双数艾利夫（Alif al-Ithnayn）';
        mabniOnAr = 'عَلَى السُّكُونِ';
        mabniOnBn = 'সুকুন';
        mabniOnEn = 'sukun';
        mabniOnZh = '静符（Sukun）';
      } else if (bare === 'ين' || bare === 'ي') {
        pronounTitleAr = 'يَاءُ الْمُخَاطَبَةِ';
        pronounTitleBn = 'ইয়াউল মুখাতাবাহ';
        pronounTitleEn = "Ya' al-Mukhatabah (2nd fem. singular pronoun)";
        pronounTitleZh = '第二人称阴性单数亚（Ya al-Mukhatabah）';
        mabniOnAr = 'عَلَى السُّكُونِ';
        mabniOnBn = 'সুকুন';
        mabniOnEn = 'sukun';
        mabniOnZh = '静符（Sukun）';
      } else if (bare === 'ن') {
        pronounTitleAr = 'نُونُ النِّسْوَةِ';
        pronounTitleBn = 'নূনুন নিসওয়াহ';
        pronounTitleEn = 'Nun al-Niswah (feminine plural pronoun)';
        pronounTitleZh = '阴性复数努恩（Nun al-Niswah）';
        mabniOnAr = 'عَلَى الْفَتْحِ';
        mabniOnBn = 'ফাতহাহ (যবর)';
        mabniOnEn = 'fatha';
        mabniOnZh = '开口符（Fatha）';
      } else if (bare === 'نا') {
        pronounTitleAr = 'نَا الْفَاعِلِينَ';
        pronounTitleBn = 'না-ফা\'ইলীন';
        pronounTitleEn = "Na al-Fa'ilin (1st plural subject pronoun)";
        pronounTitleZh = '第一人称复数主格代词 نَا';
        mabniOnAr = 'عَلَى السُّكُونِ';
        mabniOnBn = 'সুকুন';
        mabniOnEn = 'sukun';
        mabniOnZh = '静符（Sukun）';
      } else {
        pronounTitleAr = 'تَاءُ الْفَاعِلِ';
        pronounTitleBn = 'তা-উল ফা\'ইল';
        pronounTitleEn = "Ta' al-Fa'il (subject pronoun)";
        pronounTitleZh = '主格动名词尾 ت（Ta al-Fa\'il）';
        if (bare === 'ت') {
          if (form.includes('\u064F')) {
            mabniOnAr = 'عَلَى الضَّمِّ';
            mabniOnBn = 'দম্মাহ (পেশ)';
            mabniOnEn = 'damma';
            mabniOnZh = '合口符（Damma）';
          } else if (form.includes('\u0650')) {
            mabniOnAr = 'عَلَى الْكَسْرِ';
            mabniOnBn = 'কাসরাহ (যের)';
            mabniOnEn = 'kasra';
            mabniOnZh = '齐齿符（Kasra）';
          } else {
            mabniOnAr = 'عَلَى الْفَتْحِ';
            mabniOnBn = 'ফাতহাহ (যবর)';
            mabniOnEn = 'fatha';
            mabniOnZh = '开口符（Fatha）';
          }
        } else {
          mabniOnAr = 'عَلَى السُّكُونِ';
          mabniOnBn = 'সুকুন';
          mabniOnEn = 'sukun';
          mabniOnZh = '静符（Sukun）';
        }
      }

      const roleAr = isMainPassive ? 'نَائِبُ فَاعِلٍ' : 'فَاعِلٌ';
      const roleBn = isMainPassive ? 'নায়েবে ফা\'ইল (কর্মকর্তা)' : 'ফা\'ইল (কর্তা)';
      const roleEn = isMainPassive ? "Na'ib Fa'il (deputy subject)" : "Fa'il (subject)";
      const roleZh = isMainPassive ? '代主语（Na\'ib Fa\'il）' : '主语（Fa\'il）';
      const ar = `وَ(${form} : ${pronounTitleAr}) ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ ${mabniOnAr} فِي مَحَلِّ رَفْعٍ ${roleAr}`;

      return {
        ar,
        bn:
          lang === 'en'
            ? `Attached pronoun "${form}" (${pronounTitleEn}), mabni on ${mabniOnEn} in nominative position as ${roleEn}${pgnEn}`
            : lang === 'ar'
              ? ar
              : lang === 'zh'
                ? `接尾代词“${form}”（${pronounTitleZh}），定型于${mabniOnZh}，处于主格位置作${roleZh}${pgnZh}`
                : `দমির মুত্তাসিল "${form}"${pronounTitleBn ? ` — ${pronounTitleBn}` : ' (যুক্ত সর্বনাম)'} — ${mabniOnBn}-এর ওপর মাবনি (অপরিবর্তনীয়) এবং মারফু স্থানে ${roleBn} হিসেবে ব্যবহৃত${pgnBn}`,
        isSubjectPronoun: true,
      };
    }

    // Object pronoun attached to verb
    const ar = `وَ(${form}) ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ فِي مَحَلِّ نَصْبٍ مَفْعُولٌ بِهِ${pgnAr}`;
    return {
      ar,
      bn:
        lang === 'en'
          ? `Attached pronoun "${form}" in accusative position serving as direct object (Maf'ul Bihi)${pgnEn}`
          : lang === 'ar'
            ? ar
            : lang === 'zh'
              ? `接尾代词“${form}”，定型，处于宾格位置作直接宾语（Maf'ul Bihi）${pgnZh}`
              : `দমির মুত্তাসিল "${form}" (যুক্ত সর্বনাম) মানসুব স্থানে মাফ'উল বিহী (কর্মপদ) হিসেবে বসেছে${pgnBn}`,
      isSubjectPronoun: false,
    };
  }

  if (mainPos === 'P' || hasInnaPrefix) {
    if (hasInnaPrefix) {
      const ar = `وَ(${form}) ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ فِي مَحَلِّ نَصْبٍ اسْمُ إِنَّ (أَوْ أَخَوَاتِهَا)${pgnAr}`;
      return {
        ar,
        bn:
          lang === 'en'
            ? `Attached pronoun "${form}" in accusative position as Ism Inna (subject of Inna/sister)${pgnEn}`
            : lang === 'ar'
              ? ar
              : lang === 'zh'
                ? `接尾代词“${form}”，处于宾格位置作 إِنَّ（或其姊妹词）的主语（Ism Inna）${pgnZh}`
                : `দমির মুত্তাসিল "${form}" (যুক্ত সর্বনাম) হার্ফে নাসিখের (ইন্না ও তার সমগোত্রীয়) ইসম হিসেবে মানসুব স্থানে রয়েছে${pgnBn}`,
        isSubjectPronoun: false,
      };
    }
    const ar = `وَ(${form}) ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ فِي مَحَلِّ خَفْضٍ (جَرٍّ) بِحَرْفِ الْخَفْضِ${pgnAr}`;
    return {
      ar,
      bn:
        lang === 'en'
          ? `Attached pronoun "${form}" in genitive position governed by the preposition${pgnEn}`
          : lang === 'ar'
            ? ar
            : lang === 'zh'
              ? `接尾代词“${form}”，受介词支配而处于属格（Majrur）位置${pgnZh}`
              : `দমির মুত্তাসিল "${form}" (যুক্ত সর্বনাম) হার্ফে খাফদ / জারের কারণে মাজরুর (মাখফুদ) স্থানে রয়েছে${pgnBn}`,
      isSubjectPronoun: false,
    };
  }

  const ar = `وَ(${form}) ضَمِيرٌ مُتَّصِلٌ مَبْنِيٌّ فِي مَحَلِّ خَفْضٍ (جَرٍّ) مُضَافٌ إِلَيْهِ${pgnAr}`;
  return {
    ar,
    bn:
      lang === 'en'
        ? `Attached pronoun "${form}" in genitive position functioning as Mudaf Ilayhi (possessor)${pgnEn}`
        : lang === 'ar'
          ? ar
          : lang === 'zh'
            ? `接尾代词“${form}”，处于属格位置作正偏组合的后词（Mudaf Ilayhi）${pgnZh}`
            : `দমির মুত্তাসিল "${form}" (যুক্ত সর্বনাম) মাখফুদ (মাজরুর) স্থানে মুদাফ ইলাইহি (সম্বন্ধ পদ) হিসেবে ব্যবহৃত${pgnBn}`,
    isSubjectPronoun: false,
  };
}

export async function analyzeWordHybrid(
  target: ArabicWordTarget,
  lang: TafsirLanguage = 'bn'
): Promise<{
  analysis: WordGrammarAnalysis;
  resolvedAudioUrl: string;
}> {
  const [surahMorph, verbMap, wbwMap, synonymMap, antonymMap] = await Promise.all([
    loadSurahMorphology(target.surahId, lang),
    loadVerbMap(),
    fetchQuranComAyahWbw(target.surahId, target.ayahNumber, lang),
    loadSynonymsMap(),
    loadAntonymsMap(),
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
        meaningBn:
          wbw?.meaningBn ||
          (lang === 'en'
            ? 'Meaning unavailable'
            : lang === 'ar'
              ? 'كَلِمَةٌ قُرْآنِيَّةٌ'
              : lang === 'zh'
                ? '暂无词义'
                : 'অর্থ পাওয়া যায়নি'),
        partOfSpeechBn: lang === 'en' ? 'Word' : lang === 'ar' ? 'كَلِمَةٌ' : lang === 'zh' ? '词语' : 'শব্দ',
        partOfSpeechAr: 'كَلِمَةٌ',
        grammaticalCase: 'none',
        caseLabelBn: '',
        grammaticalRoleBn: wbw?.transliteration
          ? lang === 'en'
            ? `Transliteration: ${wbw.transliteration}`
            : lang === 'ar'
              ? `النطق: ${wbw.transliteration}`
              : lang === 'zh'
                ? `音译：${wbw.transliteration}`
                : `উচ্চারণ: ${wbw.transliteration}`
          : lang === 'en'
            ? 'Quranic Word'
            : lang === 'ar'
              ? 'كَلِمَةٌ قُرْآنِيَّةٌ'
              : lang === 'zh'
                ? '古兰经词汇'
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
        irabExplanationBn:
          lang === 'en'
            ? 'Detailed corpus morphology data is not available for this word.'
            : lang === 'ar'
              ? 'لا تتوفر بيانات صرفية تفصيلية لهذه الكلمة.'
              : lang === 'zh'
                ? '暂无该词的详细语料库词法分析数据。'
                : 'এই শব্দের বিস্তারিত কর্পাস তথ্য পাওয়া যায়নি।',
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
    (s) =>
      s.isPref &&
      !s.feats.includes('DET') &&
      !s.feats.includes('CONJ') &&
      !s.feats.includes('REM') &&
      !s.feats.includes('RSLT') &&
      !s.feats.includes('EMPH') &&
      !s.feats.includes('FUT') &&
      !s.feats.includes('INTG') &&
      !s.feats.includes('VOC') &&
      !s.feats.includes('NEG') &&
      (s.feats.includes('P') || (!isVerb && s.feats.includes('PRP')))
  );
  const hasDetPrefix = parsedSegs.some(
    (s) => s.isPref && (s.feats.includes('DET') || s.pos === 'DET')
  );
  const hasInnaSister = mainSeg.pos === 'P' && (specPos === 'ACC' || mainFeats.includes('FAM:إِنّ'));

  // Grammatical Case / Mood mapping -> Mandatory UI colors
  const { grammaticalCase, caseLabelBn } = resolveWordGrammaticalCase(segments, lang);

  // POS Bengali / English / Chinese & Arabic
  const pickPosLabel = (key: string) => {
    const entry = POS_LABELS[key];
    if (!entry) return undefined;
    return lang === 'en' ? entry.en : lang === 'ar' ? entry.ar : lang === 'zh' ? entry.zh : entry.bn;
  };
  let partOfSpeechBn =
    pickPosLabel(specPos) ??
    pickPosLabel(mainSeg.pos) ??
    (lang === 'en' ? 'Word' : lang === 'ar' ? 'كَلِمَةٌ' : lang === 'zh' ? '词语' : 'শব্দ');
  let partOfSpeechAr = POS_LABELS[specPos]?.ar ?? POS_LABELS[mainSeg.pos]?.ar ?? 'كَلِمَةٌ';

  if (isVerb) {
    if (mainFeats.includes('PERF')) {
      partOfSpeechAr = isPassive
        ? 'فِعْلٌ مَاضٍ مَبْنِيٌّ لِلْمَجْهُولِ'
        : 'فِعْلٌ مَاضٍ';
      partOfSpeechBn =
        lang === 'en'
          ? isPassive
            ? 'Perfect Passive Verb (Past)'
            : 'Perfect Verb (Past Tense)'
          : lang === 'ar'
            ? partOfSpeechAr
            : lang === 'zh'
              ? isPassive
                ? '被动过去式动词'
                : '过去式动词（Madi）'
              : 'ফে\'লে মাদী (অতীতকালের ক্রিয়া)';
    } else if (mainFeats.includes('IMPF')) {
      partOfSpeechAr = isPassive
        ? 'فِعْلٌ مُضَارِعٌ مَبْنِيٌّ لِلْمَجْهُولِ'
        : 'فِعْلٌ مُضَارِعٌ';
      partOfSpeechBn =
        lang === 'en'
          ? isPassive
            ? 'Imperfect Passive Verb (Present/Future)'
            : 'Imperfect Verb (Present/Future)'
          : lang === 'ar'
            ? partOfSpeechAr
            : lang === 'zh'
              ? isPassive
                ? '被动现在/将来式动词'
                : '现在/将来式动词（Mudari）'
              : 'ফে\'লে মুদারি (বর্তমান/ভবিষ্যৎ ক্রিয়া)';
    } else if (mainFeats.includes('IMPV')) {
      partOfSpeechAr = 'فِعْلُ أَمْرٍ';
      partOfSpeechBn =
        lang === 'en'
          ? 'Imperative Verb (Command)'
          : lang === 'ar'
            ? partOfSpeechAr
            : lang === 'zh'
              ? '命令式动词（Amr）'
              : 'ফে\'লে আমর (আদেশসূচক ক্রিয়া)';
    }
  } else if (mainFeats.includes('ACT_PCPL')) {
    partOfSpeechAr = 'اِسْمُ فَاعِلٍ';
    partOfSpeechBn =
      lang === 'en'
        ? "Active Participle (Ism Fa'il)"
        : lang === 'ar'
          ? partOfSpeechAr
          : lang === 'zh'
            ? '主动名词（Ism Fa\'il）'
            : 'ইসমে ফায়েল (কর্তৃবাচক বিশেষ্য)';
  } else if (mainFeats.includes('PASS_PCPL')) {
    partOfSpeechAr = 'اِسْمُ مَفْعُولٍ';
    partOfSpeechBn =
      lang === 'en'
        ? "Passive Participle (Ism Maf'ul)"
        : lang === 'ar'
          ? partOfSpeechAr
          : lang === 'zh'
            ? '被动名词（Ism Maf\'ul）'
            : 'ইসমে মাফউল (কর্মবাচক বিশেষ্য)';
  } else if (mainFeats.includes('VN')) {
    partOfSpeechAr = 'مَصْدَرٌ';
    partOfSpeechBn =
      lang === 'en'
        ? 'Verbal Noun (Masdar)'
        : lang === 'ar'
          ? partOfSpeechAr
          : lang === 'zh'
            ? '词源名词 / 动名词（Masdar）'
            : 'মাসদার (ক্রিয়াবিশেষ্য)';
  }

  const prevAyahWords =
    target.ayahNumber > 1 ? surahMorph[String(target.ayahNumber - 1)] : undefined;
  const syntacticRole =
    resolveClauseSyntacticRole(ayahWords, target, alignedIdx, lang) ??
    resolveCrossAyahBadalRole(ayahWords, prevAyahWords, alignedIdx, lang);

  // Syntactic Role
  let grammaticalRoleBn = partOfSpeechBn;
  let grammaticalRoleAr = partOfSpeechAr;

  if (!isVerb && syntacticRole) {
    grammaticalRoleAr = syntacticRole.roleAr;
    grammaticalRoleBn = syntacticRole.roleLocalized;
  } else if (hasPrepPrefix && grammaticalCase === 'majrur') {
    grammaticalRoleAr = 'جَارٌّ وَمَجْرُورٌ';
    grammaticalRoleBn =
      lang === 'en'
        ? 'Prepositional Phrase (Jarr & Majrur)'
        : lang === 'ar'
          ? grammaticalRoleAr
          : lang === 'zh'
            ? '介词属格短语（Jarr & Majrur）'
            : 'জার ও মাজরুর (অব্যয়যুক্ত বিশেষ্য)';
  } else if (grammaticalCase === 'marfu' && !isVerb) {
    grammaticalRoleAr = specPos === 'ADJ' ? 'نَعْتٌ مَرْفُوعٌ' : 'اِسْمٌ مَرْفُوعٌ';
    grammaticalRoleBn =
      lang === 'en'
        ? specPos === 'ADJ'
          ? "Nominative Adjective (Na't Marfu')"
          : "Nominative Noun (Ism Marfu' / Subject)"
        : lang === 'ar'
          ? grammaticalRoleAr
          : lang === 'zh'
            ? specPos === 'ADJ'
              ? '主格形容词（Na\'t Marfu\'）'
              : '主格名词（Ism Marfu\' / 主语）'
            : specPos === 'ADJ'
              ? 'না\'ত মারফু (মারফু বিশেষণ)'
              : 'ইসম মারফু (কর্তা / উদ্দেশ্য বিশেষ্য)';
  } else if (grammaticalCase === 'mansub' && !isVerb) {
    grammaticalRoleAr = specPos === 'ADJ' ? 'نَعْتٌ مَنْصُوبٌ' : 'اِسْمٌ مَنْصُوبٌ';
    grammaticalRoleBn =
      lang === 'en'
        ? specPos === 'ADJ'
          ? "Accusative Adjective (Na't Mansub)"
          : 'Accusative Noun (Ism Mansub / Object)'
        : lang === 'ar'
          ? grammaticalRoleAr
          : lang === 'zh'
            ? specPos === 'ADJ'
              ? '宾格形容词（Na\'t Mansub）'
              : '宾格名词（Ism Mansub / 宾语）'
            : specPos === 'ADJ'
              ? 'না\'ত মানসুব (মানসুব বিশেষণ)'
              : 'ইসম মানসুব (কর্ম / অবস্থা বিশেষ্য)';
  } else if (grammaticalCase === 'majrur' && !isVerb) {
    grammaticalRoleAr = specPos === 'ADJ' ? 'نَعْتٌ مَجْرُورٌ' : 'اِسْمٌ مَجْرُورٌ';
    grammaticalRoleBn =
      lang === 'en'
        ? specPos === 'ADJ'
          ? "Genitive Adjective (Na't Majrur)"
          : 'Genitive Noun (Ism Majrur / Possessive)'
        : lang === 'ar'
          ? grammaticalRoleAr
          : lang === 'zh'
            ? specPos === 'ADJ'
              ? '属格形容词（Na\'t Majrur）'
              : '属格名词（Ism Majrur / 所属语）'
            : specPos === 'ADJ'
              ? 'না\'ত মাজরুর (মাজরুর বিশেষণ)'
              : 'ইসম মাজরুর (সম্বন্ধ / ইদাফাহ বিশেষ্য)';
  } else if (isVerb) {
    grammaticalRoleBn =
      lang === 'en'
        ? grammaticalCase === 'marfu'
          ? 'Imperfect Verb · Indicative (Marfu)'
          : grammaticalCase === 'mansub'
            ? 'Imperfect Verb · Subjunctive (Mansub)'
            : grammaticalCase === 'majzum'
              ? 'Imperfect Verb · Jussive (Majzum)'
              : mainFeats.includes('IMPV')
                ? 'Imperative Verb (Command)'
                : 'Perfect Verb (Past Tense)'
        : lang === 'ar'
          ? partOfSpeechAr
          : lang === 'zh'
            ? grammaticalCase === 'marfu'
              ? '现在/将来式动词 · 直陈主格（Marfu）'
              : grammaticalCase === 'mansub'
                ? '现在/将来式动词 · 虚拟宾格（Mansub）'
                : grammaticalCase === 'majzum'
                  ? '现在/将来式动词 · 切音格（Majzum）'
                  : mainFeats.includes('IMPV')
                    ? '命令式动词（Amr）'
                    : '过去式动词（Madi）'
            : grammaticalCase === 'marfu'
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
      ? deriveStandardSarf(rootTag, vf, lang)
      : deriveStandardSarf('', vf, lang);

    const lemSafeMadi =
      lemTag && !lemTag.startsWith('ي') && !lemTag.startsWith('ت') && !lemTag.startsWith('ن')
        ? lemTag
        : '';

    const babName =
      lang === 'en'
        ? BAAB_NAMES_EN[vf] || `Form ${vf}`
        : lang === 'ar'
          ? BAAB_SHORT_AR[vf] || `الباب ${vf}`
          : lang === 'zh'
            ? BAAB_NAMES_ZH[vf] || `第${vf}式`
            : BAAB_NAMES[vf] || `ফর্ম ${vf}`;

    verbDetails = {
      babName,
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
      const desc = describePrefixSegment(seg.form, seg.pos, seg.feats, lang);
      irabClausesAr.push(desc.ar);
      if (lang !== 'ar') bnNotes.push(desc.bn);
    } else if (seg.isSuff) {
      const desc = describeSuffixDetailed(
        seg.form,
        seg.feats,
        mainSeg.pos,
        isPassive,
        hasInnaSister,
        isVerb && mainFeats.includes('PERF'),
        pgnTag,
        lang
      );
      if (desc.isSubjectPronoun) attachedSubjectFound = true;
      irabClausesAr.push(desc.ar);
      if (lang !== 'ar') bnNotes.push(desc.bn);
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
          if (lang !== 'ar') {
            bnNotes.push(
              lang === 'en'
                ? `Core verb "${cleanWord}" is ${partOfSpeechBn}; built (mabni) on sukun due to attached feminine plural Nun al-Niswah`
                : lang === 'zh'
                  ? `核心动词“${cleanWord}”为${partOfSpeechBn}；因接阴性复数努恩（Nun al-Niswah）而定型于静符（Sukun）`
                  : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn}; নূনুন নিসওয়াহ (স্ত্রী-বহুবচনের নূন) যুক্ত হওয়ায় এটি সুকুনের ওপর মাবনি`
            );
          }
        } else if (mainFeats.includes('MOOD:IND')) {
          if (isAfalKhamsah) {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَرْفُوعٌ لِتَجَرُّدِهِ عَنِ النَّاصِبِ وَالْجَازِمِ - وَعَلَامَةُ رَفْعِهِ ثُبُوتُ النُّونِ نِيَابَةً عَنِ الضَّمَّةِ لِأَنَّهُ مِنَ الْأَفْعَالِ الْخَمْسَةِ`.replace(/\s+/g, ' ').trim()
            );
            if (lang !== 'ar') {
              bnNotes.push(
                lang === 'en'
                  ? `Core verb "${cleanWord}" is ${partOfSpeechBn}, indicative (Marfu') with retained Nun (ن) as one of the Five Verbs (Af'al al-Khamsah)`
                  : lang === 'zh'
                    ? `核心动词“${cleanWord}”为${partOfSpeechBn}，因前无支配词而呈直陈主格（Marfu'），属于五型动词（Af'al al-Khamsah），以保留词尾 ن 为主格标志`
                    : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn}; পূর্বে নাসিব বা জাযিম না থাকায় মারফু এবং আফ'আলুল খামসাহ হওয়ায় এর রাফ-এর চিহ্ন থুবুতুন নূন — শেষে নূন (ن) বহাল থাকা`
              );
            }
          } else if (rootNature?.isNaqis && (endsWithWeakAlif || endsWithWeakWawOrYa)) {
            const muqaddarReasonAr = endsWithWeakAlif
              ? 'الضَّمَّةُ الْمُقَدَّرَةُ عَلَى الْأَلِفِ مَنَعَ مِنْ ظُهُورِهَا التَّعَذُّرُ'
              : 'الضَّمَّةُ الْمُقَدَّرَةُ عَلَى آخِرِهِ مَنَعَ مِنْ ظُهُورِهَا الثِّقَلُ';
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَرْفُوعٌ لِتَجَرُّدِهِ عَنِ النَّاصِبِ وَالْجَازِمِ - وَعَلَامَةُ رَفْعِهِ ${muqaddarReasonAr}`.replace(/\s+/g, ' ').trim()
            );
            if (lang !== 'ar') {
              bnNotes.push(
                lang === 'en'
                  ? `Core verb "${cleanWord}" is ${partOfSpeechBn}, indicative (Marfu') with an implied Damma (Muqaddarah) due to the final weak letter`
                  : lang === 'zh'
                    ? `核心动词“${cleanWord}”为${partOfSpeechBn}，呈直陈主格（Marfu'）；因词尾为弱字母，主格标志为隐含合口符（Muqaddarah）`
                    : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn}; পূর্বে নাসিব বা জাযিম না থাকায় মারফু এবং শেষে হরফে ইল্লাত থাকায় এর রাফ-এর চিহ্ন দম্মাহ মুকাদ্দারাহ (উহ্য পেশ)`
              );
            }
          } else {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَرْفُوعٌ لِتَجَرُّدِهِ عَنِ النَّاصِبِ وَالْجَازِمِ - وَعَلَامَةُ رَفْعِهِ الضَّمَّةُ الظَّاهِرَةُ فِي آخِرِهِ`.replace(/\s+/g, ' ').trim()
            );
            if (lang !== 'ar') {
              bnNotes.push(
                lang === 'en'
                  ? `Core verb "${cleanWord}" is ${partOfSpeechBn}, indicative (Marfu') marked by an explicit final Damma`
                  : lang === 'zh'
                    ? `核心动词“${cleanWord}”为${partOfSpeechBn}，呈直陈主格（Marfu'），标志为词尾显性合口符（Damma）`
                    : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn}; পূর্বে নাসিব বা জাযিম না থাকায় মারফু এবং এর রাফ-এর চিহ্ন শেষ অক্ষরে স্পষ্ট দম্মাহ (পেশ)`
              );
            }
          }
        } else if (mainFeats.includes('MOOD:SUBJ')) {
          if (isAfalKhamsah) {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَنْصُوبٌ - وَعَلَامَةُ نَصْبِهِ حَذْفُ النُّونِ نِيَابَةً عَنِ الْفَتْحَةِ لِأَنَّهُ مِنَ الْأَفْعَالِ الْخَمْسَةِ`.replace(/\s+/g, ' ').trim()
            );
            if (lang !== 'ar') {
              bnNotes.push(
                lang === 'en'
                  ? `Core verb "${cleanWord}" is ${partOfSpeechBn}, subjunctive (Mansub) marked by dropping the final Nun (Af'al al-Khamsah)`
                  : lang === 'zh'
                    ? `核心动词“${cleanWord}”为${partOfSpeechBn}，呈虚拟宾格（Mansub），标志为省略五型动词词尾 ن`
                    : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — মানসুব; আফ'আলুল খামসাহ হওয়ায় নাসব অবস্থায় হযফুন নূন (শেষের নূন ন-এর বিলুপ্তি) হয়েছে`
              );
            }
          } else {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَنْصُوبٌ - وَعَلَامَةُ نَصْبِهِ الْفَتْحَةُ ${
                endsWithWeakAlif
                  ? 'الْمُقَدَّرَةُ عَلَى الْأَلِفِ مَنَعَ مِنْ ظُهُورِهَا التَّعَذُّرُ'
                  : 'الظَّاهِرَةُ فِي آخِرِهِ'
              }`.replace(/\s+/g, ' ').trim()
            );
            if (lang !== 'ar') {
              bnNotes.push(
                lang === 'en'
                  ? `Core verb "${cleanWord}" is ${partOfSpeechBn}, subjunctive (Mansub) marked by Fatha`
                  : lang === 'zh'
                    ? `核心动词“${cleanWord}”为${partOfSpeechBn}，呈虚拟宾格（Mansub），以开口符（Fatha）为标志`
                    : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — মানসুব; এর নাসব-এর চিহ্ন হলো ফাতহাহ (যবর)`
              );
            }
          }
        } else if (mainFeats.includes('MOOD:JUS')) {
          if (isAfalKhamsah) {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَجْزُومٌ - وَعَلَامَةُ جَزْمِهِ حَذْفُ النُّونِ نِيَابَةً عَنِ السُّكُونِ لِأَنَّهُ مِنَ الْأَفْعَالِ الْخَمْسَةِ`.replace(/\s+/g, ' ').trim()
            );
            if (lang !== 'ar') {
              bnNotes.push(
                lang === 'en'
                  ? `Core verb "${cleanWord}" is ${partOfSpeechBn}, jussive (Majzum) marked by dropping the final Nun`
                  : lang === 'zh'
                    ? `核心动词“${cleanWord}”为${partOfSpeechBn}，呈切音格（Majzum），标志为省略五型动词词尾 ن`
                    : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — মাজযুম; আফ'আলুল খামসাহ হওয়ায় জযম অবস্থায় হযফুন নূন (শেষের নূন ন-এর বিলুপ্তি) হয়েছে`
              );
            }
          } else if (rootNature?.isNaqis) {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَجْزُومٌ - وَعَلَامَةُ جَزْمِهِ حَذْفُ حَرْفِ الْعِلَّةِ لِأَنَّهُ مُعْتَلُّ الْآخِرِ`.replace(/\s+/g, ' ').trim()
            );
            if (lang !== 'ar') {
              bnNotes.push(
                lang === 'en'
                  ? `Core verb "${cleanWord}" is ${partOfSpeechBn}, jussive (Majzum) marked by dropping the weak final letter`
                  : lang === 'zh'
                    ? `核心动词“${cleanWord}”为${partOfSpeechBn}，呈切音格（Majzum），标志为省略词尾弱字母`
                    : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — মাজযুম; মু'তাল্লুল আখির (শেষ অক্ষর দুর্বল) হওয়ায় জযম অবস্থায় হযফে হরফে ইল্লাত হয়েছে`
              );
            }
          } else {
            irabClausesAr.push(
              `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَجْزُومٌ - وَعَلَامَةُ جَزْمِهِ السُّكُونُ الظَّاهِرُ فِي آخِرِهِ لِأَنَّهُ صَحِيحُ الْآخِرِ`.replace(/\s+/g, ' ').trim()
            );
            if (lang !== 'ar') {
              bnNotes.push(
                lang === 'en'
                  ? `Core verb "${cleanWord}" is ${partOfSpeechBn}, jussive (Majzum) marked by an explicit final Sukun`
                  : lang === 'zh'
                    ? `核心动词“${cleanWord}”为${partOfSpeechBn}，呈切音格（Majzum），标志为词尾显性静符（Sukun）`
                    : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — মাজযুম; সহীহুল আখির হওয়ায় এর জযমের চিহ্ন হলো স্পষ্ট সুকুন (হলন্ত)`
              );
            }
          }
        } else {
          irabClausesAr.push(`${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}مَبْنِيٌّ`.replace(/\s+/g, ' ').trim());
          if (lang !== 'ar') {
            bnNotes.push(
              lang === 'en'
                ? `Core verb "${cleanWord}" is ${partOfSpeechBn}`
                : lang === 'zh'
                  ? `核心动词“${cleanWord}”为${partOfSpeechBn}`
                  : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn}`
            );
          }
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
        const mabniSignText =
          lang === 'en'
            ? hasWaaw
              ? 'mabni on Damma due to attached plural Waw'
              : hasSubjSuff
                ? 'mabni on Sukun due to attached vocalized subject pronoun'
                : 'mabni on Fatha by default'
            : lang === 'zh'
              ? hasWaaw
                ? '因接复数瓦乌（Waw al-Jama\'ah）而定型于合口符（Damma）'
                : hasSubjSuff
                  ? '因接带音主格代词而定型于静符（Sukun）'
                  : '按规则定型于开口符（Fatha）'
              : hasWaaw
                ? 'ওয়াউল জামাআহ যুক্ত হওয়ায় দম্মাহ (পেশ)-র ওপর মাবনি'
                : hasSubjSuff
                  ? 'মুতারাহরিক ফা\'ইল দমির (কর্তা সর্বনাম) যুক্ত হওয়ায় সুকুনের ওপর মাবনি'
                  : 'মতনুল আজুররূমিয়্যাহ অনুযায়ী ফে\'লে মাদী ফাতহাহ (যবর)-র ওপর মাবনি';
        irabClausesAr.push(
          `${seg.form} : ${partOfSpeechAr} ${kaanNoteAr}${mabniSignAr} - لَا مَحَلَّ لَهُ مِنَ الْإِعْرَابِ`.replace(/\s+/g, ' ').trim()
        );
        if (lang !== 'ar') {
          bnNotes.push(
            lang === 'en'
              ? `Core verb "${cleanWord}" is ${partOfSpeechBn} (${mabniSignText})`
              : lang === 'zh'
                ? `核心动词“${cleanWord}”为${partOfSpeechBn}（${mabniSignText}）`
                : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} (${mabniSignText})`
          );
        }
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
        if (lang !== 'ar') {
          bnNotes.push(
            lang === 'en'
              ? `Core verb "${cleanWord}" is ${partOfSpeechBn}, built on Sukun or final-letter elision (considered jussive by Ibn Ajurrum)`
              : lang === 'zh'
                ? `核心动词“${cleanWord}”为${partOfSpeechBn}，定型于静符或词尾省略（依阿朱鲁米耶派视为切音格）`
                : `মূল ফে'ল (ক্রিয়া) "${cleanWord}" হলো ${partOfSpeechBn} — সুকুন/হযফের ওপর মাবনি (মতনুল আজুররূমিয়্যাহ অনুযায়ী ফে'লে আমর সর্বদা মাজযুম)`
          );
        }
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
      const isSoundMP = numGender === 'MP' && /(?:ون|ين|[وي])$/.test(bareForm);
      const endsWithNun = /ن$/.test(bareForm);
      const isAsmaKhamsah =
        !numGender &&
        (bareLem === 'ذو' || bareLem === 'اب' || bareLem === 'اخ' || bareLem === 'حم' || bareLem === 'فم' || bareLem === 'فو');
      const isDiptoteGen =
        mainFeats.includes('GEN') &&
        !isSoundMP &&
        numGender !== 'D' &&
        numGender !== 'FP' &&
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
        if (syntacticRole?.key === 'mubtada') {
          ajurRoleNoteAr = 'مُبْتَدَأٌ ';
        } else if (syntacticRole?.key === 'mubtada_muakhkhar') {
          ajurRoleNoteAr = 'مُبْتَدَأٌ مُؤَخَّرٌ ';
        } else if (syntacticRole?.key === 'khabar') {
          ajurRoleNoteAr = 'خَبَرٌ ';
        } else if (syntacticRole?.key === 'khabar_inna') {
          ajurRoleNoteAr = 'خَبَرُ إِنَّ ';
        } else if (syntacticRole?.key === 'ism_kaan') {
          ajurRoleNoteAr = 'اسْمُ كَانَ ';
        } else if (syntacticRole?.key === 'fail') {
          ajurRoleNoteAr = 'فَاعِلٌ ';
        } else if (syntacticRole?.key === 'naib_fail') {
          ajurRoleNoteAr = 'نَائِبُ فَاعِلٍ ';
        } else if (syntacticRole?.key === 'matuf') {
          ajurRoleNoteAr = 'مَعْطُوفٌ ';
        } else if (syntacticRole?.key === 'badal') {
          ajurRoleNoteAr = 'بَدَلٌ ';
        } else if (syntacticRole?.key === 'badal_or_khabar') {
          ajurRoleNoteAr = 'بَدَلٌ أَوْ خَبَرٌ ';
        } else if (syntacticRole?.key === 'nact' || (specPos === 'ADJ' && prevWordIsNom)) {
          ajurRoleNoteAr = 'نَعْتٌ (صِفَةٌ) ';
        }
        if (isSoundMP) {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ رَفْعِهِ الْوَاوُ نِيَابَةً عَنِ الضَّمَّةِ لِأَنَّهُ جَمْعُ مُذَكَّرٍ سَالِمٌ${nunNote}`;
          signBn =
            lang === 'en'
              ? 'sound masculine plural, so its nominative sign is Waw (و) instead of Damma'
              : lang === 'zh'
                ? '规则阳性复数，主格标志以 و 代替合口符（Damma）'
                : 'জামা মুযাক্কার সালিম (নিয়মিত পুং-বহুবচন) হওয়ায় দম্মাহ-র পরিবর্তে রাফ-এর চিহ্ন ওয়াও (و)';
        } else if (numGender === 'MP') {
          signAr = 'وَعَلَامَةُ رَفْعِهِ الضَّمَّةُ الظَّاهِرَةُ فِي آخِرِهِ لِأَنَّهُ جَمْعُ تَكْسِيرٍ';
          signBn =
            lang === 'en'
              ? 'broken plural, marked nominative by an explicit final Damma'
              : lang === 'zh'
                ? '破碎复数，主格标志为词尾显性合口符（Damma）'
                : 'জামা তাকসীর (ভগ্ন বহুবচন) হওয়ায় রাফ-এর চিহ্ন স্পষ্ট দম্মাহ (পেশ)';
        } else if (numGender === 'D') {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ رَفْعِهِ الْأَلِفُ نِيَابَةً عَنِ الضَّمَّةِ لِأَنَّهُ مُثَنًّى${nunNote}`;
          signBn =
            lang === 'en'
              ? 'dual noun, so its nominative sign is Alif (ا) instead of Damma'
              : lang === 'zh'
                ? '双数名词，主格标志以 ا 代替合口符（Damma）'
                : 'মুসান্না (দ্বিবচন) হওয়ায় দম্মাহ-র পরিবর্তে রাফ-এর চিহ্ন আলিফ (ا)';
        } else if (isAsmaKhamsah && bareForm.endsWith('و')) {
          signAr = 'وَعَلَامَةُ رَفْعِهِ الْوَاوُ نِيَابَةً عَنِ الضَّمَّةِ لِأَنَّهُ مِنَ الْأَسْمَاءِ الْخَمْسَةِ';
          signBn =
            lang === 'en'
              ? 'one of the Five Nouns (Asma al-Khamsah), marked nominative by Waw (و)'
              : lang === 'zh'
                ? '五大名词（Asma al-Khamsah）之一，主格标志为 و'
                : 'আসমা-উল খামসাহ হওয়ায় দম্মাহ-র পরিবর্তে রাফ-এর চিহ্ন ওয়াও (و)';
        } else if (isMaqsur) {
          signAr = 'وَعَلَامَةُ رَفْعِهِ الضَّمَّةُ الْمُقَدَّرَةُ عَلَى الْأَلِفِ مَنَعَ مِنْ ظُهُورِهَا التَّعَذُّرُ (اِسْمٌ مَقْصُورٌ)';
          signBn =
            lang === 'en'
              ? 'Ism Maqsur ending in Alif, carrying an implied Damma (Muqaddarah)'
              : lang === 'zh'
                ? '以长艾利夫结尾的缩尾名词（Maqsur），主格为隐含合口符（Muqaddarah）'
                : 'ইসমে মাকসূর হওয়ায় তা\'আযযুর-এর কারণে রাফ-এর চিহ্ন দম্মাহ মুকাদ্দারাহ (উহ্য পেশ)';
        } else if (isManqus) {
          signAr = 'وَعَلَامَةُ رَفْعِهِ الضَّمَّةُ الْمُقَدَّرَةُ عَلَى الْيَاءِ مَنَعَ مِنْ ظُهُورِهَا الثِّقَلُ (اِسْمٌ مَنْقُوصٌ)';
          signBn =
            lang === 'en'
              ? 'Ism Manqus ending in Ya, carrying an implied Damma (Muqaddarah)'
              : lang === 'zh'
                ? '以 ي 结尾的缺尾名词（Manqus），主格为隐含合口符（Muqaddarah）'
                : 'ইসমে মানকূস হওয়ায় সিকাল-এর কারণে রাফ-এর চিহ্ন দম্মাহ মুকাদ্দারাহ (উহ্য পেশ)';
        } else {
          signAr = 'وَعَلَامَةُ رَفْعِهِ الضَّمَّةُ الظَّاهِرَةُ فِي آخِرِهِ';
          signBn =
            lang === 'en'
              ? 'marked nominative by an explicit final Damma'
              : lang === 'zh'
                ? '主格标志为词尾显性合口符（Damma）'
                : 'রাফ-এর চিহ্ন শেষ অক্ষরে স্পষ্ট দম্মাহ (পেশ)';
        }
      } else if (mainFeats.includes('ACC')) {
        caseAr = 'مَنْصُوبٌ';
        if (syntacticRole?.key === 'ism_inna') {
          ajurRoleNoteAr = 'اِسْمُ إِنَّ (أَوْ أَخَوَاتِهَا) ';
        } else if (syntacticRole?.key === 'ism_inna_muakhkhar') {
          ajurRoleNoteAr = 'اِسْمُ إِنَّ مُؤَخَّرٌ ';
        } else if (syntacticRole?.key === 'khabar_kaan') {
          ajurRoleNoteAr = 'خَبَرُ كَانَ ';
        } else if (syntacticRole?.key === 'maful_bihi') {
          ajurRoleNoteAr = 'مَفْعُولٌ بِهِ ';
        } else if (syntacticRole?.key === 'maful_mutlaq') {
          ajurRoleNoteAr = 'مَفْعُولٌ مُطْلَقٌ ';
        } else if (syntacticRole?.key === 'hal') {
          ajurRoleNoteAr = 'حَالٌ ';
        } else if (syntacticRole?.key === 'munada') {
          ajurRoleNoteAr = 'مُنَادًى ';
        } else if (syntacticRole?.key === 'zarf') {
          ajurRoleNoteAr = 'ظَرْفٌ ';
        } else if (syntacticRole?.key === 'matuf') {
          ajurRoleNoteAr = 'مَعْطُوفٌ ';
        } else if (syntacticRole?.key === 'badal') {
          ajurRoleNoteAr = 'بَدَلٌ ';
        } else if (syntacticRole?.key === 'nact' || (specPos === 'ADJ' && prevWordIsAcc)) {
          ajurRoleNoteAr = 'نَعْتٌ (صِفَةٌ) ';
        } else if (prevWordIsInna) {
          ajurRoleNoteAr = 'اِسْمُ إِنَّ (أَوْ أَخَوَاتِهَا) ';
        }
        if (isSoundMP) {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ نَصْبِهِ الْيَاءُ نِيَابَةً عَنِ الْفَتْحَةِ لِأَنَّهُ جَمْعُ مُذَكَّرٍ سَالِمٌ${nunNote}`;
          signBn =
            lang === 'en'
              ? 'sound masculine plural, so its accusative sign is Ya (ي) instead of Fatha'
              : lang === 'zh'
                ? '规则阳性复数，宾格标志以 ي 代替开口符（Fatha）'
                : 'জামা মুযাক্কার সালিম হওয়ায় ফাতহাহ-র পরিবর্তে নাসবের চিহ্ন ইয়া (ي)';
        } else if (numGender === 'MP') {
          signAr = 'وَعَلَامَةُ نَصْبِهِ الْفَتْحَةُ الظَّاهِرَةُ فِي آخِرِهِ لِأَنَّهُ جَمْعُ تَكْسِيرٍ';
          signBn =
            lang === 'en'
              ? 'broken plural, marked accusative by an explicit final Fatha'
              : lang === 'zh'
                ? '破碎复数，宾格标志为词尾显性开口符（Fatha）'
                : 'জামা তাকসীর (ভগ্ন বহুবচন) হওয়ায় নাসবের চিহ্ন স্পষ্ট ফাতহাহ (যবর)';
        } else if (numGender === 'FP') {
          signAr = 'وَعَلَامَةُ نَصْبِهِ الْكَسْرَةُ نِيَابَةً عَنِ الْفَتْحَةِ لِأَنَّهُ جَمْعُ مُؤَنَّثٍ سَالِمٌ';
          signBn =
            lang === 'en'
              ? 'sound feminine plural, marked accusative by Kasra instead of Fatha'
              : lang === 'zh'
                ? '规则阴性复数，宾格标志以齐齿符（Kasra）代替开口符（Fatha）'
                : 'জামা মুয়ান্নাস সালিম (নিয়মিত স্ত্রী-বহুবচন) হওয়ায় ফাতহাহ (যবর)-র পরিবর্তে কাসরাহ (যের) দ্বারা মানসুব';
        } else if (numGender === 'D') {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ نَصْبِهِ الْيَاءُ نِيَابَةً عَنِ الْفَتْحَةِ لِأَنَّهُ مُثَنًّى${nunNote}`;
          signBn =
            lang === 'en'
              ? 'dual noun, so its accusative sign is Ya (ي) instead of Fatha'
              : lang === 'zh'
                ? '双数名词，宾格标志以 ي 代替开口符（Fatha）'
                : 'মুসান্না (দ্বিবচন) হওয়ায় ফাতহাহ-র পরিবর্তে নাসবের চিহ্ন ইয়া (ي)';
        } else if (isAsmaKhamsah && bareForm.endsWith('ا')) {
          signAr = 'وَعَلَامَةُ نَصْبِهِ الْأَلِفُ نِيَابَةً عَنِ الْفَتْحَةِ لِأَنَّهُ مِنَ الْأَسْمَاءِ الْخَمْسَةِ';
          signBn =
            lang === 'en'
              ? 'one of the Five Nouns (Asma al-Khamsah), marked accusative by Alif (ا)'
              : lang === 'zh'
                ? '五大名词（Asma al-Khamsah）之一，宾格标志为 ا'
                : 'আসমা-উল খামসাহ হওয়ায় ফাতহাহ-র পরিবর্তে নাসবের চিহ্ন আলিফ (ا)';
        } else if (isMaqsur) {
          signAr = 'وَعَلَامَةُ نَصْبِهِ الْفَتْحَةُ الْمُقَدَّرَةُ عَلَى الْأَلِفِ مَنَعَ مِنْ ظُهُورِهَا التَّعَذُّرُ (اِسْمٌ مَقْصُورٌ)';
          signBn =
            lang === 'en'
              ? 'Ism Maqsur ending in Alif, carrying an implied Fatha (Muqaddarah)'
              : lang === 'zh'
                ? '缩尾名词（Maqsur），宾格为隐含开口符（Muqaddarah）'
                : 'ইসমে মাকসূর হওয়ায় নাসবের চিহ্ন ফাতহাহ মুকাদ্দারাহ (উহ্য যবর)';
        } else {
          signAr = 'وَعَلَامَةُ نَصْبِهِ الْفَتْحَةُ الظَّاهِرَةُ فِي آخِرِهِ';
          signBn =
            lang === 'en'
              ? 'marked accusative by an explicit final Fatha'
              : lang === 'zh'
                ? '宾格标志为词尾显性开口符（Fatha）'
                : 'নাসবের চিহ্ন শেষ অক্ষরে স্পষ্ট ফাতহাহ (যবর)';
        }
      } else if (mainFeats.includes('GEN')) {
        caseAr = 'مَخْفُوضٌ (مَجْرُورٌ)';
        if (syntacticRole?.key === 'ism_majrur' || hasPrepPrefix || prevWordIsPrep) {
          ajurRoleNoteAr = 'بِحَرْفِ الْخَفْضِ ';
        } else if (syntacticRole?.key === 'mudaf_ilayhi') {
          ajurRoleNoteAr = 'بِالْإِضَافَةِ (مُضَافٌ إِلَيْهِ) ';
        } else if (syntacticRole?.key === 'nact' || (specPos === 'ADJ' && prevWordIsGen)) {
          ajurRoleNoteAr = 'نَعْتٌ (صِفَةٌ) ';
        } else if (syntacticRole?.key === 'matuf') {
          ajurRoleNoteAr = 'مَعْطُوفٌ ';
        } else if (syntacticRole?.key === 'badal') {
          ajurRoleNoteAr = 'بَدَلٌ ';
        }
        if (isSoundMP) {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ خَفْضِهِ الْيَاءُ نِيَابَةً عَنِ الْكَسْرَةِ لِأَنَّهُ جَمْعُ مُذَكَّرٍ سَالِمٌ${nunNote}`;
          signBn =
            lang === 'en'
              ? 'sound masculine plural, so its genitive sign is Ya (ي) instead of Kasra'
              : lang === 'zh'
                ? '规则阳性复数，属格标志以 ي 代替齐齿符（Kasra）'
                : 'জামা মুযাক্কার সালিম হওয়ায় কাসরাহ-র পরিবর্তে খাফদ (জার)-এর চিহ্ন ইয়া (ي)';
        } else if (isDiptoteGen) {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْفَتْحَةُ نِيَابَةً عَنِ الْكَسْرَةِ لِأَنَّهُ اسْمٌ لَا يَنْصَرِفُ (مَمْنُوعٌ مِنَ الصَّرْفِ)';
          signBn =
            lang === 'en'
              ? 'diptote noun (Mamnu min al-Sarf), marked genitive by Fatha instead of Kasra'
              : lang === 'zh'
                ? '二格变词（Mamnu min al-Sarf），属格标志以开口符（Fatha）代替齐齿符（Kasra）'
                : 'গাইর মুনসারিফ (যার ওপর কাসরাহ বসে না) হওয়ায় কাসরাহ-র পরিবর্তে খাফদ (জার)-এর চিহ্ন ফাতহাহ (যবর)';
        } else if (numGender === 'MP') {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْكَسْرَةُ الظَّاهِرَةُ فِي آخِرِهِ لِأَنَّهُ جَمْعُ تَكْسِيرٍ';
          signBn =
            lang === 'en'
              ? 'broken plural, marked genitive by an explicit final Kasra'
              : lang === 'zh'
                ? '破碎复数，属格标志为词尾显性齐齿符（Kasra）'
                : 'জামা তাকসীর (ভগ্ন বহুবচন) হওয়ায় খাফদ (জার)-এর চিহ্ন স্পষ্ট কাসরাহ (যের)';
        } else if (numGender === 'D') {
          const nunNote = endsWithNun
            ? ' - وَالنُّونُ عِوَضٌ عَنِ التَّنْوِينِ فِي الِاسْمِ الْمُفْرَدِ'
            : ' - وَحُذِفَتِ النُّونُ لِلْإِضَافَةِ';
          signAr = `وَعَلَامَةُ خَفْضِهِ الْيَاءُ نِيَابَةً عَنِ الْكَسْرَةِ لِأَنَّهُ مُثَنًّى${nunNote}`;
          signBn =
            lang === 'en'
              ? 'dual noun, so its genitive sign is Ya (ي) instead of Kasra'
              : lang === 'zh'
                ? '双数名词，属格标志以 ي 代替齐齿符（Kasra）'
                : 'মুসান্না (দ্বিবচন) হওয়ায় কাসরাহ-র পরিবর্তে খাফদ (জার)-এর চিহ্ন ইয়া (ي)';
        } else if (isAsmaKhamsah && bareForm.endsWith('ي')) {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْيَاءُ نِيَابَةً عَنِ الْكَسْرَةِ لِأَنَّهُ مِنَ الْأَسْمَاءِ الْخَمْسَةِ';
          signBn =
            lang === 'en'
              ? 'one of the Five Nouns (Asma al-Khamsah), marked genitive by Ya (ي)'
              : lang === 'zh'
                ? '五大名词（Asma al-Khamsah）之一，属格标志为 ي'
                : 'আসমা-উল খামসাহ হওয়ায় কাসরাহ-র পরিবর্তে খাফদ (জার)-এর চিহ্ন ইয়া (ي)';
        } else if (isMaqsur) {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْكَسْرَةُ الْمُقَدَّرَةُ عَلَى الْأَلِفِ مَنَعَ مِنْ ظُهُورِهَا التَّعَذُّرُ (اِسْمٌ مَقْصُورٌ)';
          signBn =
            lang === 'en'
              ? 'Ism Maqsur ending in Alif, carrying an implied Kasra (Muqaddarah)'
              : lang === 'zh'
                ? '缩尾名词（Maqsur），属格为隐含齐齿符（Muqaddarah）'
                : 'ইসমে মাকসূর হওয়ায় তা\'আযযুর-এর কারণে খাফদ (জার)-এর চিহ্ন কাসরাহ মুকাদ্দারাহ (উহ্য যের)';
        } else if (isManqus) {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْكَسْرَةُ الْمُقَدَّرَةُ عَلَى الْيَاءِ مَنَعَ مِنْ ظُهُورِهَا الثِّقَلُ (اِسْمٌ مَنْقُوصٌ)';
          signBn =
            lang === 'en'
              ? 'Ism Manqus ending in Ya, carrying an implied Kasra (Muqaddarah)'
              : lang === 'zh'
                ? '缺尾名词（Manqus），属格为隐含齐齿符（Muqaddarah）'
                : 'ইসমে মানকূস হওয়ায় সিকাল-এর কারণে খাফদ (জার)-এর চিহ্ন কাসরাহ মুকাদ্দারাহ (উহ্য যের)';
        } else {
          signAr = 'وَعَلَامَةُ خَفْضِهِ الْكَسْرَةُ الظَّاهِرَةُ فِي آخِرِهِ';
          signBn =
            lang === 'en'
              ? 'marked genitive by an explicit final Kasra'
              : lang === 'zh'
                ? '属格标志为词尾显性齐齿符（Kasra）'
                : 'খাফদ (জার)-এর চিহ্ন শেষ অক্ষরে স্পষ্ট কাসরাহ (যের)';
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
        const effectivePosAr =
          specPos === 'ADJ' && ajurRoleNoteAr.trim().startsWith('نَعْتٌ')
            ? ''
            : partOfSpeechAr;
        irabClausesAr.push(
          `${seg.form} : ${effectivePosAr} ${ajurRoleNoteAr}${caseAr} ${signAr}`.replace(/\s+/g, ' ').trim()
        );
      }

      if (lang !== 'ar') {
        bnNotes.push(
          lang === 'en'
            ? `Core word "${seg.form}" is ${partOfSpeechBn}${
                caseLabelBn ? ` — ${caseLabelBn}` : ''
              }${signBn ? `; ${signBn}` : ''}`
            : lang === 'zh'
              ? `核心词“${seg.form}”为${partOfSpeechBn}${
                  caseLabelBn ? ` —— ${caseLabelBn}` : ''
                }${signBn ? `；${signBn}` : ''}`
              : `মূল কালিমাহ (শব্দ) "${seg.form}" হলো ${partOfSpeechBn}${
                  caseLabelBn ? ` — ${caseLabelBn}` : ''
                }${signBn ? `; ${signBn}` : ''}`
        );
      }
    }
  }

  // Add latent (Mustatir) subject pronoun if verb had no attached subject suffix
  if (isVerb && !attachedSubjectFound) {
    const latent = pgnTag ? LATENT_PRONOUN_AR[pgnTag] : undefined;
    if (latent) {
      const roleAr = isPassive ? 'وَنَائِبُ الْفَاعِلِ' : 'وَالْفَاعِلُ';
      const roleBn = isPassive ? 'নায়েবে ফা\'ইল (কর্মকর্তা)' : 'ফা\'ইল (কর্তা)';
      const roleEn = isPassive ? "deputy subject (Na'ib Fa'il)" : "subject (Fa'il)";
      const roleZh = isPassive ? '代主语（Na\'ib Fa\'il）' : '主语（Fa\'il）';
      const jawazanOrWujuban =
        pgnTag === '3MS' || pgnTag === '3FS' ? 'جَوَازًا' : 'وُجُوبًا';
      const jawazanBn =
        jawazanOrWujuban === 'جَوَازًا' ? 'জাওয়াযান (ঐচ্ছিকভাবে)' : 'উজূবান (আবশ্যিকভাবে)';
      const jawazanEn =
        jawazanOrWujuban === 'جَوَازًا' ? 'optionally (Jawazan)' : 'obligatorily (Wujuban)';
      const jawazanZh =
        jawazanOrWujuban === 'جَوَازًا' ? '可省略性隐藏（Jawazan）' : '必隐藏（Wujuban）';
      irabClausesAr.push(
        `${roleAr} ضَمِيرٌ مُسْتَتِرٌ ${jawazanOrWujuban} تَقْدِيرُهُ (${latent.ar})`
      );
      if (lang !== 'ar') {
        bnNotes.push(
          lang === 'en'
            ? `Its ${roleEn} is an implied latent pronoun ${jawazanEn}: "${latent.en}"`
            : lang === 'zh'
              ? `其${roleZh}为隐藏代词（Mustatir），属${jawazanZh}：“${latent.zh}”`
              : `এর ${roleBn} দমির মুসতাতির — ${jawazanBn} উহ্য সর্বনাম: "${latent.bn}"`
        );
      }
    }
  }

  // Contextual sentence I'rab line (Ajurrumiyyah clause connection)
  if (isVerb && prevWordIsRel) {
    irabClausesAr.push('وَالْجُمْلَةُ صِلَةُ الْمَوْصُولِ لَا مَحَلَّ لَهَا مِنَ الْإِعْرَابِ');
    if (lang !== 'ar') {
      bnNotes.push(
        lang === 'en'
          ? 'Following a relative pronoun, this clause acts as Silat al-Mawsul (relative clause) with no independent case position'
          : lang === 'zh'
            ? '位于关系代词之后，此分句构成关系从句（Silat al-Mawsul），无独立格位'
            : 'পূর্ববর্তী ইসমে মাওসূল (الَّذِي/الَّذِينَ)-এর পরে আসায় এই অংশটি "সিলাতুল মাওসূল" (সম্বন্ধ-বাক্যাংশ), যার স্বাধীন ই\'রাব-স্থান (محل) নেই'
      );
    }
  } else if ((hasPrepPrefix || prevWordIsPrep) && grammaticalCase === 'majrur') {
    irabClausesAr.push('وَشِبْهُ الْجُمْلَةِ (الْجَارُّ وَالْمَجْرُورُ) مُتَعَلِّقٌ بِمَا قَبْلَهُ');
    if (lang !== 'ar') {
      bnNotes.push(
        lang === 'en'
          ? 'The prepositional phrase (Jarr & Majrur / Shibhu Jumla) links syntactically to the preceding element'
          : lang === 'zh'
            ? '介词属格短语（Jarr & Majrur / 准句）在句法上依附于前文成分'
            : 'জার-মাজরুর · শিবহু জুমলা (অব্যয়যুক্ত পদগুচ্ছ) মিলিতভাবে পূর্ববর্তী পদের সাথে মুতাআল্লিক (সম্পর্কযুক্ত)'
      );
    }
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
      if (seg.feats.includes('DIST')) {
        alAsrView.push({
          segmentText: seg.form,
          grammaticalCase: 'mabni',
          halAlKalimah: 'لَامُ الْبُعْدِ (حَرْفٌ)',
        });
        continue;
      }
      if (seg.feats.includes('ADDR')) {
        alAsrView.push({
          segmentText: seg.form,
          grammaticalCase: 'mabni',
          halAlKalimah: 'كَافُ الْخِطَابِ (حَرْفٌ)',
        });
        continue;
      }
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
        pgnTag,
        lang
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
        reasonKind: 'sabab',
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
              ? 'حَذْفُ النُّونِ (ن)'
              : rootNature?.isNaqis
                ? `حَذْفُ حَرْفِ الْعِلَّةِ (${getDeletedWeakLetter(seg.form, lemTag, rootNature)})`
                : 'ـْ',
            reasonPrefix: isPluralImpv ? 'لِأَنَّ مُضَارِعَهُ ' : 'لِأَنَّهُ ',
            reasonHighlight: isPluralImpv
              ? 'مِنَ الْأَفْعَالِ الْخَمْسَةِ'
              : rootNature?.isNaqis
                ? 'مُعْتَلُّ الْآخِرِ'
                : 'صَحِيحُ الْآخِرِ',
            reasonKind: 'sabab',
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
              reasonKind: 'sabab',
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
              reasonKind: 'sabab',
            });
          } else if (mainFeats.includes('MOOD:SUBJ')) {
            alAsrView.push({
              segmentText: displaySegText,
              grammaticalCase: 'mansub',
              halAlKalimah: verbHal,
              hukmuha: 'مَنْصُوبٌ',
              alamatuha: isAfalKhamsah
                ? 'حَذْفُ النُّونِ (ن)'
                : endsWithWeakAlif
                  ? 'ـَ (مُقَدَّرَةٌ)'
                  : 'ـَ',
              reasonPrefix: 'لِأَنَّهُ ',
              reasonHighlight: isAfalKhamsah
                ? 'مِنَ الْأَفْعَالِ الْخَمْسَةِ'
                : endsWithWeakAlif
                  ? 'مُعْتَلُّ الْآخِرِ'
                  : 'صَحِيحُ الْآخِرِ',
              reasonKind: 'sabab',
            });
          } else if (mainFeats.includes('MOOD:JUS')) {
            alAsrView.push({
              segmentText: displaySegText,
              grammaticalCase: 'majzum',
              halAlKalimah: verbHal,
              hukmuha: 'مَجْزُومٌ',
              alamatuha: isAfalKhamsah
                ? 'حَذْفُ النُّونِ (ن)'
                : rootNature?.isNaqis
                  ? `حَذْفُ حَرْفِ الْعِلَّةِ (${getDeletedWeakLetter(seg.form, lemTag, rootNature)})`
                  : 'ـْ',
              reasonPrefix: 'لِأَنَّهُ ',
              reasonHighlight: isAfalKhamsah
                ? 'مِنَ الْأَفْعَالِ الْخَمْسَةِ'
                : rootNature?.isNaqis
                  ? 'مُعْتَلُّ الْآخِرِ'
                  : 'صَحِيحُ الْآخِرِ',
              reasonKind: 'sabab',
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
          const isSoundMP = numGender === 'MP' && /(?:ون|ين|[وي])$/.test(bareForm);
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
            !isSoundMP &&
            numGender !== 'D' &&
            numGender !== 'FP' &&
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

          const prevWordRawStem =
            alignedIdx > 0
              ? stripQpcDotGlyphs(
                  (ayahWords[alignedIdx - 1] ?? []).find(([, , featStr]) => {
                    const fs = featStr ? featStr.split('|') : [];
                    return !fs.includes('PREF') && !fs.includes('SUFF');
                  })?.[0] ?? ''
                )
              : '';
          const prevWordHasTanween = /[\u064B\u064C\u064D]/.test(prevWordRawStem);
          const isMudafIlayhi =
            isGen &&
            !hasPrepPrefix &&
            !prevWordIsPrep &&
            specPos !== 'ADJ' &&
            !mainFeats.includes('ADJ') &&
            !prevWordHasTanween &&
            Boolean(
              prevWordMeta?.pos === 'N' &&
                !prevWordHasDet &&
                !prevWordMeta.feats.includes('PRON') &&
                !prevWordMeta.feats.includes('PN') &&
                !prevWordMeta.feats.includes('INDEF') &&
                !prevWordMeta.feats.includes('DEM') &&
                !prevWordMeta.feats.includes('REL')
            );

          let halNoun = isNom
            ? 'اِسْمٌ مَرْفُوعٌ'
            : isAcc
              ? 'اِسْمٌ مَنْصُوبٌ'
              : 'اِسْمٌ مَجْرُورٌ';

          if (syntacticRole) {
            halNoun = syntacticRole.halAr;
          } else if (isAcc && prevWordIsInna) {
            halNoun = 'اسْمُ إِنَّ';
          } else if (specPos === 'ADJ' || mainFeats.includes('ADJ')) {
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

          const hasNounPossessiveSuffix =
            mainSeg.pos === 'N' &&
            parsedSegs.some(
              (s) => s.isSuff && (s.pos === 'PRON' || s.feats.includes('PRON'))
            );
          const nextSegsForMudaf =
            alignedIdx >= 0 && alignedIdx + 1 < ayahWords.length
              ? ayahWords[alignedIdx + 1]
              : [];
          const nextMetaForMudaf = nextSegsForMudaf.length
            ? getWordMainMeta(nextSegsForMudaf)
            : null;
          const nextHasBlockingPref = nextSegsForMudaf.some(([, , featStr]) => {
            const fs = featStr ? featStr.split('|') : [];
            return (
              fs.includes('PREF') &&
              (fs.includes('CONJ') ||
                fs.includes('P') ||
                fs.includes('PRP') ||
                fs.includes('REM'))
            );
          });
          const nextHasDet = nextSegsForMudaf.some(([, , featStr]) =>
            (featStr ? featStr.split('|') : []).includes('DET')
          );
          const currHasTanween = /[\u064B\u064C\u064D]/.test(seg.form);
          const isFallbackMudafByNext = Boolean(
            mainSeg.pos === 'N' &&
              !hasDetPrefix &&
              !currHasTanween &&
              !mainFeats.includes('INDEF') &&
              !mainFeats.includes('PN') &&
              !mainFeats.includes('PRON') &&
              !mainFeats.includes('DEM') &&
              !mainFeats.includes('REL') &&
              nextMetaForMudaf &&
              !nextHasBlockingPref &&
              !(nextMetaForMudaf.feats.includes('ADJ') && !nextHasDet && !nextMetaForMudaf.feats.includes('PN')) &&
              ((nextMetaForMudaf.feats.includes('GEN') &&
                !nextMetaForMudaf.feats.includes('NOM') &&
                !nextMetaForMudaf.feats.includes('ACC')) ||
                ((nextMetaForMudaf.feats.includes('PRON') ||
                  nextMetaForMudaf.feats.includes('DEM') ||
                  nextMetaForMudaf.feats.includes('REL')) &&
                  !nextMetaForMudaf.feats.includes('NOM') &&
                  !nextMetaForMudaf.feats.includes('ACC') &&
                  !nextMetaForMudaf.feats.includes('GEN')))
          );
          if (!syntacticRole && (hasNounPossessiveSuffix || isFallbackMudafByNext)) {
            halNoun =
              halNoun === 'اِسْمٌ مَجْرُورٌ'
                ? 'مُضَافٌ'
                : halNoun.includes('مُضَافٌ')
                  ? halNoun
                  : `${halNoun}، مُضَافٌ`;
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
          let reasonKind: 'adad' | 'sabab' = 'adad';

          if (isSoundMP) {
            signCell = isNom ? 'و' : 'ي';
            reasonHighlight = 'جَمْعُ الْمُذَكَّرِ السَّالِمُ';
          } else if (isDiptoteGen) {
            signCell = 'ـَ';
            reasonHighlight = 'مَمْنُوعٌ مِنَ الصَّرْفِ';
            reasonKind = 'sabab';
          } else if (numGender === 'MP') {
            signCell = isNom ? 'ـُ' : isAcc ? 'ـَ' : 'ـِ';
            reasonHighlight = 'جَمْعُ تَكْسِيرٍ';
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
            reasonKind = 'sabab';
          } else if (isMaqsur) {
            signCell = isNom
              ? 'ـُ (مُقَدَّرَةٌ)'
              : isAcc
                ? 'ـَ (مُقَدَّرَةٌ)'
                : 'ـِ (مُقَدَّرَةٌ)';
            reasonHighlight = 'اِسْمٌ مَقْصُورٌ';
            reasonKind = 'sabab';
          } else if (isManqus && (isNom || isGen)) {
            signCell = isNom ? 'ـُ (مُقَدَّرَةٌ)' : 'ـِ (مُقَدَّرَةٌ)';
            reasonHighlight = 'اِسْمٌ مَنْقُوصٌ';
            reasonKind = 'sabab';
          }

          alAsrView.push({
            segmentText: displaySegText,
            grammaticalCase: caseNoun,
            halAlKalimah: halNoun,
            hukmuha: hukmNoun,
            alamatuha: signCell,
            reasonPrefix,
            reasonHighlight,
            reasonKind,
          });
        } else if (mainFeats.includes('PRON') || specPos === 'PRON') {
          const barePron = normalizeBareArabic(seg.form);
          const isIyyaka = barePron.startsWith('ايا');
          const pronHukm = isIyyaka
            ? 'فِي مَحَلِّ نَصْبٍ'
            : syntacticRole?.key === 'ism_majrur' || syntacticRole?.key === 'mudaf_ilayhi'
              ? 'فِي مَحَلِّ جَرٍّ'
              : syntacticRole?.key === 'maful_bihi' ||
                  syntacticRole?.key === 'ism_inna' ||
                  syntacticRole?.key === 'khabar_kaan'
                ? 'فِي مَحَلِّ نَصْبٍ'
                : 'فِي مَحَلِّ رَفْعٍ';
          const pronCase: GrammaticalCaseType = isIyyaka
            ? 'mansub'
            : pronHukm === 'فِي مَحَلِّ جَرٍّ'
              ? 'majrur'
              : 'damir';
          alAsrView.push({
            segmentText: displaySegText,
            grammaticalCase: pronCase,
            halAlKalimah: syntacticRole ? syntacticRole.halAr : 'ضَمِيرٌ مُنْفَصِلٌ',
            hukmuha: pronHukm,
            reasonPrefix: 'لِأَنَّهُ ',
            reasonHighlight: 'ضَمِيرٌ مَبْنِيٌّ',
            reasonKind: 'sabab',
          });
        } else if ((specPos === 'DEM' || specPos === 'REL') && syntacticRole) {
          const mabniHukm =
            syntacticRole.key === 'ism_majrur' || syntacticRole.key === 'mudaf_ilayhi'
              ? 'فِي مَحَلِّ جَرٍّ'
              : syntacticRole.key === 'maful_bihi' ||
                  syntacticRole.key === 'ism_inna' ||
                  syntacticRole.key === 'ism_inna_muakhkhar' ||
                  syntacticRole.key === 'khabar_kaan' ||
                  syntacticRole.key === 'munada'
                ? 'فِي مَحَلِّ نَصْبٍ'
                : 'فِي مَحَلِّ رَفْعٍ';
          alAsrView.push({
            segmentText: displaySegText,
            grammaticalCase: 'mabni',
            halAlKalimah: syntacticRole.halAr,
            hukmuha: mabniHukm,
            reasonPrefix: 'لِأَنَّهُ ',
            reasonHighlight:
              specPos === 'DEM' ? 'اِسْمُ إِشَارَةٍ مَبْنِيٌّ' : 'اِسْمٌ مَوْصُولٌ مَبْنِيٌّ',
            reasonKind: 'sabab',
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
    if (lang !== 'ar') {
      morphNotesBn.push(
        lang === 'en'
          ? `Form & Tense: ${partOfSpeechBn}${pgnTag && PGN_EN[pgnTag] ? ` — ${PGN_EN[pgnTag]}` : ''}`
          : lang === 'zh'
            ? `词形与时态：${partOfSpeechBn}${pgnTag && PGN_ZH[pgnTag] ? ` —— ${PGN_ZH[pgnTag]}` : ''}`
            : `সিগাহ ও যামান (ক্রিয়ার রূপ ও কাল): ${partOfSpeechBn}${pgnTag && PGN_BN[pgnTag] ? ` — ${PGN_BN[pgnTag]}` : ''}`
      );
    }

    morphLinesAr.push(isPassive ? 'مَبْنِيٌّ لِلْمَجْهُولِ - مُتَصَرِّفٌ' : 'مَبْنِيٌّ لِلْمَعْلُومِ - مُتَصَرِّفٌ');
    if (lang !== 'ar') {
      morphNotesBn.push(
        lang === 'en'
          ? isPassive
            ? 'Voice: Passive voice (Mabni lil-Majhul), fully inflecting'
            : "Voice: Active voice (Mabni lil-Ma'lum), fully inflecting"
          : lang === 'zh'
            ? isPassive
              ? '语态：被动语态（Mabni lil-Majhul），完全屈折变化'
              : '语态：主动语态（Mabni lil-Ma\'lum），完全屈折变化'
            : isPassive
              ? 'সিগাহ: মাবনি লিল-মাজহূল (কর্মবাচ্য) এবং মুতাসাররিফ (রূপান্তরশীল)'
              : 'সিগাহ: মাবনি লিল-মা\'লূম (কর্তৃবাচ্য) এবং মুতাসাররিফ (রূপান্তরশীল)'
      );
    }

    if (rootNature) {
      morphLinesAr.push(`${rootNature.ar} : (${cleanWord})`);
      if (lang !== 'ar') {
        morphNotesBn.push(
          lang === 'en'
            ? `Root Classification: ${rootNature.en}`
            : lang === 'zh'
              ? `词根分类：${rootNature.zh}`
              : `হাপ্তে আকসাম (ধাতুর প্রকৃতি): ${rootNature.bn}`
        );
      }
    }

    const vf = vfTag || '1';
    if (MAZID_DESC[vf]) {
      morphLinesAr.push(MAZID_DESC[vf].ar);
      if (lang !== 'ar') {
        morphNotesBn.push(
          lang === 'en'
            ? `Augmentation: ${MAZID_DESC[vf].en}`
            : lang === 'zh'
              ? `词形派生：${MAZID_DESC[vf].zh}`
              : `তাজরীদ ও যিয়াদাহ (অক্ষর বৃদ্ধি): ${MAZID_DESC[vf].bn}`
        );
      }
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
      rootNature,
      lang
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
    if (sarfRule.ilalBn && lang !== 'ar') {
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
    if (lang !== 'ar') {
      morphNotesBn.push(
        lang === 'en'
          ? `Word Class: ${partOfSpeechBn}${
              defAr === 'مَعْرِفَةٌ' ? " — Definite (Ma'rifah)" : defAr === 'نَكِرَةٌ' ? ' — Indefinite (Nakirah)' : ''
            }`
          : lang === 'zh'
            ? `词类：${partOfSpeechBn}${
                defAr === 'مَعْرِفَةٌ' ? ' —— 确指（Ma\'rifah）' : defAr === 'نَكِرَةٌ' ? ' —— 泛指（Nakirah）' : ''
              }`
            : `কালিমাহর ধরন (শব্দ শ্রেণি): ${partOfSpeechBn}${
                defAr === 'مَعْرِفَةٌ' ? ' — মা\'রিফাহ (নির্দিষ্ট)' : defAr === 'نَكِرَةٌ' ? ' — নাকিরাহ (অনির্দিষ্ট)' : ''
              }`
      );
    }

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
      if (lang !== 'ar') {
        morphNotesBn.push(
          lang === 'en'
            ? grammaticalCase === 'mabni' || grammaticalCase === 'damir'
              ? 'Inflection: Indeclinable (Mabni — fixed ending)'
              : "Inflection: Declinable (Mu'rab — ending changes by grammatical case)"
            : lang === 'zh'
              ? grammaticalCase === 'mabni' || grammaticalCase === 'damir'
                ? '格位变化：固定不变词（Mabni）'
                : '格位变化：可格变词（Mu\'rab，词尾随句法成分变化）'
              : grammaticalCase === 'mabni' || grammaticalCase === 'damir'
                ? 'হালত (পরিবর্তনশীলতা): মাবনি (অপরিবর্তনীয় কাঠামো)'
                : 'হালত (পরিবর্তনশীলতা): মু\'রাব (বাক্যের অবস্থান ভেদে শেষের হরকত পরিবর্তিত হয়)'
        );
      }
    }

    if (rootNature) {
      morphLinesAr.push(`${rootNature.ar} : (${cleanWord})`);
      if (lang !== 'ar') {
        morphNotesBn.push(
          lang === 'en'
            ? `Root Classification: ${rootNature.en}`
            : lang === 'zh'
              ? `词根分类：${rootNature.zh}`
              : `হাপ্তে আকসাম (ধাতুর প্রকৃতি): ${rootNature.bn}`
        );
      }
    }

    if (vfTag && BAAB_SHORT_AR[vfTag]) {
      morphLinesAr.push(`مِنْ بَابِ: (${BAAB_SHORT_AR[vfTag]})`);
      if (lang !== 'ar') {
        morphNotesBn.push(
          lang === 'en'
            ? `Verb Form: ${BAAB_NAMES_EN[vfTag] || ''}`
            : lang === 'zh'
              ? `动词词式：${BAAB_NAMES_ZH[vfTag] || ''}`
              : `বাব (ক্রিয়া শ্রেণি): ${BAAB_NAMES[vfTag] || ''}`
        );
      }
    }
  }

  if (rootTag) {
    morphLinesAr.push(`مِنْ مَادَّةِ: (${rootTag})`);
    if (lang !== 'ar') {
      morphNotesBn.push(
        lang === 'en'
          ? `Root Letters: ${formatRootLetters(rootTag)}`
          : lang === 'zh'
            ? `词根字母：${formatRootLetters(rootTag)}`
            : `মাদ্দাহ (মূল ধাতু অক্ষর): ${formatRootLetters(rootTag)}`
      );
    }
  }

  const translitNote = wbw?.transliteration
    ? lang === 'en'
      ? `Transliteration: "${wbw.transliteration}". `
      : lang === 'ar'
        ? `النطق: "${wbw.transliteration}". `
        : lang === 'zh'
          ? `音译：“${wbw.transliteration}”。`
          : `উচ্চারণ: "${wbw.transliteration}"। `
    : '';
  const meaningBn =
    wbw?.meaningBn ||
    (lang === 'en'
      ? partOfSpeechBn
        ? `[${partOfSpeechBn}]`
        : 'Meaning unavailable'
      : lang === 'ar'
        ? partOfSpeechAr || 'كَلِمَةٌ قُرْآنِيَّةٌ'
        : lang === 'zh'
          ? partOfSpeechBn
            ? `[${partOfSpeechBn}]`
            : '暂无词义'
          : partOfSpeechBn
            ? `[${partOfSpeechBn}]`
            : 'অর্থ পাওয়া যায়নি');

  const clauseInfo = detectSentenceClauseInfo(ayahWords, target, alignedIdx, lang);
  const sentenceEnd = lang === 'en' || lang === 'ar' ? '.' : lang === 'zh' ? '。' : '।';
  const sentenceJoiner = lang === 'en' || lang === 'ar' ? '. ' : lang === 'zh' ? '；' : '। ';

  const synonyms = lookupSynonyms(synonymMap, mainSeg.pos, mainFeats, lemTag);
  const antonyms = lookupSynonyms(antonymMap, mainSeg.pos, mainFeats, lemTag);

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
      irabExplanationBn:
        lang === 'ar'
          ? translitNote.trim()
          : `${translitNote}${bnNotes.join(sentenceJoiner)}${bnNotes.length > 0 ? sentenceEnd : ''}`,
      morphologyArabic: morphLinesAr.join('\n'),
      morphologyExplanationBn:
        morphNotesBn.length > 0
          ? `${morphNotesBn.join(sentenceJoiner)}${sentenceEnd}`
          : undefined,
      clauseInfo,
      alAsrView: alAsrView.length > 0 ? alAsrView : undefined,
      synonyms,
      antonyms,
    },
  };
}


