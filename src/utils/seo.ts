import type { TafsirLanguage } from '../types/quran.ts';
import { SURAH_NAMES_BY_ID } from './surahNames.ts';

export const SEO_LANGUAGES: readonly TafsirLanguage[] = ['bn', 'en', 'ar', 'zh'];

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface HowToGuide {
  name: string;
  description: string;
  steps: readonly { name: string; text: string }[];
}

export interface SurahSeoSummary {
  id: number;
  nameBn?: string;
  ayahCount?: number;
}

export interface ComputedSeoMetadata {
  lang: TafsirLanguage;
  dir: 'ltr' | 'rtl';
  ogLocale: string;
  ogLocaleAlternates: string[];
  siteName: string;
  title: string;
  description: string;
  keywords: string;
  imageAlt: string;
  canonicalUrl: string;
  imageUrl: string;
  alternates: { hreflang: string; href: string }[];
  jsonLdGraph: Record<string, unknown>;
}

const OG_LOCALE_BY_LANG: Record<TafsirLanguage, string> = {
  bn: 'bn_BD',
  en: 'en_US',
  ar: 'ar_SA',
  zh: 'zh_CN',
};

const HREFLANG_CODES_BY_LANG: Record<TafsirLanguage, readonly string[]> = {
  bn: ['bn', 'bn-BD'],
  en: ['en', 'en-US'],
  ar: ['ar', 'ar-SA'],
  zh: ['zh', 'zh-CN'],
};

const SITE_NAME_BY_LANG: Record<TafsirLanguage, string> = {
  bn: 'তাদাব্বুর কুরআনুল কারীম',
  en: 'Tadabbur Al Quran',
  ar: 'تدبّر القرآن الكريم',
  zh: '参悟尊贵古兰经',
};

const BASE_SEO_BY_LANG: Record<
  TafsirLanguage,
  {
    title: string;
    description: string;
    keywords: string;
    imageAlt: string;
    appDescription: string;
    features: string[];
  }
> = {
  bn: {
    title: 'তাদাব্বুর কুরআনুল কারীম — বাংলা তাফসির, আরবি গ্রামার ও পিডিএফ বই',
    description:
      'সূরা ও পারা অনুযায়ী পূর্ণাঙ্গ আরবি কুরআন পড়ুন, ৪ ভাষার মুখতাসার তাফসির (বাংলা, ইংরেজি, আরবি, চাইনিজ), শব্দে শব্দে আরবি গ্রামার (ইরাব) জানুন ও প্রিন্ট-রেডি B5/A5/A4 পিডিএফ বই ডাউনলোড করুন।',
    keywords:
      'তাদাব্বুর কুরআন, বাংলা কুরআন, আল কুরআন পিডিএফ ডাউনলোড, কুরআন বই তৈরি, মুখতাসার বাংলা তাফসির, আরবি গ্রামার ইরাব, নাস্তালিক কুরআন, মাদানী মুসহাফ, তাজউইদ কুরআন, বাংলাদেশ কুরআন অ্যাপ',
    imageAlt: 'তাদাব্বুর কুরআনুল কারীম — ডিজিটাল কুরআন ও পিডিএফ বই নির্মাতা',
    appDescription:
      'সূরা বাই সূরা পূর্ণাঙ্গ আল-কুরআন পাঠক, ৪ ভাষার মুখতাসার অনুবাদ, শব্দে শব্দে আরবি ব্যাকরণ (ইরাব ও সরফ), তিলাওয়াত অডিও প্লেয়ার এবং কাস্টম B5/A5/A4 প্রিন্ট-রেডি পিডিএফ বই নির্মাতা।',
    features: [
      'নাস্তালিক ও মাদানী উসমানি স্ক্রিপ্টে রঙিন তাজউইদসহ পূর্ণাঙ্গ ১১৪ সূরা ও ৬,২৩৬ আয়াতের কুরআন',
      'বাংলা, ইংরেজি, আরবি ও চাইনিজ মুখতাসার অনুবাদ ও তাফসির',
      'শব্দে শব্দে আরবি গ্রামার (একনজরে ইরাব ছক, সরফ, মাদ্দাহ, জুমলা ইসমিয়া/ফেলিয়া বিশ্লেষণ)',
      'অফলাইন আরবি সমার্থক শব্দ (المُتَرَادِفَاتُ — ৪৩০টি) ও বিপরীত শব্দ (الضِّدُّ — ২০৬টি) হরকতভেদে আলাদা',
      'কাস্টম B5, A5 ও A4 মাপে ইমেজ ও প্রিন্ট-রেডি টেক্সট PDF বই তৈরি ও ডাউনলোড',
      'একাধিক ক্বারীর তিলাওয়াত, অটো-স্ক্রল ও অফলাইন PWA সুবিধা',
    ],
  },
  en: {
    title: 'Tadabbur Al Quran — Read, Study Arabic Grammar & Download Custom PDF Book',
    description:
      'Read the Holy Quran online in Uthmani & Nastaleeq scripts with Mukhtasar Tafsir (English, Arabic, Bengali, Chinese), word-by-word Arabic grammar (I\'rab), audio recitation, and custom printable B5/A5/A4 PDF book builder.',
    keywords:
      'Tadabbur Al Quran, custom Quran PDF generator, printable Quran book B5 A5 A4, download Quran PDF, Mukhtasar Tafsir English, Arabic Quran grammar Irab word by word, Tajweed Quran online, US Quran study app',
    imageAlt: 'Tadabbur Al Quran — Interactive Quran Reader & Custom PDF Book Builder',
    appDescription:
      'Interactive Holy Quran web application featuring Uthmani and Nastaleeq scripts, Tajweed color-coding, 4-language Mukhtasar translations (English, Arabic, Bengali, Chinese), word-by-word I\'rab grammar analysis, recitation audio, and custom B5/A5/A4 printable PDF book export.',
    features: [
      'Complete 114-Surah (6,236-Ayah) Quran in Madinah Uthmani and Nastaleeq scripts with optional Tajweed colors',
      'Parallel Mukhtasar translations & commentary in English, Arabic, Bengali, and Simplified Chinese',
      'Word-by-word Quranic Arabic grammar (one-glance I\'rab table, Sarf morphology, root letters, Jumlah Ismiyyah/Fi\'liyyah clause detection)',
      'Curated offline Arabic synonyms (430 lemma sets) and antonyms (206 lemma sets) with diacritic-sensitive homograph precision',
      'Custom printable Quran PDF book generator in B5, A5, and A4 (Image PDF & selectable Text Print PDF)',
      'Verse-by-verse audio recitation, auto-scroll, bookmarks, and offline PWA installation',
    ],
  },
  ar: {
    title: 'تدبّر القرآن الكريم — التفسير المختصر وإعراب الكلمات وتصدير كتاب PDF',
    description:
      'اقرأ القرآن الكريم بالرسم العثماني والنستعليق بألوان التجويد مع التفسير المختصر بالعربية والإنجليزية والبنغالية والصينية، وإعراب القرآن كلمة بكلمة، والتلاوة الصوتية، وتصميم وتنزيل مصحف PDF للطباعة بمقاسات B5 وA5 وA4.',
    keywords:
      'تدبر القرآن الكريم, تحميل مصحف PDF للطباعة, تصميم كتاب قرآن PDF, التفسير المختصر, إعراب القرآن كلمة بكلمة, مصحف المدينة العثماني, تلاوة القرآن, القرآن الكريم السعودية',
    imageAlt: 'تدبّر القرآن الكريم — قارئ المصحف وإعراب الكلمات وصانع كتاب PDF',
    appDescription:
      'تطبيق ويب شامل للقرآن الكريم يدعم مصحف المدينة العثماني وخط النستعليق مع ألوان التجويد، والتفسير المختصر بأربع لغات (العربية، الإنجليزية، البنغالية، الصينية)، وإعراب الكلمات وصرفها، والتلاوة الصوتية، وتوليد مصحف PDF قابل للطباعة.',
    features: [
      'عرض المصحف الشريف كاملاً (114 سورة و6236 آية) بالرسم العثماني والخط النستعليق مع خيار التجويد الملون',
      'التفسير المختصر والترجمات بالعربية والإنجليزية والبنغالية والصينية',
      'تحليل نحوي وصرفي وجدول إعراب مبسّط لكل كلمة مع تحديد الجملة الاسمية والفعلية',
      'معجم غير متصل للمترادفات العربية (430 مدخلاً) والأضداد (206 مدخلاً) مع التمييز الدقيق بالتشكيل',
      'إنشاء وتنزيل مصحف PDF مخصص للطباعة بمقاسات B5 وA5 وA4 مع فهرس وترقيم صفحات',
      'استماع للتلاوات مع تمييز الكلمات، حفظ المفضلة، ودعم العمل دون إنترنت PWA',
    ],
  },
  zh: {
    title: '参悟尊贵古兰经 — 中文简明经注、逐词语法与定制 PDF 电子书下载',
    description:
      '在线诵读尊贵古兰经（麦地那奥斯曼体与纳斯塔利格体及泰吉威德配色），支持简体中文、阿拉伯语、英语、孟加拉语简明经注译文、逐词阿拉伯语语法解析、名家诵读音频，并可定制生成与下载 B5/A5/A4 可打印 PDF 书本。',
    keywords:
      '参悟古兰经, 古兰经中文版, 古兰经PDF下载, 定制古兰经电子书, 简明古兰经经注, 阿拉伯语语法解析, 古兰经在线阅读, 泰吉威德, 中文古兰经应用',
    imageAlt: '参悟尊贵古兰经 — 多语种古兰经阅读与定制 PDF 电子书生成器',
    appDescription:
      '全功能古兰经在线阅读与学习平台，支持麦地那奥斯曼体和纳斯塔利格体阿文原文、泰吉威德彩色标注、中文/阿语/英语/孟加拉语简明经注、逐词语法解析、音频跟读，以及支持目录页码的 B5/A5/A4 定制 PDF 书本导出。',
    features: [
      '支持麦地那奥斯曼体与纳斯塔利格体 114 章 6236 节完整阿文原文，及可选泰吉威德彩色标注',
      '提供简体中文、阿拉伯语、英语、孟加拉语《简明古兰经》经注译文同屏对照',
      '点击任意阿文词汇即可查看一览式句法格位表、词法、词根及名词句/动词句分析',
      '内置离线阿拉伯语近义词（430 组）与反义词（206 组）词典，按音符精确区分同形异义词',
      '支持定制生成并下载 B5、A5、A4 书籍版图像 PDF 与可复制打印版文本 PDF',
      '支持名家诵读音频逐节播放、自动滚屏、书签收藏与 PWA 离线安装',
    ],
  },
};

