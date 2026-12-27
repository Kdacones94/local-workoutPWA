import React, { useState, useEffect, useCallback } from 'react';
import {
  Dumbbell,
  Clock,
  BookOpen,
  TrendingUp,
  Settings,
  HardDrive,
  StickyNote,
  RefreshCw,
  HelpCircle,
} from 'lucide-react';
import {
  Exercise,
  PipelineConfig,
  QuickNote,
  Routine,
  UserPreferences,
  Workout,
  WorkoutExercise,
} from './types';
import { LocalStorageManager, subscribeToStorage } from './lib/storage';
import { BackendSyncService } from './lib/backendSync';
import { ActiveWorkoutView } from './components/ActiveWorkoutView';
import { RoutinesView } from './components/RoutinesView';
import { HistoryView } from './components/HistoryView';
import { ExercisesView } from './components/ExercisesView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsAndDataView } from './components/SettingsAndDataView';
import { RestTimerOverlay } from './components/RestTimerModal';
import { WorkoutSummaryModal } from './components/WorkoutSummaryModal';
import { PlateCalculatorModal } from './components/PlateCalculatorModal';
import { QuickNotesDrawer } from './components/QuickNotesDrawer';
import { PWAInstallButton } from './components/PWAInstallButton';
import { HelpGuideModal, HelpSectionId } from './components/HelpGuideModal';
import { usePWAInstall } from './hooks/usePWAInstall';

