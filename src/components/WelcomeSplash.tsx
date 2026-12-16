import React, { useEffect, useState } from 'react';

interface WelcomeSplashProps {
  onDone?: () => void;
}

export const WelcomeSplash: React.FC<WelcomeSplashProps> = ({ onDone }) => {
  const [fading, setFading] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const showMs = prefersReducedMotion ? 220 : 850;
    const fadeMs = prefersReducedMotion ? 120 : 320;

    const fadeTimer = window.setTimeout(() => {
      setFading(true);
    }, showMs);

    const removeTimer = window.setTimeout(() => {
      setDismissed(true);
      onDone?.();
    }, showMs + fadeMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, [onDone]);

  if (dismissed) return null;

  return (
    <div
      role="presentation"
      onClick={() => {
        setFading(true);
        window.setTimeout(() => {
          setDismissed(true);
          onDone?.();
        }, 180);
      }}
      className={`no-print fixed inset-0 z-[100] flex flex-col items-center justify-between bg-[#D1E3D7] px-6 py-16 text-[#14532D] transition-opacity duration-300 select-none sm:py-20 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        paddingTop: 'max(4rem, calc(env(safe-area-inset-top, 0px) + 3rem))',
        paddingBottom: 'max(4rem, calc(env(safe-area-inset-bottom, 0px) + 3rem))',
      }}
    >
      {/* Top Arabic Calligraphic Title */}
      <div className="pt-4 text-center sm:pt-6">
        <p
          dir="rtl"
          lang="ar"
          className="font-arabic text-[2.35rem] leading-tight font-bold tracking-normal text-[#14532D] sm:text-5xl"
        >
          اَلْقُرْاٰنُ الْكَرِيْمُ
        </p>
      </div>

      {/* Centered Clean Green Book Icon (no background box) */}
      <div className="flex items-center justify-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#14532D"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-28 w-28 sm:h-32 sm:w-32"
        >
          <path d="M12 7v14" />
          <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
        </svg>
      </div>

      {/* Bottom App Name */}
      <div className="pb-4 text-center sm:pb-6">
        <h1 className="font-book-serif text-2xl font-bold tracking-tight text-[#14532D] sm:text-3xl">
          তাদাব্বুর কুরআনুল কারীম
        </h1>
      </div>
    </div>
  );
};
