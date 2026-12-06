import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Minus,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import {
  DailyGoal,
  LifePillar,
  LongTermGoal,
  MonthlyGoal,
  WeeklyGoal,
} from '../types/goals';
import { getEnergyLabel, getStatusLabel, useGoalStore } from '../store/useGoalStore';
import { formatMonthLabel, formatShortDate, formatWeekRange, getTodayKey } from '../utils/dates';
import { CompassWheel } from './CompassWheel';
import { PillarIcon } from './PillarIcon';

interface CompassHierarchyViewProps {
  initialFocusPillarId?: string | null;
  initialFocusWeeklyId?: string | null;
  onAddPillar: () => void;
  onOpenTemplates: () => void;
  onOpenOnboarding: () => void;
  onEditPillar: (pillar: LifePillar) => void;
  onAddLongTerm: (pillarId: string) => void;
  onEditLongTerm: (goal: LongTermGoal) => void;
  onAddMonthly: (longTermGoalId: string) => void;
  onEditMonthly: (goal: MonthlyGoal) => void;
  onAddWeekly: (monthlyGoalId: string) => void;
  onEditWeekly: (goal: WeeklyGoal) => void;
  onAddDaily: (weeklyGoalId: string) => void;
  onEditDaily: (goal: DailyGoal) => void;
}

