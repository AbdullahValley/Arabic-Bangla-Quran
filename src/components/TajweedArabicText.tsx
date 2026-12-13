import React from 'react';
import type { ThemeMode } from '../types/quran';
import { getTajweedRuleColor, type TajweedSegment } from '../utils/tajweed';

interface TajweedSegmentsProps {
  segments: TajweedSegment[];
  theme: ThemeMode;
  suppressRuleColors?: boolean;
}

export const TajweedSegments: React.FC<TajweedSegmentsProps> = React.memo(
  ({ segments, theme, suppressRuleColors = false }) => {
    return (
      <>
        {segments.map((seg, idx) => {
          const color = suppressRuleColors
            ? undefined
            : getTajweedRuleColor(seg.rule, theme);
          if (!seg.rule) {
            return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
          }
          return (
            <span key={idx} style={color ? { color } : undefined}>
              {seg.text}
            </span>
          );
        })}
      </>
    );
  }
);

TajweedSegments.displayName = 'TajweedSegments';
