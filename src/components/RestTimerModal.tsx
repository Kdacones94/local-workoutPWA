import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX, X, ChevronDown, ChevronUp, Plus, Minus } from 'lucide-react';
import { formatTimeDigital } from '../lib/calculations';
import { soundManager } from '../lib/sound';
import { LocalStorageManager } from '../lib/storage';

interface RestTimerProps {
  initialSeconds: number;
  isActive: boolean;
  onClose: () => void;
  onFinish?: () => void;
}

export const RestTimerOverlay: React.FC<RestTimerProps> = ({
  initialSeconds,
  isActive,
  onClose,
  onFinish,
}) => {
  const [totalSeconds, setTotalSeconds] = useState(initialSeconds);
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(isActive);
  const [isMinimized, setIsMinimized] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(
    () => LocalStorageManager.getPreferences().soundEnabled
  );

  // Reset when initialSeconds prop updates
  useEffect(() => {
    setTotalSeconds(initialSeconds);
    setSecondsLeft(initialSeconds);
    setIsRunning(true);
  }, [initialSeconds]);

  useEffect(() => {
    if (!isRunning || secondsLeft <= 0) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsRunning(false);
          const prefs = LocalStorageManager.getPreferences();
          if (soundEnabled && prefs.soundEnabled) {
            soundManager.playRestTimerComplete();
          } else if (prefs.vibrateEnabled && typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate([200, 100, 200]);
          }
          if (onFinish) onFinish();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isRunning, secondsLeft, soundEnabled, onFinish]);

  const handleAdjustTime = (delta: number) => {
    setSecondsLeft((prev) => Math.max(0, prev + delta));
    setTotalSeconds((prev) => Math.max(prev, secondsLeft + delta));
  };

  const percentComplete = totalSeconds > 0 ? ((totalSeconds - secondsLeft) / totalSeconds) * 100 : 100;

  if (secondsLeft <= 0 && !isRunning) {
    return null;
  }

  // Minimized floating banner
  if (isMinimized) {
    return (
      <div className="fixed bottom-24 right-4 z-40 flex items-center gap-3 ios-glass border-[#10b981]/40 rounded-2xl p-2.5 px-4 animate-in slide-in-from-bottom-2">
        <button
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-2 text-left"
        >
          <div className="relative w-8 h-8 flex items-center justify-center">
            <svg className="w-8 h-8 transform -rotate-90">
              <circle cx="16" cy="16" r="13" stroke="rgba(255,255,255,0.12)" strokeWidth="2.5" fill="none" />
              <circle
                cx="16"
                cy="16"
                r="13"
                stroke="#10b981"
                strokeWidth="2.5"
                fill="none"
                strokeDasharray="81.68"
                strokeDashoffset={81.68 * (1 - percentComplete / 100)}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute text-[10px] font-mono font-bold text-white tabular-nums">
              {secondsLeft}s
            </span>
          </div>
          <div>
            <div className="text-[11px] font-medium text-zinc-400">Rest Timer</div>
            <div className="text-sm font-bold text-[#34d399] font-mono tabular-nums leading-none">
              {formatTimeDigital(secondsLeft)}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 border-l border-white/[0.1] pl-2">
          <button
            onClick={() => handleAdjustTime(30)}
            className="px-2 py-1 text-xs font-semibold rounded-lg bg-white/[0.08] text-zinc-100 hover:bg-white/[0.14]"
          >
            +30s
          </button>
          <button
            onClick={() => setIsMinimized(false)}
            className="p-1 rounded-lg text-zinc-400 hover:text-white"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Expanded card modal / floating drawer
  return (
    <div className="fixed bottom-24 left-4 right-4 md:left-auto md:right-6 md:w-80 z-40 ios-glass rounded-[28px] p-5 animate-in slide-in-from-bottom-4">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#10b981]" />
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">Rest Timer</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white transition"
            title={soundEnabled ? 'Mute Chime' : 'Unmute Chime'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setIsMinimized(true)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white transition"
            title="Minimize"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white transition"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Countdown Center */}
      <div className="my-4 flex flex-col items-center justify-center">
        <div className="relative w-36 h-36 flex items-center justify-center">
          <svg className="w-36 h-36 transform -rotate-90">
            <circle cx="72" cy="72" r="62" stroke="#27272a" strokeWidth="8" fill="none" />
            <circle
              cx="72"
              cy="72"
              r="62"
              stroke="#10b981"
              strokeWidth="8"
              fill="none"
              strokeDasharray="389.5"
              strokeDashoffset={389.5 * (1 - percentComplete / 100)}
              strokeLinecap="round"
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="text-3xl font-extrabold text-white font-mono tracking-tight tabular-nums">
              {formatTimeDigital(secondsLeft)}
            </span>
            <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-widest mt-0.5">
              {isRunning ? 'RESTING' : 'PAUSED'}
            </span>
          </div>
        </div>
      </div>

      {/* Quick Adjustment Buttons */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        <button
          onClick={() => handleAdjustTime(-15)}
          className="flex items-center justify-center gap-1 py-2 text-xs font-semibold rounded-xl bg-white/[0.07] text-zinc-200 hover:bg-white/[0.12] transition"
        >
          <Minus className="w-3 h-3" /> 15s
        </button>
        <button
          onClick={() => handleAdjustTime(30)}
          className="flex items-center justify-center gap-1 py-2 text-xs font-semibold rounded-xl bg-white/[0.07] text-zinc-200 hover:bg-white/[0.12] transition"
        >
          <Plus className="w-3 h-3" /> 30s
        </button>
        <button
          onClick={() => handleAdjustTime(60)}
          className="flex items-center justify-center gap-1 py-2 text-xs font-semibold rounded-xl bg-white/[0.07] text-zinc-200 hover:bg-white/[0.12] transition"
        >
          <Plus className="w-3 h-3" /> 1m
        </button>
        <button
          onClick={() => {
            setSecondsLeft(0);
            setIsRunning(false);
            if (onFinish) onFinish();
            onClose();
          }}
          className="py-2 text-xs font-semibold rounded-xl bg-[#FF453A]/15 text-[#FF453A] hover:bg-[#FF453A]/25 transition"
        >
          Skip
        </button>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3">
        <button
          onClick={() => {
            setSecondsLeft(totalSeconds);
            setIsRunning(true);
          }}
          className="p-2.5 rounded-2xl bg-white/[0.08] text-zinc-300 hover:bg-white/[0.14] hover:text-white transition"
          title="Reset"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          onClick={() => setIsRunning(!isRunning)}
          className="flex-1 py-2.5 rounded-2xl ios-btn-primary font-semibold text-sm text-white flex items-center justify-center gap-2 active:scale-95 transition"
        >
          {isRunning ? (
            <>
              <Pause className="w-4 h-4 fill-white" /> Pause
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-white" /> Resume
            </>
          )}
        </button>
      </div>
    </div>
  );
};
