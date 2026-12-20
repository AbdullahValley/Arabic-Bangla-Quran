import React from 'react';

interface HarakatIconProps {
  active: boolean;
  className?: string;
}

/**
 * Distinct on/off icons representing Arabic script with harakat (vowel marks)
 * vs. bare Arabic script without harakat.
 */
export const HarakatIcon: React.FC<HarakatIconProps> = ({
  active,
  className = 'h-3.5 w-3.5 shrink-0',
}) => {
  if (active) {
    // Arabic 'ba' cradle + bottom dot + bold tilted fatha above & subtle kasra below
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M5.4 4.6L10.8 2.2"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M2.6 7.8v1.1c0 1.9 2.2 3.1 5.4 3.1s5.4-1.2 5.4-3.1V7.8"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="8" cy="14.2" r="1.15" fill="currentColor" />
      </svg>
    );
  }

  // Plain bare 'ba' cradle + dot with crisp diagonal slash indicating harakat off
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M2.8 8.2v.9c0 1.8 2.1 2.9 5.2 2.9s5.2-1.1 5.2-2.9v-.9"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.65"
      />
      <circle cx="8" cy="14.1" r="1.05" fill="currentColor" fillOpacity="0.65" />
      <path
        d="M5.4 4.6L10.8 2.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.4"
      />
      <path
        d="M2.4 2.1L13.6 13.3"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
};
