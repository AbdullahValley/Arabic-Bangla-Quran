import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  BookOpen,
  BookX,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Minus,
  Moon,
  Plus,
  Share,
  Smartphone,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { resolveClientAppBaseUrl } from '../utils/seo';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { RECITERS, type ReciterId } from '../types/audio';
import {
  ARABIC_FONT_OPTIONS,
  INLINE_TRANSLATION_OPTIONS,
  TAFSIR_LANGUAGES,
  type ArabicFontId,
  type ReadingLayout,
  type TafsirLanguage,
  type ThemeMode,
  type TranslationLanguage,
} from '../types/quran';
import {
  getArabicFontOptionCopy,
  getReciterLabel,
  getTafsirNativeLabel,
  getThemeLabel,
  getTranslationOptionLabel,
} from '../utils/i18n';
import { DraggableTranslationCheckboxes } from './DraggableTranslationCheckboxes';
import { HarakatIcon } from './HarakatIcon';
import { TajweedIcon } from './TajweedIcon';

export interface QuranSettingsContentProps {
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  fontSize: number;
  onChangeFontSize: (size: number) => void;
  arabicFontSize: number;
  onChangeArabicFontSize: (size: number) => void;
  showArabic: boolean;
  onToggleArabic: () => void;
  tajweedEnabled: boolean;
  onToggleTajweed: () => void;
  showHarakat: boolean;
  onToggleHarakat: () => void;
  selectedTranslations: TranslationLanguage[];
  translationOrder: TranslationLanguage[];
  onToggleTranslationLanguage: (lang: TranslationLanguage) => void;
  onReorderTranslations: (nextOrder: TranslationLanguage[]) => void;
  readingLayout: ReadingLayout;
  onChangeLayout: (layout: ReadingLayout) => void;
  reciterId: ReciterId;
  onChangeReciter: (reciterId: ReciterId) => void;
  arabicFont: ArabicFontId;
  onChangeArabicFont: (font: ArabicFontId) => void;
  appLanguage?: TafsirLanguage;
  onChangeAppLanguage?: (lang: TafsirLanguage) => void;
  tafsirLanguage: TafsirLanguage;
  onChangeTafsirLanguage: (lang: TafsirLanguage) => void;
  showBookmarks?: boolean;
  bookmarkCount?: number;
  onOpenBookmarks?: () => void;
  showPdfDownload?: boolean;
  onOpenPdfModal?: () => void;
  canDownload?: boolean;
  onAfterAction?: () => void;
  compactButtons?: boolean;
}

function getTranslationButtonLabel(
  selected: TranslationLanguage[],
  translationOrder: TranslationLanguage[],
  uiLang: TafsirLanguage
): string {
  const ordered = translationOrder
    .filter((id) => selected.includes(id))
    .map((id) => INLINE_TRANSLATION_OPTIONS.find((o) => o.id === id))
    .filter((o): o is (typeof INLINE_TRANSLATION_OPTIONS)[number] => Boolean(o));
  if (ordered.length === 0) {
    if (uiLang === 'en') return 'Translations Off';
    if (uiLang === 'ar') return 'إيقاف الترجمة';
    if (uiLang === 'zh') return '译文已关闭';
    return 'সব অনুবাদ বন্ধ';
  }
  const labels = ordered.map((o) => getTranslationOptionLabel(o.id, uiLang));
  if (labels.length === 1) {
    if (uiLang === 'en') return `${labels[0]} On`;
    if (uiLang === 'ar') return `${labels[0]} مفعّلة`;
    if (uiLang === 'zh') return `${labels[0]}译文已开启`;
    return `${labels[0]} অনুবাদ চালু`;
  }
  if (labels.length === 2) {
    if (uiLang === 'bn') return `${labels[0]}, ${labels[1]} চালু`;
    if (uiLang === 'zh') return labels.join('、');
    return labels.join(', ');
  }
  return uiLang === 'zh' ? labels.join('、') : labels.join(', ');
}

const STORAGE_TRANSLATION_DRAWER_OPEN = 'quran_book_translation_drawer_open_v1';

function readTranslationDrawerOpen(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(STORAGE_TRANSLATION_DRAWER_OPEN) !== 'false';
  } catch {
    return true;
  }
}

function writeTranslationDrawerOpen(open: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_TRANSLATION_DRAWER_OPEN, String(open));
  } catch {
    // Ignore storage write errors
  }
}

