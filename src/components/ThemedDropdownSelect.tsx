import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import type { ThemeMode } from '../types/quran';

export interface DropdownOption {
  value: string;
  label: string;
  hint?: string;
}

interface ThemedDropdownSelectProps {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  theme: ThemeMode;
  ariaLabel: string;
  listAriaLabel?: string;
  buttonClassName?: string;
  menuMinWidth?: number;
  displayLabel?: string;
}

export const ThemedDropdownSelect: React.FC<ThemedDropdownSelectProps> = ({
  value,
  options,
  onChange,
  theme,
  ariaLabel,
  listAriaLabel,
  buttonClassName = '',
  menuMinWidth = 220,
  displayLabel,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  const [menuCoords, setMenuCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({ top: 0, left: 12, width: menuMinWidth, maxHeight: 280 });

  useModalBackHandler(menuOpen, () => setMenuOpen(false), false);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? options[0],
    [options, value]
  );

  const updateMenuPosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const width = Math.min(vw - 16, Math.max(rect.width, menuMinWidth));
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));

    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      160,
      Math.min(320, (openUp ? spaceAbove : spaceBelow) - 6)
    );

    if (openUp) {
      setMenuCoords({
        bottom: vh - rect.top + 6,
        left,
        width,
        maxHeight,
      });
    } else {
      setMenuCoords({
        top: rect.bottom + 6,
        left,
        width,
        maxHeight,
      });
    }
  }, [menuMinWidth]);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    updateMenuPosition();
    const raf = window.requestAnimationFrame(() => {
      activeItemRef.current?.scrollIntoView({ block: 'center' });
    });

    const handleReposition = (e: Event) => {
      if (
        e.type === 'scroll' &&
        e.target instanceof Node &&
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      updateMenuPosition();
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [menuOpen, updateMenuPosition]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleOutsidePointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        !target ||
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const curIdx = options.findIndex((o) => o.value === value);
        if (curIdx === -1 || options.length === 0) return;
        const nextIdx =
          e.key === 'ArrowDown'
            ? (curIdx + 1) % options.length
            : (curIdx - 1 + options.length) % options.length;
        const nextOpt = options[nextIdx];
        if (nextOpt) {
          onChange(nextOpt.value);
        }
      }
    };

    document.addEventListener('mousedown', handleOutsidePointer);
    document.addEventListener('touchstart', handleOutsidePointer, {
      passive: true,
    });
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsidePointer);
      document.removeEventListener('touchstart', handleOutsidePointer);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [menuOpen, options, value, onChange]);

  const mutedClass =
    theme === 'paper'
      ? 'text-[#6B6257]'
      : theme === 'white'
        ? 'text-neutral-500'
        : 'text-[#A39A8C]';

  const menuSurfaceClass =
    theme === 'paper'
      ? 'bg-[#FBF8F1] text-[#1C1917] border-[#DED2BC] shadow-[0_16px_38px_-10px_rgba(45,34,18,0.24)]'
      : theme === 'white'
        ? 'bg-white text-neutral-900 border-neutral-200 shadow-[0_16px_38px_-10px_rgba(0,0,0,0.14)]'
        : 'bg-[#1A1714] text-[#EAE4D7] border-[#332D27] shadow-[0_20px_44px_-10px_rgba(0,0,0,0.85)]';

  const itemHoverClass =
    theme === 'paper'
      ? 'hover:bg-[#EFE7D6]'
      : theme === 'white'
        ? 'hover:bg-neutral-100'
        : 'hover:bg-[#25211C]';

  const itemActiveClass =
    theme === 'paper'
      ? 'bg-[#14532D]/12 text-[#14532D] font-semibold'
      : theme === 'white'
        ? 'bg-[#14532D]/10 text-[#14532D] font-semibold'
        : 'bg-emerald-950/75 text-emerald-300 font-semibold';

  const activeRingClass = menuOpen
    ? theme === 'dark'
      ? 'ring-1 ring-emerald-500'
      : 'ring-1 ring-[#14532D]'
    : theme === 'dark'
      ? 'focus:ring-1 focus:ring-emerald-500'
      : 'focus:ring-1 focus:ring-[#14532D]';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((prev) => !prev)}
        className={`font-book-serif flex cursor-pointer items-center justify-between gap-1.5 rounded-md border text-start outline-none transition-colors ${activeRingClass} ${buttonClassName}`}
      >
        <span className="truncate">
          {displayLabel ?? selectedOption?.label ?? ''}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${mutedClass} ${
            menuOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {menuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={listAriaLabel ?? ariaLabel}
            data-scroll-lock-container="true"
            className={`surah-dropdown-scroll font-book-serif no-print fixed z-[65] overflow-y-auto rounded-xl border p-1.5 ${menuSurfaceClass}`}
            style={{
              top: menuCoords.top,
              bottom: menuCoords.bottom,
              left: menuCoords.left,
              width: menuCoords.width,
              maxHeight: menuCoords.maxHeight,
            }}
          >
            <div className="space-y-0.5">
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    ref={isSelected ? activeItemRef : undefined}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-xs transition-colors sm:text-[13px] ${
                      isSelected ? itemActiveClass : itemHoverClass
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {opt.hint && (
                        <span
                          className={`text-[11px] tabular-nums ${
                            isSelected ? 'opacity-85' : mutedClass
                          }`}
                        >
                          {opt.hint}
                        </span>
                      )}
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
