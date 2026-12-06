import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { CalendarEvent, RecurrenceRule } from '../types/goals';
import { PILLAR_COLOR_PALETTE } from '../data/seedData';
import { useGoalStore } from '../store/useGoalStore';
import { getTodayKey } from '../utils/dates';

export interface EventEditorConfig {
  existing?: CalendarEvent;
  presetDate?: string;
  presetTime?: string;
}

interface EventEditorModalProps {
  config: EventEditorConfig | null;
  onClose: () => void;
}

function addMinutesToTime(timeStr: string, minutesToAdd: number): string {
  const parts = timeStr.split(':').map(Number);
  if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return '';
  const total = Math.min(23 * 60 + 59, parts[0] * 60 + parts[1] + minutesToAdd);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getDefaultStartTime(): string {
  const now = new Date();
  const nextHour = Math.min(23, now.getHours() + 1);
  return `${String(nextHour).padStart(2, '0')}:00`;
}

export const EventEditorModal: React.FC<EventEditorModalProps> = ({ config, onClose }) => {
  const { addEvent, updateEvent, deleteEvent } = useGoalStore();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('');
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [location, setLocation] = useState('');
  const [colorHex, setColorHex] = useState(PILLAR_COLOR_PALETTE[1].hex);
  const [reminderMinutes, setReminderMinutes] = useState<string>('15');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!config) return;
    if (config.existing) {
      setTitle(config.existing.title);
      setDate(config.existing.date);
      setStartTime(config.existing.startTime);
      setEndTime(config.existing.endTime || '');
      setRecurrence(config.existing.recurrence || 'none');
      setLocation(config.existing.location || '');
      setColorHex(config.existing.colorHex || PILLAR_COLOR_PALETTE[1].hex);
      setReminderMinutes(
        config.existing.reminderMinutesBefore !== undefined
          ? String(config.existing.reminderMinutesBefore)
          : ''
      );
      setNotes(config.existing.notes || '');
    } else {
      const initialStart = config.presetTime || getDefaultStartTime();
      setTitle('');
      setDate(config.presetDate || getTodayKey());
      setStartTime(initialStart);
      setEndTime(addMinutesToTime(initialStart, 60));
      setRecurrence('none');
      setLocation('');
      setColorHex(PILLAR_COLOR_PALETTE[1].hex);
      setReminderMinutes('15');
      setNotes('');
    }
  }, [config]);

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

  const applyDuration = (minutes: number) => {
    if (!startTime) return;
    setEndTime(addMinutesToTime(startTime, minutes));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date || !startTime) return;

    const parsedReminder = reminderMinutes === '' ? undefined : Number(reminderMinutes);
    const validEndTime = endTime && endTime > startTime ? endTime : undefined;
    const savedRecurrence = recurrence === 'none' ? undefined : recurrence;

    if (config.existing) {
      updateEvent(config.existing.id, {
        title: title.trim(),
        date,
        startTime,
        endTime: validEndTime,
        recurrence: savedRecurrence,
        location: location.trim() || undefined,
        colorHex,
        reminderMinutesBefore: parsedReminder,
        notes: notes.trim() || undefined,
      });
    } else {
      addEvent({
        title: title.trim(),
        date,
        startTime,
        endTime: validEndTime,
        recurrence: savedRecurrence,
        location: location.trim() || undefined,
        colorHex,
        reminderMinutesBefore: parsedReminder,
        notes: notes.trim() || undefined,
      });
    }
    onClose();
  };

  const handleDelete = () => {
    if (!config.existing) return;
    deleteEvent(config.existing.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#121A24]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-editor-title"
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
            <h2 id="event-editor-title" className="text-base font-semibold text-[#17212B]">
              {isEditing ? 'Edit Calendar Event' : 'New Calendar Event'}
            </h2>
            <p className="text-xs text-[#647281] mt-0.5">
              Schedule a specific time on your on-device calendar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#6E7A88] hover:text-[#17212B] hover:bg-[#F2F5F8]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div>
            <label
              htmlFor="event-title-input"
              className="block text-xs font-medium text-[#45515E] mb-1.5"
            >
              Event title
            </label>
            <input
              id="event-title-input"
              type="text"
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Dentist appointment, Kids soccer match, Team sync"
              className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2.5 text-sm text-[#17212B] placeholder:text-[#98A4B2] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30 focus:border-[#2F5E7A]"
            />
          </div>

          <div>
            <label
              htmlFor="event-date-input"
              className="block text-xs font-medium text-[#45515E] mb-1.5"
            >
              Date
            </label>
            <input
              id="event-date-input"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#17212B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="event-start-input"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                Start time
              </label>
              <input
                id="event-start-input"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#17212B]"
              />
            </div>

            <div>
              <label
                htmlFor="event-end-input"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                End time (optional)
              </label>
              <input
                id="event-end-input"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#17212B]"
              />
            </div>
          </div>

          {/* Quick duration presets */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#647281]">Quick duration</span>
            <div className="inline-flex items-center gap-1 p-1 bg-[#ECEFF3] rounded-xl">
              {[
                { label: '30m', mins: 30 },
                { label: '1h', mins: 60 },
                { label: '2h', mins: 120 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => applyDuration(opt.mins)}
                  className="min-h-[32px] px-3 py-1 text-xs font-medium rounded-lg text-[#354250] hover:bg-white hover:text-[#17212B] transition-colors whitespace-nowrap"
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setEndTime('')}
                className="min-h-[32px] px-2.5 py-1 text-xs text-[#647281] hover:bg-white hover:text-[#17212B] rounded-lg transition-colors whitespace-nowrap"
              >
                Clear
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="event-recurrence-select"
              className="block text-xs font-medium text-[#45515E] mb-1.5"
            >
              Repeat
            </label>
            <select
              id="event-recurrence-select"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="event-location-input"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                Location (optional)
              </label>
              <input
                id="event-location-input"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Downtown Clinic or Zoom"
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2 text-sm text-[#17212B] placeholder:text-[#98A4B2] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30"
              />
            </div>

            <div>
              <label
                htmlFor="event-reminder-select"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                Local device reminder
              </label>
              <select
                id="event-reminder-select"
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2.5 text-sm text-[#17212B]"
              >
                <option value="">No reminder</option>
                <option value="0">At event time</option>
                <option value="15">15 minutes before</option>
                <option value="30">30 minutes before</option>
                <option value="60">1 hour before</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#45515E] mb-2">Calendar color</span>
            <div className="flex items-center gap-2.5 flex-wrap">
              {PILLAR_COLOR_PALETTE.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => setColorHex(swatch.hex)}
                  aria-label={`Select ${swatch.name} color`}
                  aria-pressed={colorHex === swatch.hex}
                  className={`w-8 h-8 rounded-full transition-transform ${
                    colorHex === swatch.hex
                      ? 'ring-2 ring-offset-2 ring-[#18222F] scale-105'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="event-notes-input"
              className="block text-xs font-medium text-[#45515E] mb-1.5"
            >
              Notes (optional)
            </label>
            <textarea
              id="event-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Agenda, address, confirmation code, or reminder notes…"
              className="w-full rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2 text-sm text-[#17212B] placeholder:text-[#98A4B2] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30"
            />
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#EFF2F6] bg-[#FAFBFD] flex items-center justify-between gap-2.5">
          {isEditing ? (
            <button
              type="button"
              onClick={handleDelete}
              className="min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium text-[#B4434E] hover:bg-[#FBF1F2] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 size={15} />
              <span>Delete</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#5B6775] hover:text-[#17212B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || !date || !startTime}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#263549] disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              {isEditing ? 'Save Event' : 'Add Event'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
