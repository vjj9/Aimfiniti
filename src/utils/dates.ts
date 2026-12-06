export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + delta);
  return toDateKey(date);
}

export function addMonths(dateKey: string, delta: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(1);
  date.setMonth(date.getMonth() + delta);
  return toDateKey(date);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function getWeekStartKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const day = d.getDay(); // 0 Sun, 1 Mon...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toDateKey(d);
}

export function getMonthStartKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

export function getNextMonthStartKey(monthStartKey: string): string {
  const d = parseDateKey(monthStartKey);
  d.setMonth(d.getMonth() + 1, 1);
  return toDateKey(d);
}

export function getWeekDays(anchorDateKey: string): Array<{
  dateKey: string;
  shortDay: string;
  dayNumber: number;
  isToday: boolean;
}> {
  const start = getWeekStartKey(anchorDateKey);
  const today = getTodayKey();
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return Array.from({ length: 7 }, (_, i) => {
    const dateKey = addDays(start, i);
    const d = parseDateKey(dateKey);
    return {
      dateKey,
      shortDay: dayNames[i],
      dayNumber: d.getDate(),
      isToday: dateKey === today,
    };
  });
}

/**
 * Returns 42 calendar cells (6 full Mon–Sun weeks) covering the month of `anchorDateKey`.
 */
export function getMonthGridDays(anchorDateKey: string): Array<{
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}> {
  const monthStart = getMonthStartKey(anchorDateKey);
  const monthIndex = parseDateKey(monthStart).getMonth();
  const gridStart = getWeekStartKey(monthStart);
  const today = getTodayKey();

  return Array.from({ length: 42 }, (_, i) => {
    const dateKey = addDays(gridStart, i);
    const d = parseDateKey(dateKey);
    return {
      dateKey,
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
      isToday: dateKey === today,
    };
  });
}

export function formatLongDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatShortDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthLabel(monthStartKey: string): string {
  const d = parseDateKey(monthStartKey);
  return d.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatWeekRange(weekStartKey: string): string {
  const endKey = addDays(weekStartKey, 6);
  return `${formatShortDate(weekStartKey)} – ${formatShortDate(endKey)}`;
}

export function formatTime12h(time24?: string): string {
  if (!time24 || !time24.includes(':')) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function daysBetween(earlierKey: string, laterKey: string): number {
  const a = parseDateKey(earlierKey).getTime();
  const b = parseDateKey(laterKey).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function isDateInWeek(dateKey: string, weekStartKey: string): boolean {
  const diff = daysBetween(weekStartKey, dateKey);
  return diff >= 0 && diff <= 6;
}

export function getNextRecurrenceDate(
  dateKey: string,
  rule: 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly'
): string {
  if (rule === 'daily') return addDays(dateKey, 1);
  if (rule === 'weekly') return addDays(dateKey, 7);
  if (rule === 'weekdays') {
    let next = addDays(dateKey, 1);
    let dow = parseDateKey(next).getDay();
    while (dow === 0 || dow === 6) {
      next = addDays(next, 1);
      dow = parseDateKey(next).getDay();
    }
    return next;
  }
  if (rule === 'monthly') {
    const d = parseDateKey(dateKey);
    const originalDay = d.getDate();
    const targetMonth = d.getMonth() + 1;
    const targetYear = d.getFullYear() + Math.floor(targetMonth / 12);
    const normalizedMonth = targetMonth % 12;
    const daysInTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
    return toDateKey(new Date(targetYear, normalizedMonth, Math.min(originalDay, daysInTargetMonth)));
  }
  return dateKey;
}

export function doesRecurringEventMatchDate(
  startDateKey: string,
  rule: 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | undefined,
  targetDateKey: string
): boolean {
  if (targetDateKey === startDateKey) return true;
  if (!rule || rule === 'none') return false;
  if (targetDateKey < startDateKey) return false;

  const start = parseDateKey(startDateKey);
  const target = parseDateKey(targetDateKey);

  if (rule === 'daily') return true;
  if (rule === 'weekdays') {
    const dow = target.getDay();
    return dow >= 1 && dow <= 5;
  }
  if (rule === 'weekly') {
    return target.getDay() === start.getDay();
  }
  if (rule === 'monthly') {
    const startDay = start.getDate();
    const daysInTargetMonth = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    return target.getDate() === Math.min(startDay, daysInTargetMonth);
  }
  return false;
}

export function getRecurrenceLabel(
  rule?: 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly'
): string {
  switch (rule) {
    case 'daily':
      return 'Daily';
    case 'weekdays':
      return 'Weekdays';
    case 'weekly':
      return 'Weekly';
    case 'monthly':
      return 'Monthly';
    default:
      return '';
  }
}
