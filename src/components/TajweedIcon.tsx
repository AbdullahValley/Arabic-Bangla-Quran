import React from 'react';
import type { ThemeMode } from '../types/quran';

interface TajweedIconProps {
  active: boolean;
  theme: ThemeMode;
  className?: string;
}

export const TajweedIcon: React.FC<TajweedIconProps> = ({
  active,
  theme,
  className = 'h-3.5 w-3.5 shrink-0',
}) => {
  const useLightJewels = !active && theme === 'dark';

  const red = useLightJewels ? '#F87171' : '#DC2626';
  const green = useLightJewels ? '#4ADE80' : '#16A34A';
  const blue = useLightJewels ? '#60A5FA' : '#2563EB';
  const amber = useLightJewels ? '#FBBF24' : '#D97706';

  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {active && (
        <rect
          x="0.5"
          y="0.5"
          width="15"
          height="15"
          rx="4"
          fill="#FFFFFF"
          fillOpacity={theme === 'dark' ? 0.94 : 0.96}
        />
      )}
      <circle cx="5.1" cy="5.1" r="2.35" fill={red} />
      <circle cx="10.9" cy="5.1" r="2.35" fill={green} />
      <circle cx="5.1" cy="10.9" r="2.35" fill={blue} />
      <circle cx="10.9" cy="10.9" r="2.35" fill={amber} />
    </svg>
  );
};
