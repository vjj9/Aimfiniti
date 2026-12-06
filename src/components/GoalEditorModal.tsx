import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  DailyGoal,
  EnergyRequirement,
  GoalOutcome,
  GoalStatus,
  LifePillar,
  LongTermGoal,
  MonthlyGoal,
  PillarIconName,
  RecurrenceRule,
  WeeklyGoal,
} from '../types/goals';
import { PILLAR_COLOR_PALETTE } from '../data/seedData';
import { useGoalStore } from '../store/useGoalStore';
import {
  addDays,
  getMonthStartKey,
  getTodayKey,
  getWeekStartKey,
} from '../utils/dates';
import { PILLAR_ICON_OPTIONS, PillarIcon } from './PillarIcon';

export type GoalEditorConfig =
  | { kind: 'pillar'; existing?: LifePillar }
  | { kind: 'longTerm'; existing?: LongTermGoal; presetPillarId?: string }
  | {
      kind: 'monthly';
      existing?: MonthlyGoal;
      presetLongTermId?: string;
      presetMonthStart?: string;
    }
  | {
      kind: 'weekly';
      existing?: WeeklyGoal;
      presetMonthlyId?: string;
      presetWeekStart?: string;
    }
  | {
      kind: 'daily';
      existing?: DailyGoal;
      presetWeeklyId?: string;
      presetDate?: string;
      presetTime?: string;
      presetTitle?: string;
      promoteFromTodoId?: string;
    };

interface GoalEditorModalProps {
  config: GoalEditorConfig | null;
  onClose: () => void;
}

