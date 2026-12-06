import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarClock,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Compass,
  Leaf,
  Mic,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
  Star,
  Sunrise,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  DailyGoal,
  EnergyRequirement,
  ReflectionMood,
  ResolvedDailyLineage,
  TodaySectionMode,
  VoiceTriageItem,
} from '../types/goals';
import { getEnergyLabel, useGoalStore } from '../store/useGoalStore';
import {
  addDays,
  doesRecurringEventMatchDate,
  formatLongDate,
  formatShortDate,
  formatTime12h,
  getRecurrenceLabel,
  getTodayKey,
  getWeekDays,
} from '../utils/dates';
import { FocusSessionTarget } from './FocusTimerModal';
import { LineageBreadcrumb } from './LineageBreadcrumb';
import { PillarIcon } from './PillarIcon';

interface TodayViewProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onOpenNewDaily: (presetWeeklyId?: string) => void;
  onEditDaily: (daily: DailyGoal) => void;
  onStartFocus: (target: FocusSessionTarget) => void;
  onOpenVoiceCapture: (triageItem?: VoiceTriageItem) => void;
  onOpenOnboarding: () => void;
  onInspectInCompass: (pillarId: string, weeklyId?: string) => void;
  onNavigateTasks: () => void;
  onNavigateCalendar: () => void;
  onNavigateReview: () => void;
}

const REFLECTION_MOODS: Array<{ value: ReflectionMood; label: string }> = [
  { value: 'energized', label: 'Energized' },
  { value: 'steady', label: 'Steady' },
  { value: 'grateful', label: 'Grateful' },
  { value: 'tired', label: 'Tired' },
];

