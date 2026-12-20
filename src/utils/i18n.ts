import type {
  ArabicFontId,
  PdfPageSize,
  TafsirLanguage,
  ThemeMode,
  TranslationLanguage,
} from '../types/quran';
import {
  ARABIC_FONT_OPTIONS,
  INLINE_TRANSLATION_OPTIONS,
  TAFSIR_LANGUAGES,
} from '../types/quran';
import type { ReciterInfo } from '../types/audio';
import { getReciterDisplayName } from '../types/audio';
import type { PdfImageQuality } from './exportBookPdf';
import { formatDigitsByLang } from './quranMerge';

export interface AppCopy {
  // Brand & TopBar
  brandShort: string;
  brandFull: string;
  brandSubtitle: string;
  indexLabel: string;
  toggleSidebarAria: string;
  translationToggleGroupAria: string;
  quranOnlyModeLabel: string;
  quranWithTranslationModeLabel: string;
  quranOnlyShortLabel: string;
  ayahByAyahShortLabel: string;
  savedLabel: string;
  savedTooltip: string;
  settingsLabel: string;
  settingsOpenAria: string;
  getCustomQuranCta: string;

  // Search
  searchPlaceholder: string;
  searchAria: string;
  voiceSearchTitle: string;
  voiceSearchListening: string;
  voiceNotSupported: string;
  voiceMicPermissionDenied: string;
  voiceNoSpeech: string;
  voiceErrorGeneric: string;
  clearSearchAria: string;
  closeSearchAria: string;
  listeningBanner: string;
  stopLabel: string;
  recentSearches: string;
  clearAll: string;
  examplesHint: string;
  surahHeading: string;
  ayahResultsHeading: (count: number) => string;
  showingTopResults: (limit: number) => string;
  noSearchResults: (query: string) => string;
  searchEmptyStateHint: string;

  // Index / Sidebar / Mobile Index
  surahTab: string;
  indexTab: (count: number) => string;
  savedTab: (count: number) => string;
  browseModeAria: string;
  modeSurah: string;
  modeSurahCount: (count: number) => string;
  modeJuz: string;
  modeJuzCount: (count: number) => string;
  modePage: string;
  modePageCount: (count: number) => string;
  searchSurahOrAyahPlaceholder: string;
  searchJuzOrSurahPlaceholder: string;
  directJuzPlaceholder: (max: number) => string;
  directJuzAria: string;
  directPagePlaceholder: (max: number) => string;
  directPageAria: string;
  allJuzOption: string;
  allJuzOptionWithCount: (count: number) => string;
  allJuzFilterAria: string;
  allJuzListAria: string;
  pagesShort: (count: number) => string;
  pageFilterPlaceholder: string;
  juzEmpty: string;
  pageEmpty: string;
  surahOrAyahEmpty: string;
  goBtn: string;
  juzPrefix: (num: number) => string;
  pagePrefix: (num: number) => string;
  pagePrefixShort: (num: number) => string;
  ayahWord: string;
  ayahsCountLabel: (count: number) => string;
  surahLabel: (num: number) => string;
  surahJumpHint: (surahName: string) => string;
  surahJumpPlaceholder: (max: number) => string;
  surahAyahAria: (surahName: string) => string;
  closeLabel: string;
  savedEmptyText: string;
  removeBookmarkAria: string;
  bookmarkedAyahPrefix: (ayahDisplay: string) => string;

  // Index Page Specific
  continueReadingPrefix: string;
  customizeQuranHeadline: string;
  customizeQuranShortBtn: string;
  filterAllSurahs: (count: number) => string;
  filterMakki: (count: number) => string;
  filterMadani: (count: number) => string;
  juzDirectLabel: string;
  juzJumpError: (max: number) => string;
  pageDirectLabel: string;
  pageJumpError: (max: number) => string;
  juzSummaryPages: (juzNum: number, startPage: number, endPage: number) => string;
  pageHeaderLabel: (pageNum: number, juzNum: number) => string;
  surahListAria: string;
  juzFilterAria: string;
  searchPagePlaceholder: string;

  // Mobile Index Specific
  lastReadHeading: string;
  favoriteAyahsHeading: string;
  manageLabel: string;
  manageFavoritesTitle: string;
  resetLabel: string;
  selectedCount: (count: number, max: number) => string;
  saveAndClose: string;
  addFavoriteLabel: string;
  maxFavoritesReached: (max: number) => string;
  favoriteStripHint: string;
  selectSurahAria: string;
  selectAyahAria: string;
  addLabel: string;
  deleteFavoriteAria: (label: string) => string;
  maxAyahRange: (max: number) => string;
  invalidFavoriteAyahError: string;
  duplicateFavoriteError: string;
  maxFavoritesLimitError: (max: number) => string;
  lastReadFallbackHint: string;

  // Surah Ayah Jump Bar
  jumpQuickHeading: string;
  surahDropdownAria: string;
  surahListDropdownAria: string;
  ayahNumberLabel: string;
  ayahWordWithRange: (max: number) => string;
  goToAyahBtn: string;

  // Settings Panel
  showOriginalArabic: string;
  tajweedColors: string;
  harakatOnLabel: string;
  harakatOffLabel: string;
  readingModeHeading: string;
  modeBookLabel: string;
  modeVerseLabel: string;
  modeReadLabel: string;
  grammarOnLabel: string;
  grammarOffLabel: string;
  recitationSectionLabel: string;
  recitationOnAria: string;
  recitationOffAria: string;
  reciterHeading: string;
  arabicFontHeading: string;
  arabicSizeHeading: string;
  translationOrderHeading: string;
  translationSizeHeading: string;
  languageAppAndAyahHeading: string;
  languageMenuHeading: string;
  languageSelectedLabel: (nativeLangName: string) => string;
  ayahModalLanguageHeading: string;
  ayahLanguageSelectedLabel: (nativeLangName: string) => string;
  smallLabel: string;
  largeLabel: string;
  pageThemeHeading: string;
  themePaperLabel: string;
  themeWhiteLabel: string;
  themeDarkLabel: string;
  installAppBtn: string;
  installAppSub: string;
  installModalTitle: string;
  installModalDesc: string;
  installModalIosTitle: string;
  installModalIosStep1: string;
  installModalIosStep2: string;
  installModalAndroidTitle: string;
  installModalAndroidStep1: string;
  installModalAndroidStep2: string;
  understoodBtn: string;
  savedBookmarksCount: (count: number) => string;
  settingsSubtitle: string;

  // Drag Translation Checkboxes
  reorderDragAria: (label: string) => string;
  hideTranslationAria: (label: string) => string;
  showTranslationAria: (label: string) => string;
  dragHintText: string;

  // Mobile Bottom Nav & Auto Scroll
  autoScrollAria: string;
  autoScrollStepBackAria: string;
  autoScrollSpeedDownAria: string;
  autoScrollSpeedUpAria: string;
  autoScrollResumeAria: string;
  autoScrollPauseAria: string;
  autoScrollCloseAria: string;
  autoScrollPausedLabel: string;
  autoScrollSpeedLabel: (speed: number) => string;
  navIndex: string;
  navAutoScroll: string;
  navHelp: string;
  navRecitation: string;
  navSettings: string;
  navHelpTitle: string;
  bottomNavAria: string;

  // BookPage Reader
  surahIndexOfTotal: (id: number, total: number) => string;
  surahBannerHeading: (id: number) => string;
  meaningPrefix: (meaning: string) => string;
  pauseRecitation: string;
  resumeRecitation: string;
  listenFullSurah: string;
  audioSettingsAria: string;
  audioSettingsTitle: string;
  bothHiddenMessage: string;
  showArabicBtn: string;
  showDefaultTranslationBtn: string;
  loadingLanguageContent: string;
  languageLoadError: string;
  toggleBookmarkTitle: string;
  copyAyahTitle: string;
  copiedToast: string;
  ayahNumberTooltip: (langLabel: string) => string;
  ayahNumberAria: (ayahDisplay: string, langLabel: string) => string;
  ayahNumberHintShort: string;
  grammarWordHintShort: string;
  playAyahLabel: string;
  pauseAyahLabel: string;
  prevSurahBtn: string;
  surahIndexBtn: string;
  nextSurahBtn: string;
  swipeHintDesktop: string;
  swipeHintMobile: string;
  copyCitationSurahWord: string;

  // Ayah Meaning Modal
  tafsirTitleMukhtasar: string;
  tafsirLoading: string;
  tafsirNotFound: string;
  tafsirLoadError: string;
  bookmarkSavedLabel: string;
  bookmarkSaveLabel: string;
  copyLabel: string;

  // Arabic Grammar Modal
  grammarModalTitle: (surahId: number, surahName: string, ayahNum: number, wordNum: number) => string;
  grammarModalSubtitle: string;
  grammarFullAyahPrompt: string;
  grammarAnalyzingShort: string;
  grammarAnalyzingFull: string;
  grammarRolePrefix: string;
  grammarLemmaLabel: string;
  grammarRootLabel: string;
  grammarSynonymsLabel: string;
  grammarAntonymsLabel: string;
  grammarPlayVoiceAria: string;
  grammarListenVoiceMobile: string;
  grammarRetryBtn: string;
  grammarSarfCardTitle: string;
  grammarSarfCardSuffix: string;
  grammarSarfMadi: string;
  grammarSarfMadiMeaning: string;
  grammarSarfMudari: string;
  grammarSarfMudariMeaning: string;
  grammarSarfAmr: string;
  grammarSarfAmrMeaning: string;
  grammarSarfFail: string;
  grammarSarfFailMeaning: string;
  grammarSarfMaful: string;
  grammarSarfMafulMeaning: string;
  grammarSarfMasdar: string;
  grammarSarfMasdarMeaning: string;
  grammarClauseTypeTitle: string;
  grammarWordTableTitle: string;
  grammarWordTableSubtitle: string;
  grammarIrabCardTitle: string;
  grammarIrabCardSuffix: string;
  grammarIrabMethodology: string;
  grammarMorphCardTitle: string;
  grammarMorphCardSuffix: string;
  grammarMorphCardSub: string;
  grammarLegendMarfu: string;
  grammarLegendMajrur: string;
  grammarLegendMansub: string;
  grammarLegendMajzum: string;
  grammarCopyLink: string;
  grammarLinkCopied: string;
  grammarPrevWord: string;
  grammarNextWord: string;
  grammarFetchError: string;

  // Audio Modals & Mini Player
  audioModalTitle: string;
  audioStartLabel: string;
  audioEndLabel: string;
  audioSelectStartSurahAria: string;
  audioSelectEndSurahAria: string;
  audioSelectStartAyahAria: string;
  audioSelectEndAyahAria: string;
  audioReciterLabel: string;
  audioSpeedLabel: string;
  audioSpeedHint: string;
  audioRangeRepeatLabel: string;
  audioRangeRepeatHint: string;
  audioRepeatOnce: string;
  audioRepeatTimes: (count: number) => string;
  audioRepeatLoop: string;
  audioAyahRepeatLabel: string;
  audioAyahRepeatHint: string;
  audioStreamOnlyTitle: string;
  audioStreamOnlyHint: string;
  audioScrollWhilePlayingTitle: string;
  audioScrollWhilePlayingHint: string;
  audioCancelBtn: string;
  audioPlayBtn: string;
  audioSliderAria: string;
  audioQueuePosition: (cur: number, total: number) => string;
  audioCachedProgress: (done: number, total: number) => string;
  audioPauseAria: string;
  audioPlayAria: string;
  audioPrevAria: string;
  audioNextAria: string;
  audioStopAria: string;
  audioControlsBtnTitle: string;
  audioNoAyahInRangeError: string;
  audioLoadError: string;
  audioPlaybackError: string;

  // PDF Modals
  pdfCouponModalTitle: string;
  pdfCouponDesc: string;
  pdfCouponInputLabel: string;
  pdfCouponPlaceholder: string;
  pdfCouponVerifyBtn: string;
  pdfCouponWhatsappPrompt: string;
  pdfCouponWhatsappBtn: string;
  pdfModalTitle: string;
  pdfModalSubtitle: string;
  pdfPaperSizeHeading: string;
  pdfContentHeading: string;
  pdfContentArabicLabel: string;
  pdfContentTajweedLabel: string;
  pdfContentTranslationOrderLabel: string;
  pdfFontHeading: string;
  pdfFontSizeHeading: string;
  pdfImageQualityHeading: string;
  pdfSummaryHeading: string;
  pdfSummaryText: (size: string, fontLabel: string, qualityLabel: string, totalPages: number) => string;
  pdfEstimatedPages: (count: number) => string;
  pdfPreparingTitle: string;
  pdfPreparingSubtitle: string;
  pdfCancelBtn: string;
  pdfDownloadBtn: string;
  pdfGeneratingBtn: string;
  pdfPreviewCover: string;
  pdfPreviewIndex: string;
  pdfPreviewFirst: string;
  pdfPreviewLast: string;
  pdfVectorRequiredError: string;
  pdfNeedOneContentError: string;
  pdfNoDataError: string;
  pdfSuccessNotice: string;
  pdfErrorFallback: string;

  // Exit Confirm Modal
  exitModalTitle: string;
  exitModalMessage: string;
  exitStayBtn: string;
  exitConfirmBtn: string;

  // App Root Notices & Loading
  loadingQuranText: string;
  loadingQuranFallbackError: string;
  retryBtn: string;
  jumpToTopAria: string;
  reachedEndNotice: string;
  bookmarkAddedNotice: string;
  bookmarkRemovedNotice: string;
  popularSearchExamples: Array<{
    method: string;
    query: string;
    destination: string;
  }>;
}