export const QuranSettingsContent: React.FC<QuranSettingsContentProps> = ({
  theme,
  onChangeTheme,
  fontSize,
  onChangeFontSize,
  arabicFontSize,
  onChangeArabicFontSize,
  showArabic,
  onToggleArabic,
  tajweedEnabled,
  onToggleTajweed,
  showHarakat,
  onToggleHarakat,
  selectedTranslations,
  translationOrder,
  onToggleTranslationLanguage,
  onReorderTranslations,
  readingLayout,
  onChangeLayout,
  reciterId,
  onChangeReciter,
  arabicFont,
  onChangeArabicFont,
  appLanguage,
  onChangeAppLanguage,
  tafsirLanguage,
  onChangeTafsirLanguage,
  showBookmarks = false,
  bookmarkCount = 0,
  onOpenBookmarks,
  showPdfDownload = false,
  onOpenPdfModal,
  canDownload = true,
  onAfterAction,
  compactButtons = false,
}) => {
  const { lang, copy, n } = useAppLanguage();
  const [translationMenuOpen, setTranslationMenuOpen] = useState<boolean>(
    readTranslationDrawerOpen
  );
  const [tafsirMenuOpen, setTafsirMenuOpen] = useState(false);
  const [appLangMenuOpen, setAppLangMenuOpen] = useState(false);
  const appLangRef = useRef<HTMLDivElement>(null);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useModalBackHandler(installGuideOpen, () => setInstallGuideOpen(false));

  useEffect(() => {
    if (!appLangMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        appLangRef.current &&
        !appLangRef.current.contains(e.target as Node)
      ) {
        setAppLangMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAppLangMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [appLangMenuOpen]);

  const handleInstallShortcutClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onAfterAction?.();
      }
      return;
    }
    setCopiedLink(false);
    setInstallGuideOpen(true);
  };

  const siteUrl =
    typeof window !== 'undefined' ? resolveClientAppBaseUrl() : '';

  const handleCopySiteUrl = async () => {
    if (!siteUrl) return;
    try {
      await navigator.clipboard.writeText(siteUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore clipboard errors
    }
  };

  const translationButtonLabel = getTranslationButtonLabel(
    selectedTranslations,
    translationOrder,
    lang
  );
  const isTranslationEnabled = selectedTranslations.length > 0;
  const activeTafsirNativeLabel = getTafsirNativeLabel(tafsirLanguage);

  const showArabicOffLabel =
    lang === 'en'
      ? 'Arabic Script Off'
      : lang === 'ar'
        ? 'إخفاء النص القرآني'
        : lang === 'zh'
          ? '隐藏阿文原文'
          : 'মূল আরবি বন্ধ';
  const tajweedOffLabel =
    lang === 'en'
      ? 'Tajweed Colors Off'
      : lang === 'ar'
        ? 'تعطيل ألوان التجويد'
        : lang === 'zh'
          ? '关闭泰吉威德配色'
          : 'তাজউইদ রং বন্ধ';
  const recitationOffLabel =
    lang === 'en'
      ? 'Recitation Off'
      : lang === 'ar'
        ? 'إيقاف التلاوة'
        : lang === 'zh'
          ? '关闭诵读'
          : 'তিলাওয়াত বন্ধ';

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const btnBorderClass =
    theme === 'paper'
      ? 'border-[#DFD5C3] hover:bg-[#EFE8D8]'
      : theme === 'white'
        ? 'border-neutral-200 hover:bg-neutral-100'
        : 'border-[#2D2823] hover:bg-[#24201C]';

  const gridBtnPad = compactButtons ? 'px-1.5 py-1.5' : 'px-2 py-1.5';

  return (
    <>
      {appLanguage && onChangeAppLanguage && (
        <div
          ref={appLangRef}
          className={`relative mb-3.5 border-b pb-3.5 ${
            theme === 'dark'
              ? 'border-[#2D2823]'
              : theme === 'white'
                ? 'border-neutral-200'
                : 'border-[#E2D8C5]'
          }`}
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold opacity-85">
              <Globe
                className={`h-4 w-4 shrink-0 ${
                  theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]'
                }`}
              />
              <span className="truncate">{copy.languageMenuHeading}</span>
            </div>

            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAppLangMenuOpen((prev) => !prev);
                  setTafsirMenuOpen(false);
                }}
                aria-haspopup="menu"
                aria-expanded={appLangMenuOpen}
                className={`relative inline-flex min-w-[126px] items-center justify-center rounded-md border px-7 py-1.5 text-center text-xs font-medium transition-colors ${btnBorderClass} ${
                  theme === 'dark'
                    ? 'bg-[#171512]'
                    : theme === 'white'
                      ? 'bg-neutral-50/80'
                      : 'bg-[#F4EFE3]/70'
                }`}
              >
                <span
                  className={
                    appLanguage === 'en'
                      ? 'font-sans'
                      : appLanguage === 'ar'
                        ? 'font-arabic-ui'
                        : appLanguage === 'zh'
                          ? 'font-chinese-serif'
                          : 'font-book-serif'
                  }
                >
                  {getTafsirNativeLabel(appLanguage)}
                </span>
                <ChevronDown
                  className={`absolute end-2 top-1/2 h-3.5 w-3.5 shrink-0 -translate-y-1/2 opacity-70 transition-transform ${
                    appLangMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {appLangMenuOpen && (
                <div
                  role="menu"
                  aria-label={copy.languageMenuHeading}
                  className={`absolute end-0 top-full z-30 mt-1.5 min-w-[152px] rounded-lg border p-1 shadow-xl ${
                    theme === 'dark'
                      ? 'border-[#332E29] bg-[#1F1C19] text-[#EAE4D7]'
                      : theme === 'white'
                        ? 'border-neutral-200 bg-white text-neutral-900'
                        : 'border-[#DFD5C3] bg-[#FBF8F1] text-[#1C1917]'
                  }`}
                >
                  {TAFSIR_LANGUAGES.map((opt) => {
                    const code = opt.id;
                    const active = appLanguage === code;
                    const nativeLabel = getTafsirNativeLabel(code);
                    const langFont =
                      code === 'en'
                        ? 'font-sans'
                        : code === 'ar'
                          ? 'font-arabic-ui'
                          : code === 'zh'
                            ? 'font-chinese-serif'
                            : 'font-book-serif';
                    return (
                      <button
                        key={code}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          onChangeAppLanguage(code);
                          setAppLangMenuOpen(false);
                        }}
                        className={`${langFont} relative flex w-full items-center justify-center rounded-md px-7 py-2 text-center text-xs font-medium transition-colors ${
                          active
                            ? theme === 'dark'
                              ? 'bg-emerald-950/75 text-emerald-300'
                              : 'bg-[#14532D]/10 text-[#14532D]'
                            : theme === 'dark'
                              ? 'hover:bg-[#2A2621]'
                              : theme === 'white'
                                ? 'hover:bg-neutral-100'
                                : 'hover:bg-[#EFE8D8]'
                        }`}
                      >
                        <span>{nativeLabel}</span>
                        {active && (
                          <Check className="absolute end-2.5 top-1/2 h-3.5 w-3.5 shrink-0 -translate-y-1/2" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {( (showBookmarks && onOpenBookmarks) || (showPdfDownload && onOpenPdfModal) ) && (
        <div
          className={`mb-4 space-y-2 border-b pb-4 ${
            theme === 'dark'
              ? 'border-[#2D2823]'
              : theme === 'white'
                ? 'border-neutral-200'
                : 'border-[#E2D8C5]'
          }`}
        >
          {showBookmarks && onOpenBookmarks && (
            <button
              type="button"
              onClick={() => {
                onOpenBookmarks();
                onAfterAction?.();
              }}
              className={`font-book-serif flex w-full items-center justify-center gap-1.5 rounded border py-2 text-xs font-medium transition-colors ${btnBorderClass}`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span className="tabular-nums">{copy.savedBookmarksCount(bookmarkCount)}</span>
            </button>
          )}

          {showPdfDownload && onOpenPdfModal && (
            <button
              type="button"
              onClick={() => {
                onOpenPdfModal();
                onAfterAction?.();
              }}
              disabled={!canDownload}
              className={`flex w-full items-center justify-center gap-1.5 rounded py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                theme === 'dark'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-[#14532D] text-white hover:bg-[#166534]'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{copy.getCustomQuranCta}</span>
            </button>
          )}
        </div>
      )}

      {/* Arabic / Translation & Tafsir/App Language Visibility */}
      <div className="mb-4">
        <div className="grid grid-cols-[1.18fr_0.82fr] gap-2">
          <button
            type="button"
            onClick={() => {
              setTranslationMenuOpen((prev) => {
                const next = !prev;
                writeTranslationDrawerOpen(next);
                return next;
              });
              setTafsirMenuOpen(false);
            }}
            aria-expanded={translationMenuOpen}
            aria-pressed={isTranslationEnabled}
            className={`inline-flex min-w-0 items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
              isTranslationEnabled
                ? theme === 'dark'
                  ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                  : 'border-[#14532D] bg-[#14532D] text-white'
                : btnBorderClass
            }`}
          >
            {isTranslationEnabled ? (
              <Eye className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">{translationButtonLabel}</span>
            <ChevronDown
              className={`h-3 w-3 shrink-0 transition-transform ${
                translationMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          <button
            type="button"
            onClick={onToggleArabic}
            aria-pressed={showArabic}
            className={`inline-flex items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
              showArabic
                ? theme === 'dark'
                  ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                  : 'border-[#14532D] bg-[#14532D] text-white'
                : btnBorderClass
            }`}
          >
            {showArabic ? (
              <Eye className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">
              {showArabic ? copy.showOriginalArabic : showArabicOffLabel}
            </span>
          </button>
        </div>
        {translationMenuOpen && (
          <DraggableTranslationCheckboxes
            translationOrder={translationOrder}
            selectedTranslations={selectedTranslations}
            onToggleTranslationLanguage={onToggleTranslationLanguage}
            onReorderTranslations={onReorderTranslations}
            theme={theme}
          />
        )}
        <button
          type="button"
          onClick={() => {
            setTafsirMenuOpen((prev) => !prev);
            setAppLangMenuOpen(false);
          }}
          aria-expanded={tafsirMenuOpen}
          className={`mt-2 inline-flex w-full min-w-0 items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${btnBorderClass}`}
        >
          <span className="truncate">
            {`${copy.ayahModalLanguageHeading}${lang === 'zh' ? '：' : ': '}${activeTafsirNativeLabel}`}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 transition-transform ${
              tafsirMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
        {tafsirMenuOpen && (
          <div
            role="menu"
            aria-label={copy.ayahModalLanguageHeading}
            className={`mt-2 rounded-md border p-1.5 ${
              theme === 'dark'
                ? 'border-[#2D2823] bg-[#141210]'
                : theme === 'white'
                  ? 'border-neutral-200 bg-neutral-50'
                  : 'border-[#E2D8C5] bg-[#F4EFE3]'
            }`}
          >
            <div className="grid grid-cols-2 gap-1.5">
              {TAFSIR_LANGUAGES.map((opt) => {
                const active = tafsirLanguage === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => {
                      onChangeTafsirLanguage(opt.id);
                      setTafsirMenuOpen(false);
                    }}
                    className={`inline-flex items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/80 text-emerald-200'
                          : 'border-[#14532D] bg-[#14532D] text-white'
                        : theme === 'dark'
                          ? 'border-[#2D2823] hover:bg-[#24201C]'
                          : theme === 'white'
                            ? 'border-neutral-200 hover:bg-neutral-200/70'
                            : 'border-[#DFD5C3] hover:bg-[#EAE1CE]'
                    }`}
                  >
                    {active && <Check className="h-3 w-3 shrink-0" />}
                    <span>{getTafsirNativeLabel(opt.id)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Reading Layout */}
      <div className="mb-4">
        <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
          {copy.readingModeHeading}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onChangeLayout(readingLayout === 'book' ? 'read' : 'book')
            }
            aria-pressed={readingLayout === 'book'}
            className={`inline-flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              readingLayout === 'book'
                ? theme === 'dark'
                  ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                  : 'border-[#14532D] bg-[#14532D] text-white'
                : btnBorderClass
            }`}
          >
            {readingLayout === 'book' ? (
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <BookX className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {readingLayout === 'book' ? copy.grammarOnLabel : copy.grammarOffLabel}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeLayout(readingLayout === 'verse' ? 'read' : 'verse')
            }
            aria-pressed={readingLayout === 'verse'}
            className={`inline-flex items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              readingLayout === 'verse'
                ? theme === 'dark'
                  ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                  : 'border-[#14532D] bg-[#14532D] text-white'
                : btnBorderClass
            }`}
          >
            {readingLayout === 'verse' ? (
              <Volume2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {readingLayout === 'verse' ? copy.recitationSectionLabel : recitationOffLabel}
            </span>
          </button>
        </div>
      </div>

      {/* Default Reciter */}
      <div className="mb-4">
        <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
          {copy.reciterHeading}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {RECITERS.map((r) => {
            const active = reciterId === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onChangeReciter(r.id)}
                aria-pressed={active}
                className={`inline-flex items-center justify-center rounded border text-center text-[11px] leading-snug font-medium transition-colors ${gridBtnPad} ${
                  active
                    ? theme === 'dark'
                      ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                      : 'border-[#14532D] bg-[#14532D] text-white'
                    : btnBorderClass
                }`}
              >
                <span>{getReciterLabel(r, lang, 'short')}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Preferred Arabic Font */}
      <div className="mb-4">
        <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
          {copy.arabicFontHeading}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {ARABIC_FONT_OPTIONS.map((opt) => {
            const active = arabicFont === opt.id;
            const fontCopy = getArabicFontOptionCopy(opt.id, lang);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeArabicFont(opt.id)}
                aria-pressed={active}
                title={fontCopy.description}
                className={`inline-flex items-center justify-center rounded border text-center text-[11px] leading-snug font-medium transition-colors ${gridBtnPad} ${
                  active
                    ? theme === 'dark'
                      ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                      : 'border-[#14532D] bg-[#14532D] text-white'
                    : btnBorderClass
                }`}
              >
                <span>{fontCopy.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onToggleHarakat}
            aria-pressed={showHarakat}
            className={`inline-flex items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              showHarakat
                ? theme === 'dark'
                  ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                  : 'border-[#14532D] bg-[#14532D] text-white'
                : btnBorderClass
            }`}
          >
            <HarakatIcon active={showHarakat} />
            <span className="truncate">
              {showHarakat ? copy.harakatOnLabel : copy.harakatOffLabel}
            </span>
          </button>
          <button
            type="button"
            onClick={onToggleTajweed}
            aria-pressed={tajweedEnabled}
            className={`inline-flex items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              tajweedEnabled
                ? theme === 'dark'
                  ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                  : 'border-[#14532D] bg-[#14532D] text-white'
                : btnBorderClass
            }`}
          >
            <TajweedIcon active={tajweedEnabled} theme={theme} />
            <span className="truncate">
              {tajweedEnabled ? copy.tajweedColors : tajweedOffLabel}
            </span>
          </button>
        </div>
      </div>

      {/* Arabic Font Size */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <span className={`text-xs font-medium ${mutedClass}`}>
            {copy.arabicSizeHeading}
          </span>
          <span className="text-xs font-semibold tabular-nums">
            {n(arabicFontSize)}px
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onChangeArabicFontSize(Math.max(20, arabicFontSize - 2))
            }
            aria-label={`${copy.arabicSizeHeading} -`}
            className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
          >
            <Minus className="h-3.5 w-3.5" /> {copy.smallLabel}
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeArabicFontSize(Math.min(60, arabicFontSize + 2))
            }
            aria-label={`${copy.arabicSizeHeading} +`}
            className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
          >
            <Plus className="h-3.5 w-3.5" /> {copy.largeLabel}
          </button>
        </div>
      </div>

      {/* Translation Font Size */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <span className={`text-xs font-medium ${mutedClass}`}>
            {copy.translationSizeHeading}
          </span>
          <span className="text-xs font-semibold tabular-nums">{n(fontSize)}px</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeFontSize(Math.max(15, fontSize - 1))}
            aria-label={`${copy.translationSizeHeading} -`}
            className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
          >
            <Minus className="h-3.5 w-3.5" /> {copy.smallLabel}
          </button>
          <button
            type="button"
            onClick={() => onChangeFontSize(Math.min(40, fontSize + 1))}
            aria-label={`${copy.translationSizeHeading} +`}
            className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
          >
            <Plus className="h-3.5 w-3.5" /> {copy.largeLabel}
          </button>
        </div>
      </div>

      {/* Theme */}
      <div className={!isInstalled ? 'mb-4' : showPdfDownload ? 'mb-4' : 'mb-1'}>
        <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
          {copy.pageThemeHeading}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onChangeTheme('paper')}
            className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-medium transition-colors ${
              theme === 'paper'
                ? 'border-[#855E22] bg-[#F3E9D2] text-[#1C1917]'
                : btnBorderClass
            }`}
          >
            <FileText className="h-3 w-3" /> {getThemeLabel('paper', lang)}
          </button>
          <button
            type="button"
            onClick={() => onChangeTheme('white')}
            className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-medium transition-colors ${
              theme === 'white'
                ? 'border-neutral-900 bg-neutral-100 text-neutral-950'
                : btnBorderClass
            }`}
          >
            <Sun className="h-3 w-3" /> {getThemeLabel('white', lang)}
          </button>
          <button
            type="button"
            onClick={() => onChangeTheme('dark')}
            className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-medium transition-colors ${
              theme === 'dark'
                ? 'border-emerald-500 bg-[#2A2621] text-[#EAE4D7]'
                : btnBorderClass
            }`}
          >
            <Moon className="h-3 w-3" /> {getThemeLabel('dark', lang)}
          </button>
        </div>
      </div>

      {/* Add to Home Screen Shortcut (Al Quran) */}
      {!isInstalled && (
        <div
          className={`border-t pt-3.5 ${
            theme === 'dark'
              ? 'border-[#2D2823]'
              : theme === 'white'
                ? 'border-neutral-200'
                : 'border-[#E2D8C5]'
          }`}
        >
          <button
            type="button"
            onClick={() => void handleInstallShortcutClick()}
            className={`flex w-full items-center justify-between gap-2.5 rounded-md border px-3 py-2 text-start transition-colors ${btnBorderClass}`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="./pwa-192x192.png?v=2"
                alt="Al Quran"
                className="h-8 w-8 shrink-0 rounded-lg border border-black/10 bg-white object-cover shadow-xs"
              />
              <div className="min-w-0">
                <div className="font-book-serif truncate text-xs font-semibold">
                  {copy.installAppBtn}
                </div>
                <div className={`truncate text-[11px] ${mutedClass}`}>
                  {copy.installAppSub}
                </div>
              </div>
            </div>
            <Smartphone className={`h-4 w-4 shrink-0 ${mutedClass}`} />
          </button>
        </div>
      )}

      {installGuideOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-settings-portal="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
            onClick={() => setInstallGuideOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm rounded-xl border p-5 shadow-2xl ${
                theme === 'dark'
                  ? 'border-[#332E29] bg-[#181614] text-[#EAE4D7]'
                  : theme === 'white'
                    ? 'border-neutral-200 bg-white text-neutral-950'
                    : 'border-[#DFD5C3] bg-[#FBF8F1] text-[#1C1917]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="./pwa-192x192.png?v=2"
                    alt="Al Quran"
                    className="h-12 w-12 shrink-0 rounded-xl border border-black/10 bg-white object-cover shadow-xs"
                  />
                  <div>
                    <h3
                      id="pwa-install-guide-title"
                      className="text-base font-bold tracking-tight"
                    >
                      {copy.installModalTitle}
                    </h3>
                    <p className={`text-xs ${mutedClass}`}>
                      {copy.installModalDesc}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInstallGuideOpen(false)}
                  aria-label={copy.closeLabel}
                  className={`rounded-md p-1.5 transition-colors ${btnBorderClass}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {siteUrl && (
                <div
                  className={`mt-3.5 flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-[11px] ${
                    theme === 'dark'
                      ? 'border-[#2D2823] bg-[#12100E] text-[#C8BFB0]'
                      : theme === 'white'
                        ? 'border-neutral-200 bg-neutral-50 text-neutral-700'
                        : 'border-[#E2D8C5] bg-[#F3EDE0] text-[#4B443B]'
                  }`}
                >
                  <span className="truncate font-mono">{siteUrl}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopySiteUrl()}
                    className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors ${
                      theme === 'dark'
                        ? 'bg-[#26221D] text-[#EAE4D7] hover:bg-[#322C25]'
                        : 'bg-white text-[#1C1917] shadow-xs hover:bg-neutral-100'
                    }`}
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" />
                        <span>{copy.grammarLinkCopied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>{copy.copyLabel}</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="font-book-serif mt-4 space-y-2 text-xs leading-relaxed">
                {isIOS ? (
                  <>
                    <div className="font-semibold">{copy.installModalIosTitle}</div>
                    <ol className="list-decimal space-y-1.5 ps-4">
                      <li className="flex items-start gap-1">
                        <Share className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{copy.installModalIosStep1}</span>
                      </li>
                      <li>{copy.installModalIosStep2}</li>
                    </ol>
                  </>
                ) : (
                  <>
                    <div className="font-semibold">{copy.installModalAndroidTitle}</div>
                    <ol className="list-decimal space-y-1.5 ps-4">
                      <li>{copy.installModalAndroidStep1}</li>
                      <li>{copy.installModalAndroidStep2}</li>
                    </ol>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setInstallGuideOpen(false)}
                className={`mt-4 w-full rounded-md py-2 text-xs font-semibold transition-colors ${
                  theme === 'dark'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-[#14532D] text-white hover:bg-[#166534]'
                }`}
              >
                {copy.understoodBtn}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