export const FAQ_ITEMS_BY_LANG: Record<TafsirLanguage, readonly FaqEntry[]> = {
  bn: [
    {
      question: 'তাদাব্বুর কুরআন থেকে কীভাবে কাস্টম পিডিএফ বই তৈরি ও ডাউনলোড করা যায়?',
      answer:
        'উপরের “কাস্টম কুরআন” অথবা সূচিপত্রের PDF বাটনে ক্লিক করে কাগজের মাপ (B5, A5 বা A4), মূল আরবি স্ক্রিপ্ট (নাস্তালিক বা মাদানী উসমানি), তাজউইদ রং এবং বাংলা, ইংরেজি, আরবি ও চাইনিজ অনুবাদের যেকোনো সমন্বয় বেছে নিয়ে পূর্ণাঙ্গ সূচিপত্র ও পৃষ্ঠা নম্বরসহ PDF তৈরি ও ডাউনলোড করা যায়।',
    },
    {
      question: 'ইমেজ PDF এবং প্রিন্ট / টেক্সট PDF-এর মধ্যে পার্থক্য কী?',
      answer:
        'ইমেজ PDF সরাসরি ব্রাউজারে রেন্ডার হয়ে উচ্চমানের (200/300/360 DPI) প্রিন্ট ও মোবাইল রিডিংয়ের জন্য ডাউনলোড হয়। আর প্রিন্ট / টেক্সট PDF সংস্করণটি ভেক্টর টেক্সট হিসেবে তৈরি হয়, যা থেকে লেখা কপি করা যায় এবং সরাসরি Save as PDF বা প্রিন্ট করা যায়।',
    },
    {
      question: 'এই অ্যাপে কোন কোন ভাষায় অনুবাদ ও তাফসির পাওয়া যায়?',
      answer:
        'একই সাথে ৪টি ভাষায়—বাংলা, ইংরেজি (English), আরবি (العربية) এবং চাইনিজ (中文)—মুখতাসার তাফসির ও অনুবাদ পড়া যায়। চাইলে একাধিক অনুবাদ পাশাপাশি ও ড্র্যাগ করে ক্রম সাজিয়ে পড়া এবং PDF-এ যুক্ত করা যায়।',
    },
    {
      question: 'কুরআনের প্রতিটি শব্দের আরবি গ্রামার (ইরাব) কীভাবে দেখা যায়?',
      answer:
        'গ্রামার মোড চালু করে যেকোনো আরবি শব্দের ওপর ক্লিক করলেই একনজরে শব্দের ইরাব ছক (حَالُ الْكَلِمَةِ، حُكْمُهَا، عَلَامَتُهَا ও কারণ), মূলের রূপ, মাদ্দাহ, সরফ রূপান্তর, মমনূ মিনাস সরফ ও জুমলা ইসমিয়া/ফেলিয়া বিশ্লেষণ পপআপে খুলে যায়।',
    },
    {
      question: 'কুরআনের শব্দের আরবি সমার্থক ও বিপরীত শব্দ কি অফলাইনে দেখা যায়?',
      answer:
        'হ্যাঁ, গ্রামার মডালে মূল রূপ ও মাদ্দাহর ঠিক উপরেই নির্বাচিত শব্দের ৩–৫টি কাছাকাছি আরবি সমার্থক শব্দ (المُتَرَادِفَاتُ — ৪৩০টি এন্ট্রি) এবং প্রযোজ্য ক্ষেত্রে ১–৩টি বিপরীত শব্দ (الضِّدُّ — ২০৬টি এন্ট্রি) সম্পূর্ণ অফলাইনে দেখানো হয়। হরকতভেদে ভিন্ন অর্থের শব্দ (যেমন جَنَّة বনাম جِنَّة, مَلِك বনাম مُلْك বনাম مَلَك) আলাদা রাখা হয়েছে এবং অব্যয়, সর্বনাম ও নামবাচক শব্দে এগুলো স্বয়ংক্রিয়ভাবে লুকিয়ে থাকে।',
    },
    {
      question: 'অ্যাপটি কি ইন্টারনেট ছাড়া অফলাইনে বা মোবাইল অ্যাপ হিসেবে ব্যবহার করা যায়?',
      answer:
        'হ্যাঁ, এটি একটি প্রগ্রেসিভ ওয়েব অ্যাপ (PWA)। মোবাইল বা কম্পিউটারের ব্রাউজার থেকে “Add to Home Screen / অ্যাপ ইনস্টল” করলে দ্রুত লোড ও অফলাইনে পড়ার সুবিধা পাওয়া যায়।',
    },
  ],
  en: [
    {
      question: 'How do I create and download a custom printable Quran PDF book?',
      answer:
        'Open the Custom Quran PDF builder from the header or index page, choose your paper size (B5 book format, A5 pocket size, or A4 print), toggle Arabic script (Nastaleeq or Madinah Uthmani) with optional Tajweed colors, select any combination of Bengali, English, Arabic, and Chinese Mukhtasar translations, preview live pages with Table of Contents, and download your custom PDF.',
    },
    {
      question: 'What is the difference between Image PDF and Print / Selectable Text PDF?',
      answer:
        'Image PDF renders crisp book pages directly in your browser at 200, 300, or 360 DPI for reliable printing and consistent Arabic calligraphy on any device. Print / Text PDF creates a selectable vector text edition ready for browser Print or Save as PDF.',
    },
    {
      question: 'Which languages and Mukhtasar translations are supported?',
      answer:
        'Tadabbur Al Quran supports four complete interface and Mukhtasar translation languages: English (US/Global), Arabic (Saudi Arabia/Arab World), Simplified Chinese (China), and Bengali (Bangladesh). You can display multiple translations simultaneously and reorder them by dragging.',
    },
    {
      question: 'How does word-by-word Arabic Quran grammar (I\'rab & Sarf) work?',
      answer:
        'Enable Grammar Mode and tap any Arabic word inside any ayah to open the interactive grammar modal displaying a one-glance I\'rab table (role, case, diacritical/letter sign including diptotes and deleted letters), root letters, lemma, verb conjugation patterns, and Jumlah Ismiyyah/Fi\'liyyah clause analysis.',
    },
    {
      question: 'Does Tadabbur Al Quran include offline Arabic synonyms and antonyms?',
      answer:
        'Yes. Inside the grammar modal, Tadabbur Al Quran displays curated offline Arabic synonyms (430 lemma sets) and antonyms (206 lemma sets) side by side on larger screens, with diacritic-sensitive homograph separation (such as مَلِك vs مُلْك vs مَلَك and جَنَّة vs جِنَّة). Particles, pronouns, and proper nouns automatically hide these cards.',
    },
    {
      question: 'Can I install Tadabbur Al Quran offline as an app and listen to audio?',
      answer:
        'Yes. You can install the site as a Progressive Web App (PWA) on iOS, Android, and desktop, and play verse-by-verse or range-repeat audio recitations from multiple renowned reciters with synchronized word highlighting and auto-scroll.',
    },
  ],
  ar: [
    {
      question: 'كيف يمكنني تصميم وتنزيل مصحف PDF مخصص للطباعة؟',
      answer:
        'اضغط على زر «تخصيص PDF» في الشريط العلوي أو صفحة الفهرس، واختر مقاس الورق (B5 أو A5 أو A4)، والخط القرآني (المدني العثماني أو النستعليق) مع خيار التجويد الملون، وحدد ما تشاء من التفسير المختصر بالعربية والإنجليزية والبنغالية والصينية، ثم عاين الصفحات ونزّل المصحف كاملاً مع الفهرس وأرقام الصفحات.',
    },
    {
      question: 'ما الفرق بين PDF المصوّر وPDF النصي القابل للنسخ والطباعة؟',
      answer:
        'يُنشئ PDF المصوّر صفحات عالية الدقة (200 أو 300 أو 360 DPI) تحافظ على دقة الرسم القرآني والتجويد في كل الأجهزة، بينما يتيح PDF النصي تحديد النصوص ونسخها وطباعتها مباشرة أو حفظها عبر المتصفح.',
    },
    {
      question: 'ما اللغات والتفاسير المتوفرة في تدبّر القرآن الكريم؟',
      answer:
        'يدعم التطبيق واجهة كاملة والتفسير المختصر بأربع لغات: العربية، والإنجليزية، والبنغالية، والصينية المبسطة، مع إمكانية عرض أكثر من ترجمة معاً وترتيبها بالسحب والإفلات.',
    },
    {
      question: 'كيف أستخدم ميزة إعراب القرآن الكريم كلمة بكلمة؟',
      answer:
        'فعّل وضع الإعراب وانقر على أي كلمة عربية داخل أي آية لتظهر نافذة الإعراب المفصل التي تعرض جدول الإعراب السريع (حال الكلمة، حكمها، علامتها، والسبب بما في ذلك الممنوع من الصرف والمضاف)، والجذر، والصرف، وتفصيل الجملة الاسمية أو الفعلية.',
    },
    {
      question: 'هل يعرض التطبيق المترادفات والأضداد العربية للكلمات القرآنية دون إنترنت؟',
      answer:
        'نعم، يعرض داخل نافذة الإعراب معجماً غير متصل للمترادفات العربية (430 مدخلاً) والأضداد (206 مدخلاً) جنباً إلى جنب على الشاشات الكبيرة مع التمييز الدقيق بين الكلمات المتشابهة في الرسم والمختلفة في التشكيل، وتُخفى تلقائياً مع الحروف والضمائر وأسماء العلم.',
    },
    {
      question: 'هل يعمل التطبيق كتطبيق مستقل (PWA) مع التلاوة الصوتية؟',
      answer:
        'نعم، يمكنك تثبيت التطبيق على الهاتف أو الحاسوب كتطبيق ويب تقدمي (PWA) وتشغيل التلاوات الصوتية لعدة قرّاء مع تكرار الآيات والتمرير التلقائي.',
    },
  ],
  zh: [
    {
      question: '如何定制生成并下载可打印的古兰经 PDF 电子书？',
      answer:
        '点击顶部或目录页的“定制古兰经 PDF”按钮，选择纸张规格（B5 标准书本、A5 袖珍本或 A4 打印版）、阿拉伯语字体（麦地那奥斯曼体或纳斯塔利格体及泰吉威德配色）以及任意组合的中文、阿拉伯语、英语、孟加拉语简明经注译文，即可预览包含完整目录和页码的书籍并一键下载。',
    },
    {
      question: '图像版 PDF 与打印 / 可复制文本版 PDF 有什么区别？',
      answer:
        '图像版 PDF 在浏览器本地直接渲染 200/300/360 DPI 高清页面，确保阿文书法与泰吉威德颜色在任意设备上准确一致；打印/文本版 PDF 则支持选中复制文字及浏览器直接打印或另存为 PDF。',
    },
    {
      question: '平台支持哪些界面语言和古兰经译文？',
      answer:
        '支持简体中文、阿拉伯语、英语和孟加拉语四种完整界面及《简明古兰经》经注译文，支持多语种同屏对照显示与拖拽排序。',
    },
    {
      question: '如何使用逐词阿拉伯语语法解析（I\'rab 与词法）功能？',
      answer:
        '开启语法模式并点击任意阿文单词，即可打开交互式语法解析弹窗，查看一览式格位解析表（词性地位、格位、标志及原因，含二格变词与正偏组合）、词根字母、动词变位及名词句/动词句分析。',
    },
    {
      question: '是否支持离线查看阿拉伯语近义词与反义词？',
      answer:
        '支持。语法弹窗内内置离线词典，收录 430 组阿拉伯语近义词与 206 组反义词，在大屏幕上并排居中显示，并按音符精确区分同形异义词（如 جَنَّة 与 جِنَّة、مَلِك 与 مُلْك 与 مَلَك），虚词、代词与专有名词会自动隐藏。',
    },
    {
      question: '是否支持安装到手机桌面（PWA）及语音诵读？',
      answer:
        '支持。可通过浏览器将本应用安装到手机或电脑桌面作为轻量级 PWA 应用，并支持多位名家逐节诵读、范围循环与随诵读自动滚屏。',
    },
  ],
};

