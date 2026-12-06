import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Download, FileText, Search } from 'lucide-react';
import type { MergedSurah, ThemeMode } from '../types/quran';
import { toEnglishDigits } from '../utils/quranMerge';
import { RevelationIcon } from './RevelationIcon';

interface SurahIndexProps {
  surahs: MergedSurah[];
  lastReadSurahId: number;
  onSelectSurah: (surahId: number) => void;
  onDownloadHtml: () => void;
  onOpenPdfModal: () => void;
  theme: ThemeMode;
}

export const SurahIndex: React.FC<SurahIndexProps> = ({
  surahs,
  lastReadSurahId,
  onSelectSurah,
  onDownloadHtml,
  onOpenPdfModal,
  theme,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'মাক্কী' | 'মাদানী'>(
    'all'
  );
  const [query, setQuery] = useState('');

  const lastReadSurah = useMemo(
    () => surahs.find((s) => s.id === lastReadSurahId) ?? surahs[0],
    [surahs, lastReadSurahId]
  );

  const visibleSurahs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qEn = toEnglishDigits(q);
    return surahs.filter((s) => {
      if (filterType !== 'all' && s.revelationType !== filterType) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.nameMeaning.toLowerCase().includes(q) ||
        s.serialBn.includes(q) ||
        String(s.id) === qEn
      );
    });
  }, [surahs, filterType, query]);

  const pageBg =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#E2D8C5] text-[#1C1917] shadow-[0_20px_50px_-18px_rgba(45,34,18,0.14)]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-950 shadow-[0_18px_45px_-20px_rgba(0,0,0,0.08)]'
        : 'bg-[#181614] border-[#2D2823] text-[#EAE4D7] shadow-[0_22px_55px_-18px_rgba(0,0,0,0.65)]';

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

  const cardHover =
    theme === 'paper'
      ? 'hover:bg-[#F3EBD8]/70 hover:border-[#C8B99E]'
      : theme === 'white'
        ? 'hover:bg-neutral-50 hover:border-neutral-300'
        : 'hover:bg-[#221E1A] hover:border-[#3D362F]';

  return (
    <section
      className={`mx-auto w-full max-w-4xl rounded border px-5 py-8 transition-colors sm:px-10 sm:py-12 ${pageBg}`}
    >
      {/* Editorial Book Frontispiece */}
      <div className={`border-b pb-8 text-center ${borderClass}`}>
        <div
          dir="rtl"
          className={`font-qpc-nastaleeq quran-text text-3xl sm:text-4xl ${
            theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]'
          }`}
        >
          اَلْقُرْاٰنُ الْكَرِيْمُ
        </div>
        <h1 className="font-book-serif mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          মুখতাসার বাংলা কুরআন
        </h1>
        <p className={`font-book-serif mt-2 text-sm sm:text-base ${mutedClass}`}>
          ১১৪টি সূরা · মূল আরবি, বাংলা অনুবাদ ও সংক্ষিপ্ত ব্যাখ্যা
        </p>

        {/* Primary Action Strip */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {lastReadSurah && (
            <button
              type="button"
              onClick={() => onSelectSurah(lastReadSurah.id)}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
                theme === 'dark'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-[#14532D] text-white hover:bg-[#166534]'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span>
                {lastReadSurah.serialBn}. {lastReadSurah.name} পড়ুন
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onDownloadHtml}
            className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors ${borderClass} ${cardHover}`}
          >
            <Download className="h-4 w-4" />
            <span>একক HTML বই ডাউনলোড</span>
          </button>

          <button
            type="button"
            onClick={onOpenPdfModal}
            className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors ${borderClass} ${cardHover}`}
          >
            <FileText className="h-4 w-4" />
            <span>পিডিএফ ডাউনলোড (B5 / A5 / A4)</span>
          </button>
        </div>
      </div>

      {/* Index Filter Bar */}
      <div
        className={`flex flex-col justify-between gap-4 border-b py-5 sm:flex-row sm:items-center ${borderClass}`}
      >
        <div className="flex items-center gap-5 text-sm">
          {(['all', 'মাক্কী', 'মাদানী'] as const).map((type) => {
            const label =
              type === 'all' ? 'সব সূরা (১১৪)' : type;
            const active = filterType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setFilterType(type)}
                className={`font-book-serif inline-flex items-center gap-1.5 border-b-2 pb-1 text-[15px] font-medium transition-colors ${
                  active
                    ? theme === 'dark'
                      ? 'border-emerald-400 text-[#EAE4D7]'
                      : 'border-[#14532D] text-[#14532D]'
                    : `border-transparent ${mutedClass}`
                }`}
              >
                {type !== 'all' && <RevelationIcon type={type} theme={theme} />}
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className={`pointer-events-none absolute top-2.5 left-3 h-4 w-4 ${mutedClass}`}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="সূরার নাম বা নম্বর খুঁজুন..."
            className={`w-full rounded-md border py-1.5 pr-3 pl-9 text-sm outline-none ${borderClass} ${
              theme === 'paper'
                ? 'bg-[#F6F1E6]'
                : theme === 'white'
                  ? 'bg-neutral-50'
                  : 'bg-[#13110F]'
            }`}
          />
        </div>
      </div>

      {/* 114 Surah Catalog Grid */}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {visibleSurahs.map((surah) => (
          <button
            key={surah.id}
            type="button"
            onClick={() => onSelectSurah(surah.id)}
            className={`group flex items-start justify-between gap-3 rounded-md border p-3.5 text-left transition-colors ${borderClass} ${cardHover}`}
          >
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span
                  className={`font-book-serif text-sm font-bold print:text-black ${
                    theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                  }`}
                >
                  {surah.serialBn}.
                </span>
                <span className="font-book-serif truncate text-base font-semibold">
                  {surah.name}
                </span>
              </div>
              <div
                className={`mt-1 truncate text-xs print:text-black ${
                  theme === 'dark' ? 'text-[#EAE4D7]' : 'text-black'
                }`}
              >
                {surah.nameMeaning}
              </div>
              <div className={`font-book-serif mt-1.5 flex items-center gap-1 text-xs ${mutedClass}`}>
                <RevelationIcon type={surah.revelationType} theme={theme} className="h-3 w-3" />
                <span>
                  {surah.revelationType} · {surah.ayahCountBn} আয়াত
                </span>
              </div>
            </div>
            <ArrowRight
              className={`mt-1 h-4 w-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-70 ${mutedClass}`}
            />
          </button>
        ))}
      </div>
    </section>
  );
};
