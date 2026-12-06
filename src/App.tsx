import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  CalendarCheck2,
  CheckSquare,
  Compass,
  Feather,
  Lock,
  Mic,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { AppTab, VoiceTriageItem } from './types/goals';
import { GoalStoreProvider, useGoalStore } from './store/useGoalStore';
import { doesRecurringEventMatchDate, formatTime12h, getTodayKey } from './utils/dates';
import { AppLockConfig, loadAppLockConfig } from './utils/appLock';
import { fireLocalNotification, syncNativeLocalReminders } from './utils/localReminders';
import { registerAndroidBackHandler, syncNativeStatusBar } from './utils/nativeBridge';
import { TodayView } from './components/TodayView';
import { TasksView } from './components/TasksView';
import { CalendarView } from './components/CalendarView';
import { CompassHierarchyView } from './components/CompassHierarchyView';
import { PlanningReviewView } from './components/PlanningReviewView';
import { VoiceCaptureModal } from './components/VoiceCaptureModal';
import { GoalEditorConfig, GoalEditorModal } from './components/GoalEditorModal';
import { TodoEditorConfig, TodoEditorModal } from './components/TodoEditorModal';
import { EventEditorConfig, EventEditorModal } from './components/EventEditorModal';
import { FocusSessionTarget, FocusTimerModal } from './components/FocusTimerModal';
import { AppLockScreen } from './components/AppLockScreen';
import { OnboardingModal } from './components/OnboardingModal';
import { TemplatesModal } from './components/TemplatesModal';
import { PWAInstallButton } from './components/PWAInstallButton';