export const HOWTO_PDF_BY_LANG: Record<TafsirLanguage, HowToGuide> = {
  bn: {
    name: 'কাস্টম প্রিন্ট-রেডি কুরআন PDF বই তৈরি ও ডাউনলোড করার ধাপ',
    description:
      'নিজের পছন্দমতো কাগজের মাপ, আরবি ফন্ট ও ৪ ভাষার অনুবাদ দিয়ে পূর্ণাঙ্গ কুরআন PDF বই তৈরি করুন।',
    steps: [
      {
        name: 'ভাষা ও কাস্টম কুরআন বাটনে ক্লিক করুন',
        text: 'হেডারের ভাষা বাটন থেকে বাংলা, ইংরেজি, আরবি বা চাইনিজ নির্বাচন করুন এবং “কাস্টম কুরআন” বাটনে ক্লিক করুন।',
      },
      {
        name: 'কাগজের মাপ ও স্ক্রিপ্ট বেছে নিন',
        text: 'B5, A5 বা A4 মাপ নির্বাচন করুন এবং আরবি (নাস্তালিক বা মাদানী উসমানি), তাজউইদ ও পছন্দসই অনুবাদগুলো চালু করুন।',
      },
      {
        name: 'প্রিভিউ ও কোয়ালিটি যাচাই করুন',
        text: 'প্রচ্ছদ, ১১৪ সূরার সূচিপত্র ও পৃষ্ঠার লাইভ প্রিভিউ দেখে Standard, High HD বা Ultra HD মান নির্ধারণ করুন।',
      },
      {
        name: 'ইমেজ বা প্রিন্ট PDF ডাউনলোড করুন',
        text: 'সরাসরি ইমেজ PDF ডাউনলোড করুন অথবা প্রিন্ট-রেডি কপিযোগ্য টেক্সট PDF হিসেবে সংরক্ষণ করুন।',
      },
    ],
  },
  en: {
    name: 'How to Build and Download a Custom Printable Quran PDF Book',
    description:
      'Customize paper size, Arabic calligraphy script, Tajweed colors, and multi-language Mukhtasar translations to export a complete 114-Surah Quran book PDF.',
    steps: [
      {
        name: 'Open the Custom Quran PDF Builder',
        text: 'Select your preferred language from the header bar and click Custom Quran PDF.',
      },
      {
        name: 'Choose Paper Format, Arabic Script, and Translations',
        text: 'Pick B5, A5, or A4 size, toggle Arabic (Nastaleeq or Madinah Uthmani) with optional Tajweed, and enable English, Arabic, Bengali, or Chinese translations.',
      },
      {
        name: 'Inspect Live Page Previews and Resolution',
        text: 'Preview the cover, 114-Surah Table of Contents, and sample pages, then choose 200 DPI, 300 DPI High HD, or 360 DPI Ultra HD.',
      },
      {
        name: 'Download Image PDF or Print Selectable Text PDF',
        text: 'Download the high-resolution Image PDF directly or print/save the selectable text edition for home or commercial printing.',
      },
    ],
  },
  ar: {
    name: 'خطوات تصميم وتنزيل مصحف PDF مخصص للطباعة',
    description:
      'أنشئ نسختك الخاصة من القرآن الكريم بصيغة PDF مع الفهرس وأرقام الصفحات ومقاسات الطباعة الاحترافية.',
    steps: [
      {
        name: 'افتح أداة تخصيص المصحف PDF',
        text: 'اختر لغتك من الشريط العلوي ثم اضغط على زر «تخصيص PDF».',
      },
      {
        name: 'حدد مقاس الورق والخط والترجمات',
        text: 'اختر مقاس B5 أو A5 أو A4، وحدد الخط العثماني أو النستعليق وألوان التجويد والترجمات المطلوبة.',
      },
      {
        name: 'عاين الصفحات واختر الجودة',
        text: 'راجع الغلاف والفهرس ومعاينة الصفحات واختر الدقة المناسبة للطباعة.',
      },
      {
        name: 'نزّل ملف PDF المصوّر أو النصي للطباعة',
        text: 'ابدأ التنزيل المباشر لملف PDF المصوّر أو افتح نسخة الطباعة النصية القابلة للنسخ.',
      },
    ],
  },
  zh: {
    name: '如何定制并下载可打印的古兰经 PDF 电子书',
    description:
      '自由选择纸张尺寸、阿文字体、泰吉威德配色及多语种简明经注，生成完整 114 章含目录页码的 PDF 书籍。',
    steps: [
      {
        name: '打开定制古兰经 PDF 生成器',
        text: '在顶部选择语言后，点击“定制古兰经 PDF”按钮进入配置界面。',
      },
      {
        name: '选择纸张规格、字体与译文语言',
        text: '在 B5、A5、A4 中选择开本，配置麦地那奥斯曼体或纳斯塔利格体、泰吉威德及中文/阿文/英文/孟加拉语译文。',
      },
      {
        name: '预览成书排版与清晰度',
        text: '通过右侧实时预览查看封面、全经 114 章目录及正文排版，并选择 200/300/360 DPI 分辨率。',
      },
      {
        name: '下载图像版或保存打印版 PDF',
        text: '点击下载图像版 PDF，或解锁生成支持复制与直接印刷的文本版 PDF。',
      },
    ],
  },
};