const BN_COPY: AppCopy = {
  brandShort: 'তাদাব্বুর',
  brandFull: 'তাদাব্বুর কুরআনুল কারীম',
  brandSubtitle: 'আরবি কুরআন ও বাংলা অনুবাদ • পাঠ্য সংস্করণ',
  indexLabel: 'সূচিপত্র',
  toggleSidebarAria: 'সূচিপত্র প্যানেল খুলুন বা বন্ধ করুন',
  translationToggleGroupAria: 'পড়ার মোড',
  quranOnlyModeLabel: 'শুধু কুরআন',
  quranWithTranslationModeLabel: 'অনুবাদসহ কুরআন',
  quranOnlyShortLabel: 'শুধু আরবি',
  ayahByAyahShortLabel: 'অর্থসহ আয়াত',
  savedLabel: 'সংরক্ষিত',
  savedTooltip: 'সংরক্ষিত আয়াতসমূহ দেখুন',
  settingsLabel: 'কুরআন সেটিংস',
  settingsOpenAria: 'কুরআন সেটিংস খুলুন',
  getCustomQuranCta: 'কাস্টমাইজড কুরআন নিন',

  searchPlaceholder: 'সূরা, আয়াত বা শব্দ খুঁজুন...',
  searchAria: 'সূরা বা আয়াত খুঁজুন',
  voiceSearchTitle: 'ভয়েস দিয়ে খুঁজুন',
  voiceSearchListening: 'ভয়েস শুনছে... বন্ধ করতে ক্লিক করুন',
  voiceNotSupported: 'এই ব্রাউজারে ভয়েস সার্চ সমর্থিত নয়',
  voiceMicPermissionDenied: 'মাইক্রোফোন ব্যবহারের অনুমতি দেওয়া হয়নি',
  voiceNoSpeech: 'কোনো কথা শোনা যায়নি, আবার চেষ্টা করুন',
  voiceErrorGeneric: 'ভয়েস বুঝতে সমস্যা হয়েছে, আবার চেষ্টা করুন',
  clearSearchAria: 'অনুসন্ধান মুছুন',
  closeSearchAria: 'সার্চ বন্ধ করুন',
  listeningBanner: 'শুনছি... সূরার নাম বা আয়াত বলুন',
  stopLabel: 'থামান',
  recentSearches: 'সাম্প্রতিক অনুসন্ধান',
  clearAll: 'সব মুছুন',
  examplesHint: 'যেকোনো সূরার নাম, নম্বর, শব্দ বা ২:২৫৫ লিখুন (উদাহরণ)',
  surahHeading: 'সূরা',
  ayahResultsHeading: (count) => `আয়াতে অনুসন্ধান ফলাফল (${formatDigitsByLang(count, 'bn')})`,
  showingTopResults: (limit) => `প্রথম ${formatDigitsByLang(limit, 'bn')}টি ফলাফল দেখানো হচ্ছে`,
  noSearchResults: (q) => `"${q}" এর জন্য কোনো সূরা বা আয়াত পাওয়া যায়নি।`,
  searchEmptyStateHint: 'বাংলা অর্থ, আরবি শব্দ, সূরার নাম (যেমন: ইয়াসিন / Ya-Sin / يس) অথবা ২:২৫৫ লিখে দেখুন',

  surahTab: 'সূরা',
  indexTab: (count) => `সূচিপত্র (${formatDigitsByLang(count, 'bn')})`,
  savedTab: (count) => `সংরক্ষিত (${formatDigitsByLang(count, 'bn')})`,
  browseModeAria: 'সূচিপত্রের ধরন',
  modeSurah: 'সূরা',
  modeSurahCount: (count) => `সূরা (${formatDigitsByLang(count, 'bn')})`,
  modeJuz: 'জুয',
  modeJuzCount: (count) => `জুয (${formatDigitsByLang(count, 'bn')})`,
  modePage: 'পৃষ্ঠা',
  modePageCount: (count) => `পৃষ্ঠা (${formatDigitsByLang(count, 'bn')})`,
  searchSurahOrAyahPlaceholder: 'সূরা বা আয়াত খুঁজুন...',
  searchJuzOrSurahPlaceholder: 'জুয/পারা বা সূরা খুঁজুন...',
  directJuzPlaceholder: (max) => `সরাসরি জুয (১–${formatDigitsByLang(max, 'bn')})`,
  directJuzAria: 'সরাসরি জুয নম্বর',
  directPagePlaceholder: (max) => `সরাসরি পৃষ্ঠা (১–${formatDigitsByLang(max, 'bn')})`,
  directPageAria: 'সরাসরি পৃষ্ঠা নম্বর',
  allJuzOption: 'সব জুয',
  allJuzOptionWithCount: (count) => `সব জুয (${formatDigitsByLang(count, 'bn')})`,
  allJuzFilterAria: 'জুয অনুযায়ী পৃষ্ঠা ফিল্টার',
  allJuzListAria: 'সব জুয (৩০) তালিকা',
  pagesShort: (count) => `${formatDigitsByLang(count, 'bn')} পৃ.`,
  pageFilterPlaceholder: 'পৃষ্ঠা বা সূরা...',
  juzEmpty: 'কোনো জুয/পারা পাওয়া যায়নি।',
  pageEmpty: 'কোনো পৃষ্ঠা পাওয়া যায়নি।',
  surahOrAyahEmpty: 'কোনো সূরা বা আয়াত পাওয়া যায়নি।',
  goBtn: 'যান',
  juzPrefix: (num) => `পারা ${formatDigitsByLang(num, 'bn')}`,
  pagePrefix: (num) => `পৃষ্ঠা ${formatDigitsByLang(num, 'bn')}`,
  pagePrefixShort: (num) => `পৃ. ${formatDigitsByLang(num, 'bn')}`,
  ayahWord: 'আয়াত',
  ayahsCountLabel: (count) => `${formatDigitsByLang(count, 'bn')} আয়াত`,
  surahLabel: (num) => `সূরা ${formatDigitsByLang(num, 'bn')}`,
  surahJumpHint: (surahName) => `সূরা ${surahName}-এর নির্দিষ্ট আয়াতে যান`,
  surahJumpPlaceholder: (max) => `আয়াত (১–${formatDigitsByLang(max, 'bn')})`,
  surahAyahAria: (surahName) => `${surahName} আয়াত নম্বর`,
  closeLabel: 'বন্ধ করুন',
  savedEmptyText: 'কোনো আয়াত এখনো সংরক্ষণ করা হয়নি। পড়ার সময় যেকোনো আয়াতের পাশে থাকা বুকমার্ক চিহ্নে ক্লিক করুন।',
  removeBookmarkAria: 'বুকমার্ক সরান',
  bookmarkedAyahPrefix: (ayahDisplay) => `আয়াত ${ayahDisplay}`,

  continueReadingPrefix: 'সর্বশেষ পাঠ',
  customizeQuranHeadline: 'কাস্টমাইজড কুরআন নিন',
  customizeQuranShortBtn: 'কাস্টমাইজড কুরআন নিন',
  filterAllSurahs: (count) => `সব সূরা (${formatDigitsByLang(count, 'bn')})`,
  filterMakki: (count) => `মাক্কী (${formatDigitsByLang(count, 'bn')})`,
  filterMadani: (count) => `মাদানী (${formatDigitsByLang(count, 'bn')})`,
  juzDirectLabel: 'সরাসরি জুয (পারা)',
  juzJumpError: (max) => `অনুগ্রহ করে ১ থেকে ${formatDigitsByLang(max, 'bn')}-এর মধ্যে জুয নম্বর দিন।`,
  pageDirectLabel: 'সরাসরি পৃষ্ঠা নম্বর',
  pageJumpError: (max) => `অনুগ্রহ করে ১ থেকে ${formatDigitsByLang(max, 'bn')}-এর মধ্যে পৃষ্ঠা নম্বর দিন।`,
  juzSummaryPages: (juzNum, sp, ep) =>
    `জুয ${formatDigitsByLang(juzNum, 'bn')} · পৃ. ${formatDigitsByLang(sp, 'bn')}–${formatDigitsByLang(ep, 'bn')}`,
  pageHeaderLabel: (pageNum, juzNum) =>
    `পৃষ্ঠা ${formatDigitsByLang(pageNum, 'bn')} · পারা ${formatDigitsByLang(juzNum, 'bn')}`,
  surahListAria: 'সূরা সমূহ',
  juzFilterAria: 'জুয অনুযায়ী ফিল্টার',
  searchPagePlaceholder: 'পৃষ্ঠা নম্বর বা সূরার নাম...',

  lastReadHeading: 'সর্বশেষ পঠিত',
  favoriteAyahsHeading: 'প্রিয় আয়াত',
  manageLabel: 'পরিবর্তন করুন',
  manageFavoritesTitle: 'প্রিয় আয়াত নির্বাচন',
  resetLabel: 'রিসেট',
  selectedCount: (count, max) =>
    `নির্বাচিত: ${formatDigitsByLang(count, 'bn')}/${formatDigitsByLang(max, 'bn')}`,
  saveAndClose: 'সংরক্ষণ ও বন্ধ করুন',
  addFavoriteLabel: 'নতুন প্রিয় আয়াত যোগ করুন',
  maxFavoritesReached: (max) => `সর্বোচ্চ ${formatDigitsByLang(max, 'bn')}টি প্রিয় আয়াত পূর্ণ হয়েছে`,
  favoriteStripHint: 'উপরে-নিচে টেনে ক্রম সাজান বা পরিবর্তন করুন',
  selectSurahAria: 'সূরা নির্বাচন করুন',
  selectAyahAria: 'আয়াত নম্বর',
  addLabel: 'যোগ করুন',
  deleteFavoriteAria: (label) => `${label} মুছুন`,
  maxAyahRange: (max) => `(১–${formatDigitsByLang(max, 'bn')})`,
  invalidFavoriteAyahError: 'সঠিক আয়াত নম্বর দিন।',
  duplicateFavoriteError: 'এই আয়াতটি ইতিমধ্যেই তালিকায় আছে।',
  maxFavoritesLimitError: (max) => `সর্বোচ্চ ${formatDigitsByLang(max, 'bn')}টি প্রিয় আয়াত যোগ করা যাবে।`,
  lastReadFallbackHint: 'পড়ার সাথে সাথে আপনার সাম্প্রতিক সূরা ও আয়াত এখানে স্বয়ংক্রিয়ভাবে যুক্ত হবে।',

  jumpQuickHeading: 'দ্রুত আয়াতে যান',
  surahDropdownAria: 'সূরা নির্বাচন করুন',
  surahListDropdownAria: '১১৪ সূরার তালিকা',
  ayahNumberLabel: 'আয়াত নম্বর',
  ayahWordWithRange: (max) => `আয়াত (১–${formatDigitsByLang(max, 'bn')})`,
  goToAyahBtn: 'আয়াতে যান',

  showOriginalArabic: 'মূল আরবি চালু',
  tajweedColors: 'তাজউইদ রং চালু',
  harakatOnLabel: 'হরকতসহ আরবি',
  harakatOffLabel: 'হরকত ছাড়া আরবি',
  readingModeHeading: 'আমার পড়ার ধরন',
  modeBookLabel: 'কিতাবের মত',
  modeVerseLabel: 'আয়াত ধরে',
  modeReadLabel: 'শুধু পড়া',
  grammarOnLabel: 'গ্রামার চালু',
  grammarOffLabel: 'গ্রামার বন্ধ',
  recitationSectionLabel: 'তিলাওয়াত চালু',
  recitationOnAria: 'তিলাওয়াত বন্ধ করুন',
  recitationOffAria: 'তিলাওয়াত চালু করুন',
  reciterHeading: 'আমার প্রিয় ক্বারী',
  arabicFontHeading: 'আমার প্রিয় আরবি ফন্ট',
  arabicSizeHeading: 'মূল আরবি লেখার সাইজ',
  translationOrderHeading: 'আমার অনুবাদের ক্রম',
  translationSizeHeading: 'আমার অনুবাদের ফন্ট সাইজ',
  languageAppAndAyahHeading: 'অ্যাপের ভাষা',
  languageMenuHeading: 'অ্যাপের ভাষা নির্বাচন',
  languageSelectedLabel: (nativeLangName) => `অ্যাপের ভাষা: ${nativeLangName}`,
  ayahModalLanguageHeading: 'আয়াত নাম্বারে ক্লিকে অনুবাদ',
  ayahLanguageSelectedLabel: (nativeLangName) => `আয়াত নাম্বারে: ${nativeLangName}`,
  smallLabel: 'ছোট',
  largeLabel: 'বড়',
  pageThemeHeading: 'আমার পৃষ্ঠার রঙ',
  themePaperLabel: 'কাগজ',
  themeWhiteLabel: 'সাদা',
  themeDarkLabel: 'রাত',
  installAppBtn: 'হোমস্ক্রিনে অ্যাপ যোগ করুন',
  installAppSub: 'দ্রুত কুরআন খোলার জন্য শর্টকাট তৈরি করুন',
  installModalTitle: 'হোমস্ক্রিনে কুরআন যোগ করুন',
  installModalDesc: 'আপনার মোবাইলের ব্রাউজার থেকে এই সহজ ধাপগুলো অনুসরণ করে এক ক্লিকেই কুরআন ওপেন করার অ্যাপ শর্টকাট যুক্ত করতে পারেন:',
  installModalIosTitle: 'iPhone / Safari ব্রাউজারে:',
  installModalIosStep1: 'নিচের বা উপরের শেয়ার (Share) আইকনে ট্যাপ করুন।',
  installModalIosStep2: '"Add to Home Screen" অপশনটি বেছে নিয়ে Add চাপুন।',
  installModalAndroidTitle: 'Android / Chrome ব্রাউজারে:',
  installModalAndroidStep1: 'ব্রাউজারের উপরের ডানদিকে থাকা তিন ডট (⋮) মেনুতে ট্যাপ করুন।',
  installModalAndroidStep2: '"Add to Home screen" অথবা "Install app" নির্বাচন করুন।',
  understoodBtn: 'বুঝেছি',
  savedBookmarksCount: (count) => `সংরক্ষিত (${formatDigitsByLang(count, 'bn')})`,
  settingsSubtitle: 'পড়ার ধরন, ফন্ট ও ভাষা সাজান',

  reorderDragAria: (label) => `${label} অনুবাদের ক্রম সরাতে টানুন`,
  hideTranslationAria: (label) => `${label} অনুবাদ বন্ধ করুন`,
  showTranslationAria: (label) => `${label} অনুবাদ চালু করুন`,
  dragHintText: 'অনুবাদের নাম ডানে-বামে টেনে ক্রম সাজান',

  autoScrollAria: 'অটো স্ক্রল',
  autoScrollStepBackAria: 'আগের অবস্থানে ফিরে যান',
  autoScrollSpeedDownAria: 'স্ক্রলের গতি কমান',
  autoScrollSpeedUpAria: 'স্ক্রলের গতি বাড়ান',
  autoScrollResumeAria: 'অটো স্ক্রল চালু করুন',
  autoScrollPauseAria: 'অটো স্ক্রল থামান',
  autoScrollCloseAria: 'অটো স্ক্রল বন্ধ করুন',
  autoScrollPausedLabel: 'বিরতি',
  autoScrollSpeedLabel: (speed) => `গতি ${formatDigitsByLang(speed, 'bn')}`,
  navIndex: 'সূচিপত্র',
  navAutoScroll: 'অটো স্ক্রল',
  navHelp: 'সহায়তা',
  navRecitation: 'তিলাওয়াত',
  navSettings: 'সেটিংস',
  navHelpTitle: 'হোয়াটসঅ্যাপে সহায়তা নিন',
  bottomNavAria: 'নিচের নেভিগেশন',

  surahIndexOfTotal: (id, total) =>
    `সূরা ${formatDigitsByLang(id, 'bn')} / ${formatDigitsByLang(total, 'bn')}`,
  surahBannerHeading: (id) => `সূরা ${formatDigitsByLang(id, 'bn')}`,
  meaningPrefix: (meaning) => `অর্থ: ${meaning}`,
  pauseRecitation: 'তিলাওয়াত থামান',
  resumeRecitation: 'তিলাওয়াত পুনরায় চালু করুন',
  listenFullSurah: 'পুরো সূরার তিলাওয়াত শুনুন',
  audioSettingsAria: 'কুরআন তিলাওয়াত কন্ট্রোল ও সেটিংস',
  audioSettingsTitle: 'কুরআন তিলাওয়াত কন্ট্রোল',
  bothHiddenMessage: 'বর্তমানে আরবি ও অনুবাদ উভয়ই বন্ধ রাখা হয়েছে।',
  showArabicBtn: 'আরবি পাঠ দেখান',
  showDefaultTranslationBtn: 'বাংলা অনুবাদ দেখান',
  loadingLanguageContent: 'ভাষা লোড হচ্ছে...',
  languageLoadError: 'তাফসীর/অনুবাদ লোড করা যায়নি।',
  toggleBookmarkTitle: 'সংরক্ষণ করুন / সরান',
  copyAyahTitle: 'আয়াত কপি করুন',
  copiedToast: 'আয়াতটি ক্লিপবোর্ডে কপি হয়েছে',
  ayahNumberTooltip: (langLabel) => `${langLabel} তাফসীর / ব্যাখ্যা দেখতে ক্লিক করুন`,
  ayahNumberAria: (ayahDisplay, langLabel) => `আয়াত ${ayahDisplay} — ${langLabel} অনুবাদ দেখুন`,
  ayahNumberHintShort: 'অর্থ দেখতে ট্যাপ করুন',
  grammarWordHintShort: 'গ্রামার দেখতে ট্যাপ করুন',
  playAyahLabel: 'শুনুন',
  pauseAyahLabel: 'বিরতি',
  prevSurahBtn: 'পূর্ববর্তী সূরা',
  surahIndexBtn: 'সূরা সূচিপত্র',
  nextSurahBtn: 'পরবর্তী সূরা',
  swipeHintDesktop: 'কীবোর্ড ← বা → চেপে সূরা পরিবর্তন করা যায়',
  swipeHintMobile: 'ডানে-বামে সোয়াইপ করে সূরা পরিবর্তন করা যায়',
  copyCitationSurahWord: 'সূরা',

  tafsirTitleMukhtasar: 'মুখতাসার ফী তাফসীরিল কুরআনিল কারীম',
  tafsirLoading: 'তাফসীর ও অনুবাদ লোড হচ্ছে...',
  tafsirNotFound: 'এই আয়াতের তাফসীর পাওয়া যায়নি।',
  tafsirLoadError: 'তাফসীর লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
  bookmarkSavedLabel: 'সংরক্ষিত',
  bookmarkSaveLabel: 'সংরক্ষণ',
  copyLabel: 'কপি করুন',

  grammarModalTitle: (surahId, surahName, ayahNum, wordNum) =>
    `সূরা ${formatDigitsByLang(surahId, 'bn')} · ${surahName} · আয়াত ${formatDigitsByLang(ayahNum, 'bn')} · শব্দ ${formatDigitsByLang(wordNum, 'bn')}`,
  grammarModalSubtitle: "শব্দ বিশ্লেষণ, সরফ (রূপতত্ত্ব) ও ই'রাব (ব্যাকরণ)",
  grammarFullAyahPrompt: 'সম্পূর্ণ আয়াত (যেকোনো শব্দে ক্লিক করে বিশ্লেষণ বদলান):',
  grammarAnalyzingShort: 'ব্যাকরণ বিশ্লেষণ...',
  grammarAnalyzingFull: "শব্দের অর্থ, সরফ ও ই'রাব বিশ্লেষণ করা হচ্ছে...",
  grammarRolePrefix: 'বাক্যে ভূমিকা:',
  grammarLemmaLabel: 'মূল রূপ (Lemma)',
  grammarRootLabel: 'মাদ্দাহ',
  grammarSynonymsLabel: 'সমার্থক শব্দ',
  grammarAntonymsLabel: 'বিপরীত শব্দ',
  grammarPlayVoiceAria: 'শব্দের আরবি উচ্চারণ শুনুন',
  grammarListenVoiceMobile: 'উচ্চারণ শুনুন',
  grammarRetryBtn: 'আবার চেষ্টা করুন',
  grammarSarfCardTitle: 'সরফ ও বাব পরিচিতি ·',
  grammarSarfCardSuffix: '(ক্রিয়া রূপান্তর)',
  grammarSarfMadi: 'মাদী',
  grammarSarfMadiMeaning: 'অতীত ক্রিয়া',
  grammarSarfMudari: 'মুদারি',
  grammarSarfMudariMeaning: 'বর্তমান ও ভবিষ্যৎ',
  grammarSarfAmr: 'আমর',
  grammarSarfAmrMeaning: 'আদেশসূচক ক্রিয়া',
  grammarSarfFail: 'ইসমে ফায়েল',
  grammarSarfFailMeaning: 'কর্তা',
  grammarSarfMaful: 'ইসমে মাফউল',
  grammarSarfMafulMeaning: 'কর্ম',
  grammarSarfMasdar: 'মাসদার',
  grammarSarfMasdarMeaning: 'ক্রিয়াবিশেষ্য',
  grammarClauseTypeTitle: 'আয়াতের অংশবিশেষের বাক্য ধরন',
  grammarWordTableTitle: "আপনার নির্বাচিত শব্দটি'র গ্রামার",
  grammarWordTableSubtitle: "একনজরে শব্দের ই'রাব ছক",
  grammarIrabCardTitle: "ই'রাব ·",
  grammarIrabCardSuffix: '(আরবি ব্যাকরণ)',
  grammarIrabMethodology: 'আজুররূমিয়্যাহ · বাংলা ব্যাখ্যা',
  grammarMorphCardTitle: 'সরফ ·',
  grammarMorphCardSuffix: '(রূপতত্ত্ব)',
  grammarMorphCardSub: "ওজন, তা'লীল ও মাদ্দাহ (গঠন ও ধাতু রূপান্তর)",
  grammarLegendMarfu: 'মারফু / মাবনি / দমির',
  grammarLegendMajrur: 'মাজরুর',
  grammarLegendMansub: 'মানসুব',
  grammarLegendMajzum: 'মাজযুম',
  grammarCopyLink: 'লিংক শেয়ার করুন',
  grammarLinkCopied: 'লিংক কপি হয়েছে',
  grammarPrevWord: 'পূর্বের শব্দ',
  grammarNextWord: 'পরের শব্দ',
  grammarFetchError: 'আরবি ব্যাকরণ বিশ্লেষণ আনতে সমস্যা হয়েছে।',

  audioModalTitle: 'কুরআন তিলাওয়াত শুনুন',
  audioStartLabel: 'শুরু',
  audioEndLabel: 'শেষ',
  audioSelectStartSurahAria: 'শুরুর সূরা নির্বাচন',
  audioSelectEndSurahAria: 'শেষ সূরা নির্বাচন',
  audioSelectStartAyahAria: 'শুরুর আয়াত',
  audioSelectEndAyahAria: 'শেষ আয়াত',
  audioReciterLabel: 'ক্বারী নির্বাচন',
  audioSpeedLabel: 'তেলাওয়াতের গতি',
  audioSpeedHint: 'ধীরে/দ্রুত শুনুন',
  audioRangeRepeatLabel: 'নির্বাচিত অংশ পুনরাবৃত্তি',
  audioRangeRepeatHint: 'শুরু থেকে শেষ পর্যন্ত পুনরাবৃত্তি',
  audioRepeatOnce: '১ বার',
  audioRepeatTimes: (count) => `${formatDigitsByLang(count, 'bn')} বার`,
  audioRepeatLoop: 'অবিরাম লুপ',
  audioAyahRepeatLabel: 'প্রতি আয়াত পুনরাবৃত্তি',
  audioAyahRepeatHint: 'প্রতিটি আয়াত কতবার শোনাবে',
  audioStreamOnlyTitle: 'ডাউনলোড না করেই স্ট্রিম করুন',
  audioStreamOnlyHint: 'ক্যাশ ছাড়া সরাসরি প্লে',
  audioScrollWhilePlayingTitle: 'তিলাওয়াতের সময় স্ক্রল করুন',
  audioScrollWhilePlayingHint: 'আয়াত অনুযায়ী স্বয়ংক্রিয় স্ক্রল',
  audioCancelBtn: 'বাদ দিন',
  audioPlayBtn: 'চালান',
  audioSliderAria: 'অডিও অগ্রগতি',
  audioQueuePosition: (cur, total) =>
    `${formatDigitsByLang(cur, 'bn')} / ${formatDigitsByLang(total, 'bn')}`,
  audioCachedProgress: (done, total) =>
    `সংরক্ষণ ${formatDigitsByLang(done, 'bn')}/${formatDigitsByLang(total, 'bn')}`,
  audioPauseAria: 'বিরতি',
  audioPlayAria: 'চালান',
  audioPrevAria: 'পূর্বের আয়াত',
  audioNextAria: 'পরের আয়াত',
  audioStopAria: 'বন্ধ করুন',
  audioControlsBtnTitle: 'তিলাওয়াত কন্ট্রোল',
  audioNoAyahInRangeError: 'নির্বাচিত পরিসরে কোনো আয়াত পাওয়া যায়নি।',
  audioLoadError: 'অডিও লোড করতে সমস্যা হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করুন।',
  audioPlaybackError: 'তিলাওয়াত অডিও চালু করা যায়নি।',

  pdfCouponModalTitle: 'কাস্টমাইজ কুরআন সংগ্রহ করুন',
  pdfCouponDesc: 'আপনার নিজের পছন্দমতো কুরআন সাজিয়ে নিন। এতে পেজ নম্বরসহ গোছানো সূচিপত্র থাকছে। B5 সাইজের এই প্রিন্ট-রেডি PDF যেকোনো প্রিন্টার থেকেই প্রিন্ট করে নিতে পারবেন।',
  pdfCouponInputLabel: 'গোপন কুপন কোড লিখুন',
  pdfCouponPlaceholder: 'গোপন কোড লিখুন...',
  pdfCouponVerifyBtn: 'কুপন যাচাই করে ডাউনলোড পেজে যান',
  pdfCouponWhatsappPrompt: 'নমুনা পাতা একটু পড়ে দেখতে কিংবা কুপন কোড নিতে WhatsApp করুন।',
  pdfCouponWhatsappBtn: 'WhatsApp-এ যোগাযোগ করুন',
  pdfModalTitle: 'PDF বই ডাউনলোড করুন',
  pdfModalSubtitle: 'কাস্টমাইজড কুরআন • সূচিপত্র ও পেজ নম্বরসহ বই তৈরি হবে',
  pdfPaperSizeHeading: '১. কাগজের সাইজ নির্বাচন করুন',
  pdfContentHeading: '২. বইয়ে যা যা থাকবে',
  pdfContentArabicLabel: 'আরবি কুরআনুল কারীম',
  pdfContentTajweedLabel: 'তাজউইদ রংসহ',
  pdfContentTranslationOrderLabel: 'অনুবাদ / তাফসীর (ডানে-বামে টেনে ক্রম সাজান)',
  pdfFontHeading: '৩. আরবি ফন্ট ও স্টাইল',
  pdfFontSizeHeading: '৪. লেখার আকার',
  pdfImageQualityHeading: '৫. PDF রেজোলিউশন (মান)',
  pdfSummaryHeading: 'তৈরিকৃত বইয়ের সারসংক্ষেপ:',
  pdfSummaryText: (size, fontLabel, qualityLabel, totalPages) =>
    `${size} কাগজ • ${fontLabel} • ${qualityLabel} • আনুমানিক ${formatDigitsByLang(totalPages, 'bn')} পৃষ্ঠা`,
  pdfEstimatedPages: (count) => `${formatDigitsByLang(count, 'bn')} পৃষ্ঠা`,
  pdfPreparingTitle: 'কুরআন PDF বই প্রস্তুত হচ্ছে...',
  pdfPreparingSubtitle: 'অনুগ্রহ করে অপেক্ষা করুন, এই ট্যাবটি বন্ধ করবেন না',
  pdfCancelBtn: 'বাতিল করুন',
  pdfDownloadBtn: 'PDF ডাউনলোড করুন',
  pdfGeneratingBtn: 'তৈরি হচ্ছে...',
  pdfPreviewCover: 'প্রচ্ছদ',
  pdfPreviewIndex: 'সূচিপত্র',
  pdfPreviewFirst: 'প্রথম পৃষ্ঠা',
  pdfPreviewLast: 'শেষ পৃষ্ঠা',
  pdfVectorRequiredError: 'বই ডাউনলোড করতে ভেক্টর এক্সপোর্ট কোড যাচাই প্রয়োজন।',
  pdfNeedOneContentError: 'কমপক্ষে আরবি অথবা যেকোনো একটি অনুবাদ চালু রাখুন।',
  pdfNoDataError: 'কোনো সূরা তথ্য পাওয়া যায়নি।',
  pdfSuccessNotice: 'PDF বই সফলভাবে ডাউনলোড হয়েছে।',
  pdfErrorFallback: 'PDF তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',

  exitModalTitle: 'তাদাব্বুর থেকে বের হবেন?',
  exitModalMessage: 'একটি আয়াত পড়েই কি বের হয়ে যাবেন? আরও কিছুক্ষণ কুরআনের সাথে থাকুন।',
  exitStayBtn: 'পড়া চালিয়ে যান',
  exitConfirmBtn: 'বের হয়ে যান',

  loadingQuranText: 'কুরআনুল কারীমের সূরা ও আয়াতসমূহ সাজানো হচ্ছে...',
  loadingQuranFallbackError: 'কুরআনের তথ্য লোড করা যায়নি।',
  retryBtn: 'আবার চেষ্টা করুন',
  jumpToTopAria: 'উপরে ফিরে যান',
  reachedEndNotice: 'পৃষ্ঠার শেষ প্রান্তে পৌঁছে গেছে।',
  bookmarkAddedNotice: 'আয়াতটি সংরক্ষিত তালিকায় যুক্ত হয়েছে — "সংরক্ষিত" বাটনে দেখুন।',
  bookmarkRemovedNotice: 'আয়াতটি সংরক্ষিত তালিকা থেকে সরানো হয়েছে।',
  popularSearchExamples: [
    { method: 'আয়াত নম্বর', query: '২:২৫৫', destination: 'আয়াতুল কুরসী' },
    { method: 'বাংলা সূরার নাম', query: 'ইয়াসিন', destination: 'সূরা ইয়াসীন' },
    { method: 'ইংরেজি নাম', query: 'Rehman', destination: 'সূরা আর-রহমান' },
    { method: 'আরবি শব্দ', query: 'الصمد', destination: 'সূরা ইখলাস' },
    { method: 'বাংলা অর্থ', query: 'যুলুম', destination: 'আয়াতের ভেতর' },
  ],
};

