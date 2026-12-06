import React from 'react';
import type { ThemeMode } from '../types/quran';

interface RevelationIconProps {
  type: string;
  theme?: ThemeMode;
  className?: string;
}

export const RevelationIcon: React.FC<RevelationIconProps> = ({
  type,
  theme = 'paper',
  className = 'h-3.5 w-3.5',
}) => {
  const isMadani = type === 'মাদানী';
  const colorClass =
    theme === 'dark' ? 'text-[#EAE4D7] print:text-black' : 'text-black print:text-black';

  if (isMadani) {
    // Al-Masjid an-Nabawi silhouette (Dome + Arched Hall + Minaret)
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className={`inline-block shrink-0 align-[-0.15em] ${colorClass} ${className}`}
      >
        <path
          d="M6.5 2V3.8"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M2.2 9.2C2.2 6.5 4.1 4.4 6.5 3.8C8.9 4.4 10.8 6.5 10.8 9.2V13.6H2.2V9.2ZM5.6 13.6V10.8C5.6 10.2 7.4 10.2 7.4 10.8V13.6H5.6Z"
          fill="currentColor"
        />
        <path d="M12.9 2L13.9 4.3V13.6H11.9V4.3L12.9 2Z" fill="currentColor" />
      </svg>
    );
  }

  // Holy Kaaba silhouette (Cube + Kiswah band + Door)
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={`inline-block shrink-0 align-[-0.15em] ${colorClass} ${className}`}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2.5 2.5H13.5V13.5H2.5V2.5ZM2.5 4.8H13.5V6.1H2.5V4.8ZM8.5 8.6H10.6V13.5H8.5V8.6Z"
        fill="currentColor"
      />
    </svg>
  );
};