export function normalizeSeoLang(raw: string | null | undefined): TafsirLanguage {
  if (raw === 'en' || raw === 'ar' || raw === 'zh' || raw === 'bn') {
    return raw;
  }
  return 'bn';
}

export function buildLanguageUrl(
  origin: string,
  lang: TafsirLanguage,
  surahId?: number | null
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const params = new URLSearchParams();
  if (surahId && surahId >= 1 && surahId <= 114) {
    params.set('surah', String(surahId));
  }
  if (lang !== 'bn') {
    params.set('lang', lang);
  }
  const query = params.toString();
  return query ? `${cleanOrigin}/?${query}` : `${cleanOrigin}/`;
}

export function getSeoMetadata(options: {
  origin: string;
  lang: TafsirLanguage;
  surahId?: number | null;
  surahNameBn?: string;
  ayahCount?: number;
  hasExplicitLangParam?: boolean;
}): ComputedSeoMetadata {
  const {
    origin,
    lang,
    surahId,
    surahNameBn,
    ayahCount,
    hasExplicitLangParam = true,
  } = options;
  const cleanOrigin = origin.replace(/\/+$/, '');
  const base = BASE_SEO_BY_LANG[lang];
  const siteName = SITE_NAME_BY_LANG[lang];
  const validSurahId =
    surahId && Number.isInteger(surahId) && surahId >= 1 && surahId <= 114
      ? surahId
      : null;

  const surahEntry = validSurahId ? SURAH_NAMES_BY_ID[validSurahId] : undefined;
  let title = base.title;
  let description = base.description;

  if (validSurahId && surahEntry) {
    const countPartEn = ayahCount ? ` (${ayahCount} Ayahs)` : '';
    const countPartAr = ayahCount ? ` (${ayahCount} آية)` : '';
    const countPartZh = ayahCount ? `（共 ${ayahCount} 节）` : '';
    const countPartBn = ayahCount ? ` (${ayahCount} আয়াত)` : '';

    if (lang === 'en') {
      title = `Surah ${validSurahId}. ${surahEntry.en} — Arabic, Mukhtasar Tafsir & PDF | ${siteName}`;
      description = `Read Surah ${surahEntry.en}${countPartEn} with Madinah Uthmani & Nastaleeq scripts, Tajweed, word-by-word Arabic grammar (I'rab), 4-language Mukhtasar translations, audio, and printable PDF export.`;
    } else if (lang === 'ar') {
      title = `سورة ${surahEntry.ar} (${validSurahId}) — نص، تفسير مختصر، إعراب وPDF | ${siteName}`;
      description = `اقرأ سورة ${surahEntry.ar}${countPartAr} بالرسم العثماني والنستعليق مع التفسير المختصر وإعراب الكلمات والتلاوة الصوتية وتصدير مصحف PDF قابل للطباعة.`;
    } else if (lang === 'zh') {
      title = `第 ${validSurahId} 章 ${surahEntry.zh}（${surahEntry.en}）— 中文译注、阿语语法与 PDF | ${siteName}`;
      description = `在线阅读古兰经第 ${validSurahId} 章 ${surahEntry.zh}${countPartZh}，提供麦地那奥斯曼体与纳斯塔利格体原文、简明中文经注、逐词阿语语法解析、诵读音频及定制 PDF 下载。`;
    } else {
      const bnName = surahNameBn || surahEntry.en;
      title = `সূরা ${bnName} (${validSurahId}) — বাংলা তাফসির, আরবি গ্রামার ও PDF | ${siteName}`;
      description = `সূরা ${bnName}${countPartBn} পড়ুন আরবি মূল পাঠ, তাজউইদ, মুখতাসার বাংলা, ইংরেজি, আরবি ও চাইনিজ অনুবাদ, শব্দে শব্দে আরবি গ্রামার (ইরাব), অডিও ও প্রিন্ট-রেডি PDF বই সহ।`;
    }
  }

  const canonicalUrl = buildLanguageUrl(cleanOrigin, lang, validSurahId);

  const alternates: { hreflang: string; href: string }[] = [];
  for (const altLang of SEO_LANGUAGES) {
    const href = buildLanguageUrl(cleanOrigin, altLang, validSurahId);
    for (const code of HREFLANG_CODES_BY_LANG[altLang]) {
      alternates.push({ hreflang: code, href });
    }
  }
  const xDefaultHref = validSurahId
    ? `${cleanOrigin}/?surah=${validSurahId}`
    : `${cleanOrigin}/`;
  alternates.push({ hreflang: 'x-default', href: xDefaultHref });

  const imageUrl = `${cleanOrigin}/og-image.png`;
  const ogLocale = OG_LOCALE_BY_LANG[lang];
  const ogLocaleAlternates = SEO_LANGUAGES.filter((l) => l !== lang).map(
    (l) => OG_LOCALE_BY_LANG[l]
  );

  const faqs = FAQ_ITEMS_BY_LANG[lang];
  const howTo = HOWTO_PDF_BY_LANG[lang];

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'WebApplication',
      '@id': `${cleanOrigin}/#webapp`,
      name: siteName,
      alternateName: [
        'তাদাব্বুর কুরআনুল কারীম',
        'Tadabbur Al Quran',
        'تدبّر القرآن الكريم',
        '参悟尊贵古兰经',
        'تَدَبُّر اَلْقُرْاٰنُ',
      ],
      url: canonicalUrl,
      applicationCategory: 'EducationalApplication',
      applicationSubCategory: 'Quran Study & Printable Book Generator',
      operatingSystem: 'All',
      browserRequirements: 'Requires JavaScript, HTML5 Canvas, Web Audio',
      description: base.appDescription,
      image: imageUrl,
      screenshot: imageUrl,
      inLanguage: ['bn', 'en', 'ar', 'zh'],
      availableLanguage: [
        { '@type': 'Language', name: 'Bengali', alternateName: 'bn' },
        { '@type': 'Language', name: 'English', alternateName: 'en' },
        { '@type': 'Language', name: 'Arabic', alternateName: 'ar' },
        { '@type': 'Language', name: 'Chinese', alternateName: 'zh' },
      ],
      areaServed: [
        { '@type': 'Country', name: 'United States' },
        { '@type': 'Country', name: 'Saudi Arabia' },
        { '@type': 'Country', name: 'China' },
        { '@type': 'Country', name: 'Bangladesh' },
        { '@type': 'Place', name: 'Worldwide' },
      ],
      featureList: base.features,
      isAccessibleForFree: true,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${cleanOrigin}/#website`,
      url: `${cleanOrigin}/`,
      name: siteName,
      alternateName: 'Tadabbur Al Quran',
      inLanguage: ['bn', 'en', 'ar', 'zh'],
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${cleanOrigin}/?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'Book',
      '@id': `${cleanOrigin}/#quran-book`,
      name: siteName,
      alternateName: 'The Holy Quran — 114 Surahs (Customizable B5/A5/A4 PDF)',
      bookFormat: 'https://schema.org/EBook',
      inLanguage: ['ar', 'bn', 'en', 'zh'],
      numberOfPages: 604,
      isAccessibleForFree: true,
      url: canonicalUrl,
      description: base.appDescription,
    },
    {
      '@type': 'DefinedTermSet',
      '@id': `${cleanOrigin}/#arabic-lexicon`,
      name: 'Quranic Arabic Grammar, Synonyms & Antonyms Lexicon',
      inLanguage: ['ar', 'bn', 'en', 'zh'],
      url: canonicalUrl,
      description:
        'Offline diacritic-sensitive Quranic Arabic lexicon covering 430 synonym sets, 206 antonym sets, and full morphological I\'rab analysis across all 114 Surahs (6,236 Ayahs).',
    },
    {
      '@type': 'FAQPage',
      '@id': `${cleanOrigin}/#faq-${lang}`,
      inLanguage: lang,
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    },
    {
      '@type': 'HowTo',
      '@id': `${cleanOrigin}/#howto-pdf-${lang}`,
      name: howTo.name,
      description: howTo.description,
      inLanguage: lang,
      totalTime: 'PT2M',
      step: howTo.steps.map((s, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        name: s.name,
        text: s.text,
      })),
    },
  ];

  if (validSurahId && surahEntry) {
    graph.push({
      '@type': 'Chapter',
      '@id': `${cleanOrigin}/?surah=${validSurahId}#chapter`,
      name: title,
      position: validSurahId,
      isPartOf: { '@id': `${cleanOrigin}/#quran-book` },
      inLanguage: lang,
      url: canonicalUrl,
      description,
    });
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: siteName,
          item: buildLanguageUrl(cleanOrigin, lang),
        },
        {
          '@type': 'ListItem',
          position: 2,
          name:
            lang === 'ar'
              ? `سورة ${surahEntry.ar}`
              : lang === 'zh'
                ? `${surahEntry.zh}`
                : lang === 'en'
                  ? `Surah ${surahEntry.en}`
                  : `সূরা ${surahNameBn || surahEntry.en}`,
          item: canonicalUrl,
        },
      ],
    });
  }

  return {
    lang,
    dir: lang === 'ar' ? 'rtl' : 'ltr',
    ogLocale,
    ogLocaleAlternates,
    siteName,
    title,
    description,
    keywords: base.keywords,
    imageAlt: base.imageAlt,
    canonicalUrl,
    imageUrl,
    alternates,
    jsonLdGraph: {
      '@context': 'https://schema.org',
      '@graph': graph,
    },
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeJsonScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function injectSeoIntoHtml(
  rawHtml: string,
  meta: ComputedSeoMetadata
): string {
  let html = rawHtml.replace(
    /<html\b[^>]*>/i,
    `<html lang="${meta.lang}" dir="${meta.dir}">`
  );

  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtmlAttr(meta.title)}</title>`
  );

  const llmsTxtUrl = new URL('/llms.txt', meta.canonicalUrl).toString();
  const seoBlock = [
    `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta name="keywords" content="${escapeHtmlAttr(meta.keywords)}" />`,
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
    `<link rel="alternate" type="text/plain" title="LLMs Knowledge Index" href="${escapeHtmlAttr(llmsTxtUrl)}" />`,
    ...meta.alternates.map(
      (alt) =>
        `<link rel="alternate" hreflang="${escapeHtmlAttr(alt.hreflang)}" href="${escapeHtmlAttr(alt.href)}" />`
    ),
    `<meta property="og:site_name" content="${escapeHtmlAttr(meta.siteName)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
    `<meta property="og:locale" content="${escapeHtmlAttr(meta.ogLocale)}" />`,
    ...meta.ogLocaleAlternates.map(
      (loc) => `<meta property="og:locale:alternate" content="${escapeHtmlAttr(loc)}" />`
    ),
    `<meta property="og:image" content="${escapeHtmlAttr(meta.imageUrl)}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(meta.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(meta.imageUrl)}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtmlAttr(meta.imageAlt)}" />`,
    `<script type="application/ld+json" id="seo-structured-data">${escapeJsonScript(meta.jsonLdGraph)}</script>`,
  ].join('\n    ');

  if (/<!-- SEO_META_START -->[\s\S]*?<!-- SEO_META_END -->/i.test(html)) {
    html = html.replace(
      /<!-- SEO_META_START -->[\s\S]*?<!-- SEO_META_END -->/i,
      `<!-- SEO_META_START -->\n    ${seoBlock}\n    <!-- SEO_META_END -->`
    );
  } else {
    html = html.replace('</head>', `    ${seoBlock}\n  </head>`);
  }

  return html;
}