const EN_COPY: AppCopy = {
  brandShort: 'Tadabbur',
  brandFull: 'Tadabbur Al-Quran',
  brandSubtitle: 'Arabic Quran & Translation • Reading Edition',
  indexLabel: 'Index',
  toggleSidebarAria: 'Toggle index panel',
  translationToggleGroupAria: 'Reading mode',
  quranOnlyModeLabel: 'Quran only',
  quranWithTranslationModeLabel: 'With translation',
  quranOnlyShortLabel: 'Arabic Only',
  ayahByAyahShortLabel: 'With Meaning',
  savedLabel: 'Saved',
  savedTooltip: 'View saved verses',
  settingsLabel: 'Settings',
  settingsOpenAria: 'Open Quran settings',
  getCustomQuranCta: 'Get Custom Quran',

  searchPlaceholder: 'Search Surah, Ayah, or word...',
  searchAria: 'Search Surah or Ayah',
  voiceSearchTitle: 'Voice search',
  voiceSearchListening: 'Listening... click to stop',
  voiceNotSupported: 'Voice search is not supported in this browser',
  voiceMicPermissionDenied: 'Microphone permission was denied',
  voiceNoSpeech: 'No speech detected, please try again',
  voiceErrorGeneric: 'Could not recognize voice, please try again',
  clearSearchAria: 'Clear search',
  closeSearchAria: 'Close search',
  listeningBanner: 'Listening... say a Surah name or Ayah',
  stopLabel: 'Stop',
  recentSearches: 'Recent Searches',
  clearAll: 'Clear all',
  examplesHint: 'Type any Surah name, number, word, or 2:255 (examples)',
  surahHeading: 'Surahs',
  ayahResultsHeading: (count) => `Verse Search Results (${count})`,
  showingTopResults: (limit) => `Showing top ${limit} results`,
  noSearchResults: (q) => `No Surahs or verses found for "${q}".`,
  searchEmptyStateHint: 'Try a word, Arabic text, Surah name (e.g. Yasin / الرحمٰن), or reference like 2:255',

  surahTab: 'Surahs',
  indexTab: (count) => `Index (${count})`,
  savedTab: (count) => `Saved (${count})`,
  browseModeAria: 'Browse mode',
  modeSurah: 'Surah',
  modeSurahCount: (count) => `Surah (${count})`,
  modeJuz: 'Juz',
  modeJuzCount: (count) => `Juz (${count})`,
  modePage: 'Page',
  modePageCount: (count) => `Page (${count})`,
  searchSurahOrAyahPlaceholder: 'Search Surah or Ayah...',
  searchJuzOrSurahPlaceholder: 'Search Juz or Surah...',
  directJuzPlaceholder: (max) => `Go to Juz (1–${max})`,
  directJuzAria: 'Direct Juz number',
  directPagePlaceholder: (max) => `Go to Page (1–${max})`,
  directPageAria: 'Direct Page number',
  allJuzOption: 'All Juz',
  allJuzOptionWithCount: (count) => `All Juz (${count})`,
  allJuzFilterAria: 'Filter pages by Juz',
  allJuzListAria: 'All 30 Juz list',
  pagesShort: (count) => `${count} pp.`,
  pageFilterPlaceholder: 'Page or Surah...',
  juzEmpty: 'No Juz found.',
  pageEmpty: 'No Mushaf page found.',
  surahOrAyahEmpty: 'No Surah or Ayah found.',
  goBtn: 'Go',
  juzPrefix: (num) => `Juz ${num}`,
  pagePrefix: (num) => `Page ${num}`,
  pagePrefixShort: (num) => `p. ${num}`,
  ayahWord: 'Ayah',
  ayahsCountLabel: (count) => `${count} Ayahs`,
  surahLabel: (num) => `Surah ${num}`,
  surahJumpHint: (surahName) => `Jump to a specific Ayah in ${surahName}`,
  surahJumpPlaceholder: (max) => `Ayah (1–${max})`,
  surahAyahAria: (surahName) => `${surahName} Ayah number`,
  closeLabel: 'Close',
  savedEmptyText: 'No verses saved yet. Tap the bookmark icon next to any verse while reading.',
  removeBookmarkAria: 'Remove bookmark',
  bookmarkedAyahPrefix: (ayahDisplay) => `Ayah ${ayahDisplay}`,

  continueReadingPrefix: 'Continue',
  customizeQuranHeadline: 'Get Your Custom Quran PDF',
  customizeQuranShortBtn: 'Get Custom Quran',
  filterAllSurahs: (count) => `All Surahs (${count})`,
  filterMakki: (count) => `Makki (${count})`,
  filterMadani: (count) => `Madani (${count})`,
  juzDirectLabel: 'Direct Juz (Para)',
  juzJumpError: (max) => `Please enter a Juz number between 1 and ${max}.`,
  pageDirectLabel: 'Direct Mushaf Page',
  pageJumpError: (max) => `Please enter a page number between 1 and ${max}.`,
  juzSummaryPages: (juzNum, sp, ep) => `Juz ${juzNum} · pp. ${sp}–${ep}`,
  pageHeaderLabel: (pageNum, juzNum) => `Page ${pageNum} · Juz ${juzNum}`,
  surahListAria: 'Surahs list',
  juzFilterAria: 'Filter by Juz',
  searchPagePlaceholder: 'Page number or Surah name...',

  lastReadHeading: 'Last Read',
  favoriteAyahsHeading: 'Favorite Ayahs',
  manageLabel: 'Manage',
  manageFavoritesTitle: 'Manage Favorite Ayahs',
  resetLabel: 'Reset',
  selectedCount: (count, max) => `Selected: ${count}/${max}`,
  saveAndClose: 'Save & Close',
  addFavoriteLabel: 'Add a Favorite Ayah',
  maxFavoritesReached: (max) => `Maximum ${max} favorite Ayahs reached`,
  favoriteStripHint: 'Drag up/down to reorder or edit favorites',
  selectSurahAria: 'Select Surah',
  selectAyahAria: 'Ayah number',
  addLabel: 'Add',
  deleteFavoriteAria: (label) => `Remove ${label}`,
  maxAyahRange: (max) => `(1–${max})`,
  invalidFavoriteAyahError: 'Please enter a valid Ayah number.',
  duplicateFavoriteError: 'This Ayah is already in your favorites.',
  maxFavoritesLimitError: (max) => `You can add up to ${max} favorite Ayahs.`,
  lastReadFallbackHint: 'Your recent Surahs and Ayahs will appear here automatically as you read.',

  jumpQuickHeading: 'Quick Jump to Ayah',
  surahDropdownAria: 'Select Surah',
  surahListDropdownAria: 'List of 114 Surahs',
  ayahNumberLabel: 'Ayah number',
  ayahWordWithRange: (max) => `Ayah (1–${max})`,
  goToAyahBtn: 'Go to Ayah',

  showOriginalArabic: 'Arabic Script On',
  tajweedColors: 'Tajweed Colors On',
  harakatOnLabel: 'With Harakat',
  harakatOffLabel: 'Without Harakat',
  readingModeHeading: 'Reading Layout',
  modeBookLabel: 'Mushaf Book',
  modeVerseLabel: 'Verse by Verse',
  modeReadLabel: 'Clean Read',
  grammarOnLabel: 'Grammar On',
  grammarOffLabel: 'Grammar Off',
  recitationSectionLabel: 'Recitation On',
  recitationOnAria: 'Turn off recitation controls',
  recitationOffAria: 'Turn on recitation controls',
  reciterHeading: 'Favorite Reciter',
  arabicFontHeading: 'Arabic Script Font',
  arabicSizeHeading: 'Arabic Font Size',
  translationOrderHeading: 'Translations & Order',
  translationSizeHeading: 'Translation Font Size',
  languageAppAndAyahHeading: 'App Language',
  languageMenuHeading: 'Select App Language',
  languageSelectedLabel: (nativeLangName) => `App Language: ${nativeLangName}`,
  ayahModalLanguageHeading: 'Translation on Ayah Number Click',
  ayahLanguageSelectedLabel: (nativeLangName) => `On Ayah No.: ${nativeLangName}`,
  smallLabel: 'Small',
  largeLabel: 'Large',
  pageThemeHeading: 'Page Theme',
  themePaperLabel: 'Paper',
  themeWhiteLabel: 'White',
  themeDarkLabel: 'Dark',
  installAppBtn: 'Add App to Home Screen',
  installAppSub: 'Create a quick-launch app shortcut on your device',
  installModalTitle: 'Add Al-Quran to Home Screen',
  installModalDesc: 'Follow these quick steps in your mobile browser to add a one-tap Quran app icon to your home screen:',
  installModalIosTitle: 'On iPhone / Safari:',
  installModalIosStep1: 'Tap the Share icon at the bottom or top bar.',
  installModalIosStep2: 'Choose "Add to Home Screen" and tap Add.',
  installModalAndroidTitle: 'On Android / Chrome:',
  installModalAndroidStep1: 'Tap the three-dot (⋮) menu at the top right.',
  installModalAndroidStep2: 'Select "Add to Home screen" or "Install app".',
  understoodBtn: 'Got it',
  savedBookmarksCount: (count) => `Saved (${count})`,
  settingsSubtitle: 'Customize layout, fonts & language',

  reorderDragAria: (label) => `Drag to reorder ${label} translation`,
  hideTranslationAria: (label) => `Hide ${label} translation`,
  showTranslationAria: (label) => `Show ${label} translation`,
  dragHintText: 'Drag translation chips left or right to reorder',

  autoScrollAria: 'Auto-scroll controls',
  autoScrollStepBackAria: 'Scroll back up',
  autoScrollSpeedDownAria: 'Decrease scroll speed',
  autoScrollSpeedUpAria: 'Increase scroll speed',
  autoScrollResumeAria: 'Resume auto-scroll',
  autoScrollPauseAria: 'Pause auto-scroll',
  autoScrollCloseAria: 'Close auto-scroll',
  autoScrollPausedLabel: 'Paused',
  autoScrollSpeedLabel: (speed) => `Speed ${speed}`,
  navIndex: 'Index',
  navAutoScroll: 'Auto Scroll',
  navHelp: 'Help',
  navRecitation: 'Audio',
  navSettings: 'Settings',
  navHelpTitle: 'Get support on WhatsApp',
  bottomNavAria: 'Bottom navigation',

  surahIndexOfTotal: (id, total) => `Surah ${id} of ${total}`,
  surahBannerHeading: (id) => `Surah ${id}`,
  meaningPrefix: (meaning) => `Meaning: ${meaning}`,
  pauseRecitation: 'Pause Recitation',
  resumeRecitation: 'Resume Recitation',
  listenFullSurah: 'Listen to Full Surah',
  audioSettingsAria: 'Quran audio controls and recitation settings',
  audioSettingsTitle: 'Quran Recitation Controls',
  bothHiddenMessage: 'Both Arabic script and translations are currently hidden.',
  showArabicBtn: 'Show Arabic Text',
  showDefaultTranslationBtn: 'Show Translation',
  loadingLanguageContent: 'Loading content...',
  languageLoadError: 'Failed to load tafsir/translation.',
  toggleBookmarkTitle: 'Save / Remove Bookmark',
  copyAyahTitle: 'Copy verse',
  copiedToast: 'Verse copied to clipboard',
  ayahNumberTooltip: (langLabel) => `Click to view ${langLabel} Tafsir & Translation`,
  ayahNumberAria: (ayahDisplay, langLabel) => `Ayah ${ayahDisplay} — view ${langLabel} meaning`,
  ayahNumberHintShort: 'Tap for meaning',
  grammarWordHintShort: 'Tap for grammar',
  playAyahLabel: 'Listen',
  pauseAyahLabel: 'Pause',
  prevSurahBtn: 'Previous Surah',
  surahIndexBtn: 'Surah Index',
  nextSurahBtn: 'Next Surah',
  swipeHintDesktop: 'Use keyboard ← or → arrows to switch Surahs',
  swipeHintMobile: 'Swipe left or right to switch Surahs',
  copyCitationSurahWord: 'Surah',

  tafsirTitleMukhtasar: 'Al-Mukhtasar fi Tafsir al-Quran al-Karim',
  tafsirLoading: 'Loading tafsir & meaning...',
  tafsirNotFound: 'Tafsir for this verse was not found.',
  tafsirLoadError: 'Unable to load tafsir. Please try again.',
  bookmarkSavedLabel: 'Saved',
  bookmarkSaveLabel: 'Save',
  copyLabel: 'Copy',

  grammarModalTitle: (surahId, surahName, ayahNum, wordNum) =>
    `Surah ${surahId} · ${surahName} · Ayah ${ayahNum} · Word ${wordNum}`,
  grammarModalSubtitle: "Word Analysis, Sarf (Morphology) & I'rab (Syntax)",
  grammarFullAyahPrompt: 'Full Ayah (click any word to inspect its grammar):',
  grammarAnalyzingShort: 'Analyzing grammar...',
  grammarAnalyzingFull: 'Analyzing meaning, morphology (Sarf) & syntax (I‘rab)...',
  grammarRolePrefix: 'Grammatical Role:',
  grammarLemmaLabel: 'Lemma',
  grammarRootLabel: 'Root',
  grammarSynonymsLabel: 'Synonyms',
  grammarAntonymsLabel: 'Antonyms',
  grammarPlayVoiceAria: 'Listen to Arabic pronunciation',
  grammarListenVoiceMobile: 'Pronounce',
  grammarRetryBtn: 'Try Again',
  grammarSarfCardTitle: 'Sarf & Form Guide ·',
  grammarSarfCardSuffix: '(Verb Conjugation)',
  grammarSarfMadi: 'Madi',
  grammarSarfMadiMeaning: 'Past Tense',
  grammarSarfMudari: 'Mudari',
  grammarSarfMudariMeaning: 'Present / Future',
  grammarSarfAmr: 'Amr',
  grammarSarfAmrMeaning: 'Imperative',
  grammarSarfFail: 'Ism Fa‘il',
  grammarSarfFailMeaning: 'Active Participle',
  grammarSarfMaful: 'Ism Maf‘ul',
  grammarSarfMafulMeaning: 'Passive Participle',
  grammarSarfMasdar: 'Masdar',
  grammarSarfMasdarMeaning: 'Verbal Noun',
  grammarClauseTypeTitle: 'Clause Structure in Verse',
  grammarWordTableTitle: 'Selected Word Grammar',
  grammarWordTableSubtitle: "At-a-glance I'rab Breakdown",
  grammarIrabCardTitle: "I'rab ·",
  grammarIrabCardSuffix: '(Arabic Syntax)',
  grammarIrabMethodology: 'Al-Ajurrumiyyah · Grammatical Notes',
  grammarMorphCardTitle: 'Sarf ·',
  grammarMorphCardSuffix: '(Morphology)',
  grammarMorphCardSub: 'Pattern, Weak-Letter Rules & Root Derivation',
  grammarLegendMarfu: 'Marfu / Mabni / Damir',
  grammarLegendMajrur: 'Majrur',
  grammarLegendMansub: 'Mansub',
  grammarLegendMajzum: 'Majzum',
  grammarCopyLink: 'Share Link',
  grammarLinkCopied: 'Link Copied',
  grammarPrevWord: 'Prev Word',
  grammarNextWord: 'Next Word',
  grammarFetchError: 'Failed to load Arabic grammar analysis.',

  audioModalTitle: 'Listen to Quran Recitation',
  audioStartLabel: 'Start',
  audioEndLabel: 'End',
  audioSelectStartSurahAria: 'Select starting Surah',
  audioSelectEndSurahAria: 'Select ending Surah',
  audioSelectStartAyahAria: 'Starting Ayah',
  audioSelectEndAyahAria: 'Ending Ayah',
  audioReciterLabel: 'Select Reciter',
  audioSpeedLabel: 'Playback Speed',
  audioSpeedHint: 'Adjust recitation speed',
  audioRangeRepeatLabel: 'Range Repeat',
  audioRangeRepeatHint: 'Repeat entire selected range',
  audioRepeatOnce: '1 time',
  audioRepeatTimes: (count) => `${count} times`,
  audioRepeatLoop: 'Loop (Continuous)',
  audioAyahRepeatLabel: 'Per-Ayah Repeat',
  audioAyahRepeatHint: 'Repeat each verse before advancing',
  audioStreamOnlyTitle: 'Stream Without Downloading',
  audioStreamOnlyHint: 'Play directly without local caching',
  audioScrollWhilePlayingTitle: 'Auto-Scroll While Reciting',
  audioScrollWhilePlayingHint: 'Follow the active verse automatically',
  audioCancelBtn: 'Cancel',
  audioPlayBtn: 'Play',
  audioSliderAria: 'Audio progress',
  audioQueuePosition: (cur, total) => `${cur} / ${total}`,
  audioCachedProgress: (done, total) => `Cached ${done}/${total}`,
  audioPauseAria: 'Pause',
  audioPlayAria: 'Play',
  audioPrevAria: 'Previous Ayah',
  audioNextAria: 'Next Ayah',
  audioStopAria: 'Stop',
  audioControlsBtnTitle: 'Recitation Controls',
  audioNoAyahInRangeError: 'No verses found in the selected range.',
  audioLoadError: 'Unable to load audio. Please check your internet connection.',
  audioPlaybackError: 'Could not start recitation audio.',

  pdfCouponModalTitle: 'Get Customized Quran PDF',
  pdfCouponDesc: 'Customize your personal Quran edition with an organized table of contents and page numbers. Print-ready B5 PDF compatible with any standard printer.',
  pdfCouponInputLabel: 'Enter Access Coupon Code',
  pdfCouponPlaceholder: 'Enter coupon code...',
  pdfCouponVerifyBtn: 'Verify Coupon & Open PDF Builder',
  pdfCouponWhatsappPrompt: 'To preview sample pages or request a coupon code, message on WhatsApp.',
  pdfCouponWhatsappBtn: 'Contact on WhatsApp',
  pdfModalTitle: 'Download Custom PDF Book',
  pdfModalSubtitle: 'Customized Quran • Includes table of contents & page numbers',
  pdfPaperSizeHeading: '1. Select Paper Size',
  pdfContentHeading: '2. Included Content',
  pdfContentArabicLabel: 'Arabic Quran Text',
  pdfContentTajweedLabel: 'With Tajweed Colors',
  pdfContentTranslationOrderLabel: 'Translations / Tafsir (Drag chips to reorder)',
  pdfFontHeading: '3. Arabic Script & Style',
  pdfFontSizeHeading: '4. Text Size',
  pdfImageQualityHeading: '5. PDF Resolution (Quality)',
  pdfSummaryHeading: 'Book Summary:',
  pdfSummaryText: (size, fontLabel, qualityLabel, totalPages) =>
    `${size} Paper • ${fontLabel} • ${qualityLabel} • Est. ${totalPages} pages`,
  pdfEstimatedPages: (count) => `${count} pages`,
  pdfPreparingTitle: 'Preparing Quran PDF Book...',
  pdfPreparingSubtitle: 'Please wait and do not close this tab',
  pdfCancelBtn: 'Cancel',
  pdfDownloadBtn: 'Download PDF',
  pdfGeneratingBtn: 'Generating...',
  pdfPreviewCover: 'Cover',
  pdfPreviewIndex: 'Index',
  pdfPreviewFirst: 'First Page',
  pdfPreviewLast: 'Last Page',
  pdfVectorRequiredError: 'Coupon verification is required to export the PDF book.',
  pdfNeedOneContentError: 'Keep at least Arabic text or one translation enabled.',
  pdfNoDataError: 'No Surah data available.',
  pdfSuccessNotice: 'PDF book downloaded successfully.',
  pdfErrorFallback: 'Failed to generate PDF. Please try again.',

  exitModalTitle: 'Leave Tadabbur Al-Quran?',
  exitModalMessage: 'Stay a little longer and reflect upon a few more verses of the Noble Quran.',
  exitStayBtn: 'Keep Reading',
  exitConfirmBtn: 'Exit',

  loadingQuranText: 'Preparing Surahs and verses of the Noble Quran...',
  loadingQuranFallbackError: 'Could not load Quran data.',
  retryBtn: 'Retry',
  jumpToTopAria: 'Back to top',
  reachedEndNotice: 'Reached the end of the page.',
  bookmarkAddedNotice: 'Verse added to Saved bookmarks.',
  bookmarkRemovedNotice: 'Verse removed from Saved bookmarks.',
  popularSearchExamples: [
    { method: 'Verse Reference', query: '2:255', destination: 'Ayat al-Kursi' },
    { method: 'Surah Name', query: 'Yasin', destination: 'Surah Ya-Sin' },
    { method: 'Transliteration', query: 'Rahman', destination: 'Surah Ar-Rahman' },
    { method: 'Arabic Word', query: 'الصمد', destination: 'Surah Al-Ikhlas' },
    { method: 'Surah Meaning', query: 'Mercy', destination: 'Search verses & Surahs' },
  ],
};

