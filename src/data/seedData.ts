import {
  CalendarEvent,
  DailyReflection,
  FocusSessionLog,
  GoalStoreData,
  PersonalCommitment,
  TodoItem,
  TodoList,
} from '../types/goals';
import { addDays, getMonthStartKey, getTodayKey, getWeekStartKey } from '../utils/dates';

export const PILLAR_COLOR_PALETTE = [
  { name: 'Sage Emerald', hex: '#2F7D63' },
  { name: 'Ocean Slate', hex: '#2F5E7A' },
  { name: 'Serene Plum', hex: '#7C5891' },
  { name: 'Warm Terracotta', hex: '#B25E4A' },
  { name: 'Ochre Gold', hex: '#A67538' },
  { name: 'Deep Teal', hex: '#2E7D8B' },
  { name: 'Pine Olive', hex: '#4E6E4F' },
  { name: 'Dusty Indigo', hex: '#4F5A8A' },
];

export function createDefaultTodoLists(): TodoList[] {
  return [
    { id: 'list-personal', name: 'Personal', colorHex: '#2F5E7A', sortOrder: 0 },
    { id: 'list-errands', name: 'Errands', colorHex: '#A67538', sortOrder: 1 },
    { id: 'list-home', name: 'Home', colorHex: '#2F7D63', sortOrder: 2 },
    { id: 'list-admin', name: 'Admin', colorHex: '#7C5891', sortOrder: 3 },
  ];
}

export function createDefaultTodos(today: string): TodoItem[] {
  const tomorrow = addDays(today, 1);
  const inTwoDays = addDays(today, 2);
  const nowIso = new Date().toISOString();

  return [
    {
      id: 'td-1',
      title: 'Pick up groceries & fresh produce',
      listId: 'list-errands',
      isCompleted: false,
      dueDate: today,
      scheduledTime: '11:30',
      durationMinutes: 45,
      priority: 'high',
      reminderMinutesBefore: 15,
      createdAt: nowIso,
    },
    {
      id: 'td-2',
      title: 'Pay monthly electricity bill',
      listId: 'list-admin',
      isCompleted: false,
      dueDate: today,
      priority: 'normal',
      recurrence: 'monthly',
      createdAt: nowIso,
    },
    {
      id: 'td-3',
      title: 'Schedule car maintenance service',
      listId: 'list-errands',
      isCompleted: false,
      dueDate: today,
      priority: 'low',
      createdAt: nowIso,
    },
    {
      id: 'td-4',
      title: 'Return package at neighborhood drop-off',
      listId: 'list-errands',
      isCompleted: false,
      dueDate: tomorrow,
      scheduledTime: '13:00',
      durationMinutes: 20,
      priority: 'normal',
      createdAt: nowIso,
    },
    {
      id: 'td-5',
      title: 'Book six-month dentist checkup',
      listId: 'list-personal',
      isCompleted: false,
      dueDate: inTwoDays,
      priority: 'low',
      createdAt: nowIso,
    },
    {
      id: 'td-6',
      title: 'Replace kitchen water filter cartridge',
      listId: 'list-home',
      isCompleted: true,
      completedAt: nowIso,
      dueDate: today,
      priority: 'low',
      createdAt: nowIso,
    },
  ];
}

export function createDefaultEvents(today: string): CalendarEvent[] {
  const tomorrow = addDays(today, 1);
  const nowIso = new Date().toISOString();

  return [
    {
      id: 'ev-1',
      title: 'Family time — evening walk',
      date: today,
      startTime: '16:00',
      endTime: '17:00',
      recurrence: 'weekly',
      location: 'Neighborhood park',
      colorHex: '#B25E4A',
      reminderMinutesBefore: 15,
      createdAt: nowIso,
    },
    {
      id: 'ev-2',
      title: 'Dentist appointment',
      date: tomorrow,
      startTime: '10:30',
      endTime: '11:15',
      location: 'Oak Street Dental',
      colorHex: '#2F5E7A',
      reminderMinutesBefore: 30,
      createdAt: nowIso,
    },
  ];
}

export function createDefaultReflections(today: string): DailyReflection[] {
  const yesterday = addDays(today, -1);
  return [
    {
      date: yesterday,
      mood: 'grateful',
      note: 'Started the morning with ten quiet minutes before opening my phone, got an easy run in, and cooked dinner unhurried.',
      updatedAt: `${yesterday}T21:15:00`,
    },
  ];
}

