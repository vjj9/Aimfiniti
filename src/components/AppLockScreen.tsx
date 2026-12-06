import React, { useCallback, useEffect, useState } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import {
  AppLockConfig,
  authenticateLocalBiometric,
  getRemainingCooldownSeconds,
  verifyPinWithStatus,
} from '../utils/appLock';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/nativeBridge';

interface AppLockScreenProps {
  config: AppLockConfig;
  onUnlock: () => void;
}

export const AppLockScreen: React.FC<AppLockScreenProps> = ({ config, onUnlock }) => {
  const [digits, setDigits] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(() =>
    getRemainingCooldownSeconds()
  );

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      const next = getRemainingCooldownSeconds();
      setCooldownSeconds(next);
      if (next === 0) {
        setErrorMsg(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const attemptVerify = useCallback(
    async (pinCandidate: string) => {
      setChecking(true);
      const res = await verifyPinWithStatus(pinCandidate);
      setChecking(false);
      if (res.ok) {
        void triggerSuccessHaptic();
        setDigits('');
        setErrorMsg(null);
        setCooldownSeconds(0);
        onUnlock();
      } else {
        void triggerLightHaptic();
        setDigits('');
        if (res.cooldownSeconds && res.cooldownSeconds > 0) {
          setCooldownSeconds(res.cooldownSeconds);
          setErrorMsg(`Too many attempts. Try again in ${res.cooldownSeconds}s.`);
        } else if (res.attemptsRemaining !== undefined) {
          setErrorMsg(
            `Incorrect PIN (${res.attemptsRemaining} ${
              res.attemptsRemaining === 1 ? 'try' : 'tries'
            } remaining).`
          );
        } else {
          setErrorMsg('Incorrect PIN. Please try again.');
        }
      }
    },
    [onUnlock]
  );

  const handleDigit = useCallback(
    (d: string) => {
      if (checking || cooldownSeconds > 0) return;
      void triggerLightHaptic();
      setErrorMsg(null);
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + d;
        if (next.length === 4) {
          void attemptVerify(next);
        }
        return next;
      });
    },
    [checking, cooldownSeconds, attemptVerify]
  );

  const handleBackspace = useCallback(() => {
    if (checking || cooldownSeconds > 0) return;
    void triggerLightHaptic();
    setDigits((prev) => prev.slice(0, -1));
  }, [checking, cooldownSeconds]);

  const handleBiometric = useCallback(async () => {
    if (cooldownSeconds > 0) return;
    setErrorMsg(null);
    const ok = await authenticateLocalBiometric();
    if (ok) {
      void triggerSuccessHaptic();
      onUnlock();
    } else {
      setErrorMsg('Biometric unlock cancelled. Enter your 4-digit PIN.');
    }
  }, [cooldownSeconds, onUnlock]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace]);

  const keypadRows = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
  ];

  const isLockedOut = cooldownSeconds > 0;

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#F6F7F9] flex flex-col items-center justify-center px-6 py-8 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock aimfiniti"
    >
      <div className="w-full max-w-xs flex flex-col items-center">
        <div className="flex items-center gap-2.5 mb-4">
          <img
            src="/assets/aistudio/image_b2aa049c.png"
            alt="aimfiniti logo"
            referrerPolicy="no-referrer"
            className="w-9 h-9 object-contain"
          />
          <span className="font-display text-2xl font-bold tracking-tight text-[#17212B]">
            aimfiniti
          </span>
        </div>

        <p className="text-sm font-medium text-[#17212B] flex items-center gap-1.5">
          <Lock size={14} className="text-[#5B6775]" />
          <span>Enter your 4-digit PIN</span>
        </p>
        <p className="text-xs text-[#6B7785] mt-1">
          Private on-device lock · Zero cloud accounts
        </p>

        {/* 4 PIN Indicators */}
        <div className="mt-7 flex items-center gap-4" aria-live="polite">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-150 ${
                  filled
                    ? 'bg-[#18222F] border-[#18222F] scale-110'
                    : 'bg-white border-[#BCC5D0]'
                }`}
              />
            );
          })}
        </div>

        <p className="min-h-[20px] mt-3 text-xs text-[#B4434E] font-medium text-center font-mono tabular-nums">
          {isLockedOut
            ? `Paused for security · Try again in ${cooldownSeconds}s`
            : errorMsg || ''}
        </p>

        {/* Numeric Keypad */}
        <div className="mt-5 grid grid-cols-3 gap-3.5 w-full max-w-[252px]">
          {keypadRows.flat().map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              disabled={checking || isLockedOut}
              className="h-16 rounded-2xl bg-white border border-[#E4E8EE] text-xl font-semibold font-mono tabular-nums text-[#17212B] hover:bg-[#F0F4F8] disabled:opacity-45 active:scale-[0.96] transition-all flex items-center justify-center"
            >
              {digit}
            </button>
          ))}

          {config.biometricEnabled ? (
            <button
              type="button"
              onClick={handleBiometric}
              disabled={isLockedOut}
              aria-label="Unlock with Face ID or Touch ID"
              title="Unlock with device biometrics"
              className="h-16 rounded-2xl bg-[#EEF6F2] border border-[#C6E0D3] text-[#1F543F] hover:bg-[#E2EFE8] disabled:opacity-45 active:scale-[0.96] transition-all flex items-center justify-center"
            >
              <Fingerprint size={22} />
            </button>
          ) : (
            <span aria-hidden="true" />
          )}

          <button
            type="button"
            onClick={() => handleDigit('0')}
            disabled={checking || isLockedOut}
            className="h-16 rounded-2xl bg-white border border-[#E4E8EE] text-xl font-semibold font-mono tabular-nums text-[#17212B] hover:bg-[#F0F4F8] disabled:opacity-45 active:scale-[0.96] transition-all flex items-center justify-center"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleBackspace}
            disabled={digits.length === 0 || checking || isLockedOut}
            aria-label="Delete last digit"
            className="h-16 rounded-2xl bg-transparent text-[#5B6775] hover:bg-[#ECEFF3] hover:text-[#17212B] disabled:opacity-35 active:scale-[0.96] transition-all flex items-center justify-center"
          >
            <Delete size={20} />
          </button>
        </div>

        {config.biometricEnabled && !isLockedOut && (
          <button
            type="button"
            onClick={handleBiometric}
            className="mt-6 text-xs font-medium text-[#2F5E7A] hover:underline"
          >
            Use Face ID / Touch ID instead
          </button>
        )}
      </div>
    </div>
  );
};