const AR_COPY: AppCopy = {
  brandShort: 'تدبّر',
  brandFull: 'تدبّر القرآن الكريم',
  brandSubtitle: 'المصحف الشريف والتفسير • نسخة القراءة',
  indexLabel: 'الفهرس',
  toggleSidebarAria: 'فتح أو إغلاق لوحة الفهرس',
  translationToggleGroupAria: 'وضع القراءة',
  quranOnlyModeLabel: 'القرآن فقط',
  quranWithTranslationModeLabel: 'مع الترجمة',
  quranOnlyShortLabel: 'عربي فقط',
  ayahByAyahShortLabel: 'مع المعنى',
  savedLabel: 'المحفوظات',
  savedTooltip: 'عرض الآيات المحفوظة',
  settingsLabel: 'الإعدادات',
  settingsOpenAria: 'فتح إعدادات المصحف',
  getCustomQuranCta: 'احصل على مصحف مخصص',

  searchPlaceholder: 'ابحث عن سورة أو آية أو كلمة...',
  searchAria: 'البحث عن سورة أو آية',
  voiceSearchTitle: 'البحث الصوتي',
  voiceSearchListening: 'جارٍ الاستماع... انقر للإيقاف',
  voiceNotSupported: 'البحث الصوتي غير مدعوم في هذا المتصفح',
  voiceMicPermissionDenied: 'لم يتم منح إذن استخدام الميكروفون',
  voiceNoSpeech: 'لم يُسمع صوت، يُرجى المحاولة مجدداً',
  voiceErrorGeneric: 'تعذّر التعرف على الصوت، حاول مرة أخرى',
  clearSearchAria: 'مسح البحث',
  closeSearchAria: 'إغلاق البحث',
  listeningBanner: 'جارٍ الاستماع... انطق اسم السورة أو الآية',
  stopLabel: 'إيقاف',
  recentSearches: 'عمليات البحث الأخيرة',
  clearAll: 'مسح الكل',
  examplesHint: 'اكتب اسم السورة أو رقمها أو كلمة أو ٢:٢٥٥ (أمثلة)',
  surahHeading: 'السور',
  ayahResultsHeading: (count) => `نتائج البحث في الآيات (${formatDigitsByLang(count, 'ar')})`,
  showingTopResults: (limit) => `عرض أول ${formatDigitsByLang(limit, 'ar')} نتيجة`,
  noSearchResults: (q) => `لم يتم العثور على سور أو آيات مطابقة لـ "${q}".`,
  searchEmptyStateHint: 'جرّب كلمة عربية أو اسم سورة (مثل: يس / الرحمن) أو رقم آية مثل ٢:٢٥٥',

  surahTab: 'السور',
  indexTab: (count) => `الفهرس (${formatDigitsByLang(count, 'ar')})`,
  savedTab: (count) => `المحفوظات (${formatDigitsByLang(count, 'ar')})`,
  browseModeAria: 'وضع التصفح',
  modeSurah: 'السور',
  modeSurahCount: (count) => `السور (${formatDigitsByLang(count, 'ar')})`,
  modeJuz: 'الأجزاء',
  modeJuzCount: (count) => `الأجزاء (${formatDigitsByLang(count, 'ar')})`,
  modePage: 'الصفحات',
  modePageCount: (count) => `الصفحات (${formatDigitsByLang(count, 'ar')})`,
  searchSurahOrAyahPlaceholder: 'ابحث عن سورة أو آية...',
  searchJuzOrSurahPlaceholder: 'ابحث عن جزء أو سورة...',
  directJuzPlaceholder: (max) => `الانتقال للجزء (١–${formatDigitsByLang(max, 'ar')})`,
  directJuzAria: 'رقم الجزء المباشر',
  directPagePlaceholder: (max) => `الانتقال للصفحة (١–${formatDigitsByLang(max, 'ar')})`,
  directPageAria: 'رقم الصفحة المباشر',
  allJuzOption: 'كل الأجزاء',
  allJuzOptionWithCount: (count) => `كل الأجزاء (${formatDigitsByLang(count, 'ar')})`,
  allJuzFilterAria: 'تصفية الصفحات حسب الجزء',
  allJuzListAria: 'قائمة الأجزاء الثلاثين',
  pagesShort: (count) => `${formatDigitsByLang(count, 'ar')} ص`,
  pageFilterPlaceholder: 'صفحة أو سورة...',
  juzEmpty: 'لم يتم العثور على أجزاء.',
  pageEmpty: 'لم يتم العثور على صفحات.',
  surahOrAyahEmpty: 'لم يتم العثور على سورة أو آية.',
  goBtn: 'انتقال',
  juzPrefix: (num) => `الجزء ${formatDigitsByLang(num, 'ar')}`,
  pagePrefix: (num) => `صفحة ${formatDigitsByLang(num, 'ar')}`,
  pagePrefixShort: (num) => `ص ${formatDigitsByLang(num, 'ar')}`,
  ayahWord: 'آية',
  ayahsCountLabel: (count) => `${formatDigitsByLang(count, 'ar')} آية`,
  surahLabel: (num) => `سورة ${formatDigitsByLang(num, 'ar')}`,
  surahJumpHint: (surahName) => `الانتقال إلى آية محددة في سورة ${surahName}`,
  surahJumpPlaceholder: (max) => `آية (١–${formatDigitsByLang(max, 'ar')})`,
  surahAyahAria: (surahName) => `رقم آية سورة ${surahName}`,
  closeLabel: 'إغلاق',
  savedEmptyText: 'لا توجد آيات محفوظة بعد. اضغط على أيقونة الحفظ بجانب أي آية أثناء القراءة.',
  removeBookmarkAria: 'إزالة من المحفوظات',
  bookmarkedAyahPrefix: (ayahDisplay) => `آية ${ayahDisplay}`,

  continueReadingPrefix: 'متابعة القراءة',
  customizeQuranHeadline: 'احصل على مصحف مخصص بصيغة PDF',
  customizeQuranShortBtn: 'احصل على مصحف مخصص',
  filterAllSurahs: (count) => `جميع السور (${formatDigitsByLang(count, 'ar')})`,
  filterMakki: (count) => `مكية (${formatDigitsByLang(count, 'ar')})`,
  filterMadani: (count) => `مدنية (${formatDigitsByLang(count, 'ar')})`,
  juzDirectLabel: 'الانتقال المباشر للجزء',
  juzJumpError: (max) => `يُرجى إدخال رقم جزء بين ١ و ${formatDigitsByLang(max, 'ar')}.`,
  pageDirectLabel: 'الانتقال المباشر للصفحة',
  pageJumpError: (max) => `يُرجى إدخال رقم صفحة بين ١ و ${formatDigitsByLang(max, 'ar')}.`,
  juzSummaryPages: (juzNum, sp, ep) =>
    `الجزء ${formatDigitsByLang(juzNum, 'ar')} · ص ${formatDigitsByLang(sp, 'ar')}–${formatDigitsByLang(ep, 'ar')}`,
  pageHeaderLabel: (pageNum, juzNum) =>
    `صفحة ${formatDigitsByLang(pageNum, 'ar')} · الجزء ${formatDigitsByLang(juzNum, 'ar')}`,
  surahListAria: 'قائمة السور',
  juzFilterAria: 'التصفية حسب الجزء',
  searchPagePlaceholder: 'رقم الصفحة أو اسم السورة...',

  lastReadHeading: 'آخر ما قرأت',
  favoriteAyahsHeading: 'الآيات المفضلة',
  manageLabel: 'تعديل',
  manageFavoritesTitle: 'تنظيم الآيات المفضلة',
  resetLabel: 'إعادة ضبط',
  selectedCount: (count, max) =>
    `المحدد: ${formatDigitsByLang(count, 'ar')}/${formatDigitsByLang(max, 'ar')}`,
  saveAndClose: 'حفظ وإغلاق',
  addFavoriteLabel: 'إضافة آية مفضلة',
  maxFavoritesReached: (max) => `تم بلوغ الحد الأقصى (${formatDigitsByLang(max, 'ar')} آيات)`,
  favoriteStripHint: 'اسحب للأعلى أو الأسفل لإعادة الترتيب أو التعديل',
  selectSurahAria: 'اختر السورة',
  selectAyahAria: 'رقم الآية',
  addLabel: 'إضافة',
  deleteFavoriteAria: (label) => `حذف ${label}`,
  maxAyahRange: (max) => `(١–${formatDigitsByLang(max, 'ar')})`,
  invalidFavoriteAyahError: 'يُرجى إدخال رقم آية صحيح.',
  duplicateFavoriteError: 'هذه الآية موجودة بالفعل في المفضلة.',
  maxFavoritesLimitError: (max) => `يمكنك إضافة ما يصل إلى ${formatDigitsByLang(max, 'ar')} آيات مفضلة.`,
  lastReadFallbackHint: 'ستظهر السور والآيات التي تقرؤها هنا تلقائياً.',

  jumpQuickHeading: 'انتقال سريع إلى آية',
  surahDropdownAria: 'اختر السورة',
  surahListDropdownAria: 'قائمة السور الـ ١١٤',
  ayahNumberLabel: 'رقم الآية',
  ayahWordWithRange: (max) => `الآية (١–${formatDigitsByLang(max, 'ar')})`,
  goToAyahBtn: 'انتقال',

  showOriginalArabic: 'إظهار النص القرآني',
  tajweedColors: 'تلوين التجويد',
  harakatOnLabel: 'عربي بالتشكيل',
  harakatOffLabel: 'عربي بدون تشكيل',
  readingModeHeading: 'نمط القراءة',
  modeBookLabel: 'نمط المصحف',
  modeVerseLabel: 'آية بآية',
  modeReadLabel: 'قراءة مركزة',
  grammarOnLabel: 'الإعراب مفعّل',
  grammarOffLabel: 'الإعراب معطّل',
  recitationSectionLabel: 'تفعيل التلاوة',
  recitationOnAria: 'إيقاف أزرار التلاوة',
  recitationOffAria: 'تفعيل أزرار التلاوة',
  reciterHeading: 'القارئ المفضل',
  arabicFontHeading: 'خط المصحف',
  arabicSizeHeading: 'حجم الخط القرآني',
  translationOrderHeading: 'الترجمة والتفسير والترتيب',
  translationSizeHeading: 'حجم خط الترجمة',
  languageAppAndAyahHeading: 'لغة التطبيق',
  languageMenuHeading: 'اختر لغة التطبيق',
  languageSelectedLabel: (nativeLangName) => `لغة التطبيق: ${nativeLangName}`,
  ayahModalLanguageHeading: 'الترجمة عند النقر على رقم الآية',
  ayahLanguageSelectedLabel: (nativeLangName) => `عند رقم الآية: ${nativeLangName}`,
  smallLabel: 'صغير',
  largeLabel: 'كبير',
  pageThemeHeading: 'مظهر الصفحة',
  themePaperLabel: 'ورقي',
  themeWhiteLabel: 'أبيض',
  themeDarkLabel: 'ليلي',
  installAppBtn: 'إضافة التطبيق للشاشة الرئيسية',
  installAppSub: 'أنشئ اختصاراً سريعاً للقرآن على جهازك',
  installModalTitle: 'أضف المصحف إلى الشاشة الرئيسية',
  installModalDesc: 'اتبع هذه الخطوات البسيطة في متصفح هاتفك لإضافة أيقونة تطبيق القرآن الكريم على شاشتك الرئيسية:',
  installModalIosTitle: 'في أجهزة iPhone / Safari:',
  installModalIosStep1: 'اضغط على أيقونة المشاركة (Share) في الأسفل أو الأعلى.',
  installModalIosStep2: 'اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen) ثم إضافة.',
  installModalAndroidTitle: 'في أجهزة Android / Chrome:',
  installModalAndroidStep1: 'اضغط على قائمة النقاط الثلاث (⋮) في زاوية المتصفح.',
  installModalAndroidStep2: 'اختر "الإضافة إلى الشاشة الرئيسية" أو "تثبيت التطبيق".',
  understoodBtn: 'حسناً',
  savedBookmarksCount: (count) => `المحفوظات (${formatDigitsByLang(count, 'ar')})`,
  settingsSubtitle: 'تخصيص العرض والخط واللغة',

  reorderDragAria: (label) => `اسحب لإعادة ترتيب ${label}`,
  hideTranslationAria: (label) => `إخفاء ${label}`,
  showTranslationAria: (label) => `إظهار ${label}`,
  dragHintText: 'اسحب الخيارات يميناً ويساراً لتغيير الترتيب',

  autoScrollAria: 'التمرير التلقائي',
  autoScrollStepBackAria: 'الرجوع للأعلى قليلاً',
  autoScrollSpeedDownAria: 'تقليل سرعة التمرير',
  autoScrollSpeedUpAria: 'زيادة سرعة التمرير',
  autoScrollResumeAria: 'تشغيل التمرير التلقائي',
  autoScrollPauseAria: 'إيقاف التمرير مؤقتاً',
  autoScrollCloseAria: 'إغلاق التمرير التلقائي',
  autoScrollPausedLabel: 'متوقف',
  autoScrollSpeedLabel: (speed) => `السرعة ${formatDigitsByLang(speed, 'ar')}`,
  navIndex: 'الفهرس',
  navAutoScroll: 'تمرير تلقائي',
  navHelp: 'مساعدة',
  navRecitation: 'التلاوة',
  navSettings: 'الإعدادات',
  navHelpTitle: 'تواصل للدعم عبر واتساب',
  bottomNavAria: 'شريط التنقل السفلي',

  surahIndexOfTotal: (id, total) =>
    `سورة ${formatDigitsByLang(id, 'ar')} / ${formatDigitsByLang(total, 'ar')}`,
  surahBannerHeading: (id) => `سورة ${formatDigitsByLang(id, 'ar')}`,
  meaningPrefix: (meaning) => `المعنى / الموضوع: ${meaning}`,
  pauseRecitation: 'إيقاف التلاوة',
  resumeRecitation: 'استئناف التلاوة',
  listenFullSurah: 'الاستماع للسورة كاملة',
  audioSettingsAria: 'إعدادات الصوت والتحكم في التلاوة',
  audioSettingsTitle: 'التحكم في تلاوة القرآن',
  bothHiddenMessage: 'تم إخفاء النص القرآني والترجمة حالياً.',
  showArabicBtn: 'إظهار النص القرآني',
  showDefaultTranslationBtn: 'إظهار التفسير المختصر',
  loadingLanguageContent: 'جارٍ التحميل...',
  languageLoadError: 'تعذّر تحميل التفسير أو الترجمة.',
  toggleBookmarkTitle: 'حفظ / إزالة من المحفوظات',
  copyAyahTitle: 'نسخ الآية',
  copiedToast: 'تم نسخ الآية إلى الحافظة',
  ayahNumberTooltip: (langLabel) => `انقر لعرض التفسير (${langLabel})`,
  ayahNumberAria: (ayahDisplay, langLabel) => `الآية ${ayahDisplay} — عرض المعنى (${langLabel})`,
  ayahNumberHintShort: 'انقر لعرض المعنى',
  grammarWordHintShort: 'انقر لعرض الإعراب',
  playAyahLabel: 'استماع',
  pauseAyahLabel: 'إيقاف',
  prevSurahBtn: 'السورة السابقة',
  surahIndexBtn: 'فهرس السور',
  nextSurahBtn: 'السورة التالية',
  swipeHintDesktop: 'يمكنك استخدام أسهم لوحة المفاتيح ← أو → للتنقل بين السور',
  swipeHintMobile: 'اسحب يميناً أو يساراً للانتقال بين السور',
  copyCitationSurahWord: 'سورة',

  tafsirTitleMukhtasar: 'المختصر في تفسير القرآن الكريم',
  tafsirLoading: 'جارٍ تحميل التفسير...',
  tafsirNotFound: 'لم يتم العثور على تفسير هذه الآية.',
  tafsirLoadError: 'تعذّر تحميل التفسير، يُرجى المحاولة مجدداً.',
  bookmarkSavedLabel: 'محفوظة',
  bookmarkSaveLabel: 'حفظ',
  copyLabel: 'نسخ',

  grammarModalTitle: (surahId, surahName, ayahNum, wordNum) =>
    `سورة ${formatDigitsByLang(surahId, 'ar')} · ${surahName} · آية ${formatDigitsByLang(ayahNum, 'ar')} · كلمة ${formatDigitsByLang(wordNum, 'ar')}`,
  grammarModalSubtitle: 'تحليل الكلمة، علم الصرف والإعراب النحوي',
  grammarFullAyahPrompt: 'الآية كاملة (انقر على أي كلمة لتغيير التحليل):',
  grammarAnalyzingShort: 'جارٍ تحليل الإعراب...',
  grammarAnalyzingFull: 'جارٍ تحليل المعنى والصرف والإعراب...',
  grammarRolePrefix: 'الموقع الإعرابي:',
  grammarLemmaLabel: 'الصيغة الأصلية (Lemma)',
  grammarRootLabel: 'الجذر اللغوي',
  grammarSynonymsLabel: 'المُتَرَادِفَاتُ',
  grammarAntonymsLabel: 'الضِّدُّ',
  grammarPlayVoiceAria: 'الاستماع لنطق الكلمة بالعربية',
  grammarListenVoiceMobile: 'نطق الكلمة',
  grammarRetryBtn: 'إعادة المحاولة',
  grammarSarfCardTitle: 'بطاقة الصرف والباب ·',
  grammarSarfCardSuffix: '(التصريف)',
  grammarSarfMadi: 'الماضي',
  grammarSarfMadiMeaning: 'فعل ماضٍ',
  grammarSarfMudari: 'المضارع',
  grammarSarfMudariMeaning: 'حاضر ومستقبل',
  grammarSarfAmr: 'الأمر',
  grammarSarfAmrMeaning: 'صيغة الطلب',
  grammarSarfFail: 'اسم الفاعل',
  grammarSarfFailMeaning: 'الدال على الفاعل',
  grammarSarfMaful: 'اسم المفعول',
  grammarSarfMafulMeaning: 'الدال على المفعول',
  grammarSarfMasdar: 'المصدر',
  grammarSarfMasdarMeaning: 'أصل الاشتقاق',
  grammarClauseTypeTitle: 'نوع الجملة في سياق الآية',
  grammarWordTableTitle: 'جدول إعراب الكلمة المختارة',
  grammarWordTableSubtitle: 'ملخص الحالة والعلامة الإعرابية',
  grammarIrabCardTitle: 'الإعراب المفصّل ·',
  grammarIrabCardSuffix: '(النحو العربي)',
  grammarIrabMethodology: 'على منهج الآجرومية',
  grammarMorphCardTitle: 'الصرف ·',
  grammarMorphCardSuffix: '(البنية والاشتقاق)',
  grammarMorphCardSub: 'الميزان الصرفي والإعلال والجذر',
  grammarLegendMarfu: 'مرفوع / مبني / ضمير',
  grammarLegendMajrur: 'مجرور',
  grammarLegendMansub: 'منصوب',
  grammarLegendMajzum: 'مجزوم',
  grammarCopyLink: 'مشاركة الرابط',
  grammarLinkCopied: 'تم نسخ الرابط',
  grammarPrevWord: 'الكلمة السابقة',
  grammarNextWord: 'الكلمة التالية',
  grammarFetchError: 'تعذّر تحميل التحليل النحوي للكلمة.',

  audioModalTitle: 'استمع إلى تلاوة القرآن',
  audioStartLabel: 'البداية',
  audioEndLabel: 'النهاية',
  audioSelectStartSurahAria: 'اختر سورة البداية',
  audioSelectEndSurahAria: 'اختر سورة النهاية',
  audioSelectStartAyahAria: 'آية البداية',
  audioSelectEndAyahAria: 'آية النهاية',
  audioReciterLabel: 'اختيار القارئ',
  audioSpeedLabel: 'سرعة التلاوة',
  audioSpeedHint: 'التحكم في سرعة القراءة',
  audioRangeRepeatLabel: 'تكرار المقطع المحدد',
  audioRangeRepeatHint: 'إعادة التلاوة من البداية إلى النهاية',
  audioRepeatOnce: 'مرة واحدة',
  audioRepeatTimes: (count) => `${formatDigitsByLang(count, 'ar')} مرات`,
  audioRepeatLoop: 'تكرار مستمر',
  audioAyahRepeatLabel: 'تكرار كل آية',
  audioAyahRepeatHint: 'عدد مرات تكرار الآية الواحدة',
  audioStreamOnlyTitle: 'بث مباشر دون تخزين',
  audioStreamOnlyHint: 'تشغيل فوري بدون حفظ مؤقت',
  audioScrollWhilePlayingTitle: 'تمرير تلقائي أثناء التلاوة',
  audioScrollWhilePlayingHint: 'متابعة الآية المقروءة تلقائياً',
  audioCancelBtn: 'إلغاء',
  audioPlayBtn: 'تشغيل',
  audioSliderAria: 'تقدم التلاوة',
  audioQueuePosition: (cur, total) =>
    `${formatDigitsByLang(cur, 'ar')} / ${formatDigitsByLang(total, 'ar')}`,
  audioCachedProgress: (done, total) =>
    `تم الحفظ ${formatDigitsByLang(done, 'ar')}/${formatDigitsByLang(total, 'ar')}`,
  audioPauseAria: 'إيقاف مؤقت',
  audioPlayAria: 'تشغيل',
  audioPrevAria: 'الآية السابقة',
  audioNextAria: 'الآية التالية',
  audioStopAria: 'إيقاف',
  audioControlsBtnTitle: 'التحكم في التلاوة',
  audioNoAyahInRangeError: 'لم يتم العثور على آيات في النطاق المحدد.',
  audioLoadError: 'تعذّر تحميل الصوت. يُرجى التحقق من اتصال الإنترنت.',
  audioPlaybackError: 'تعذّر بدء تشغيل التلاوة.',

  pdfCouponModalTitle: 'احصل على مصحف مخصص بصيغة PDF',
  pdfCouponDesc: 'صمّم نسختك الخاصة من القرآن الكريم مع فهرس منسق وأرقام صفحات. ملف B5 جاهز للطباعة على أي طابعة عادية.',
  pdfCouponInputLabel: 'أدخل رمز القسيمة السري',
  pdfCouponPlaceholder: 'أدخل الرمز هنا...',
  pdfCouponVerifyBtn: 'تحقق من الرمز وانتقل لصفحة الإنشاء',
  pdfCouponWhatsappPrompt: 'لمعاينة صفحات نموذجية أو طلب رمز القسيمة، تواصل عبر واتساب.',
  pdfCouponWhatsappBtn: 'تواصل عبر واتساب',
  pdfModalTitle: 'تنزيل كتاب PDF مخصص',
  pdfModalSubtitle: 'مصحف مخصص • يتضمن الفهرس وأرقام الصفحات',
  pdfPaperSizeHeading: '١. اختر مقاس الورق',
  pdfContentHeading: '٢. محتويات الكتاب',
  pdfContentArabicLabel: 'النص القرآني بالرسم العربي',
  pdfContentTajweedLabel: 'مع ألوان التجويد',
  pdfContentTranslationOrderLabel: 'الترجمات / التفسير (اسحب لتغيير الترتيب)',
  pdfFontHeading: '٣. نوع الخط القرآني',
  pdfFontSizeHeading: '٤. حجم الخط',
  pdfImageQualityHeading: '٥. دقة وجودة ملف PDF',
  pdfSummaryHeading: 'ملخص الكتاب:',
  pdfSummaryText: (size, fontLabel, qualityLabel, totalPages) =>
    `ورق ${size} • ${fontLabel} • ${qualityLabel} • تقريباً ${formatDigitsByLang(totalPages, 'ar')} صفحة`,
  pdfEstimatedPages: (count) => `${formatDigitsByLang(count, 'ar')} صفحة`,
  pdfPreparingTitle: 'جارٍ تجهيز كتاب القرآن بصيغة PDF...',
  pdfPreparingSubtitle: 'يُرجى الانتظار وعدم إغلاق هذه الصفحة',
  pdfCancelBtn: 'إلغاء',
  pdfDownloadBtn: 'تنزيل PDF',
  pdfGeneratingBtn: 'جارٍ الإنشاء...',
  pdfPreviewCover: 'الغلاف',
  pdfPreviewIndex: 'الفهرس',
  pdfPreviewFirst: 'الصفحة الأولى',
  pdfPreviewLast: 'الصفحة الأخيرة',
  pdfVectorRequiredError: 'يلزم التحقق من رمز القسيمة لتصدير ملف PDF.',
  pdfNeedOneContentError: 'يجب تفعيل النص العربي أو ترجمة واحدة على الأقل.',
  pdfNoDataError: 'لا توجد بيانات للسور.',
  pdfSuccessNotice: 'تم تنزيل كتاب PDF بنجاح.',
  pdfErrorFallback: 'حدث خطأ أثناء إنشاء ملف PDF. حاول مرة أخرى.',

  exitModalTitle: 'هل تريد مغادرة تدبّر؟',
  exitModalMessage: 'ابقَ قليلاً وتدبّر المزيد من آيات القرآن الكريم.',
  exitStayBtn: 'مواصلة القراءة',
  exitConfirmBtn: 'خروج',

  loadingQuranText: 'جارٍ تجهيز سور وآيات القرآن الكريم...',
  loadingQuranFallbackError: 'تعذّر تحميل بيانات القرآن الكريم.',
  retryBtn: 'إعادة المحاولة',
  jumpToTopAria: 'العودة إلى الأعلى',
  reachedEndNotice: 'وصلت إلى نهاية الصفحة.',
  bookmarkAddedNotice: 'تمت إضافة الآية إلى المحفوظات.',
  bookmarkRemovedNotice: 'تمت إزالة الآية من المحفوظات.',
  popularSearchExamples: [
    { method: 'رقم الآية', query: '٢:٢٥٥', destination: 'آية الكرسي' },
    { method: 'اسم السورة', query: 'يس', destination: 'سورة يس' },
    { method: 'بحث باللفظ', query: 'الصمد', destination: 'سورة الإخلاص' },
    { method: 'بالأحرف الإنجليزية', query: 'Rahman', destination: 'سورة الرحمن' },
    { method: 'موضوع السورة', query: 'الرحمن', destination: 'نتائج القرآن' },
  ],
};

