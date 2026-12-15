import React, { useEffect, useMemo, useState } from 'react';
import { CornerDownRight } from 'lucide-react';
import type { MergedSurah, ThemeMode } from '../types/quran';
import {
  resolveAyahTargetNumber,
  toBengaliDigits,
  toEnglishDigits,
} from '../utils/quranMerge';

interface SurahAyahJumpBarProps {
  surahs: MergedSurah[];
  defaultSurahId?: number;
  theme: ThemeMode;
  compact?: boolean;
  label?: string;
  onJump: (surahId: number, ayahNumber: number) => void;
}

export function parseAyahInputNumber(raw: string): number | null {
  const digits = toEnglishDigits(raw).replace(/[^\d]/g, '');
  if (!digits) return null;
  const num = Number.parseInt(digits, 10);
  return Number.isFinite(num) && num >= 1 ? num : null;
}

export const SurahAyahJumpBar: React.FC<SurahAyahJumpBarProps> = ({
  surahs,
  defaultSurahId = 1,
  theme,
  compact = false,
  label,
  onJump,
}) => {
  const [selectedSurahId, setSelectedSurahId] = useState<number>(defaultSurahId);
  const [ayahInput, setAyahInput] = useState<string>('');

  useEffect(() => {
    setSelectedSurahId(defaultSurahId);
  }, [defaultSurahId]);

  const selectedSurah = useMemo(
    () => surahs.find((s) => s.id === selectedSurahId) ?? surahs[0],
    [surahs, selectedSurahId]
  );

  if (!selectedSurah) return null;

  const maxAyah = selectedSurah.ayahCount || selectedSurah.ayahs.length || 1;

  const borderClass =
    theme === 'paper'
      ? 'border-[#DFD5C3]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2D2823]';

  const inputClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#DFD5C3] text-[#1C1917] placeholder:text-[#8C8275]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-900 placeholder:text-neutral-400'
        : 'bg-[#1B1916] border-[#2D2823] text-[#EAE4D7] placeholder:text-[#787066]';

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const accentBtnClass =
    theme === 'dark'
      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
      : 'bg-[#14532D] text-white hover:bg-[#166534]';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseAyahInputNumber(ayahInput) ?? 1;
    const targetAyah = resolveAyahTargetNumber(selectedSurah, parsed);
    onJump(selectedSurah.id, targetAyah);
    setAyahInput('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`font-book-serif flex w-full ${
        compact
          ? 'items-center gap-1.5'
          : 'flex-wrap items-center gap-2 sm:flex-nowrap'
      }`}
    >
      {label && (
        <span className={`shrink-0 text-xs font-medium ${mutedClass}`}>
          {label}
        </span>
      )}

      <select
        aria-label="জাম্প করার জন্য সূরা নির্বাচন করুন"
        value={selectedSurah.id}
        onChange={(e) => {
          const nextId = Number(e.target.value);
          setSelectedSurahId(nextId);
        }}
        className={`min-w-0 flex-1 rounded-md border outline-none transition-colors focus:ring-1 ${
          compact ? 'px-2 py-1.5 text-xs' : 'px-2.5 py-2 text-xs sm:text-sm'
        } ${
          theme === 'dark'
            ? 'focus:ring-emerald-500'
            : 'focus:ring-[#14532D]'
        } ${borderClass} ${inputClass}`}
      >
        {surahs.map((s) => (
          <option key={s.id} value={s.id}>
            {s.serialBn}. {s.name} ({s.ayahCountBn})
          </option>
        ))}
      </select>

      <input
        type="text"
        inputMode="numeric"
        enterKeyHint="go"
        value={ayahInput}
        onChange={(e) => {
          const filtered = e.target.value.replace(/[^0-9০-৯]/g, '');
          setAyahInput(filtered);
        }}
        placeholder={`আয়াত (১–${toBengaliDigits(maxAyah)})`}
        aria-label={`আয়াত নম্বর (১ থেকে ${toBengaliDigits(maxAyah)})`}
        className={`shrink-0 rounded-md border text-center tabular-nums outline-none transition-colors focus:ring-1 ${
          compact ? 'w-[76px] px-1.5 py-1.5 text-xs' : 'w-28 px-2.5 py-2 text-xs sm:text-sm'
        } ${
          theme === 'dark'
            ? 'focus:ring-emerald-500'
            : 'focus:ring-[#14532D]'
        } ${borderClass} ${inputClass}`}
      />

      <button
        type="submit"
        title="নির্দিষ্ট আয়াতে যান"
        aria-label="নির্দিষ্ট আয়াতে যান"
        className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-md font-semibold whitespace-nowrap transition-colors ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
        } ${accentBtnClass}`}
      >
        <CornerDownRight className="h-3.5 w-3.5 shrink-0" />
        <span>যান</span>
      </button>
    </form>
  );
};
