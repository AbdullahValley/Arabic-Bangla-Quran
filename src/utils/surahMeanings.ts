import type { MergedSurah, TafsirLanguage } from '../types/quran';
import { SURAH_NAMES_BY_ID } from './surahNames';

export interface SurahMeaningEntry {
  en: string;
  ar: string;
  zh: string;
}

export const SURAH_MEANINGS_BY_ID: Record<number, SurahMeaningEntry> = {
  1: { en: 'The Opening', ar: 'أم الكتاب / الافتتاح', zh: '开端' },
  2: { en: 'The Cow', ar: 'البقرة', zh: '黄牛' },
  3: { en: 'Family of Imran', ar: 'آل عمران', zh: '仪姆兰的家属' },
  4: { en: 'The Women', ar: 'النساء', zh: '妇女' },
  5: { en: 'The Table Spread', ar: 'المائدة', zh: '筵席' },
  6: { en: 'The Cattle', ar: 'الأنعام', zh: '牲畜' },
  7: { en: 'The Heights', ar: 'الأعراف', zh: '高处' },
  8: { en: 'The Spoils of War', ar: 'الأنفال', zh: '战利品' },
  9: { en: 'The Repentance', ar: 'التوبة', zh: '忏悔' },
  10: { en: 'Jonah', ar: 'النبي يونس', zh: '先知优努斯' },
  11: { en: 'Hud', ar: 'النبي هود', zh: '先知呼德' },
  12: { en: 'Joseph', ar: 'النبي يوسف', zh: '先知优素福' },
  13: { en: 'The Thunder', ar: 'الرعد', zh: '雷霆' },
  14: { en: 'Abraham', ar: 'النبي إبراهيم', zh: '先知易卜拉欣' },
  15: { en: 'The Rocky Tract', ar: 'وادي الحِجر', zh: '石谷' },
  16: { en: 'The Bee', ar: 'النحل', zh: '蜜蜂' },
  17: { en: 'The Night Journey', ar: 'الإسراء', zh: '夜行' },
  18: { en: 'The Cave', ar: 'الكهف', zh: '山洞' },
  19: { en: 'Mary', ar: 'مريم عليها السلام', zh: '麦尔彦' },
  20: { en: 'Ta-Ha', ar: 'الحروف المقطعة طه', zh: '塔哈' },
  21: { en: 'The Prophets', ar: 'الأنبياء', zh: '众先知' },
  22: { en: 'The Pilgrimage', ar: 'الحج', zh: '朝觐' },
  23: { en: 'The Believers', ar: 'المؤمنون', zh: '信士' },
  24: { en: 'The Light', ar: 'النور', zh: '光明' },
  25: { en: 'The Criterion', ar: 'الفرقان', zh: '准则' },
  26: { en: 'The Poets', ar: 'الشعراء', zh: '众诗人' },
  27: { en: 'The Ant', ar: 'النمل', zh: '蚂蚁' },
  28: { en: 'The Stories', ar: 'القصص', zh: '故事' },
  29: { en: 'The Spider', ar: 'العنكبوت', zh: '蜘蛛' },
  30: { en: 'The Romans', ar: 'الروم', zh: '罗马人' },
  31: { en: 'Luqman', ar: 'لقمان الحكيم', zh: '智者鲁格曼' },
  32: { en: 'The Prostration', ar: 'السجدة', zh: '叩头' },
  33: { en: 'The Combined Forces', ar: 'الأحزاب', zh: '同盟军' },
  34: { en: 'Sheba', ar: 'قوم سبأ', zh: '赛伯邑人' },
  35: { en: 'Originator', ar: 'فاطر السماوات', zh: '天地的创造者' },
  36: { en: 'Ya-Sin', ar: 'الحروف المقطعة يس', zh: '雅辛' },
  37: { en: 'Those Ranged in Ranks', ar: 'الملائكة الصافات', zh: '列班者' },
  38: { en: 'Sad', ar: 'الحرف المقطع ص', zh: '萨德' },
  39: { en: 'The Troops', ar: 'الجماعات والزمر', zh: '队伍' },
  40: { en: 'The Forgiver', ar: 'غافر الذنب', zh: '赦宥者' },
  41: { en: 'Explained in Detail', ar: 'آيات مفصلة', zh: '详述的经文' },
  42: { en: 'The Consultation', ar: 'الشورى', zh: '协商' },
  43: { en: 'The Ornaments of Gold', ar: 'زخرف الذهب', zh: '金饰' },
  44: { en: 'The Smoke', ar: 'الدخان', zh: '烟雾' },
  45: { en: 'The Crouching', ar: 'الجاثية على الركب', zh: '屈膝' },
  46: { en: 'The Wind-Curved Sandhills', ar: 'تلال الرمل / الأحقاف', zh: '沙丘' },
  47: { en: 'Muhammad', ar: 'النبي محمد ﷺ', zh: '先知穆罕默德' },
  48: { en: 'The Victory', ar: 'الفتح المبين', zh: '伟大的胜利' },
  49: { en: 'The Rooms', ar: 'الحجرات', zh: '寝室' },
  50: { en: 'Qaf', ar: 'الحرف المقطع ق', zh: '嘎弗' },
  51: { en: 'The Winnowing Winds', ar: 'الرياح الذاريات', zh: '扬起尘埃的风' },
  52: { en: 'The Mount', ar: 'جبل الطور', zh: '山岳' },
  53: { en: 'The Star', ar: 'النجم', zh: '星宿' },
  54: { en: 'The Moon', ar: 'القمر', zh: '月亮' },
  55: { en: 'The Beneficent', ar: 'الرحمن', zh: '至仁主' },
  56: { en: 'The Inevitable', ar: 'الواقعة / القيامة', zh: '必定发生的大事' },
  57: { en: 'The Iron', ar: 'الحديد', zh: '铁' },
  58: { en: 'The Pleading Woman', ar: 'المجادلة', zh: '辩诉的妇人' },
  59: { en: 'The Exile', ar: 'الحشر', zh: '放逐与集合' },
  60: { en: 'She That is to be Examined', ar: 'الممتحنة', zh: '受考验的妇人' },
  61: { en: 'The Ranks', ar: 'الصف', zh: '列阵' },
  62: { en: 'The Congregation', ar: 'الجمعة', zh: '聚礼' },
  63: { en: 'The Hypocrites', ar: 'المنافقون', zh: '伪信者' },
  64: { en: 'The Mutual Disillusion', ar: 'التغابن', zh: '相欺' },
  65: { en: 'The Divorce', ar: 'الطلاق', zh: '离婚' },
  66: { en: 'The Prohibition', ar: 'التحريم', zh: '禁戒' },
  67: { en: 'The Sovereignty', ar: 'الملك', zh: '国权' },
  68: { en: 'The Pen', ar: 'القلم', zh: '笔' },
  69: { en: 'The Reality', ar: 'الحاقة', zh: '真灾' },
  70: { en: 'The Ascending Stairways', ar: 'المعارج', zh: '天梯' },
  71: { en: 'Noah', ar: 'النبي نوح', zh: '先知努哈' },
  72: { en: 'The Jinn', ar: 'الجن', zh: '精灵' },
  73: { en: 'The Enshrouded One', ar: 'المزمل', zh: '披衣的人' },
  74: { en: 'The Cloaked One', ar: 'المدثر', zh: '盖被的人' },
  75: { en: 'The Resurrection', ar: 'القيامة', zh: '复活' },
  76: { en: 'The Man', ar: 'الإنسان', zh: '人' },
  77: { en: 'The Emissaries', ar: 'المرسلات', zh: '被派遣的天使' },
  78: { en: 'The Tidings', ar: 'النبأ العظيم', zh: '重大的消息' },
  79: { en: 'Those Who Drag Forth', ar: 'النازعات', zh: '急掣灵魂的天使' },
  80: { en: 'He Frowned', ar: 'عبس', zh: '皱眉' },
  81: { en: 'The Overthrowing', ar: 'التكوير', zh: '太阳黯黮' },
  82: { en: 'The Cleaving', ar: 'الانفطار', zh: '天体破裂' },
  83: { en: 'The Defrauding', ar: 'المطففين', zh: '称量不公者' },
  84: { en: 'The Sundering', ar: 'الانشقاق', zh: '天穹绽裂' },
  85: { en: 'The Mansions of the Stars', ar: 'البروج', zh: '星座十二宫' },
  86: { en: 'The Morning Star', ar: 'النجم الطارق', zh: '夜现的启明星' },
  87: { en: 'The Most High', ar: 'الأعلى', zh: '至尊的主' },
  88: { en: 'The Overwhelming', ar: 'الغاشية', zh: '笼罩一切的大灾' },
  89: { en: 'The Dawn', ar: 'الفجر', zh: '黎明' },
  90: { en: 'The City', ar: 'البلد الأمين', zh: '安宁的圣城' },
  91: { en: 'The Sun', ar: 'الشمس', zh: '太阳' },
  92: { en: 'The Night', ar: 'الليل', zh: '黑夜' },
  93: { en: 'The Morning Hours', ar: 'الضحى', zh: '上午的阳光' },
  94: { en: 'The Relief', ar: 'شرح الصدر', zh: '开拓胸襟' },
  95: { en: 'The Fig', ar: 'التين', zh: '无花果' },
  96: { en: 'The Clot', ar: 'العلق', zh: '血块' },
  97: { en: 'The Power', ar: 'ليلة القدر', zh: '高贵之夜' },
  98: { en: 'The Clear Proof', ar: 'البينة', zh: '明证' },
  99: { en: 'The Earthquake', ar: 'الزلزلة', zh: '大地震' },
  100: { en: 'The Courser', ar: 'الخيل العاديات', zh: '奔驰的战马' },
  101: { en: 'The Calamity', ar: 'القارعة', zh: '震撼人心的大难' },
  102: { en: 'The Rivalry in World Increase', ar: 'التكاثر', zh: '竞赛富庶' },
  103: { en: 'The Declining Day', ar: 'العصر', zh: '时光' },
  104: { en: 'The Traducer', ar: 'الهمزة', zh: '诽谤与嘲弄者' },
  105: { en: 'The Elephant', ar: 'أصحاب الفيل', zh: '象军' },
  106: { en: 'Quraysh', ar: 'قبيلة قريش', zh: '古莱氏族' },
  107: { en: 'The Small Kindnesses', ar: 'الماعون', zh: '日常什物' },
  108: { en: 'The Abundance', ar: 'نهر الكوثر', zh: '多福与仙池' },
  109: { en: 'The Disbelievers', ar: 'الكافرون', zh: '不信道的人们' },
  110: { en: 'The Divine Support', ar: 'النصر', zh: '真主的援助' },
  111: { en: 'The Palm Fiber', ar: 'المسد', zh: '棕绳与火焰' },
  112: { en: 'The Sincerity', ar: 'الإخلاص', zh: '忠诚与认主独一' },
  113: { en: 'The Daybreak', ar: 'الفلق', zh: '曙光' },
  114: { en: 'Mankind', ar: 'الناس', zh: '世人' },
};

