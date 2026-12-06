import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CalendarEvent,
  DailyGoal,
  DailyReflection,
  EnergyRequirement,
  FocusSessionLog,
  GoalOutcome,
  GoalStatus,
  GoalStoreData,
  LifePillar,
  LongTermGoal,
  MonthlyGoal,
  PersonalCommitment,
  PillarBalanceSummary,
  PillarIconName,
  ProgressRollup,
  RecurrenceRule,
  ReflectionMood,
  ResolvedDailyLineage,
  TodoItem,
  TodoList,
  TodoPriority,
  VoiceTriageItem,
  WeeklyGoal,
} from '../types/goals';
import {
  createDefaultCommitments,
  createDefaultDailyIntentions,
  createDefaultEvents,
  createDefaultFocusSessions,
  createDefaultReflections,
  createDefaultTodoLists,
  createDefaultTodos,
  createSeedData,
} from '../data/seedData';
import { GoalStarterTemplate, OnboardingPillarPreset } from '../data/templates';
import {
  addDays,
  daysBetween,
  getMonthStartKey,
  getNextRecurrenceDate,
  getTodayKey,
  getWeekStartKey,
  isDateInWeek,
} from '../utils/dates';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/nativeBridge';

const STORAGE_KEY = 'aimfiniti_local_store_v1';
const LEGACY_STORAGE_KEY = 'wayline_local_store_v1';
const LOW_ENERGY_STORAGE_KEY = 'aimfiniti_low_energy_mode_v1';
const LEGACY_LOW_ENERGY_KEY = 'wayline_low_energy_mode_v1';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadInitialStore(): GoalStoreData {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    // True first visit: start with sample data behind the scenes, onboardingCompleted = false
    if (!raw) return createSeedData(false);
    const parsed = JSON.parse(raw) as Partial<GoalStoreData>;
    if (
      Array.isArray(parsed.pillars) &&
      Array.isArray(parsed.longTermGoals) &&
      Array.isArray(parsed.monthlyGoals) &&
      Array.isArray(parsed.weeklyGoals) &&
      Array.isArray(parsed.dailyGoals)
    ) {
      const today = getTodayKey();
      const todoLists =
        Array.isArray(parsed.todoLists) && parsed.todoLists.length > 0
          ? parsed.todoLists
          : createDefaultTodoLists();
      const todos = Array.isArray(parsed.todos)
        ? parsed.todos
        : createDefaultTodos(today);
      const events = Array.isArray(parsed.events)
        ? parsed.events
        : createDefaultEvents(today);
      const reflections = Array.isArray(parsed.reflections)
        ? parsed.reflections
        : createDefaultReflections(today);
      const commitments = Array.isArray(parsed.commitments)
        ? parsed.commitments
        : createDefaultCommitments(today);
      const dailyIntentions =
        parsed.dailyIntentions && typeof parsed.dailyIntentions === 'object'
          ? parsed.dailyIntentions
          : createDefaultDailyIntentions(today);
      const focusSessions = Array.isArray(parsed.focusSessions)
        ? parsed.focusSessions
        : createDefaultFocusSessions(today);

      return {
        version: 5,
        onboardingCompleted: parsed.onboardingCompleted ?? true,
        pillars: parsed.pillars,
        longTermGoals: parsed.longTermGoals,
        monthlyGoals: parsed.monthlyGoals,
        weeklyGoals: parsed.weeklyGoals,
        dailyGoals: parsed.dailyGoals,
        todoLists,
        todos,
        events,
        reflections,
        commitments,
        dailyIntentions,
        focusSessions,
        voiceTriage: Array.isArray(parsed.voiceTriage) ? parsed.voiceTriage : [],
      };
    }
  } catch {
    // Fall back gracefully to seed data if storage is unavailable or corrupted
  }
  return createSeedData(true);
}

function computeRollup(completed: number, total: number): ProgressRollup {
  const ratio = total > 0 ? completed / total : 0;
  return {
    completed,
    total,
    ratio,
    percent: Math.round(ratio * 100),
  };
}

export interface UndoBannerState {
  label: string;
}

interface GoalStoreContextValue {
  data: GoalStoreData;
  lowEnergyMode: boolean;
  setLowEnergyMode: (enabled: boolean) => void;
  toggleLowEnergyMode: () => void;

  // Delete Undo Safeguard
  undoState: UndoBannerState | null;
  undoLastDelete: () => void;
  dismissUndo: () => void;

  // Lineage resolution & Roll-ups (strictly from DailyGoal -> Weekly -> Monthly -> Long-Term -> Pillar)
  resolveDailyLineage: (daily: DailyGoal) => ResolvedDailyLineage | null;
  resolveWeeklyLineage: (weeklyId: string) => {
    weekly: WeeklyGoal;
    monthly: MonthlyGoal;
    longTerm: LongTermGoal;
    pillar: LifePillar;
  } | null;
  getWeeklyProgress: (weeklyId: string) => ProgressRollup;
  getMonthlyProgress: (monthlyId: string) => ProgressRollup;
  getLongTermProgress: (longTermId: string) => ProgressRollup;
  getPillarBalances: (referenceDateKey?: string) => PillarBalanceSummary[];

  // CRUD: Pillars
  addPillar: (input: { name: string; colorHex: string; iconName: PillarIconName }) => LifePillar;
  updatePillar: (id: string, patch: Partial<Omit<LifePillar, 'id'>>) => void;
  deletePillar: (id: string) => void;

  // CRUD: Long-Term Goals
  addLongTermGoal: (input: {
    title: string;
    targetDate: string;
    pillarId: string;
    outcome?: GoalOutcome;
  }) => LongTermGoal | null;
  updateLongTermGoal: (id: string, patch: Partial<Omit<LongTermGoal, 'id'>>) => void;
  deleteLongTermGoal: (id: string) => void;

  // CRUD: Monthly Goals
  addMonthlyGoal: (input: {
    title: string;
    monthStart: string;
    longTermGoalId: string;
    outcome?: GoalOutcome;
  }) => MonthlyGoal | null;
  updateMonthlyGoal: (id: string, patch: Partial<Omit<MonthlyGoal, 'id'>>) => void;
  deleteMonthlyGoal: (id: string) => void;

  // Measurable Outcome Quick Update
  updateGoalOutcomeValue: (kind: 'longTerm' | 'monthly', id: string, nextValue: number) => void;

  // CRUD: Weekly Goals
  addWeeklyGoal: (input: { title: string; weekStart: string; monthlyGoalId: string }) => WeeklyGoal | null;
  updateWeeklyGoal: (id: string, patch: Partial<Omit<WeeklyGoal, 'id'>>) => void;
  deleteWeeklyGoal: (id: string) => void;

  // CRUD: Daily Goals (strictly enforces weeklyGoalId)
  addDailyGoal: (input: {
    title: string;
    scheduledDate: string;
    scheduledTime?: string;
    durationMinutes?: number;
    reminderMinutesBefore?: number;
    energyLevel: EnergyRequirement;
    recurrence?: RecurrenceRule;
    isTopPriority?: boolean;
    weeklyGoalId: string;
    voiceTranscript?: string;
  }) => DailyGoal | null;
  updateDailyGoal: (id: string, patch: Partial<Omit<DailyGoal, 'id'>>) => void;
  toggleDailyGoalCompletion: (id: string) => void;
  toggleDailyGoalTopPriority: (id: string) => { ok: boolean; limitReached?: boolean };
  rescheduleDailyGoal: (id: string, newDateKey: string, newTime?: string) => void;
  deleteDailyGoal: (id: string) => void;

