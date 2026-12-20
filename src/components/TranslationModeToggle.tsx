import React from 'react';
import { BookOpen, BookText } from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import type { ThemeMode } from '../types/quran';

interface TranslationModeToggleProps {
  translationsVisible: boolean;
  theme: ThemeMode;
  onSetTranslationsVisible: (visible: boolean) => void;
  rounded?: 'md' | 'full';
  showLabels?: boolean;
  className?: string;
}

export const TranslationModeToggle: React.FC<TranslationModeToggleProps> = ({
  translationsVisible,
  theme,
  onSetTranslationsVisible,
  rounded = 'md',
  showLabels = false,
  className = 'inline-flex',
}) => {
  const { copy, uiFontClass } = useAppLanguage();

  const containerClass =
    theme === 'paper'
      ? 'border-[#DFD5C3] bg-[#F3EDE0]/75'
      : theme === 'white'
        ? 'border-neutral-200 bg-neutral-100/80'
        : 'border-[#2D2823] bg-[#141210]';

  const activeClass =
    theme === 'dark'
      ? 'bg-emerald-600 text-white shadow-sm'
      : 'bg-[#1F6B3B] text-white shadow-sm';

  const inactiveClass =
    theme === 'paper'
      ? 'text-[#5C5348] hover:bg-[#E7DEC9]/70 hover:text-[#1C1917]'
      : theme === 'white'
        ? 'text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-950'
        : 'text-[#A39A8C] hover:bg-[#24201C] hover:text-[#EAE4D7]';

  const dividerClass =
    theme === 'paper'
      ? 'bg-[#DFD5C3]'
      : theme === 'white'
        ? 'bg-neutral-200'
        : 'bg-[#2D2823]';

  const outerRadius = rounded === 'full' ? 'rounded-full' : 'rounded-md';
  const itemRadius = rounded === 'full' ? 'rounded-full' : 'rounded-[4px]';
  const padClass = showLabels
    ? 'gap-1.5 px-3 py-1 text-xs font-medium whitespace-nowrap sm:text-[13px]'
    : rounded === 'full'
      ? 'px-2.5 py-1.5'
      : 'px-2 py-1.5';

  return (
    <div
      role="group"
      aria-label={copy.translationToggleGroupAria}
      className={`${uiFontClass} shrink-0 items-center border p-0.5 transition-colors ${outerRadius} ${containerClass} ${className}`}
    >
      <button
        type="button"
        onClick={() => onSetTranslationsVisible(false)}
        aria-pressed={!translationsVisible}
        aria-label={copy.quranOnlyModeLabel}
        title={copy.quranOnlyModeLabel}
        className={`inline-flex items-center justify-center transition-colors ${itemRadius} ${padClass} ${
          !translationsVisible ? activeClass : inactiveClass
        }`}
      >
        <BookOpen className="h-3.5 w-3.5 shrink-0" />
        {showLabels && <span>{copy.quranOnlyShortLabel}</span>}
      </button>

      <span
        aria-hidden="true"
        className={`mx-0.5 h-3.5 w-px shrink-0 transition-opacity ${dividerClass} ${
          rounded === 'full' ? 'opacity-60' : 'opacity-80'
        }`}
      />

      <button
        type="button"
        onClick={() => onSetTranslationsVisible(true)}
        aria-pressed={translationsVisible}
        aria-label={copy.quranWithTranslationModeLabel}
        title={copy.quranWithTranslationModeLabel}
        className={`inline-flex items-center justify-center transition-colors ${itemRadius} ${padClass} ${
          translationsVisible ? activeClass : inactiveClass
        }`}
      >
        <BookText className="h-3.5 w-3.5 shrink-0" />
        {showLabels && <span>{copy.ayahByAyahShortLabel}</span>}
      </button>
    </div>
  );
};