function AimfinitiShell() {
  const {
    data,
    lowEnergyMode,
    undoState,
    undoLastDelete,
    dismissUndo,
    toggleDailyGoalCompletion,
    toggleTodoCompletion,
    logFocusSession,
  } = useGoalStore();

  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayKey);

  // Focus target when jumping from Today breadcrumb into Compass Hierarchy
  const [compassFocusPillarId, setCompassFocusPillarId] = useState<string | null>(null);
  const [compassFocusWeeklyId, setCompassFocusWeeklyId] = useState<string | null>(null);

  // Modals & Calm Focus Timer
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [activeTriageItem, setActiveTriageItem] = useState<VoiceTriageItem | null>(null);
  const [editorConfig, setEditorConfig] = useState<GoalEditorConfig | null>(null);
  const [todoEditorConfig, setTodoEditorConfig] = useState<TodoEditorConfig | null>(null);
  const [eventEditorConfig, setEventEditorConfig] = useState<EventEditorConfig | null>(null);
  const [focusSession, setFocusSession] = useState<FocusSessionTarget | null>(null);
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [onboardingManualOpen, setOnboardingManualOpen] = useState(false);

  // Private App Lock (100% local)
  const [appLockConfig, setAppLockConfig] = useState<AppLockConfig | null>(() =>
    loadAppLockConfig()
  );
  const [isLocked, setIsLocked] = useState<boolean>(() => Boolean(loadAppLockConfig()?.enabled));
  const hiddenAtRef = useRef<number | null>(null);

  // Local on-device reminder banner toast
  const [activeReminderToast, setActiveReminderToast] = useState<{
    title: string;
    timeLabel: string;
  } | null>(null);
  const firedRemindersRef = useRef<Set<string>>(new Set());

  // Sync native iOS / Android status bar with Low-Energy Mode
  useEffect(() => {
    void syncNativeStatusBar(lowEnergyMode);
  }, [lowEnergyMode]);

  // Auto-lock when leaving & returning to the app according to user's local preference
  useEffect(() => {
    if (!appLockConfig?.enabled) return;
    const onVisibilityChange = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else {
        if (appLockConfig.autoLockMinutes === -1) return;
        const hiddenAt = hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (hiddenAt !== null) {
          const elapsedMs = Date.now() - hiddenAt;
          if (elapsedMs >= appLockConfig.autoLockMinutes * 60000) {
            setIsLocked(true);
          }
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [appLockConfig]);

  // Handle Android hardware back button cleanly (close modals or return to Today)
  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (isLocked) return true;
      if (templatesModalOpen) {
        setTemplatesModalOpen(false);
        return true;
      }
      if (onboardingManualOpen) {
        setOnboardingManualOpen(false);
        return true;
      }
      if (focusSession) {
        setFocusSession(null);
        return true;
      }
      if (voiceModalOpen) {
        setVoiceModalOpen(false);
        setActiveTriageItem(null);
        return true;
      }
      if (editorConfig) {
        setEditorConfig(null);
        return true;
      }
      if (todoEditorConfig) {
        setTodoEditorConfig(null);
        return true;
      }
      if (eventEditorConfig) {
        setEventEditorConfig(null);
        return true;
      }
      if (activeTab !== 'today') {
        setActiveTab('today');
        return true;
      }
      return false;
    });
  }, [
    isLocked,
    templatesModalOpen,
    onboardingManualOpen,
    focusSession,
    voiceModalOpen,
    editorConfig,
    todoEditorConfig,
    eventEditorConfig,
    activeTab,
  ]);

  // 100% local on-device reminder check (runs every 30s, zero servers)
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const today = getTodayKey();
      const nowMins = now.getHours() * 60 + now.getMinutes();

      const candidates: Array<{
        key: string;
        title: string;
        time: string;
        lead: number;
      }> = [];

      for (const g of data.dailyGoals) {
        if (
          !g.isCompleted &&
          g.scheduledDate === today &&
          g.scheduledTime &&
          g.reminderMinutesBefore !== undefined
        ) {
          candidates.push({
            key: `g-${g.id}-${today}-${g.scheduledTime}-${g.reminderMinutesBefore}`,
            title: g.title,
            time: g.scheduledTime,
            lead: g.reminderMinutesBefore,
          });
        }
      }

      for (const t of data.todos) {
        if (
          !t.isCompleted &&
          t.dueDate === today &&
          t.scheduledTime &&
          t.reminderMinutesBefore !== undefined
        ) {
          candidates.push({
            key: `t-${t.id}-${today}-${t.scheduledTime}-${t.reminderMinutesBefore}`,
            title: t.title,
            time: t.scheduledTime,
            lead: t.reminderMinutesBefore,
          });
        }
      }

      for (const ev of data.events) {
        if (
          doesRecurringEventMatchDate(ev.date, ev.recurrence, today) &&
          ev.reminderMinutesBefore !== undefined
        ) {
          candidates.push({
            key: `ev-${ev.id}-${today}-${ev.startTime}-${ev.reminderMinutesBefore}`,
            title: ev.title,
            time: ev.startTime,
            lead: ev.reminderMinutesBefore,
          });
        }
      }

      for (const c of candidates) {
        if (firedRemindersRef.current.has(c.key)) continue;
        const [h, m] = c.time.split(':').map(Number);
        if (Number.isNaN(h) || Number.isNaN(m)) continue;
        const targetMins = h * 60 + m - c.lead;
        if (nowMins === targetMins) {
          firedRemindersRef.current.add(c.key);
          const timeLabel = formatTime12h(c.time);
          setActiveReminderToast({ title: c.title, timeLabel });
          fireLocalNotification('aimfiniti reminder', `${c.title} · ${timeLabel}`);
        }
      }
    };

    checkReminders();
    const interval = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(interval);
  }, [data.dailyGoals, data.todos, data.events]);

  // Sync upcoming scheduled reminders to native iOS/Android OS notifications
  useEffect(() => {
    void syncNativeLocalReminders(data.dailyGoals, data.todos, data.events);
  }, [data.dailyGoals, data.todos, data.events]);

  const openVoiceCapture = (triageItem?: VoiceTriageItem) => {
    setActiveTriageItem(triageItem || null);
    setVoiceModalOpen(true);
  };

  const inspectInCompass = (pillarId: string, weeklyId?: string) => {
    setCompassFocusPillarId(pillarId || null);
    setCompassFocusWeeklyId(weeklyId || null);
    setActiveTab('compass');
  };

  const openTodoCount = data.todos.filter((t) => !t.isCompleted).length;

  const navItems: Array<{ id: AppTab; label: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: 'today',
      label: 'Today',
      icon: <Sun size={18} strokeWidth={1.85} />,
      badge: data.voiceTriage.length > 0 ? data.voiceTriage.length : undefined,
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: <CheckSquare size={18} strokeWidth={1.85} />,
      badge: openTodoCount > 0 ? openTodoCount : undefined,
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: <Calendar size={18} strokeWidth={1.85} />,
    },
    {
      id: 'compass',
      label: 'Compass',
      icon: <Compass size={18} strokeWidth={1.85} />,
    },
    {
      id: 'review',
      label: 'Review',
      icon: <CalendarCheck2 size={18} strokeWidth={1.85} />,
    },
  ];

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        lowEnergyMode ? 'bg-[#F2F6F4]' : 'bg-[#F6F7F9]'
      }`}
    >
      {/* Mobile Sticky Top Bar (compact 52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 bg-white/90 backdrop-blur-md border-b border-[#E6E9ED] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 shrink-0">
          <img
            src="/assets/aistudio/image_b2aa049c.png"
            alt="aimfiniti logo"
            referrerPolicy="no-referrer"
            className="w-7 h-7 object-contain shrink-0"
          />
          <span className="font-display text-base font-bold tracking-tight text-[#17212B] whitespace-nowrap shrink-0">
            aimfiniti
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setFocusSession({
                id: 'free-focus',
                kind: 'free',
                title: 'Calm Focus Session',
                subtitle: 'Single-task with zero distractions',
                defaultMinutes: 25,
              })
            }
            aria-label="Open Calm Focus Timer"
            title="Calm Focus Timer"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#4B5866] hover:text-[#17212B] hover:bg-[#F1F4F8]"
          >
            <Timer size={17} />
          </button>
          {appLockConfig?.enabled && (
            <button
              type="button"
              onClick={() => setIsLocked(true)}
              aria-label="Lock aimfiniti"
              title="Lock app now"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#4B5866] hover:text-[#17212B] hover:bg-[#F1F4F8]"
            >
              <Lock size={16} />
            </button>
          )}
          <PWAInstallButton variant="compact" />
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-52px)] lg:min-h-screen">
        {/* Desktop Sidebar Navigation Rail (248px) */}
        <aside className="hidden lg:flex lg:flex-col lg:w-[248px] shrink-0 bg-white border-r border-[#E6E9ED] sticky top-0 h-screen">
          <div className="px-6 pt-7 pb-6">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/image_b2aa049c.png"
                alt="aimfiniti logo"
                referrerPolicy="no-referrer"
                className="w-8 h-8 object-contain shrink-0"
              />
              <span className="font-display text-xl font-bold tracking-tight text-[#17212B] whitespace-nowrap">
                aimfiniti
              </span>
            </div>
          </div>

          <nav className="px-3 space-y-1 flex-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5E7A]/40 ${
                    isActive
                      ? 'bg-[#EEF3F7] text-[#17212B]'
                      : 'text-[#5B6775] hover:bg-[#F5F7FA] hover:text-[#17212B]'
                  }`}
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <span className={isActive ? 'text-[#2F5E7A]' : 'text-[#7B8794]'}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="text-xs font-mono tabular-nums text-[#6B7785]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Subtle On-Device, Focus Timer & Lock Footer */}
          <div className="p-5 border-t border-[#EFF2F6] space-y-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setFocusSession({
                    id: 'free-focus',
                    kind: 'free',
                    title: 'Calm Focus Session',
                    subtitle: 'Single-task with zero distractions',
                    defaultMinutes: 25,
                  })
                }
                className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F4F7FA] border border-[#E2E8EF] text-xs font-medium text-[#1F2B38] hover:bg-[#EAEFF5] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Timer size={14} className="text-[#2F5E7A]" />
                <span>Focus Timer</span>
              </button>
              {appLockConfig?.enabled && (
                <button
                  type="button"
                  onClick={() => setIsLocked(true)}
                  aria-label="Lock aimfiniti"
                  title="Lock app now"
                  className="min-w-[38px] min-h-[38px] rounded-xl bg-[#F4F7FA] border border-[#E2E8EF] text-[#45515E] hover:text-[#17212B] hover:bg-[#EAEFF5] transition-colors flex items-center justify-center shrink-0"
                >
                  <Lock size={14} />
                </button>
              )}
            </div>
            <PWAInstallButton variant="sidebar" />
            {lowEnergyMode && (
              <p className="text-xs font-medium text-[#2F6A54] flex items-center gap-1.5">
                <Feather size={13} />
                <span>Low-Energy Mode active</span>
              </p>
            )}
            <p className="text-xs font-medium text-[#354250] leading-snug">
              Small steps. Limitless possibilities.
            </p>
            <p className="text-xs text-[#73808E] leading-relaxed">
              Live intentionally. Grow consistently. Stored 100% on this device.
            </p>
          </div>
        </aside>

        {/* Main Screen Viewport */}
        <main className="flex-1 min-w-0">
          {activeTab === 'today' && (
            <TodayView
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onOpenNewDaily={(presetWeeklyId) =>
                setEditorConfig({
                  kind: 'daily',
                  presetWeeklyId,
                  presetDate: selectedDate,
                })
              }
              onEditDaily={(daily) => setEditorConfig({ kind: 'daily', existing: daily })}
              onOpenNewTodo={(presetDate) =>
                setTodoEditorConfig({ presetDate: presetDate || selectedDate })
              }
              onEditTodo={(todo) => setTodoEditorConfig({ existing: todo })}
              onOpenNewEvent={(presetDate, presetTime) =>
                setEventEditorConfig({ presetDate: presetDate || selectedDate, presetTime })
              }
              onEditEvent={(ev) => setEventEditorConfig({ existing: ev })}
              onStartFocus={setFocusSession}
              onOpenVoiceCapture={openVoiceCapture}
              onInspectInCompass={inspectInCompass}
              onNavigateTasks={() => setActiveTab('tasks')}
              onNavigateCalendar={() => setActiveTab('calendar')}
              onNavigateReview={() => setActiveTab('review')}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              onOpenNewTodo={(presetDate, presetListId) =>
                setTodoEditorConfig({ presetDate, presetListId })
              }
              onEditTodo={(todo) => setTodoEditorConfig({ existing: todo })}
              onPromoteTodoToGoal={(todo) =>
                setEditorConfig({
                  kind: 'daily',
                  presetTitle: todo.title,
                  presetDate: todo.dueDate || selectedDate,
                  presetTime: todo.scheduledTime,
                  promoteFromTodoId: todo.id,
                })
              }
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onOpenNewEvent={(presetDate, presetTime) =>
                setEventEditorConfig({ presetDate, presetTime })
              }
              onEditEvent={(ev) => setEventEditorConfig({ existing: ev })}
              onOpenNewDaily={(presetDate, presetTime) =>
                setEditorConfig({
                  kind: 'daily',
                  presetDate,
                  presetTime,
                })
              }
              onEditDaily={(daily) => setEditorConfig({ kind: 'daily', existing: daily })}
              onOpenNewTodo={(presetDate, presetTime) =>
                setTodoEditorConfig({ presetDate, presetTime })
              }
              onEditTodo={(todo) => setTodoEditorConfig({ existing: todo })}
            />
          )}

          {activeTab === 'compass' && (
            <CompassHierarchyView
              initialFocusPillarId={compassFocusPillarId}
              initialFocusWeeklyId={compassFocusWeeklyId}
              onAddPillar={() => setEditorConfig({ kind: 'pillar' })}
              onOpenTemplates={() => setTemplatesModalOpen(true)}
              onEditPillar={(pillar) => setEditorConfig({ kind: 'pillar', existing: pillar })}
              onAddLongTerm={(pillarId) =>
                setEditorConfig({ kind: 'longTerm', presetPillarId: pillarId })
              }
              onEditLongTerm={(goal) => setEditorConfig({ kind: 'longTerm', existing: goal })}
              onAddMonthly={(longTermGoalId) =>
                setEditorConfig({ kind: 'monthly', presetLongTermId: longTermGoalId })
              }
              onEditMonthly={(goal) => setEditorConfig({ kind: 'monthly', existing: goal })}
              onAddWeekly={(monthlyGoalId) =>
                setEditorConfig({ kind: 'weekly', presetMonthlyId: monthlyGoalId })
              }
              onEditWeekly={(goal) => setEditorConfig({ kind: 'weekly', existing: goal })}
              onAddDaily={(weeklyGoalId) =>
                setEditorConfig({
                  kind: 'daily',
                  presetWeeklyId: weeklyGoalId,
                  presetDate: selectedDate,
                })
              }
              onEditDaily={(goal) => setEditorConfig({ kind: 'daily', existing: goal })}
            />
          )}

          {activeTab === 'review' && (
            <PlanningReviewView
              onAddWeekly={(monthlyGoalId, presetWeekStart) =>
                setEditorConfig({
                  kind: 'weekly',
                  presetMonthlyId: monthlyGoalId,
                  presetWeekStart,
                })
              }
              onAddMonthly={(longTermGoalId, presetMonthStart) =>
                setEditorConfig({
                  kind: 'monthly',
                  presetLongTermId: longTermGoalId,
                  presetMonthStart,
                })
              }
              onInspectPillar={(pillarId) => inspectInCompass(pillarId)}
              onOpenOnboarding={() => setOnboardingManualOpen(true)}
              appLockConfig={appLockConfig}
              onAppLockChange={(cfg) => {
                setAppLockConfig(cfg);
                if (!cfg?.enabled) setIsLocked(false);
              }}
              onLockNow={() => setIsLocked(true)}
            />
          )}
        </main>
      </div>

      {/* On-Device Reminder Toast */}
      {activeReminderToast && (
        <div className="fixed top-4 right-4 z-50 max-w-sm rounded-2xl bg-[#18222F] text-white px-4 py-3.5 shadow-xl flex items-start gap-3">
          <Bell size={16} className="text-[#5ADBB8] shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[#A5B4C5] font-mono tabular-nums">
              Scheduled · {activeReminderToast.timeLabel}
            </p>
            <p className="text-sm font-medium leading-snug mt-0.5">
              {activeReminderToast.title}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveReminderToast(null)}
            aria-label="Dismiss reminder"
            className="text-[#94A3B8] hover:text-white p-1"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Floating Voice Capture Button (Desktop corner; mobile uses header/Today icon + compact FAB) */}
      <button
        type="button"
        onClick={() => openVoiceCapture()}
        aria-label="Open Voice Capture"
        className="fixed right-4 bottom-[74px] lg:bottom-7 lg:right-7 z-40 min-h-[48px] min-w-[48px] lg:min-h-[52px] px-3.5 lg:px-4 rounded-2xl bg-[#18222F] text-white shadow-lg shadow-[#18222F]/18 hover:bg-[#253447] active:scale-[0.97] transition-all duration-150 inline-flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5E7A]"
      >
        <Mic size={18} />
        <span className="hidden sm:inline text-sm font-medium whitespace-nowrap">
          Voice Capture
        </span>
      </button>

      {/* Mobile Fixed 5-Tab Bottom Bar (Today · Tasks · Calendar · Compass · Review) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E9ED] pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px]">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                  isActive ? 'text-[#18222F]' : 'text-[#768392]'
                }`}
              >
                <span className={isActive ? 'text-[#2E9A74]' : 'text-[#7B8794]'}>{item.icon}</span>
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <VoiceCaptureModal
        isOpen={voiceModalOpen}
        onClose={() => {
          setVoiceModalOpen(false);
          setActiveTriageItem(null);
        }}
        defaultDate={selectedDate}
        triageItem={activeTriageItem}
      />

      {/* Delete Undo Safeguard Bar */}
      {undoState && (
        <div
          role="status"
          className="fixed left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 bottom-[74px] lg:bottom-7 z-50 sm:min-w-[320px] max-w-md rounded-2xl bg-[#18222F] text-white px-4 py-3 shadow-xl flex items-center justify-between gap-3"
        >
          <p className="text-xs font-medium truncate">{undoState.label}</p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={undoLastDelete}
              className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold text-[#5ADBB8] transition-colors"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={dismissUndo}
              aria-label="Dismiss undo notice"
              className="text-[#94A3B8] hover:text-white p-1"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <GoalEditorModal config={editorConfig} onClose={() => setEditorConfig(null)} />
      <TodoEditorModal config={todoEditorConfig} onClose={() => setTodoEditorConfig(null)} />
      <EventEditorModal config={eventEditorConfig} onClose={() => setEventEditorConfig(null)} />
      <FocusTimerModal
        session={focusSession}
        onClose={() => setFocusSession(null)}
        onSessionLogged={logFocusSession}
        onCompleteTarget={(session) => {
          if (session.kind === 'goal') {
            toggleDailyGoalCompletion(session.id);
          } else if (session.kind === 'todo') {
            toggleTodoCompletion(session.id);
          }
        }}
      />
      <TemplatesModal isOpen={templatesModalOpen} onClose={() => setTemplatesModalOpen(false)} />
      <OnboardingModal
        isOpen={!data.onboardingCompleted || onboardingManualOpen}
        onClose={() => setOnboardingManualOpen(false)}
      />

      {isLocked && appLockConfig?.enabled && (
        <AppLockScreen config={appLockConfig} onUnlock={() => setIsLocked(false)} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <GoalStoreProvider>
      <AimfinitiShell />
    </GoalStoreProvider>
  );
}
