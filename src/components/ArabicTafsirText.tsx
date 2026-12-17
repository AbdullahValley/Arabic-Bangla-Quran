import React from 'react';
import { normalizeQuranArabicForDisplay } from '../utils/quranMerge';

const QPC_FALLBACK_PUNCT_SPLIT_RE = /([،؛؟«»﴿﴾():\-.!٪٫٬٭\u06F0-\u06F9]+)/g;
const QPC_FALLBACK_PUNCT_TEST_RE = /^[،؛؟«»﴿﴾():\-.!٪٫٬٭\u06F0-\u06F9]+$/;

export const ArabicTafsirText: React.FC<{ text: string }> = ({ text }) => {
  const normalized = normalizeQuranArabicForDisplay(text);
  const parts = normalized.split(QPC_FALLBACK_PUNCT_SPLIT_RE);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (QPC_FALLBACK_PUNCT_TEST_RE.test(part)) {
          return (
            <span key={idx} className="font-arabic">
              {part}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};