export function createDefaultCommitments(today: string): PersonalCommitment[] {
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);
  const nowIso = new Date().toISOString();

  return [
    {
      id: 'cm-1',
      pillarId: 'pillar-spirituality',
      title: 'Begin each morning with 5 minutes of quiet gratitude before checking screens',
      note: 'A calm anchor before the noise of the day begins.',
      honoredDates: [twoDaysAgo, yesterday],
      createdAt: nowIso,
    },
    {
      id: 'cm-2',
      pillarId: 'pillar-family',
      title: 'Keep phones in the hallway basket during family dinner',
      note: 'Full presence matters more than inbox zero.',
      honoredDates: [yesterday],
      createdAt: nowIso,
    },
    {
      id: 'cm-3',
      pillarId: 'pillar-health',
      title: 'Step outside into natural daylight before noon',
      honoredDates: [twoDaysAgo, yesterday],
      createdAt: nowIso,
    },
  ];
}

export function createDefaultDailyIntentions(today: string): Record<string, string> {
  return {
    [today]: 'Move calmly through my top three steps and stay fully present at dinner.',
  };
}

export function createDefaultFocusSessions(today: string): FocusSessionLog[] {
  const yesterday = addDays(today, -1);
  return [
    {
      id: 'fs-1',
      date: yesterday,
      minutes: 25,
      targetTitle: 'Sketch sectioned query grouping for Daily → Pillar roll-ups',
      kind: 'goal',
      pillarId: 'pillar-craft',
      completedAt: `${yesterday}T10:30:00`,
    },
    {
      id: 'fs-2',
      date: yesterday,
      minutes: 15,
      targetTitle: 'Morning quiet stillness & gratitude journaling',
      kind: 'goal',
      pillarId: 'pillar-spirituality',
      completedAt: `${yesterday}T06:50:00`,
    },
  ];
}

