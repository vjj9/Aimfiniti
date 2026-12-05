import React from 'react';
import { ResolvedDailyLineage } from '../types/goals';

interface LineageBreadcrumbProps {
  lineage: ResolvedDailyLineage;
  hideWeekly?: boolean;
  hidePillar?: boolean;
  onInspectPillar?: (pillarId: string, weeklyId?: string) => void;
}

export const LineageBreadcrumb: React.FC<LineageBreadcrumbProps> = ({
  lineage,
  hideWeekly = false,
  hidePillar = false,
  onInspectPillar,
}) => {
  const { pillar, longTerm, monthly, weekly } = lineage;

  const content = (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-relaxed text-[#5B6775]">
      {!hidePillar && (
        <>
          <span className="font-medium" style={{ color: pillar.colorHex }}>
            {pillar.name}
          </span>
          <span aria-hidden="true" className="text-[#A4AEBA]">
            ·
          </span>
        </>
      )}
      {!hideWeekly && (
        <>
          <span className="truncate max-w-[200px] sm:max-w-[240px] text-[#45515E]">
            {weekly.title}
          </span>
          <span aria-hidden="true" className="text-[#A4AEBA]">
            →
          </span>
        </>
      )}
      <span className="truncate max-w-[180px] sm:max-w-[220px]">{monthly.title}</span>
      <span aria-hidden="true" className="text-[#A4AEBA]">
        →
      </span>
      <span className="truncate max-w-[180px] sm:max-w-[220px]">{longTerm.title}</span>
    </span>
  );

  if (!onInspectPillar) {
    return content;
  }

  return (
    <button
      type="button"
      onClick={() => onInspectPillar(pillar.id, weekly.id)}
      className="text-left hover:underline decoration-[#94A3B8] underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5E7A]/40 rounded"
      title={`Inspect ${pillar.name} alignment chain`}
    >
      {content}
    </button>
  );
};