export const TodayView: React.FC<TodayViewProps> = ({
  selectedDate,
  onSelectDate,
  onOpenNewDaily,
  onEditDaily,
  onStartFocus,
  onOpenVoiceCapture,
  onOpenOnboarding,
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
    addDailyGoal,
    toggleDailyGoalCompletion,
    toggleDailyGoalTopPriority,
    rescheduleDailyGoal,
    deleteDailyGoal,
    updateDailyGoal,
    saveDailyIntention,
    toggleCommitmentHonored,
    saveReflection,
    deleteReflection,
    dismissVoiceTriageItem,
  } = useGoalStore();

  const [sectionMode, setSectionMode] = useState<TodaySectionMode>('flat');
  const existingReflection = useMemo(
    () => data.reflections.find((r) => r.date === selectedDate) || null,
    [data.reflections, selectedDate]
  );
  const [reflectionNote, setReflectionNote] = useState(existingReflection?.note || '');
  const [reflectionMood, setReflectionMood] = useState<ReflectionMood>(
    existingReflection?.mood || 'steady'
  );
  const [reflectionSavedFeedback, setReflectionSavedFeedback] = useState(false);

  // Collapsible drawers keep Today calm and compact on iPhone without hiding anything
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [commitmentsOpen, setCommitmentsOpen] = useState(false);
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const [sampleBannerDismissed, setSampleBannerDismissed] = useState(false);

  // Morning intention (one calm sentence for the selected date)
  const storedIntention = data.dailyIntentions[selectedDate] || '';
  const [intentionDraft, setIntentionDraft] = useState(storedIntention);
  const [top3Notice, setTop3Notice] = useState<string | null>(null);

  // Tomorrow quick-planning inside Daily Reflection
  const [tomorrowPlanOpen, setTomorrowPlanOpen] = useState(false);
  const [tomorrowGoalTitle, setTomorrowGoalTitle] = useState('');
  const [tomorrowWeeklyId, setTomorrowWeeklyId] = useState(
    () => data.weeklyGoals.find((w) => w.status === 'active')?.id || data.weeklyGoals[0]?.id || ''
  );

  useEffect(() => {
    setReflectionNote(existingReflection?.note || '');
    setReflectionMood(existingReflection?.mood || 'steady');
    setReflectionSavedFeedback(false);
  }, [existingReflection, selectedDate]);

  useEffect(() => {
    setIntentionDraft(storedIntention);
  }, [storedIntention, selectedDate]);

  useEffect(() => {
    if (!tomorrowWeeklyId && data.weeklyGoals.length > 0) {
      setTomorrowWeeklyId(
        data.weeklyGoals.find((w) => w.status === 'active')?.id || data.weeklyGoals[0].id
      );
    }
  }, [tomorrowWeeklyId, data.weeklyGoals]);

  const [showPausedInLowEnergy, setShowPausedInLowEnergy] = useState(false);

  const todayKey = getTodayKey();
  const tomorrowKey = addDays(selectedDate, 1);
  const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate]);
  const pillarMap = useMemo(
    () => new Map(data.pillars.map((p) => [p.id, p])),
    [data.pillars]
  );

  // Detect default sample seed data so users who tapped "Explore sample data" can start Guided Setup in 1 tap
  const isExploringSampleData = useMemo(
    () => data.pillars.some((p) => p.id === 'pillar-spirituality' || p.id === 'pillar-health'),
    [data.pillars]
  );

  // All daily goals for the selected date with resolved hierarchy lineage (Top 3 sorted first)
  const resolvedGoalsForDate = useMemo(() => {
    return data.dailyGoals
      .filter((d) => d.scheduledDate === selectedDate)
      .map((d) => resolveDailyLineage(d))
      .filter((item): item is ResolvedDailyLineage => item !== null)
      .sort((a, b) => {
        if (a.daily.isCompleted !== b.daily.isCompleted) {
          return a.daily.isCompleted ? 1 : -1;
        }
        if (Boolean(a.daily.isTopPriority) !== Boolean(b.daily.isTopPriority)) {
          return a.daily.isTopPriority ? -1 : 1;
        }
        const energyOrder: Record<EnergyRequirement, number> = { low: 0, medium: 1, high: 2 };
        return energyOrder[a.daily.energyLevel] - energyOrder[b.daily.energyLevel];
      });
  }, [data.dailyGoals, selectedDate, resolveDailyLineage]);

  const top3GoalsForDate = useMemo(
    () => resolvedGoalsForDate.filter((r) => r.daily.isTopPriority),
    [resolvedGoalsForDate]
  );

  const tomorrowGoals = useMemo(
    () =>
      data.dailyGoals
        .filter((d) => d.scheduledDate === tomorrowKey)
        .map((d) => resolveDailyLineage(d))
        .filter((item): item is ResolvedDailyLineage => item !== null),
    [data.dailyGoals, tomorrowKey, resolveDailyLineage]
  );

  // Low-Energy Mode goal filtering
  const { visibleGoals, pausedGoals, usingMinimumViableFallback } = useMemo(() => {
    if (!lowEnergyMode) {
      return {
        visibleGoals: resolvedGoalsForDate,
        pausedGoals: [] as ResolvedDailyLineage[],
        usingMinimumViableFallback: false,
      };
    }

    const lowOrPinned = resolvedGoalsForDate.filter(
      (r) => r.daily.energyLevel === 'low' || r.daily.isTopPriority
    );
    if (lowOrPinned.length > 0) {
      const keepIds = new Set(lowOrPinned.map((r) => r.daily.id));
      return {
        visibleGoals: lowOrPinned,
        pausedGoals: resolvedGoalsForDate.filter((r) => !keepIds.has(r.daily.id)),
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

  // Compact jump counts for Tasks & Calendar (no duplicate cards on Today)
  const openTodosTodayCount = useMemo(
    () => data.todos.filter((t) => !t.isCompleted && t.dueDate === selectedDate).length,
    [data.todos, selectedDate]
  );

  const calendarSummaryForDate = useMemo(() => {
    const timed: Array<{ time: string; title: string }> = [];
    for (const ev of data.events) {
      if (doesRecurringEventMatchDate(ev.date, ev.recurrence, selectedDate)) {
        timed.push({ time: ev.startTime, title: ev.title });
      }
    }
    for (const g of visibleGoals) {
      if (g.daily.scheduledTime && !g.daily.isCompleted) {
        timed.push({ time: g.daily.scheduledTime, title: g.daily.title });
      }
    }
    for (const t of data.todos) {
      if (!t.isCompleted && t.dueDate === selectedDate && t.scheduledTime) {
        timed.push({ time: t.scheduledTime, title: t.title });
      }
    }
    timed.sort((a, b) => a.time.localeCompare(b.time));
    return {
      count: timed.length,
      next: timed[0] || null,
    };
  }, [data.events, data.todos, selectedDate, visibleGoals]);

  // Optional Weekly / Pillar sectioned grouping when user switches away from flat List view
  const groupedSections = useMemo(() => {
    if (sectionMode === 'flat') return [];

    if (sectionMode === 'weekly') {
      const grouped = new Map<
        string,
        {
          id: string;
          title: string;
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

  const completedGoalsCount = visibleGoals.filter((i) => i.daily.isCompleted).length;
  const totalGoalsCount = visibleGoals.length;
  const goalsProgressPercent =
    totalGoalsCount > 0 ? Math.round((completedGoalsCount / totalGoalsCount) * 100) : 0;

  const honoredCommitmentsCount = useMemo(
    () => data.commitments.filter((c) => c.honoredDates.includes(selectedDate)).length,
    [data.commitments, selectedDate]
  );

  const unfinishedEarlierCount = useMemo(() => {
    return data.dailyGoals.filter((d) => !d.isCompleted && d.scheduledDate < todayKey).length;
  }, [data.dailyGoals, todayKey]);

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
    const isExpanded = expandedGoalId === daily.id;

    return (
      <li
        key={daily.id}
        className={`py-3 transition-colors duration-150 ${
          daily.isCompleted ? 'opacity-70' : ''
        }`}
      >
        <div className="flex items-start gap-2.5">
          {/* Circular Goal Checkbox */}
          <button
            type="button"
            role="checkbox"
            aria-checked={daily.isCompleted}
            aria-label={`Mark goal "${daily.title}" as ${daily.isCompleted ? 'incomplete' : 'complete'}`}
            onClick={() => toggleDailyGoalCompletion(daily.id)}
            className="min-w-[40px] min-h-[40px] -ml-2 -mt-1 flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5E7A]/40 shrink-0 group"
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

          {/* Tap title area to reveal Edit / Tomorrow / Delete / Compass actions */}
          <button
            type="button"
            onClick={() => setExpandedGoalId(isExpanded ? null : daily.id)}
            className="flex-1 min-w-0 text-left pt-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5E7A]/30 rounded-lg"
          >
            <p
              className={`text-[15px] leading-snug font-medium break-words ${
                daily.isCompleted ? 'line-through text-[#8995A3]' : 'text-[#17212B]'
              }`}
            >
              {daily.title}
            </p>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#647281]">
              {compactLineage && (
                <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: pillar.colorHex }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[#45515E] truncate">{pillar.name}</span>
                </span>
              )}
              {daily.scheduledTime && (
                <span className="font-mono tabular-nums text-[#4E5C6B]">
                  {formatTime12h(daily.scheduledTime)}
                </span>
              )}
              <span>{getEnergyLabel(daily.energyLevel)}</span>
              {daily.recurrence && daily.recurrence !== 'none' && (
                <span className="inline-flex items-center gap-1 text-[#5B6775]">
                  <Repeat size={11} />
                  <span>{getRecurrenceLabel(daily.recurrence)}</span>
                </span>
              )}
            </div>
          </button>

          {/* Only 2 primary quick actions on the row (zero crowding on iPhone) */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const res = toggleDailyGoalTopPriority(daily.id);
                if (res.limitReached) {
                  setTop3Notice('Daily Top 3 is full—unstar one first to swap.');
                  window.setTimeout(() => setTop3Notice(null), 3500);
                } else {
                  setTop3Notice(null);
                }
              }}
              aria-label={
                daily.isTopPriority
                  ? `Remove "${daily.title}" from Daily Top 3`
                  : `Pin "${daily.title}" to Daily Top 3`
              }
              title={daily.isTopPriority ? 'Pinned in Daily Top 3' : 'Pin to Daily Top 3'}
              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition-colors ${
                daily.isTopPriority
                  ? 'text-[#B47A2C] bg-[#FBF5EA]'
                  : 'text-[#94A0AD] hover:text-[#B47A2C] hover:bg-[#FBF5EA]'
              }`}
            >
              <Star size={15} fill={daily.isTopPriority ? 'currentColor' : 'none'} />
            </button>
            {!daily.isCompleted && (
              <button
                type="button"
                onClick={() =>
                  onStartFocus({
                    id: daily.id,
                    kind: 'goal',
                    title: daily.title,
                    subtitle: `${pillar.name} · ${entry.weekly.title}`,
                    colorHex: pillar.colorHex,
                    pillarId: pillar.id,
                    defaultMinutes: daily.durationMinutes || 25,
                  })
                }
                aria-label={`Start focus timer for "${daily.title}"`}
                title="Start Calm Focus Timer"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#2E9A74] hover:bg-[#EEF6F2] transition-colors"
              >
                <Timer size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Progressive disclosure drawer when goal row is tapped */}
        {isExpanded && (
          <div className="mt-2.5 ml-8 rounded-xl bg-[#F7F9FB] border border-[#EAEFF4] p-3 space-y-2.5">
            <LineageBreadcrumb
              lineage={entry}
              hideWeekly={sectionMode === 'weekly'}
              hidePillar={sectionMode === 'pillar'}
              onInspectPillar={onInspectInCompass}
            />

            {daily.voiceTranscript && (
              <p className="text-xs text-[#546270] italic bg-white px-2.5 py-1.5 rounded-lg border border-[#ECEFF4]">
                “{daily.voiceTranscript}”
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => cycleEnergyLevel(daily)}
                className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#DCE2EA] text-xs font-medium text-[#354250] hover:bg-[#F1F4F8]"
              >
                Energy: {getEnergyLabel(daily.energyLevel)}
              </button>
              {!daily.isCompleted && (
                <button
                  type="button"
                  onClick={() => {
                    rescheduleDailyGoal(daily.id, addDays(daily.scheduledDate, 1));
                    setExpandedGoalId(null);
                  }}
                  className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#DCE2EA] text-xs font-medium text-[#354250] hover:bg-[#F1F4F8] inline-flex items-center gap-1"
                >
                  <CalendarClock size={12} />
                  <span>Tomorrow</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onEditDaily(daily)}
                className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#DCE2EA] text-xs font-medium text-[#354250] hover:bg-[#F1F4F8] inline-flex items-center gap-1"
              >
                <Pencil size={12} />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteDailyGoal(daily.id);
                  setExpandedGoalId(null);
                }}
                className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#EBCAD0] text-xs font-medium text-[#B4434E] hover:bg-[#FBF1F2] inline-flex items-center gap-1"
              >
                <Trash2 size={12} />
                <span>Delete</span>
              </button>
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 pb-28 lg:pb-12">
      {/* Sample Data Quick-Setup Banner (lets users who clicked "Use sample data" set up their own Compass in 1 tap) */}
      {isExploringSampleData && !sampleBannerDismissed && (
        <div className="mb-4 rounded-xl bg-[#EEF4F8] border border-[#D4E2EC] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="flex items-center gap-2 text-left text-xs text-[#23455C] min-w-0 flex-1"
          >
            <Sparkles size={14} className="text-[#2F5E7A] shrink-0" />
            <span className="truncate">
              Exploring sample data ·{' '}
              <strong className="font-semibold underline underline-offset-2">
                Set up my Compass
              </strong>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSampleBannerDismissed(true)}
            aria-label="Dismiss sample data notice"
            className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-[#5B7285] hover:text-[#17212B] shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Compact Top Header */}
      <div className="flex items-end justify-between gap-3 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <p className="text-xs sm:text-sm text-[#647281] truncate">
              {formatLongDate(selectedDate)}
            </p>
            {selectedDate !== todayKey && (
              <button
                type="button"
                onClick={() => onSelectDate(todayKey)}
                className="text-xs font-medium text-[#2F5E7A] hover:underline shrink-0"
              >
                Today
              </button>
            )}
          </div>
          <h1 className="text-xl sm:text-[30px] font-bold tracking-tight text-[#17212B] leading-tight">
            {selectedDate === todayKey
              ? 'Make today count.'
              : `Focus for ${formatShortDate(selectedDate)}.`}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onOpenNewDaily()}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#18222F] text-white text-xs sm:text-sm font-medium hover:bg-[#243245] active:scale-[0.98] transition-all duration-150 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus size={15} />
          <span>Add Goal</span>
        </button>
      </div>

      {/* Zero-Scroll 7-Column Week Strip (fits cleanly inside iPhone 16 Pro width) */}
      <div
        className="grid grid-cols-7 gap-1 sm:gap-1.5 pb-4"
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
              className={`min-w-0 min-h-[52px] px-1 py-1.5 rounded-xl flex flex-col items-center justify-center transition-all duration-150 ${
                isSelected
                  ? 'bg-[#18222F] text-white'
                  : 'bg-white border border-[#E6E9ED] text-[#354250] hover:border-[#C9D1DB]'
              }`}
            >
              <span
                className={`text-[10px] sm:text-[11px] font-medium ${
                  isSelected ? 'text-[#B9C5D3]' : 'text-[#6D7A88]'
                }`}
              >
                {day.shortDay}
              </span>
              <span className="text-xs sm:text-sm font-semibold font-mono tabular-nums">
                {day.dayNumber}
              </span>
              <span
                className={`text-[9px] sm:text-[10px] font-mono tabular-nums ${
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
      </div>

      {/* Main Responsive Workspace (Today owns Daily Goals, Intention, Commitments & Reflection—zero tab duplication) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-7 items-start">
        {/* Primary Column: Low-Energy Mode + Morning Intention + Today's Goals */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-2xl bg-white border border-[#E4E8EE] px-4 sm:px-6 py-4 sm:py-5 space-y-4">
            {/* Compact Low-Energy Mode Switch */}
            <div
              className={`rounded-xl px-3.5 py-2.5 transition-colors duration-200 flex items-center justify-between gap-3 ${
                lowEnergyMode
                  ? 'bg-[#EAF4F0] border border-[#C6E1D5]'
                  : 'bg-[#F7F9FB] border border-[#ECEFF4]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Leaf
                  size={18}
                  className={lowEnergyMode ? 'text-[#227D5D] shrink-0' : 'text-[#2E9A74] shrink-0'}
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-[#17212B]">Low-Energy Mode</p>
                  <p className="text-[11px] sm:text-xs text-[#5B6775] truncate">
                    {lowEnergyMode
                      ? usingMinimumViableFallback
                        ? `Showing ${visibleGoals.length} gentle step${visibleGoals.length === 1 ? '' : 's'}`
                        : `${pausedGoals.length} higher-effort paused gently`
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
                className="min-w-[48px] min-h-[38px] flex items-center justify-end shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E9A74]/40 rounded-xl"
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

            {/* Morning Intention */}
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FAFBFD] border border-[#EAEFF4]">
              <Sunrise size={15} className="text-[#7C5891] shrink-0" />
              <label htmlFor="morning-intention-input" className="sr-only">
                Morning intention
              </label>
              <input
                id="morning-intention-input"
                type="text"
                value={intentionDraft}
                onChange={(e) => setIntentionDraft(e.target.value)}
                onBlur={() => saveDailyIntention(selectedDate, intentionDraft)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                placeholder="Morning intention: What matters most today?"
                className="w-full min-w-0 bg-transparent text-sm text-[#17212B] placeholder:text-[#8A96A4] focus:outline-none"
              />
            </div>

            {/* TODAY'S GOALS */}
            <section aria-labelledby="today-goals-heading">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 id="today-goals-heading" className="text-base font-semibold text-[#17212B]">
                    Today&apos;s goals
                  </h2>
                  {top3GoalsForDate.length > 0 && (
                    <span className="text-xs font-mono tabular-nums text-[#9B6B27] inline-flex items-center gap-1 shrink-0">
                      <Star size={12} fill="currentColor" />
                      <span>{top3GoalsForDate.length}/3</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-xs font-mono tabular-nums text-[#647281]">
                    {completedGoalsCount}/{totalGoalsCount}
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

              {/* Clean Progress Bar */}
              <div className="w-full h-1.5 bg-[#EEF2F5] rounded-full mt-2.5 mb-1.5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#2E9A74] transition-all duration-300"
                  style={{ width: `${goalsProgressPercent}%` }}
                />
              </div>

              {top3Notice && (
                <p className="text-xs text-[#9B6B27] bg-[#FBF5EA] px-3 py-1.5 rounded-lg mb-2">
                  {top3Notice}
                </p>
              )}

              {visibleGoals.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-sm font-medium text-[#17212B]">
                    {lowEnergyMode && pausedGoals.length > 0
                      ? 'Low-energy goals are clear for today'
                      : 'No aligned goals scheduled for this day'}
                  </p>
                  <p className="text-xs text-[#647281] mt-1">
                    Tap Add Goal to connect a small step to your Life Compass.
                  </p>
                </div>
              ) : sectionMode === 'flat' ? (
                <ul className="divide-y divide-[#F2F5F8]">
                  {visibleGoals.map((entry) => renderGoalRow(entry, true))}
                </ul>
              ) : (
                <div className="mt-3 space-y-4">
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
                <div className="mt-2.5 pt-2.5 border-t border-[#F0F3F7]">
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
                          className="flex items-center justify-between gap-3 py-1 text-xs text-[#5B6775]"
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
                            Pull in
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Slim 2-Tile Jump Strip to Tasks & Calendar (replaces duplicated full sections) */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onNavigateTasks}
              className="min-w-0 rounded-2xl bg-white border border-[#E4E8EE] px-3.5 py-3 text-left hover:border-[#CBD4DF] transition-colors flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#17212B] flex items-center gap-1.5">
                  <CheckSquare size={14} className="text-[#2F5E7A] shrink-0" />
                  <span>Tasks</span>
                </p>
                <p className="text-[11px] text-[#647281] truncate mt-0.5">
                  {openTodosTodayCount > 0
                    ? `${openTodosTodayCount} due today`
                    : 'Clear for today'}
                </p>
              </div>
              <ChevronRight size={15} className="text-[#94A0AD] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onNavigateCalendar}
              className="min-w-0 rounded-2xl bg-white border border-[#E4E8EE] px-3.5 py-3 text-left hover:border-[#CBD4DF] transition-colors flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#17212B] flex items-center gap-1.5">
                  <Calendar size={14} className="text-[#2E9A74] shrink-0" />
                  <span>Schedule</span>
                </p>
                <p className="text-[11px] text-[#647281] truncate mt-0.5">
                  {calendarSummaryForDate.next
                    ? `${formatTime12h(calendarSummaryForDate.next.time)} · ${calendarSummaryForDate.next.title}`
                    : 'Open day'}
                </p>
              </div>
              <ChevronRight size={15} className="text-[#94A0AD] shrink-0" />
            </button>
          </div>
        </div>

        {/* Right / Secondary Column: Voice Triage + Collapsible Commitments & Evening Reflection */}
        <aside className="lg:col-span-4 space-y-3.5">
          {/* Voice Triage Tray (only shown when unfiled notes exist) */}
          {data.voiceTriage.length > 0 && (
            <section
              aria-label="Voice Capture Triage Tray"
              className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-[#EFF2F6] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Mic size={14} className="text-[#2F5E7A] shrink-0" />
                  <h2 className="text-sm font-semibold text-[#17212B] truncate">Voice Triage</h2>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#6B7785] shrink-0">
                  {data.voiceTriage.length} awaiting
                </span>
              </div>

              <ul className="divide-y divide-[#F0F3F7]">
                {data.voiceTriage.map((item) => (
                  <li key={item.id} className="px-4 py-3">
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

          {/* Personal Commitments (Collapsible drawer on mobile; clean compact card) */}
          {data.commitments.length > 0 && (
            <section
              aria-label="Personal Commitments"
              className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setCommitmentsOpen((v) => !v)}
                aria-expanded={commitmentsOpen}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-[#FAFBFD] transition-colors"
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-[#17212B] min-w-0">
                  <Compass size={15} className="text-[#7C5891] shrink-0" />
                  <span className="truncate">Personal Commitments</span>
                </span>
                <span className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#6B7785] shrink-0">
                  <span>
                    {honoredCommitmentsCount}/{data.commitments.length}
                  </span>
                  <ChevronDown
                    size={15}
                    className={`transition-transform duration-150 ${
                      commitmentsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {commitmentsOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-[#F0F3F7]">
                  <p className="text-[11px] text-[#73808E] mb-3">
                    How you choose to show up · tap to mark honored
                  </p>
                  <ul className="space-y-2.5">
                    {data.commitments.map((c) => {
                      const pillar = pillarMap.get(c.pillarId);
                      const honored = c.honoredDates.includes(selectedDate);
                      const accent = pillar?.colorHex || '#7C5891';
                      return (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => toggleCommitmentHonored(c.id, selectedDate)}
                            className="w-full text-left flex items-start gap-2.5 py-1"
                          >
                            <span
                              className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                honored
                                  ? 'border-transparent text-white'
                                  : 'border-[#BCC5D0] bg-white'
                              }`}
                              style={honored ? { backgroundColor: accent } : undefined}
                            >
                              {honored && <Check size={10} strokeWidth={2.75} />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-xs leading-snug ${
                                  honored ? 'text-[#5B6775]' : 'text-[#1F2B38] font-medium'
                                }`}
                              >
                                {c.title}
                              </p>
                              {pillar && (
                                <p className="text-[11px] mt-0.5" style={{ color: accent }}>
                                  {pillar.name}
                                </p>
                              )}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Daily Evening Reflection & Tomorrow Planning (Collapsible drawer) */}
          <section
            aria-labelledby="daily-reflection-heading"
            className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setReflectionOpen((v) => !v)}
              aria-expanded={reflectionOpen}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-[#FAFBFD] transition-colors"
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-[#17212B] min-w-0">
                <BookOpen size={15} className="text-[#5B6775] shrink-0" />
                <span id="daily-reflection-heading" className="truncate">
                  Daily reflection
                </span>
              </span>
              <span className="flex items-center gap-1.5 text-xs text-[#6B7785] shrink-0">
                <span>
                  {reflectionSavedFeedback
                    ? 'Saved'
                    : existingReflection
                      ? 'Logged'
                      : 'Evening check-in'}
                </span>
                <ChevronDown
                  size={15}
                  className={`transition-transform duration-150 ${
                    reflectionOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>

            {reflectionOpen && (
              <div className="px-4 pb-4 pt-3 border-t border-[#F0F3F7] space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!reflectionNote.trim()) return;
                    saveReflection(selectedDate, reflectionNote, reflectionMood);
                    setReflectionSavedFeedback(true);
                  }}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#ECEFF3] rounded-xl">
                    {REFLECTION_MOODS.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => {
                          setReflectionMood(m.value);
                          setReflectionSavedFeedback(false);
                        }}
                        className={`min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-lg transition-colors ${
                          reflectionMood === m.value
                            ? 'bg-white text-[#17212B] shadow-2xs'
                            : 'text-[#5B6775] hover:text-[#17212B]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={3}
                    value={reflectionNote}
                    onChange={(e) => {
                      setReflectionNote(e.target.value);
                      setReflectionSavedFeedback(false);
                    }}
                    placeholder="One small win, lesson, or moment of gratitude…"
                    className="w-full rounded-xl border border-[#DCE2EA] bg-white px-3 py-2 text-sm text-[#17212B] placeholder:text-[#94A0AD] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/25 focus:border-[#2F5E7A]"
                  />

                  <div className="flex items-center justify-between gap-2">
                    {existingReflection ? (
                      <button
                        type="button"
                        onClick={() => {
                          deleteReflection(selectedDate);
                          setReflectionNote('');
                          setReflectionSavedFeedback(false);
                        }}
                        className="text-xs text-[#73808E] hover:text-[#B4434E]"
                      >
                        Clear
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#7B8794]">Saved locally</span>
                    )}
                    <button
                      type="submit"
                      disabled={!reflectionNote.trim()}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] disabled:opacity-40 transition-colors"
                    >
                      {existingReflection ? 'Update' : 'Save'}
                    </button>
                  </div>
                </form>

                {/* Tomorrow Planning */}
                <div className="pt-3 border-t border-[#EFF2F6]">
                  <button
                    type="button"
                    onClick={() => setTomorrowPlanOpen((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 text-left text-xs font-medium text-[#2F5E7A] hover:text-[#17212B]"
                  >
                    <span>
                      Plan tomorrow ({formatShortDate(tomorrowKey)}) · {tomorrowGoals.length}
                    </span>
                    <ChevronRight
                      size={14}
                      className={`transition-transform ${tomorrowPlanOpen ? 'rotate-90' : ''}`}
                    />
                  </button>

                  {tomorrowPlanOpen && (
                    <div className="mt-2.5 space-y-2.5">
                      {tomorrowGoals.length > 0 && (
                        <ul className="space-y-1.5">
                          {tomorrowGoals.slice(0, 5).map((entry) => (
                            <li
                              key={entry.daily.id}
                              className="flex items-center gap-2 text-xs text-[#2A3745]"
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: entry.pillar.colorHex }}
                              />
                              <span className="truncate flex-1">{entry.daily.title}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {data.weeklyGoals.length > 0 && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!tomorrowGoalTitle.trim() || !tomorrowWeeklyId) return;
                            addDailyGoal({
                              title: tomorrowGoalTitle.trim(),
                              scheduledDate: tomorrowKey,
                              energyLevel: 'medium',
                              weeklyGoalId: tomorrowWeeklyId,
                            });
                            setTomorrowGoalTitle('');
                          }}
                          className="space-y-2"
                        >
                          <input
                            type="text"
                            value={tomorrowGoalTitle}
                            onChange={(e) => setTomorrowGoalTitle(e.target.value)}
                            placeholder="Add one calm step for tomorrow…"
                            className="w-full min-h-[38px] rounded-xl border border-[#DCE2EA] bg-white px-3 py-1.5 text-xs text-[#17212B] placeholder:text-[#94A0AD] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/25"
                          />
                          <div className="flex items-center gap-2">
                            <select
                              aria-label="Weekly focus for tomorrow"
                              value={tomorrowWeeklyId}
                              onChange={(e) => setTomorrowWeeklyId(e.target.value)}
                              className="flex-1 min-w-0 min-h-[36px] rounded-xl border border-[#DCE2EA] bg-white px-2.5 py-1.5 text-xs text-[#354250]"
                            >
                              {data.weeklyGoals.map((w) => (
                                <option key={w.id} value={w.id}>
                                  {w.title}
                                </option>
                              ))}
                            </select>
                            <button
                              type="submit"
                              disabled={!tomorrowGoalTitle.trim()}
                              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] disabled:opacity-40 shrink-0"
                            >
                              Queue
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Gentle Weekly Check-In Nudge (only shown when earlier unfinished goals exist) */}
          {unfinishedEarlierCount > 0 && (
            <button
              type="button"
              onClick={onNavigateReview}
              className="w-full rounded-2xl bg-white border border-[#E4E8EE] px-4 py-3.5 text-left hover:border-[#CBD4DF] transition-colors flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#17212B]">
                  {unfinishedEarlierCount} earlier goal{unfinishedEarlierCount === 1 ? '' : 's'} to
                  review
                </p>
                <p className="text-[11px] text-[#647281] mt-0.5 truncate">
                  Roll forward or release gently in Weekly Check-In
                </p>
              </div>
              <ArrowRight size={15} className="text-[#2F5E7A] shrink-0" />
            </button>
          )}
        </aside>
      </div>
    </div>
  );
};
