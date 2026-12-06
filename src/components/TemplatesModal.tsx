import React, { useState } from 'react';
import { Check, Plus, Sparkles, X } from 'lucide-react';
import { GOAL_STARTER_TEMPLATES, GoalStarterTemplate } from '../data/templates';
import { useGoalStore } from '../store/useGoalStore';
import { PillarIcon } from './PillarIcon';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TemplatesModal: React.FC<TemplatesModalProps> = ({ isOpen, onClose }) => {
  const { applyStarterTemplate } = useGoalStore();
  const [addedIds, setAddedIds] = useState<string[]>([]);

  if (!isOpen) return null;

  const handleApply = (tpl: GoalStarterTemplate) => {
    applyStarterTemplate(tpl, { addSuggestedCommitment: true });
    setAddedIds((prev) => [...prev, tpl.id]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#121A24]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="templates-modal-title"
    >
      <div className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E8EE] shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#EFF2F6] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2
              id="templates-modal-title"
              className="text-base font-semibold text-[#17212B] flex items-center gap-2"
            >
              <Sparkles size={16} className="text-[#2E9A74]" />
              <span>Goal Starter Templates</span>
            </h2>
            <p className="text-xs text-[#647281] mt-0.5">
              One tap creates an editable 5-level chain (Pillar → Long-Term → Monthly → Weekly →
              Daily). Stored locally, no cloud AI.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close templates"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6E7A88] hover:text-[#17212B] hover:bg-[#F2F5F8]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {GOAL_STARTER_TEMPLATES.map((tpl) => {
            const added = addedIds.includes(tpl.id);
            return (
              <div
                key={tpl.id}
                className="rounded-2xl border border-[#E4E8EE] bg-white p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${tpl.pillarColorHex}18` }}
                    >
                      <PillarIcon
                        name={tpl.pillarIconName}
                        size={14}
                        color={tpl.pillarColorHex}
                      />
                    </span>
                    <span
                      className="text-xs font-medium"
                      style={{ color: tpl.pillarColorHex }}
                    >
                      {tpl.pillarName}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-[#17212B]">{tpl.title}</h3>
                    <p className="text-xs text-[#647281] mt-0.5 leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#52606F] space-y-1">
                    <p className="truncate">
                      <span className="font-medium text-[#17212B]">Long-Term:</span>{' '}
                      {tpl.longTermTitle}
                    </p>
                    <p className="truncate">
                      <span className="font-medium text-[#17212B]">Monthly:</span>{' '}
                      {tpl.monthlyTitle}
                    </p>
                    <p className="truncate">
                      <span className="font-medium text-[#17212B]">Daily step:</span>{' '}
                      {tpl.dailyTitle}
                    </p>
                    {tpl.longTermOutcome && (
                      <p className="font-mono tabular-nums text-[#2F6A54]">
                        Outcome target: {tpl.longTermOutcome.targetValue} {tpl.longTermOutcome.unit}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleApply(tpl)}
                  disabled={added}
                  className={`w-full min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 ${
                    added
                      ? 'bg-[#EEF5F2] text-[#1F543F] border border-[#C6E0D3]'
                      : 'bg-[#18222F] text-white hover:bg-[#253447]'
                  }`}
                >
                  {added ? (
                    <>
                      <Check size={14} />
                      <span>Added to Compass &amp; Today</span>
                    </>
                  ) : (
                    <>
                      <Plus size={14} />
                      <span>Add Goal Chain</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-t border-[#EFF2F6] bg-[#FAFBFD] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-1.5 rounded-xl border border-[#D8DFE8] bg-white text-xs font-medium text-[#17212B] hover:bg-[#F3F5F8]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
