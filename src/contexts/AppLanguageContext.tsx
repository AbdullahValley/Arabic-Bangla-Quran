import React, { createContext, useContext, useMemo } from 'react';
import type { MergedSurah, TafsirLanguage } from '../types/quran';
import { formatDigitsByLang } from '../utils/quranMerge';
import {
  getLocalizedRevelationType,
  getLocalizedSurahMeaning,
  getLocalizedSurahName,
} from '../utils/surahMeanings';
import { getAppCopy, type AppCopy } from '../utils/i18n';

interface AppLanguageContextValue {
  lang: TafsirLanguage;
  isRtl: boolean;
  uiFontClass: string;
  copy: AppCopy;
  n: (value: string | number) => string;
  surahName: (
    surahOrId: Pick<MergedSurah, 'id' | 'name'> | number,
    fallbackBnName?: string
  ) => string;
  surahMeaning: (surah: Pick<MergedSurah, 'id' | 'nameMeaning'>) => string;
  revelationLabel: (revelationType: string) => string;
}

const defaultCopy = getAppCopy('bn');

const AppLanguageContext = createContext<AppLanguageContextValue>({
  lang: 'bn',
  isRtl: false,
  uiFontClass: 'font-book-serif',
  copy: defaultCopy,
  n: (v) => formatDigitsByLang(v, 'bn'),
  surahName: (s, fallback) => getLocalizedSurahName(s, 'bn', fallback),
  surahMeaning: (s) => getLocalizedSurahMeaning(s, 'bn'),
  revelationLabel: (r) => getLocalizedRevelationType(r, 'bn'),
});

export const AppLanguageProvider: React.FC<{
  language: TafsirLanguage;
  children: React.ReactNode;
}> = ({ language, children }) => {
  const value = useMemo<AppLanguageContextValue>(() => {
    const isRtl = language === 'ar';
    const uiFontClass =
      language === 'en'
        ? 'font-english-serif'
        : language === 'ar'
          ? 'font-arabic-ui'
          : language === 'zh'
            ? 'font-chinese-serif'
            : 'font-book-serif';
    return {
      lang: language,
      isRtl,
      uiFontClass,
      copy: getAppCopy(language),
      n: (val: string | number) => formatDigitsByLang(val, language),
      surahName: (surahOrId, fallbackBnName) =>
        getLocalizedSurahName(surahOrId, language, fallbackBnName),
      surahMeaning: (surah) => getLocalizedSurahMeaning(surah, language),
      revelationLabel: (revelationType) =>
        getLocalizedRevelationType(revelationType, language),
    };
  }, [language]);

  return (
    <AppLanguageContext.Provider value={value}>
      {children}
    </AppLanguageContext.Provider>
  );
};

export function useAppLanguage(): AppLanguageContextValue {
  return useContext(AppLanguageContext);
}
