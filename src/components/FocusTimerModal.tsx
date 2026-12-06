import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/nativeBridge';

export interface FocusSessionTarget {
  id: string;
  kind: 'goal' | 'todo' | 'event' | 'free';
  title: string;
  subtitle?: string;
  colorHex?: string;
  pillarId?: string;
  defaultMinutes?: number;
}

interface FocusTimerModalProps {
  session: FocusSessionTarget | null;
  onClose: () => void;
  onCompleteTarget?: (session: FocusSessionTarget) => void;
  onSessionLogged?: (payload: {
    minutes: number;
    targetTitle: string;
    kind: 'goal' | 'todo' | 'event' | 'free';
    pillarId?: string;
  }) => void;
}

const PRESET_MINUTES = [15, 25, 45, 60];

function playGentleChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 calm triad
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.8);
    });
  } catch {
    // Ignore audio context restriction errors
  }
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FocusTimerModal: React.FC<FocusTimerModalProps> = ({
  session,
  onClose,
  onCompleteTarget,
  onSessionLogged,
}) => {
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState(true);

  const lastSessionIdRef = useRef<string | null>(null);
  // Timestamp-based countdown so backgrounding mobile or sleeping browser tab never causes drift
  const endTimestampRef = useRef<number | null>(null);
  const sessionLoggedRef = useRef<boolean>(false);

  const logElapsedIfMeaningful = useCallback(
    (forceFullMinutes?: number) => {
      if (!session || sessionLoggedRef.current || !onSessionLogged) return;
      const elapsedSeconds =
        forceFullMinutes !== undefined
          ? forceFullMinutes * 60
          : Math.max(0, durationMinutes * 60 - secondsLeft);
      const mins = Math.round(elapsedSeconds / 60);
      if (mins >= 1) {
        sessionLoggedRef.current = true;
        onSessionLogged({
          minutes: mins,
          targetTitle: session.title,
          kind: session.kind,
          pillarId: session.pillarId,
        });
      }
    },
    [session, onSessionLogged, durationMinutes, secondsLeft]
  );

  useEffect(() => {
    if (!session) {
      lastSessionIdRef.current = null;
      endTimestampRef.current = null;
      sessionLoggedRef.current = false;
      return;
    }
    if (lastSessionIdRef.current !== session.id) {
      const initialMins =
        session.defaultMinutes && session.defaultMinutes >= 5 && session.defaultMinutes <= 180
          ? session.defaultMinutes
          : 25;
      setDurationMinutes(initialMins);
      setSecondsLeft(initialMins * 60);
      setIsRunning(false);
      setIsFinished(false);
      setIsMinimized(false);
      endTimestampRef.current = null;
      sessionLoggedRef.current = false;
      lastSessionIdRef.current = session.id;
    }
  }, [session]);

  const syncFromClock = useCallback(() => {
    if (!endTimestampRef.current) return;
    const remainingMs = endTimestampRef.current - Date.now();
    if (remainingMs <= 0) {
      endTimestampRef.current = null;
      setSecondsLeft(0);
      setIsRunning(false);
      setIsFinished(true);
      setIsMinimized(false);
      void triggerSuccessHaptic();
      if (chimeEnabled) playGentleChime();
      logElapsedIfMeaningful(durationMinutes);
    } else {
      setSecondsLeft(Math.ceil(remainingMs / 1000));
    }
  }, [chimeEnabled, durationMinutes, logElapsedIfMeaningful]);

  useEffect(() => {
    if (!session || !isRunning) return;
    if (!endTimestampRef.current) {
      endTimestampRef.current = Date.now() + secondsLeft * 1000;
    }
    const interval = window.setInterval(syncFromClock, 500);
    const onVisibility = () => {
      if (!document.hidden) syncFromClock();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [session, isRunning, secondsLeft, syncFromClock]);

  useEffect(() => {
    if (!session || isMinimized) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMinimized(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, isMinimized]);

  if (!session) return null;

  const totalSeconds = Math.max(60, durationMinutes * 60);
  const progressRatio = Math.min(1, Math.max(0, (totalSeconds - secondsLeft) / totalSeconds));
  const ringRadius = 86;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);
  const accentColor = session.colorHex || '#2E9A74';

  const selectPreset = (mins: number) => {
    void triggerLightHaptic();
    endTimestampRef.current = null;
    sessionLoggedRef.current = false;
    setDurationMinutes(mins);
    setSecondsLeft(mins * 60);
    setIsRunning(false);
    setIsFinished(false);
  };

  const handleAddFiveMinutes = () => {
    void triggerLightHaptic();
    setDurationMinutes((m) => m + 5);
    setSecondsLeft((s) => s + 300);
    if (isRunning && endTimestampRef.current) {
      endTimestampRef.current += 300000;
    }
    setIsFinished(false);
  };

  const handleReset = () => {
    void triggerLightHaptic();
    endTimestampRef.current = null;
    sessionLoggedRef.current = false;
    setIsRunning(false);
    setIsFinished(false);
    setSecondsLeft(durationMinutes * 60);
  };

  const handleToggleRun = () => {
    void triggerLightHaptic();
    if (isFinished) {
      sessionLoggedRef.current = false;
      const freshSeconds = durationMinutes * 60;
      setSecondsLeft(freshSeconds);
      endTimestampRef.current = Date.now() + freshSeconds * 1000;
      setIsFinished(false);
      setIsRunning(true);
    } else if (isRunning) {
      // Pause: freeze exact remaining seconds
      if (endTimestampRef.current) {
        const rem = Math.max(0, Math.ceil((endTimestampRef.current - Date.now()) / 1000));
        setSecondsLeft(rem);
      }
      endTimestampRef.current = null;
      setIsRunning(false);
    } else {
      endTimestampRef.current = Date.now() + secondsLeft * 1000;
      setIsRunning(true);
    }
  };

  const handleClose = () => {
    logElapsedIfMeaningful();
    endTimestampRef.current = null;
    onClose();
  };

  const handleCompleteAndClose = () => {
    void triggerSuccessHaptic();
    logElapsedIfMeaningful();
    endTimestampRef.current = null;
    if (onCompleteTarget && (session.kind === 'goal' || session.kind === 'todo')) {
      onCompleteTarget(session);
    }
    onClose();
  };

  // Minimized live focus bar so user can keep working calmly while timer runs
  if (isMinimized) {
    return (
      <div className="fixed left-4 right-4 sm:left-auto sm:right-7 bottom-[134px] lg:bottom-24 z-40 sm:w-[320px] rounded-2xl bg-[#18222F] text-white px-4 py-3 shadow-xl flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-3 min-w-0 flex-1 text-left"
        >
          <Timer size={16} className="text-[#5ADBB8] shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-mono tabular-nums font-semibold leading-none">
              {formatCountdown(secondsLeft)}
            </p>
            <p className="text-xs text-[#B6C3D1] truncate mt-1">{session.title}</p>
          </div>
        </button>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleToggleRun}
            aria-label={isRunning ? 'Pause focus timer' : 'Resume focus timer'}
            className="min-w-[36px] min-h-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            {isRunning ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label="End focus session"
            className="min-w-[36px] min-h-[36px] rounded-xl text-[#94A3B8] hover:text-white flex items-center justify-center"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#121A24]/50 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-timer-heading"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E8EE] shadow-xl overflow-hidden">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-10 h-1.5 rounded-full bg-[#D3DAE2]" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EFF2F6] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5B6775]">Calm Focus Session</p>
            <h2
              id="focus-timer-heading"
              className="text-sm font-semibold text-[#17212B] truncate mt-0.5"
            >
              {session.title}
            </h2>
            {session.subtitle && (
              <p className="text-xs text-[#6B7785] truncate">{session.subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setChimeEnabled((c) => !c)}
              aria-label={chimeEnabled ? 'Mute completion chime' : 'Enable completion chime'}
              title={chimeEnabled ? 'Chime on' : 'Chime muted'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6E7A88] hover:text-[#17212B] hover:bg-[#F2F5F8]"
            >
              {chimeEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              aria-label="Minimize focus timer"
              title="Minimize"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6E7A88] hover:text-[#17212B] hover:bg-[#F2F5F8]"
            >
              <Minimize2 size={16} />
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close focus timer"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6E7A88] hover:text-[#17212B] hover:bg-[#F2F5F8]"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Countdown Ring */}
        <div className="px-6 py-7 flex flex-col items-center">
          <div className="relative w-[204px] h-[204px] flex items-center justify-center">
            <svg
              width="204"
              height="204"
              viewBox="0 0 204 204"
              className="-rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="102"
                cy="102"
                r={ringRadius}
                fill="none"
                stroke="#ECF0F4"
                strokeWidth="8"
              />
              <circle
                cx="102"
                cy="102"
                r={ringRadius}
                fill="none"
                stroke={accentColor}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-4xl font-semibold font-mono tabular-nums tracking-tight text-[#17212B]">
                {formatCountdown(secondsLeft)}
              </span>
              <span className="text-xs text-[#647281] mt-1.5">
                {isFinished
                  ? 'Session complete'
                  : isRunning
                    ? 'One step at a time'
                    : 'Ready when you are'}
              </span>
            </div>
          </div>

          {/* Duration Presets */}
          <div className="mt-6 flex items-center gap-1.5 p-1 bg-[#ECEFF3] rounded-xl">
            {PRESET_MINUTES.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => selectPreset(mins)}
                className={`min-h-[34px] px-3.5 py-1 text-xs font-mono tabular-nums font-medium rounded-lg transition-colors whitespace-nowrap ${
                  durationMinutes === mins && !isRunning
                    ? 'bg-white text-[#17212B] shadow-2xs'
                    : 'text-[#5B6775] hover:text-[#17212B]'
                }`}
              >
                {mins}m
              </button>
            ))}
            <button
              type="button"
              onClick={handleAddFiveMinutes}
              className="min-h-[34px] px-3 py-1 text-xs font-mono tabular-nums text-[#2F5E7A] hover:bg-white rounded-lg transition-colors whitespace-nowrap"
            >
              +5m
            </button>
          </div>

          {/* Primary Controls */}
          <div className="mt-6 flex items-center gap-3 w-full">
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset timer"
              className="min-w-[48px] min-h-[48px] rounded-xl border border-[#DCE2EA] text-[#45515E] hover:bg-[#F5F7FA] flex items-center justify-center shrink-0"
            >
              <RotateCcw size={17} />
            </button>

            <button
              type="button"
              onClick={handleToggleRun}
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#253447] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {isRunning ? <Pause size={16} /> : <Play size={16} />}
              <span>
                {isFinished ? 'Start Again' : isRunning ? 'Pause' : 'Start Focus'}
              </span>
            </button>
          </div>

          {(session.kind === 'goal' || session.kind === 'todo') && onCompleteTarget && (
            <button
              type="button"
              onClick={handleCompleteAndClose}
              className="mt-3 w-full min-h-[44px] px-4 rounded-xl bg-[#EEF6F2] border border-[#C6E0D3] text-[#1F543F] text-sm font-medium hover:bg-[#E3F1EA] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Check size={16} />
              <span>Mark Complete &amp; Finish</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