  // Morning Intention
  saveDailyIntention: (date: string, text: string) => void;

  // Personal Commitments (Identity Principles)
  addCommitment: (input: { pillarId: string; title: string; note?: string }) => PersonalCommitment;
  updateCommitment: (id: string, patch: Partial<Omit<PersonalCommitment, 'id'>>) => void;
  toggleCommitmentHonored: (id: string, date: string) => void;
  deleteCommitment: (id: string) => void;

  // Focus Session History
  logFocusSession: (input: {
    minutes: number;
    targetTitle: string;
    kind: 'goal' | 'todo' | 'event' | 'free';
    pillarId?: string;
  }) => FocusSessionLog | null;

  // Onboarding & Starter Goal Templates
  applyStarterTemplate: (
    template: GoalStarterTemplate,
    options?: { addSuggestedCommitment?: boolean }
  ) => void;
  completeOnboardingWithSetup: (input: {
    selectedPillars: OnboardingPillarPreset[];
    selectedTemplates: GoalStarterTemplate[];
    firstIntention?: string;
  }) => void;
  dismissOnboardingWithSampleData: () => void;

  // CRUD: Independent To-Do Lists & Items (never affect strategic goal roll-ups)
  addTodoList: (input: { name: string; colorHex: string }) => TodoList;
  deleteTodoList: (id: string) => void;
  addTodo: (input: {
    title: string;
    listId?: string;
    dueDate?: string;
    scheduledTime?: string;
    durationMinutes?: number;
    priority?: TodoPriority;
    recurrence?: RecurrenceRule;
    reminderMinutesBefore?: number;
    notes?: string;
    voiceTranscript?: string;
  }) => TodoItem;
  updateTodo: (id: string, patch: Partial<Omit<TodoItem, 'id'>>) => void;
  toggleTodoCompletion: (id: string) => void;
  deleteTodo: (id: string) => void;

  // CRUD: Local Calendar Events (specific date & time)
  addEvent: (input: {
    title: string;
    date: string;
    startTime: string;
    endTime?: string;
    recurrence?: RecurrenceRule;
    location?: string;
    notes?: string;
    colorHex?: string;
    reminderMinutesBefore?: number;
  }) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<Omit<CalendarEvent, 'id'>>) => void;
  deleteEvent: (id: string) => void;

  // Daily Reflections (local-only 2-minute journal)
  saveReflection: (date: string, note: string, mood: ReflectionMood) => DailyReflection;
  deleteReflection: (date: string) => void;

  // Voice Triage Tray
  addVoiceTriageItem: (transcript: string, energyLevel: EnergyRequirement) => VoiceTriageItem;
  assignVoiceTriageItem: (
    triageId: string,
    payload: {
      title: string;
      weeklyGoalId: string;
      scheduledDate: string;
      scheduledTime?: string;
      energyLevel: EnergyRequirement;
    }
  ) => DailyGoal | null;
  assignVoiceTriageAsTodo: (
    triageId: string,
    payload: {
      title: string;
      listId: string;
      dueDate?: string;
      scheduledTime?: string;
      priority: TodoPriority;
    }
  ) => TodoItem;
  dismissVoiceTriageItem: (triageId: string) => void;

  // Local Data Portability
  exportJson: () => string;
  importJson: (jsonString: string) => { ok: boolean; error?: string };
  resetToSampleData: () => void;
}

const GoalStoreContext = createContext<GoalStoreContextValue | null>(null);