export function createSeedData(onboardingCompleted = true): GoalStoreData {
  const today = getTodayKey();
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);
  const tomorrow = addDays(today, 1);
  const weekStart = getWeekStartKey(today);
  const monthStart = getMonthStartKey(today);

  const nextYearDate = addDays(today, 270);
  const sixMonthDate = addDays(today, 180);
  const nineMonthDate = addDays(today, 240);

  return {
    version: 5,
    onboardingCompleted,
    pillars: [
      {
        id: 'pillar-spirituality',
        name: 'Spirituality',
        colorHex: '#7C5891',
        iconName: 'sunrise',
        sortOrder: 0,
      },
      {
        id: 'pillar-health',
        name: 'Health & Vitality',
        colorHex: '#2F7D63',
        iconName: 'heart',
        sortOrder: 1,
      },
      {
        id: 'pillar-craft',
        name: 'Craft & Career',
        colorHex: '#2F5E7A',
        iconName: 'briefcase',
        sortOrder: 2,
      },
      {
        id: 'pillar-family',
        name: 'Family & Presence',
        colorHex: '#B25E4A',
        iconName: 'users',
        sortOrder: 3,
      },
      {
        id: 'pillar-finance',
        name: 'Financial Calm',
        colorHex: '#A67538',
        iconName: 'wallet',
        sortOrder: 4,
      },
      {
        id: 'pillar-creative',
        name: 'Personal Growth',
        colorHex: '#2E7D8B',
        iconName: 'sprout',
        sortOrder: 5,
      },
    ],
    longTermGoals: [
      {
        id: 'lt-inner-stillness',
        title: 'Cultivate daily stillness, prayer/meditation & grounded gratitude',
        targetDate: nextYearDate,
        status: 'active',
        pillarId: 'pillar-spirituality',
        outcome: {
          startingValue: 0,
          currentValue: 18,
          targetValue: 100,
          unit: 'quiet mornings',
          history: [{ date: yesterday, value: 18 }],
        },
      },
      {
        id: 'lt-half-marathon',
        title: 'Run an autumn half marathon with steady aerobic base',
        targetDate: nextYearDate,
        status: 'active',
        pillarId: 'pillar-health',
        outcome: {
          startingValue: 0,
          currentValue: 64,
          targetValue: 250,
          unit: 'km logged',
          history: [{ date: yesterday, value: 64 }],
        },
      },
      {
        id: 'lt-product-ship',
        title: 'Ship independent local-first iOS & Android companion app',
        targetDate: sixMonthDate,
        status: 'active',
        pillarId: 'pillar-craft',
      },
      {
        id: 'lt-family-rhythm',
        title: 'Protect unhurried weekly rituals with family',
        targetDate: nextYearDate,
        status: 'active',
        pillarId: 'pillar-family',
      },
      {
        id: 'lt-emergency-runway',
        title: 'Build 12-month calm cash runway & simplified portfolio',
        targetDate: nineMonthDate,
        status: 'active',
        pillarId: 'pillar-finance',
        outcome: {
          startingValue: 0,
          currentValue: 4,
          targetValue: 12,
          unit: 'months runway',
          history: [{ date: yesterday, value: 4 }],
        },
      },
      {
        id: 'lt-essay-collection',
        title: 'Read 12 meaningful books on wisdom, craft & attention',
        targetDate: nextYearDate,
        status: 'active',
        pillarId: 'pillar-creative',
        outcome: {
          startingValue: 0,
          currentValue: 3,
          targetValue: 12,
          unit: 'books',
          history: [{ date: yesterday, value: 3 }],
        },
      },
    ],
    monthlyGoals: [
      {
        id: 'mo-quiet-mornings',
        title: 'Practice 20 unhurried mornings of stillness & reflection',
        monthStart,
        status: 'active',
        longTermGoalId: 'lt-inner-stillness',
        outcome: {
          startingValue: 0,
          currentValue: 9,
          targetValue: 20,
          unit: 'mornings',
        },
      },
      {
        id: 'mo-aerobic-base',
        title: 'Log 80 km of conversational Zone 2 movement & mobility',
        monthStart,
        status: 'active',
        longTermGoalId: 'lt-half-marathon',
        outcome: {
          startingValue: 0,
          currentValue: 32,
          targetValue: 80,
          unit: 'km',
        },
      },
      {
        id: 'mo-swiftdata-core',
        title: 'Finalize offline persistence & voice triage architecture',
        monthStart,
        status: 'active',
        longTermGoalId: 'lt-product-ship',
      },
      {
        id: 'mo-unplugged-dinners',
        title: 'Host four screen-free family dinners & weekend walks',
        monthStart,
        status: 'active',
        longTermGoalId: 'lt-family-rhythm',
      },
      {
        id: 'mo-cashflow-audit',
        title: 'Automate monthly savings split & prune recurring subscriptions',
        monthStart,
        status: 'active',
        longTermGoalId: 'lt-emergency-runway',
      },
      {
        id: 'mo-essay-draft',
        title: 'Finish reading current book & capture ten timeless notes',
        monthStart,
        status: 'active',
        longTermGoalId: 'lt-essay-collection',
      },
    ],
    weeklyGoals: [
      {
        id: 'wk-morning-stillness',
        title: 'Five 10-minute morning stillness & gratitude sessions',
        weekStart,
        status: 'active',
        monthlyGoalId: 'mo-quiet-mornings',
      },
      {
        id: 'wk-zone2-runs',
        title: 'Complete 3 easy runs plus daily 10-minute hip mobility',
        weekStart,
        status: 'active',
        monthlyGoalId: 'mo-aerobic-base',
      },
      {
        id: 'wk-voice-triage',
        title: 'Ship on-device voice capture & hierarchy link flow',
        weekStart,
        status: 'active',
        monthlyGoalId: 'mo-swiftdata-core',
      },
      {
        id: 'wk-sunday-walk',
        title: 'Plan Sunday family trail walk & cook Thursday dinner together',
        weekStart,
        status: 'active',
        monthlyGoalId: 'mo-unplugged-dinners',
      },
      {
        id: 'wk-subscription-review',
        title: 'Review monthly bank statement & cancel unused tools',
        weekStart,
        status: 'active',
        monthlyGoalId: 'mo-cashflow-audit',
      },
      {
        id: 'wk-essay-outline',
        title: 'Read 70 pages calmly before bed (10 pages a night)',
        weekStart,
        status: 'active',
        monthlyGoalId: 'mo-essay-draft',
      },
    ],
    dailyGoals: [
      {
        id: 'dy-spirit-1',
        title: '10 minutes of quiet morning stillness, breath & gratitude',
        scheduledDate: today,
        scheduledTime: '06:45',
        durationMinutes: 15,
        isCompleted: false,
        isTopPriority: true,
        energyLevel: 'low',
        recurrence: 'daily',
        weeklyGoalId: 'wk-morning-stillness',
      },
      {
        id: 'dy-1',
        title: '10-minute morning hip mobility & slow walk outside',
        scheduledDate: today,
        scheduledTime: '07:30',
        durationMinutes: 25,
        isCompleted: true,
        completedAt: `${today}T08:15:00`,
        energyLevel: 'low',
        weeklyGoalId: 'wk-zone2-runs',
      },
      {
        id: 'dy-2',
        title: 'Easy 6 km Zone 2 neighborhood run before dusk',
        scheduledDate: today,
        scheduledTime: '17:00',
        durationMinutes: 45,
        reminderMinutesBefore: 15,
        isCompleted: false,
        energyLevel: 'high',
        weeklyGoalId: 'wk-zone2-runs',
      },
      {
        id: 'dy-3',
        title: 'Wire quick-assign Weekly Goal sheet for voice captures',
        scheduledDate: today,
        scheduledTime: '09:00',
        durationMinutes: 90,
        reminderMinutesBefore: 15,
        isCompleted: false,
        isTopPriority: true,
        energyLevel: 'high',
        weeklyGoalId: 'wk-voice-triage',
      },
      {
        id: 'dy-5',
        title: 'Leave phone in hallway basket during evening dinner',
        scheduledDate: today,
        scheduledTime: '18:30',
        durationMinutes: 60,
        isCompleted: false,
        isTopPriority: true,
        energyLevel: 'low',
        voiceTranscript: 'Remind me to leave my phone in the hallway basket before dinner tonight',
        weeklyGoalId: 'wk-sunday-walk',
      },
      {
        id: 'dy-6',
        title: 'Read 10 pages calmly before sleep with tea',
        scheduledDate: today,
        isCompleted: false,
        energyLevel: 'low',
        recurrence: 'daily',
        weeklyGoalId: 'wk-essay-outline',
      },
      {
        id: 'dy-7',
        title: 'Audit monthly SaaS card charges & flag two to cancel',
        scheduledDate: today,
        isCompleted: false,
        energyLevel: 'medium',
        weeklyGoalId: 'wk-subscription-review',
      },
      {
        id: 'dy-prev-spirit',
        title: '10 minutes of quiet morning stillness & reflection',
        scheduledDate: yesterday,
        scheduledTime: '06:45',
        isCompleted: true,
        completedAt: `${yesterday}T07:00:00`,
        energyLevel: 'low',
        weeklyGoalId: 'wk-morning-stillness',
      },
      {
        id: 'dy-prev-1',
        title: 'Easy 5 km conversational pace run around the park',
        scheduledDate: yesterday,
        scheduledTime: '17:00',
        isCompleted: true,
        completedAt: `${yesterday}T17:40:00`,
        energyLevel: 'medium',
        weeklyGoalId: 'wk-zone2-runs',
      },
      {
        id: 'dy-prev-2',
        title: 'Sketch sectioned query grouping for Daily → Pillar roll-ups',
        scheduledDate: yesterday,
        scheduledTime: '10:00',
        isCompleted: true,
        completedAt: `${yesterday}T11:20:00`,
        energyLevel: 'medium',
        weeklyGoalId: 'wk-voice-triage',
      },
      {
        id: 'dy-prev-3',
        title: 'Pick trailhead & pack thermos list for Sunday walk',
        scheduledDate: yesterday,
        isCompleted: false,
        energyLevel: 'low',
        weeklyGoalId: 'wk-sunday-walk',
      },
      {
        id: 'dy-prev-4',
        title: 'Export last month CSV from primary checking account',
        scheduledDate: twoDaysAgo,
        isCompleted: false,
        energyLevel: 'low',
        weeklyGoalId: 'wk-subscription-review',
      },
      {
        id: 'dy-prev-5',
        title: '10-minute evening stretch & foam roll calves',
        scheduledDate: twoDaysAgo,
        isCompleted: true,
        completedAt: `${twoDaysAgo}T20:10:00`,
        energyLevel: 'low',
        weeklyGoalId: 'wk-zone2-runs',
      },
      {
        id: 'dy-next-1',
        title: 'Review full weekly progress roll-up across all pillars',
        scheduledDate: tomorrow,
        scheduledTime: '09:30',
        durationMinutes: 30,
        isCompleted: false,
        energyLevel: 'low',
        weeklyGoalId: 'wk-voice-triage',
      },
    ],
    todoLists: createDefaultTodoLists(),
    todos: createDefaultTodos(today),
    events: createDefaultEvents(today),
    reflections: createDefaultReflections(today),
    commitments: createDefaultCommitments(today),
    dailyIntentions: createDefaultDailyIntentions(today),
    focusSessions: createDefaultFocusSessions(today),
    voiceTriage: [
      {
        id: 'vt-sample-1',
        transcript: 'Pick up fresh basil and tomatoes on the way home for Thursday family pasta',
        capturedAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
        energyLevel: 'low',
      },
    ],
  };
}
