import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  Check,
  Download,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useGoalStore } from '../store/useGoalStore';
import {
  addDays,
  formatMonthLabel,
  formatShortDate,
  formatWeekRange,
  getMonthStartKey,
  getNextMonthStartKey,
  getTodayKey,
  getWeekStartKey,
} from '../utils/dates';
import { PillarIcon } from './PillarIcon';
import { PWAInstallButton } from './PWAInstallButton';

interface PlanningReviewViewProps {
  onAddWeekly: (monthlyGoalId?: string, presetWeekStart?: string) => void;
  onAddMonthly: (longTermGoalId?: string, presetMonthStart?: string) => void;
  onInspectPillar: (pillarId: string) => void;
}

type ReviewTab = 'weekly' | 'monthly' | 'storage';

export const PlanningReviewView: React.FC<PlanningReviewViewProps> = ({
  onAddWeekly,
  onAddMonthly,
  onInspectPillar,
}) => {
  const {
    data,
    resolveDailyLineage,
    resolveWeeklyLineage,
    getWeeklyProgress,
    getMonthlyProgress,
    getPillarBalances,
    rescheduleDailyGoal,
    toggleDailyGoalCompletion,
    deleteDailyGoal,
    updateWeeklyGoal,
    updateMonthlyGoal,
    exportJson,
    importJson,
    resetToSampleData,
  } = useGoalStore();

  const [activeTab, setActiveTab] = useState<ReviewTab>('weekly');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const todayKey = getTodayKey();
  const tomorrowKey = addDays(todayKey, 1);
  const currentWeekStart = getWeekStartKey(todayKey);
  const nextWeekStart = addDays(currentWeekStart, 7);
  const currentMonthStart = getMonthStartKey(todayKey);
  const nextMonthStart = getNextMonthStartKey(currentMonthStart);

  // Unfinished items from earlier dates to roll forward or release gently
  const unfinishedEarlier = useMemo(() => {
    return data.dailyGoals
      .filter((d) => !d.isCompleted && d.scheduledDate < todayKey)
      .map((d) => resolveDailyLineage(d))
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.daily.scheduledDate.localeCompare(b.daily.scheduledDate));
  }, [data.dailyGoals, todayKey, resolveDailyLineage]);

  const activeWeeklies = useMemo(() => {
    return data.weeklyGoals
      .filter((w) => w.status === 'active')
      .map((w) => ({
        lineage: resolveWeeklyLineage(w.id),
        progress: getWeeklyProgress(w.id),
      }))
      .filter((item) => item.lineage !== null);
  }, [data.weeklyGoals, resolveWeeklyLineage, getWeeklyProgress]);

  const activeMonthlies = useMemo(() => {
    return data.monthlyGoals
      .map((m) => {
        const longTerm = data.longTermGoals.find((lt) => lt.id === m.longTermGoalId);
        const pillar = longTerm
          ? data.pillars.find((p) => p.id === longTerm.pillarId)
          : undefined;
        return {
          monthly: m,
          longTerm,
          pillar,
          progress: getMonthlyProgress(m.id),
        };
      })
      .filter((item) => item.longTerm && item.pillar);
  }, [data.monthlyGoals, data.longTermGoals, data.pillars, getMonthlyProgress]);

  const balances = useMemo(() => getPillarBalances(todayKey), [getPillarBalances, todayKey]);
  const quietPillars = balances.filter((b) => b.isQuiet);

  const handleExport = () => {
    const json = exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aimfiniti-local-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Exported your local hierarchy backup as JSON.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importJson(String(reader.result || ''));
      if (result.ok) {
        setStatusMessage('Restored goal hierarchy from local backup file.');
      } else {
        setStatusMessage(result.error || 'Could not import backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-28 lg:pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E8EE]">
        <div>
          <p className="text-xs font-medium text-[#5B6775] mb-1">
            Calm Cadence · {formatWeekRange(currentWeekStart)}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#17212B]">
            Planning & Review
          </h1>
        </div>

        {/* Segmented Tab Switch */}
        <div
          className="inline-flex items-center p-1 bg-[#ECEFF3] rounded-xl self-start sm:self-auto"
          role="tablist"
          aria-label="Review cycle"
        >
          {(
            [
              { id: 'weekly', label: 'Weekly Check-In' },
              { id: 'monthly', label: 'Monthly Check-In' },
              { id: 'storage', label: 'Local Storage' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setStatusMessage(null);
              }}
              className={`px-3.5 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white text-[#17212B] shadow-xs'
                  : 'text-[#5B6775] hover:text-[#17212B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* WEEKLY CHECK-IN */}
      {activeTab === 'weekly' && (
        <div className="mt-6 space-y-6">
          {/* Step 1: Roll Forward Unfinished Earlier Items */}
          <section className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFF2F6] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#17212B]">
                  01. Roll forward or release earlier items
                </h2>
                <p className="text-xs text-[#647281] mt-0.5">
                  Unfinished tasks are never punitive—move what still matters into today, or let it
                  go.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#5B6775]">
                {unfinishedEarlier.length} open
              </span>
            </div>

            {unfinishedEarlier.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-sm font-medium text-[#17212B]">
                  No unfinished items left behind from earlier days
                </p>
                <p className="text-xs text-[#6B7785] mt-1">
                  Your weekly alignment queue is clear and up to date.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F0F3F7]">
                {unfinishedEarlier.map((entry) => (
                  <li
                    key={entry.daily.id}
                    className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#17212B]">{entry.daily.title}</p>
                      <p className="text-xs text-[#647281] mt-0.5">
                        Scheduled {formatShortDate(entry.daily.scheduledDate)}
                        <span aria-hidden="true" className="mx-1.5 text-[#A4AEBA]">
                          ·
                        </span>
                        <span style={{ color: entry.pillar.colorHex }} className="font-medium">
                          {entry.pillar.name}
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-[#A4AEBA]">
                          →
                        </span>
                        {entry.weekly.title}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => rescheduleDailyGoal(entry.daily.id, todayKey)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#18222F] text-white text-xs font-medium hover:bg-[#263549] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <ArrowRight size={13} />
                        <span>Move to Today</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => rescheduleDailyGoal(entry.daily.id, tomorrowKey)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8DFE8] text-xs font-medium text-[#2A3745] hover:bg-[#F5F7FA] transition-colors whitespace-nowrap"
                      >
                        Tomorrow
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleDailyGoalCompletion(entry.daily.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8DFE8] text-xs font-medium text-[#2E6651] hover:bg-[#EEF5F2] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Check size={13} />
                        <span>Done</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDailyGoal(entry.daily.id)}
                        aria-label={`Release ${entry.daily.title}`}
                        title="Release gently"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#8A96A4] hover:text-[#B4434E] hover:bg-[#FBF1F2]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Step 2: Review Active Weekly Focuses & Set Next Week */}
          <section className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFF2F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#17212B]">
                  02. Active Weekly Focuses & Next Cycle
                </h2>
                <p className="text-xs text-[#647281] mt-0.5">
                  Check progress rolling up to Monthly Milestones and queue next week ({formatWeekRange(nextWeekStart)}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAddWeekly(undefined, nextWeekStart)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#D8DFE8] text-xs font-medium text-[#17212B] hover:bg-[#F5F7FA] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
              >
                <CalendarPlus size={14} />
                <span>Plan Next Week Focus</span>
              </button>
            </div>

            <ul className="divide-y divide-[#F0F3F7]">
              {activeWeeklies.map(({ lineage, progress }) => {
                if (!lineage) return null;
                return (
                  <li
                    key={lineage.weekly.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: `${lineage.pillar.colorHex}16` }}
                      >
                        <PillarIcon
                          name={lineage.pillar.iconName}
                          size={15}
                          color={lineage.pillar.colorHex}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#17212B]">{lineage.weekly.title}</p>
                        <p className="text-xs text-[#647281] mt-0.5 truncate">
                          {formatWeekRange(lineage.weekly.weekStart)}
                          <span aria-hidden="true" className="mx-1.5 text-[#A4AEBA]">
                            ·
                          </span>
                          {lineage.monthly.title}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 pl-11 sm:pl-0">
                      <div className="text-right">
                        <p className="text-xs font-mono tabular-nums font-medium text-[#1F2B38]">
                          {progress.completed}/{progress.total} ({progress.percent}%)
                        </p>
                        <div className="w-24 h-1.5 bg-[#EFF2F6] rounded-full mt-1 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${progress.percent}%`,
                              backgroundColor: lineage.pillar.colorHex,
                            }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateWeeklyGoal(lineage.weekly.id, { status: 'completed' })
                        }
                        className="min-h-[36px] px-3 py-1 rounded-lg border border-[#DCE2EA] text-xs font-medium text-[#2F6A54] hover:bg-[#EFF5F2] transition-colors whitespace-nowrap"
                      >
                        Mark Complete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}

      {/* MONTHLY CHECK-IN */}
      {activeTab === 'monthly' && (
        <div className="mt-6 space-y-6">
          {/* Quiet Pillar Reflection */}
          {quietPillars.length > 0 && (
            <section className="rounded-2xl bg-[#F8FAFC] border border-[#E4E8EE] px-5 py-4">
              <h2 className="text-sm font-semibold text-[#17212B]">
                Quiet Pillars Worth Noticing
              </h2>
              <p className="text-xs text-[#647281] mt-1 leading-relaxed">
                These Life Compass domains have had fewer daily completions recently. Consider
                linking one small, low-energy milestone next month.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                {quietPillars.map((q) => (
                  <button
                    key={q.pillar.id}
                    type="button"
                    onClick={() => onInspectPillar(q.pillar.id)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#DFE4EC] text-xs font-medium text-[#1F2B38] hover:border-[#BCC6D2] transition-colors inline-flex items-center gap-2"
                  >
                    <PillarIcon name={q.pillar.iconName} size={14} color={q.pillar.colorHex} />
                    <span>{q.pillar.name}</span>
                    <span className="text-[#7B8794]">· {q.statusNote}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Active Monthly Milestones */}
          <section className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFF2F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#17212B]">
                  Monthly Milestones · {formatMonthLabel(currentMonthStart)}
                </h2>
                <p className="text-xs text-[#647281] mt-0.5">
                  Review 30-day checkpoints against their parent Long-Term Goals or set next month (
                  {formatMonthLabel(nextMonthStart)}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAddMonthly(undefined, nextMonthStart)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
              >
                <Plus size={14} />
                <span>Add Next Month Milestone</span>
              </button>
            </div>

            <ul className="divide-y divide-[#F0F3F7]">
              {activeMonthlies.map(({ monthly, longTerm, pillar, progress }) => (
                <li
                  key={monthly.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: `${pillar!.colorHex}16` }}
                    >
                      <PillarIcon name={pillar!.iconName} size={15} color={pillar!.colorHex} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#17212B]">{monthly.title}</p>
                      <p className="text-xs text-[#647281] mt-0.5 truncate">
                        {formatMonthLabel(monthly.monthStart)} · {pillar!.name} → {longTerm!.title}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 pl-11 sm:pl-0">
                    <span className="text-xs font-mono tabular-nums text-[#5B6775]">
                      {progress.completed}/{progress.total} ({progress.percent}%)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateMonthlyGoal(monthly.id, {
                          status: monthly.status === 'completed' ? 'active' : 'completed',
                        })
                      }
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-[#DCE2EA] text-xs font-medium text-[#2A3745] hover:bg-[#F4F6F9] transition-colors whitespace-nowrap"
                    >
                      {monthly.status === 'completed' ? 'Reopen' : 'Complete'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* ON-DEVICE STORAGE & PORTABILITY */}
      {activeTab === 'storage' && (
        <div className="mt-6 space-y-5">
          <section className="rounded-2xl bg-white border border-[#E4E8EE] p-6">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#EDF4F1] text-[#2F6A54] flex items-center justify-center shrink-0">
                <ShieldCheck size={20} />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#17212B]">
                  100% On-Device Persistence
                </h2>
                <p className="text-sm text-[#5B6775] mt-1 leading-relaxed max-w-2xl">
                  All Life Compass Pillars, Long-Term, Monthly, Weekly, and Daily goals live
                  exclusively in your device’s local browser storage. Nothing is transmitted to any
                  cloud server, account system, or analytics service.
                </p>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[#EFF2F6] grid grid-cols-2 sm:grid-cols-6 gap-4">
              <div>
                <p className="text-xs text-[#6B7785]">Pillars</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#17212B] mt-0.5">
                  {data.pillars.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7785]">Long-Term</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#17212B] mt-0.5">
                  {data.longTermGoals.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7785]">Monthly</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#17212B] mt-0.5">
                  {data.monthlyGoals.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7785]">Weekly</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#17212B] mt-0.5">
                  {data.weeklyGoals.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7785]">Daily Goals</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#17212B] mt-0.5">
                  {data.dailyGoals.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7785]">To-Dos</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#17212B] mt-0.5">
                  {data.todos.length}
                </p>
              </div>
            </div>

            {statusMessage && (
              <p className="mt-4 text-xs font-medium text-[#2F6A54] bg-[#EEF5F2] px-3.5 py-2.5 rounded-xl">
                {statusMessage}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <PWAInstallButton variant="card" />

              <button
                type="button"
                onClick={handleExport}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#253447] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Download size={15} />
                <span>Export Local Backup</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#D8DFE8] text-[#1F2B38] text-sm font-medium hover:bg-[#F6F8FA] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Upload size={15} />
                <span>Import JSON Backup</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6B7785] hover:text-[#B4434E] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <RotateCcw size={15} />
                  <span>Reset Sample Data</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 bg-[#FBF2F3] border border-[#ECCBD0] px-3 py-1.5 rounded-xl">
                  <span className="text-xs text-[#8D323D]">Replace current data?</span>
                  <button
                    type="button"
                    onClick={() => {
                      resetToSampleData();
                      setConfirmReset(false);
                      setStatusMessage('Restored initial sample alignment hierarchy.');
                    }}
                    className="text-xs font-semibold text-[#B4434E] hover:underline px-1.5 py-1"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="text-xs text-[#5B6775] hover:underline px-1.5 py-1"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
