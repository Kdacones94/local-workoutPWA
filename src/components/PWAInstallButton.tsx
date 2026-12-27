import React, { useState } from 'react';
import { Download, Share2, PlusSquare, X, Monitor, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  // Native Chromium / Edge / Android / ChromeOS Install Prompt
  if (isInstallable) {
    return (
      <button
        onClick={install}
        className={
          compact
            ? 'flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white ios-btn-primary rounded-full transition active:scale-95 whitespace-nowrap shrink-0'
            : 'flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white ios-btn-primary rounded-2xl transition-all active:scale-95'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  // iOS / iPadOS Safari & macOS Safari Guided Install Flow
  const showManualGuideButton = isIOS || platform === 'desktop-safari';
  if (!showManualGuideButton && compact) {
    return null;
  }

  const label = isIOS
    ? compact
      ? 'Install'
      : 'Install on iOS / iPadOS'
    : platform === 'desktop-safari'
    ? compact
      ? 'Add to Dock'
      : 'Install on macOS Safari'
    : 'How to Install App';

  return (
    <>
      <button
        onClick={() => setShowGuide(true)}
        className={
          compact
            ? 'flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-100 ios-glass-subtle hover:bg-white/10 rounded-full transition-colors whitespace-nowrap shrink-0'
            : 'flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-100 ios-glass-subtle hover:bg-white/10 rounded-2xl transition-all'
        }
        title="Install IronGrindr as an offline app"
      >
        {isIOS ? (
          <Smartphone className="w-3.5 h-3.5 shrink-0 text-[#34D399]" />
        ) : (
          <Monitor className="w-3.5 h-3.5 shrink-0 text-[#34D399]" />
        )}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-4">
          <div className="w-full max-w-sm rounded-[28px] ios-glass p-6">
            <div className="ios-sheet-grabber sm:hidden" />
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="IronGrindr"
                  className="w-8 h-8 rounded-[10px] shrink-0"
                />
              <h3 className="text-base font-bold text-white tracking-tight">
                {isIOS
                  ? 'Install on iPhone / iPad'
                  : platform === 'desktop-safari'
                  ? 'Install on macOS Safari'
                  : 'Install IronGrindr PWA'}
              </h3>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-3 text-sm text-zinc-300">
                <div className="flex items-start gap-3 p-3 bg-white/[0.04] rounded-2xl border border-white/[0.08]">
                  <Share2 className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-white">1. Tap Share</span>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Tap the Share button in Safari&apos;s toolbar.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-white/[0.04] rounded-2xl border border-white/[0.08]">
                  <PlusSquare className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-white">2. Add to Home Screen</span>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Scroll down and select <strong>Add to Home Screen</strong>, then tap <strong>Add</strong> for full offline standalone mode.
                    </p>
                  </div>
                </div>
              </div>
            ) : platform === 'desktop-safari' ? (
              <div className="mt-4 space-y-3 text-sm text-zinc-300">
                <div className="flex items-start gap-3 p-3 bg-white/[0.04] rounded-2xl border border-white/[0.08]">
                  <Monitor className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-white">Add to macOS Dock</span>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      In Safari&apos;s menu bar, click <strong>File &rarr; Add to Dock...</strong> or click the Share icon in the toolbar and choose <strong>Add to Dock</strong>.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-zinc-300">
                <div className="flex items-start gap-3 p-3 bg-white/[0.04] rounded-2xl border border-white/[0.08]">
                  <Download className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-white">Browser Menu Install</span>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Open your browser&apos;s address bar install icon or menu (<strong>Install IronGrindr</strong> / <strong>Add to Home Screen</strong>).
                    </p>
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-zinc-800 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
