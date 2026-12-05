import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DailyGoal,
  EnergyRequirement,
  GoalStatus,
  GoalStoreData,
  LifePillar,
  LongTermGoal,
  MonthlyGoal,
  PillarBalanceSummary,
  PillarIconName,
  ProgressRollup,
  ResolvedDailyLineage,
  TodoItem,
  TodoList,
  TodoPriority,
  VoiceTriageItem,
  WeeklyGoal,
} from '../types/goals';
import {
  createDefaultTodoLists,
  createDefaultTodos,
  createSeedData,
} from '../data/seedData';
import { daysBetween, getTodayKey, getWeekStartKey, isDateInWeek } from '../utils/dates';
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
    if (!raw) return createSeedData();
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
      return {
        version: 2,
        pillars: parsed.pillars,
        longTermGoals: parsed.longTermGoals,
        monthlyGoals: parsed.monthlyGoals,
        weeklyGoals: parsed.weeklyGoals,
        dailyGoals: parsed.dailyGoals,
        todoLists,
        todos,
        voiceTriage: Array.isArray(parsed.voiceTriage) ? parsed.voiceTriage : [],
      };
    }
  } catch {
    // Fall back gracefully to seed data if storage is unavailable or corrupted
  }
  return createSeedData();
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

interface GoalStoreContextValue {
  data: GoalStoreData;
  lowEnergyMode: boolean;
  setLowEnergyMode: (enabled: boolean) => void;
  toggleLowEnergyMode: () => void;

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
  addLongTermGoal: (input: { title: string; targetDate: string; pillarId: string }) => LongTermGoal | null;
  updateLongTermGoal: (id: string, patch: Partial<Omit<LongTermGoal, 'id'>>) => void;
  deleteLongTermGoal: (id: string) => void;

  // CRUD: Monthly Goals
  addMonthlyGoal: (input: { title: string; monthStart: string; longTermGoalId: string }) => MonthlyGoal | null;
  updateMonthlyGoal: (id: string, patch: Partial<Omit<MonthlyGoal, 'id'>>) => void;
  deleteMonthlyGoal: (id: string) => void;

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
    weeklyGoalId: string;
    voiceTranscript?: string;
  }) => DailyGoal | null;
  updateDailyGoal: (id: string, patch: Partial<Omit<DailyGoal, 'id'>>) => void;
  toggleDailyGoalCompletion: (id: string) => void;
  rescheduleDailyGoal: (id: string, newDateKey: string, newTime?: string) => void;
  deleteDailyGoal: (id: string) => void;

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
    reminderMinutesBefore?: number;
    notes?: string;
    voiceTranscript?: string;
  }) => TodoItem;
  updateTodo: (id: string, patch: Partial<Omit<TodoItem, 'id'>>) => void;
  toggleTodoCompletion: (id: string) => void;
  deleteTodo: (id: string) => void;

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

  const deletePillar = useCallback((id: string) => {
    setData((prev) => {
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
      };
    });
  }, []);

  // Long-Term CRUD
  const addLongTermGoal = useCallback(
    (input: { title: string; targetDate: string; pillarId: string }): LongTermGoal | null => {
      if (!maps.pillars.has(input.pillarId)) return null;
      const created: LongTermGoal = {
        id: createId('lt'),
        title: input.title.trim(),
        targetDate: input.targetDate,
        status: 'active',
        pillarId: input.pillarId,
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

  const deleteLongTermGoal = useCallback((id: string) => {
    setData((prev) => {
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
  }, []);

  // Monthly CRUD
  const addMonthlyGoal = useCallback(
    (input: { title: string; monthStart: string; longTermGoalId: string }): MonthlyGoal | null => {
      if (!maps.longTerms.has(input.longTermGoalId)) return null;
      const created: MonthlyGoal = {
        id: createId('mo'),
        title: input.title.trim(),
        monthStart: input.monthStart,
        status: 'active',
        longTermGoalId: input.longTermGoalId,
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

  const deleteMonthlyGoal = useCallback((id: string) => {
    setData((prev) => {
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
  }, []);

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

  const deleteWeeklyGoal = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      weeklyGoals: prev.weeklyGoals.filter((w) => w.id !== id),
      dailyGoals: prev.dailyGoals.filter((d) => d.weeklyGoalId !== id),
    }));
  }, []);

  // Daily CRUD — strictly requires an existing WeeklyGoal parent (no orphans)
  const addDailyGoal = useCallback(
    (input: {
      title: string;
      scheduledDate: string;
      scheduledTime?: string;
      durationMinutes?: number;
      reminderMinutesBefore?: number;
      energyLevel: EnergyRequirement;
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
        energyLevel: input.energyLevel,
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

  const toggleDailyGoalCompletion = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      dailyGoals: prev.dailyGoals.map((d) => {
        if (d.id !== id) return d;
        const nextCompleted = !d.isCompleted;
        if (nextCompleted) {
          void triggerSuccessHaptic();
        } else {
          void triggerLightHaptic();
        }
        return {
          ...d,
          isCompleted: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
        };
      }),
    }));
  }, []);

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

  const deleteDailyGoal = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      dailyGoals: prev.dailyGoals.filter((d) => d.id !== id),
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
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => {
        if (t.id !== id) return t;
        const nextCompleted = !t.isCompleted;
        if (nextCompleted) {
          void triggerSuccessHaptic();
        } else {
          void triggerLightHaptic();
        }
        return {
          ...t,
          isCompleted: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
        };
      }),
    }));
  }, []);

  const deleteTodo = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => t.id !== id),
    }));
  }, []);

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
        version: 2,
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
        voiceTriage: Array.isArray(parsed.voiceTriage) ? parsed.voiceTriage : [],
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to parse backup JSON.' };
    }
  }, []);

  const resetToSampleData = useCallback(() => {
    setData(createSeedData());
    setLowEnergyMode(false);
  }, [setLowEnergyMode]);

  const value: GoalStoreContextValue = {
    data,
    lowEnergyMode,
    setLowEnergyMode,
    toggleLowEnergyMode,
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
    addWeeklyGoal,
    updateWeeklyGoal,
    deleteWeeklyGoal,
    addDailyGoal,
    updateDailyGoal,
    toggleDailyGoalCompletion,
    rescheduleDailyGoal,
    deleteDailyGoal,
    addTodoList,
    deleteTodoList,
    addTodo,
    updateTodo,
    toggleTodoCompletion,
    deleteTodo,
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
