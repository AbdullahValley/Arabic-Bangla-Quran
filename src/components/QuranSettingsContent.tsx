import React, { useState } from 'react';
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
import { useModalBackHandler } from '../hooks/useModalBackHandler';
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
import { DraggableTranslationCheckboxes } from './DraggableTranslationCheckboxes';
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
  translationOrder: TranslationLanguage[]
): string {
  const ordered = translationOrder
    .filter((id) => selected.includes(id))
    .map((id) => INLINE_TRANSLATION_OPTIONS.find((o) => o.id === id))
    .filter((o): o is (typeof INLINE_TRANSLATION_OPTIONS)[number] => Boolean(o));
  if (ordered.length === 0) return 'সব অনুবাদ বন্ধ';
  if (ordered.length === 1) return `${ordered[0].labelBn} অনুবাদ চালু`;
  if (ordered.length === 2) {
    return `${ordered[0].labelBn}, ${ordered[1].labelBn} চালু`;
  }
  return ordered.map((o) => o.labelBn).join(', ');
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
  const [translationMenuOpen, setTranslationMenuOpen] = useState(false);
  const [tafsirMenuOpen, setTafsirMenuOpen] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useModalBackHandler(installGuideOpen, () => setInstallGuideOpen(false));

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
    typeof window !== 'undefined' ? window.location.origin : '';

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
    translationOrder
  );
  const isTranslationEnabled = selectedTranslations.length > 0;
  const activeTafsirLabel =
    TAFSIR_LANGUAGES.find((opt) => opt.id === tafsirLanguage)?.labelBn ?? 'বাংলা';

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
              <span>সংরক্ষিত ({bookmarkCount})</span>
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
              <span>কাস্টমাইজড কুরআন নিন</span>
            </button>
          )}
        </div>
      )}

      {/* Arabic / Translation & Tafsir Language Visibility */}
      <div className="mb-4">
        <div className="grid grid-cols-[0.82fr_1.18fr] gap-2">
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
            <span>মূল আরবি {showArabic ? 'চালু' : 'বন্ধ'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTranslationMenuOpen((prev) => !prev);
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
        <div className="mt-2 grid grid-cols-[0.82fr_1.18fr] gap-2">
          <button
            type="button"
            onClick={onToggleTajweed}
            aria-pressed={tajweedEnabled}
            className={`inline-flex items-center justify-center gap-1.5 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
              tajweedEnabled
                ? theme === 'dark'
                  ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                  : 'border-[#14532D] bg-[#14532D] text-white'
                : btnBorderClass
            }`}
          >
            <TajweedIcon active={tajweedEnabled} theme={theme} />
            <span>{tajweedEnabled ? 'তাজউইদ রং চালু' : 'তাজউইদ রং বন্ধ'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTafsirMenuOpen((prev) => !prev);
              setTranslationMenuOpen(false);
            }}
            aria-expanded={tafsirMenuOpen}
            className={`inline-flex min-w-0 items-center justify-center gap-1 rounded border px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${btnBorderClass}`}
          >
            <span className="truncate">আয়াত নম্বরে: {activeTafsirLabel}</span>
            <ChevronDown
              className={`h-3 w-3 shrink-0 transition-transform ${
                tafsirMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
        {tafsirMenuOpen && (
          <div
            role="menu"
            aria-label="আয়াত নম্বরে ক্লিকে অনুবাদ"
            className={`mt-2 rounded-md border p-1.5 ${
              theme === 'dark'
                ? 'border-[#2D2823] bg-[#141210]'
                : theme === 'white'
                  ? 'border-neutral-200 bg-neutral-50'
                  : 'border-[#E2D8C5] bg-[#F4EFE3]'
            }`}
          >
            <div
              className={`mb-1.5 border-b px-1.5 pb-1 text-center text-[11px] font-medium ${mutedClass} ${
                theme === 'dark'
                  ? 'border-[#2D2823]'
                  : theme === 'white'
                    ? 'border-neutral-200'
                    : 'border-[#DFD5C3]'
              }`}
            >
              আয়াত নম্বরে ক্লিকে অনুবাদ
            </div>
            <div className="grid grid-cols-3 gap-1.5">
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
                    <span>{opt.labelBn}</span>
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
          আমার পড়ার ধরন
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
            <span>{readingLayout === 'book' ? 'গ্রামার চালু' : 'গ্রামার বন্ধ'}</span>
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
            <span>{readingLayout === 'verse' ? 'তিলাওয়াত চালু' : 'তিলাওয়াত বন্ধ'}</span>
          </button>
        </div>
      </div>

      {/* Default Reciter (আমার প্রিয় ক্বারী) */}
      <div className="mb-4">
        <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
          আমার প্রিয় ক্বারী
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
                <span>{r.shortNameBn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Preferred Arabic Font (আমার প্রিয় আরবি ফন্ট) */}
      <div className="mb-4">
        <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
          আমার প্রিয় আরবি ফন্ট
        </div>
        <div className="grid grid-cols-2 gap-2">
          {ARABIC_FONT_OPTIONS.map((opt) => {
            const active = arabicFont === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeArabicFont(opt.id)}
                aria-pressed={active}
                title={opt.descriptionBn}
                className={`inline-flex items-center justify-center rounded border text-center text-[11px] leading-snug font-medium transition-colors ${gridBtnPad} ${
                  active
                    ? theme === 'dark'
                      ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                      : 'border-[#14532D] bg-[#14532D] text-white'
                    : btnBorderClass
                }`}
              >
                <span>{opt.labelBn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Arabic Font Size */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <span className={`text-xs font-medium ${mutedClass}`}>
            মূল আরবি লেখার আকার
          </span>
          <span className="text-xs font-semibold tabular-nums">
            {arabicFontSize}px
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onChangeArabicFontSize(Math.max(20, arabicFontSize - 2))
            }
            aria-label="মূল আরবি লেখার আকার ছোট করুন"
            className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
          >
            <Minus className="h-3.5 w-3.5" /> ছোট
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeArabicFontSize(Math.min(60, arabicFontSize + 2))
            }
            aria-label="মূল আরবি লেখার আকার বড় করুন"
            className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
          >
            <Plus className="h-3.5 w-3.5" /> বড়
          </button>
        </div>
      </div>

      {/* Translation Font Size */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <span className={`text-xs font-medium ${mutedClass}`}>
            অনুবাদের ভাষা লেখার আকার
          </span>
          <span className="text-xs font-semibold tabular-nums">{fontSize}px</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeFontSize(Math.max(15, fontSize - 1))}
            aria-label="অনুবাদের ভাষা লেখার আকার ছোট করুন"
            className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
          >
            <Minus className="h-3.5 w-3.5" /> ছোট
          </button>
          <button
            type="button"
            onClick={() => onChangeFontSize(Math.min(40, fontSize + 1))}
            aria-label="অনুবাদের ভাষা লেখার আকার বড় করুন"
            className={`flex flex-1 items-center justify-center gap-1 rounded border py-1.5 text-xs ${btnBorderClass}`}
          >
            <Plus className="h-3.5 w-3.5" /> বড়
          </button>
        </div>
      </div>

      {/* Theme */}
      <div className={!isInstalled ? 'mb-4' : showPdfDownload ? 'mb-4' : 'mb-1'}>
        <div className={`mb-2 text-xs font-medium ${mutedClass}`}>
          আমার পৃষ্ঠার রঙ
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
            <FileText className="h-3 w-3" /> কাগজ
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
            <Sun className="h-3 w-3" /> সাদা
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
            <Moon className="h-3 w-3" /> রাত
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
            className={`flex w-full items-center justify-between gap-2.5 rounded-md border px-3 py-2 text-left transition-colors ${btnBorderClass}`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="/pwa-192x192.png?v=2"
                alt="Al Quran"
                className="h-8 w-8 shrink-0 rounded-lg border border-black/10 bg-white object-cover shadow-xs"
              />
              <div className="min-w-0">
                <div className="font-book-serif truncate text-xs font-semibold">
                  হোমস্ক্রিনে যোগ করুন
                </div>
                <div className={`truncate text-[11px] ${mutedClass}`}>
                  Al Quran অ্যাপ আইকন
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
                    src="/pwa-192x192.png?v=2"
                    alt="Al Quran"
                    className="h-12 w-12 shrink-0 rounded-xl border border-black/10 bg-white object-cover shadow-xs"
                  />
                  <div>
                    <h3
                      id="pwa-install-guide-title"
                      className="text-base font-bold tracking-tight"
                    >
                      Al Quran
                    </h3>
                    <p className={`text-xs ${mutedClass}`}>
                      হোমস্ক্রিনে ওয়েব অ্যাপ আইকন যোগ করুন
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInstallGuideOpen(false)}
                  aria-label="বন্ধ করুন"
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
                        <span>কপি হয়েছে</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>কপি</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="font-book-serif mt-4 space-y-2 text-xs leading-relaxed">
                {isIOS ? (
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      Safari ব্রাউজারের নিচের{' '}
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Share className="h-3.5 w-3.5" /> Share
                      </span>{' '}
                      বাটনে ট্যাপ করুন।
                    </li>
                    <li>
                      নিচে স্ক্রল করে <strong>Add to Home Screen</strong> সিলেক্ট করুন।
                    </li>
                    <li>
                      আইকনের নাম <strong>Al Quran</strong> রেখে <strong>Add</strong> চাপুন।
                    </li>
                  </ol>
                ) : (
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      ব্রাউজারের উপরের ডানের মেনু (<strong>⋮</strong>) আইকনে ট্যাপ করুন।
                    </li>
                    <li>
                      <strong>Add to Home screen</strong> অথবা <strong>Install app</strong> বাছাই করুন।
                    </li>
                    <li>
                      নাম <strong>Al Quran</strong> নিশ্চিত করে <strong>Add / Install</strong> চাপুন।
                    </li>
                  </ol>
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
                ঠিক আছে
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
