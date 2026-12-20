import React from 'react';
import {
  DEFAULT_ARABIC_FONT_ID,
  formatArabicTextForFont,
  type ArabicFontId,
  type ThemeMode,
} from '../types/quran';
import { getTajweedRuleColor, type TajweedSegment } from '../utils/tajweed';

interface TajweedSegmentsProps {
  segments: TajweedSegment[];
  theme: ThemeMode;
  suppressRuleColors?: boolean;
  arabicFont?: ArabicFontId;
  showHarakat?: boolean;
}

export const TajweedSegments: React.FC<TajweedSegmentsProps> = React.memo(
  ({
    segments,
    theme,
    suppressRuleColors = false,
    arabicFont = DEFAULT_ARABIC_FONT_ID,
    showHarakat = true,
  }) => {
    return (
      <>
        {segments.map((seg, idx) => {
          const displayText = formatArabicTextForFont(
            seg.text,
            arabicFont,
            showHarakat
          );
          const color = suppressRuleColors
            ? undefined
            : getTajweedRuleColor(seg.rule, theme);
          if (!seg.rule) {
            return <React.Fragment key={idx}>{displayText}</React.Fragment>;
          }
          return (
            <span key={idx} style={color ? { color } : undefined}>
              {displayText}
            </span>
          );
        })}
      </>
    );
  }
);

TajweedSegments.displayName = 'TajweedSegments';