export function getLocalizedSurahName(
  surahOrId: Pick<MergedSurah, 'id' | 'name'> | number,
  lang: TafsirLanguage,
  fallbackBnName?: string
): string {
  const id = typeof surahOrId === 'number' ? surahOrId : surahOrId.id;
  const bnName =
    typeof surahOrId === 'number' ? fallbackBnName ?? `সূরা ${id}` : surahOrId.name;
  const entry = SURAH_NAMES_BY_ID[id];
  if (!entry) return bnName;
  if (lang === 'en') return entry.en;
  if (lang === 'ar') return entry.ar;
  if (lang === 'zh') return entry.zh;
  return bnName;
}

export function getLocalizedSurahMeaning(
  surah: Pick<MergedSurah, 'id' | 'nameMeaning'>,
  lang: TafsirLanguage
): string {
  if (lang === 'bn') return surah.nameMeaning;
  const entry = SURAH_MEANINGS_BY_ID[surah.id];
  if (!entry) return surah.nameMeaning;
  if (lang === 'en') return entry.en;
  if (lang === 'zh') return entry.zh;
  return entry.ar;
}

export function getLocalizedRevelationType(
  revelationType: string,
  lang: TafsirLanguage
): string {
  if (lang === 'bn') return revelationType;
  const isMakki = revelationType.includes('মাক্কী');
  if (lang === 'en') return isMakki ? 'Makki' : 'Madani';
  if (lang === 'zh') return isMakki ? '麦加降示' : '麦地那降示';
  return isMakki ? 'مكية' : 'مدنية';
}