export const GoalStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<GoalStoreData>(loadInitialStore);
  const [lowEnergyMode, setLowEnergyModeState] = useState<boolean>(() => {
    try {
      const saved =
        window.localStorage.getItem(LOW_ENERGY_STORAGE_KEY) ??
        window.localStorage.getItem(LEGACY_LOW_ENERGY_KEY);
      return saved === 'true';
    } catch {
      return false;
    }
  });

  // Delete Undo stack (single most-recent snapshot with 6.5s auto-dismiss)
  const [undoState, setUndoState] = useState<UndoBannerState | null>(null);
  const undoSnapshotRef = useRef<GoalStoreData | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const registerUndoSnapshot = useCallback((snapshot: GoalStoreData, label: string) => {
    undoSnapshotRef.current = snapshot;
    setUndoState({ label });
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => {
      undoSnapshotRef.current = null;
      setUndoState(null);
      undoTimerRef.current = null;
    }, 6500);
  }, []);

  const dismissUndo = useCallback(() => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    undoSnapshotRef.current = null;
    setUndoState(null);
  }, []);

  const undoLastDelete = useCallback(() => {
    if (undoSnapshotRef.current) {
      void triggerSuccessHaptic();
      setData(undoSnapshotRef.current);
    }
    dismissUndo();
  }, [dismissUndo]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota issues silently
    }
  }, [data]);

  const setLowEnergyMode = useCallback((enabled: boolean) => {
    setLowEnergyModeState(enabled);
    try {
      window.localStorage.setItem(LOW_ENERGY_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage error
    }
  }, []);

  const toggleLowEnergyMode = useCallback(() => {
    void triggerLightHaptic();
    setLowEnergyModeState((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(LOW_ENERGY_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const maps = useMemo(() => {
    const pillars = new Map(data.pillars.map((p) => [p.id, p]));
    const longTerms = new Map(data.longTermGoals.map((g) => [g.id, g]));
    const monthlies = new Map(data.monthlyGoals.map((g) => [g.id, g]));
    const weeklies = new Map(data.weeklyGoals.map((g) => [g.id, g]));
    return { pillars, longTerms, monthlies, weeklies };
  }, [data.pillars, data.longTermGoals, data.monthlyGoals, data.weeklyGoals]);

  const resolveWeeklyLineage = useCallback(
    (weeklyId: string) => {
      const weekly = maps.weeklies.get(weeklyId);
      if (!weekly) return null;
      const monthly = maps.monthlies.get(weekly.monthlyGoalId);
      if (!monthly) return null;
      const longTerm = maps.longTerms.get(monthly.longTermGoalId);
      if (!longTerm) return null;
      const pillar = maps.pillars.get(longTerm.pillarId);
      if (!pillar) return null;
      return { weekly, monthly, longTerm, pillar };
    },
    [maps]
  );

  const resolveDailyLineage = useCallback(
    (daily: DailyGoal): ResolvedDailyLineage | null => {
      const parent = resolveWeeklyLineage(daily.weeklyGoalId);
      if (!parent) return null;
      return { daily, ...parent };
    },
    [resolveWeeklyLineage]
  );

  const getWeeklyProgress = useCallback(
    (weeklyId: string): ProgressRollup => {
      const children = data.dailyGoals.filter((d) => d.weeklyGoalId === weeklyId);
      const completed = children.filter((d) => d.isCompleted).length;
      return computeRollup(completed, children.length);
    },
    [data.dailyGoals]
  );

  const getMonthlyProgress = useCallback(
    (monthlyId: string): ProgressRollup => {
      const childWeeklies = data.weeklyGoals.filter((w) => w.monthlyGoalId === monthlyId);
      const weeklyIds = new Set(childWeeklies.map((w) => w.id));
      const childDailies = data.dailyGoals.filter((d) => weeklyIds.has(d.weeklyGoalId));
      if (childDailies.length > 0) {
        return computeRollup(
          childDailies.filter((d) => d.isCompleted).length,
          childDailies.length
        );
      }
      const completedWeeklies = childWeeklies.filter((w) => w.status === 'completed').length;
      return computeRollup(completedWeeklies, childWeeklies.length);
    },
    [data.weeklyGoals, data.dailyGoals]
  );

  const getLongTermProgress = useCallback(
    (longTermId: string): ProgressRollup => {
      const childMonthlies = data.monthlyGoals.filter((m) => m.longTermGoalId === longTermId);
      const monthlyIds = new Set(childMonthlies.map((m) => m.id));
      const childWeeklies = data.weeklyGoals.filter((w) => monthlyIds.has(w.monthlyGoalId));
      const weeklyIds = new Set(childWeeklies.map((w) => w.id));
      const childDailies = data.dailyGoals.filter((d) => weeklyIds.has(d.weeklyGoalId));
      if (childDailies.length > 0) {
        return computeRollup(
          childDailies.filter((d) => d.isCompleted).length,
          childDailies.length
        );
      }
      const completedMonthlies = childMonthlies.filter((m) => m.status === 'completed').length;
      return computeRollup(completedMonthlies, childMonthlies.length);
    },
    [data.monthlyGoals, data.weeklyGoals, data.dailyGoals]
  );

  const getPillarBalances = useCallback(
    (referenceDateKey?: string): PillarBalanceSummary[] => {
      const refDate = referenceDateKey || getTodayKey();
      const weekStart = getWeekStartKey(refDate);

      return [...data.pillars]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((pillar) => {
          const ltGoals = data.longTermGoals.filter((lt) => lt.pillarId === pillar.id);
          const ltIds = new Set(ltGoals.map((lt) => lt.id));
          const moIds = new Set(
            data.monthlyGoals.filter((m) => ltIds.has(m.longTermGoalId)).map((m) => m.id)
          );
          const wkIds = new Set(
            data.weeklyGoals.filter((w) => moIds.has(w.monthlyGoalId)).map((w) => w.id)
          );
          const pillarDailies = data.dailyGoals.filter((d) => wkIds.has(d.weeklyGoalId));

          const todayItems = pillarDailies.filter((d) => d.scheduledDate === refDate);
          const todayCompleted = todayItems.filter((d) => d.isCompleted).length;

          const weekItems = pillarDailies.filter((d) => isDateInWeek(d.scheduledDate, weekStart));
          const weekCompleted = weekItems.filter((d) => d.isCompleted).length;
          const weekRatio = weekItems.length > 0 ? weekCompleted / weekItems.length : 0;

          const completedDates = pillarDailies
            .filter((d) => d.isCompleted)
            .map((d) => d.scheduledDate)
            .sort()
            .reverse();

          let daysSinceLastCompletion: number | null = null;
          if (completedDates.length > 0) {
            daysSinceLastCompletion = Math.max(0, daysBetween(completedDates[0], refDate));
          }

          const isQuiet =
            daysSinceLastCompletion === null || daysSinceLastCompletion >= 2;

          let statusNote = 'Quiet this week';
          if (todayCompleted > 0) {
            statusNote =
              todayCompleted === todayItems.length && todayItems.length > 0
                ? 'Fulfilled today'
                : 'Active today';
          } else if (daysSinceLastCompletion === 1) {
            statusNote = 'Active yesterday';
          } else if (daysSinceLastCompletion !== null && daysSinceLastCompletion >= 2) {
            statusNote = `Quiet for ${daysSinceLastCompletion} days`;
          } else if (todayItems.length > 0) {
            statusNote = `${todayItems.length} queued today`;
          }

          return {
            pillar,
            todayCompleted,
            todayTotal: todayItems.length,
            weekCompleted,
            weekTotal: weekItems.length,
            weekRatio,
            activeLongTermCount: ltGoals.filter((g) => g.status === 'active').length,
            daysSinceLastCompletion,
            isQuiet,
            statusNote,
          };
        });
    },
    [data.pillars, data.longTermGoals, data.monthlyGoals, data.weeklyGoals, data.dailyGoals]
  );

  // Pillar CRUD
  const addPillar = useCallback(
    (input: { name: string; colorHex: string; iconName: PillarIconName }): LifePillar => {
      const created: LifePillar = {
        id: createId('pillar'),
        name: input.name.trim(),
        colorHex: input.colorHex,
        iconName: input.iconName,
        sortOrder: data.pillars.length,
      };
      setData((prev) => ({ ...prev, pillars: [...prev.pillars, created] }));
      return created;
    },
    [data.pillars.length]
  );

  const updatePillar = useCallback((id: string, patch: Partial<Omit<LifePillar, 'id'>>) => {
    setData((prev) => ({
      ...prev,
      pillars: prev.pillars.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }, []);

  const deletePillar = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.pillars.find((p) => p.id === id);
        if (target) registerUndoSnapshot(prev, `Removed "${target.name}" pillar`);
        const removedLtIds = new Set(
          prev.longTermGoals.filter((g) => g.pillarId === id).map((g) => g.id)
        );
        const removedMoIds = new Set(
          prev.monthlyGoals.filter((m) => removedLtIds.has(m.longTermGoalId)).map((m) => m.id)
        );
        const removedWkIds = new Set(
          prev.weeklyGoals.filter((w) => removedMoIds.has(w.monthlyGoalId)).map((w) => w.id)
        );
        return {
          ...prev,
          pillars: prev.pillars.filter((p) => p.id !== id),
          longTermGoals: prev.longTermGoals.filter((g) => g.pillarId !== id),
          monthlyGoals: prev.monthlyGoals.filter((m) => !removedLtIds.has(m.longTermGoalId)),
          weeklyGoals: prev.weeklyGoals.filter((w) => !removedMoIds.has(w.monthlyGoalId)),
          dailyGoals: prev.dailyGoals.filter((d) => !removedWkIds.has(d.weeklyGoalId)),
          commitments: prev.commitments.filter((c) => c.pillarId !== id),
        };
      });
    },
    [registerUndoSnapshot]
  );

  // Long-Term CRUD
  const addLongTermGoal = useCallback(
    (input: {
      title: string;
      targetDate: string;
      pillarId: string;
      outcome?: GoalOutcome;
    }): LongTermGoal | null => {
      if (!maps.pillars.has(input.pillarId)) return null;
      const created: LongTermGoal = {
        id: createId('lt'),
        title: input.title.trim(),
        targetDate: input.targetDate,
        status: 'active',
        pillarId: input.pillarId,
        outcome: input.outcome,
      };
      setData((prev) => ({ ...prev, longTermGoals: [...prev.longTermGoals, created] }));
      return created;
    },
    [maps.pillars]
  );

  const updateLongTermGoal = useCallback(
    (id: string, patch: Partial<Omit<LongTermGoal, 'id'>>) => {
      setData((prev) => ({
        ...prev,
        longTermGoals: prev.longTermGoals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      }));
    },
    []
  );

  const deleteLongTermGoal = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.longTermGoals.find((g) => g.id === id);
        if (target) registerUndoSnapshot(prev, `Removed "${target.title}"`);
        const removedMoIds = new Set(
          prev.monthlyGoals.filter((m) => m.longTermGoalId === id).map((m) => m.id)
        );
        const removedWkIds = new Set(
          prev.weeklyGoals.filter((w) => removedMoIds.has(w.monthlyGoalId)).map((w) => w.id)
        );
        return {
          ...prev,
          longTermGoals: prev.longTermGoals.filter((g) => g.id !== id),
          monthlyGoals: prev.monthlyGoals.filter((m) => m.longTermGoalId !== id),
          weeklyGoals: prev.weeklyGoals.filter((w) => !removedMoIds.has(w.monthlyGoalId)),
          dailyGoals: prev.dailyGoals.filter((d) => !removedWkIds.has(d.weeklyGoalId)),
        };
      });
    },
    [registerUndoSnapshot]
  );

  // Monthly CRUD
  const addMonthlyGoal = useCallback(
    (input: {
      title: string;
      monthStart: string;
      longTermGoalId: string;
      outcome?: GoalOutcome;
    }): MonthlyGoal | null => {
      if (!maps.longTerms.has(input.longTermGoalId)) return null;
      const created: MonthlyGoal = {
        id: createId('mo'),
        title: input.title.trim(),
        monthStart: input.monthStart,
        status: 'active',
        longTermGoalId: input.longTermGoalId,
        outcome: input.outcome,
      };
      setData((prev) => ({ ...prev, monthlyGoals: [...prev.monthlyGoals, created] }));
      return created;
    },
    [maps.longTerms]
  );

  const updateMonthlyGoal = useCallback(
    (id: string, patch: Partial<Omit<MonthlyGoal, 'id'>>) => {
      setData((prev) => ({
        ...prev,
        monthlyGoals: prev.monthlyGoals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      }));
    },
    []
  );

  const deleteMonthlyGoal = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.monthlyGoals.find((m) => m.id === id);
        if (target) registerUndoSnapshot(prev, `Removed "${target.title}"`);
        const removedWkIds = new Set(
          prev.weeklyGoals.filter((w) => w.monthlyGoalId === id).map((w) => w.id)
        );
        return {
          ...prev,
          monthlyGoals: prev.monthlyGoals.filter((m) => m.id !== id),
          weeklyGoals: prev.weeklyGoals.filter((w) => w.monthlyGoalId !== id),
          dailyGoals: prev.dailyGoals.filter((d) => !removedWkIds.has(d.weeklyGoalId)),
        };
      });
    },
    [registerUndoSnapshot]
  );

  const updateGoalOutcomeValue = useCallback(
    (kind: 'longTerm' | 'monthly', id: string, nextValue: number) => {
      const today = getTodayKey();
      const clamped = Math.max(0, Number.isFinite(nextValue) ? nextValue : 0);
      void triggerSuccessHaptic();
      setData((prev) => {
        const updateOutcome = (outcome?: GoalOutcome): GoalOutcome | undefined => {
          if (!outcome) return outcome;
          const prevHistory = outcome.history || [];
          const filtered = prevHistory.filter((h) => h.date !== today);
          return {
            ...outcome,
            currentValue: clamped,
            history: [...filtered, { date: today, value: clamped }].slice(-24),
          };
        };

        if (kind === 'longTerm') {
          return {
            ...prev,
            longTermGoals: prev.longTermGoals.map((g) =>
              g.id === id ? { ...g, outcome: updateOutcome(g.outcome) } : g
            ),
          };
        }
        return {
          ...prev,
          monthlyGoals: prev.monthlyGoals.map((m) =>
            m.id === id ? { ...m, outcome: updateOutcome(m.outcome) } : m
          ),
        };
      });
    },
    []
  );

  // Weekly CRUD
  const addWeeklyGoal = useCallback(
    (input: { title: string; weekStart: string; monthlyGoalId: string }): WeeklyGoal | null => {
      if (!maps.monthlies.has(input.monthlyGoalId)) return null;
      const created: WeeklyGoal = {
        id: createId('wk'),
        title: input.title.trim(),
        weekStart: input.weekStart,
        status: 'active',
        monthlyGoalId: input.monthlyGoalId,
      };
      setData((prev) => ({ ...prev, weeklyGoals: [...prev.weeklyGoals, created] }));
      return created;
    },
    [maps.monthlies]
  );

  const updateWeeklyGoal = useCallback(
    (id: string, patch: Partial<Omit<WeeklyGoal, 'id'>>) => {
      setData((prev) => ({
        ...prev,
        weeklyGoals: prev.weeklyGoals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      }));
    },
    []
  );

  const deleteWeeklyGoal = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.weeklyGoals.find((w) => w.id === id);
        if (target) registerUndoSnapshot(prev, `Removed "${target.title}"`);
        return {
          ...prev,
          weeklyGoals: prev.weeklyGoals.filter((w) => w.id !== id),
          dailyGoals: prev.dailyGoals.filter((d) => d.weeklyGoalId !== id),
        };
      });
    },
    [registerUndoSnapshot]
  );

  // Daily CRUD — strictly requires an existing WeeklyGoal parent (no orphans)
  const addDailyGoal = useCallback(
    (input: {
      title: string;
      scheduledDate: string;
      scheduledTime?: string;
      durationMinutes?: number;
      reminderMinutesBefore?: number;
      energyLevel: EnergyRequirement;
      recurrence?: RecurrenceRule;
      isTopPriority?: boolean;
      weeklyGoalId: string;
      voiceTranscript?: string;
    }): DailyGoal | null => {
      if (!input.weeklyGoalId || !maps.weeklies.has(input.weeklyGoalId)) {
        return null;
      }
      const created: DailyGoal = {
        id: createId('dy'),
        title: input.title.trim(),
        scheduledDate: input.scheduledDate,
        scheduledTime: input.scheduledTime || undefined,
        durationMinutes: input.durationMinutes,
        reminderMinutesBefore: input.reminderMinutesBefore,
        isCompleted: false,
        isTopPriority: input.isTopPriority || undefined,
        energyLevel: input.energyLevel,
        recurrence: input.recurrence && input.recurrence !== 'none' ? input.recurrence : undefined,
        voiceTranscript: input.voiceTranscript?.trim() || undefined,
        weeklyGoalId: input.weeklyGoalId,
      };
      setData((prev) => ({ ...prev, dailyGoals: [created, ...prev.dailyGoals] }));
      return created;
    },
    [maps.weeklies]
  );

  const updateDailyGoal = useCallback((id: string, patch: Partial<Omit<DailyGoal, 'id'>>) => {
    setData((prev) => ({
      ...prev,
      dailyGoals: prev.dailyGoals.map((d) => {
        if (d.id !== id) return d;
        if (
          patch.weeklyGoalId !== undefined &&
          !prev.weeklyGoals.some((w) => w.id === patch.weeklyGoalId)
        ) {
          return d;
        }
        return { ...d, ...patch };
      }),
    }));
  }, []);

  // Toggle completion with week/month boundary resolution for recurring daily goals
  const toggleDailyGoalCompletion = useCallback((id: string) => {
    setData((prev) => {
      let spawnedDaily: DailyGoal | null = null;
      let nextMonthlyGoals = prev.monthlyGoals;
      let nextWeeklyGoals = prev.weeklyGoals;

      const updatedDailies = prev.dailyGoals.map((d) => {
        if (d.id !== id) return d;
        const nextCompleted = !d.isCompleted;
        if (nextCompleted) {
          void triggerSuccessHaptic();
        } else {
          void triggerLightHaptic();
        }

        const shouldSpawn =
          nextCompleted && d.recurrence && d.recurrence !== 'none' && !d.recurrenceSpawned;

        if (shouldSpawn && d.recurrence) {
          const nextDate = getNextRecurrenceDate(d.scheduledDate, d.recurrence);
          const nextWeekStart = getWeekStartKey(nextDate);
          const nextMonthStart = getMonthStartKey(nextDate);

          let targetWeeklyId = d.weeklyGoalId;
          const currentWeekly = prev.weeklyGoals.find((w) => w.id === d.weeklyGoalId);

          if (currentWeekly && currentWeekly.weekStart !== nextWeekStart) {
            const currentMonthly = prev.monthlyGoals.find(
              (m) => m.id === currentWeekly.monthlyGoalId
            );
            let targetMonthlyId = currentWeekly.monthlyGoalId;

            // If nextDate crosses into a new calendar month, resolve or roll forward MonthlyGoal
            if (currentMonthly && currentMonthly.monthStart !== nextMonthStart) {
              const matchingMonthly = nextMonthlyGoals.find(
                (m) =>
                  m.longTermGoalId === currentMonthly.longTermGoalId &&
                  m.monthStart === nextMonthStart &&
                  m.status === 'active'
              );
              if (matchingMonthly) {
                targetMonthlyId = matchingMonthly.id;
              } else {
                const rolledMonthly: MonthlyGoal = {
                  id: createId('mo'),
                  title: currentMonthly.title,
                  monthStart: nextMonthStart,
                  status: 'active',
                  longTermGoalId: currentMonthly.longTermGoalId,
                };
                nextMonthlyGoals = [...nextMonthlyGoals, rolledMonthly];
                targetMonthlyId = rolledMonthly.id;
              }
            }

            // Resolve or roll forward WeeklyGoal for the new week
            const matchingWeekly = nextWeeklyGoals.find(
              (w) =>
                w.monthlyGoalId === targetMonthlyId &&
                w.weekStart === nextWeekStart &&
                w.status === 'active'
            );
            if (matchingWeekly) {
              targetWeeklyId = matchingWeekly.id;
            } else {
              const rolledWeekly: WeeklyGoal = {
                id: createId('wk'),
                title: currentWeekly.title,
                weekStart: nextWeekStart,
                status: 'active',
                monthlyGoalId: targetMonthlyId,
              };
              nextWeeklyGoals = [...nextWeeklyGoals, rolledWeekly];
              targetWeeklyId = rolledWeekly.id;
            }
          }

          spawnedDaily = {
            id: createId('dy'),
            title: d.title,
            scheduledDate: nextDate,
            scheduledTime: d.scheduledTime,
            durationMinutes: d.durationMinutes,
            reminderMinutesBefore: d.reminderMinutesBefore,
            isCompleted: false,
            isTopPriority: d.isTopPriority,
            energyLevel: d.energyLevel,
            recurrence: d.recurrence,
            weeklyGoalId: targetWeeklyId,
          };
        }

        return {
          ...d,
          isCompleted: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
          ...(shouldSpawn ? { recurrenceSpawned: true } : {}),
        };
      });

      return {
        ...prev,
        monthlyGoals: nextMonthlyGoals,
        weeklyGoals: nextWeeklyGoals,
        dailyGoals: spawnedDaily ? [spawnedDaily, ...updatedDailies] : updatedDailies,
      };
    });
  }, []);

  const toggleDailyGoalTopPriority = useCallback(
    (id: string): { ok: boolean; limitReached?: boolean } => {
      const target = data.dailyGoals.find((d) => d.id === id);
      if (!target) return { ok: false };
      if (target.isTopPriority) {
        void triggerLightHaptic();
        setData((prev) => ({
          ...prev,
          dailyGoals: prev.dailyGoals.map((d) =>
            d.id === id ? { ...d, isTopPriority: false } : d
          ),
        }));
        return { ok: true };
      }

      const currentTopCount = data.dailyGoals.filter(
        (d) => d.scheduledDate === target.scheduledDate && d.isTopPriority
      ).length;
      if (currentTopCount >= 3) {
        void triggerLightHaptic();
        return { ok: false, limitReached: true };
      }

      void triggerSuccessHaptic();
      setData((prev) => ({
        ...prev,
        dailyGoals: prev.dailyGoals.map((d) =>
          d.id === id ? { ...d, isTopPriority: true } : d
        ),
      }));
      return { ok: true };
    },
    [data.dailyGoals]
  );

  const rescheduleDailyGoal = useCallback(
    (id: string, newDateKey: string, newTime?: string) => {
      setData((prev) => ({
        ...prev,
        dailyGoals: prev.dailyGoals.map((d) =>
          d.id === id
            ? {
                ...d,
                scheduledDate: newDateKey,
                ...(newTime !== undefined ? { scheduledTime: newTime || undefined } : {}),
              }
            : d
        ),
      }));
    },
    []
  );

  const deleteDailyGoal = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.dailyGoals.find((d) => d.id === id);
        if (target) registerUndoSnapshot(prev, `Removed "${target.title}"`);
        return {
          ...prev,
          dailyGoals: prev.dailyGoals.filter((d) => d.id !== id),
        };
      });
    },
    [registerUndoSnapshot]
  );

  // Morning Intention
  const saveDailyIntention = useCallback((date: string, text: string) => {
    const trimmed = text.trim();
    setData((prev) => {
      const next = { ...prev.dailyIntentions };
      if (!trimmed) {
        delete next[date];
      } else {
        next[date] = trimmed;
      }
      return { ...prev, dailyIntentions: next };
    });
  }, []);

  // Personal Commitments CRUD
  const addCommitment = useCallback(
    (input: { pillarId: string; title: string; note?: string }): PersonalCommitment => {
      const created: PersonalCommitment = {
        id: createId('cm'),
        pillarId: input.pillarId,
        title: input.title.trim(),
        note: input.note?.trim() || undefined,
        honoredDates: [],
        createdAt: new Date().toISOString(),
      };
      void triggerSuccessHaptic();
      setData((prev) => ({ ...prev, commitments: [created, ...prev.commitments] }));
      return created;
    },
    []
  );

  const updateCommitment = useCallback(
    (id: string, patch: Partial<Omit<PersonalCommitment, 'id'>>) => {
      setData((prev) => ({
        ...prev,
        commitments: prev.commitments.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }));
    },
    []
  );

  const toggleCommitmentHonored = useCallback((id: string, date: string) => {
    setData((prev) => ({
      ...prev,
      commitments: prev.commitments.map((c) => {
        if (c.id !== id) return c;
        const already = c.honoredDates.includes(date);
        if (!already) {
          void triggerSuccessHaptic();
        } else {
          void triggerLightHaptic();
        }
        return {
          ...c,
          honoredDates: already
            ? c.honoredDates.filter((d) => d !== date)
            : [...c.honoredDates, date].sort(),
        };
      }),
    }));
  }, []);

  const deleteCommitment = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.commitments.find((c) => c.id === id);
        if (target) registerUndoSnapshot(prev, `Removed commitment "${target.title}"`);
        return {
          ...prev,
          commitments: prev.commitments.filter((c) => c.id !== id),
        };
      });
    },
    [registerUndoSnapshot]
  );

  // Focus Session History
  const logFocusSession = useCallback(
    (input: {
      minutes: number;
      targetTitle: string;
      kind: 'goal' | 'todo' | 'event' | 'free';
      pillarId?: string;
    }): FocusSessionLog | null => {
      const mins = Math.round(input.minutes);
      if (mins < 1) return null;
      const entry: FocusSessionLog = {
        id: createId('fs'),
        date: getTodayKey(),
        minutes: mins,
        targetTitle: input.targetTitle,
        kind: input.kind,
        pillarId: input.pillarId,
        completedAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        focusSessions: [entry, ...prev.focusSessions].slice(0, 300),
      }));
      return entry;
    },
    []
  );

  // Apply Starter Goal Template (adds full 5-level chain cleanly)
  const applyStarterTemplate = useCallback(
    (template: GoalStarterTemplate, options?: { addSuggestedCommitment?: boolean }) => {
      const today = getTodayKey();
      const weekStart = getWeekStartKey(today);
      const monthStart = getMonthStartKey(today);
      const targetDate = addDays(today, template.targetMonthsAhead * 30);

      void triggerSuccessHaptic();
      setData((prev) => {
        let nextPillars = prev.pillars;
        let pillar = prev.pillars.find(
          (p) => p.name.toLowerCase() === template.pillarName.toLowerCase()
        );
        if (!pillar) {
          pillar = {
            id: createId('pillar'),
            name: template.pillarName,
            colorHex: template.pillarColorHex,
            iconName: template.pillarIconName,
            sortOrder: prev.pillars.length,
          };
          nextPillars = [...prev.pillars, pillar];
        }

        const ltId = createId('lt');
        const moId = createId('mo');
        const wkId = createId('wk');
        const dyId = createId('dy');

        const lt: LongTermGoal = {
          id: ltId,
          title: template.longTermTitle,
          targetDate,
          status: 'active',
          pillarId: pillar.id,
          outcome: template.longTermOutcome
            ? {
                startingValue: 0,
                currentValue: 0,
                targetValue: template.longTermOutcome.targetValue,
                unit: template.longTermOutcome.unit,
              }
            : undefined,
        };

        const mo: MonthlyGoal = {
          id: moId,
          title: template.monthlyTitle,
          monthStart,
          status: 'active',
          longTermGoalId: ltId,
          outcome: template.monthlyOutcome
            ? {
                startingValue: 0,
                currentValue: 0,
                targetValue: template.monthlyOutcome.targetValue,
                unit: template.monthlyOutcome.unit,
              }
            : undefined,
        };

        const wk: WeeklyGoal = {
          id: wkId,
          title: template.weeklyTitle,
          weekStart,
          status: 'active',
          monthlyGoalId: moId,
        };

        const dy: DailyGoal = {
          id: dyId,
          title: template.dailyTitle,
          scheduledDate: today,
          scheduledTime: template.dailyTime,
          isCompleted: false,
          energyLevel: template.dailyEnergy,
          recurrence: template.dailyRecurrence,
          weeklyGoalId: wkId,
        };

        let nextCommitments = prev.commitments;
        if (options?.addSuggestedCommitment && template.suggestedCommitment) {
          nextCommitments = [
            {
              id: createId('cm'),
              pillarId: pillar.id,
              title: template.suggestedCommitment,
              honoredDates: [],
              createdAt: new Date().toISOString(),
            },
            ...prev.commitments,
          ];
        }

        return {
          ...prev,
          pillars: nextPillars,
          longTermGoals: [...prev.longTermGoals, lt],
          monthlyGoals: [...prev.monthlyGoals, mo],
          weeklyGoals: [...prev.weeklyGoals, wk],
          dailyGoals: [dy, ...prev.dailyGoals],
          commitments: nextCommitments,
        };
      });
    },
    []
  );

  // Guided 2-Minute Onboarding Completion
  const completeOnboardingWithSetup = useCallback(
    (input: {
      selectedPillars: OnboardingPillarPreset[];
      selectedTemplates: GoalStarterTemplate[];
      firstIntention?: string;
    }) => {
      const today = getTodayKey();
      const weekStart = getWeekStartKey(today);
      const monthStart = getMonthStartKey(today);

      const pillars: LifePillar[] = input.selectedPillars.map((preset, idx) => ({
        id: `pillar-${preset.key}`,
        name: preset.name,
        colorHex: preset.colorHex,
        iconName: preset.iconName,
        sortOrder: idx,
      }));

      const pillarByKey = new Map<string, LifePillar>();
      input.selectedPillars.forEach((p, idx) => pillarByKey.set(p.key, pillars[idx]));

      const longTermGoals: LongTermGoal[] = [];
      const monthlyGoals: MonthlyGoal[] = [];
      const weeklyGoals: WeeklyGoal[] = [];
      const dailyGoals: DailyGoal[] = [];
      const commitments: PersonalCommitment[] = [];

      input.selectedTemplates.forEach((tpl, idx) => {
        let pillar = pillarByKey.get(tpl.pillarKey);
        if (!pillar) {
          pillar = {
            id: `pillar-${tpl.pillarKey}`,
            name: tpl.pillarName,
            colorHex: tpl.pillarColorHex,
            iconName: tpl.pillarIconName,
            sortOrder: pillars.length,
          };
          pillars.push(pillar);
          pillarByKey.set(tpl.pillarKey, pillar);
        }

        const ltId = createId('lt');
        const moId = createId('mo');
        const wkId = createId('wk');
        const dyId = createId('dy');

        longTermGoals.push({
          id: ltId,
          title: tpl.longTermTitle,
          targetDate: addDays(today, tpl.targetMonthsAhead * 30),
          status: 'active',
          pillarId: pillar.id,
          outcome: tpl.longTermOutcome
            ? {
                startingValue: 0,
                currentValue: 0,
                targetValue: tpl.longTermOutcome.targetValue,
                unit: tpl.longTermOutcome.unit,
              }
            : undefined,
        });

        monthlyGoals.push({
          id: moId,
          title: tpl.monthlyTitle,
          monthStart,
          status: 'active',
          longTermGoalId: ltId,
          outcome: tpl.monthlyOutcome
            ? {
                startingValue: 0,
                currentValue: 0,
                targetValue: tpl.monthlyOutcome.targetValue,
                unit: tpl.monthlyOutcome.unit,
              }
            : undefined,
        });

        weeklyGoals.push({
          id: wkId,
          title: tpl.weeklyTitle,
          weekStart,
          status: 'active',
          monthlyGoalId: moId,
        });

        dailyGoals.push({
          id: dyId,
          title: tpl.dailyTitle,
          scheduledDate: today,
          scheduledTime: tpl.dailyTime,
          isCompleted: false,
          isTopPriority: idx < 3,
          energyLevel: tpl.dailyEnergy,
          recurrence: tpl.dailyRecurrence,
          weeklyGoalId: wkId,
        });

        if (tpl.suggestedCommitment) {
          commitments.push({
            id: createId('cm'),
            pillarId: pillar.id,
            title: tpl.suggestedCommitment,
            honoredDates: [],
            createdAt: new Date().toISOString(),
          });
        }
      });

      void triggerSuccessHaptic();
      setData({
        version: 5,
        onboardingCompleted: true,
        pillars,
        longTermGoals,
        monthlyGoals,
        weeklyGoals,
        dailyGoals,
        todoLists: createDefaultTodoLists(),
        todos: [],
        events: [],
        reflections: [],
        commitments,
        dailyIntentions: input.firstIntention?.trim()
          ? { [today]: input.firstIntention.trim() }
          : {},
        focusSessions: [],
        voiceTriage: [],
      });
    },
    []
  );

  const dismissOnboardingWithSampleData = useCallback(() => {
    void triggerLightHaptic();
    setData((prev) => ({
      ...prev,
      onboardingCompleted: true,
    }));
  }, []);

  // Independent To-Do Lists & Items CRUD
  const addTodoList = useCallback(
    (input: { name: string; colorHex: string }): TodoList => {
      const created: TodoList = {
        id: createId('list'),
        name: input.name.trim(),
        colorHex: input.colorHex,
        sortOrder: data.todoLists.length,
      };
      setData((prev) => ({ ...prev, todoLists: [...prev.todoLists, created] }));
      return created;
    },
    [data.todoLists.length]
  );

  const deleteTodoList = useCallback((id: string) => {
    setData((prev) => {
      const remaining = prev.todoLists.filter((l) => l.id !== id);
      const fallbackListId = remaining[0]?.id || 'list-personal';
      return {
        ...prev,
        todoLists: remaining.length > 0 ? remaining : createDefaultTodoLists(),
        todos: prev.todos.map((t) =>
          t.listId === id ? { ...t, listId: fallbackListId } : t
        ),
      };
    });
  }, []);

  const addTodo = useCallback(
    (input: {
      title: string;
      listId?: string;
      dueDate?: string;
      scheduledTime?: string;
      durationMinutes?: number;
      priority?: TodoPriority;
      recurrence?: RecurrenceRule;
      reminderMinutesBefore?: number;
      notes?: string;
      voiceTranscript?: string;
    }): TodoItem => {
      const targetListId =
        input.listId && data.todoLists.some((l) => l.id === input.listId)
          ? input.listId
          : data.todoLists[0]?.id || 'list-personal';
      const created: TodoItem = {
        id: createId('td'),
        title: input.title.trim(),
        listId: targetListId,
        isCompleted: false,
        dueDate: input.dueDate || undefined,
        scheduledTime: input.scheduledTime || undefined,
        durationMinutes: input.durationMinutes,
        priority: input.priority || 'normal',
        recurrence: input.recurrence && input.recurrence !== 'none' ? input.recurrence : undefined,
        reminderMinutesBefore: input.reminderMinutesBefore,
        notes: input.notes?.trim() || undefined,
        voiceTranscript: input.voiceTranscript?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      void triggerLightHaptic();
      setData((prev) => ({ ...prev, todos: [created, ...prev.todos] }));
      return created;
    },
    [data.todoLists]
  );

  const updateTodo = useCallback((id: string, patch: Partial<Omit<TodoItem, 'id'>>) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  }, []);

  const toggleTodoCompletion = useCallback((id: string) => {
    setData((prev) => {
      let spawned: TodoItem | null = null;
      const updated = prev.todos.map((t) => {
        if (t.id !== id) return t;
        const nextCompleted = !t.isCompleted;
        if (nextCompleted) {
          void triggerSuccessHaptic();
        } else {
          void triggerLightHaptic();
        }
        const shouldSpawn =
          nextCompleted && t.recurrence && t.recurrence !== 'none' && !t.recurrenceSpawned;
        if (shouldSpawn && t.recurrence) {
          const baseDate = t.dueDate || getTodayKey();
          const nextDate = getNextRecurrenceDate(baseDate, t.recurrence);
          spawned = {
            id: createId('td'),
            title: t.title,
            listId: t.listId,
            isCompleted: false,
            dueDate: nextDate,
            scheduledTime: t.scheduledTime,
            durationMinutes: t.durationMinutes,
            priority: t.priority,
            recurrence: t.recurrence,
            reminderMinutesBefore: t.reminderMinutesBefore,
            notes: t.notes,
            createdAt: new Date().toISOString(),
          };
        }
        return {
          ...t,
          isCompleted: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
          ...(shouldSpawn ? { recurrenceSpawned: true } : {}),
        };
      });
      return {
        ...prev,
        todos: spawned ? [spawned, ...updated] : updated,
      };
    });
  }, []);

  const deleteTodo = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.todos.find((t) => t.id === id);
        if (target) registerUndoSnapshot(prev, `Removed "${target.title}"`);
        return {
          ...prev,
          todos: prev.todos.filter((t) => t.id !== id),
        };
      });
    },
    [registerUndoSnapshot]
  );

  // CRUD: Local Calendar Events
  const addEvent = useCallback(
    (input: {
      title: string;
      date: string;
      startTime: string;
      endTime?: string;
      recurrence?: RecurrenceRule;
      location?: string;
      notes?: string;
      colorHex?: string;
      reminderMinutesBefore?: number;
    }): CalendarEvent => {
      const created: CalendarEvent = {
        id: createId('ev'),
        title: input.title.trim(),
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime || undefined,
        recurrence: input.recurrence && input.recurrence !== 'none' ? input.recurrence : undefined,
        location: input.location?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        colorHex: input.colorHex || '#2F5E7A',
        reminderMinutesBefore: input.reminderMinutesBefore,
        createdAt: new Date().toISOString(),
      };
      void triggerSuccessHaptic();
      setData((prev) => ({
        ...prev,
        events: [created, ...prev.events],
      }));
      return created;
    },
    []
  );

  const updateEvent = useCallback((id: string, patch: Partial<Omit<CalendarEvent, 'id'>>) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)),
    }));
  }, []);

  const deleteEvent = useCallback(
    (id: string) => {
      void triggerLightHaptic();
      setData((prev) => {
        const target = prev.events.find((ev) => ev.id === id);
        if (target) registerUndoSnapshot(prev, `Removed "${target.title}"`);
        return {
          ...prev,
          events: prev.events.filter((ev) => ev.id !== id),
        };
      });
    },
    [registerUndoSnapshot]
  );

  // Daily Reflections (local 2-minute journal)
  const saveReflection = useCallback(
    (date: string, note: string, mood: ReflectionMood): DailyReflection => {
      const entry: DailyReflection = {
        date,
        note: note.trim(),
        mood,
        updatedAt: new Date().toISOString(),
      };
      void triggerSuccessHaptic();
      setData((prev) => {
        const exists = prev.reflections.some((r) => r.date === date);
        return {
          ...prev,
          reflections: exists
            ? prev.reflections.map((r) => (r.date === date ? entry : r))
            : [entry, ...prev.reflections],
        };
      });
      return entry;
    },
    []
  );

  const deleteReflection = useCallback(
    (date: string) => {
      void triggerLightHaptic();
      setData((prev) => {
        if (prev.reflections.some((r) => r.date === date)) {
          registerUndoSnapshot(prev, `Removed reflection for ${date}`);
        }
        return {
          ...prev,
          reflections: prev.reflections.filter((r) => r.date !== date),
        };
      });
    },
    [registerUndoSnapshot]
  );

  // Voice Triage Tray
  const addVoiceTriageItem = useCallback(
    (transcript: string, energyLevel: EnergyRequirement): VoiceTriageItem => {
      const item: VoiceTriageItem = {
        id: createId('vt'),
        transcript: transcript.trim(),
        capturedAt: new Date().toISOString(),
        energyLevel,
      };
      setData((prev) => ({ ...prev, voiceTriage: [item, ...prev.voiceTriage] }));
      return item;
    },
    []
  );

  const assignVoiceTriageItem = useCallback(
    (
      triageId: string,
      payload: {
        title: string;
        weeklyGoalId: string;
        scheduledDate: string;
        scheduledTime?: string;
        energyLevel: EnergyRequirement;
      }
    ): DailyGoal | null => {
      if (!maps.weeklies.has(payload.weeklyGoalId)) return null;
      const triage = data.voiceTriage.find((v) => v.id === triageId);
      const created: DailyGoal = {
        id: createId('dy'),
        title: payload.title.trim(),
        scheduledDate: payload.scheduledDate,
        scheduledTime: payload.scheduledTime || undefined,
        isCompleted: false,
        energyLevel: payload.energyLevel,
        voiceTranscript: triage?.transcript,
        weeklyGoalId: payload.weeklyGoalId,
      };
      void triggerSuccessHaptic();
      setData((prev) => ({
        ...prev,
        dailyGoals: [created, ...prev.dailyGoals],
        voiceTriage: prev.voiceTriage.filter((v) => v.id !== triageId),
      }));
      return created;
    },
    [data.voiceTriage, maps.weeklies]
  );

  const assignVoiceTriageAsTodo = useCallback(
    (
      triageId: string,
      payload: {
        title: string;
        listId: string;
        dueDate?: string;
        scheduledTime?: string;
        priority: TodoPriority;
      }
    ): TodoItem => {
      const triage = data.voiceTriage.find((v) => v.id === triageId);
      const created: TodoItem = {
        id: createId('td'),
        title: payload.title.trim(),
        listId: payload.listId || data.todoLists[0]?.id || 'list-personal',
        isCompleted: false,
        dueDate: payload.dueDate || undefined,
        scheduledTime: payload.scheduledTime || undefined,
        priority: payload.priority,
        voiceTranscript: triage?.transcript,
        createdAt: new Date().toISOString(),
      };
      void triggerSuccessHaptic();
      setData((prev) => ({
        ...prev,
        todos: [created, ...prev.todos],
        voiceTriage: prev.voiceTriage.filter((v) => v.id !== triageId),
      }));
      return created;
    },
    [data.voiceTriage, data.todoLists]
  );

  const dismissVoiceTriageItem = useCallback((triageId: string) => {
    setData((prev) => ({
      ...prev,
      voiceTriage: prev.voiceTriage.filter((v) => v.id !== triageId),
    }));
  }, []);

  // Portability
  const exportJson = useCallback(() => {
    return JSON.stringify(data, null, 2);
  }, [data]);

  const importJson = useCallback((jsonString: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(jsonString) as Partial<GoalStoreData>;
      if (
        !Array.isArray(parsed.pillars) ||
        !Array.isArray(parsed.longTermGoals) ||
        !Array.isArray(parsed.monthlyGoals) ||
        !Array.isArray(parsed.weeklyGoals) ||
        !Array.isArray(parsed.dailyGoals)
      ) {
        return { ok: false, error: 'File is missing required goal hierarchy collections.' };
      }
      setData({
        version: 5,
        onboardingCompleted: true,
        pillars: parsed.pillars,
        longTermGoals: parsed.longTermGoals,
        monthlyGoals: parsed.monthlyGoals,
        weeklyGoals: parsed.weeklyGoals,
        dailyGoals: parsed.dailyGoals,
        todoLists:
          Array.isArray(parsed.todoLists) && parsed.todoLists.length > 0
            ? parsed.todoLists
            : createDefaultTodoLists(),
        todos: Array.isArray(parsed.todos) ? parsed.todos : [],
        events: Array.isArray(parsed.events) ? parsed.events : [],
        reflections: Array.isArray(parsed.reflections) ? parsed.reflections : [],
        commitments: Array.isArray(parsed.commitments) ? parsed.commitments : [],
        dailyIntentions:
          parsed.dailyIntentions && typeof parsed.dailyIntentions === 'object'
            ? parsed.dailyIntentions
            : {},
        focusSessions: Array.isArray(parsed.focusSessions) ? parsed.focusSessions : [],
        voiceTriage: Array.isArray(parsed.voiceTriage) ? parsed.voiceTriage : [],
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to parse backup JSON.' };
    }
  }, []);

  const resetToSampleData = useCallback(() => {
    setData(createSeedData(true));
    setLowEnergyMode(false);
  }, [setLowEnergyMode]);

  const value: GoalStoreContextValue = {
    data,
    lowEnergyMode,
    setLowEnergyMode,
    toggleLowEnergyMode,
    undoState,
    undoLastDelete,
    dismissUndo,
    resolveDailyLineage,
    resolveWeeklyLineage,
    getWeeklyProgress,
    getMonthlyProgress,
    getLongTermProgress,
    getPillarBalances,
    addPillar,
    updatePillar,
    deletePillar,
    addLongTermGoal,
    updateLongTermGoal,
    deleteLongTermGoal,
    addMonthlyGoal,
    updateMonthlyGoal,
    deleteMonthlyGoal,
    updateGoalOutcomeValue,
    addWeeklyGoal,
    updateWeeklyGoal,
    deleteWeeklyGoal,
    addDailyGoal,
    updateDailyGoal,
    toggleDailyGoalCompletion,
    toggleDailyGoalTopPriority,
    rescheduleDailyGoal,
    deleteDailyGoal,
    saveDailyIntention,
    addCommitment,
    updateCommitment,
    toggleCommitmentHonored,
    deleteCommitment,
    logFocusSession,
    applyStarterTemplate,
    completeOnboardingWithSetup,
    dismissOnboardingWithSampleData,
    addTodoList,
    deleteTodoList,
    addTodo,
    updateTodo,
    toggleTodoCompletion,
    deleteTodo,
    addEvent,
    updateEvent,
    deleteEvent,
    saveReflection,
    deleteReflection,
    addVoiceTriageItem,
    assignVoiceTriageItem,
    assignVoiceTriageAsTodo,
    dismissVoiceTriageItem,
    exportJson,
    importJson,
    resetToSampleData,
  };

  return <GoalStoreContext.Provider value={value}>{children}</GoalStoreContext.Provider>;
};

export function useGoalStore(): GoalStoreContextValue {
  const ctx = useContext(GoalStoreContext);
  if (!ctx) {
    throw new Error('useGoalStore must be used within GoalStoreProvider');
  }
  return ctx;
}

export function getEnergyLabel(level: EnergyRequirement): string {
  switch (level) {
    case 'low':
      return 'Low energy';
    case 'medium':
      return 'Steady focus';
    case 'high':
      return 'Deep effort';
  }
}

export function getPriorityLabel(priority: TodoPriority): string {
  switch (priority) {
    case 'high':
      return 'High priority';
    case 'normal':
      return 'Normal';
    case 'low':
      return 'Low priority';
  }
}

export function getStatusLabel(status: GoalStatus): string {
  switch (status) {
    case 'active':
      return 'Active';
    case 'completed':
      return 'Completed';
    case 'paused':
      return 'Paused';
  }
}
