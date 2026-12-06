import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  List,
} from 'lucide-react';
import type {
  BookmarkItem,
  MergedAyah,
  MergedSurah,
  ReadingLayout,
  ThemeMode,
} from '../types/quran';
import { RevelationIcon } from './RevelationIcon';

interface BookPageProps {
  surah: MergedSurah;
  totalSurahs: number;
  readingLayout: ReadingLayout;
  fontSize: number;
  arabicFontSize: number;
  showArabic: boolean;
  showBengali: boolean;
  theme: ThemeMode;
  bookmarks: BookmarkItem[];
  highlightedAyah: number | null;
  onToggleBookmark: (surah: MergedSurah, ayahNumber: number, displayNumber: string, text: string) => void;
  onNavigateSurah: (surahId: number) => void;
  onGoIndex: () => void;
  onEnableArabic: () => void;
  onEnableBengali: () => void;
}

export const BookPage: React.FC<BookPageProps> = ({
  surah,
  totalSurahs,
  readingLayout,
  fontSize,
  arabicFontSize,
  showArabic,
  showBengali,
  theme,
  bookmarks,
  highlightedAyah,
  onToggleBookmark,
  onNavigateSurah,
  onGoIndex,
  onEnableArabic,
  onEnableBengali,
}) => {
  const [copiedAyah, setCopiedAyah] = useState<number | null>(null);

  useEffect(() => {
    if (highlightedAyah != null) {
      const el = document.getElementById(`ayah-${surah.id}-${highlightedAyah}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [surah.id, highlightedAyah]);

  const handleCopyAyah = async (ayah: MergedAyah) => {
    const parts: string[] = [];
    if (showArabic && ayah.arabicText) {
      parts.push(ayah.arabicText);
    }
    if (showBengali && ayah.text) {
      parts.push(`${ayah.displayNumber}. ${ayah.text}`);
    }
    if (parts.length === 0) {
      parts.push(ayah.text || ayah.arabicText || '');
    }
    const formatted = `${parts.join('\n')}\n— সূরা ${surah.name} (${surah.serialBn}:${ayah.displayNumber})`;
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(formatted);
        copied = true;
      }
    } catch {
      // Fallback below
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = formatted;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedAyah(ayah.ayah);
      setTimeout(() => setCopiedAyah(null), 1600);
    }
  };

  const pageSurface =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#E2D8C5] text-[#1C1917] shadow-[0_22px_55px_-20px_rgba(45,34,18,0.16)]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-950 shadow-[0_18px_45px_-20px_rgba(0,0,0,0.08)]'
        : 'bg-[#181614] border-[#2D2823] text-[#EAE4D7] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)]';

  const borderClass =
    theme === 'paper'
      ? 'border-[#E2D8C5]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2D2823]';

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const goldClass =
    theme === 'dark' ? 'text-[#D4A853]' : 'text-[#855E22]';

  const accentClass =
    theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]';

  const highlightBg =
    theme === 'paper'
      ? 'bg-[#F5EAD0]/75'
      : theme === 'white'
        ? 'bg-amber-50'
        : 'bg-[#292318]';

  const btnBorder =
    theme === 'paper'
      ? 'border-[#DFD5C3] hover:bg-[#EFE8D8]'
      : theme === 'white'
        ? 'border-neutral-200 hover:bg-neutral-100'
        : 'border-[#2D2823] hover:bg-[#24201C]';

  const medallionClass =
    theme === 'dark'
      ? 'border-[#574E43] text-[#D4A853]'
      : 'border-[#C8B99E] text-[#855E22]';

  const progressPct = Math.round((surah.id / totalSurahs) * 100);
  const arabicOnlyBookFlow =
    showArabic && !showBengali && readingLayout === 'book';

  return (
    <article
      className={`relative mx-auto w-full max-w-[740px] overflow-hidden rounded border transition-colors ${pageSurface}`}
    >
      {/* Thin Surah Progress Strip */}
      <div
        className={`h-[2px] w-full ${
          theme === 'dark' ? 'bg-[#26221D]' : 'bg-black/5'
        }`}
      >
        <div
          className={`h-full transition-all duration-300 ${
            theme === 'dark' ? 'bg-emerald-500' : 'bg-[#14532D]'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="px-5 py-7 sm:px-11 sm:py-10">
        {/* Book Running Header */}
        <div
          className={`font-book-serif flex items-center justify-between border-b pb-3 text-sm print:text-black ${borderClass} ${
            theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
          }`}
        >
          <span>সূরা {surah.serialBn} / ১১৪</span>
          <span className="inline-flex items-center gap-1.5">
            <RevelationIcon type={surah.revelationType} theme={theme} />
            <span>
              {surah.revelationType} · {surah.ayahCountBn} আয়াত
            </span>
          </span>
        </div>

        {/* Ornamental Surah Header Plate */}
        <header
          className={`relative my-7 border-y py-6 text-center ${borderClass}`}
        >
          {/* Minimalist SVG geometric corner accents */}
          <svg
            aria-hidden="true"
            className={`mx-auto mb-3 h-4 w-24 opacity-75 print:text-black ${
              theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
            }`}
            viewBox="0 0 120 18"
            fill="none"
          >
            <path
              d="M2 9H44M76 9H118M60 2L67 9L60 16L53 9L60 2Z"
              stroke="currentColor"
              strokeWidth="1.2"
            />
          </svg>

          <div
            className={`font-book-serif text-base font-bold tracking-wide print:text-black ${
              theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
            }`}
          >
            সূরা {surah.serialBn}
          </div>
          <h1 className="font-book-serif mt-1.5 text-3xl font-bold tracking-tight sm:text-4xl">
            {surah.name}
          </h1>
          <p
            className={`font-book-serif mt-2 flex flex-wrap items-center justify-center gap-1.5 text-sm sm:text-base print:text-black ${
              theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
            }`}
          >
            <span>নামের অর্থ: {surah.nameMeaning} ·</span>
            <span className="inline-flex items-center gap-1">
              <RevelationIcon type={surah.revelationType} theme={theme} />
              <span>{surah.revelationType}</span>
            </span>
            <span>· {surah.ayahCountBn}টি আয়াত</span>
          </p>
        </header>

        {/* Bismillah header for Surahs 2..114 (excluding Surah 9) when Arabic is enabled */}
        {showArabic && surah.hasBismillah && (
          <div
            dir="rtl"
            lang="ar"
            className={`font-qpc-nastaleeq quran-text mb-7 text-center print:text-black ${
              theme === 'dark' ? 'text-[#F3EDE0]' : 'text-[#14532D]'
            }`}
            style={{
              fontSize: `${Math.max(24, arabicFontSize + 2)}px`,
              lineHeight: 2.1,
            }}
          >
            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
          </div>
        )}

        {/* Both languages hidden notice */}
        {!showArabic && !showBengali ? (
          <div
            className={`my-10 rounded-md border p-6 text-center ${borderClass}`}
          >
            <p className="font-book-serif text-base font-medium">
              আরবি ও বাংলা দুটি প্রদর্শনই বর্তমানে বন্ধ রাখা হয়েছে।
            </p>
            <p className={`mt-1.5 text-xs sm:text-sm ${mutedClass}`}>
              পড়া চালিয়ে যেতে নিচ থেকে অথবা হেডারের &ldquo;পাঠ সেটিংস&rdquo; থেকে যেকোনো একটি বা উভয় ভাষা চালু করুন।
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onEnableArabic}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                  theme === 'dark'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-[#14532D] text-white hover:bg-[#166534]'
                }`}
              >
                আরবি দেখান
              </button>
              <button
                type="button"
                onClick={onEnableBengali}
                className={`rounded-md border px-4 py-1.5 text-xs font-medium transition-colors sm:text-sm ${btnBorder}`}
              >
                বাংলা দেখান
              </button>
            </div>
          </div>
        ) : arabicOnlyBookFlow ? (
          /* Mushaf-style continuous RTL flow when Arabic-only + Book layout */
          <div
            dir="rtl"
            lang="ar"
            className="font-qpc-nastaleeq quran-text text-justify print:text-black"
            style={{ fontSize: `${arabicFontSize}px`, lineHeight: 2.3 }}
          >
            {surah.ayahs.map((ayah) => {
              const isHighlighted = highlightedAyah === ayah.ayah;
              return (
                <span
                  key={ayah.ayah}
                  id={`ayah-${surah.id}-${ayah.ayah}`}
                  className={`rounded transition-colors ${
                    isHighlighted ? `${highlightBg} px-1.5 py-0.5` : ''
                  }`}
                >
                  {ayah.arabicParts?.map((part, pIdx) => (
                    <React.Fragment key={part.ayah}>
                      {pIdx > 0 ? ' ' : ''}
                      <span>{part.text}</span>{' '}
                      <span
                        className={`mx-1 inline-flex h-[1.35em] min-w-[1.35em] items-center justify-center rounded-full border px-1 align-middle text-[0.55em] leading-none font-normal print:border-black print:text-black ${medallionClass}`}
                        title={`আয়াত ${part.ayahAr}`}
                      >
                        {part.ayahAr}
                      </span>{' '}
                    </React.Fragment>
                  ))}
                </span>
              );
            })}
          </div>
        ) : (
          /* Verses Body: Arabic first, Bengali translation/tafsir right underneath */
          <div>
            {surah.ayahs.map((ayah) => {
              const isBookmarked = bookmarks.some(
                (b) => b.suraId === surah.id && b.ayah === ayah.ayah
              );
              const isHighlighted = highlightedAyah === ayah.ayah;

              const actionButtons = (
                <span className="no-print inline-flex items-center gap-1 align-middle opacity-75 transition-opacity group-hover:opacity-100 sm:opacity-35">
                  <button
                    type="button"
                    onClick={() =>
                      onToggleBookmark(
                        surah,
                        ayah.ayah,
                        ayah.displayNumber,
                        ayah.text || ayah.arabicText || ''
                      )
                    }
                    title={isBookmarked ? 'বুকমার্ক সরান' : 'আয়াত সংরক্ষণ করুন'}
                    aria-label={
                      isBookmarked ? 'বুকমার্ক সরান' : 'আয়াত সংরক্ষণ করুন'
                    }
                    className={`rounded p-1 transition-colors ${
                      isBookmarked ? goldClass : mutedClass
                    }`}
                  >
                    <Bookmark
                      className="h-3.5 w-3.5"
                      fill={isBookmarked ? 'currentColor' : 'none'}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyAyah(ayah)}
                    title="আয়াত কপি করুন"
                    aria-label="আয়াত কপি করুন"
                    className={`rounded p-1 transition-colors ${mutedClass}`}
                  >
                    {copiedAyah === ayah.ayah ? (
                      <Check className={`h-3.5 w-3.5 ${accentClass}`} />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </span>
              );

              return (
                <div
                  key={ayah.ayah}
                  id={`ayah-${surah.id}-${ayah.ayah}`}
                  className={`group relative rounded transition-colors ${
                    readingLayout === 'book'
                      ? 'mb-6'
                      : `border-b py-6 last:border-b-0 ${borderClass}`
                  } ${isHighlighted ? `${highlightBg} px-3 py-2` : ''}`}
                >
                  {/* Arabic Ayah (always shown first when enabled) */}
                  {showArabic && ayah.arabicParts && ayah.arabicParts.length > 0 && (
                    <div
                      dir="rtl"
                      lang="ar"
                      className={`font-qpc-nastaleeq quran-text text-right print:text-black ${
                        theme === 'dark' ? 'text-[#F5EFE4]' : 'text-[#141210]'
                      }`}
                      style={{
                        fontSize: `${arabicFontSize}px`,
                        lineHeight: 2.25,
                      }}
                    >
                      {ayah.arabicParts.map((part, pIdx) => (
                        <React.Fragment key={part.ayah}>
                          {pIdx > 0 ? ' ' : ''}
                          <span>{part.text}</span>{' '}
                          <span
                            className={`mx-1 inline-flex h-[1.35em] min-w-[1.35em] items-center justify-center rounded-full border px-1 align-middle text-[0.55em] leading-none font-normal print:border-black print:text-black ${medallionClass}`}
                            title={`আয়াত ${part.ayahAr}`}
                          >
                            {part.ayahAr}
                          </span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}

                  {/* Bengali Translation & Tafsir below Arabic */}
                  {showBengali ? (
                    <div
                      className={`font-book-serif text-justify ${
                        showArabic ? 'mt-2.5' : ''
                      }`}
                      style={{ fontSize: `${fontSize}px`, lineHeight: 1.92 }}
                    >
                      <span
                        className={`mr-2 font-bold print:text-black ${
                          theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                        }`}
                      >
                        {ayah.displayNumber}.
                      </span>
                      <span>{ayah.text}</span>
                      <span className="ml-2 inline-flex align-middle">
                        {actionButtons}
                      </span>
                    </div>
                  ) : (
                    <div className="no-print mt-1.5 flex items-center justify-between text-xs">
                      <span className={`font-book-serif font-semibold ${mutedClass}`}>
                        আয়াত {ayah.displayNumber}
                      </span>
                      {actionButtons}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Book Turn Navigation Footer */}
        <footer
          className={`no-print mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-6 ${borderClass}`}
        >
          {surah.id > 1 ? (
            <button
              type="button"
              onClick={() => onNavigateSurah(surah.id - 1)}
              className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${btnBorder}`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>পূর্ববর্তী সূরা</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onGoIndex}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${btnBorder}`}
          >
            <List className="h-4 w-4" />
            <span>সূচিপত্র</span>
          </button>

          {surah.id < totalSurahs ? (
            <button
              type="button"
              onClick={() => onNavigateSurah(surah.id + 1)}
              className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${btnBorder}`}
            >
              <span>পরবর্তী সূরা</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <span />
          )}
        </footer>

        <p className={`no-print mt-4 text-center text-xs ${mutedClass}`}>
          কীবোর্ড শর্টকাট: ← / → চেপে সূরা পরিবর্তন করুন
        </p>
      </div>
    </article>
  );
};