const ZH_COPY: AppCopy = {
  brandShort: '参悟',
  brandFull: '参悟尊贵古兰经',
  brandSubtitle: '古兰经原文与译文 • 阅读版',
  indexLabel: '目录',
  toggleSidebarAria: '展开或收起目录栏',
  translationToggleGroupAria: '阅读模式',
  quranOnlyModeLabel: '仅古兰经',
  quranWithTranslationModeLabel: '含译文',
  quranOnlyShortLabel: '仅原文',
  ayahByAyahShortLabel: '含释义经文',
  savedLabel: '收藏',
  savedTooltip: '查看已收藏的经文',
  settingsLabel: '阅读设置',
  settingsOpenAria: '打开古兰经设置',
  getCustomQuranCta: '定制古兰经 PDF',

  searchPlaceholder: '搜索章名、经文或关键词...',
  searchAria: '搜索章名或经文',
  voiceSearchTitle: '语音搜索',
  voiceSearchListening: '正在聆听…点击停止',
  voiceNotSupported: '当前浏览器不支持语音搜索',
  voiceMicPermissionDenied: '未授予麦克风权限',
  voiceNoSpeech: '未检测到语音，请重试',
  voiceErrorGeneric: '语音识别失败，请重试',
  clearSearchAria: '清除搜索内容',
  closeSearchAria: '关闭搜索',
  listeningBanner: '正在聆听…请说出章名或经文',
  stopLabel: '停止',
  recentSearches: '最近搜索',
  clearAll: '清空全部',
  examplesHint: '输入任意章名、编号、关键词或 2:255（示例）',
  surahHeading: '章节',
  ayahResultsHeading: (count) => `经文搜索结果（${formatDigitsByLang(count, 'zh')}）`,
  showingTopResults: (limit) => `显示前 ${formatDigitsByLang(limit, 'zh')} 条结果`,
  noSearchResults: (q) => `未找到与“${q}”相关的章节或经文。`,
  searchEmptyStateHint: '可输入中文词句、阿拉伯语词汇、章名（如 开端章 / Ya-Sin / يس）或 2:255 / 二:二五五',

  surahTab: '章节',
  indexTab: (count) => `目录（${formatDigitsByLang(count, 'zh')}）`,
  savedTab: (count) => `收藏（${formatDigitsByLang(count, 'zh')}）`,
  browseModeAria: '浏览模式',
  modeSurah: '章节',
  modeSurahCount: (count) => `章节（${formatDigitsByLang(count, 'zh')}）`,
  modeJuz: '卷次',
  modeJuzCount: (count) => `卷次（${formatDigitsByLang(count, 'zh')}）`,
  modePage: '页码',
  modePageCount: (count) => `页码（${formatDigitsByLang(count, 'zh')}）`,
  searchSurahOrAyahPlaceholder: '搜索章节或节号...',
  searchJuzOrSurahPlaceholder: '搜索卷次或章名...',
  directJuzPlaceholder: (max) => `直达卷次（一–${formatDigitsByLang(max, 'zh')}）`,
  directJuzAria: '直达卷次编号',
  directPagePlaceholder: (max) => `直达页码（一–${formatDigitsByLang(max, 'zh')}）`,
  directPageAria: '直达页码编号',
  allJuzOption: '全部卷次',
  allJuzOptionWithCount: (count) => `全部卷次（${formatDigitsByLang(count, 'zh')}）`,
  allJuzFilterAria: '按卷筛选页码',
  allJuzListAria: '全部三十卷列表',
  pagesShort: (count) => `${formatDigitsByLang(count, 'zh')} 页`,
  pageFilterPlaceholder: '页码或章名...',
  juzEmpty: '未找到匹配的卷次。',
  pageEmpty: '未找到匹配的古兰经页码。',
  surahOrAyahEmpty: '未找到匹配的章节或经文。',
  goBtn: '前往',
  juzPrefix: (num) => `第${formatDigitsByLang(num, 'zh')}卷`,
  pagePrefix: (num) => `第${formatDigitsByLang(num, 'zh')}页`,
  pagePrefixShort: (num) => `${formatDigitsByLang(num, 'zh')}页`,
  ayahWord: '节',
  ayahsCountLabel: (count) => `共 ${formatDigitsByLang(count, 'zh')} 节`,
  surahLabel: (num) => `第${formatDigitsByLang(num, 'zh')}章`,
  surahJumpHint: (surahName) => `跳转到${surahName}指定经文`,
  surahJumpPlaceholder: (max) => `节号（一–${formatDigitsByLang(max, 'zh')}）`,
  surahAyahAria: (surahName) => `${surahName}经文节号`,
  closeLabel: '关闭',
  savedEmptyText: '暂无收藏经文。阅读时点击任意经文旁的书签图标即可收藏。',
  removeBookmarkAria: '取消收藏',
  bookmarkedAyahPrefix: (ayahDisplay) => `第 ${ayahDisplay} 节`,

  continueReadingPrefix: '继续阅读',
  customizeQuranHeadline: '定制您的专属古兰经 PDF',
  customizeQuranShortBtn: '定制古兰经',
  filterAllSurahs: (count) => `全部章节（${formatDigitsByLang(count, 'zh')}）`,
  filterMakki: (count) => `麦加章（${formatDigitsByLang(count, 'zh')}）`,
  filterMadani: (count) => `麦地那章（${formatDigitsByLang(count, 'zh')}）`,
  juzDirectLabel: '按卷直达',
  juzJumpError: (max) => `请输入 1 到 ${formatDigitsByLang(max, 'zh')} 之间的卷号。`,
  pageDirectLabel: '按页直达',
  pageJumpError: (max) => `请输入 1 到 ${formatDigitsByLang(max, 'zh')} 之间的页码。`,
  juzSummaryPages: (juzNum, sp, ep) =>
    `第${formatDigitsByLang(juzNum, 'zh')}卷 · ${formatDigitsByLang(sp, 'zh')}–${formatDigitsByLang(ep, 'zh')}页`,
  pageHeaderLabel: (pageNum, juzNum) =>
    `第${formatDigitsByLang(pageNum, 'zh')}页 · 第${formatDigitsByLang(juzNum, 'zh')}卷`,
  surahListAria: '章节列表',
  juzFilterAria: '按卷筛选',
  searchPagePlaceholder: '页码或章节名称...',

  lastReadHeading: '最近阅读',
  favoriteAyahsHeading: '精选经文',
  manageLabel: '管理',
  manageFavoritesTitle: '管理精选经文',
  resetLabel: '重置',
  selectedCount: (count, max) =>
    `已选：${formatDigitsByLang(count, 'zh')}/${formatDigitsByLang(max, 'zh')}`,
  saveAndClose: '保存并关闭',
  addFavoriteLabel: '添加精选经文',
  maxFavoritesReached: (max) => `最多可添加 ${formatDigitsByLang(max, 'zh')} 节精选经文`,
  favoriteStripHint: '上下拖动调整顺序，也可编辑或删除',
  selectSurahAria: '选择章节',
  selectAyahAria: '经文节号',
  addLabel: '添加',
  deleteFavoriteAria: (label) => `删除 ${label}`,
  maxAyahRange: (max) => `（一–${formatDigitsByLang(max, 'zh')}）`,
  invalidFavoriteAyahError: '请输入有效的经文节号。',
  duplicateFavoriteError: '该节经文已在您的精选列表中。',
  maxFavoritesLimitError: (max) => `最多只能添加 ${formatDigitsByLang(max, 'zh')} 节精选经文。`,
  lastReadFallbackHint: '您最近阅读的章节与经文将自动显示在此处。',

  jumpQuickHeading: '快速跳转经文',
  surahDropdownAria: '选择章节',
  surahListDropdownAria: '一百一十四章列表',
  ayahNumberLabel: '经文节号',
  ayahWordWithRange: (max) => `节号（一–${formatDigitsByLang(max, 'zh')}）`,
  goToAyahBtn: '跳转',

  showOriginalArabic: '显示阿拉伯语原文',
  tajweedColors: '泰吉威德诵读标色',
  harakatOnLabel: '带音符原文',
  harakatOffLabel: '无音符原文',
  readingModeHeading: '阅读模式',
  modeBookLabel: '经书排版',
  modeVerseLabel: '逐节对照',
  modeReadLabel: '纯净阅读',
  grammarOnLabel: '语法解析开',
  grammarOffLabel: '语法解析关',
  recitationSectionLabel: '开启诵读',
  recitationOnAria: '隐藏诵读控制',
  recitationOffAria: '显示诵读控制',
  reciterHeading: '选择诵读家',
  arabicFontHeading: '阿拉伯语字体',
  arabicSizeHeading: '阿拉伯语字号',
  translationOrderHeading: '译文选择与排序',
  translationSizeHeading: '译文字号',
  languageAppAndAyahHeading: '应用界面语言',
  languageMenuHeading: '选择应用界面语言',
  languageSelectedLabel: (nativeLangName) => `应用语言：${nativeLangName}`,
  ayahModalLanguageHeading: '点击节号显示的译文',
  ayahLanguageSelectedLabel: (nativeLangName) => `点击节号：${nativeLangName}`,
  smallLabel: '较小',
  largeLabel: '较大',
  pageThemeHeading: '页面主题',
  themePaperLabel: '纸张',
  themeWhiteLabel: '纯白',
  themeDarkLabel: '夜间',
  installAppBtn: '添加到主屏幕',
  installAppSub: '在您的设备上创建快捷方式以便随时诵读',
  installModalTitle: '将古兰经添加到主屏幕',
  installModalDesc: '在手机浏览器中按以下步骤操作，即可一键从桌面打开本应用：',
  installModalIosTitle: 'iPhone / Safari 浏览器：',
  installModalIosStep1: '点击浏览器底部或顶部的“分享”图标。',
  installModalIosStep2: '选择“添加到主屏幕”，然后点击“添加”。',
  installModalAndroidTitle: 'Android / Chrome 浏览器：',
  installModalAndroidStep1: '点击浏览器右上角的三点（⋮）菜单。',
  installModalAndroidStep2: '选择“添加到主屏幕”或“安装应用”。',
  understoodBtn: '知道了',
  savedBookmarksCount: (count) => `收藏（${formatDigitsByLang(count, 'zh')}）`,
  settingsSubtitle: '自定义版式、字体与语言',

  reorderDragAria: (label) => `拖动调整 ${label} 的显示顺序`,
  hideTranslationAria: (label) => `隐藏 ${label}`,
  showTranslationAria: (label) => `显示 ${label}`,
  dragHintText: '左右拖动译文标签即可调整显示顺序',

  autoScrollAria: '自动滚动控制',
  autoScrollStepBackAria: '向上回退',
  autoScrollSpeedDownAria: '减慢滚动速度',
  autoScrollSpeedUpAria: '加快滚动速度',
  autoScrollResumeAria: '继续自动滚动',
  autoScrollPauseAria: '暂停自动滚动',
  autoScrollCloseAria: '关闭自动滚动',
  autoScrollPausedLabel: '已暂停',
  autoScrollSpeedLabel: (speed) => `速度 ${formatDigitsByLang(speed, 'zh')}`,
  navIndex: '目录',
  navAutoScroll: '自动滚动',
  navHelp: '帮助',
  navRecitation: '诵读',
  navSettings: '设置',
  navHelpTitle: '通过 WhatsApp 获取帮助',
  bottomNavAria: '底部导航栏',

  surahIndexOfTotal: (id, total) =>
    `第${formatDigitsByLang(id, 'zh')}章 / 共${formatDigitsByLang(total, 'zh')}章`,
  surahBannerHeading: (id) => `第${formatDigitsByLang(id, 'zh')}章`,
  meaningPrefix: (meaning) => `章义：${meaning}`,
  pauseRecitation: '暂停诵读',
  resumeRecitation: '继续诵读',
  listenFullSurah: '收听整章诵读',
  audioSettingsAria: '古兰经音频播放与诵读设置',
  audioSettingsTitle: '古兰经诵读控制',
  bothHiddenMessage: '目前阿拉伯语原文与译文均已隐藏。',
  showArabicBtn: '显示阿拉伯语原文',
  showDefaultTranslationBtn: '显示中文译文',
  loadingLanguageContent: '正在加载译文...',
  languageLoadError: '无法加载经注或译文。',
  toggleBookmarkTitle: '收藏 / 取消收藏',
  copyAyahTitle: '复制经文',
  copiedToast: '经文已复制到剪贴板',
  ayahNumberTooltip: (langLabel) => `点击查看${langLabel}经注与译文`,
  ayahNumberAria: (ayahDisplay, langLabel) => `第 ${ayahDisplay} 节 — 查看${langLabel}译文`,
  ayahNumberHintShort: '点击查看译文',
  grammarWordHintShort: '点击查看语法',
  playAyahLabel: '播放',
  pauseAyahLabel: '暂停',
  prevSurahBtn: '上一章',
  surahIndexBtn: '章节目录',
  nextSurahBtn: '下一章',
  swipeHintDesktop: '可使用键盘 ← 或 → 方向键切换章节',
  swipeHintMobile: '左右滑动屏幕可切换章节',
  copyCitationSurahWord: '章',

  tafsirTitleMukhtasar: '古兰经简明译注',
  tafsirLoading: '正在加载中文译文...',
  tafsirNotFound: '未找到该节经文的译文。',
  tafsirLoadError: '加载译文失败，请稍后重试。',
  bookmarkSavedLabel: '已收藏',
  bookmarkSaveLabel: '收藏',
  copyLabel: '复制',

  grammarModalTitle: (surahId, surahName, ayahNum, wordNum) =>
    `第${formatDigitsByLang(surahId, 'zh')}章 · ${surahName} · 第${formatDigitsByLang(ayahNum, 'zh')}节 · 第${formatDigitsByLang(wordNum, 'zh')}词`,
  grammarModalSubtitle: '词义分析、词法（Sarf）与句法（I‘rab）解析',
  grammarFullAyahPrompt: '整节经文（点击任意词汇切换分析）：',
  grammarAnalyzingShort: '正在解析语法...',
  grammarAnalyzingFull: '正在解析词义、词法与句法结构...',
  grammarRolePrefix: '句中成分：',
  grammarLemmaLabel: '原形词（Lemma）',
  grammarRootLabel: '词根（Root）',
  grammarSynonymsLabel: '近义词',
  grammarAntonymsLabel: '反义词',
  grammarPlayVoiceAria: '播放该词的阿拉伯语读音',
  grammarListenVoiceMobile: '听发音',
  grammarRetryBtn: '重试',
  grammarSarfCardTitle: '词法变位与词型 ·',
  grammarSarfCardSuffix: '（动词变位）',
  grammarSarfMadi: '过去式',
  grammarSarfMadiMeaning: '已然行为',
  grammarSarfMudari: '现在/将来式',
  grammarSarfMudariMeaning: '未然/持续',
  grammarSarfAmr: '命令式',
  grammarSarfAmrMeaning: '祈使要求',
  grammarSarfFail: '主动名词',
  grammarSarfFailMeaning: '施事者',
  grammarSarfMaful: '被动名词',
  grammarSarfMafulMeaning: '受事者',
  grammarSarfMasdar: '词源名词',
  grammarSarfMasdarMeaning: '动名词',
  grammarClauseTypeTitle: '所在从句类型',
  grammarWordTableTitle: '当前词汇句法简表',
  grammarWordTableSubtitle: '格位与句法标志一览',
  grammarIrabCardTitle: '句法解析 ·',
  grammarIrabCardSuffix: '（阿拉伯语句法）',
  grammarIrabMethodology: '传统经堂语法规范 · 中文说明',
  grammarMorphCardTitle: '词法 ·',
  grammarMorphCardSuffix: '（词形构造）',
  grammarMorphCardSub: '词秤、弱字母音变与词根派生',
  grammarLegendMarfu: '主格 / 固定词 / 代词',
  grammarLegendMajrur: '属格',
  grammarLegendMansub: '宾格',
  grammarLegendMajzum: '切格',
  grammarCopyLink: '分享链接',
  grammarLinkCopied: '已复制链接',
  grammarPrevWord: '上一词',
  grammarNextWord: '下一词',
  grammarFetchError: '获取阿拉伯语语法解析失败。',

  audioModalTitle: '聆听古兰经诵读',
  audioStartLabel: '起始',
  audioEndLabel: '结束',
  audioSelectStartSurahAria: '选择起始章节',
  audioSelectEndSurahAria: '选择结束章节',
  audioSelectStartAyahAria: '选择起始节号',
  audioSelectEndAyahAria: '选择结束节号',
  audioReciterLabel: '选择诵读家',
  audioSpeedLabel: '诵读语速',
  audioSpeedHint: '调节播放快慢',
  audioRangeRepeatLabel: '选定范围重复',
  audioRangeRepeatHint: '从起始到结束循环次数',
  audioRepeatOnce: '1 次',
  audioRepeatTimes: (count) => `${formatDigitsByLang(count, 'zh')} 次`,
  audioRepeatLoop: '连续循环',
  audioAyahRepeatLabel: '单节重复',
  audioAyahRepeatHint: '每节经文诵读次数',
  audioStreamOnlyTitle: '在线直连播放',
  audioStreamOnlyHint: '不缓存音频直接流式播放',
  audioScrollWhilePlayingTitle: '随诵读自动滚动',
  audioScrollWhilePlayingHint: '自动跟随当前播放的经文',
  audioCancelBtn: '取消',
  audioPlayBtn: '开始播放',
  audioSliderAria: '播放进度',
  audioQueuePosition: (cur, total) =>
    `${formatDigitsByLang(cur, 'zh')} / ${formatDigitsByLang(total, 'zh')}`,
  audioCachedProgress: (done, total) =>
    `已缓存 ${formatDigitsByLang(done, 'zh')}/${formatDigitsByLang(total, 'zh')}`,
  audioPauseAria: '暂停',
  audioPlayAria: '播放',
  audioPrevAria: '上一节',
  audioNextAria: '下一节',
  audioStopAria: '停止',
  audioControlsBtnTitle: '诵读控制',
  audioNoAyahInRangeError: '所选范围内未找到经文。',
  audioLoadError: '音频加载失败，请检查网络连接。',
  audioPlaybackError: '无法开始音频播放。',

  pdfCouponModalTitle: '获取定制版古兰经 PDF',
  pdfCouponDesc: '自由定制您的专属古兰经版本，内置清晰目录与页码。印刷级 B5 排版可直接用家用或商用打印机打印。',
  pdfCouponInputLabel: '输入访问兑换码',
  pdfCouponPlaceholder: '请输入兑换码...',
  pdfCouponVerifyBtn: '验证并进入 PDF 生成器',
  pdfCouponWhatsappPrompt: '如需试读样页或索取兑换码，请通过 WhatsApp 联系我们。',
  pdfCouponWhatsappBtn: '通过 WhatsApp 联系',
  pdfModalTitle: '下载定制古兰经 PDF 电子书',
  pdfModalSubtitle: '定制古兰经 • 内含完整目录与页码',
  pdfPaperSizeHeading: '一、选择纸张规格',
  pdfContentHeading: '二、选择包含内容',
  pdfContentArabicLabel: '阿拉伯语古兰经原文',
  pdfContentTajweedLabel: '启用泰吉威德诵读彩色标注',
  pdfContentTranslationOrderLabel: '译文 / 经注（左右拖动调整显示顺序）',
  pdfFontHeading: '三、阿拉伯语字体与样式',
  pdfFontSizeHeading: '四、字体大小',
  pdfImageQualityHeading: '五、PDF 清晰度（分辨率）',
  pdfSummaryHeading: '成书概要：',
  pdfSummaryText: (size, fontLabel, qualityLabel, totalPages) =>
    `${size} 纸张 • ${fontLabel} • ${qualityLabel} • 约 ${formatDigitsByLang(totalPages, 'zh')} 页`,
  pdfEstimatedPages: (count) => `约 ${formatDigitsByLang(count, 'zh')} 页`,
  pdfPreparingTitle: '正在生成古兰经 PDF 书籍...',
  pdfPreparingSubtitle: '请耐心等待，切勿关闭此页面',
  pdfCancelBtn: '取消',
  pdfDownloadBtn: '下载 PDF',
  pdfGeneratingBtn: '生成中...',
  pdfPreviewCover: '封面',
  pdfPreviewIndex: '目录',
  pdfPreviewFirst: '首页',
  pdfPreviewLast: '末页',
  pdfVectorRequiredError: '导出 PDF 书籍需要先验证兑换码。',
  pdfNeedOneContentError: '请至少保留阿拉伯语原文或一种译文。',
  pdfNoDataError: '暂无可用章节数据。',
  pdfSuccessNotice: 'PDF 电子书已成功下载。',
  pdfErrorFallback: '生成 PDF 失败，请重试。',

  exitModalTitle: '离开参悟古兰经？',
  exitModalMessage: '不妨多停留片刻，再参悟几节尊贵的古兰经文。',
  exitStayBtn: '继续阅读',
  exitConfirmBtn: '退出',

  loadingQuranText: '正在加载尊贵古兰经章节与经文...',
  loadingQuranFallbackError: '无法加载古兰经数据。',
  retryBtn: '重试',
  jumpToTopAria: '返回顶部',
  reachedEndNotice: '已到达页面底部。',
  bookmarkAddedNotice: '已添加到收藏列表。',
  bookmarkRemovedNotice: '已从收藏列表中移除。',
  popularSearchExamples: [
    { method: '经文编号', query: '2:255', destination: '宝座经文' },
    { method: '中文数字', query: '二:二五五', destination: '黄牛章 第二五五节' },
    { method: '中文章名', query: '至仁主', destination: '至仁主章' },
    { method: '阿拉伯语', query: 'الصمد', destination: '忠诚章' },
    { method: '中文译文', query: '仁慈', destination: '搜索全经文' },
  ],
};

