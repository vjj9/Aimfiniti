import { GoalStoreData, TodoItem, TodoList } from '../types/goals';
import { addDays, getMonthStartKey, getTodayKey, getWeekStartKey } from '../utils/dates';

export const PILLAR_COLOR_PALETTE = [
  { name: 'Sage', hex: '#3B7A62' },
  { name: 'Ocean Slate', hex: '#2F5E7A' },
  { name: 'Ochre', hex: '#A67538' },
  { name: 'Clay Rose', hex: '#9E535D' },
  { name: 'Plum Slate', hex: '#68537A' },
  { name: 'Pine', hex: '#4B6B52' },
];

export function createDefaultTodoLists(): TodoList[] {
  return [
    { id: 'list-personal', name: 'Personal', colorHex: '#2F5E7A', sortOrder: 0 },
    { id: 'list-errands', name: 'Errands', colorHex: '#A67538', sortOrder: 1 },
    { id: 'list-home', name: 'Home', colorHex: '#3B7A62', sortOrder: 2 },
    { id: 'list-admin', name: 'Admin', colorHex: '#68537A', sortOrder: 3 },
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

export function createSeedData(): GoalStoreData {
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
    version: 2,
    pillars: [
      {
        id: 'pillar-health',
        name: 'Health & Vitality',
        colorHex: '#3B7A62',
        iconName: 'heart',
        sortOrder: 0,
      },
      {
        id: 'pillar-craft',
        name: 'Craft & Career',
        colorHex: '#2F5E7A',
        iconName: 'briefcase',
        sortOrder: 1,
      },
      {
        id: 'pillar-family',
        name: 'Family & Presence',
        colorHex: '#9E535D',
        iconName: 'home',
        sortOrder: 2,
      },
      {
        id: 'pillar-finance',
        name: 'Financial Calm',
        colorHex: '#A67538',
        iconName: 'wallet',
        sortOrder: 3,
      },
      {
        id: 'pillar-creative',
        name: 'Creative Depth',
        colorHex: '#68537A',
        iconName: 'feather',
        sortOrder: 4,
      },
    ],
    longTermGoals: [
      {
        id: 'lt-half-marathon',
        title: 'Run an autumn half marathon with steady aerobic base',
        targetDate: nextYearDate,
        status: 'active',
        pillarId: 'pillar-health',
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
      },
      {
        id: 'lt-essay-collection',
        title: 'Publish twelve quiet long-form essays on craft & attention',
        targetDate: nextYearDate,
        status: 'active',
        pillarId: 'pillar-creative',
      },
    ],
    monthlyGoals: [
      {
        id: 'mo-aerobic-base',
        title: 'Log 80 km of conversational Zone 2 movement & mobility',
        monthStart,
        status: 'active',
        longTermGoalId: 'lt-half-marathon',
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
        title: 'Draft & revise Essay #4 on calm software interfaces',
        monthStart,
        status: 'active',
        longTermGoalId: 'lt-essay-collection',
      },
    ],
    weeklyGoals: [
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
        title: 'Review Q4 bank statement & cancel unused tools',
        weekStart,
        status: 'active',
        monthlyGoalId: 'mo-cashflow-audit',
      },
      {
        id: 'wk-essay-outline',
        title: 'Outline section two & gather three visual interface references',
        weekStart,
        status: 'active',
        monthlyGoalId: 'mo-essay-draft',
      },
    ],
    dailyGoals: [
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
        energyLevel: 'high',
        weeklyGoalId: 'wk-voice-triage',
      },
      {
        id: 'dy-4',
        title: 'Write unit check for zero-orphan daily goal parent link',
        scheduledDate: today,
        isCompleted: false,
        energyLevel: 'medium',
        weeklyGoalId: 'wk-voice-triage',
      },
      {
        id: 'dy-5',
        title: 'Leave phone in hallway basket during evening dinner',
        scheduledDate: today,
        scheduledTime: '18:30',
        durationMinutes: 60,
        isCompleted: false,
        energyLevel: 'low',
        voiceTranscript: 'Remind me to leave my phone in the hallway basket before dinner tonight',
        weeklyGoalId: 'wk-sunday-walk',
      },
      {
        id: 'dy-6',
        title: 'Jot three quiet observations about calm apps in notebook',
        scheduledDate: today,
        isCompleted: false,
        energyLevel: 'low',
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
        title: 'Review full weekly progress roll-up across all five pillars',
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