export const CompassHierarchyView: React.FC<CompassHierarchyViewProps> = ({
  initialFocusPillarId,
  initialFocusWeeklyId,
  onAddPillar,
  onOpenTemplates,
  onOpenOnboarding,
  onEditPillar,
  onAddLongTerm,
  onEditLongTerm,
  onAddMonthly,
  onEditMonthly,
  onAddWeekly,
  onEditWeekly,
  onAddDaily,
  onEditDaily,
}) => {
  const {
    data,
    getPillarBalances,
    getLongTermProgress,
    getMonthlyProgress,
    getWeeklyProgress,
    toggleDailyGoalCompletion,
    updateGoalOutcomeValue,
    addCommitment,
    toggleCommitmentHonored,
    deleteCommitment,
    deletePillar,
    deleteLongTermGoal,
    deleteMonthlyGoal,
    deleteWeeklyGoal,
    deleteDailyGoal,
  } = useGoalStore();

  const todayKey = getTodayKey();
  const balances = useMemo(() => getPillarBalances(todayKey), [getPillarBalances, todayKey]);

  const [selectedPillarId, setSelectedPillarId] = useState<string>(
    initialFocusPillarId || balances[0]?.pillar.id || ''
  );

  // Track expanded long-term, monthly, and weekly nodes
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [newCommitmentTitle, setNewCommitmentTitle] = useState('');

  useEffect(() => {
    if (initialFocusPillarId && balances.some((b) => b.pillar.id === initialFocusPillarId)) {
      setSelectedPillarId(initialFocusPillarId);
    } else if (!balances.some((b) => b.pillar.id === selectedPillarId) && balances[0]) {
      setSelectedPillarId(balances[0].pillar.id);
    }
  }, [initialFocusPillarId, balances, selectedPillarId]);

  // Auto-expand the focused branch when jumping from a Today breadcrumb
  useEffect(() => {
    if (!initialFocusWeeklyId) return;
    const wk = data.weeklyGoals.find((w) => w.id === initialFocusWeeklyId);
    if (!wk) return;
    const mo = data.monthlyGoals.find((m) => m.id === wk.monthlyGoalId);
    if (!mo) return;
    setExpandedIds((prev) => ({
      ...prev,
      [mo.longTermGoalId]: true,
      [mo.id]: true,
      [wk.id]: true,
    }));
  }, [initialFocusWeeklyId, data.weeklyGoals, data.monthlyGoals]);

  const selectedPillar = useMemo(
    () => data.pillars.find((p) => p.id === selectedPillarId) || data.pillars[0] || null,
    [data.pillars, selectedPillarId]
  );

  const selectedBalance = useMemo(
    () => balances.find((b) => b.pillar.id === selectedPillar?.id) || null,
    [balances, selectedPillar]
  );

  const pillarLongTermGoals = useMemo(() => {
    if (!selectedPillar) return [];
    return data.longTermGoals.filter((lt) => lt.pillarId === selectedPillar.id);
  }, [data.longTermGoals, selectedPillar]);

  const pillarCommitments = useMemo(() => {
    if (!selectedPillar) return [];
    return data.commitments.filter((c) => c.pillarId === selectedPillar.id);
  }, [data.commitments, selectedPillar]);

  const handleAddCommitment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPillar || !newCommitmentTitle.trim()) return;
    addCommitment({ pillarId: selectedPillar.id, title: newCommitmentTitle.trim() });
    setNewCommitmentTitle('');
  };

  const isExpanded = (id: string, defaultOpen = true) => {
    return expandedIds[id] === undefined ? defaultOpen : expandedIds[id];
  };

  const toggleExpanded = (id: string, defaultOpen = true) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !(prev[id] === undefined ? defaultOpen : prev[id]),
    }));
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-28 lg:pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E8EE]">
        <div>
          <p className="text-xs font-medium text-[#5B6775] mb-1">
            Life Compass · {data.pillars.length} Pillars · {data.longTermGoals.length} Long-Term
            Goals
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#17212B]">
            Compass & Alignment Hierarchy
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white border border-[#D8DFE8] text-[#17212B] text-xs sm:text-sm font-medium hover:bg-[#F5F7FA] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Compass size={14} className="text-[#7C5891]" />
            <span>Guided Setup</span>
          </button>
          <button
            type="button"
            onClick={onOpenTemplates}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white border border-[#D8DFE8] text-[#17212B] text-xs sm:text-sm font-medium hover:bg-[#F5F7FA] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles size={14} className="text-[#2E9A74]" />
            <span>Templates</span>
          </button>
          <button
            type="button"
            onClick={onAddPillar}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#18222F] text-white text-xs sm:text-sm font-medium hover:bg-[#243245] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus size={15} />
            <span>New Pillar</span>
          </button>
        </div>
      </div>

      {/* Top Row: Compass Wheel + Pillar Balance Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E4E8EE] p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#17212B]">Weekly Balance Compass</h2>
            <p className="text-xs text-[#647281] mt-0.5">
              Select any pillar to inspect its Long-Term → Monthly → Weekly → Daily chain.
            </p>
          </div>
          <div className="my-3">
            <CompassWheel
              balances={balances}
              selectedPillarId={selectedPillar?.id || null}
              onSelectPillar={setSelectedPillarId}
            />
          </div>
          <p className="text-xs text-[#6D7A88] text-center">
            Progress rolls up automatically from completed daily actions.
          </p>
        </div>

        {/* Pillar List / Selector */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFF2F6] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#17212B]">Life Compass Pillars</h2>
            <span className="text-xs text-[#6D7A88]">Active & quiet reflection</span>
          </div>

          <ul className="divide-y divide-[#F0F3F7]">
            {balances.map((b) => {
              const isSelected = b.pillar.id === selectedPillar?.id;
              return (
                <li
                  key={b.pillar.id}
                  className={`px-5 py-3.5 transition-colors ${
                    isSelected ? 'bg-[#F4F7FA]' : 'hover:bg-[#FAFBFD]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedPillarId(b.pillar.id)}
                      className="flex-1 flex items-center gap-3 text-left min-w-0 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5E7A]/40 rounded"
                    >
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${b.pillar.colorHex}16` }}
                      >
                        <PillarIcon
                          name={b.pillar.iconName}
                          size={17}
                          color={b.pillar.colorHex}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#17212B] truncate">
                          {b.pillar.name}
                        </p>
                        <p className="text-xs text-[#647281] mt-0.5 truncate">
                          {b.statusNote}
                          <span aria-hidden="true" className="mx-1.5 text-[#A4AEBA]">
                            ·
                          </span>
                          {b.activeLongTermCount} long-term
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="text-xs font-mono tabular-nums font-medium text-[#1F2B38]">
                          {Math.round(b.weekRatio * 100)}%
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-[#768392]">
                          {b.weekCompleted}/{b.weekTotal} wk
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditPillar(b.pillar)}
                        aria-label={`Edit ${b.pillar.name}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#8D98A6] hover:text-[#17212B] hover:bg-[#EAEFF4] transition-colors"
                      >
                        <Pencil size={14} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Selected Pillar Drill-Down Hierarchy Tree */}
      {selectedPillar && (
        <section className="mt-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E4E8EE]">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${selectedPillar.colorHex}18` }}
              >
                <PillarIcon
                  name={selectedPillar.iconName}
                  size={20}
                  color={selectedPillar.colorHex}
                />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-[#17212B] truncate">
                  {selectedPillar.name}
                </h2>
                <p className="text-xs text-[#647281]">
                  {selectedBalance?.statusNote}
                  <span aria-hidden="true" className="mx-1.5 text-[#A4AEBA]">
                    ·
                  </span>
                  Hierarchy: Long-Term → Monthly → Weekly → Daily
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onAddLongTerm(selectedPillar.id)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#D8DFE8] text-xs font-medium text-[#17212B] hover:bg-[#F5F7FA] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus size={14} />
                <span>Add Long-Term Goal</span>
              </button>
              {data.pillars.length > 1 && (
                <button
                  type="button"
                  onClick={() => deletePillar(selectedPillar.id)}
                  aria-label={`Delete ${selectedPillar.name} pillar`}
                  title="Delete pillar and nested goals"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E6E9ED] text-[#8A96A4] hover:text-[#B4434E] hover:border-[#EBCAD0] transition-colors"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>

          {pillarLongTermGoals.length === 0 ? (
            <div className="mt-5 rounded-2xl bg-white border border-[#E4E8EE] px-6 py-10 text-center">
              <p className="text-sm font-semibold text-[#17212B]">
                No long-term goals anchored to {selectedPillar.name} yet
              </p>
              <p className="text-xs text-[#647281] mt-1 max-w-md mx-auto">
                Start with a 6–12 month objective, then break it into Monthly Milestones, Weekly
                Focuses, and Daily steps.
              </p>
              <button
                type="button"
                onClick={() => onAddLongTerm(selectedPillar.id)}
                className="mt-4 min-h-[42px] px-4 py-2 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#243245] transition-colors inline-flex items-center gap-1.5"
              >
                <Plus size={14} />
                <span>Create First Long-Term Goal</span>
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {pillarLongTermGoals.map((lt) => {
                const ltProgress = getLongTermProgress(lt.id);
                const ltOpen = isExpanded(lt.id, true);
                const monthlies = data.monthlyGoals.filter((m) => m.longTermGoalId === lt.id);

                return (
                  <div
                    key={lt.id}
                    className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden"
                  >
                    {/* Tier 1: Long-Term Goal Row */}
                    <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAFBFD] border-b border-[#EFF2F6]">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleExpanded(lt.id, true)}
                          aria-label={ltOpen ? 'Collapse long-term goal' : 'Expand long-term goal'}
                          className="min-w-[32px] min-h-[32px] -ml-1.5 flex items-center justify-center rounded-lg text-[#667382] hover:bg-[#EAEFF4] shrink-0"
                        >
                          {ltOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </button>
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-[#6B7785]">
                            Long-Term Goal · Target {formatShortDate(lt.targetDate)} ·{' '}
                            {getStatusLabel(lt.status)}
                          </p>
                          <h3 className="text-base font-semibold text-[#17212B] mt-0.5 leading-snug">
                            {lt.title}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 pl-8 sm:pl-0">
                        <div className="text-right">
                          <p className="text-xs font-mono tabular-nums font-medium text-[#1F2B38]">
                            {ltProgress.percent}%
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-[#768392]">
                            {ltProgress.completed}/{ltProgress.total} steps
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddMonthly(lt.id)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#DCE2EA] bg-white text-xs font-medium text-[#2A3745] hover:bg-[#F2F5F8] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Plus size={13} />
                          <span>Monthly</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditLongTerm(lt)}
                          aria-label={`Edit ${lt.title}`}
                          className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#8A96A4] hover:text-[#17212B] hover:bg-[#EAEFF4]"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteLongTermGoal(lt.id)}
                          aria-label={`Delete ${lt.title}`}
                          className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#8A96A4] hover:text-[#B4434E] hover:bg-[#FBF1F2]"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Optional Measurable Outcome Bar for Long-Term Goal */}
                    {lt.outcome && lt.outcome.targetValue > 0 && (
                      <div className="px-5 py-2.5 bg-white border-b border-[#EFF2F6] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <Target size={13} style={{ color: selectedPillar.colorHex }} className="shrink-0" />
                          <span className="text-xs font-medium text-[#354250] whitespace-nowrap">
                            Outcome:
                          </span>
                          <span className="text-xs font-mono tabular-nums font-semibold text-[#17212B] whitespace-nowrap">
                            {lt.outcome.currentValue} / {lt.outcome.targetValue} {lt.outcome.unit}
                          </span>
                          <div className="flex-1 min-w-[72px] max-w-[180px] h-1.5 rounded-full bg-[#ECEFF3] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round((lt.outcome.currentValue / lt.outcome.targetValue) * 100)
                                )}%`,
                                backgroundColor: selectedPillar.colorHex,
                              }}
                            />
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-[#6B7785]">
                            {Math.min(
                              100,
                              Math.round((lt.outcome.currentValue / lt.outcome.targetValue) * 100)
                            )}
                            %
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateGoalOutcomeValue(
                                'longTerm',
                                lt.id,
                                Math.max(0, lt.outcome!.currentValue - 1)
                              )
                            }
                            aria-label="Decrease outcome value"
                            className="min-w-[28px] min-h-[28px] rounded-lg border border-[#DCE2EA] text-[#52606F] hover:bg-[#F2F5F8] flex items-center justify-center"
                          >
                            <Minus size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateGoalOutcomeValue('longTerm', lt.id, lt.outcome!.currentValue + 1)
                            }
                            aria-label="Increase outcome value"
                            className="min-w-[28px] min-h-[28px] rounded-lg border border-[#DCE2EA] text-[#17212B] hover:bg-[#EEF5F2] flex items-center justify-center"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Tier 2: Monthly Milestones */}
                    {ltOpen && (
                      <div className="divide-y divide-[#EFF2F6]">
                        {monthlies.length === 0 ? (
                          <div className="px-6 py-5 text-xs text-[#6B7785] flex items-center justify-between">
                            <span>No monthly milestones yet under this long-term goal.</span>
                            <button
                              type="button"
                              onClick={() => onAddMonthly(lt.id)}
                              className="font-medium text-[#2F5E7A] hover:underline whitespace-nowrap"
                            >
                              Add Monthly Milestone
                            </button>
                          </div>
                        ) : (
                          monthlies.map((mo) => {
                            const moProgress = getMonthlyProgress(mo.id);
                            const moOpen = isExpanded(mo.id, true);
                            const weeklies = data.weeklyGoals.filter(
                              (w) => w.monthlyGoalId === mo.id
                            );

                            return (
                              <div key={mo.id} className="pl-5 sm:pl-9 pr-5 py-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="flex items-start gap-2 min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => toggleExpanded(mo.id, true)}
                                      aria-label={moOpen ? 'Collapse monthly milestone' : 'Expand monthly milestone'}
                                      className="min-w-[28px] min-h-[28px] -ml-1 flex items-center justify-center rounded-md text-[#7B8794] hover:bg-[#F1F4F8] shrink-0"
                                    >
                                      {moOpen ? (
                                        <ChevronDown size={15} />
                                      ) : (
                                        <ChevronRight size={15} />
                                      )}
                                    </button>
                                    <div className="min-w-0">
                                      <p className="text-[11px] text-[#73808E]">
                                        Monthly Milestone · {formatMonthLabel(mo.monthStart)} ·{' '}
                                        {getStatusLabel(mo.status)}
                                      </p>
                                      <p className="text-sm font-semibold text-[#17212B] mt-0.5">
                                        {mo.title}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2.5 shrink-0 pl-7 sm:pl-0">
                                    <span className="text-xs font-mono tabular-nums text-[#5B6775]">
                                      {moProgress.completed}/{moProgress.total} ({moProgress.percent}%)
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onAddWeekly(mo.id)}
                                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#E2E7EE] text-xs font-medium text-[#2F5E7A] hover:bg-[#F0F5F8] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                                    >
                                      <Plus size={12} />
                                      <span>Weekly</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onEditMonthly(mo)}
                                      aria-label={`Edit ${mo.title}`}
                                      className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#8D98A6] hover:text-[#17212B] hover:bg-[#F0F3F7]"
                                    >
                                      <Pencil size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteMonthlyGoal(mo.id)}
                                      aria-label={`Delete ${mo.title}`}
                                      className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#8D98A6] hover:text-[#B4434E] hover:bg-[#FBF1F2]"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </div>

                                {/* Optional Measurable Outcome for Monthly Milestone */}
                                {mo.outcome && mo.outcome.targetValue > 0 && (
                                  <div className="mt-2.5 pl-7 flex flex-wrap items-center justify-between gap-2.5">
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                      <span className="text-[11px] font-mono tabular-nums text-[#354250] font-medium">
                                        {mo.outcome.currentValue}/{mo.outcome.targetValue}{' '}
                                        {mo.outcome.unit}
                                      </span>
                                      <div className="w-24 h-1.5 rounded-full bg-[#ECEFF3] overflow-hidden">
                                        <div
                                          className="h-full rounded-full"
                                          style={{
                                            width: `${Math.min(
                                              100,
                                              Math.round(
                                                (mo.outcome.currentValue / mo.outcome.targetValue) *
                                                  100
                                              )
                                            )}%`,
                                            backgroundColor: selectedPillar.colorHex,
                                          }}
                                        />
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateGoalOutcomeValue(
                                            'monthly',
                                            mo.id,
                                            Math.max(0, mo.outcome!.currentValue - 1)
                                          )
                                        }
                                        aria-label="Decrease monthly outcome"
                                        className="min-w-[26px] min-h-[26px] rounded-md border border-[#E2E7EE] text-[#52606F] hover:bg-[#F2F5F8] flex items-center justify-center"
                                      >
                                        <Minus size={11} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateGoalOutcomeValue(
                                            'monthly',
                                            mo.id,
                                            mo.outcome!.currentValue + 1
                                          )
                                        }
                                        aria-label="Increase monthly outcome"
                                        className="min-w-[26px] min-h-[26px] rounded-md border border-[#E2E7EE] text-[#17212B] hover:bg-[#EEF5F2] flex items-center justify-center"
                                      >
                                        <Plus size={11} />
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Tier 3: Weekly Focuses */}
                                {moOpen && (
                                  <div className="mt-3 ml-3 sm:ml-6 pl-4 border-l border-[#E6EAEF] space-y-3">
                                    {weeklies.length === 0 ? (
                                      <div className="py-2 text-xs text-[#6B7785] flex items-center justify-between">
                                        <span>No weekly focuses linked yet.</span>
                                        <button
                                          type="button"
                                          onClick={() => onAddWeekly(mo.id)}
                                          className="font-medium text-[#2F5E7A] hover:underline"
                                        >
                                          Add Weekly Focus
                                        </button>
                                      </div>
                                    ) : (
                                      weeklies.map((wk) => {
                                        const wkProgress = getWeeklyProgress(wk.id);
                                        const wkOpen = isExpanded(
                                          wk.id,
                                          initialFocusWeeklyId === wk.id || weeklies.length <= 2
                                        );
                                        const dailies = data.dailyGoals
                                          .filter((d) => d.weeklyGoalId === wk.id)
                                          .sort((a, b) =>
                                            b.scheduledDate.localeCompare(a.scheduledDate)
                                          );

                                        return (
                                          <div
                                            key={wk.id}
                                            className={`pt-2 ${
                                              initialFocusWeeklyId === wk.id
                                                ? 'bg-[#F5F8FA] -mx-3 px-3 py-2.5 rounded-xl'
                                                : ''
                                            }`}
                                          >
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                              <div className="flex items-start gap-2 min-w-0">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    toggleExpanded(wk.id, wkOpen)
                                                  }
                                                  aria-label={
                                                    wkOpen
                                                      ? 'Collapse weekly focus'
                                                      : 'Expand weekly focus'
                                                  }
                                                  className="min-w-[26px] min-h-[26px] -ml-1 flex items-center justify-center rounded text-[#7B8794] hover:bg-[#EAEFF4] shrink-0"
                                                >
                                                  {wkOpen ? (
                                                    <ChevronDown size={14} />
                                                  ) : (
                                                    <ChevronRight size={14} />
                                                  )}
                                                </button>
                                                <div className="min-w-0">
                                                  <p className="text-[11px] text-[#73808E]">
                                                    Weekly Focus · {formatWeekRange(wk.weekStart)}
                                                  </p>
                                                  <p className="text-sm font-medium text-[#1F2B38] mt-0.5">
                                                    {wk.title}
                                                  </p>
                                                </div>
                                              </div>

                                              <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                                                <span className="text-xs font-mono tabular-nums text-[#5B6775]">
                                                  {wkProgress.completed}/{wkProgress.total}
                                                </span>
                                                <button
                                                  type="button"
                                                  onClick={() => onAddDaily(wk.id)}
                                                  className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium text-[#2F5E7A] hover:bg-[#EBF2F7] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                                                >
                                                  <Plus size={12} />
                                                  <span>Daily</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => onEditWeekly(wk)}
                                                  aria-label={`Edit ${wk.title}`}
                                                  className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-[#8D98A6] hover:text-[#17212B] hover:bg-[#EAEFF4]"
                                                >
                                                  <Pencil size={13} />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => deleteWeeklyGoal(wk.id)}
                                                  aria-label={`Delete ${wk.title}`}
                                                  className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-[#8D98A6] hover:text-[#B4434E] hover:bg-[#FBF1F2]"
                                                >
                                                  <Trash2 size={13} />
                                                </button>
                                              </div>
                                            </div>

                                            {/* Tier 4: Daily Goals */}
                                            {wkOpen && (
                                              <ul className="mt-2.5 ml-5 sm:ml-6 space-y-1.5">
                                                {dailies.length === 0 ? (
                                                  <li className="text-xs text-[#7D8A97] py-1">
                                                    No daily steps linked to this weekly focus yet.
                                                  </li>
                                                ) : (
                                                  dailies.map((dy) => (
                                                    <li
                                                      key={dy.id}
                                                      className="flex items-center justify-between gap-2 py-1.5 border-b border-[#F2F5F8] last:border-b-0"
                                                    >
                                                      <div className="flex items-center gap-2.5 min-w-0">
                                                        <button
                                                          type="button"
                                                          role="checkbox"
                                                          aria-checked={dy.isCompleted}
                                                          aria-label={`Toggle ${dy.title}`}
                                                          onClick={() =>
                                                            toggleDailyGoalCompletion(dy.id)
                                                          }
                                                          className="min-w-[32px] min-h-[32px] -ml-1.5 flex items-center justify-center rounded-md shrink-0"
                                                        >
                                                          <span
                                                            className={`w-4 h-4 rounded border flex items-center justify-center ${
                                                              dy.isCompleted
                                                                ? 'border-transparent text-white'
                                                                : 'border-[#BCC5D0] bg-white'
                                                            }`}
                                                            style={
                                                              dy.isCompleted
                                                                ? {
                                                                    backgroundColor:
                                                                      selectedPillar.colorHex,
                                                                  }
                                                                : undefined
                                                            }
                                                          >
                                                            {dy.isCompleted && (
                                                              <Check size={11} strokeWidth={2.75} />
                                                            )}
                                                          </span>
                                                        </button>
                                                        <div className="min-w-0">
                                                          <p
                                                            className={`text-xs sm:text-sm truncate ${
                                                              dy.isCompleted
                                                                ? 'line-through text-[#8D99A6]'
                                                                : 'text-[#1F2B38]'
                                                            }`}
                                                          >
                                                            {dy.title}
                                                          </p>
                                                          <p className="text-[11px] text-[#7D8A97]">
                                                            {formatShortDate(dy.scheduledDate)} ·{' '}
                                                            {getEnergyLabel(dy.energyLevel)}
                                                          </p>
                                                        </div>
                                                      </div>

                                                      <div className="flex items-center gap-0.5 shrink-0">
                                                        <button
                                                          type="button"
                                                          onClick={() => onEditDaily(dy)}
                                                          aria-label={`Edit ${dy.title}`}
                                                          className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded text-[#8D98A6] hover:text-[#17212B]"
                                                        >
                                                          <Pencil size={12} />
                                                        </button>
                                                        <button
                                                          type="button"
                                                          onClick={() => deleteDailyGoal(dy.id)}
                                                          aria-label={`Delete ${dy.title}`}
                                                          className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded text-[#8D98A6] hover:text-[#B4434E]"
                                                        >
                                                          <Trash2 size={12} />
                                                        </button>
                                                      </div>
                                                    </li>
                                                  ))
                                                )}
                                              </ul>
                                            )}
                                          </div>
                                        );
                                      })
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Personal Commitments (Identity Principles for this Pillar) */}
          <div className="mt-6 rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFF2F6] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#17212B] flex items-center gap-2">
                  <Compass size={14} style={{ color: selectedPillar.colorHex }} />
                  <span>Personal Commitments · {selectedPillar.name}</span>
                </h3>
                <p className="text-xs text-[#647281] mt-0.5">
                  How you want to show up every day—identity principles separate from finishable
                  goals.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#6B7785]">
                {pillarCommitments.length}
              </span>
            </div>

            {pillarCommitments.length > 0 && (
              <ul className="divide-y divide-[#F1F4F8]">
                {pillarCommitments.map((c) => {
                  const honoredToday = c.honoredDates.includes(todayKey);
                  return (
                    <li
                      key={c.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#FAFBFD]"
                    >
                      <button
                        type="button"
                        onClick={() => toggleCommitmentHonored(c.id, todayKey)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            honoredToday
                              ? 'border-transparent text-white'
                              : 'border-[#BCC5D0] bg-white'
                          }`}
                          style={
                            honoredToday ? { backgroundColor: selectedPillar.colorHex } : undefined
                          }
                        >
                          {honoredToday && <Check size={11} strokeWidth={2.75} />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm text-[#17212B] leading-snug">{c.title}</p>
                          <p className="text-[11px] text-[#73808E] mt-0.5">
                            {honoredToday ? 'Honored today' : 'Tap to mark honored today'}
                            {c.honoredDates.length > 0 && (
                              <span className="font-mono tabular-nums">
                                {' '}
                                · {c.honoredDates.length} day{c.honoredDates.length === 1 ? '' : 's'}
                              </span>
                            )}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCommitment(c.id)}
                        aria-label={`Remove commitment ${c.title}`}
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#B4434E] hover:bg-[#FBF1F2]"
                      >
                        <Trash2 size={13} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <form
              onSubmit={handleAddCommitment}
              className="px-5 py-3 bg-[#FAFBFD] border-t border-[#EFF2F6] flex items-center gap-2"
            >
              <input
                type="text"
                value={newCommitmentTitle}
                onChange={(e) => setNewCommitmentTitle(e.target.value)}
                placeholder={`Add a personal commitment for ${selectedPillar.name}…`}
                className="flex-1 min-h-[38px] rounded-xl border border-[#DCE2EA] bg-white px-3 py-1.5 text-xs text-[#17212B] placeholder:text-[#94A0AD] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30"
              />
              <button
                type="submit"
                disabled={!newCommitmentTitle.trim()}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] disabled:opacity-40 whitespace-nowrap"
              >
                Add
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
};