export const GoalEditorModal: React.FC<GoalEditorModalProps> = ({ config, onClose }) => {
  const {
    data,
    resolveWeeklyLineage,
    addPillar,
    updatePillar,
    addLongTermGoal,
    updateLongTermGoal,
    addMonthlyGoal,
    updateMonthlyGoal,
    addWeeklyGoal,
    updateWeeklyGoal,
    addDailyGoal,
    updateDailyGoal,
    deleteTodo,
  } = useGoalStore();

  const [title, setTitle] = useState('');
  const [parentId, setParentId] = useState('');
  const [dateValue, setDateValue] = useState('');
  const [timeValue, setTimeValue] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState('');
  const [status, setStatus] = useState<GoalStatus>('active');
  const [energyLevel, setEnergyLevel] = useState<EnergyRequirement>('medium');
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [colorHex, setColorHex] = useState(PILLAR_COLOR_PALETTE[0].hex);
  const [iconName, setIconName] = useState<PillarIconName>('compass');
  const [outcomeEnabled, setOutcomeEnabled] = useState(false);
  const [outcomeCurrent, setOutcomeCurrent] = useState('0');
  const [outcomeTarget, setOutcomeTarget] = useState('');
  const [outcomeUnit, setOutcomeUnit] = useState('');

  const todayKey = getTodayKey();

  useEffect(() => {
    if (!config) return;
    if (config.kind === 'pillar') {
      setTitle(config.existing?.name || '');
      setColorHex(config.existing?.colorHex || PILLAR_COLOR_PALETTE[0].hex);
      setIconName(config.existing?.iconName || 'compass');
    } else if (config.kind === 'longTerm') {
      setTitle(config.existing?.title || '');
      setParentId(
        config.existing?.pillarId || config.presetPillarId || data.pillars[0]?.id || ''
      );
      setDateValue(config.existing?.targetDate || addDays(todayKey, 180));
      setStatus(config.existing?.status || 'active');
      const out = config.existing?.outcome;
      setOutcomeEnabled(Boolean(out));
      setOutcomeCurrent(out ? String(out.currentValue) : '0');
      setOutcomeTarget(out ? String(out.targetValue) : '');
      setOutcomeUnit(out ? out.unit : '');
    } else if (config.kind === 'monthly') {
      setTitle(config.existing?.title || '');
      setParentId(
        config.existing?.longTermGoalId ||
          config.presetLongTermId ||
          data.longTermGoals[0]?.id ||
          ''
      );
      setDateValue(
        config.existing?.monthStart || config.presetMonthStart || getMonthStartKey(todayKey)
      );
      setStatus(config.existing?.status || 'active');
      const out = config.existing?.outcome;
      setOutcomeEnabled(Boolean(out));
      setOutcomeCurrent(out ? String(out.currentValue) : '0');
      setOutcomeTarget(out ? String(out.targetValue) : '');
      setOutcomeUnit(out ? out.unit : '');
    } else if (config.kind === 'weekly') {
      setTitle(config.existing?.title || '');
      setParentId(
        config.existing?.monthlyGoalId ||
          config.presetMonthlyId ||
          data.monthlyGoals[0]?.id ||
          ''
      );
      setDateValue(
        config.existing?.weekStart || config.presetWeekStart || getWeekStartKey(todayKey)
      );
      setStatus(config.existing?.status || 'active');
    } else if (config.kind === 'daily') {
      setTitle(config.existing?.title || config.presetTitle || '');
      setParentId(
        config.existing?.weeklyGoalId ||
          config.presetWeeklyId ||
          data.weeklyGoals.find((w) => w.status === 'active')?.id ||
          data.weeklyGoals[0]?.id ||
          ''
      );
      setDateValue(config.existing?.scheduledDate || config.presetDate || todayKey);
      setTimeValue(config.existing?.scheduledTime || config.presetTime || '');
      setReminderMinutes(
        config.existing?.reminderMinutesBefore !== undefined
          ? String(config.existing.reminderMinutesBefore)
          : ''
      );
      setEnergyLevel(config.existing?.energyLevel || 'low');
      setRecurrence(config.existing?.recurrence || 'none');
    }
  }, [
    config,
    data.pillars,
    data.longTermGoals,
    data.monthlyGoals,
    data.weeklyGoals,
    todayKey,
  ]);

  useEffect(() => {
    if (!config) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [config, onClose]);

  const resolvedDailyParent = useMemo(() => {
    if (!config || config.kind !== 'daily' || !parentId) return null;
    return resolveWeeklyLineage(parentId);
  }, [config, parentId, resolveWeeklyLineage]);

  if (!config) return null;

  const isEditing = Boolean(config.existing);

  const headingByKind: Record<GoalEditorConfig['kind'], string> = {
    pillar: isEditing ? 'Edit Life Compass Pillar' : 'New Life Compass Pillar',
    longTerm: isEditing ? 'Edit Long-Term Goal' : 'New Long-Term Goal',
    monthly: isEditing ? 'Edit Monthly Milestone' : 'New Monthly Milestone',
    weekly: isEditing ? 'Edit Weekly Focus' : 'New Weekly Focus',
    daily: isEditing
      ? 'Edit Daily Goal'
      : config.kind === 'daily' && config.promoteFromTodoId
        ? 'Link Task to Weekly Goal'
        : 'New Linked Daily Goal',
  };

  const canSave =
    title.trim().length > 0 && (config.kind === 'pillar' || parentId.trim().length > 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;

    const buildOutcome = (existingOutcome?: GoalOutcome): GoalOutcome | undefined => {
      if (!outcomeEnabled) return undefined;
      const targetNum = Number(outcomeTarget);
      const currentNum = Number(outcomeCurrent || 0);
      if (!Number.isFinite(targetNum) || targetNum <= 0 || !outcomeUnit.trim()) {
        return undefined;
      }
      return {
        startingValue: existingOutcome?.startingValue ?? 0,
        currentValue: Number.isFinite(currentNum) && currentNum >= 0 ? currentNum : 0,
        targetValue: targetNum,
        unit: outcomeUnit.trim(),
        history: existingOutcome?.history,
      };
    };

    if (config.kind === 'pillar') {
      if (config.existing) {
        updatePillar(config.existing.id, { name: title.trim(), colorHex, iconName });
      } else {
        addPillar({ name: title.trim(), colorHex, iconName });
      }
    } else if (config.kind === 'longTerm') {
      const outcome = buildOutcome(config.existing?.outcome);
      if (config.existing) {
        updateLongTermGoal(config.existing.id, {
          title: title.trim(),
          pillarId: parentId,
          targetDate: dateValue,
          status,
          outcome,
        });
      } else {
        addLongTermGoal({
          title: title.trim(),
          pillarId: parentId,
          targetDate: dateValue,
          outcome,
        });
      }
    } else if (config.kind === 'monthly') {
      const normalizedMonth = dateValue.length >= 7 ? `${dateValue.slice(0, 7)}-01` : dateValue;
      const outcome = buildOutcome(config.existing?.outcome);
      if (config.existing) {
        updateMonthlyGoal(config.existing.id, {
          title: title.trim(),
          longTermGoalId: parentId,
          monthStart: normalizedMonth,
          status,
          outcome,
        });
      } else {
        addMonthlyGoal({
          title: title.trim(),
          longTermGoalId: parentId,
          monthStart: normalizedMonth,
          outcome,
        });
      }
    } else if (config.kind === 'weekly') {
      const normalizedWeek = getWeekStartKey(dateValue || todayKey);
      if (config.existing) {
        updateWeeklyGoal(config.existing.id, {
          title: title.trim(),
          monthlyGoalId: parentId,
          weekStart: normalizedWeek,
          status,
        });
      } else {
        addWeeklyGoal({
          title: title.trim(),
          monthlyGoalId: parentId,
          weekStart: normalizedWeek,
        });
      }
    } else if (config.kind === 'daily') {
      const parsedReminder = reminderMinutes === '' ? undefined : Number(reminderMinutes);
      const savedRecurrence = recurrence === 'none' ? undefined : recurrence;
      if (config.existing) {
        updateDailyGoal(config.existing.id, {
          title: title.trim(),
          weeklyGoalId: parentId,
          scheduledDate: dateValue || todayKey,
          scheduledTime: timeValue || undefined,
          reminderMinutesBefore: timeValue ? parsedReminder : undefined,
          energyLevel,
          recurrence: savedRecurrence,
        });
      } else {
        addDailyGoal({
          title: title.trim(),
          weeklyGoalId: parentId,
          scheduledDate: dateValue || todayKey,
          scheduledTime: timeValue || undefined,
          reminderMinutesBefore: timeValue ? parsedReminder : undefined,
          energyLevel,
          recurrence: savedRecurrence,
        });
        if (config.promoteFromTodoId) {
          deleteTodo(config.promoteFromTodoId);
        }
      }
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#121A24]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-editor-title"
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
          <h2 id="goal-editor-title" className="text-base font-semibold text-[#17212B]">
            {headingByKind[config.kind]}
          </h2>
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
          {/* Title / Name */}
          <div>
            <label
              htmlFor="goal-title-input"
              className="block text-xs font-medium text-[#45515E] mb-1.5"
            >
              {config.kind === 'pillar' ? 'Pillar name' : 'Title'}
            </label>
            <input
              id="goal-title-input"
              type="text"
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                config.kind === 'pillar'
                  ? 'e.g., Health & Vitality'
                  : config.kind === 'daily'
                    ? 'e.g., 15-minute morning stretch'
                    : 'Write a clear, calm objective'
              }
              className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2.5 text-sm text-[#17212B] placeholder:text-[#98A4B2] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30 focus:border-[#2F5E7A]"
            />
          </div>

          {/* Pillar Color & Icon Picker */}
          {config.kind === 'pillar' && (
            <>
              <div>
                <span className="block text-xs font-medium text-[#45515E] mb-2">
                  Mineral color token
                </span>
                <div className="flex flex-wrap gap-2">
                  {PILLAR_COLOR_PALETTE.map((swatch) => (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() => setColorHex(swatch.hex)}
                      aria-label={swatch.name}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                        colorHex === swatch.hex
                          ? 'border-[#18222F] bg-[#F5F7FA] text-[#17212B]'
                          : 'border-[#E4E8EE] text-[#5B6775] hover:border-[#C5CDD8]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span>{swatch.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#45515E] mb-2">Icon</span>
                <div className="grid grid-cols-5 gap-2">
                  {PILLAR_ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.name}
                      type="button"
                      onClick={() => setIconName(opt.name)}
                      className={`min-h-[44px] rounded-xl border flex flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
                        iconName === opt.name
                          ? 'border-[#18222F] bg-[#F4F7FA] text-[#17212B] font-medium'
                          : 'border-[#E4E8EE] text-[#647281] hover:border-[#C5CDD8]'
                      }`}
                    >
                      <PillarIcon name={opt.name} size={16} color={colorHex} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Mandatory Parent Selector */}
          {config.kind !== 'pillar' && (
            <div>
              <label
                htmlFor="goal-parent-select"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                {config.kind === 'longTerm' && 'Parent Life Compass Pillar (required)'}
                {config.kind === 'monthly' && 'Parent Long-Term Goal (required)'}
                {config.kind === 'weekly' && 'Parent Monthly Milestone (required)'}
                {config.kind === 'daily' && 'Parent Weekly Focus (required — no orphan goals)'}
              </label>

              <select
                id="goal-parent-select"
                required
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2.5 text-sm text-[#17212B] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30 focus:border-[#2F5E7A]"
              >
                {config.kind === 'longTerm' &&
                  data.pillars.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}

                {config.kind === 'monthly' &&
                  data.longTermGoals.map((lt) => {
                    const p = data.pillars.find((pil) => pil.id === lt.pillarId);
                    return (
                      <option key={lt.id} value={lt.id}>
                        {p ? `${p.name} · ` : ''}
                        {lt.title}
                      </option>
                    );
                  })}

                {config.kind === 'weekly' &&
                  data.monthlyGoals.map((mo) => {
                    const lt = data.longTermGoals.find((g) => g.id === mo.longTermGoalId);
                    const p = lt ? data.pillars.find((pil) => pil.id === lt.pillarId) : undefined;
                    return (
                      <option key={mo.id} value={mo.id}>
                        {p ? `${p.name} · ` : ''}
                        {mo.title}
                      </option>
                    );
                  })}

                {config.kind === 'daily' &&
                  data.weeklyGoals.map((wk) => {
                    const lineage = resolveWeeklyLineage(wk.id);
                    return (
                      <option key={wk.id} value={wk.id}>
                        {lineage ? `${lineage.pillar.name} · ` : ''}
                        {wk.title}
                      </option>
                    );
                  })}
              </select>

              {config.kind === 'daily' && resolvedDailyParent && (
                <div className="mt-2.5 px-3.5 py-2.5 rounded-xl bg-[#F6F8FA] border border-[#E8ECF1]">
                  <p className="text-[11px] font-medium text-[#647281]">
                    Resolved upward alignment
                  </p>
                  <p className="text-xs text-[#283544] mt-1 leading-relaxed">
                    <span
                      className="font-semibold"
                      style={{ color: resolvedDailyParent.pillar.colorHex }}
                    >
                      {resolvedDailyParent.pillar.name}
                    </span>
                    {' → '}
                    {resolvedDailyParent.longTerm.title}
                    {' → '}
                    {resolvedDailyParent.monthly.title}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Date / Time / Energy / Status */}
          {config.kind !== 'pillar' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="goal-date-input"
                  className="block text-xs font-medium text-[#45515E] mb-1.5"
                >
                  {config.kind === 'longTerm' && 'Target date'}
                  {config.kind === 'monthly' && 'Month'}
                  {config.kind === 'weekly' && 'Week of'}
                  {config.kind === 'daily' && 'Scheduled date'}
                </label>
                {config.kind === 'monthly' ? (
                  <input
                    id="goal-date-input"
                    type="month"
                    value={dateValue.slice(0, 7)}
                    onChange={(e) => setDateValue(`${e.target.value}-01`)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#17212B]"
                  />
                ) : (
                  <input
                    id="goal-date-input"
                    type="date"
                    value={dateValue}
                    onChange={(e) => setDateValue(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#17212B]"
                  />
                )}
              </div>

              {config.kind === 'daily' ? (
                <div>
                  <span className="block text-xs font-medium text-[#45515E] mb-1.5">
                    Energy requirement
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-[#ECEFF3] rounded-xl">
                    {(['low', 'medium', 'high'] as EnergyRequirement[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setEnergyLevel(lvl)}
                        className={`min-h-[36px] px-2 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          energyLevel === lvl
                            ? 'bg-white text-[#17212B] shadow-2xs'
                            : 'text-[#5B6775] hover:text-[#17212B]'
                        }`}
                      >
                        {lvl === 'low' ? 'Low' : lvl === 'medium' ? 'Steady' : 'Deep'}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                isEditing && (
                  <div>
                    <label
                      htmlFor="goal-status-select"
                      className="block text-xs font-medium text-[#45515E] mb-1.5"
                    >
                      Status
                    </label>
                    <select
                      id="goal-status-select"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as GoalStatus)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2.5 text-sm text-[#17212B]"
                    >
                      <option value="active">Active</option>
                      <option value="completed">Completed</option>
                      <option value="paused">Paused</option>
                    </select>
                  </div>
                )
              )}
            </div>
          )}

          {/* Optional Measurable Outcome Target for Long-Term & Monthly Goals */}
          {(config.kind === 'longTerm' || config.kind === 'monthly') && (
            <div className="rounded-xl border border-[#E4E8EE] bg-[#FAFBFD] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#17212B]">
                    Measurable outcome (optional)
                  </p>
                  <p className="text-[11px] text-[#647281] mt-0.5">
                    Track real results (e.g., 12 books, 80 km, $5,000) separately from daily steps.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={outcomeEnabled}
                  onClick={() => setOutcomeEnabled((v) => !v)}
                  className={`px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    outcomeEnabled
                      ? 'bg-[#18222F] text-white'
                      : 'bg-white border border-[#D8DFE8] text-[#45515E] hover:bg-[#F1F4F8]'
                  }`}
                >
                  {outcomeEnabled ? 'Enabled' : 'Add target'}
                </button>
              </div>

              {outcomeEnabled && (
                <div className="grid grid-cols-3 gap-2.5 pt-1">
                  <div>
                    <label
                      htmlFor="outcome-current"
                      className="block text-[11px] font-medium text-[#5B6775] mb-1"
                    >
                      Current
                    </label>
                    <input
                      id="outcome-current"
                      type="number"
                      min="0"
                      step="any"
                      value={outcomeCurrent}
                      onChange={(e) => setOutcomeCurrent(e.target.value)}
                      className="w-full min-h-[38px] rounded-lg border border-[#D8DFE8] bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#17212B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="outcome-target"
                      className="block text-[11px] font-medium text-[#5B6775] mb-1"
                    >
                      Target
                    </label>
                    <input
                      id="outcome-target"
                      type="number"
                      min="1"
                      step="any"
                      value={outcomeTarget}
                      onChange={(e) => setOutcomeTarget(e.target.value)}
                      placeholder="12"
                      className="w-full min-h-[38px] rounded-lg border border-[#D8DFE8] bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#17212B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="outcome-unit"
                      className="block text-[11px] font-medium text-[#5B6775] mb-1"
                    >
                      Unit
                    </label>
                    <input
                      id="outcome-unit"
                      type="text"
                      value={outcomeUnit}
                      onChange={(e) => setOutcomeUnit(e.target.value)}
                      placeholder="books, km…"
                      className="w-full min-h-[38px] rounded-lg border border-[#D8DFE8] bg-white px-2.5 py-1.5 text-xs text-[#17212B]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Optional Time Slot & Local Reminder for Daily Goals */}
          {config.kind === 'daily' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="goal-time-input"
                  className="block text-xs font-medium text-[#45515E] mb-1.5"
                >
                  Schedule time (optional)
                </label>
                <input
                  id="goal-time-input"
                  type="time"
                  value={timeValue}
                  onChange={(e) => setTimeValue(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#17212B]"
                />
              </div>

              <div>
                <label
                  htmlFor="goal-reminder-select"
                  className="block text-xs font-medium text-[#45515E] mb-1.5"
                >
                  Local reminder
                </label>
                <select
                  id="goal-reminder-select"
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(e.target.value)}
                  disabled={!timeValue}
                  className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2.5 text-sm text-[#17212B] disabled:opacity-50"
                >
                  <option value="">
                    {timeValue ? 'No reminder' : 'Set time first'}
                  </option>
                  <option value="0">At scheduled time</option>
                  <option value="15">15 minutes before</option>
                  <option value="30">30 minutes before</option>
                  <option value="60">1 hour before</option>
                </select>
              </div>
            </div>
          )}

          {config.kind === 'daily' && (
            <div>
              <label
                htmlFor="goal-recurrence-select"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                Repeat
              </label>
              <select
                id="goal-recurrence-select"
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
          )}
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
            disabled={!canSave}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#263549] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            {isEditing ? 'Save Changes' : 'Create'}
          </button>
        </div>
      </form>
    </div>
  );
};
