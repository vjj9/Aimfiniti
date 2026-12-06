import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { CalendarEvent, DailyGoal, TodoItem } from '../types/goals';
import {
  addDays,
  doesRecurringEventMatchDate,
  formatTime12h,
  getTodayKey,
} from './dates';

export interface UpcomingReminder {
  id: string;
  title: string;
  subtitle: string;
  scheduledTime: string;
  kind: 'goal' | 'todo';
}

export function isNativeNotificationSupported(): boolean {
  return Capacitor.isNativePlatform();
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (isNativeNotificationSupported()) return 'default';
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export async function checkLocalReminderPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (isNativeNotificationSupported()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'default';
    }
  }
  return getNotificationPermission();
}

export async function requestLocalReminderPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (isNativeNotificationSupported()) {
    try {
      const status = await LocalNotifications.requestPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'denied';
    }
  }

  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function fireLocalNotification(title: string, body: string): void {
  if (isNativeNotificationSupported()) return; // Native OS delivers scheduled notifications directly
  if (!isBrowserNotificationSupported()) return;
  if (window.Notification.permission !== 'granted') return;
  try {
    new window.Notification(title, {
      body,
      icon: '/pwa-192x192.png',
    });
  } catch {
    // Ignore notification display failures in sandboxed environments
  }
}

function generateNotificationId(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    const ch = key.charCodeAt(i);
    hash = (hash << 5) - hash + ch;
    hash = hash & hash;
  }
  return Math.abs(hash) || 1;
}

function parseLocalDateTime(dateKey: string, timeStr: string, minutesBefore: number): Date | null {
  const dateParts = dateKey.split('-').map(Number);
  const timeParts = timeStr.split(':').map(Number);
  if (
    dateParts.length !== 3 ||
    timeParts.length !== 2 ||
    dateParts.some(Number.isNaN) ||
    timeParts.some(Number.isNaN)
  ) {
    return null;
  }
  const [year, month, day] = dateParts;
  const [hour, minute] = timeParts;
  const scheduled = new Date(year, month - 1, day, hour, minute, 0, 0);
  scheduled.setMinutes(scheduled.getMinutes() - minutesBefore);
  return scheduled;
}

/**
 * Syncs all upcoming incomplete goal & to-do reminders to native iOS/Android
 * OS local notifications (100% on-device, works when app is closed).
 */
export async function syncNativeLocalReminders(
  dailyGoals: DailyGoal[],
  todos: TodoItem[],
  events: CalendarEvent[] = []
): Promise<void> {
  if (!isNativeNotificationSupported()) return;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }

    const now = Date.now();
    const notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule: { at: Date; allowWhileIdle: boolean };
      sound: string;
    }> = [];

    for (const g of dailyGoals) {
      if (g.isCompleted || !g.scheduledTime || g.reminderMinutesBefore === undefined) continue;
      const fireAt = parseLocalDateTime(g.scheduledDate, g.scheduledTime, g.reminderMinutesBefore);
      if (!fireAt || fireAt.getTime() <= now) continue;

      notifications.push({
        id: generateNotificationId(`goal-${g.id}-${g.scheduledDate}-${g.scheduledTime}`),
        title: `Goal · ${formatTime12h(g.scheduledTime)}`,
        body: g.title,
        schedule: { at: fireAt, allowWhileIdle: true },
        sound: 'default',
      });
    }

    for (const t of todos) {
      if (t.isCompleted || !t.dueDate || !t.scheduledTime || t.reminderMinutesBefore === undefined) {
        continue;
      }
      const fireAt = parseLocalDateTime(t.dueDate, t.scheduledTime, t.reminderMinutesBefore);
      if (!fireAt || fireAt.getTime() <= now) continue;

      notifications.push({
        id: generateNotificationId(`todo-${t.id}-${t.dueDate}-${t.scheduledTime}`),
        title: `To-do · ${formatTime12h(t.scheduledTime)}`,
        body: t.title,
        schedule: { at: fireAt, allowWhileIdle: true },
        sound: 'default',
      });
    }

    const todayKey = getTodayKey();
    for (const ev of events) {
      if (ev.reminderMinutesBefore === undefined) continue;
      let targetDate: string | null = null;
      if (!ev.recurrence || ev.recurrence === 'none') {
        targetDate = ev.date;
      } else {
        for (let offset = 0; offset <= 31; offset++) {
          const candidateDate = addDays(todayKey, offset);
          if (doesRecurringEventMatchDate(ev.date, ev.recurrence, candidateDate)) {
            const candidateFireAt = parseLocalDateTime(
              candidateDate,
              ev.startTime,
              ev.reminderMinutesBefore
            );
            if (candidateFireAt && candidateFireAt.getTime() > now) {
              targetDate = candidateDate;
              break;
            }
          }
        }
      }
      if (!targetDate) continue;
      const fireAt = parseLocalDateTime(targetDate, ev.startTime, ev.reminderMinutesBefore);
      if (!fireAt || fireAt.getTime() <= now) continue;

      notifications.push({
        id: generateNotificationId(`event-${ev.id}-${targetDate}-${ev.startTime}`),
        title: `Event · ${formatTime12h(ev.startTime)}`,
        body: ev.location ? `${ev.title} · ${ev.location}` : ev.title,
        schedule: { at: fireAt, allowWhileIdle: true },
        sound: 'default',
      });
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // Graceful no-op if native notification scheduling fails
  }
}

export function getReminderLabel(minutesBefore?: number): string {
  if (minutesBefore === undefined) return 'No reminder';
  if (minutesBefore === 0) return 'At scheduled time';
  if (minutesBefore === 15) return '15 min before';
  if (minutesBefore === 30) return '30 min before';
  if (minutesBefore === 60) return '1 hour before';
  return `${minutesBefore} min before`;
}
