import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Inbox, Mic, MicOff, Square, X } from 'lucide-react';
import { EnergyRequirement, TodoPriority, VoiceTriageItem } from '../types/goals';
import { getEnergyLabel, useGoalStore } from '../store/useGoalStore';
import { getTodayKey } from '../utils/dates';
import { PillarIcon } from './PillarIcon';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const SAMPLE_DICTATIONS = [
  'Stretch calves and walk for fifteen minutes after lunch',
  'Pick up groceries and fresh basil before dinner',
  'Draft two paragraphs on calm interfaces before shutting down laptop',
];

interface VoiceCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDate: string;
  triageItem?: VoiceTriageItem | null;
}

export const VoiceCaptureModal: React.FC<VoiceCaptureModalProps> = ({
  isOpen,
  onClose,
  defaultDate,
  triageItem,
}) => {
  const {
    data,
    resolveWeeklyLineage,
    addDailyGoal,
    addTodo,
    addVoiceTriageItem,
    assignVoiceTriageItem,
    assignVoiceTriageAsTodo,
  } = useGoalStore();

  const [destination, setDestination] = useState<'goal' | 'todo'>('goal');
  const [transcript, setTranscript] = useState('');
  const [selectedWeeklyId, setSelectedWeeklyId] = useState<string>('');
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [energyLevel, setEnergyLevel] = useState<EnergyRequirement>('low');
  const [todoPriority, setTodoPriority] = useState<TodoPriority>('normal');
  const [scheduledDate, setScheduledDate] = useState<string>(defaultDate || getTodayKey());
  const [scheduledTime, setScheduledTime] = useState<string>('');
  const [isListening, setIsListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  const activeWeeklyOptions = useMemo(() => {
    return data.weeklyGoals
      .filter((w) => w.status === 'active')
      .map((w) => resolveWeeklyLineage(w.id))
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [data.weeklyGoals, resolveWeeklyLineage]);

  useEffect(() => {
    if (!isOpen) return;
    setScheduledDate(defaultDate || getTodayKey());
    setScheduledTime('');
    setMicNote(null);
    setDestination('goal');
    setSelectedListId(data.todoLists[0]?.id || 'list-personal');
    setTodoPriority('normal');
    if (triageItem) {
      setTranscript(triageItem.transcript);
      setEnergyLevel(triageItem.energyLevel);
    } else {
      setTranscript('');
      setEnergyLevel('low');
    }
    setSelectedWeeklyId('');

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      setIsListening(false);
    };
  }, [isOpen, triageItem, defaultDate, data.todoLists]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const startListening = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicNote(
        'Browser speech recognition is unavailable here—type your note or tap a sample phrase below.'
      );
      return;
    }
    setMicNote(null);
    try {
      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      const baseText = transcript.trim();

      recognition.onresult = (event) => {
        let spoken = '';
        for (let i = 0; i < event.results.length; i++) {
          spoken += event.results[i][0]?.transcript || '';
        }
        const combined = baseText ? `${baseText} ${spoken.trim()}` : spoken.trim();
        setTranscript(combined);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicNote('Microphone permission was declined. You can still type or edit directly.');
        } else {
          setMicNote('Voice capture paused. Edit your note or tap Start Recording to try again.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setMicNote('Could not start on-device microphone capture. Type your note directly below.');
    }
  };

  const cleanedText = transcript.trim();

  const canSave =
    cleanedText.length > 0 && (destination === 'todo' || selectedWeeklyId.length > 0);

  const handleSave = () => {
    if (!canSave) return;
    stopListening();

    if (destination === 'goal') {
      if (triageItem) {
        assignVoiceTriageItem(triageItem.id, {
          title: cleanedText,
          weeklyGoalId: selectedWeeklyId,
          scheduledDate,
          scheduledTime: scheduledTime || undefined,
          energyLevel,
        });
      } else {
        addDailyGoal({
          title: cleanedText,
          weeklyGoalId: selectedWeeklyId,
          scheduledDate,
          scheduledTime: scheduledTime || undefined,
          energyLevel,
          voiceTranscript: cleanedText,
        });
      }
    } else {
      if (triageItem) {
        assignVoiceTriageAsTodo(triageItem.id, {
          title: cleanedText,
          listId: selectedListId,
          dueDate: scheduledDate || undefined,
          scheduledTime: scheduledTime || undefined,
          priority: todoPriority,
        });
      } else {
        addTodo({
          title: cleanedText,
          listId: selectedListId,
          dueDate: scheduledDate || undefined,
          scheduledTime: scheduledTime || undefined,
          priority: todoPriority,
          voiceTranscript: cleanedText,
        });
      }
    }

    onClose();
  };

  const handleHoldInTriage = () => {
    if (!cleanedText) return;
    stopListening();
    if (!triageItem) {
      addVoiceTriageItem(cleanedText, energyLevel);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#121A24]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-capture-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopListening();
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E8EE] shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-10 h-1.5 rounded-full bg-[#D3DAE2]" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EFF2F6] flex items-center justify-between gap-4">
          <div>
            <h2 id="voice-capture-title" className="text-base font-semibold text-[#17212B]">
              {triageItem ? 'Assign Voice Capture' : 'On-Device Voice Capture'}
            </h2>
            <p className="text-xs text-[#647281] mt-0.5">
              Save as an aligned Daily Goal or a quick independent To-Do—100% locally.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopListening();
              onClose();
            }}
            aria-label="Close voice capture"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6E7A88] hover:text-[#17212B] hover:bg-[#F2F5F8]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Mic Controls */}
          {!triageItem && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F6F8FA] border border-[#E8ECF1]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={isListening ? stopListening : startListening}
                  className={`min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center transition-all duration-150 shrink-0 ${
                    isListening
                      ? 'bg-[#B4434E] text-white'
                      : 'bg-[#18222F] text-white hover:bg-[#263549]'
                  }`}
                  aria-label={isListening ? 'Stop recording' : 'Start voice recording'}
                >
                  {isListening ? (
                    <Square size={16} fill="currentColor" />
                  ) : speechSupported ? (
                    <Mic size={18} />
                  ) : (
                    <MicOff size={18} />
                  )}
                </button>
                <div>
                  <p className="text-sm font-medium text-[#17212B]">
                    {isListening ? 'Listening on-device…' : 'Tap to speak a goal or errand'}
                  </p>
                  <p className="text-xs text-[#647281] mt-0.5">
                    {isListening
                      ? 'Speak naturally—tap stop when finished.'
                      : 'Zero AI · no audio leaves this device.'}
                  </p>
                </div>
              </div>

              {isListening && (
                <div className="flex items-center gap-1 h-6 px-2" aria-hidden="true">
                  {[0.5, 1, 0.7, 0.9, 0.45].map((h, idx) => (
                    <span
                      key={idx}
                      className="w-1 bg-[#2E9A74] rounded-full animate-pulse"
                      style={{
                        height: `${Math.round(h * 22)}px`,
                        animationDelay: `${idx * 110}ms`,
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {micNote && (
            <p className="text-xs text-[#6B5434] bg-[#FBF6EE] border border-[#EADBC4] px-3.5 py-2.5 rounded-xl">
              {micNote}
            </p>
          )}

          {/* Transcript Input */}
          <div>
            <label
              htmlFor="voice-transcript-input"
              className="block text-xs font-medium text-[#45515E] mb-1.5"
            >
              Captured text
            </label>
            <textarea
              id="voice-transcript-input"
              rows={2}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="e.g., Pick up groceries or read 10 pages before bed"
              className="w-full rounded-xl border border-[#D8DFE8] bg-white px-3.5 py-2.5 text-sm text-[#17212B] placeholder:text-[#98A4B2] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30 focus:border-[#2F5E7A]"
            />

            {!triageItem && !cleanedText && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7785]">
                <span>Quick sample:</span>
                {SAMPLE_DICTATIONS.map((phrase, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setTranscript(phrase)}
                    className="text-[#2F5E7A] hover:underline text-left"
                  >
                    “{phrase.slice(0, 32)}…”
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Destination Switch: Aligned Daily Goal vs Independent To-Do */}
          <div>
            <span className="block text-xs font-medium text-[#45515E] mb-1.5">Save as</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#ECEFF3] rounded-xl">
              <button
                type="button"
                onClick={() => setDestination('goal')}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  destination === 'goal'
                    ? 'bg-white text-[#17212B] shadow-2xs'
                    : 'text-[#5B6775] hover:text-[#17212B]'
                }`}
              >
                Aligned Daily Goal
              </button>
              <button
                type="button"
                onClick={() => setDestination('todo')}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  destination === 'todo'
                    ? 'bg-white text-[#17212B] shadow-2xs'
                    : 'text-[#5B6775] hover:text-[#17212B]'
                }`}
              >
                General To-Do Errand
              </button>
            </div>
          </div>

          {/* Date + Optional Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="voice-date-input"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                {destination === 'goal' ? 'Scheduled date' : 'Due date'}
              </label>
              <input
                id="voice-date-input"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#17212B]"
              />
            </div>

            <div>
              <label
                htmlFor="voice-time-input"
                className="block text-xs font-medium text-[#45515E] mb-1.5"
              >
                Time slot (optional)
              </label>
              <input
                id="voice-time-input"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D8DFE8] bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#17212B]"
              />
            </div>
          </div>

          {/* Goal-specific Energy & Weekly Focus Picker */}
          {destination === 'goal' ? (
            <>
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
                <p className="text-[11px] text-[#73808E] mt-1">
                  {energyLevel === 'low'
                    ? 'Visible in Low-Energy Mode.'
                    : `${getEnergyLabel(energyLevel)} — paused in Low-Energy Mode.`}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-medium text-[#45515E]">
                    Link to parent Weekly Focus (required)
                  </span>
                  <span className="text-[11px] text-[#7B8794]">No orphan daily goals</span>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {activeWeeklyOptions.map((opt) => {
                    const isSelected = selectedWeeklyId === opt.weekly.id;
                    return (
                      <button
                        key={opt.weekly.id}
                        type="button"
                        onClick={() => setSelectedWeeklyId(opt.weekly.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all duration-150 flex items-start justify-between gap-3 ${
                          isSelected
                            ? 'bg-[#F1F6FA] border-[#2F5E7A]'
                            : 'bg-white border-[#E4E8EE] hover:border-[#C7D0DC]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                            style={{ backgroundColor: `${opt.pillar.colorHex}18` }}
                          >
                            <PillarIcon
                              name={opt.pillar.iconName}
                              size={14}
                              color={opt.pillar.colorHex}
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#17212B] leading-snug">
                              {opt.weekly.title}
                            </p>
                            <p className="text-[11px] text-[#667382] mt-0.5 truncate">
                              {opt.pillar.name} · {opt.monthly.title}
                            </p>
                          </div>
                        </div>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-[#2F5E7A] text-white flex items-center justify-center shrink-0 mt-0.5">
                            <Check size={12} strokeWidth={2.75} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            /* General To-Do List & Priority Picker */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="voice-list-select"
                  className="block text-xs font-medium text-[#45515E] mb-1.5"
                >
                  To-Do list
                </label>
                <select
                  id="voice-list-select"
                  value={selectedListId}
                  onChange={(e) => setSelectedListId(e.target.value)}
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
                      onClick={() => setTodoPriority(p)}
                      className={`min-h-[36px] px-2 py-1 text-xs font-medium rounded-lg transition-colors capitalize ${
                        todoPriority === p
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
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-[#EFF2F6] bg-[#FAFBFD] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
          {!triageItem ? (
            <button
              type="button"
              disabled={!cleanedText}
              onClick={handleHoldInTriage}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8DFE8] bg-white text-xs font-medium text-[#354250] hover:bg-[#F3F5F8] disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Inbox size={14} />
              <span>Hold in Triage Tray</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium text-[#5B6775] hover:text-[#17212B]"
            >
              Cancel
            </button>
          )}

          <button
            type="button"
            disabled={!canSave}
            onClick={handleSave}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#263549] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            {destination === 'goal' ? 'Lock Into Hierarchy' : 'Save to To-Do List'}
          </button>
        </div>
      </div>
    </div>
  );
};
