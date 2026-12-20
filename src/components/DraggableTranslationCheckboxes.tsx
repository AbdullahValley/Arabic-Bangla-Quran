import React, { useEffect, useRef, useState } from 'react';
import { Check, GripVertical } from 'lucide-react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import type {
  ThemeMode,
  TranslationLanguage,
} from '../types/quran';
import {
  getTranslationFullLabel,
  getTranslationOptionLabel,
} from '../utils/i18n';

interface DraggableTranslationCheckboxesProps {
  translationOrder: TranslationLanguage[];
  selectedTranslations: TranslationLanguage[];
  onToggleTranslationLanguage: (lang: TranslationLanguage) => void;
  onReorderTranslations: (nextOrder: TranslationLanguage[]) => void;
  theme: ThemeMode;
}

export const DraggableTranslationCheckboxes: React.FC<
  DraggableTranslationCheckboxesProps
> = ({
  translationOrder,
  selectedTranslations,
  onToggleTranslationLanguage,
  onReorderTranslations,
  theme,
}) => {
  const { lang: uiLang, copy } = useAppLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const orderRef = useRef<TranslationLanguage[]>(translationOrder);
  orderRef.current = translationOrder;

  const onReorderRef = useRef(onReorderTranslations);
  onReorderRef.current = onReorderTranslations;

  const dragSessionRef = useRef<{
    pointerId: number;
    lang: TranslationLanguage;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  const suppressClickUntilRef = useRef<number>(0);

  const [draggingLang, setDraggingLang] = useState<TranslationLanguage | null>(
    null
  );
  const [trackingPointer, setTrackingPointer] = useState(false);

  useEffect(() => {
    if (!trackingPointer) return;

    const handlePointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      if (!session.active) {
        if (Math.hypot(e.clientX - session.startX, e.clientY - session.startY) < 6) {
          return;
        }
        session.active = true;
        setDraggingLang(session.lang);
      }

      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const currentOrder = orderRef.current;
      const count = currentOrder.length;
      const cols = count <= 2 ? count : 2;
      const rows = Math.max(1, Math.ceil(count / cols));
      const relX = Math.max(0, Math.min(rect.width - 1, e.clientX - rect.left));
      const relY = Math.max(0, Math.min(rect.height - 1, e.clientY - rect.top));
      const col = Math.min(cols - 1, Math.floor((relX / rect.width) * cols));
      const row = Math.min(rows - 1, Math.floor((relY / rect.height) * rows));
      const targetIdx = Math.max(0, Math.min(count - 1, row * cols + col));
      const currentIdx = currentOrder.indexOf(session.lang);

      if (currentIdx !== -1 && targetIdx !== currentIdx) {
        const nextOrder = [...currentOrder];
        const [moved] = nextOrder.splice(currentIdx, 1);
        nextOrder.splice(targetIdx, 0, moved);
        orderRef.current = nextOrder;
        onReorderRef.current(nextOrder);
      }
    };

    const finishPointer = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;
      if (session.active) {
        suppressClickUntilRef.current = Date.now() + 250;
      }
      dragSessionRef.current = null;
      setDraggingLang(null);
      setTrackingPointer(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishPointer);
      window.removeEventListener('pointercancel', finishPointer);
    };
  }, [trackingPointer]);

  const handlePointerDown = (
    e: React.PointerEvent<HTMLLabelElement>,
    lang: TranslationLanguage
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragSessionRef.current = {
      pointerId: e.pointerId,
      lang,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
    };
    setTrackingPointer(true);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLLabelElement>) => {
    if (Date.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickUntilRef.current = 0;
    }
  };

  const mutedHintClass =
    theme === 'dark'
      ? 'text-[#A39A8C]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#6B6257]';

  return (
    <div
      className={`mt-2 rounded-md border p-1.5 ${
        theme === 'dark'
          ? 'border-[#2D2823] bg-[#141210]'
          : theme === 'white'
            ? 'border-neutral-200 bg-neutral-50'
            : 'border-[#E2D8C5] bg-[#F4EFE3]'
      }`}
    >
      <div
        ref={containerRef}
        dir="ltr"
        role="group"
        aria-label={copy.translationOrderHeading}
        className="grid touch-none grid-cols-2 gap-1.5 select-none"
      >
        {translationOrder.map((lang) => {
          const checked = selectedTranslations.includes(lang);
          const isDragging = draggingLang === lang;
          const label = getTranslationOptionLabel(lang, uiLang);
          const fullLabel = getTranslationFullLabel(lang, uiLang);
          return (
            <label
              key={lang}
              dir={uiLang === 'ar' ? 'rtl' : 'ltr'}
              draggable={false}
              onDragStart={(e) => e.preventDefault()}
              onPointerDown={(e) => handlePointerDown(e, lang)}
              onClickCapture={handleClickCapture}
              title={copy.reorderDragAria(label)}
              className={`relative flex items-center justify-between gap-1 rounded-md border px-1.5 py-2 text-[12px] leading-tight font-medium whitespace-nowrap transition-[transform,box-shadow,background-color,border-color] select-none sm:text-[12.5px] ${
                isDragging ? 'z-10 scale-[1.04] cursor-grabbing shadow-md' : 'cursor-grab'
              } ${
                isDragging
                  ? theme === 'dark'
                    ? 'ring-2 ring-emerald-400/75'
                    : 'ring-2 ring-[#14532D]/50'
                  : ''
              } ${
                checked
                  ? theme === 'dark'
                    ? 'border-emerald-500/80 bg-emerald-950/70 text-emerald-200'
                    : 'border-[#14532D] bg-[#14532D]/10 text-[#14532D]'
                  : theme === 'dark'
                    ? 'border-[#2D2823] hover:bg-[#24201C]'
                    : theme === 'white'
                      ? 'border-neutral-200 hover:bg-neutral-200/60'
                      : 'border-[#DFD5C3] hover:bg-[#EAE1CE]'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggleTranslationLanguage(lang)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border transition-colors ${
                  checked
                    ? theme === 'dark'
                      ? 'border-emerald-400 bg-emerald-500 text-neutral-950'
                      : 'border-[#14532D] bg-[#14532D] text-white'
                    : theme === 'dark'
                      ? 'border-[#574F45] bg-transparent'
                      : 'border-neutral-400 bg-white/80'
                }`}
              >
                {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
              </span>
              <span className="min-w-0 flex-1 truncate text-center">
                {fullLabel}
              </span>
              <GripVertical
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 opacity-40"
              />
            </label>
          );
        })}
      </div>
      <div className={`mt-1 text-center text-[10px] leading-tight ${mutedHintClass}`}>
        {copy.dragHintText}
      </div>
    </div>
  );
};
