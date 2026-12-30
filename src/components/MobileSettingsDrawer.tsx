import React, { useEffect, useState } from 'react';
import { Settings, X } from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import {
  QuranSettingsContent,
  type QuranSettingsContentProps,
} from './QuranSettingsContent';

interface MobileSettingsDrawerProps extends QuranSettingsContentProps {
  open: boolean;
  onClose: () => void;
}

export const MobileSettingsDrawer: React.FC<MobileSettingsDrawerProps> = ({
  open,
  onClose,
  ...settingsProps
}) => {
  const { copy } = useAppLanguage();
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => {
      setIsMobileViewport(mq.matches);
      if (!mq.matches && open) {
        onClose();
      }
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, [open, onClose]);

  useModalBackHandler(open && isMobileViewport, onClose);

  const { theme } = settingsProps;

  const surfaceClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1] border-[#E2D8C5] text-[#1C1917]'
      : theme === 'white'
        ? 'bg-white border-neutral-200 text-neutral-950'
        : 'bg-[#181614] border-[#2D2823] text-[#EAE4D7]';

  const borderClass =
    theme === 'paper'
      ? 'border-[#E2D8C5]'
      : theme === 'white'
        ? 'border-neutral-200'
        : 'border-[#2D2823]';

  const closeHoverClass =
    theme === 'paper'
      ? 'hover:bg-[#EFE8D8] text-[#6B6257]'
      : theme === 'white'
        ? 'hover:bg-neutral-100 text-neutral-600'
        : 'hover:bg-[#24201C] text-[#A39A8C]';

  return (
    <>
      {/* Backdrop */}
      <div
        aria-hidden={!open}
        onClick={onClose}
        className={`no-print fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] transition-opacity duration-200 sm:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* End-side Slide-Over Drawer (mobile-only < 640px) */}
      <aside
        data-scroll-lock-container="true"
        role="dialog"
        aria-modal={open ? 'true' : undefined}
        aria-hidden={!open}
        aria-label={copy.settingsLabel}
        className={`no-print fixed inset-y-0 end-0 z-50 flex w-[310px] max-w-[88vw] flex-col border-s shadow-2xl transition-transform duration-200 ease-out sm:hidden ${
          open ? 'translate-x-0' : 'pointer-events-none translate-x-full rtl:-translate-x-full'
        } ${surfaceClass}`}
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div
          className={`flex h-14 shrink-0 items-center justify-between border-b px-4 ${borderClass}`}
        >
          <div className="flex items-center gap-2">
            <Settings
              className={`h-4 w-4 shrink-0 ${
                theme === 'dark' ? 'text-emerald-400' : 'text-[#14532D]'
              }`}
            />
            <h2 className="font-book-serif text-sm font-semibold">
              {copy.settingsLabel}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeLabel}
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md transition-colors ${closeHoverClass}`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="toc-scroll flex-1 overflow-y-auto p-4 pb-8">
          <QuranSettingsContent
            {...settingsProps}
            showBookmarks
            showPdfDownload
            onAfterAction={onClose}
          />
        </div>
      </aside>
    </>
  );
};
