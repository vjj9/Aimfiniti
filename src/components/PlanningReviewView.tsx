import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarPlus,
  Check,
  Download,
  Fingerprint,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { ReflectionMood } from '../types/goals';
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
import {
  AppLockConfig,
  AutoLockMinutes,
  disableLocalBiometric,
  disablePinLock,
  enablePinLock,
  isPlatformBiometricAvailable,
  registerLocalBiometric,
  updateAutoLockMinutes,
  verifyPin,
} from '../utils/appLock';
import {
  decryptBackupJson,
  encryptBackupJson,
  isEncryptedBackupJson,
} from '../utils/backupCrypto';
import { PillarIcon } from './PillarIcon';
import { PWAInstallButton } from './PWAInstallButton';

interface PlanningReviewViewProps {
  onAddWeekly: (monthlyGoalId?: string, presetWeekStart?: string) => void;
  onAddMonthly: (longTermGoalId?: string, presetMonthStart?: string) => void;
  onInspectPillar: (pillarId: string) => void;
  onOpenOnboarding: () => void;
  appLockConfig: AppLockConfig | null;
  onAppLockChange: (config: AppLockConfig | null) => void;
  onLockNow: () => void;
}

type ReviewTab = 'weekly' | 'monthly' | 'alignment' | 'storage';

const MOOD_LABELS: Record<ReflectionMood, string> = {
  energized: 'Energized',
  steady: 'Steady',
  grateful: 'Grateful',
  tired: 'Tired',
};

