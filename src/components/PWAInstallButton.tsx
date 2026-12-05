import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isNativeMobile } from '../utils/nativeBridge';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'sidebar' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Suppress install prompt when already running as a native Capacitor app or installed PWA
  if (isInstalled || isNativeMobile()) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const label = isInstallable
    ? 'Install App'
    : isIOS
      ? 'Install on iPhone'
      : isAndroid
        ? 'Install on Android'
        : 'Install on Phone';

  return (
    <>
      {variant === 'compact' && (
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D8DFE8] bg-white text-xs font-medium text-[#18222F] hover:bg-[#F4F6F9] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          {isInstallable ? <Download size={13} /> : <Smartphone size={13} />}
          <span>{label}</span>
        </button>
      )}

      {variant === 'sidebar' && (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DCE2EA] bg-[#F8FAFC] text-xs font-medium text-[#18222F] hover:bg-[#EEF2F6] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          {isInstallable ? <Download size={14} /> : <Smartphone size={14} />}
          <span>{label}</span>
        </button>
      )}

      {variant === 'card' && (
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8DFE8] bg-white text-sm font-medium text-[#17212B] hover:bg-[#F5F7FA] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
        >
          {isInstallable ? <Download size={15} /> : <Smartphone size={15} />}
          <span>{label}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#121A24]/45 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E8EE] shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFF2F6] flex items-center justify-between gap-3">
              <h3 id="pwa-install-guide-title" className="text-base font-semibold text-[#17212B]">
                Install aimfiniti on iPhone & Android
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6E7A88] hover:text-[#17212B] hover:bg-[#F2F5F8]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-[#45515E]">
              <p className="text-xs text-[#647281] leading-relaxed">
                aimfiniti works offline as an installable home-screen app on both Apple iOS and
                Android phones, with all goals kept strictly on your device.
              </p>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#17212B]">
                  Apple iPhone / iPad (Safari)
                </p>
                <ol className="list-decimal list-inside space-y-1 text-xs text-[#546270] leading-relaxed">
                  <li>Open aimfiniti in Safari and tap the Share icon in the toolbar.</li>
                  <li>Scroll down and tap Add to Home Screen.</li>
                  <li>Tap Add to launch aimfiniti full-screen offline.</li>
                </ol>
              </div>

              <div className="pt-3 border-t border-[#EFF2F6] space-y-1.5">
                <p className="text-xs font-semibold text-[#17212B]">Android (Chrome / Edge)</p>
                <ol className="list-decimal list-inside space-y-1 text-xs text-[#546270] leading-relaxed">
                  <li>Open aimfiniti in Chrome and tap the browser menu (three dots).</li>
                  <li>Tap Install app or Add to Home screen.</li>
                  <li>Confirm Install to add aimfiniti to your app drawer.</li>
                </ol>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#EFF2F6] bg-[#FAFBFD] flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
