import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from 'lucide-react';
import {
  GOAL_STARTER_TEMPLATES,
  ONBOARDING_PILLAR_PRESETS,
} from '../data/templates';
import { useGoalStore } from '../store/useGoalStore';
import { PillarIcon } from './PillarIcon';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ isOpen, onClose }) => {
  const { completeOnboardingWithSetup, dismissOnboardingWithSampleData } = useGoalStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPillarKeys, setSelectedPillarKeys] = useState<string[]>(() =>
    ONBOARDING_PILLAR_PRESETS.filter((p) => p.defaultSelected).map((p) => p.key)
  );
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<string[]>([
    'tpl-spirituality-stillness',
    'tpl-health-energy',
  ]);
  const [firstIntention, setFirstIntention] = useState('');

  const selectedPillars = useMemo(
    () => ONBOARDING_PILLAR_PRESETS.filter((p) => selectedPillarKeys.includes(p.key)),
    [selectedPillarKeys]
  );

  const matchingTemplates = useMemo(() => {
    const chosen = new Set(selectedPillarKeys);
    const inSelected = GOAL_STARTER_TEMPLATES.filter((t) => chosen.has(t.pillarKey));
    const others = GOAL_STARTER_TEMPLATES.filter((t) => !chosen.has(t.pillarKey));
    return [...inSelected, ...others];
  }, [selectedPillarKeys]);

  const selectedTemplates = useMemo(
    () => GOAL_STARTER_TEMPLATES.filter((t) => selectedTemplateIds.includes(t.id)),
    [selectedTemplateIds]
  );

  if (!isOpen) return null;

  const togglePillar = (key: string) => {
    setSelectedPillarKeys((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 1) return prev; // Keep at least 1 pillar
        return prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const toggleTemplate = (id: string) => {
    setSelectedTemplateIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleFinish = () => {
    completeOnboardingWithSetup({
      selectedPillars,
      selectedTemplates,
      firstIntention,
    });
    onClose();
  };

  const handleUseSample = () => {
    dismissOnboardingWithSampleData();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-[#121A24]/55 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E8EE] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#EFF2F6] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/image_b2aa049c.png"
              alt="aimfiniti logo"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain"
            />
            <div>
              <h2 id="onboarding-title" className="text-base font-semibold text-[#17212B]">
                Welcome to aimfiniti
              </h2>
              <p className="text-xs text-[#647281]">
                2-minute calm setup · Step {step} of 3 · 100% on this device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleUseSample}
            className="text-xs font-medium text-[#5B6775] hover:text-[#17212B] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-[#F3F5F8] whitespace-nowrap"
          >
            <span>Explore sample data</span>
            <X size={14} />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="h-1 bg-[#EFF2F6] w-full shrink-0">
          <div
            className="h-full bg-[#2E9A74] transition-all duration-300"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {step === 1 && (
            <div>
              <h3 className="text-lg font-semibold text-[#17212B]">
                Choose your Life Compass Pillars
              </h3>
              <p className="text-sm text-[#5B6775] mt-1 leading-relaxed">
                Each pillar carries a calm signature color across Today, Calendar, and Reviews. Pick
                3–6 areas that matter most right now—you can edit or add more anytime.
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ONBOARDING_PILLAR_PRESETS.map((preset) => {
                  const selected = selectedPillarKeys.includes(preset.key);
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => togglePillar(preset.key)}
                      className={`text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                        selected
                          ? 'bg-[#FAFBFD] border-[#18222F] shadow-2xs'
                          : 'bg-white border-[#E4E8EE] hover:border-[#C5CED8]'
                      }`}
                    >
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: `${preset.colorHex}18` }}
                      >
                        <PillarIcon
                          name={preset.iconName}
                          size={17}
                          color={preset.colorHex}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#17212B]">
                            {preset.name}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center border transition-colors shrink-0 ${
                              selected
                                ? 'bg-[#18222F] border-[#18222F] text-white'
                                : 'border-[#CBD3DC] bg-white'
                            }`}
                          >
                            {selected && <Check size={12} strokeWidth={2.75} />}
                          </span>
                        </div>
                        <p className="text-xs text-[#647281] mt-0.5 leading-snug">
                          {preset.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h3 className="text-lg font-semibold text-[#17212B]">
                Start with 1–3 calm goal templates
              </h3>
              <p className="text-sm text-[#5B6775] mt-1 leading-relaxed">
                Each template builds an editable 5-level chain (Long-Term → Monthly → Weekly → Daily
                step) so you can start taking action today without planning everything from scratch.
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {matchingTemplates.map((tpl) => {
                  const selected = selectedTemplateIds.includes(tpl.id);
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => toggleTemplate(tpl.id)}
                      className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                        selected
                          ? 'bg-[#FAFBFD] border-[#18222F] shadow-2xs'
                          : 'bg-white border-[#E4E8EE] hover:border-[#C5CED8]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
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
                            className="text-xs font-medium truncate"
                            style={{ color: tpl.pillarColorHex }}
                          >
                            {tpl.pillarName}
                          </span>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                            selected
                              ? 'bg-[#18222F] border-[#18222F] text-white'
                              : 'border-[#CBD3DC] bg-white'
                          }`}
                        >
                          {selected && <Check size={12} strokeWidth={2.75} />}
                        </span>
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-[#17212B]">{tpl.title}</p>
                        <p className="text-xs text-[#647281] mt-0.5 leading-snug">
                          {tpl.description}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#EFF2F6] text-[11px] text-[#5B6775] space-y-0.5">
                        <p className="truncate">
                          <span className="font-medium text-[#17212B]">First step:</span>{' '}
                          {tpl.dailyTitle}
                        </p>
                        {tpl.longTermOutcome && (
                          <p className="font-mono tabular-nums text-[#2F6A54]">
                            Target: {tpl.longTermOutcome.targetValue} {tpl.longTermOutcome.unit}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-semibold text-[#17212B]">
                  Set your intention for today
                </h3>
                <p className="text-sm text-[#5B6775] mt-1 leading-relaxed">
                  One quiet sentence to guide your day. Your selected templates will automatically
                  pin your first Daily Top 3 steps on Today.
                </p>
              </div>

              <div>
                <label
                  htmlFor="onboarding-intention"
                  className="block text-xs font-medium text-[#45515E] mb-1.5"
                >
                  Today&apos;s Morning Intention (optional)
                </label>
                <input
                  id="onboarding-intention"
                  type="text"
                  value={firstIntention}
                  onChange={(e) => setFirstIntention(e.target.value)}
                  placeholder="e.g., Move gently, honor my morning stillness, and finish one meaningful step."
                  className="w-full min-h-[46px] rounded-xl border border-[#D8DFE8] bg-white px-4 py-2.5 text-sm text-[#17212B] placeholder:text-[#94A0AD] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/35"
                />
              </div>

              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E4E8EE] p-4 space-y-3">
                <p className="text-xs font-semibold text-[#17212B] flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#2E9A74]" />
                  <span>Your personalized workspace preview</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedPillars.map((p) => (
                    <span
                      key={p.key}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E4E8EE] text-xs font-medium text-[#17212B]"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: p.colorHex }}
                      />
                      <span>{p.name}</span>
                    </span>
                  ))}
                </div>
                <p className="text-xs text-[#647281]">
                  {selectedTemplates.length === 0
                    ? 'Starting with a clean canvas—add your first goals anytime in Compass.'
                    : `Creating ${selectedTemplates.length} complete 5-level goal ${
                        selectedTemplates.length === 1 ? 'chain' : 'chains'
                      } ready on Today.`}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[#EFF2F6] bg-[#FAFBFD] flex items-center justify-between gap-3 shrink-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8DFE8] bg-white text-sm font-medium text-[#354250] hover:bg-[#F4F6F9] inline-flex items-center gap-1.5"
            >
              <ArrowLeft size={15} />
              <span>Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleUseSample}
              className="min-h-[44px] px-3 py-2 text-xs font-medium text-[#5B6775] hover:text-[#17212B]"
            >
              Keep sample data instead
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#253447] transition-colors inline-flex items-center gap-1.5"
            >
              <span>Continue</span>
              <ArrowRight size={15} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#253447] transition-colors inline-flex items-center gap-1.5"
            >
              <Check size={15} />
              <span>Launch My aimfiniti</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
