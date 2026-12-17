import React, { useEffect } from 'react';
import { BookOpen, Heart, LogOut, X } from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import type { ThemeMode } from '../types/quran';

interface ExitConfirmModalProps {
  open: boolean;
  theme: ThemeMode;
  onStay: () => void;
  onConfirmExit: () => void;
}

export const ExitConfirmModal: React.FC<ExitConfirmModalProps> = ({
  open,
  theme,
  onStay,
  onConfirmExit,
}) => {
  const { lang, uiFontClass, copy } = useAppLanguage();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onStay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onStay]);

  if (!open) return null;

  const modalCopy =
    lang === 'en'
      ? {
          heading: 'Leaving the companionship of the Quran now?',
          sub: 'These peaceful moments of reflecting on the Quran will pause right here.',
          boxTitle: 'Do not let the peace of your heart fade!',
          boxBody:
            'May every moment be illuminated by the light of the Quran. Whenever your heart seeks tranquility, these pages will remain open for you.',
          boxDua: 'May Allah make your life easy and full of blessings.',
        }
      : lang === 'ar'
        ? {
            heading: 'هل تغادر رحاب القرآن الكريم الآن؟',
            sub: 'ستتوقف هذه اللحظات الهادئة في تدبّر آيات الله هنا.',
            boxTitle: 'لا تدع طمأنينة قلبك تتوقف!',
            boxBody:
              'لتستنِر كل لحظاتك بنور القرآن الكريم. ومتى ما التمس قلبك السكينة، ستبقى هذه الصفحات مفتوحةً لك دائماً.',
            boxDua: 'يسّر الله أمرك وبارك في حياتك.',
          }
        : lang === 'zh'
          ? {
              heading: '现在要离开《古兰经》的相伴吗？',
              sub: '沉思与诵读古兰经的宁静时刻将在此暂停。',
              boxTitle: '愿您心中的宁静永不止息！',
              boxBody:
                '愿您生命的每一刻都沐浴在《古兰经》的光辉之中。每当心灵寻求安宁时，这些书页都将为您敞开。',
              boxDua: '祈求真主使您的生活顺遂并充满吉庆。',
            }
          : {
            heading: 'কালামুল্লাহর সান্নিধ্য থেকে এখনই বিদায় নিচ্ছেন ?',
            sub: 'কুরআন নিয়ে গভীর ভাবনার এই প্রশান্ত মুহূর্তগুলো এখানেই থেমে যাবে।',
            boxTitle: 'আপনার হৃদয়ের প্রশান্তি থেমে না যাক!',
            boxBody:
              'কুরআনের আলোয় সিক্ত হোক আপনার প্রতিটি ক্ষণ। যখনই মন শান্তি খুঁজবে, জেনে রাখবেন - এই পাতাগুলো আপনার জন্যই খুলে রাখা থাকবে।',
            boxDua: 'আল্লাহ আপনার জীবন সহজ ও বরকতময় করুন - এই দোয়া রইল।',
          };

  const surface =
    theme === 'paper'
      ? 'bg-[#FBF8F1] text-[#1C1917] border-[#E2D8C5]'
      : theme === 'white'
        ? 'bg-white text-neutral-900 border-neutral-200'
        : 'bg-[#181614] text-[#EAE4D7] border-[#2D2823]';

  const muted =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const borderCol =
    theme === 'paper'
      ? 'border-[#E7DEC9]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2B2621]';

  const highlightBox =
    theme === 'paper'
      ? 'border-[#D7C49E] bg-gradient-to-br from-[#F4EBD7] via-[#F8F1E1] to-[#EEF5EF] text-[#3B2A14]'
      : theme === 'white'
        ? 'border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 via-amber-50/60 to-emerald-50 text-emerald-950'
        : 'border-[#4A3B28] bg-gradient-to-br from-[#262017] via-[#201C17] to-[#16231B] text-[#F1E6CC]';

  const secondaryBtn =
    theme === 'paper'
      ? 'border-[#D9CEB8] text-[#5C5347] hover:bg-[#EFE7D6]'
      : theme === 'white'
        ? 'border-neutral-300 text-neutral-700 hover:bg-neutral-100'
        : 'border-[#332D26] text-[#BFB5A4] hover:bg-[#24201C]';

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onStay();
      }}
    >
      <div
        className={`${uiFontClass} flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border shadow-2xl transition-all sm:rounded-2xl ${surface}`}
      >
        {/* Top Bar */}
        <div
          className={`flex shrink-0 items-center justify-between gap-3 border-b px-5 py-3.5 ${borderCol}`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${
                theme === 'dark'
                  ? 'bg-emerald-950/70 text-emerald-400'
                  : 'bg-[#14532D]/10 text-[#14532D]'
              }`}
            >
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold sm:text-base">
              {copy.brandFull}
            </span>
          </div>

          <button
            type="button"
            onClick={onStay}
            aria-label={copy.closeLabel}
            className={`rounded-full p-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${muted}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="toc-scroll flex-1 overflow-y-auto px-5 py-5 text-center sm:px-6 sm:py-6">
          <h2
            id="exit-confirm-modal-title"
            className="text-lg font-bold leading-snug sm:text-xl"
          >
            {modalCopy.heading}
          </h2>

          <p className={`mt-2 text-xs leading-relaxed sm:text-sm ${muted}`}>
            {modalCopy.sub}
          </p>

          {/* Highlighted Emotional Message */}
          <div
            className={`mt-4 rounded-xl border px-4 py-3.5 text-center shadow-sm ${highlightBox}`}
          >
            <div className="flex items-center justify-center gap-1.5 text-sm font-bold tracking-wide sm:text-base">
              <span>{modalCopy.boxTitle}</span>
              <Heart
                className={`h-4 w-4 shrink-0 ${
                  theme === 'dark' ? 'text-rose-400' : 'text-rose-600'
                }`}
                fill="currentColor"
              />
            </div>
            <p className="mt-2 text-xs font-medium leading-relaxed sm:text-sm">
              {modalCopy.boxBody}
            </p>
            <p className={`mt-1.5 text-[11px] sm:text-xs ${muted}`}>
              {modalCopy.boxDua}
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`flex shrink-0 flex-col-reverse gap-2.5 border-t px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between ${borderCol}`}
        >
          <button
            type="button"
            onClick={onConfirmExit}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors sm:w-auto sm:text-sm ${secondaryBtn}`}
          >
            <LogOut className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{copy.exitConfirmBtn}</span>
          </button>

          <button
            type="button"
            onClick={onStay}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition-colors sm:w-auto sm:text-sm ${
              theme === 'dark'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-[#1F6B3B] hover:bg-[#16532D]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{copy.exitStayBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
