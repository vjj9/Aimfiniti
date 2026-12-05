export interface UpcomingReminder {
  id: string;
  title: string;
  subtitle: string;
  scheduledTime: string;
  kind: 'goal' | 'todo';
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export async function requestLocalReminderPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function fireLocalNotification(title: string, body: string): void {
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

export function getReminderLabel(minutesBefore?: number): string {
  if (minutesBefore === undefined) return 'No reminder';
  if (minutesBefore === 0) return 'At scheduled time';
  if (minutesBefore === 15) return '15 min before';
  if (minutesBefore === 30) return '30 min before';
  if (minutesBefore === 60) return '1 hour before';
  return `${minutesBefore} min before`;
}
