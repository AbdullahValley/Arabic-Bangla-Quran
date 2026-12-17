import React from 'react';
import { useAppLanguage } from '../contexts/AppLanguageContext';
import type { ThemeMode } from '../types/quran';

interface AyahPlayButtonProps {
  isActive: boolean;
  isPlaying: boolean;
  isBuffering?: boolean;
  progress?: number; // 0..1 across current ayah duration
  size?: 'md' | 'sm';
  theme: ThemeMode;
  onClick: (e: React.MouseEvent) => void;
  ariaLabel?: string;
}

const RING_RADIUS = 17.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const AyahPlayButton: React.FC<AyahPlayButtonProps> = ({
  isActive,
  isPlaying,
  isBuffering = false,
  progress = 0,
  size = 'md',
  theme,
  onClick,
  ariaLabel,
}) => {
  const { copy } = useAppLanguage();
  const dim = size === 'sm' ? 30 : 40;
  const innerDim = size === 'sm' ? 21 : 29;
  const iconSize = size === 'sm' ? 10 : 13;

  const idleBg =
    theme === 'dark'
      ? 'bg-white/[0.07] border-white/15 shadow-[0_1px_3px_rgba(0,0,0,0.3)] hover:bg-white/[0.13]'
      : 'bg-neutral-100/90 border-neutral-300/90 shadow-[0_1px_3px_rgba(0,0,0,0.08)] hover:bg-neutral-200/80';

  const idleIconColor =
    theme === 'dark' ? '#D4D4D8' : '#52525B';

  const activeBg =
    theme === 'dark' ? '#15803D' : '#1F6B3B';

  const trackStroke =
    theme === 'dark' ? 'rgba(52, 211, 153, 0.22)' : '#D4E3D9';

  const arcStroke =
    theme === 'dark' ? '#34D399' : '#1F6B3B';

  const activeIconColor =
    theme === 'dark' ? '#DCFCE7' : '#A9D3B8';

  const clamped = Math.min(1, Math.max(0, progress));
  const showSpinner = isActive && isBuffering && clamped < 0.02;
  const dashOffset = RING_CIRCUMFERENCE * (1 - clamped);
  const resolvedAriaLabel =
    ariaLabel || (isPlaying ? copy.pauseAyahLabel : copy.playAyahLabel);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={resolvedAriaLabel}
      title={resolvedAriaLabel}
      style={{ width: dim, height: dim }}
      className={`no-print relative inline-flex shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F6B3B] ${
        isActive ? '' : `border ${idleBg}`
      }`}
    >
      {isActive ? (
        <>
          {/* Outer circular progress ring (sweeps 0% -> 100% over full ayah duration) */}
          <svg
            viewBox="0 0 40 40"
            className={`pointer-events-none absolute inset-0 h-full w-full ${
              showSpinner ? 'animate-spin' : '-rotate-90'
            }`}
            aria-hidden="true"
          >
            <circle
              cx="20"
              cy="20"
              r={RING_RADIUS}
              fill="none"
              stroke={trackStroke}
              strokeWidth="2.6"
            />
            {showSpinner ? (
              <circle
                cx="20"
                cy="20"
                r={RING_RADIUS}
                fill="none"
                stroke={arcStroke}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeDasharray={`${RING_CIRCUMFERENCE * 0.35} ${RING_CIRCUMFERENCE * 0.65}`}
              />
            ) : (
              <circle
                cx="20"
                cy="20"
                r={RING_RADIUS}
                fill="none"
                stroke={arcStroke}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
              />
            )}
          </svg>

          {/* Inner solid deep green circle */}
          <span
            style={{ width: innerDim, height: innerDim, backgroundColor: activeBg }}
            className="relative flex items-center justify-center rounded-full shadow-xs"
          >
            {isPlaying ? (
              <svg
                width={iconSize}
                height={iconSize}
                viewBox="0 0 14 14"
                fill="none"
                aria-hidden="true"
              >
                <rect x="2.5" y="2" width="3.2" height="10" rx="1.1" fill={activeIconColor} />
                <rect x="8.3" y="2" width="3.2" height="10" rx="1.1" fill={activeIconColor} />
              </svg>
            ) : (
              <svg
                width={iconSize}
                height={iconSize}
                viewBox="0 0 14 14"
                fill="none"
                aria-hidden="true"
                className="translate-x-[0.5px]"
              >
                <path
                  d="M3.5 2.4C3.5 1.85 4.1 1.52 4.56 1.82L11.4 6.42C11.8 6.69 11.8 7.31 11.4 7.58L4.56 12.18C4.1 12.48 3.5 12.15 3.5 11.6V2.4Z"
                  fill={activeIconColor}
                />
              </svg>
            )}
          </span>
        </>
      ) : (
        <svg
          width={iconSize + 1}
          height={iconSize + 1}
          viewBox="0 0 14 14"
          fill="none"
          aria-hidden="true"
          className="translate-x-[1px]"
        >
          <path
            d="M3.5 2.4C3.5 1.85 4.1 1.52 4.56 1.82L11.4 6.42C11.8 6.69 11.8 7.31 11.4 7.58L4.56 12.18C4.1 12.48 3.5 12.15 3.5 11.6V2.4Z"
            fill={idleIconColor}
          />
        </svg>
      )}
    </button>
  );
};