export function getAppCopy(lang: TafsirLanguage): AppCopy {
  if (lang === 'en') return EN_COPY;
  if (lang === 'ar') return AR_COPY;
  if (lang === 'zh') return ZH_COPY;
  return BN_COPY;
}

export function getArabicFontOptionCopy(
  fontId: ArabicFontId,
  lang: TafsirLanguage
): { label: string; description: string } {
  const opt =
    ARABIC_FONT_OPTIONS.find((f) => f.id === fontId) ?? ARABIC_FONT_OPTIONS[0];
  if (lang === 'en') {
    return { label: opt.labelEn, description: opt.descriptionEn };
  }
  if (lang === 'ar') {
    return { label: opt.labelAr, description: opt.descriptionAr };
  }
  if (lang === 'zh') {
    return { label: opt.labelZh, description: opt.descriptionZh };
  }
  return { label: opt.labelBn, description: opt.descriptionBn };
}

export function getTranslationOptionLabel(
  trId: TranslationLanguage,
  lang: TafsirLanguage
): string {
  const opt =
    INLINE_TRANSLATION_OPTIONS.find((o) => o.id === trId) ??
    INLINE_TRANSLATION_OPTIONS[0];
  if (lang === 'en') return opt.labelEn;
  if (lang === 'ar') return opt.labelAr;
  if (lang === 'zh') return opt.labelZh;
  return opt.labelBn;
}

