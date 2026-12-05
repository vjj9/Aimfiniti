export type GoalStatus = 'active' | 'completed' | 'paused';

export type EnergyRequirement = 'low' | 'medium' | 'high';

export type TodoPriority = 'low' | 'normal' | 'high';

export type PillarIconName =
  | 'heart'
  | 'compass'
  | 'briefcase'
  | 'home'
  | 'wallet'
  | 'book'
  | 'feather'
  | 'sun'
  | 'sprout'
  | 'mountain';

export interface LifePillar {
  id: string;
  name: string;
  colorHex: string;
  iconName: PillarIconName;
  sortOrder: number;
}

export interface LongTermGoal {
  id: string;
  title: string;
  targetDate: string; // YYYY-MM-DD
  status: GoalStatus;
  pillarId: string; // Mandatory parent link
}

export interface MonthlyGoal {
  id: string;
  title: string;
  monthStart: string; // YYYY-MM-01
  status: GoalStatus;
  longTermGoalId: string; // Mandatory parent link
}

export interface WeeklyGoal {
  id: string;
  title: string;
  weekStart: string; // YYYY-MM-DD (Monday of week)
  status: GoalStatus;
  monthlyGoalId: string; // Mandatory parent link
}

export interface DailyGoal {
  id: string;
  title: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:MM (24h, optional for Today's Schedule & Calendar)
  durationMinutes?: number;
  reminderMinutesBefore?: number;
  isCompleted: boolean;
  completedAt?: string;
  energyLevel: EnergyRequirement;
  voiceTranscript?: string;
  weeklyGoalId: string; // Mandatory parent link (no orphan daily goals)
}

export interface TodoList {
  id: string;
  name: string;
  colorHex: string;
  sortOrder: number;
}

/**
 * Independent everyday task (e.g. groceries, bills, appointments).
 * Intentionally separate from the strategic goal hierarchy so it never affects goal roll-ups.
 */
export interface TodoItem {
  id: string;
  title: string;
  listId: string;
  isCompleted: boolean;
  completedAt?: string;
  dueDate?: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:MM (24h)
  durationMinutes?: number;
  priority: TodoPriority;
  reminderMinutesBefore?: number;
  notes?: string;
  voiceTranscript?: string;
  createdAt: string;
}

export interface VoiceTriageItem {
  id: string;
  transcript: string;
  capturedAt: string;
  energyLevel: EnergyRequirement;
}

export interface GoalStoreData {
  version: number;
  pillars: LifePillar[];
  longTermGoals: LongTermGoal[];
  monthlyGoals: MonthlyGoal[];
  weeklyGoals: WeeklyGoal[];
  dailyGoals: DailyGoal[];
  todoLists: TodoList[];
  todos: TodoItem[];
  voiceTriage: VoiceTriageItem[];
}

export interface ResolvedDailyLineage {
  daily: DailyGoal;
  weekly: WeeklyGoal;
  monthly: MonthlyGoal;
  longTerm: LongTermGoal;
  pillar: LifePillar;
}

export interface ProgressRollup {
  completed: number;
  total: number;
  ratio: number; // 0 to 1
  percent: number; // 0 to 100
}

export interface PillarBalanceSummary {
  pillar: LifePillar;
  todayCompleted: number;
  todayTotal: number;
  weekCompleted: number;
  weekTotal: number;
  weekRatio: number;
  activeLongTermCount: number;
  daysSinceLastCompletion: number | null;
  isQuiet: boolean;
  statusNote: string;
}

export type TodaySectionMode = 'flat' | 'weekly' | 'pillar';
export type CalendarViewMode = 'day' | 'week' | 'month';
export type AppTab = 'today' | 'tasks' | 'calendar' | 'compass' | 'review';
