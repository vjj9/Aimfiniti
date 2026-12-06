export type GoalStatus = 'active' | 'completed' | 'paused';

export type EnergyRequirement = 'low' | 'medium' | 'high';

export type TodoPriority = 'low' | 'normal' | 'high';

export type RecurrenceRule = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export type ReflectionMood = 'energized' | 'steady' | 'grateful' | 'tired';

export type PillarIconName =
  | 'heart'
  | 'compass'
  | 'briefcase'
  | 'home'
  | 'wallet'
  | 'book'
  | 'feather'
  | 'sun'
  | 'sunrise'
  | 'sparkles'
  | 'users'
  | 'sprout'
  | 'mountain';

export interface LifePillar {
  id: string;
  name: string;
  colorHex: string;
  iconName: PillarIconName;
  sortOrder: number;
}

/**
 * Optional measurable outcome target attached to a Long-Term Goal or Monthly Milestone,
 * keeping actual results (e.g., 4 / 12 books, $3,200 / $10,000) distinct from daily activity counts.
 */
export interface GoalOutcome {
  targetValue: number;
  currentValue: number;
  startingValue?: number;
  unit: string; // e.g., "books", "km", "dollars", "sessions"
  history?: Array<{ date: string; value: number }>;
}

export interface LongTermGoal {
  id: string;
  title: string;
  targetDate: string; // YYYY-MM-DD
  status: GoalStatus;
  pillarId: string; // Mandatory parent link
  outcome?: GoalOutcome;
}

export interface MonthlyGoal {
  id: string;
  title: string;
  monthStart: string; // YYYY-MM-01
  status: GoalStatus;
  longTermGoalId: string; // Mandatory parent link
  outcome?: GoalOutcome;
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
  isTopPriority?: boolean; // Daily Top 3 anchor
  energyLevel: EnergyRequirement;
  recurrence?: RecurrenceRule;
  recurrenceSpawned?: boolean;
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
  recurrence?: RecurrenceRule;
  recurrenceSpawned?: boolean;
  reminderMinutesBefore?: number;
  notes?: string;
  voiceTranscript?: string;
  createdAt: string;
}

/**
 * Time-bound local calendar event (e.g., appointment, meeting, family dinner).
 * Appears on Calendar views and Today's Schedule without affecting strategic goal roll-ups.
 */
export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM (24h, required)
  endTime?: string; // HH:MM (24h, optional)
  recurrence?: RecurrenceRule;
  location?: string;
  notes?: string;
  colorHex: string;
  reminderMinutesBefore?: number;
  createdAt: string;
}

/**
 * 2-minute daily reflection stored strictly on-device and surfaced in Weekly/Monthly Reviews.
 */
export interface DailyReflection {
  date: string; // YYYY-MM-DD (unique key per day)
  note: string;
  mood: ReflectionMood;
  updatedAt: string;
}

/**
 * Identity-level behavioral commitment (how you want to show up, distinct from finishable goals).
 */
export interface PersonalCommitment {
  id: string;
  pillarId: string;
  title: string;
  note?: string;
  honoredDates: string[]; // YYYY-MM-DD dates marked honored (zero streak punishment)
  createdAt: string;
}

/**
 * Local log of completed Calm Focus Timer sessions used in the Life Alignment Report.
 */
export interface FocusSessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  targetTitle: string;
  kind: 'goal' | 'todo' | 'event' | 'free';
  pillarId?: string;
  completedAt: string;
}

export interface VoiceTriageItem {
  id: string;
  transcript: string;
  capturedAt: string;
  energyLevel: EnergyRequirement;
}

export interface GoalStoreData {
  version: number;
  onboardingCompleted?: boolean;
  pillars: LifePillar[];
  longTermGoals: LongTermGoal[];
  monthlyGoals: MonthlyGoal[];
  weeklyGoals: WeeklyGoal[];
  dailyGoals: DailyGoal[];
  todoLists: TodoList[];
  todos: TodoItem[];
  events: CalendarEvent[];
  reflections: DailyReflection[];
  commitments: PersonalCommitment[];
  dailyIntentions: Record<string, string>;
  focusSessions: FocusSessionLog[];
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
