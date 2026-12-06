import React, { useMemo, useState } from 'react';
import {
  Bell,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from 'lucide-react';
import { CalendarEvent, CalendarViewMode, DailyGoal, TodoItem } from '../types/goals';
import { useGoalStore } from '../store/useGoalStore';
import {
  addDays,
  addMonths,
  doesRecurringEventMatchDate,
  formatLongDate,
  formatMonthLabel,
  formatShortDate,
  formatTime12h,
  formatWeekRange,
  getMonthGridDays,
  getMonthStartKey,
  getRecurrenceLabel,
  getTodayKey,
  getWeekDays,
  getWeekStartKey,
} from '../utils/dates';
import {
  checkLocalReminderPermission,
  getNotificationPermission,
  requestLocalReminderPermission,
  syncNativeLocalReminders,
} from '../utils/localReminders';

interface CalendarViewProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onOpenNewEvent: (presetDate: string, presetTime?: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onOpenNewDaily: (presetDate: string, presetTime?: string) => void;
  onEditDaily: (daily: DailyGoal) => void;
  onOpenNewTodo: (presetDate: string, presetTime?: string) => void;
  onEditTodo: (todo: TodoItem) => void;
}

interface UnifiedDayItem {
  id: string;
  kind: 'event' | 'goal' | 'todo';
  title: string;
  subtitle: string;
  colorHex: string;
  scheduledTime?: string;
  endTime?: string;
  isCompleted: boolean;
  hasReminder: boolean;
  recurrenceLabel?: string;
  event?: CalendarEvent;
  goal?: DailyGoal;
  todo?: TodoItem;
}

const DEFAULT_DAY_HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6:00 AM to 10:00 PM

function formatTimeRange(start?: string, end?: string): string {
  if (!start) return '';
  if (end) return `${formatTime12h(start)} – ${formatTime12h(end)}`;
  return formatTime12h(start);
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  selectedDate,
  onSelectDate,
  onOpenNewEvent,
  onEditEvent,
  onOpenNewDaily,
  onEditDaily,
  onOpenNewTodo,
  onEditTodo,
}) => {
  const {
    data,
    resolveDailyLineage,
    toggleDailyGoalCompletion,
    toggleTodoCompletion,
    addEvent,
  } = useGoalStore();

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());

  // Inline quick-add timed event state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('09:00');

  React.useEffect(() => {
    void checkLocalReminderPermission().then((perm) => setNotifPerm(perm));
  }, []);

  const todayKey = getTodayKey();
  const listMap = useMemo(
    () => new Map(data.todoLists.map((l) => [l.id, l])),
    [data.todoLists]
  );

  const monthGrid = useMemo(() => getMonthGridDays(selectedDate), [selectedDate]);
  const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate]);

  // Index all events (including recurring projections across visible dates), goals, and due todos
  const itemsByDate = useMemo(() => {
    const map = new Map<string, UnifiedDayItem[]>();

    const push = (dateKey: string, item: UnifiedDayItem) => {
      if (!map.has(dateKey)) map.set(dateKey, []);
      map.get(dateKey)!.push(item);
    };

    const visibleDateKeys = new Set<string>([selectedDate]);
    for (const cell of monthGrid) visibleDateKeys.add(cell.dateKey);
    for (const wd of weekDays) visibleDateKeys.add(wd.dateKey);

    for (const ev of data.events) {
      const recLabel = getRecurrenceLabel(ev.recurrence);
      if (!ev.recurrence || ev.recurrence === 'none') {
        push(ev.date, {
          id: `ev-${ev.id}`,
          kind: 'event',
          title: ev.title,
          subtitle: ev.location || 'Event',
          colorHex: ev.colorHex || '#2F5E7A',
          scheduledTime: ev.startTime,
          endTime: ev.endTime,
          isCompleted: false,
          hasReminder: ev.reminderMinutesBefore !== undefined,
          recurrenceLabel: recLabel || undefined,
          event: ev,
        });
      } else {
        for (const dateKey of visibleDateKeys) {
          if (doesRecurringEventMatchDate(ev.date, ev.recurrence, dateKey)) {
            push(dateKey, {
              id: `ev-${ev.id}-${dateKey}`,
              kind: 'event',
              title: ev.title,
              subtitle: ev.location || 'Event',
              colorHex: ev.colorHex || '#2F5E7A',
              scheduledTime: ev.startTime,
              endTime: ev.endTime,
              isCompleted: false,
              hasReminder: ev.reminderMinutesBefore !== undefined,
              recurrenceLabel: recLabel || undefined,
              event: ev,
            });
          }
        }
      }
    }

    for (const d of data.dailyGoals) {
      const lineage = resolveDailyLineage(d);
      if (!lineage) continue;
      push(d.scheduledDate, {
        id: `g-${d.id}`,
        kind: 'goal',
        title: d.title,
        subtitle: lineage.pillar.name,
        colorHex: lineage.pillar.colorHex,
        scheduledTime: d.scheduledTime,
        isCompleted: d.isCompleted,
        hasReminder: d.reminderMinutesBefore !== undefined,
        recurrenceLabel: getRecurrenceLabel(d.recurrence) || undefined,
        goal: d,
      });
    }

    for (const t of data.todos) {
      if (!t.dueDate) continue;
      const list = listMap.get(t.listId);
      push(t.dueDate, {
        id: `t-${t.id}`,
        kind: 'todo',
        title: t.title,
        subtitle: list ? `${list.name} to-do` : 'To-do',
        colorHex: list?.colorHex || '#647281',
        scheduledTime: t.scheduledTime,
        isCompleted: t.isCompleted,
        hasReminder: t.reminderMinutesBefore !== undefined,
        recurrenceLabel: getRecurrenceLabel(t.recurrence) || undefined,
        todo: t,
      });
    }

    for (const [key, list] of map.entries()) {
      list.sort((a, b) => {
        if (a.scheduledTime && b.scheduledTime) {
          return a.scheduledTime.localeCompare(b.scheduledTime);
        }
        if (a.scheduledTime) return -1;
        if (b.scheduledTime) return 1;
        const kindRank = { event: 0, goal: 1, todo: 2 };
        return kindRank[a.kind] - kindRank[b.kind];
      });
      map.set(key, list);
    }

    return map;
  }, [
    data.events,
    data.dailyGoals,
    data.todos,
    resolveDailyLineage,
    listMap,
    monthGrid,
    weekDays,
    selectedDate,
  ]);

  const selectedDayItems = itemsByDate.get(selectedDate) || [];

  // Ensure Day View always includes any early-morning (<6 AM) or late-night (11 PM) timed items
  const visibleDayHours = useMemo(() => {
    const hourSet = new Set<number>(DEFAULT_DAY_HOURS);
    for (const item of selectedDayItems) {
      if (!item.scheduledTime) continue;
      const h = Number(item.scheduledTime.split(':')[0]);
      if (!Number.isNaN(h) && h >= 0 && h <= 23) {
        hourSet.add(h);
      }
    }
    return Array.from(hourSet).sort((a, b) => a - b);
  }, [selectedDayItems]);

  const handleStep = (direction: -1 | 1) => {
    if (viewMode === 'day') {
      onSelectDate(addDays(selectedDate, direction));
    } else if (viewMode === 'week') {
      onSelectDate(addDays(selectedDate, direction * 7));
    } else {
      onSelectDate(addMonths(selectedDate, direction));
    }
  };

  const periodHeading = (() => {
    if (viewMode === 'day') return formatLongDate(selectedDate);
    if (viewMode === 'week') return formatWeekRange(getWeekStartKey(selectedDate));
    return formatMonthLabel(getMonthStartKey(selectedDate));
  })();

  const handleEnableReminders = async () => {
    const result = await requestLocalReminderPermission();
    setNotifPerm(result);
    if (result === 'granted') {
      void syncNativeLocalReminders(data.dailyGoals, data.todos, data.events);
    }
  };

  const handleQuickAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim() || !quickTime) return;
    addEvent({
      title: quickTitle.trim(),
      date: selectedDate,
      startTime: quickTime,
      reminderMinutesBefore: 15,
    });
    setQuickTitle('');
  };

  const toggleItem = (item: UnifiedDayItem) => {
    if (item.goal) toggleDailyGoalCompletion(item.goal.id);
    else if (item.todo) toggleTodoCompletion(item.todo.id);
  };

  const openEditor = (item: UnifiedDayItem) => {
    if (item.event) onEditEvent(item.event);
    else if (item.goal) onEditDaily(item.goal);
    else if (item.todo) onEditTodo(item.todo);
  };

  const renderQuickEventForm = () => (
    <form
      onSubmit={handleQuickAddEvent}
      className="px-4 py-3 border-b border-[#EFF2F6] bg-[#FAFBFD] flex flex-wrap sm:flex-nowrap items-center gap-2"
    >
      <input
        type="time"
        aria-label="Event start time"
        value={quickTime}
        onChange={(e) => setQuickTime(e.target.value)}
        required
        className="min-h-[40px] w-[112px] shrink-0 rounded-xl border border-[#D8DFE8] bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#17212B] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30"
      />
      <input
        type="text"
        aria-label="Event title"
        value={quickTitle}
        onChange={(e) => setQuickTitle(e.target.value)}
        placeholder="Add event at this time…"
        className="min-h-[40px] flex-1 min-w-[140px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-1.5 text-xs text-[#17212B] placeholder:text-[#94A0AD] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30"
      />
      <button
        type="submit"
        disabled={!quickTitle.trim() || !quickTime}
        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] disabled:opacity-40 whitespace-nowrap shrink-0"
      >
        Add
      </button>
    </form>
  );

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-28 lg:pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E4E8EE]">
        <div>
          <p className="text-xs font-medium text-[#5B6775] mb-1">
            100% On-Device Calendar · Events, Goals &amp; Scheduled To-Dos
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#17212B]">
            {periodHeading}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Local Reminders Permission Control */}
          {notifPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={handleEnableReminders}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                notifPerm === 'granted'
                  ? 'border-[#C5DFD3] bg-[#EEF6F2] text-[#23523F]'
                  : 'border-[#DCE2EA] bg-white text-[#45515E] hover:bg-[#F5F7FA]'
              }`}
              title="Local device notifications only — zero cloud sync"
            >
              <Bell size={13} />
              <span>
                {notifPerm === 'granted'
                  ? 'Local reminders on'
                  : notifPerm === 'denied'
                    ? 'Reminders blocked'
                    : 'Enable reminders'}
              </span>
            </button>
          )}

          {/* Day / Week / Month Switcher */}
          <div
            className="inline-flex items-center p-1 bg-[#ECEFF3] rounded-xl"
            role="tablist"
            aria-label="Calendar view mode"
          >
            {(['day', 'week', 'month'] as CalendarViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={viewMode === mode}
                onClick={() => setViewMode(mode)}
                className={`px-3.5 py-1.5 min-h-[34px] text-xs font-medium rounded-lg transition-colors capitalize whitespace-nowrap ${
                  viewMode === mode
                    ? 'bg-white text-[#17212B] shadow-2xs'
                    : 'text-[#5B6775] hover:text-[#17212B]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Period Navigation & Quick Schedule Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label={`Previous ${viewMode}`}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white border border-[#E4E8EE] text-[#354250] hover:bg-[#F5F7FA]"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => onSelectDate(todayKey)}
            className="min-h-[40px] px-3.5 rounded-xl bg-white border border-[#E4E8EE] text-xs font-medium text-[#17212B] hover:bg-[#F5F7FA] whitespace-nowrap"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label={`Next ${viewMode}`}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white border border-[#E4E8EE] text-[#354250] hover:bg-[#F5F7FA]"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenNewEvent(selectedDate)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus size={14} />
            <span>Add Event</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenNewDaily(selectedDate)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-[#D8DFE8] text-xs font-medium text-[#1F2B38] hover:bg-[#F5F7FA] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus size={14} />
            <span>Goal</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenNewTodo(selectedDate)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-[#D8DFE8] text-xs font-medium text-[#1F2B38] hover:bg-[#F5F7FA] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus size={14} />
            <span>To-Do</span>
          </button>
        </div>
      </div>

      {/* MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            {/* Weekday Header */}
            <div className="grid grid-cols-7 border-b border-[#EFF2F6] bg-[#FAFBFD]">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div
                  key={d}
                  className="py-2.5 text-center text-[11px] font-medium text-[#6B7785]"
                >
                  {d}
                </div>
              ))}
            </div>

            {/* 6x7 Date Cells */}
            <div className="grid grid-cols-7 divide-x divide-y divide-[#F0F3F7]">
              {monthGrid.map((cell) => {
                const items = itemsByDate.get(cell.dateKey) || [];
                const isSelected = cell.dateKey === selectedDate;
                const eventItems = items.filter((i) => i.kind === 'event');
                const goalItems = items.filter((i) => i.kind === 'goal');
                const todoItems = items.filter((i) => i.kind === 'todo');

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => onSelectDate(cell.dateKey)}
                    className={`min-w-0 overflow-hidden min-h-[72px] sm:min-h-[96px] p-1 sm:p-2 text-left flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2F5E7A]/40 ${
                      isSelected
                        ? 'bg-[#F0F6FA]'
                        : cell.inCurrentMonth
                          ? 'bg-white hover:bg-[#FAFBFD]'
                          : 'bg-[#FAFBFD] text-[#A2AEB9]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-mono tabular-nums flex items-center justify-center ${
                          cell.isToday
                            ? 'bg-[#18222F] text-white font-semibold'
                            : isSelected
                              ? 'font-semibold text-[#17212B]'
                              : cell.inCurrentMonth
                                ? 'text-[#354250]'
                                : 'text-[#A2AEB9]'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>
                      {items.length > 0 && (
                        <span className="text-[10px] font-mono tabular-nums text-[#8A96A4] hidden sm:inline">
                          {items.length}
                        </span>
                      )}
                    </div>

                    {/* Compact preview markers on desktop, micro dots on mobile */}
                    <div className="mt-1 space-y-0.5 w-full overflow-hidden">
                      <div className="hidden sm:block space-y-0.5">
                        {items.slice(0, 2).map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-1 text-[10px] leading-tight truncate text-[#3E4C59]"
                          >
                            <span
                              className={`shrink-0 ${
                                item.kind === 'event'
                                  ? 'w-1.5 h-1.5 rounded-full ring-1 ring-offset-1 ring-current'
                                  : item.kind === 'goal'
                                    ? 'w-1.5 h-1.5 rounded-full'
                                    : 'w-1.5 h-1.5 rounded-[2px]'
                              }`}
                              style={{ backgroundColor: item.colorHex, color: item.colorHex }}
                            />
                            <span className={item.isCompleted ? 'line-through opacity-55 truncate' : 'truncate'}>
                              {item.scheduledTime ? `${formatTime12h(item.scheduledTime)} ` : ''}
                              {item.title}
                            </span>
                          </div>
                        ))}
                        {items.length > 2 && (
                          <p className="text-[10px] text-[#7D8A97] pl-2.5">
                            +{items.length - 2} more
                          </p>
                        )}
                      </div>

                      <div className="flex sm:hidden items-center gap-1 flex-wrap pt-1">
                        {eventItems.slice(0, 2).map((ev) => (
                          <span
                            key={ev.id}
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: ev.colorHex }}
                          />
                        ))}
                        {goalItems.slice(0, 2).map((g) => (
                          <span
                            key={g.id}
                            className="w-1.5 h-1.5 rounded-full opacity-75"
                            style={{ backgroundColor: g.colorHex }}
                          />
                        ))}
                        {todoItems.slice(0, 2).map((t) => (
                          <span
                            key={t.id}
                            className="w-1.5 h-1.5 rounded-[2px] bg-[#7D8A97]"
                          />
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Inspector for Selected Date */}
          <aside className="lg:col-span-4 rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFF2F6] flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#17212B]">
                  {formatShortDate(selectedDate)}
                </h2>
                <p className="text-xs text-[#647281]">
                  {selectedDayItems.length} scheduled item{selectedDayItems.length === 1 ? '' : 's'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('day')}
                className="text-xs font-medium text-[#2F5E7A] hover:underline whitespace-nowrap"
              >
                Day timeline →
              </button>
            </div>

            {/* Quick-Add Event at Specific Time */}
            {renderQuickEventForm()}

            {selectedDayItems.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-xs text-[#6B7785]">Nothing scheduled on this day yet.</p>
                <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onOpenNewEvent(selectedDate)}
                    className="text-xs font-medium text-[#18222F] hover:underline"
                  >
                    + Add Event
                  </button>
                  <span className="text-[#BCC5D0]">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenNewDaily(selectedDate)}
                    className="text-xs font-medium text-[#2F5E7A] hover:underline"
                  >
                    + Add Goal
                  </button>
                  <span className="text-[#BCC5D0]">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenNewTodo(selectedDate)}
                    className="text-xs font-medium text-[#2F5E7A] hover:underline"
                  >
                    + Add To-Do
                  </button>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-[#F1F4F8]">
                {selectedDayItems.map((item) => (
                  <li key={item.id} className="px-4 py-3 flex items-start gap-2.5">
                    {item.kind === 'event' ? (
                      <span
                        className="min-w-[34px] min-h-[34px] -ml-1.5 -mt-1 flex items-center justify-center shrink-0"
                        style={{ color: item.colorHex }}
                        aria-hidden="true"
                      >
                        <CalendarClock size={16} />
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleItem(item)}
                        aria-label={`Toggle ${item.title}`}
                        className="min-w-[34px] min-h-[34px] -ml-1.5 -mt-1 flex items-center justify-center shrink-0"
                      >
                        <span
                          className={`w-4 h-4 border flex items-center justify-center ${
                            item.kind === 'goal' ? 'rounded-full' : 'rounded-[4px]'
                          } ${
                            item.isCompleted
                              ? 'bg-[#2E9A74] border-[#2E9A74] text-white'
                              : 'border-[#8A96A4] bg-white'
                          }`}
                        >
                          {item.isCompleted && <Check size={10} strokeWidth={3} />}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditor(item)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <p
                        className={`text-sm leading-snug ${
                          item.isCompleted
                            ? 'line-through text-[#8D99A6]'
                            : 'text-[#17212B] font-medium'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-[#6B7785] mt-0.5 flex items-center gap-1.5 flex-wrap">
                        {item.scheduledTime && (
                          <>
                            <span className="font-mono tabular-nums text-[#3F4D5C]">
                              {formatTimeRange(item.scheduledTime, item.endTime)}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span style={{ color: item.colorHex }}>{item.subtitle}</span>
                        {item.recurrenceLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.recurrenceLabel}</span>
                          </>
                        )}
                        {item.hasReminder && (
                          <>
                            <span aria-hidden="true">·</span>
                            <Bell size={11} />
                          </>
                        )}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}

      {/* WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const items = itemsByDate.get(day.dateKey) || [];
            const isSelected = day.dateKey === selectedDate;
            return (
              <div
                key={day.dateKey}
                className={`rounded-2xl bg-white border overflow-hidden flex flex-col ${
                  isSelected ? 'border-[#2F5E7A]' : 'border-[#E4E8EE]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectDate(day.dateKey);
                    setViewMode('day');
                  }}
                  className={`px-3 py-3 border-b border-[#EFF2F6] flex md:flex-col items-center justify-between md:items-start gap-1 text-left ${
                    day.isToday ? 'bg-[#F1F6FA]' : 'bg-[#FAFBFD]'
                  }`}
                >
                  <span className="text-[11px] font-medium text-[#647281]">{day.shortDay}</span>
                  <span
                    className={`text-base font-semibold font-mono tabular-nums ${
                      day.isToday ? 'text-[#2F5E7A]' : 'text-[#17212B]'
                    }`}
                  >
                    {day.dayNumber}
                  </span>
                </button>

                <div className="p-2.5 flex-1 space-y-2 min-h-[140px]">
                  {items.length === 0 ? (
                    <p className="text-[11px] text-[#94A0AD] py-2">Open day</p>
                  ) : (
                    items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openEditor(item)}
                        className="w-full text-left p-2 rounded-xl bg-[#F7F9FB] hover:bg-[#EFF3F7] transition-colors space-y-0.5"
                      >
                        {item.scheduledTime && (
                          <p className="text-[10px] font-mono tabular-nums text-[#5B6775]">
                            {formatTimeRange(item.scheduledTime, item.endTime)}
                          </p>
                        )}
                        <p
                          className={`text-xs leading-snug line-clamp-2 ${
                            item.isCompleted
                              ? 'line-through text-[#8D99A6]'
                              : 'text-[#17212B] font-medium'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-[10px] truncate" style={{ color: item.colorHex }}>
                          {item.subtitle}
                        </p>
                      </button>
                    ))
                  )}
                </div>

                <div className="px-2.5 py-2 border-t border-[#F2F5F8] flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenNewEvent(day.dateKey)}
                    className="text-[11px] font-medium text-[#18222F] hover:underline"
                  >
                    + Event
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenNewDaily(day.dateKey)}
                    className="text-[11px] font-medium text-[#2F5E7A] hover:underline"
                  >
                    + Goal
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DAY TIMELINE VIEW */}
      {viewMode === 'day' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Hourly Timeline (6 AM – 10 PM + any earlier/later scheduled hours) */}
          <div className="lg:col-span-8 rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EFF2F6] flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#17212B]">Daily Schedule</h2>
              <span className="text-xs text-[#6B7785]">Tap any hour to add an event</span>
            </div>

            {/* Quick-Add Event at Any Exact Minute */}
            {renderQuickEventForm()}

            <div className="divide-y divide-[#F1F4F8]">
              {visibleDayHours.map((hour) => {
                const hourPrefix = `${String(hour).padStart(2, '0')}:`;
                const slotItems = selectedDayItems.filter((item) =>
                  item.scheduledTime?.startsWith(hourPrefix)
                );
                const presetTime = `${String(hour).padStart(2, '0')}:00`;

                return (
                  <div
                    key={hour}
                    className="px-4 sm:px-5 py-2.5 flex items-start gap-3 sm:gap-4 hover:bg-[#FAFBFD] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenNewEvent(selectedDate, presetTime)}
                      className="w-16 shrink-0 min-h-[36px] text-left text-xs font-mono tabular-nums text-[#647281] hover:text-[#17212B] pt-1"
                      title={`Add event at ${formatTime12h(presetTime)}`}
                    >
                      {formatTime12h(presetTime)}
                    </button>

                    <div className="flex-1 min-w-0">
                      {slotItems.length === 0 ? (
                        <div className="flex items-center justify-between gap-2 min-h-[36px]">
                          <button
                            type="button"
                            onClick={() => onOpenNewEvent(selectedDate, presetTime)}
                            className="min-h-[36px] flex-1 text-left text-xs text-[#8A96A4] hover:text-[#18222F] transition-colors"
                          >
                            + Add event
                          </button>
                          <div className="hidden sm:flex items-center gap-2 text-xs text-[#73808E]">
                            <button
                              type="button"
                              onClick={() => onOpenNewDaily(selectedDate, presetTime)}
                              className="hover:text-[#2F5E7A] hover:underline whitespace-nowrap"
                            >
                              + Goal
                            </button>
                            <span className="text-[#CBD3DC]">·</span>
                            <button
                              type="button"
                              onClick={() => onOpenNewTodo(selectedDate, presetTime)}
                              className="hover:text-[#17212B] hover:underline whitespace-nowrap"
                            >
                              + To-Do
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {slotItems.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#F5F8FA] border border-[#E6ECF2]"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {item.kind === 'event' ? (
                                  <span
                                    className="min-w-[32px] min-h-[32px] -ml-1 flex items-center justify-center shrink-0"
                                    style={{ color: item.colorHex }}
                                    aria-hidden="true"
                                  >
                                    <CalendarClock size={16} />
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => toggleItem(item)}
                                    aria-label={`Toggle ${item.title}`}
                                    className="min-w-[32px] min-h-[32px] -ml-1 flex items-center justify-center shrink-0"
                                  >
                                    <span
                                      className={`w-4 h-4 border flex items-center justify-center ${
                                        item.kind === 'goal' ? 'rounded-full' : 'rounded-[4px]'
                                      } ${
                                        item.isCompleted
                                          ? 'bg-[#2E9A74] border-[#2E9A74] text-white'
                                          : 'border-[#7E8A97] bg-white'
                                      }`}
                                    >
                                      {item.isCompleted && <Check size={10} strokeWidth={3} />}
                                    </span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openEditor(item)}
                                  className="text-left min-w-0"
                                >
                                  <p
                                    className={`text-sm font-medium leading-snug ${
                                      item.isCompleted
                                        ? 'line-through text-[#8D99A6]'
                                        : 'text-[#17212B]'
                                    }`}
                                  >
                                    {item.title}
                                  </p>
                                  <p className="text-xs text-[#647281] mt-0.5 flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono tabular-nums">
                                      {formatTimeRange(item.scheduledTime, item.endTime)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span style={{ color: item.colorHex }}>{item.subtitle}</span>
                                    {item.recurrenceLabel && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{item.recurrenceLabel}</span>
                                      </>
                                    )}
                                    {item.hasReminder && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <Bell size={11} />
                                      </>
                                    )}
                                  </p>
                                </button>
                              </div>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => onOpenNewEvent(selectedDate, presetTime)}
                            className="text-[11px] font-medium text-[#2F5E7A] hover:underline pl-1"
                          >
                            + Add another event in this hour
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Flexible / Anytime Items for This Day */}
          <aside className="lg:col-span-4 rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFF2F6]">
              <h2 className="text-sm font-semibold text-[#17212B]">Anytime on this day</h2>
              <p className="text-xs text-[#647281] mt-0.5">
                Tap an item to assign a specific time slot or reminder.
              </p>
            </div>

            {selectedDayItems.filter((i) => !i.scheduledTime).length === 0 ? (
              <p className="px-5 py-6 text-xs text-[#6B7785]">
                Every item on this day already has a scheduled time slot.
              </p>
            ) : (
              <ul className="divide-y divide-[#F1F4F8]">
                {selectedDayItems
                  .filter((i) => !i.scheduledTime)
                  .map((item) => (
                    <li
                      key={item.id}
                      className="px-5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p
                          className={`text-sm truncate ${
                            item.isCompleted
                              ? 'line-through text-[#8D99A6]'
                              : 'text-[#17212B] font-medium'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-xs text-[#6B7785] mt-0.5" style={{ color: item.colorHex }}>
                          {item.subtitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditor(item)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#DCE2EA] text-xs font-medium text-[#2F5E7A] hover:bg-[#F0F5F8] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Clock size={12} />
                        <span>Set time</span>
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};