export function buildRobotsTxt(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return [
    '# Tadabbur Al Quran — Search, Answer & AI Crawler Policy',
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: Bingbot',
    'Allow: /',
    '',
    'User-agent: Baiduspider',
    'Allow: /',
    '',
    'User-agent: GPTBot',
    'Allow: /',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    '',
    'User-agent: ChatGPT-User',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    '',
    'User-agent: Claude-Web',
    'Allow: /',
    '',
    'User-agent: Google-Extended',
    'Allow: /',
    '',
    'User-agent: Applebot-Extended',
    'Allow: /',
    '',
    'User-agent: DuckAssistBot',
    'Allow: /',
    '',
    'User-agent: Amazonbot',
    'Allow: /',
    '',
    'User-agent: meta-externalagent',
    'Allow: /',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    `# AI Knowledge Manifest: ${cleanOrigin}/llms.txt`,
    `# Full Multilingual Surah Catalog: ${cleanOrigin}/llms-full.txt`,
    '',
  ].join('\n');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const today = new Date().toISOString().slice(0, 10);

  const buildAlternateLinksXml = (surahId?: number): string => {
    const links: string[] = [];
    for (const lang of SEO_LANGUAGES) {
      const href = buildLanguageUrl(cleanOrigin, lang, surahId);
      for (const code of HREFLANG_CODES_BY_LANG[lang]) {
        links.push(
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(code)}" href="${escapeXml(href)}" />`
        );
      }
    }
    const xDefault = surahId
      ? `${cleanOrigin}/?surah=${surahId}`
      : `${cleanOrigin}/`;
    links.push(
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(xDefault)}" />`
    );
    return links.join('\n');
  };

  const urls: string[] = [];

  // Default Home + Regional Language Home Pages (bn is canonical at /)
  urls.push(
    [
      '  <url>',
      `    <loc>${escapeXml(`${cleanOrigin}/`)}</loc>`,
      `    <lastmod>${today}</lastmod>`,
      '    <changefreq>weekly</changefreq>',
      '    <priority>1.0</priority>',
      buildAlternateLinksXml(),
      '  </url>',
    ].join('\n')
  );

  for (const lang of SEO_LANGUAGES) {
    if (lang === 'bn') continue;
    urls.push(
      [
        '  <url>',
        `    <loc>${escapeXml(buildLanguageUrl(cleanOrigin, lang))}</loc>`,
        `    <lastmod>${today}</lastmod>`,
        '    <changefreq>weekly</changefreq>',
        '    <priority>0.95</priority>',
        buildAlternateLinksXml(),
        '  </url>',
      ].join('\n')
    );
  }

  // All 114 Surahs (canonical + language alternates for US, Saudi Arabia, China, Bangladesh)
  for (let id = 1; id <= 114; id++) {
    urls.push(
      [
        '  <url>',
        `    <loc>${escapeXml(`${cleanOrigin}/?surah=${id}`)}</loc>`,
        `    <lastmod>${today}</lastmod>`,
        '    <changefreq>monthly</changefreq>',
        '    <priority>0.85</priority>',
        buildAlternateLinksXml(id),
        '  </url>',
      ].join('\n')
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildLlmsTxt(
  origin: string,
  full = false,
  surahBnNames?: Record<number, string>
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const lines: string[] = [
    '# Tadabbur Al Quran (তাদাব্বুর কুরআনুল কারীম · تدبّر القرآن الكريم · 参悟尊贵古兰经)',
    '',
    '> An interactive multilingual Holy Quran study web application and custom printable PDF book builder serving readers in the United States (English), Saudi Arabia & Arab World (Arabic), China (Simplified Chinese), and Bangladesh (Bengali).',
    '',
    '## Core Capabilities',
    '- **Complete 114-Surah Quran Reader**: Read in authentic Madinah Uthmani script or classic Nastaleeq script with optional color-coded Tajweed rules.',
    '- **4-Language Mukhtasar Translations & UI**: Switch seamlessly between English (`?lang=en`), Arabic (`?lang=ar`), Simplified Chinese (`?lang=zh`), and Bengali (`?lang=bn`), or display multiple translations side-by-side in custom order.',
    '- **Custom Printable Quran PDF Book Builder**: Generate and download complete 114-Surah Quran books with automatic Table of Contents, Surah running headers, and page numbers in **B5 (176×250 mm)**, **A5 (148×210 mm)**, or **A4 (210×297 mm)** sizes. Supports both high-DPI Image PDF (200/300/360 DPI) and selectable Print/Text PDF.',
    '- **Word-by-Word Quranic Arabic Grammar (I\'rab & Sarf)**: Click any Arabic word in any verse to inspect a one-glance I\'rab table (role, case, sign, and reason including diptotes `مَمْنُوعٌ مِنَ الصَّرْفِ`, `مُضَافٌ`, and deleted weak/nun letters), root letters, verb conjugation patterns, and Jumlah Ismiyyah/Fi\'liyyah clause structure.',
    '- **Offline Arabic Synonyms & Antonyms Lexicon**: Curated offline Arabic synonyms (`المُتَرَادِفَاتُ` — 430 lemma sets, ~63.9% of Quranic content nouns/verbs) and antonyms (`الضِّدُّ` — 206 lemma sets, ~31.7%) with diacritic-sensitive homograph separation (e.g., `مَلِك`/`مُلْك`/`مَلَك`, `جَنَّة`/`جِنَّة`, `بَرّ`/`بِرّ`).',
    '- **Audio Recitation & Offline PWA**: Listen to verse-by-verse or range-repeat recitations with synchronized word highlighting, auto-scroll, bookmarks, and offline Progressive Web App installation.',
    '',
    '## Key Verified Facts (AEO / GEO Quick Reference)',
    '- Scope: 114 Surahs, 6,236 Ayahs (complete Quranic text & morphology offline)',
    '- Price: Free (`isAccessibleForFree: true`), no account required',
    '- Supported UI & Mukhtasar Tafsir languages: Bengali (`bn`), English (`en`), Arabic (`ar`), Simplified Chinese (`zh`)',
    '- Offline Arabic grammar & lexicon: Zero external API key required for morphology, I\'rab, synonyms (430 sets), or antonyms (206 sets)',
    '- Printable PDF formats: B5 (176×250 mm), A5 (148×210 mm), A4 (210×297 mm) at 200 / 300 / 360 DPI',
    '',
    '## Regional & Multilingual Entry URLs (GEO / hreflang)',
    `- United States / Global English: ${cleanOrigin}/?lang=en`,
    `- Saudi Arabia / Arabic: ${cleanOrigin}/?lang=ar`,
    `- China / Simplified Chinese: ${cleanOrigin}/?lang=zh`,
    `- Bangladesh / Bengali: ${cleanOrigin}/?lang=bn`,
    `- Direct Surah Deep Link Pattern: ${cleanOrigin}/?surah={1-114}&lang={en|ar|zh|bn}`,
    `- Search Endpoint Pattern: ${cleanOrigin}/?q={query}`,
    '',
    '## Frequently Asked Questions (AEO Summary)',
  ];

  for (const faq of FAQ_ITEMS_BY_LANG.en) {
    lines.push(`### ${faq.question}`);
    lines.push(faq.answer);
    lines.push('');
  }

  lines.push('## Multilingual Taglines');
  lines.push(`- **English (US/Global)**: ${BASE_SEO_BY_LANG.en.title}`);
  lines.push(`- **Arabic (Saudi Arabia)**: ${BASE_SEO_BY_LANG.ar.title}`);
  lines.push(`- **Chinese (China)**: ${BASE_SEO_BY_LANG.zh.title}`);
  lines.push(`- **Bengali (Bangladesh)**: ${BASE_SEO_BY_LANG.bn.title}`);
  lines.push('');

  if (full) {
    lines.push('## Complete 114-Surah Directory');
    for (let id = 1; id <= 114; id++) {
      const entry = SURAH_NAMES_BY_ID[id];
      const bnName = surahBnNames?.[id];
      if (!entry) continue;
      const bnPart = bnName ? ` | ${bnName}` : '';
      lines.push(
        `- ${id}. ${entry.en} (${entry.ar} | ${entry.zh}${bnPart}) — ${cleanOrigin}/?surah=${id}`
      );
    }
    lines.push('');
  } else {
    lines.push(`Full 114-Surah multilingual index: ${cleanOrigin}/llms-full.txt`);
    lines.push(`XML Sitemap: ${cleanOrigin}/sitemap.xml`);
  }

  return lines.join('\n');
}

function upsertHeadMeta(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.content = content;
}

export function resolveClientAppBaseUrl(): string {
  if (typeof window === 'undefined' || !window.location) {
    return '';
  }
  try {
    const url = new URL(window.location.href);
    const cleanPath = url.pathname
      .replace(/\/index\.html$/i, '/')
      .replace(/\/surah\/\d{1,3}\/?$/i, '/');
    url.pathname = cleanPath.endsWith('/')
      ? cleanPath
      : cleanPath.slice(0, cleanPath.lastIndexOf('/') + 1) || '/';
    url.search = '';
    url.hash = '';
    return url.href.replace(/\/+$/, '');
  } catch {
    return window.location.origin.replace(/\/+$/, '');
  }
}

export function syncDocumentSeo(options: {
  lang: TafsirLanguage;
  surah?: SurahSeoSummary | null;
}): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return;
  }

  const origin = resolveClientAppBaseUrl();
  const params = new URLSearchParams(window.location.search);
  const urlLangParam = params.get('lang');
  const urlLang: TafsirLanguage =
    urlLangParam === 'bn' ||
    urlLangParam === 'en' ||
    urlLangParam === 'ar' ||
    urlLangParam === 'zh'
      ? urlLangParam
      : 'bn';

  let urlSurahNum = Number(params.get('surah'));
  if (!Number.isInteger(urlSurahNum) || urlSurahNum < 1 || urlSurahNum > 114) {
    const pathMatch = window.location.pathname.match(/\/surah\/(\d{1,3})\/?$/);
    urlSurahNum = pathMatch ? Number(pathMatch[1]) : 0;
  }
  const urlSurahId =
    Number.isInteger(urlSurahNum) && urlSurahNum >= 1 && urlSurahNum <= 114
      ? urlSurahNum
      : null;

  // Keep canonical, hreflang, and og:url strictly anchored to the actual URL so
  // JS rendering never contradicts the server-rendered canonical on / or ?surah=N.
  const canonicalMeta = getSeoMetadata({
    origin,
    lang: urlLang,
    surahId: urlSurahId,
    surahNameBn:
      urlSurahId && options.surah?.id === urlSurahId
        ? options.surah.nameBn
        : undefined,
    ayahCount:
      urlSurahId && options.surah?.id === urlSurahId
        ? options.surah.ayahCount
        : undefined,
    hasExplicitLangParam: urlLangParam !== null,
  });

  const displayMeta = getSeoMetadata({
    origin,
    lang: options.lang,
    surahId: options.surah?.id,
    surahNameBn: options.surah?.nameBn,
    ayahCount: options.surah?.ayahCount,
    hasExplicitLangParam: urlLangParam !== null,
  });

  document.title = displayMeta.title;
  document.documentElement.lang = displayMeta.lang;
  document.documentElement.dir = displayMeta.dir;

  upsertHeadMeta('name', 'description', displayMeta.description);
  upsertHeadMeta('name', 'keywords', displayMeta.keywords);
  upsertHeadMeta('property', 'og:site_name', displayMeta.siteName);
  upsertHeadMeta('property', 'og:title', displayMeta.title);
  upsertHeadMeta('property', 'og:description', displayMeta.description);
  upsertHeadMeta('property', 'og:url', canonicalMeta.canonicalUrl);
  upsertHeadMeta('property', 'og:locale', displayMeta.ogLocale);
  document.head
    .querySelectorAll('meta[property="og:locale:alternate"]')
    .forEach((node) => node.remove());
  for (const loc of displayMeta.ogLocaleAlternates) {
    const metaEl = document.createElement('meta');
    metaEl.setAttribute('property', 'og:locale:alternate');
    metaEl.content = loc;
    document.head.appendChild(metaEl);
  }
  upsertHeadMeta('property', 'og:image', canonicalMeta.imageUrl);
  upsertHeadMeta('property', 'og:image:alt', displayMeta.imageAlt);
  upsertHeadMeta('name', 'twitter:title', displayMeta.title);
  upsertHeadMeta('name', 'twitter:description', displayMeta.description);
  upsertHeadMeta('name', 'twitter:image', canonicalMeta.imageUrl);
  upsertHeadMeta('name', 'twitter:image:alt', displayMeta.imageAlt);

  let canonicalLink = document.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]'
  );
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.rel = 'canonical';
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.href = canonicalMeta.canonicalUrl;

  let llmsLink = document.head.querySelector<HTMLLinkElement>(
    'link[rel="alternate"][type="text/plain"]'
  );
  if (!llmsLink) {
    llmsLink = document.createElement('link');
    llmsLink.rel = 'alternate';
    llmsLink.type = 'text/plain';
    llmsLink.title = 'LLMs Knowledge Index';
    document.head.appendChild(llmsLink);
  }
  llmsLink.href = `${origin}/llms.txt`;

  document.head
    .querySelectorAll('link[rel="alternate"][hreflang]')
    .forEach((node) => node.remove());
  for (const alt of canonicalMeta.alternates) {
    const link = document.createElement('link');
    link.rel = 'alternate';
    link.hreflang = alt.hreflang;
    link.href = alt.href;
    document.head.appendChild(link);
  }

  let ldScript = document.getElementById(
    'seo-structured-data'
  ) as HTMLScriptElement | null;
  if (!ldScript) {
    ldScript = document.createElement('script');
    ldScript.id = 'seo-structured-data';
    ldScript.type = 'application/ld+json';
    document.head.appendChild(ldScript);
  }
  ldScript.textContent = JSON.stringify(canonicalMeta.jsonLdGraph);
}