export function getTranslationFullLabel(
  trId: TranslationLanguage,
  lang: TafsirLanguage
): string {
  if (lang === 'en') {
    if (trId === 'bn') return 'Bengali Meaning';
    if (trId === 'en') return 'English Meaning';
    if (trId === 'ar') return 'Arabic Meaning';
    return 'Chinese Meaning';
  }
  if (lang === 'ar') {
    if (trId === 'bn') return 'معنى بنغالي';
    if (trId === 'en') return 'معنى إنجليزي';
    if (trId === 'ar') return 'معنى عربي';
    return 'معنى صيني';
  }
  if (lang === 'zh') {
    if (trId === 'bn') return '孟加拉语释义';
    if (trId === 'en') return '英语释义';
    if (trId === 'ar') return '阿拉伯语释义';
    return '中文释义';
  }
  if (trId === 'bn') return 'বাংলা অর্থ';
  if (trId === 'en') return 'ইংরেজি অর্থ';
  if (trId === 'ar') return 'আরবি অর্থ';
  return 'চাইনিজ অর্থ';
}

export function getTafsirLanguageLabel(
  targetId: TafsirLanguage,
  uiLang: TafsirLanguage
): string {
  const opt =
    TAFSIR_LANGUAGES.find((o) => o.id === targetId) ?? TAFSIR_LANGUAGES[2];
  if (uiLang === 'en') return opt.labelEn;
  if (uiLang === 'ar') return opt.labelAr;
  if (uiLang === 'zh') return opt.labelZh;
  return opt.labelBn;
}