type ActiveTab = 'workout' | 'history' | 'exercises' | 'analytics' | 'settings';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('workout');
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(
    LocalStorageManager.getPreferences()
  );
  const [pipelineConfig, setPipelineConfig] = useState<PipelineConfig>(
    LocalStorageManager.getPipelineConfig()
  );

  // Active workout session
  const [activeWorkout, setActiveWorkout] = useState<Workout | null>(null);

  // Floating Rest Timer
  const [restTimerSeconds, setRestTimerSeconds] = useState<number>(0);
  const [isRestTimerActive, setIsRestTimerActive] = useState<boolean>(false);

  // Finished workout summary celebration modal
  const [finishedWorkout, setFinishedWorkout] = useState<Workout | null>(null);

  // Standalone Plate Calculator Modal
  const [isPlateCalcOpen, setIsPlateCalcOpen] = useState<boolean>(false);

  // Global Quick Training Notes Drawer
  const [isNotesDrawerOpen, setIsNotesDrawerOpen] = useState<boolean>(false);
  const [quickNotesCount, setQuickNotesCount] = useState<number>(() =>
    LocalStorageManager.getQuickNotesSync().length
  );

  // Help, Math & Terms Modal
  const [helpModalState, setHelpModalState] = useState<{ open: boolean; section: HelpSectionId }>({
    open: false,
    section: 'math',
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const { needRefresh, applyUpdate, dismissBanner } = usePWAInstall();

  // Load and refresh state from LocalStorageManager
  const refreshAllData = useCallback(async () => {
    const w = await LocalStorageManager.getWorkouts();
    const r = await LocalStorageManager.getRoutines();
    const e = await LocalStorageManager.getExercises();
    setWorkouts(w);
    setRoutines(r);
    setExercises(e);
    setPreferences(LocalStorageManager.getPreferences());
    setPipelineConfig(LocalStorageManager.getPipelineConfig());
    setQuickNotesCount(LocalStorageManager.getQuickNotesSync().length);

    const active = LocalStorageManager.getActiveWorkout();
    setActiveWorkout(active);
  }, []);

  useEffect(() => {
    LocalStorageManager.init()
      .then(() => {
        setStorageError(null);
        return refreshAllData();
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'The local workout database could not be opened.';
        setStorageError(message);
      });

    const unsubscribe = subscribeToStorage(() => {
      refreshAllData();
    });

    // Optional companion: one probe at boot, then only when the PWA becomes visible again.
    void BackendSyncService.probeCompanion();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void BackendSyncService.probeCompanion();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Handle OS / Home Screen PWA Shortcut launch params
    if (typeof window !== 'undefined' && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') as ActiveTab | null;
      const actionParam = params.get('action');

      if (tabParam && ['workout', 'history', 'exercises', 'analytics', 'settings'].includes(tabParam)) {
        setActiveTab(tabParam);
      }

      if (actionParam === 'new-workout') {
        const existingActive = LocalStorageManager.getActiveWorkout();
        if (!existingActive) {
          const hour = new Date().getHours();
          const timeOfDay = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
          const quickWorkout: Workout = {
            id: 'workout_' + Date.now(),
            name: `${timeOfDay} Workout`,
            startTime: new Date().toISOString(),
            durationSeconds: 0,
            notes: '',
            exercises: [],
          };
          setActiveWorkout(quickWorkout);
          LocalStorageManager.setActiveWorkout(quickWorkout);
        }
        setActiveTab('workout');
      }

      if (tabParam || actionParam) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshAllData]);

  useEffect(() => {
    if (!activeWorkout || !preferences.keepScreenAwake) return;
    let wakeLock: { release: () => Promise<void> } | null = null;
    const requestLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        wakeLock = (await nav.wakeLock?.request('screen')) || null;
      } catch {
        wakeLock = null;
      }
    };
    void requestLock();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void requestLock();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      void wakeLock?.release();
    };
  }, [activeWorkout, preferences.keepScreenAwake]);

  // Start Empty Workout
  const handleStartEmptyWorkout = () => {
    const timeOfDay = new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening';
    const newWorkout: Workout = {
      id: 'workout_' + Date.now(),
      name: `${timeOfDay} Workout`,
      startTime: new Date().toISOString(),
      durationSeconds: 0,
      notes: '',
      exercises: [],
    };
    setActiveWorkout(newWorkout);
    LocalStorageManager.setActiveWorkout(newWorkout);
    setActiveTab('workout');
  };

  // Start Workout From Routine
  const handleStartWorkoutFromRoutine = (routine: Routine) => {
    const mappedExercises: WorkoutExercise[] = routine.exercises.map((template) => ({
      id: 'wex_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      exerciseId: template.exerciseId,
      exerciseName: template.exerciseName,
      category: template.category,
      notes: template.notes || '',
      supersetId: template.supersetId,
      sets: template.defaultSets.map((ds, sIdx) => ({
        id: 'set_' + Date.now() + '_' + sIdx,
        type: ds.type,
        weight: ds.weight,
        reps: ds.reps,
        completed: false,
      })),
    }));

    const newWorkout: Workout = {
      id: 'workout_' + Date.now(),
      name: routine.name,
      startTime: new Date().toISOString(),
      durationSeconds: 0,
      notes: routine.notes || '',
      routineId: routine.id,
      ...(routine.supersetRestTimers ? { supersetRestTimers: { ...routine.supersetRestTimers } } : {}),
      exercises: mappedExercises,
    };

    setActiveWorkout(newWorkout);
    LocalStorageManager.setActiveWorkout(newWorkout);
    setActiveTab('workout');
  };

  // Repeat past workout
  const handlePerformAgain = (pastWorkout: Workout) => {
    const clonedExercises: WorkoutExercise[] = pastWorkout.exercises.map((ex) => ({
      id: 'wex_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      exerciseId: ex.exerciseId,
      exerciseName: ex.exerciseName,
      category: ex.category,
      notes: ex.notes,
      supersetId: ex.supersetId,
      sets: ex.sets.map((s, sIdx) => ({
        id: 'set_' + Date.now() + '_' + sIdx,
        type: s.type,
        weight: s.weight,
        reps: s.reps,
        rpe: s.rpe,
        previousWeight: s.weight,
        previousReps: s.reps,
        completed: false,
      })),
    }));

    const newWorkout: Workout = {
      id: 'workout_' + Date.now(),
      name: pastWorkout.name,
      startTime: new Date().toISOString(),
      durationSeconds: 0,
      notes: '',
      ...(pastWorkout.supersetRestTimers
        ? { supersetRestTimers: { ...pastWorkout.supersetRestTimers } }
        : {}),
      ...(pastWorkout.supersetRestModes
        ? { supersetRestModes: { ...pastWorkout.supersetRestModes } }
        : {}),
      exercises: clonedExercises,
    };

    setActiveWorkout(newWorkout);
    LocalStorageManager.setActiveWorkout(newWorkout);
    setActiveTab('workout');
  };

  // Update live active workout state
  const handleUpdateActiveWorkout = (updated: Workout) => {
    setActiveWorkout(updated);
    LocalStorageManager.setActiveWorkout(updated);
  };

  // Finish active workout
  const handleFinishWorkout = async (completed: Workout) => {
    await LocalStorageManager.saveWorkout(completed);
    LocalStorageManager.setActiveWorkout(null);
    setActiveWorkout(null);
    setIsRestTimerActive(false);
    setFinishedWorkout(completed);
    refreshAllData();
  };

  // Cancel / Discard live workout
  const handleCancelWorkout = () => {
    LocalStorageManager.setActiveWorkout(null);
    setActiveWorkout(null);
    setIsRestTimerActive(false);
  };

  // Rest Timer Trigger
  const handleTriggerRestTimer = (seconds: number) => {
    setRestTimerSeconds(seconds);
    setIsRestTimerActive(true);
  };

  // Save Workout as Routine Template
  const handleSaveAsRoutine = async (workout: Workout) => {
    const newRoutine: Routine = {
      id: 'routine_' + Date.now(),
      name: workout.name + ' Template',
      folder: 'Custom',
      notes: workout.notes,
      ...(workout.supersetRestTimers
        ? { supersetRestTimers: { ...workout.supersetRestTimers } }
        : {}),
      exercises: workout.exercises.map((ex) => ({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        category: ex.category,
        notes: ex.notes,
        supersetId: ex.supersetId,
        defaultSets: ex.sets.map((s) => ({
          type: s.type,
          weight: s.weight,
          reps: s.reps,
        })),
      })),
    };
    await LocalStorageManager.saveRoutine(newRoutine);
    refreshAllData();
    setToastMessage(`Saved "${newRoutine.name}" to Routines`);
    setTimeout(() => setToastMessage(null), 3500);
  };

  return (
    <div className="min-h-[100dvh] bg-[#030604] text-zinc-100 flex flex-col font-sans selection:bg-emerald-600 selection:text-white relative">
      {/* Subtle Dark Forest Obsidian top atmospheric glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_80%_60%_at_50%_-15%,rgba(16,185,129,0.18),rgba(5,150,105,0.07)_50%,transparent_100%)] z-0" />
      {storageError && (
        <div className="sticky top-0 z-50 flex items-center justify-between gap-3 bg-rose-800/95 text-white text-xs font-semibold py-2 px-4" role="alert">
          <span>Workout data could not be loaded: {storageError}</span>
        </div>
      )}
      {isOffline && (
        <div className="sticky top-0 z-50 flex items-center justify-between gap-3 bg-amber-800/95 text-white text-xs font-semibold py-2 px-4" role="status">
          <span>You are offline. Workouts still save on this device.</span>
        </div>
      )}

      {/* PWA Update Available Banner */}
      {needRefresh && (
        <div className="sticky top-0 z-50 flex items-center justify-between gap-3 bg-emerald-700/95 text-white text-xs font-semibold py-2 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>A new offline app version is ready.</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={applyUpdate}
              className="px-2.5 py-1 rounded-lg bg-white text-emerald-950 font-bold hover:bg-emerald-50 transition"
            >
              Update Now
            </button>
            <button
              onClick={dismissBanner}
              className="px-2 py-1 rounded-lg text-emerald-100 hover:bg-emerald-800/60 transition"
            >
              Later
            </button>
          </div>
        </div>
      )}

      {/* Inline Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full ios-glass border-emerald-500/40 text-white text-xs font-semibold shadow-2xl">
          {toastMessage}
        </div>
      )}

      {/* TOP BAR: Immutable IronGrindr Brand — Quick Actions */}
      <header className="sticky top-0 z-40 ios-glass-bar px-4 pt-safe pb-3 flex items-center justify-between gap-4">
        {/* Brand Zone */}
        <div
          className="flex items-center gap-2.5 cursor-pointer group min-w-0"
          onClick={() => setActiveTab('workout')}
        >
          <img
            src="/pwa-192x192.png"
            alt="IronGrindr"
            className="w-9 h-9 rounded-[12px] shadow-[0_6px_16px_rgba(16,185,129,0.32)] group-active:scale-95 transition shrink-0"
          />
          <div className="flex flex-col leading-tight select-none min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[17px] font-bold tracking-tight text-white">
                Iron<span className="text-[#34D399]">Grindr</span>
              </span>
              <span className="hidden md:inline text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                Local-First &amp; Open Source
              </span>
            </div>
            <span className="text-[10px] font-medium text-emerald-300/85 truncate max-w-[205px] sm:max-w-[340px]">
              For people who use the gym to work out — zero location in feet!
            </span>
          </div>
        </div>

        {/* Right Action Zone */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Global Quick Notes Button */}
          <button
            onClick={() => setIsNotesDrawerOpen(true)}
            className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-full ios-glass-subtle hover:bg-white/10 text-xs font-semibold text-zinc-200 hover:text-white transition active:scale-95"
            title="Quick Training Notes & Cues"
          >
            <StickyNote className="w-3.5 h-3.5 text-[#FF9F0A]" />
            <span className="hidden sm:inline">Notes</span>
            {quickNotesCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#FF9F0A]/20 text-[#FF9F0A] font-bold font-mono tabular-nums">
                {quickNotesCount}
              </span>
            )}
          </button>

          {/* Quick Barbell Plate Calculator */}
          <button
            onClick={() => setIsPlateCalcOpen(true)}
            className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-full ios-glass-subtle hover:bg-white/10 text-xs font-semibold text-zinc-200 hover:text-white transition active:scale-95"
            title="Plate Calculator"
          >
            <Dumbbell className="w-3.5 h-3.5 text-[#10B981]" />
            <span className="hidden sm:inline">Plates</span>
          </button>

          {/* Quick Unit Toggle */}
          <button
            onClick={() => {
              const nextUnit = preferences.weightUnit === 'lbs' ? 'kg' : 'lbs';
              const confirmed = window.confirm(
                `Switch display units to ${nextUnit}? Logged weights stay as the numbers you entered. A 225 lb lift will show as 225 ${nextUnit} until a later conversion update.`
              );
              if (!confirmed) return;
              LocalStorageManager.savePreferences({ weightUnit: nextUnit });
              setPreferences({ ...preferences, weightUnit: nextUnit });
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-full ios-glass-subtle text-xs font-mono font-bold text-[#34D399] uppercase hover:bg-white/10 transition active:scale-95"
            title="Toggle lbs / kg"
          >
            {preferences.weightUnit}
          </button>

          {/* Help, Math & Features Guide (?) */}
          <button
            type="button"
            onClick={() => setHelpModalState({ open: true, section: 'math' })}
            className="min-h-[38px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full ios-glass-subtle hover:bg-white/10 text-xs font-semibold text-zinc-200 hover:text-white transition active:scale-95"
            title="Help, Math, Gainz Cliff & Feature Guide"
            aria-label="Open Help, Math & Terms Guide"
          >
            <HelpCircle className="w-4 h-4 text-[#34D399]" />
            <span className="hidden sm:inline">Help</span>
          </button>

          {/* In-App PWA Install */}
          <PWAInstallButton compact />
        </div>
      </header>

      {/* MAIN VIEW CONTENT AREA */}
      <main className="flex-1 w-full max-w-4xl mx-auto relative z-10">
        {activeTab === 'workout' && (
          activeWorkout ? (
            <ActiveWorkoutView
              workout={activeWorkout}
              allExercises={exercises}
              pastWorkouts={workouts}
              unit={preferences.weightUnit}
              preferences={preferences}
              onUpdateWorkout={handleUpdateActiveWorkout}
              onFinishWorkout={handleFinishWorkout}
              onCancelWorkout={handleCancelWorkout}
              onTriggerRestTimer={handleTriggerRestTimer}
            />
          ) : (
            <RoutinesView
              routines={routines}
              allExercises={exercises}
              unit={preferences.weightUnit}
              onStartWorkoutFromRoutine={handleStartWorkoutFromRoutine}
              onStartEmptyWorkout={handleStartEmptyWorkout}
              onRefreshRoutines={refreshAllData}
            />
          )
        )}

        {activeTab === 'history' && (
          <HistoryView
            workouts={workouts}
            unit={preferences.weightUnit}
            onPerformAgain={handlePerformAgain}
            onRefreshWorkouts={refreshAllData}
          />
        )}

        {activeTab === 'exercises' && (
          <ExercisesView
            exercises={exercises}
            workouts={workouts}
            unit={preferences.weightUnit}
            onRefreshExercises={refreshAllData}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            workouts={workouts}
            exercises={exercises}
            unit={preferences.weightUnit}
            preferences={preferences}
            onStartRoutine={handleStartWorkoutFromRoutine}
            onRoutineCreated={refreshAllData}
            onOpenHelp={(section = 'math') => setHelpModalState({ open: true, section })}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsAndDataView
            workouts={workouts}
            preferences={preferences}
            pipelineConfig={pipelineConfig}
            onUpdatePreferences={(p) => {
              LocalStorageManager.savePreferences(p);
              setPreferences({ ...preferences, ...p });
            }}
            onUpdatePipelineConfig={(c) => {
              LocalStorageManager.savePipelineConfig(c);
              setPipelineConfig({ ...pipelineConfig, ...c });
            }}
            onRefreshData={refreshAllData}
            onOpenNotes={() => setIsNotesDrawerOpen(true)}
          />
        )}

        {/* Personal-Use & Non-Medical Footer */}
        <footer className="px-4 pb-28 pt-4 text-center">
          <p className="text-[11px] text-zinc-500 leading-relaxed max-w-xl mx-auto">
            <strong className="text-zinc-300">IronGrindr</strong> · Local-First &amp; Open Source ·
            For the people who use the gym to work out — doesn&apos;t tell you anyone&apos;s location based on distance in feet!
            <br />
            Personal workout app built for personal use. Not medical, health, or coaching advice; I am not a medical professional.
          </p>
        </footer>
      </main>

      {/* FLOATING REST TIMER */}
      {isRestTimerActive && (
        <RestTimerOverlay
          initialSeconds={restTimerSeconds}
          isActive={isRestTimerActive}
          onClose={() => setIsRestTimerActive(false)}
          onFinish={() => setIsRestTimerActive(false)}
        />
      )}

      {/* WORKOUT SUMMARY MODAL */}
      {finishedWorkout && (
        <WorkoutSummaryModal
          workout={finishedWorkout}
          unit={preferences.weightUnit}
          onClose={() => setFinishedWorkout(null)}
          onSaveAsRoutine={handleSaveAsRoutine}
        />
      )}

      {/* STANDALONE PLATE CALCULATOR MODAL */}
      {isPlateCalcOpen && (
        <PlateCalculatorModal
          initialWeight={preferences.weightUnit === 'lbs' ? 225 : 100}
          unit={preferences.weightUnit}
          availablePlates={preferences.weightUnit === 'lbs' ? preferences.availableLbsPlates : preferences.availableKgPlates}
          customBarWeight={preferences.customBarWeight}
          commonTargetWeights={
            preferences.weightUnit === 'lbs'
              ? preferences.commonTargetWeightsLbs
              : preferences.commonTargetWeightsKg
          }
          onSaveTargetWeight={(w) => {
            const key =
              preferences.weightUnit === 'lbs'
                ? 'commonTargetWeightsLbs'
                : 'commonTargetWeightsKg';
            const cur =
              preferences[key] ||
              (preferences.weightUnit === 'lbs'
                ? [95, 135, 185, 225, 275, 315, 365, 405]
                : [40, 60, 80, 100, 120, 140, 160, 180]);
            if (!cur.includes(w)) {
              const updated = [...cur, w].sort((a, b) => a - b);
              LocalStorageManager.savePreferences({ [key]: updated });
              setPreferences({ ...preferences, [key]: updated });
            }
          }}
          onClose={() => setIsPlateCalcOpen(false)}
        />
      )}

      {/* GLOBAL QUICK TRAINING NOTES DRAWER */}
      <QuickNotesDrawer
        isOpen={isNotesDrawerOpen}
        onClose={() => setIsNotesDrawerOpen(false)}
      />

      {/* HELP, MATH & FEATURES MODAL */}
      <HelpGuideModal
        isOpen={helpModalState.open}
        initialSection={helpModalState.section}
        onClose={() => setHelpModalState((prev) => ({ ...prev, open: false }))}
      />

      {/* FLOATING iOS LIQUID GLASS BOTTOM DOCK */}
      <div className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none px-3 pb-safe pt-2">
        <nav aria-label="Primary" className="pointer-events-auto max-w-md mx-auto rounded-[28px] ios-dock px-2 py-1.5 grid grid-cols-5 items-center">
          {/* TAB 1: WORKOUT */}
          <button
            onClick={() => setActiveTab('workout')}
            aria-current={activeTab === 'workout' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-2xl py-1 transition-all relative active:scale-95 ${
              activeTab === 'workout'
                ? 'bg-emerald-500/15 text-[#34D399] font-semibold shadow-[inset_0_1px_0_rgba(167,243,208,0.14)]'
                : 'text-zinc-400 hover:text-zinc-200 font-medium'
            }`}
          >
            <div className="relative">
              <Dumbbell className={`w-5 h-5 ${activeTab === 'workout' ? 'stroke-[2.4]' : ''}`} />
              {activeWorkout && (
                <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-[#10B981] ring-2 ring-[#030604]" />
              )}
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">Workout</span>
          </button>

          {/* TAB 2: HISTORY */}
          <button
            onClick={() => setActiveTab('history')}
            aria-current={activeTab === 'history' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-2xl py-1 transition-all active:scale-95 ${
              activeTab === 'history'
                ? 'bg-emerald-500/15 text-[#34D399] font-semibold shadow-[inset_0_1px_0_rgba(167,243,208,0.14)]'
                : 'text-zinc-400 hover:text-zinc-200 font-medium'
            }`}
          >
            <Clock className={`w-5 h-5 ${activeTab === 'history' ? 'stroke-[2.4]' : ''}`} />
            <span className="text-[10px] tracking-tight mt-0.5">History</span>
          </button>

          {/* TAB 3: EXERCISES */}
          <button
            onClick={() => setActiveTab('exercises')}
            aria-current={activeTab === 'exercises' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-2xl py-1 transition-all active:scale-95 ${
              activeTab === 'exercises'
                ? 'bg-emerald-500/15 text-[#34D399] font-semibold shadow-[inset_0_1px_0_rgba(167,243,208,0.14)]'
                : 'text-zinc-400 hover:text-zinc-200 font-medium'
            }`}
          >
            <BookOpen className={`w-5 h-5 ${activeTab === 'exercises' ? 'stroke-[2.4]' : ''}`} />
            <span className="text-[10px] tracking-tight mt-0.5">Exercises</span>
          </button>

          {/* TAB 4: ANALYTICS */}
          <button
            onClick={() => setActiveTab('analytics')}
            aria-current={activeTab === 'analytics' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-2xl py-1 transition-all active:scale-95 ${
              activeTab === 'analytics'
                ? 'bg-emerald-500/15 text-[#34D399] font-semibold shadow-[inset_0_1px_0_rgba(167,243,208,0.14)]'
                : 'text-zinc-400 hover:text-zinc-200 font-medium'
            }`}
          >
            <TrendingUp className={`w-5 h-5 ${activeTab === 'analytics' ? 'stroke-[2.4]' : ''}`} />
            <span className="text-[10px] tracking-tight mt-0.5">Analytics</span>
          </button>

          {/* TAB 5: SETTINGS & SQLITE */}
          <button
            onClick={() => setActiveTab('settings')}
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-2xl py-1 transition-all active:scale-95 ${
              activeTab === 'settings'
                ? 'bg-emerald-500/15 text-[#34D399] font-semibold shadow-[inset_0_1px_0_rgba(167,243,208,0.14)]'
                : 'text-zinc-400 hover:text-zinc-200 font-medium'
            }`}
          >
            <HardDrive className={`w-5 h-5 ${activeTab === 'settings' ? 'stroke-[2.4]' : ''}`} />
            <span className="text-[10px] tracking-tight mt-0.5">Database</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
