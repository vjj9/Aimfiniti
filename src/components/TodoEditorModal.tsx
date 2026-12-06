import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { RecurrenceRule, TodoItem, TodoPriority } from '../types/goals';
import { useGoalStore } from '../store/useGoalStore';
import { getTodayKey } from '../utils/dates';

export interface TodoEditorConfig {
  existing?: TodoItem;
  presetDate?: string;
  presetTime?: string;
  presetListId?: string;
}

interface TodoEditorModalProps {
  config: TodoEditorConfig | null;
  onClose: () => void;
}

export const TodoEditorModal: React.FC<TodoEditorModalProps> = ({ config, onClose }) => {
  const { data, addTodo, updateTodo } = useGoalStore();

  const [title, setTitle] = useState('');
  const [listId, setListId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [priority, setPriority] = useState<TodoPriority>('normal');
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [reminderMinutes, setReminderMinutes] = useState<string>('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!config) return;
    setTitle(config.existing?.title || '');
    setListId(
      config.existing?.listId || config.presetListId || data.todoLists[0]?.id || 'list-personal'
    );
    setDueDate(
      config.existing ? config.existing.dueDate || '' : config.presetDate ?? getTodayKey()
    );
    setScheduledTime(config.existing?.scheduledTime || config.presetTime || '');
    setPriority(config.existing?.priority || 'normal');
    setRecurrence(config.existing?.recurrence || 'none');
    setReminderMinutes(
      config.existing?.reminderMinutesBefore !== undefined
        ? String(config.existing.reminderMinutesBefore)
        : ''
    );
    setNotes(config.existing?.notes || '');
  }, [config, data.todoLists]);

  useEffect(() => {
    if (!config) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [config, onClose]);

  if (!config) return null;

  const isEditing = Boolean(config.existing);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const parsedReminder = reminderMinutes === '' ? undefined : Number(reminderMinutes);
    const savedRecurrence = recurrence === 'none' ? undefined : recurrence;

    if (config.existing) {
      updateTodo(config.existing.id, {
        title: title.trim(),
        listId,
        dueDate: dueDate || undefined,
        scheduledTime: scheduledTime || undefined,
        priority,
        recurrence: savedRecurrence,
        reminderMinutesBefore: parsedReminder,
        notes: notes.trim() || undefined,
      });
    } else {
      addTodo({
        title: title.trim(),
        listId,
        dueDate: dueDate || undefined,
        scheduledTime: scheduledTime || undefined,
        priority,
        recurrence: savedRecurrence,
        reminderMinutesBefore: parsedReminder,
        notes: notes.trim() || undefined,
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#121A24]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="todo-editor-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E8EE] shadow-xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-10 h-1.5 rounded-full bg-[#D3DAE2]" aria-hidden="true" />
        </div>

        <div className="px-5 py-4 border-b border-[#EFF2F6] flex items-center justify-between gap-4">
          <div>
            <h2 id="todo-editor-title" className="text-base font-semibold text-[#17212B]">
              {isEditing ? 'Edit To-Do Item' : 'New Independent To-Do'}
            </h2>
            <p className="text-xs text-[#647281] mt-0.5">
              Everyday errands stay separate from your strategic goal progress.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6E7A88] hover:text-[#17212B] hover:bg-[#F2F5F8]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div>
            <label
              htmlFor="todo-title-input"
              className="block text-xs font-medium text-[#45515E] mb-1.5"
            >
              Task
            </label>
            <input
              id="todo-title-input"
              type="text"
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Pick up groceries or pay electricity bill"
              className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2.5 text-sm text-[#17212B] placeholder:text-[#98A4B2] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30 focus:border-[#2F5E7A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="todo-list-select"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                List
              </label>
              <select
                id="todo-list-select"
                value={listId}
                onChange={(e) => setListId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2.5 text-sm text-[#17212B]"
              >
                {data.todoLists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#45515E] mb-1.5">Priority</span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#ECEFF3] rounded-xl">
                {(['low', 'normal', 'high'] as TodoPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`min-h-[36px] px-2 py-1 text-xs font-medium rounded-lg transition-colors capitalize ${
                      priority === p
                        ? 'bg-white text-[#17212B] shadow-2xs'
                        : 'text-[#5B6775] hover:text-[#17212B]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="todo-due-input"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                Due date (optional)
              </label>
              <input
                id="todo-due-input"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#17212B]"
              />
            </div>

            <div>
              <label
                htmlFor="todo-time-input"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                Time slot (optional)
              </label>
              <input
                id="todo-time-input"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#17212B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="todo-recurrence-select"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                Repeat
              </label>
              <select
                id="todo-recurrence-select"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrenceRule)}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2.5 text-sm text-[#17212B]"
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Every day</option>
                <option value="weekdays">Weekdays (Mon–Fri)</option>
                <option value="weekly">Every week</option>
                <option value="monthly">Every month</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="todo-reminder-select"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                Local device reminder
              </label>
              <select
                id="todo-reminder-select"
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(e.target.value)}
                disabled={!scheduledTime}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2.5 text-sm text-[#17212B] disabled:opacity-50"
              >
                <option value="">
                  {scheduledTime ? 'No reminder' : 'Set time first'}
                </option>
                <option value="0">At scheduled time</option>
                <option value="15">15 minutes before</option>
                <option value="30">30 minutes before</option>
                <option value="60">1 hour before</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="todo-notes-input"
              className="block text-xs font-medium text-[#45515E] mb-1.5"
            >
              Notes (optional)
            </label>
            <textarea
              id="todo-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Store details, confirmation numbers, or checklist notes…"
              className="w-full rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2 text-sm text-[#17212B] placeholder:text-[#98A4B2] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30"
            />
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#EFF2F6] bg-[#FAFBFD] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#5B6775] hover:text-[#17212B]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!title.trim()}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#263549] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            {isEditing ? 'Save Changes' : 'Add To-Do'}
          </button>
        </div>
      </form>
    </div>
  );
};