export function getTafsirNativeLabel(targetId: TafsirLanguage): string {
  const opt =
    TAFSIR_LANGUAGES.find((o) => o.id === targetId) ?? TAFSIR_LANGUAGES[2];
  return opt.nativeLabel;
}

export function getThemeLabel(themeId: ThemeMode, lang: TafsirLanguage): string {
  const copy = getAppCopy(lang);
  if (themeId === 'white') return copy.themeWhiteLabel;
  if (themeId === 'dark') return copy.themeDarkLabel;
  return copy.themePaperLabel;
}

export function getPdfSizeDesc(sizeId: PdfPageSize, lang: TafsirLanguage): string {
  if (lang === 'en') {
    if (sizeId === 'B5') return '176 × 250 mm (Ideal book size)';
    if (sizeId === 'A5') return '148 × 210 mm (Pocket & handbook)';
    return '210 × 297 mm (Standard print)';
  }
  if (lang === 'ar') {
    if (sizeId === 'B5') return '١٧٦ × ٢٥٠ مم (مقاس الكتب المثالي)';
    if (sizeId === 'A5') return '١٤٨ × ٢١٠ مم (حجم الجيب والمطويات)';
    return '٢١٠ × ٢٩٧ مم (الطباعة القياسية)';
  }
  if (lang === 'zh') {
    if (sizeId === 'B5') return '176 × 250 毫米（理想书籍开本）';
    if (sizeId === 'A5') return '148 × 210 毫米（便携袖珍版）';
    return '210 × 297 毫米（标准 A4 排版）';
  }
  if (sizeId === 'B5') return '১৭৬ × ২৫০ মিমি (বইয়ের আদর্শ মাপ)';
  if (sizeId === 'A5') return '১৪৮ × ২১০ মিমি (পকেট ও হ্যান্ডবুক)';
  return '২১০ × ২৯৭ মিমি (স্ট্যান্ডার্ড প্রিন্ট)';
}

export function getPdfQualityCopy(
  qualityId: PdfImageQuality,
  lang: TafsirLanguage
): { label: string; sublabel: string } {
  if (lang === 'en') {
    if (qualityId === 'standard') return { label: 'Standard', sublabel: '200 DPI (Fast)' };
    if (qualityId === 'high') return { label: 'High HD', sublabel: '300 DPI (Print grade)' };
    return { label: 'Ultra HD', sublabel: '360 DPI (Maximum)' };
  }
  if (lang === 'ar') {
    if (qualityId === 'standard') return { label: 'قياسي', sublabel: '٢٠٠ DPI (سريع)' };
    if (qualityId === 'high') return { label: 'عالي الدقة HD', sublabel: '٣٠٠ DPI (مناسب للطباعة)' };
    return { label: 'فائق الدقة Ultra', sublabel: '٣٦٠ DPI (أعلى جودة)' };
  }
  if (lang === 'zh') {
    if (qualityId === 'standard') return { label: '标准', sublabel: '200 DPI（快速）' };
    if (qualityId === 'high') return { label: '高清 HD', sublabel: '300 DPI（印刷级）' };
    return { label: '超清 Ultra', sublabel: '360 DPI（最高画质）' };
  }
  if (qualityId === 'standard') return { label: 'স্ট্যান্ডার্ড', sublabel: '২০০ DPI (দ্রুত)' };
  if (qualityId === 'high') return { label: 'হাই HD', sublabel: '৩০০ DPI (প্রিন্ট মান)' };
  return { label: 'আল্ট্রা HD', sublabel: '৩৬০ DPI (সর্বোচ্চ)' };
}

export function getAudioErrorNotice(
  code: 'no_ayah' | 'load_error' | 'playback_error',
  lang: TafsirLanguage
): string {
  const copy = getAppCopy(lang);
  if (code === 'no_ayah') return copy.audioNoAyahInRangeError;
  if (code === 'load_error') return copy.audioLoadError;
  return copy.audioPlaybackError;
}

export function getReciterLabel(
  reciter: ReciterInfo,
  lang: TafsirLanguage,
  variant: 'short' | 'full' = 'short'
): string {
  return getReciterDisplayName(reciter, lang, variant);
}