export const PlanningReviewView: React.FC<PlanningReviewViewProps> = ({
  onAddWeekly,
  onAddMonthly,
  onInspectPillar,
  onOpenOnboarding,
  appLockConfig,
  onAppLockChange,
  onLockNow,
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

  // Private App Lock UI state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [setupAutoLock, setSetupAutoLock] = useState<AutoLockMinutes>(1);
  const [disablePinInput, setDisablePinInput] = useState('');
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [lockMessage, setLockMessage] = useState<string | null>(null);
  const [lockError, setLockError] = useState<string | null>(null);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);

  // Encrypted backup UI state
  const [showEncryptExport, setShowEncryptExport] = useState(false);
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [pendingEncryptedImport, setPendingEncryptedImport] = useState<string | null>(null);
  const [importPassphrase, setImportPassphrase] = useState('');

  useEffect(() => {
    void isPlatformBiometricAvailable().then((available) => {
      setBiometricAvailable(available);
    });
  }, []);

  const todayKey = getTodayKey();
  const tomorrowKey = addDays(todayKey, 1);
  const currentWeekStart = getWeekStartKey(todayKey);
  const currentWeekEnd = addDays(currentWeekStart, 6);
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

  const weeklyReflections = useMemo(() => {
    return data.reflections
      .filter((r) => r.date >= currentWeekStart && r.date <= currentWeekEnd)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.reflections, currentWeekStart, currentWeekEnd]);

  const monthlyReflections = useMemo(() => {
    const monthPrefix = currentMonthStart.slice(0, 7);
    return data.reflections
      .filter((r) => r.date.startsWith(monthPrefix))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.reflections, currentMonthStart]);

  // Life Alignment Report metrics (last 30 days & 7 days — never reduces life to a single score)
  const alignmentReport = useMemo(() => {
    const cutoff30 = addDays(todayKey, -29);
    const cutoff7 = addDays(todayKey, -6);

    const focusLast30 = data.focusSessions.filter((s) => s.date >= cutoff30);
    const focusLast7 = data.focusSessions.filter((s) => s.date >= cutoff7);
    const focusMinutes30 = focusLast30.reduce((sum, s) => sum + s.minutes, 0);
    const focusMinutes7 = focusLast7.reduce((sum, s) => sum + s.minutes, 0);

    const completedDailies30 = data.dailyGoals.filter(
      (d) => d.isCompleted && d.scheduledDate >= cutoff30
    );
    const lowEnergyWins30 = completedDailies30.filter((d) => d.energyLevel === 'low').length;
    const recurringWins30 = completedDailies30.filter(
      (d) => d.recurrence && d.recurrence !== 'none'
    ).length;

    const commitmentsHonored30 = data.commitments.reduce(
      (sum, c) => sum + c.honoredDates.filter((d) => d >= cutoff30).length,
      0
    );

    const pillarRows = [...data.pillars]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((pillar) => {
        const ltIds = new Set(
          data.longTermGoals.filter((lt) => lt.pillarId === pillar.id).map((lt) => lt.id)
        );
        const moIds = new Set(
          data.monthlyGoals.filter((m) => ltIds.has(m.longTermGoalId)).map((m) => m.id)
        );
        const wkIds = new Set(
          data.weeklyGoals.filter((w) => moIds.has(w.monthlyGoalId)).map((w) => w.id)
        );
        const completedCount = completedDailies30.filter((d) => wkIds.has(d.weeklyGoalId)).length;
        const focusMins = focusLast30
          .filter((s) => s.pillarId === pillar.id)
          .reduce((sum, s) => sum + s.minutes, 0);
        return { pillar, completedCount, focusMins };
      });

    const maxCompleted = Math.max(1, ...pillarRows.map((r) => r.completedCount));

    const outcomeItems: Array<{
      id: string;
      kind: 'Long-Term' | 'Monthly';
      title: string;
      pillarName: string;
      colorHex: string;
      current: number;
      target: number;
      unit: string;
      percent: number;
    }> = [];

    for (const lt of data.longTermGoals) {
      if (lt.outcome && lt.outcome.targetValue > 0) {
        const pillar = data.pillars.find((p) => p.id === lt.pillarId);
        outcomeItems.push({
          id: lt.id,
          kind: 'Long-Term',
          title: lt.title,
          pillarName: pillar?.name || 'Pillar',
          colorHex: pillar?.colorHex || '#2F5E7A',
          current: lt.outcome.currentValue,
          target: lt.outcome.targetValue,
          unit: lt.outcome.unit,
          percent: Math.min(100, Math.round((lt.outcome.currentValue / lt.outcome.targetValue) * 100)),
        });
      }
    }
    for (const mo of data.monthlyGoals) {
      if (mo.outcome && mo.outcome.targetValue > 0) {
        const lt = data.longTermGoals.find((g) => g.id === mo.longTermGoalId);
        const pillar = lt ? data.pillars.find((p) => p.id === lt.pillarId) : undefined;
        outcomeItems.push({
          id: mo.id,
          kind: 'Monthly',
          title: mo.title,
          pillarName: pillar?.name || 'Pillar',
          colorHex: pillar?.colorHex || '#2F5E7A',
          current: mo.outcome.currentValue,
          target: mo.outcome.targetValue,
          unit: mo.outcome.unit,
          percent: Math.min(100, Math.round((mo.outcome.currentValue / mo.outcome.targetValue) * 100)),
        });
      }
    }

    const moodCounts: Record<ReflectionMood, number> = {
      energized: 0,
      steady: 0,
      grateful: 0,
      tired: 0,
    };
    const reflections30 = data.reflections.filter((r) => r.date >= cutoff30);
    for (const r of reflections30) {
      moodCounts[r.mood] = (moodCounts[r.mood] || 0) + 1;
    }

    return {
      focusMinutes7,
      focusMinutes30,
      focusSessionCount30: focusLast30.length,
      completedCount30: completedDailies30.length,
      lowEnergyWins30,
      recurringWins30,
      commitmentsHonored30,
      pillarRows,
      maxCompleted,
      outcomeItems,
      moodCounts,
      reflectionCount30: reflections30.length,
    };
  }, [
    data.pillars,
    data.longTermGoals,
    data.monthlyGoals,
    data.weeklyGoals,
    data.dailyGoals,
    data.focusSessions,
    data.commitments,
    data.reflections,
    todayKey,
  ]);

  const handleEnablePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError(null);
    setLockMessage(null);
    if (!/^\d{4}$/.test(newPin)) {
      setLockError('Please enter a 4-digit numeric PIN.');
      return;
    }
    if (newPin !== confirmPin) {
      setLockError('PIN entries do not match.');
      return;
    }
    const created = await enablePinLock(newPin, setupAutoLock);
    onAppLockChange(created);
    setNewPin('');
    setConfirmPin('');
    setLockMessage('Private App Lock enabled on this device.');
  };

  const handleDisablePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError(null);
    setLockMessage(null);
    const valid = await verifyPin(disablePinInput);
    if (!valid) {
      setLockError('Current PIN is incorrect.');
      setDisablePinInput('');
      return;
    }
    disablePinLock();
    onAppLockChange(null);
    setDisablePinInput('');
    setShowDisableForm(false);
    setLockMessage('Private App Lock turned off.');
  };

  const handleAutoLockChange = (minutes: AutoLockMinutes) => {
    const updated = updateAutoLockMinutes(minutes);
    onAppLockChange(updated);
    setLockMessage('Auto-lock timing updated.');
    setLockError(null);
  };

  const handleToggleBiometric = async () => {
    if (!appLockConfig) return;
    setLockError(null);
    setLockMessage(null);
    if (appLockConfig.biometricEnabled) {
      const updated = disableLocalBiometric();
      onAppLockChange(updated);
      setLockMessage('Device biometric unlock disabled.');
      return;
    }
    setBiometricBusy(true);
    const res = await registerLocalBiometric();
    setBiometricBusy(false);
    if (res.ok && res.config) {
      onAppLockChange(res.config);
      setLockMessage('Face ID / Touch ID unlock enabled for this device.');
    } else {
      setLockError('Biometric setup was cancelled or unavailable on this browser.');
    }
  };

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

  const handleEncryptedExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exportPassphrase.trim().length < 4) {
      setStatusMessage('Please enter a passphrase of at least 4 characters.');
      return;
    }
    try {
      const encrypted = await encryptBackupJson(exportJson(), exportPassphrase.trim());
      const blob = new Blob([encrypted], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aimfiniti-encrypted-backup-${todayKey}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportPassphrase('');
      setShowEncryptExport(false);
      setStatusMessage('Exported AES-256 encrypted backup on this device.');
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Unable to encrypt backup in this browser.'
      );
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      if (isEncryptedBackupJson(content)) {
        setPendingEncryptedImport(content);
        setImportPassphrase('');
        setStatusMessage('Encrypted backup detected. Enter its passphrase below to restore.');
        return;
      }
      const result = importJson(content);
      if (result.ok) {
        setStatusMessage('Restored goal hierarchy from local backup file.');
      } else {
        setStatusMessage(result.error || 'Could not import backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUnlockEncryptedImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEncryptedImport || !importPassphrase.trim()) return;
    try {
      const plainJson = await decryptBackupJson(pendingEncryptedImport, importPassphrase.trim());
      const result = importJson(plainJson);
      if (result.ok) {
        setPendingEncryptedImport(null);
        setImportPassphrase('');
        setStatusMessage('Decrypted and restored your local backup.');
      } else {
        setStatusMessage(result.error || 'Backup file structure is invalid.');
      }
    } catch {
      setStatusMessage('Incorrect passphrase or corrupted encrypted backup.');
    }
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
          className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-[#ECEFF3] rounded-xl w-full sm:w-auto"
          role="tablist"
          aria-label="Review cycle"
        >
          {(
            [
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'alignment', label: 'Alignment' },
              { id: 'storage', label: 'Storage & Lock' },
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
              className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors text-center whitespace-nowrap ${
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

          {/* Step 3: Reflections This Week */}
          <section className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFF2F6] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#17212B] flex items-center gap-2">
                  <BookOpen size={15} className="text-[#5B6775]" />
                  <span>03. Reflections this week</span>
                </h2>
                <p className="text-xs text-[#647281] mt-0.5">
                  Quiet evening notes saved on Today—kept strictly on this device.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#5B6775]">
                {weeklyReflections.length} {weeklyReflections.length === 1 ? 'note' : 'notes'}
              </span>
            </div>

            {weeklyReflections.length === 0 ? (
              <div className="px-5 py-7 text-center">
                <p className="text-sm font-medium text-[#17212B]">No reflections logged this week yet</p>
                <p className="text-xs text-[#6B7785] mt-1">
                  Jot a 2-minute check-in under Daily Reflection on Today whenever you want to capture
                  what mattered.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F0F3F7]">
                {weeklyReflections.map((entry) => (
                  <li key={entry.date} className="px-5 py-4">
                    <div className="flex items-center gap-2 text-xs text-[#647281]">
                      <span className="font-mono tabular-nums font-medium text-[#17212B]">
                        {formatShortDate(entry.date)}
                      </span>
                      {entry.mood && (
                        <>
                          <span aria-hidden="true" className="text-[#A4AEBA]">
                            ·
                          </span>
                          <span className="text-[#2F5E7A] font-medium">
                            {MOOD_LABELS[entry.mood]}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-[#2A3745] mt-1.5 leading-relaxed whitespace-pre-wrap">
                      {entry.note}
                    </p>
                  </li>
                ))}
              </ul>
            )}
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

          {/* Reflections This Month */}
          <section className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFF2F6] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#17212B] flex items-center gap-2">
                  <BookOpen size={15} className="text-[#5B6775]" />
                  <span>Reflections · {formatMonthLabel(currentMonthStart)}</span>
                </h2>
                <p className="text-xs text-[#647281] mt-0.5">
                  Look back at how this month felt before setting your next milestones.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#5B6775]">
                {monthlyReflections.length} {monthlyReflections.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {monthlyReflections.length === 0 ? (
              <div className="px-5 py-7 text-center">
                <p className="text-sm font-medium text-[#17212B]">No reflections recorded this month</p>
                <p className="text-xs text-[#6B7785] mt-1">
                  Evening reflections from Today automatically appear here for your monthly check-in.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F0F3F7]">
                {monthlyReflections.map((entry) => (
                  <li key={entry.date} className="px-5 py-4">
                    <div className="flex items-center gap-2 text-xs text-[#647281]">
                      <span className="font-mono tabular-nums font-medium text-[#17212B]">
                        {formatShortDate(entry.date)}
                      </span>
                      {entry.mood && (
                        <>
                          <span aria-hidden="true" className="text-[#A4AEBA]">
                            ·
                          </span>
                          <span className="text-[#2F5E7A] font-medium">
                            {MOOD_LABELS[entry.mood]}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-[#2A3745] mt-1.5 leading-relaxed whitespace-pre-wrap">
                      {entry.note}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* LIFE ALIGNMENT REPORT */}
      {activeTab === 'alignment' && (
        <div className="mt-6 space-y-6">
          {/* Calm Philosophy Summary Metrics (No single overall "life score") */}
          <section className="rounded-2xl bg-white border border-[#E4E8EE] p-6">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#EEF3F7] text-[#2F5E7A] flex items-center justify-center shrink-0">
                <BarChart3 size={19} />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#17212B]">
                  Life Alignment Report · Last 30 Days
                </h2>
                <p className="text-xs text-[#647281] mt-0.5 leading-relaxed">
                  A calm view of where your energy, focus, and intentions actually went—without
                  reducing life to a single grade or streak.
                </p>
              </div>
            </div>

            <div className="mt-5 pt-5 border-t border-[#EFF2F6] grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-[#6B7785] flex items-center gap-1">
                  <Timer size={12} className="text-[#2E9A74]" />
                  <span>Focused time</span>
                </p>
                <p className="text-xl font-semibold font-mono tabular-nums text-[#17212B] mt-1">
                  {alignmentReport.focusMinutes30}m
                </p>
                <p className="text-[11px] text-[#73808E] font-mono tabular-nums mt-0.5">
                  {alignmentReport.focusMinutes7}m last 7d · {alignmentReport.focusSessionCount30}{' '}
                  sessions
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7785]">Aligned steps done</p>
                <p className="text-xl font-semibold font-mono tabular-nums text-[#17212B] mt-1">
                  {alignmentReport.completedCount30}
                </p>
                <p className="text-[11px] text-[#73808E] font-mono tabular-nums mt-0.5">
                  {alignmentReport.lowEnergyWins30} low-energy · {alignmentReport.recurringWins30}{' '}
                  recurring
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7785]">Commitments honored</p>
                <p className="text-xl font-semibold font-mono tabular-nums text-[#17212B] mt-1">
                  {alignmentReport.commitmentsHonored30}
                </p>
                <p className="text-[11px] text-[#73808E] mt-0.5">Across {data.commitments.length} principles</p>
              </div>
              <div>
                <p className="text-xs text-[#6B7785]">Reflections logged</p>
                <p className="text-xl font-semibold font-mono tabular-nums text-[#17212B] mt-1">
                  {alignmentReport.reflectionCount30}
                </p>
                <p className="text-[11px] text-[#73808E] mt-0.5">2-minute evening notes</p>
              </div>
            </div>
          </section>

          {/* Pillar Attention Breakdown */}
          <section className="rounded-2xl bg-white border border-[#E4E8EE] p-6">
            <h3 className="text-sm font-semibold text-[#17212B]">Attention by Life Pillar</h3>
            <p className="text-xs text-[#647281] mt-0.5">
              Completed aligned actions and recorded Focus Timer minutes over the past 30 days.
            </p>
            <ul className="mt-5 space-y-4">
              {alignmentReport.pillarRows.map(({ pillar, completedCount, focusMins }) => {
                const widthPct = Math.max(
                  completedCount > 0 ? 8 : 0,
                  Math.round((completedCount / alignmentReport.maxCompleted) * 100)
                );
                return (
                  <li key={pillar.id}>
                    <button
                      type="button"
                      onClick={() => onInspectPillar(pillar.id)}
                      className="w-full text-left group"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 font-medium text-[#17212B] group-hover:text-[#2F5E7A]">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: pillar.colorHex }}
                          />
                          <span>{pillar.name}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[#5B6775]">
                          {completedCount} step{completedCount === 1 ? '' : 's'}
                          {focusMins > 0 ? ` · ${focusMins}m focus` : ''}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#F0F3F7] rounded-full mt-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${widthPct}%`,
                            backgroundColor: pillar.colorHex,
                          }}
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Measurable Outcomes Snapshot + Reflection Mood Pulse */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl bg-white border border-[#E4E8EE] p-6">
              <h3 className="text-sm font-semibold text-[#17212B] flex items-center gap-2">
                <Target size={15} className="text-[#2E9A74]" />
                <span>Measurable Outcomes</span>
              </h3>
              <p className="text-xs text-[#647281] mt-0.5">
                Real-world results tracked alongside your daily actions.
              </p>

              {alignmentReport.outcomeItems.length === 0 ? (
                <p className="text-xs text-[#73808E] mt-5">
                  No numeric targets set yet. Edit any Long-Term or Monthly goal in Compass to add
                  an optional measurable outcome.
                </p>
              ) : (
                <ul className="mt-4 space-y-3.5">
                  {alignmentReport.outcomeItems.map((item) => (
                    <li key={item.id}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#17212B] truncate">{item.title}</span>
                        <span className="font-mono tabular-nums text-[#354250] shrink-0">
                          {item.current}/{item.target} {item.unit}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#EFF2F6] rounded-full mt-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${item.percent}%`, backgroundColor: item.colorHex }}
                        />
                      </div>
                      <p className="text-[11px] text-[#73808E] mt-1">
                        {item.pillarName} · {item.kind} · {item.percent}%
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl bg-white border border-[#E4E8EE] p-6">
              <h3 className="text-sm font-semibold text-[#17212B] flex items-center gap-2">
                <BookOpen size={15} className="text-[#7C5891]" />
                <span>Reflection Mood Pulse (30 Days)</span>
              </h3>
              <p className="text-xs text-[#647281] mt-0.5">
                How your days have felt based on your evening check-ins.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3">
                {(Object.keys(MOOD_LABELS) as ReflectionMood[]).map((moodKey) => (
                  <div
                    key={moodKey}
                    className="rounded-xl bg-[#F8FAFC] border border-[#EAEFF4] px-4 py-3"
                  >
                    <p className="text-xs text-[#5B6775]">{MOOD_LABELS[moodKey]}</p>
                    <p className="text-lg font-semibold font-mono tabular-nums text-[#17212B] mt-0.5">
                      {alignmentReport.moodCounts[moodKey]}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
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

            <div className="mt-6 pt-5 border-t border-[#EFF2F6] grid grid-cols-2 sm:grid-cols-4 gap-4">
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
              <div>
                <p className="text-xs text-[#6B7785]">Events</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#17212B] mt-0.5">
                  {data.events.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7785]">Reflections</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#17212B] mt-0.5">
                  {data.reflections.length}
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
                <span>Export JSON</span>
              </button>

              <button
                type="button"
                onClick={() => setShowEncryptExport((v) => !v)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#D8DFE8] text-[#1F2B38] text-sm font-medium hover:bg-[#F6F8FA] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <KeyRound size={15} className="text-[#2F5E7A]" />
                <span>Encrypted Export</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#D8DFE8] text-[#1F2B38] text-sm font-medium hover:bg-[#F6F8FA] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Upload size={15} />
                <span>Import Backup</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={onOpenOnboarding}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#D8DFE8] text-[#1F2B38] text-sm font-medium hover:bg-[#F6F8FA] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Sparkles size={15} className="text-[#2E9A74]" />
                <span>Guided Setup</span>
              </button>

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

            {showEncryptExport && (
              <form
                onSubmit={handleEncryptedExport}
                className="mt-4 p-4 rounded-xl bg-[#F8FAFC] border border-[#E4E8EE] flex flex-col sm:flex-row sm:items-center gap-2.5"
              >
                <input
                  type="password"
                  value={exportPassphrase}
                  onChange={(e) => setExportPassphrase(e.target.value)}
                  placeholder="Choose a passphrase (AES-256 encrypted locally)…"
                  className="flex-1 min-h-[40px] rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2 text-xs text-[#17212B]"
                />
                <button
                  type="submit"
                  disabled={exportPassphrase.trim().length < 4}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] disabled:opacity-45 whitespace-nowrap"
                >
                  Download Encrypted Backup
                </button>
              </form>
            )}

            {pendingEncryptedImport && (
              <form
                onSubmit={handleUnlockEncryptedImport}
                className="mt-4 p-4 rounded-xl bg-[#FBF8F3] border border-[#E6DAC3] flex flex-col sm:flex-row sm:items-center gap-2.5"
              >
                <input
                  type="password"
                  value={importPassphrase}
                  onChange={(e) => setImportPassphrase(e.target.value)}
                  placeholder="Enter passphrase to decrypt backup…"
                  className="flex-1 min-h-[40px] rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2 text-xs text-[#17212B]"
                />
                <button
                  type="submit"
                  disabled={!importPassphrase.trim()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] disabled:opacity-45 whitespace-nowrap"
                >
                  Decrypt &amp; Restore
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingEncryptedImport(null);
                    setImportPassphrase('');
                  }}
                  className="min-h-[40px] px-2.5 text-xs text-[#5B6775] hover:text-[#17212B]"
                >
                  Cancel
                </button>
              </form>
            )}
          </section>

          {/* Private App Lock Card */}
          <section className="rounded-2xl bg-white border border-[#E4E8EE] p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#EEF3F7] text-[#2F5E7A] flex items-center justify-center shrink-0">
                  <Lock size={19} />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-[#17212B]">Private App Lock</h2>
                  <p className="text-sm text-[#5B6775] mt-1 leading-relaxed max-w-2xl">
                    Protect personal goals, errands, and daily reflections with a 4-digit local PIN.
                    Your PIN is salted and hashed strictly on this device—never stored in plain text
                    or sent anywhere.
                  </p>
                </div>
              </div>
              {appLockConfig?.enabled && (
                <button
                  type="button"
                  onClick={onLockNow}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Lock size={13} />
                  <span>Lock Now</span>
                </button>
              )}
            </div>

            {lockMessage && (
              <p className="mt-4 text-xs font-medium text-[#2F6A54] bg-[#EEF5F2] px-3.5 py-2.5 rounded-xl">
                {lockMessage}
              </p>
            )}
            {lockError && (
              <p className="mt-4 text-xs font-medium text-[#8D323D] bg-[#FBF2F3] px-3.5 py-2.5 rounded-xl">
                {lockError}
              </p>
            )}

            {!appLockConfig?.enabled ? (
              <form
                onSubmit={handleEnablePin}
                className="mt-5 pt-5 border-t border-[#EFF2F6] grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
              >
                <div>
                  <label
                    htmlFor="setup-pin"
                    className="block text-xs font-medium text-[#45515E] mb-1.5"
                  >
                    Create 4-digit PIN
                  </label>
                  <input
                    id="setup-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2 text-sm font-mono tracking-[0.35em] text-[#17212B] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/35"
                  />
                </div>
                <div>
                  <label
                    htmlFor="confirm-pin"
                    className="block text-xs font-medium text-[#45515E] mb-1.5"
                  >
                    Confirm PIN
                  </label>
                  <input
                    id="confirm-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2 text-sm font-mono tracking-[0.35em] text-[#17212B] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/35"
                  />
                </div>
                <div>
                  <label
                    htmlFor="setup-autolock"
                    className="block text-xs font-medium text-[#45515E] mb-1.5"
                  >
                    Auto-lock when leaving app
                  </label>
                  <select
                    id="setup-autolock"
                    value={setupAutoLock}
                    onChange={(e) => setSetupAutoLock(Number(e.target.value) as AutoLockMinutes)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2 text-sm text-[#17212B] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/35"
                  >
                    <option value={0}>Immediately</option>
                    <option value={1}>After 1 minute</option>
                    <option value={5}>After 5 minutes</option>
                    <option value={-1}>Manual lock only</option>
                  </select>
                </div>
                <div className="sm:col-span-3 flex items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-[#6B7785]">
                    Tip: Export a JSON backup periodically in case you forget your local PIN.
                  </p>
                  <button
                    type="submit"
                    disabled={newPin.length !== 4 || confirmPin.length !== 4}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#253447] disabled:opacity-45 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Lock size={15} />
                    <span>Enable PIN Lock</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-5 pt-5 border-t border-[#EFF2F6] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#17212B]">Auto-lock timing</p>
                    <p className="text-xs text-[#647281] mt-0.5">
                      Choose how quickly aimfiniti locks after you switch away.
                    </p>
                  </div>
                  <select
                    aria-label="Auto-lock timing"
                    value={appLockConfig.autoLockMinutes}
                    onChange={(e) =>
                      handleAutoLockChange(Number(e.target.value) as AutoLockMinutes)
                    }
                    className="min-h-[40px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-1.5 text-xs font-medium text-[#17212B] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/35"
                  >
                    <option value={0}>Immediately</option>
                    <option value={1}>After 1 minute</option>
                    <option value={5}>After 5 minutes</option>
                    <option value={-1}>Manual lock only</option>
                  </select>
                </div>

                {biometricAvailable && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#F1F4F8]">
                    <div>
                      <p className="text-sm font-medium text-[#17212B] flex items-center gap-1.5">
                        <Fingerprint size={15} className="text-[#2E6651]" />
                        <span>Face ID / Touch ID unlock</span>
                      </p>
                      <p className="text-xs text-[#647281] mt-0.5">
                        Use this device&apos;s built-in biometric prompt alongside your 4-digit PIN.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={biometricBusy}
                      onClick={handleToggleBiometric}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        appLockConfig.biometricEnabled
                          ? 'bg-[#EEF5F2] border border-[#C6E0D3] text-[#1F543F] hover:bg-[#E1EFE8]'
                          : 'bg-white border border-[#D8DFE8] text-[#1F2B38] hover:bg-[#F5F7FA]'
                      }`}
                    >
                      {biometricBusy
                        ? 'Checking device…'
                        : appLockConfig.biometricEnabled
                          ? 'Biometrics On (Disable)'
                          : 'Enable Biometrics'}
                    </button>
                  </div>
                )}

                <div className="pt-4 border-t border-[#F1F4F8]">
                  {!showDisableForm ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowDisableForm(true);
                        setLockError(null);
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E4E8EE] text-xs font-medium text-[#6B7785] hover:text-[#B4434E] hover:border-[#ECCBD0] transition-colors inline-flex items-center gap-1.5"
                    >
                      <Unlock size={14} />
                      <span>Turn Off PIN Lock</span>
                    </button>
                  ) : (
                    <form
                      onSubmit={handleDisablePin}
                      className="flex flex-wrap items-center gap-2.5 bg-[#FAFBFD] border border-[#E4E8EE] rounded-xl p-3"
                    >
                      <input
                        type="password"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={4}
                        value={disablePinInput}
                        onChange={(e) =>
                          setDisablePinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder="Current PIN"
                        className="w-32 min-h-[38px] rounded-lg border border-[#D8DFE8] bg-white px-3 py-1 text-xs font-mono tracking-[0.25em] text-[#17212B]"
                      />
                      <button
                        type="submit"
                        disabled={disablePinInput.length !== 4}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#B4434E] text-white text-xs font-medium hover:bg-[#9C3540] disabled:opacity-45"
                      >
                        Confirm Disable
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDisableForm(false);
                          setDisablePinInput('');
                        }}
                        className="min-h-[38px] px-2.5 py-1.5 text-xs text-[#5B6775] hover:text-[#17212B]"
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
