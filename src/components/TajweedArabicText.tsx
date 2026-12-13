import React from 'react';
import type { ThemeMode } from '../types/quran';
import { getTajweedRuleColor, type TajweedSegment } from '../utils/tajweed';

interface TajweedSegmentsProps {
  segments: TajweedSegment[];
  theme: ThemeMode;
}

export const TajweedSegments: React.FC<TajweedSegmentsProps> = ({
  segments,
  theme,
}) => {
  return (
    <>
      {segments.map((seg, idx) => {
        const color = getTajweedRuleColor(seg.rule, theme);
        if (!color) {
          return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
        }
        return (
          <span key={idx} style={{ color }}>
            {seg.text}
          </span>
        );
      })}
    </>
  );
};
