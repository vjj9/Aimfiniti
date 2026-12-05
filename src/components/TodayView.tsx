import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Calendar,
  CalendarClock,
  Check,
  ChevronRight,
  Leaf,
  Mic,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  DailyGoal,
  EnergyRequirement,
  ResolvedDailyLineage,
  TodaySectionMode,
  TodoItem,
  VoiceTriageItem,
} from '../types/goals';
import { getEnergyLabel, getPriorityLabel, useGoalStore } from '../store/useGoalStore';
import {
  addDays,
  formatLongDate,
  formatShortDate,
  formatTime12h,
  getTodayKey,
  getWeekDays,
} from '../utils/dates';
import { LineageBreadcrumb } from './LineageBreadcrumb';
import { PillarIcon } from './PillarIcon';

interface TodayViewProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onOpenNewDaily: (presetWeeklyId?: string) => void;
  onEditDaily: (daily: DailyGoal) => void;
  onOpenNewTodo: (presetDate?: string) => void;
  onEditTodo: (todo: TodoItem) => void;
  onOpenVoiceCapture: (triageItem?: VoiceTriageItem) => void;
  onInspectInCompass: (pillarId: string, weeklyId?: string) => void;
  onNavigateTasks: () => void;
  onNavigateCalendar: () => void;
  onNavigateReview: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  selectedDate,
  onSelectDate,
  onOpenNewDaily,
  onEditDaily,
  onOpenNewTodo,
  onEditTodo,
  onOpenVoiceCapture,
  onInspectInCompass,
  onNavigateTasks,
  onNavigateCalendar,
  onNavigateReview,
}) => {
  const {
    data,
    lowEnergyMode,
    toggleLowEnergyMode,
    resolveDailyLineage,
    getWeeklyProgress,
    getPillarBalances,
    toggleDailyGoalCompletion,
    rescheduleDailyGoal,
    deleteDailyGoal,
    updateDailyGoal,
    addTodo,
    toggleTodoCompletion,
    deleteTodo,
    dismissVoiceTriageItem,
  } = useGoalStore();

  const [sectionMode, setSectionMode] = useState<TodaySectionMode>('flat');
  const [showPausedInLowEnergy, setShowPausedInLowEnergy] = useState(false);
  const [showDeferredTodos, setShowDeferredTodos] = useState(false);
  const [expandedTranscriptId, setExpandedTranscriptId] = useState<string | null>(null);
  const [quickTodoOpen, setQuickTodoOpen] = useState(false);
  const [quickTodoTitle, setQuickTodoTitle] = useState('');

  const todayKey = getTodayKey();
  const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate]);
  const listMap = useMemo(
    () => new Map(data.todoLists.map((l) => [l.id, l])),
    [data.todoLists]
  );

  // All daily goals for the selected date with resolved hierarchy lineage
  const resolvedGoalsForDate = useMemo(() => {
    return data.dailyGoals
      .filter((d) => d.scheduledDate === selectedDate)
      .map((d) => resolveDailyLineage(d))
      .filter((item): item is ResolvedDailyLineage => item !== null)
      .sort((a, b) => {
        if (a.daily.isCompleted !== b.daily.isCompleted) {
          return a.daily.isCompleted ? 1 : -1;
        }
        const energyOrder: Record<EnergyRequirement, number> = { low: 0, medium: 1, high: 2 };
        return energyOrder[a.daily.energyLevel] - energyOrder[b.daily.energyLevel];
      });
  }, [data.dailyGoals, selectedDate, resolveDailyLineage]);

  // Low-Energy Mode goal filtering
  const { visibleGoals, pausedGoals, usingMinimumViableFallback } = useMemo(() => {
    if (!lowEnergyMode) {
      return {
        visibleGoals: resolvedGoalsForDate,
        pausedGoals: [] as ResolvedDailyLineage[],
        usingMinimumViableFallback: false,
      };
    }

    const lowTagged = resolvedGoalsForDate.filter((r) => r.daily.energyLevel === 'low');
    if (lowTagged.length > 0) {
      return {
        visibleGoals: lowTagged,
        pausedGoals: resolvedGoalsForDate.filter((r) => r.daily.energyLevel !== 'low'),
        usingMinimumViableFallback: false,
      };
    }

    const mvp = resolvedGoalsForDate.slice(0, 2);
    const mvpIds = new Set(mvp.map((m) => m.daily.id));
    return {
      visibleGoals: mvp,
      pausedGoals: resolvedGoalsForDate.filter((r) => !mvpIds.has(r.daily.id)),
      usingMinimumViableFallback: resolvedGoalsForDate.length > 0,
    };
  }, [resolvedGoalsForDate, lowEnergyMode]);

  // Independent To-Do items due on the selected date (never affect goal roll-ups)
  const todosForDate = useMemo(() => {
    const priorityRank = { high: 0, normal: 1, low: 2 };
    return data.todos
      .filter((t) => t.dueDate === selectedDate)
      .sort((a, b) => {
        if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
        return priorityRank[a.priority] - priorityRank[b.priority];
      });
  }, [data.todos, selectedDate]);

  // In Low-Energy Mode, surface essential (high-priority or already completed) to-dos and gently tuck away lower-priority errands
  const { visibleTodos, deferredTodos } = useMemo(() => {
    if (!lowEnergyMode) {
      return { visibleTodos: todosForDate, deferredTodos: [] as TodoItem[] };
    }
    const essential = todosForDate.filter((t) => t.priority === 'high' || t.isCompleted);
    const deferred = todosForDate.filter((t) => t.priority !== 'high' && !t.isCompleted);
    return { visibleTodos: essential, deferredTodos: deferred };
  }, [todosForDate, lowEnergyMode]);

  // Today's Schedule: unified chronological timeline combining time-scheduled Goals & To-Dos
  const scheduleEntries = useMemo(() => {
    const entries: Array<{
      id: string;
      time: string;
      title: string;
      subtitle: string;
      colorHex: string;
      kind: 'goal' | 'todo';
      isCompleted: boolean;
      hasReminder: boolean;
      goal?: DailyGoal;
      todo?: TodoItem;
    }> = [];

    for (const g of visibleGoals) {
      if (g.daily.scheduledTime) {
        entries.push({
          id: `sch-goal-${g.daily.id}`,
          time: g.daily.scheduledTime,
          title: g.daily.title,
          subtitle: g.pillar.name,
          colorHex: g.pillar.colorHex,
          kind: 'goal',
          isCompleted: g.daily.isCompleted,
          hasReminder: g.daily.reminderMinutesBefore !== undefined,
          goal: g.daily,
        });
      }
    }

    for (const t of visibleTodos) {
      if (t.scheduledTime) {
        const list = listMap.get(t.listId);
        entries.push({
          id: `sch-todo-${t.id}`,
          time: t.scheduledTime,
          title: t.title,
          subtitle: list ? `${list.name} to-do` : 'Personal to-do',
          colorHex: list?.colorHex || '#647281',
          kind: 'todo',
          isCompleted: t.isCompleted,
          hasReminder: t.reminderMinutesBefore !== undefined,
          todo: t,
        });
      }
    }

    return entries.sort((a, b) => a.time.localeCompare(b.time));
  }, [visibleGoals, visibleTodos, listMap]);

  // Optional Weekly / Pillar sectioned grouping when user switches away from flat List view
  const groupedSections = useMemo(() => {
    if (sectionMode === 'flat') return [];

    if (sectionMode === 'weekly') {
      const grouped = new Map<
        string,
        {
          id: string;
          title: string;
          subtitle: string;
          pillarColor: string;
          pillarIcon: ResolvedDailyLineage['pillar']['iconName'];
          pillarId: string;
          weeklyId: string;
          progressText: string;
          items: ResolvedDailyLineage[];
        }
      >();

      for (const entry of visibleGoals) {
        const key = entry.weekly.id;
        if (!grouped.has(key)) {
          const rollup = getWeeklyProgress(entry.weekly.id);
          grouped.set(key, {
            id: key,
            title: entry.weekly.title,
            subtitle: `${entry.pillar.name} · ${entry.monthly.title}`,
            pillarColor: entry.pillar.colorHex,
            pillarIcon: entry.pillar.iconName,
            pillarId: entry.pillar.id,
            weeklyId: entry.weekly.id,
            progressText: `${rollup.completed}/${rollup.total} wk`,
            items: [],
          });
        }
        grouped.get(key)!.items.push(entry);
      }
      return Array.from(grouped.values());
    }

    const grouped = new Map<
      string,
      {
        id: string;
        title: string;
        subtitle: string;
        pillarColor: string;
        pillarIcon: ResolvedDailyLineage['pillar']['iconName'];
        pillarId: string;
        weeklyId?: string;
        progressText: string;
        items: ResolvedDailyLineage[];
      }
    >();

    for (const entry of visibleGoals) {
      const key = entry.pillar.id;
      if (!grouped.has(key)) {
        grouped.set(key, {
          id: key,
          title: entry.pillar.name,
          subtitle: entry.longTerm.title,
          pillarColor: entry.pillar.colorHex,
          pillarIcon: entry.pillar.iconName,
          pillarId: entry.pillar.id,
          progressText: '',
          items: [],
        });
      }
      grouped.get(key)!.items.push(entry);
    }

    return Array.from(grouped.values()).map((sec) => {
      const done = sec.items.filter((i) => i.daily.isCompleted).length;
      return {
        ...sec,
        progressText: `${done}/${sec.items.length}`,
      };
    });
  }, [visibleGoals, sectionMode, getWeeklyProgress]);

  const pillarBalances = useMemo(
    () => getPillarBalances(selectedDate),
    [getPillarBalances, selectedDate]
  );

  const completedGoalsCount = visibleGoals.filter((i) => i.daily.isCompleted).length;
  const totalGoalsCount = visibleGoals.length;
  const goalsProgressPercent =
    totalGoalsCount > 0 ? Math.round((completedGoalsCount / totalGoalsCount) * 100) : 0;

  const unfinishedEarlierCount = useMemo(() => {
    return data.dailyGoals.filter((d) => !d.isCompleted && d.scheduledDate < todayKey).length;
  }, [data.dailyGoals, todayKey]);

  const handleQuickAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTodoTitle.trim()) return;
    addTodo({
      title: quickTodoTitle.trim(),
      dueDate: selectedDate,
      priority: 'normal',
    });
    setQuickTodoTitle('');
    setQuickTodoOpen(false);
  };

  const cycleEnergyLevel = (daily: DailyGoal) => {
    const next: Record<EnergyRequirement, EnergyRequirement> = {
      low: 'medium',
      medium: 'high',
      high: 'low',
    };
    updateDailyGoal(daily.id, { energyLevel: next[daily.energyLevel] });
  };

  const renderGoalRow = (entry: ResolvedDailyLineage, compactLineage: boolean) => {
    const { daily, pillar } = entry;
    const isTranscriptOpen = expandedTranscriptId === daily.id;

    return (
      <li
        key={daily.id}
        className={`py-3.5 transition-colors duration-150 ${
          daily.isCompleted ? 'opacity-75' : ''
        }`}
      >
        <div className="flex items-start gap-3">
          {/* Circular Goal Checkbox (visually distinct from square To-Do checkboxes) */}
          <button
            type="button"
            role="checkbox"
            aria-checked={daily.isCompleted}
            aria-label={`Mark goal "${daily.title}" as ${daily.isCompleted ? 'incomplete' : 'complete'}`}
            onClick={() => toggleDailyGoalCompletion(daily.id)}
            className="min-w-[44px] min-h-[44px] -ml-2.5 -mt-1.5 flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5E7A]/40 shrink-0 group"
          >
            <span
              className={`w-[22px] h-[22px] rounded-full border-2 flex items-center justify-center transition-all duration-150 ${
                daily.isCompleted
                  ? 'border-[#2E9A74] bg-[#2E9A74]/10 text-[#227D5D]'
                  : 'border-[#737F8D] bg-[#64707D]/10 group-hover:border-[#18222F]'
              }`}
            >
              {daily.isCompleted && <Check size={13} strokeWidth={2.75} />}
            </span>
          </button>

          <div className="flex-1 min-w-0 pt-0.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p
                className={`text-[15px] leading-snug font-medium transition-colors ${
                  daily.isCompleted ? 'line-through text-[#8995A3]' : 'text-[#17212B]'
                }`}
              >
                {daily.title}
              </p>

              <div className="flex items-center gap-2 text-xs text-[#6B7785] shrink-0">
                {daily.scheduledTime && (
                  <>
                    <span className="font-mono tabular-nums text-[#4E5C6B]">
                      {formatTime12h(daily.scheduledTime)}
                    </span>
                    <span aria-hidden="true" className="text-[#BCC5D0]">
                      ·
                    </span>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => cycleEnergyLevel(daily)}
                  className="hover:text-[#17212B] transition-colors whitespace-nowrap"
                  title="Tap to cycle energy level"
                >
                  {getEnergyLabel(daily.energyLevel)}
                </button>
                {daily.voiceTranscript && (
                  <>
                    <span aria-hidden="true" className="text-[#BCC5D0]">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedTranscriptId(isTranscriptOpen ? null : daily.id)
                      }
                      className="inline-flex items-center gap-1 text-[#2F5E7A] hover:underline whitespace-nowrap"
                    >
                      <Mic size={11} />
                      <span>Voice</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Clean unboxed Pillar · Long-Term lineage */}
            <div className="mt-1">
              {compactLineage ? (
                <button
                  type="button"
                  onClick={() => onInspectInCompass(pillar.id, entry.weekly.id)}
                  className="text-left text-xs text-[#5B6775] hover:underline underline-offset-2 inline-flex items-center gap-1.5 max-w-full"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: pillar.colorHex }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[#45515E] shrink-0">{pillar.name}</span>
                  <span aria-hidden="true" className="text-[#A4AEBA]">
                    ·
                  </span>
                  <span className="truncate">{entry.longTerm.title}</span>
                </button>
              ) : (
                <LineageBreadcrumb
                  lineage={entry}
                  hideWeekly={sectionMode === 'weekly'}
                  hidePillar={sectionMode === 'pillar'}
                  onInspectPillar={onInspectInCompass}
                />
              )}
            </div>

            {isTranscriptOpen && daily.voiceTranscript && (
              <p className="mt-2 text-xs text-[#546270] italic bg-[#F5F7FA] px-3 py-2 rounded-lg">
                “{daily.voiceTranscript}”
              </p>
            )}
          </div>

          {/* Subtle row actions */}
          <div className="flex items-center gap-0.5 shrink-0 -mr-1">
            {!daily.isCompleted && (
              <button
                type="button"
                onClick={() =>
                  rescheduleDailyGoal(daily.id, addDays(daily.scheduledDate, 1))
                }
                aria-label={`Move "${daily.title}" to tomorrow`}
                title="Move gently to tomorrow"
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#17212B] hover:bg-[#EFF2F6] transition-colors"
              >
                <CalendarClock size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={() => onEditDaily(daily)}
              aria-label={`Edit "${daily.title}"`}
              title="Edit goal & time slot"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#17212B] hover:bg-[#EFF2F6] transition-colors"
            >
              <Pencil size={13} />
            </button>
            <button
              type="button"
              onClick={() => deleteDailyGoal(daily.id)}
              aria-label={`Delete "${daily.title}"`}
              title="Delete goal"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#B4434E] hover:bg-[#FBF1F2] transition-colors"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-28 lg:pb-12">
      {/* Top Header: Date + Make today count. + Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5">
        <div>
          <p className="text-sm text-[#647281] mb-1">{formatLongDate(selectedDate)}</p>
          <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight text-[#17212B] leading-tight">
            {selectedDate === todayKey
              ? 'Make today count.'
              : `Focus for ${formatShortDate(selectedDate)}.`}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onOpenNewDaily()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#243245] active:scale-[0.99] transition-all duration-150 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus size={16} />
            <span>Add Goal</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenVoiceCapture()}
            aria-label="Capture by voice"
            title="Voice Capture"
            className="min-h-[42px] min-w-[42px] rounded-xl border border-[#DCE2EA] bg-white text-[#283544] hover:bg-[#F4F6F9] transition-colors flex items-center justify-center shrink-0"
          >
            <Mic size={17} />
          </button>
        </div>
      </div>

      {/* Horizontal 7-Day Week Scroller */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto pb-4 -mx-1 px-1"
        role="tablist"
        aria-label="Days of the week"
      >
        {weekDays.map((day) => {
          const isSelected = day.dateKey === selectedDate;
          const dayGoals = data.dailyGoals.filter((d) => d.scheduledDate === day.dateKey);
          const dayDone = dayGoals.filter((d) => d.isCompleted).length;

          return (
            <button
              key={day.dateKey}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectDate(day.dateKey)}
              className={`min-w-[52px] min-h-[52px] px-2.5 py-1.5 rounded-xl flex flex-col items-center justify-center transition-all duration-150 shrink-0 ${
                isSelected
                  ? 'bg-[#18222F] text-white'
                  : 'bg-white border border-[#E6E9ED] text-[#354250] hover:border-[#C9D1DB]'
              }`}
            >
              <span
                className={`text-[11px] font-medium ${
                  isSelected ? 'text-[#B9C5D3]' : 'text-[#6D7A88]'
                }`}
              >
                {day.shortDay}
              </span>
              <span className="text-sm font-semibold font-mono tabular-nums">
                {day.dayNumber}
              </span>
              <span
                className={`text-[10px] font-mono tabular-nums ${
                  isSelected
                    ? 'text-[#9FB0C2]'
                    : dayGoals.length > 0 && dayDone === dayGoals.length
                      ? 'text-[#2E9A74]'
                      : 'text-[#8B97A4]'
                }`}
              >
                {dayGoals.length > 0 ? `${dayDone}/${dayGoals.length}` : '—'}
              </span>
            </button>
          );
        })}
        {selectedDate !== todayKey && (
          <button
            type="button"
            onClick={() => onSelectDate(todayKey)}
            className="ml-1 px-3 min-h-[44px] text-xs font-medium text-[#2F5E7A] hover:underline whitespace-nowrap shrink-0"
          >
            Back to Today
          </button>
        )}
      </div>

      {/* Main Responsive 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Primary Unified Today Canvas (Goals + To-Do + Schedule) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Unified Calm Today Card */}
          <div className="rounded-2xl bg-white border border-[#E4E8EE] px-5 sm:px-7 py-5 sm:py-6 space-y-7">
            {/* Prominent Full-Width Low-Energy Mode Row */}
            <div
              className={`rounded-xl px-4 py-3.5 transition-colors duration-200 flex items-center justify-between gap-4 ${
                lowEnergyMode
                  ? 'bg-[#EAF4F0] border border-[#C6E1D5]'
                  : 'bg-[#F7F9FB] border border-[#ECEFF4]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Leaf
                  size={20}
                  className={lowEnergyMode ? 'text-[#227D5D] shrink-0' : 'text-[#2E9A74] shrink-0'}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#17212B]">Low-Energy Mode</p>
                  <p className="text-xs text-[#5B6775] mt-0.5">
                    {lowEnergyMode
                      ? usingMinimumViableFallback
                        ? `Small steps still count · showing ${visibleGoals.length} gentle focus item${visibleGoals.length === 1 ? '' : 's'}.`
                        : `Small steps still count · ${pausedGoals.length} higher-effort goal${pausedGoals.length === 1 ? '' : 's'} paused without penalty.`
                      : 'Small steps still count.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={lowEnergyMode}
                aria-label="Toggle Low-Energy Mode"
                onClick={toggleLowEnergyMode}
                className="min-w-[52px] min-h-[44px] flex items-center justify-end shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E9A74]/40 rounded-xl"
              >
                <span
                  className={`inline-flex items-center w-11 h-6 rounded-full p-0.5 transition-colors duration-200 ${
                    lowEnergyMode ? 'bg-[#2E9A74]' : 'bg-[#BAC3CE]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                      lowEnergyMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </div>

            {/* 1. TODAY'S GOALS (Strategic Hierarchy) */}
            <section aria-labelledby="today-goals-heading">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="today-goals-heading" className="text-base font-semibold text-[#17212B]">
                  Today&apos;s goals
                </h2>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono tabular-nums text-[#647281]">
                    {completedGoalsCount} of {totalGoalsCount} completed
                  </span>
                  <div
                    className="hidden sm:inline-flex items-center p-0.5 bg-[#F0F3F6] rounded-lg"
                    role="group"
                    aria-label="Goal list grouping"
                  >
                    {(
                      [
                        { id: 'flat', label: 'List' },
                        { id: 'weekly', label: 'Weekly' },
                        { id: 'pillar', label: 'Pillar' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setSectionMode(mode.id)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                          sectionMode === mode.id
                            ? 'bg-white text-[#17212B] shadow-2xs'
                            : 'text-[#647281] hover:text-[#17212B]'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Clean Mint-Teal Progress Bar */}
              <div className="w-full h-1.5 bg-[#EEF2F5] rounded-full mt-3 mb-2 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#2E9A74] transition-all duration-300"
                  style={{ width: `${goalsProgressPercent}%` }}
                />
              </div>

              {visibleGoals.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-sm font-medium text-[#17212B]">
                    {lowEnergyMode && pausedGoals.length > 0
                      ? 'Low-energy goals are clear for today'
                      : 'No aligned goals scheduled for this day'}
                  </p>
                  <p className="text-xs text-[#647281] mt-1">
                    Every daily goal connects upward to a Weekly Focus and Life Compass Pillar.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenNewDaily()}
                    className="mt-3 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#243245] transition-colors inline-flex items-center gap-1.5"
                  >
                    <Plus size={14} />
                    <span>Add Linked Daily Goal</span>
                  </button>
                </div>
              ) : sectionMode === 'flat' ? (
                <ul className="divide-y divide-[#F2F5F8]">
                  {visibleGoals.map((entry) => renderGoalRow(entry, true))}
                </ul>
              ) : (
                <div className="mt-3 space-y-5">
                  {groupedSections.map((sec) => (
                    <div key={sec.id}>
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#EEF2F6]">
                        <button
                          type="button"
                          onClick={() => onInspectInCompass(sec.pillarId, sec.weeklyId)}
                          className="flex items-center gap-2 text-left min-w-0"
                        >
                          <PillarIcon
                            name={sec.pillarIcon}
                            size={14}
                            color={sec.pillarColor}
                            className="shrink-0"
                          />
                          <span className="text-xs font-semibold text-[#283544] truncate">
                            {sec.title}
                          </span>
                        </button>
                        <span className="text-[11px] font-mono tabular-nums text-[#6B7785] shrink-0">
                          {sec.progressText}
                        </span>
                      </div>
                      <ul className="divide-y divide-[#F2F5F8]">
                        {sec.items.map((entry) => renderGoalRow(entry, false))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {/* Optional peek at paused higher-effort goals during Low-Energy Mode */}
              {lowEnergyMode && pausedGoals.length > 0 && (
                <div className="mt-3 pt-3 border-t border-[#F0F3F7]">
                  <button
                    type="button"
                    onClick={() => setShowPausedInLowEnergy((v) => !v)}
                    className="text-xs font-medium text-[#2F6A54] hover:underline"
                  >
                    {showPausedInLowEnergy
                      ? 'Hide paused higher-effort goals'
                      : `View ${pausedGoals.length} paused higher-effort goal${pausedGoals.length === 1 ? '' : 's'}`}
                  </button>

                  {showPausedInLowEnergy && (
                    <ul className="mt-2 space-y-2">
                      {pausedGoals.map((entry) => (
                        <li
                          key={entry.daily.id}
                          className="flex items-center justify-between gap-3 py-1.5 text-xs text-[#5B6775]"
                        >
                          <span className="truncate">
                            {entry.daily.title} · {entry.pillar.name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateDailyGoal(entry.daily.id, { energyLevel: 'low' })
                            }
                            className="font-medium text-[#2F5E7A] hover:underline whitespace-nowrap shrink-0"
                          >
                            Pull into today
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>

            {/* 2. TO-DO LIST (Independent everyday errands — square checkboxes) */}
            <section
              aria-labelledby="today-todo-heading"
              className="pt-6 border-t border-[#E8ECF1]"
            >
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="flex items-baseline gap-2.5">
                  <h2 id="today-todo-heading" className="text-base font-semibold text-[#17212B]">
                    To-do list
                  </h2>
                  <button
                    type="button"
                    onClick={onNavigateTasks}
                    className="text-xs text-[#647281] hover:text-[#2F5E7A] transition-colors whitespace-nowrap"
                  >
                    All tasks →
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setQuickTodoOpen((v) => !v)}
                  aria-label="Quick add to-do item"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#45515E] hover:text-[#17212B] hover:bg-[#F2F5F8] transition-colors"
                >
                  <Plus size={18} />
                </button>
              </div>

              {quickTodoOpen && (
                <form
                  onSubmit={handleQuickAddTodo}
                  className="mb-3 flex items-center gap-2 pt-1"
                >
                  <input
                    type="text"
                    autoFocus
                    value={quickTodoTitle}
                    onChange={(e) => setQuickTodoTitle(e.target.value)}
                    placeholder="Add a quick errand (e.g., Pick up groceries)…"
                    className="flex-1 min-h-[42px] rounded-xl border border-[#D8DFE8] bg-[#FAFBFD] px-3.5 py-2 text-sm text-[#17212B] placeholder:text-[#94A0AD] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#2F5E7A]/30"
                  />
                  <button
                    type="submit"
                    disabled={!quickTodoTitle.trim()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] disabled:opacity-40 whitespace-nowrap"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickTodoOpen(false);
                      onOpenNewTodo(selectedDate);
                    }}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE2EA] text-xs font-medium text-[#45515E] hover:bg-[#F5F7FA] whitespace-nowrap"
                  >
                    Details
                  </button>
                </form>
              )}

              {visibleTodos.length === 0 ? (
                <div className="py-3 flex items-center justify-between gap-3 text-xs text-[#6B7785]">
                  <span>
                    {lowEnergyMode && deferredTodos.length > 0
                      ? `${deferredTodos.length} lower-priority errand${deferredTodos.length === 1 ? '' : 's'} tucked away in Low-Energy Mode.`
                      : 'No general to-dos due on this day.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickTodoOpen(true)}
                    className="font-medium text-[#2F5E7A] hover:underline whitespace-nowrap"
                  >
                    + Add to-do
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#F3F5F8]">
                  {visibleTodos.map((todo) => {
                    const list = listMap.get(todo.listId);
                    return (
                      <li
                        key={todo.id}
                        className="py-2.5 flex items-center justify-between gap-3 group"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* Plain Square Checkbox (visually distinct from Goal circles) */}
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={todo.isCompleted}
                            aria-label={`Mark to-do "${todo.title}" as ${todo.isCompleted ? 'incomplete' : 'complete'}`}
                            onClick={() => toggleTodoCompletion(todo.id)}
                            className="min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center rounded-lg shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5E7A]/40"
                          >
                            <span
                              className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center transition-colors ${
                                todo.isCompleted
                                  ? 'bg-[#18222F] border-[#18222F] text-white'
                                  : 'border-[#8A96A4] bg-white hover:border-[#18222F]'
                              }`}
                            >
                              {todo.isCompleted && <Check size={12} strokeWidth={2.75} />}
                            </span>
                          </button>

                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-[15px] leading-snug ${
                                todo.isCompleted
                                  ? 'line-through text-[#8D99A6]'
                                  : 'text-[#17212B]'
                              }`}
                            >
                              {todo.title}
                            </p>
                            <p className="text-xs text-[#73808E] mt-0.5 truncate">
                              {list?.name || 'Personal'}
                              {todo.scheduledTime && (
                                <>
                                  <span aria-hidden="true" className="mx-1.5 text-[#BCC5D0]">
                                    ·
                                  </span>
                                  <span className="font-mono tabular-nums">
                                    {formatTime12h(todo.scheduledTime)}
                                  </span>
                                </>
                              )}
                              {todo.priority === 'high' && (
                                <>
                                  <span aria-hidden="true" className="mx-1.5 text-[#BCC5D0]">
                                    ·
                                  </span>
                                  <span className="text-[#A65338] font-medium">
                                    {getPriorityLabel(todo.priority)}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditTodo(todo)}
                            aria-label={`Edit "${todo.title}"`}
                            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#17212B] hover:bg-[#EFF2F6]"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTodo(todo.id)}
                            aria-label={`Delete "${todo.title}"`}
                            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#B4434E] hover:bg-[#FBF1F2]"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {lowEnergyMode && deferredTodos.length > 0 && (
                <div className="mt-2 pt-2 border-t border-[#F2F5F8]">
                  <button
                    type="button"
                    onClick={() => setShowDeferredTodos((v) => !v)}
                    className="text-xs text-[#647281] hover:text-[#17212B] hover:underline"
                  >
                    {showDeferredTodos
                      ? 'Hide deferred errands'
                      : `Show ${deferredTodos.length} deferred errand${deferredTodos.length === 1 ? '' : 's'}`}
                  </button>
                  {showDeferredTodos && (
                    <ul className="mt-2 space-y-1.5">
                      {deferredTodos.map((t) => (
                        <li
                          key={t.id}
                          className="flex items-center justify-between gap-2 text-xs text-[#647281] py-1"
                        >
                          <span className="truncate">{t.title}</span>
                          <button
                            type="button"
                            onClick={() => toggleTodoCompletion(t.id)}
                            className="text-[#2F5E7A] hover:underline whitespace-nowrap"
                          >
                            Mark done
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>

            {/* 3. TODAY'S SCHEDULE (Unified chronological timeline) */}
            <section
              aria-labelledby="today-schedule-heading"
              className="pt-6 border-t border-[#E8ECF1]"
            >
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2
                  id="today-schedule-heading"
                  className="text-base font-semibold text-[#17212B]"
                >
                  Today&apos;s schedule
                </h2>
                <button
                  type="button"
                  onClick={onNavigateCalendar}
                  className="text-xs font-medium text-[#2F5E7A] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Calendar size={13} />
                  <span>Full calendar</span>
                </button>
              </div>

              {scheduleEntries.length === 0 ? (
                <div className="py-4 text-xs text-[#6B7785] flex flex-wrap items-center justify-between gap-2">
                  <span>No time slots set for this day yet.</span>
                  <button
                    type="button"
                    onClick={onNavigateCalendar}
                    className="font-medium text-[#2F5E7A] hover:underline"
                  >
                    Schedule a time block →
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#F2F5F8]">
                  {scheduleEntries.map((item) => (
                    <li
                      key={item.id}
                      className="py-3 flex items-start gap-4 hover:bg-[#FAFBFD] -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <span className="w-20 shrink-0 text-xs font-mono tabular-nums text-[#5B6775] pt-0.5">
                        {formatTime12h(item.time)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (item.goal) onEditDaily(item.goal);
                          else if (item.todo) onEditTodo(item.todo);
                        }}
                        className="flex-1 min-w-0 text-left"
                      >
                        <p
                          className={`text-sm font-semibold leading-snug ${
                            item.isCompleted
                              ? 'line-through text-[#8D99A6]'
                              : 'text-[#17212B]'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-xs text-[#647281] mt-0.5 inline-flex items-center gap-1.5">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.colorHex }}
                            aria-hidden="true"
                          />
                          <span>{item.subtitle}</span>
                          {item.hasReminder && (
                            <>
                              <span aria-hidden="true" className="text-[#BCC5D0]">
                                ·
                              </span>
                              <Bell size={11} className="text-[#5B6775]" />
                            </>
                          )}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        {/* Right Contextual Rail: Voice Triage + Compass Pulse + Check-In Nudge */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Voice Triage Tray */}
          {data.voiceTriage.length > 0 && (
            <section
              aria-label="Voice Capture Triage Tray"
              className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-[#EFF2F6] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Mic size={14} className="text-[#2F5E7A] shrink-0" />
                  <h2 className="text-sm font-semibold text-[#17212B] truncate">
                    Voice Triage
                  </h2>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#6B7785] shrink-0">
                  {data.voiceTriage.length} awaiting
                </span>
              </div>

              <ul className="divide-y divide-[#F0F3F7]">
                {data.voiceTriage.map((item) => (
                  <li key={item.id} className="px-5 py-3.5">
                    <p className="text-sm text-[#17212B] leading-snug">“{item.transcript}”</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenVoiceCapture(item)}
                        className="text-xs font-medium text-[#2F5E7A] hover:underline"
                      >
                        Assign to Goal or To-Do →
                      </button>
                      <button
                        type="button"
                        onClick={() => dismissVoiceTriageItem(item.id)}
                        aria-label="Dismiss voice note"
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#8D99A6] hover:text-[#17212B]"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Life Compass Pulse (Strictly tracks strategic goal progress — unaffected by To-Dos) */}
          <div className="rounded-2xl bg-white border border-[#E4E8EE] p-5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h2 className="text-sm font-semibold text-[#17212B]">Life Compass Pulse</h2>
              <button
                type="button"
                onClick={() => onInspectInCompass(pillarBalances[0]?.pillar.id || '')}
                className="text-xs font-medium text-[#2F5E7A] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
              >
                <span>Compass</span>
                <ChevronRight size={14} />
              </button>
            </div>
            <p className="text-[11px] text-[#73808E] mb-4">
              Tracks aligned goals only · independent to-dos stay separate
            </p>

            <ul className="space-y-3.5">
              {pillarBalances.map((summary) => (
                <li key={summary.pillar.id}>
                  <button
                    type="button"
                    onClick={() => onInspectInCompass(summary.pillar.id)}
                    className="w-full text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5E7A]/40 rounded-lg"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#1F2B38] group-hover:text-[#2F5E7A] transition-colors truncate">
                        {summary.pillar.name}
                      </span>
                      <span className="font-mono tabular-nums text-[#677483] shrink-0">
                        {summary.weekCompleted}/{summary.weekTotal} wk
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#EFF2F6] rounded-full mt-1.5 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(summary.weekTotal > 0 ? Math.round(summary.weekRatio * 100) : 0, summary.weekCompleted > 0 ? 8 : 0)}%`,
                          backgroundColor: summary.pillar.colorHex,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-[#73808E] mt-1">{summary.statusNote}</p>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Gentle Weekly Check-In Nudge */}
          {unfinishedEarlierCount > 0 && (
            <div className="rounded-2xl bg-white border border-[#E4E8EE] p-5">
              <p className="text-sm font-semibold text-[#17212B]">
                {unfinishedEarlierCount} earlier goal{unfinishedEarlierCount === 1 ? '' : 's'} ready
                for review
              </p>
              <p className="text-xs text-[#647281] mt-1 leading-relaxed">
                Roll unfinished steps forward or release them gently in your Weekly Check-In.
              </p>
              <button
                type="button"
                onClick={onNavigateReview}
                className="mt-3 min-h-[38px] text-xs font-medium text-[#2F5E7A] hover:underline inline-flex items-center gap-1"
              >
                <span>Open Weekly Check-In</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
