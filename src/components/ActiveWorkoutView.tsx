import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Check,
  MoreVertical,
  Dumbbell,
  Trash2,
  Clock,
  ArrowRight,
  FileText,
  Trophy,
  X,
  AlertTriangle,
  Flame,
  Info,
  CheckSquare,
  Square,
  HelpCircle,
  Calculator,
  ChevronDown,
  ChevronUp,
  Smile,
  Zap,
  TrendingUp,
  Sparkles,
  Activity,
  Link2,
  Unlink,
  ArrowUp,
  ArrowDown,
  Play,
  Pause,
  RotateCcw,
  Minus,
  Timer,
} from 'lucide-react';
import { Exercise, SetType, UserPreferences, Workout, WorkoutExercise, WorkoutSet } from '../types';
import {
  calculateWorkoutVolume,
  calculateWorkingVolume,
  calculateTotalCompletedSets,
  calculate1RMBrzycki,
  formatDuration,
  formatTimeDigital,
  convertWeight,
} from '../lib/calculations';
import { LocalStorageManager } from '../lib/storage';
import { soundManager } from '../lib/sound';
import { PlateCalculatorModal } from './PlateCalculatorModal';
import { QuickPlateCalculatorBar } from './QuickPlateCalculatorBar';
import { AddExerciseModal } from './AddExerciseModal';
import { BackendSyncService } from '../lib/backendSync';

export const RPE_PRESETS: { value: number; rir: string; label: string; style: string }[] = [
  { value: 10, rir: '0 RIR', label: 'Max Effort', style: 'text-rose-400 bg-rose-950/40 border-rose-800' },
  { value: 9.5, rir: '0-1 RIR', label: 'Maybe 1 left', style: 'text-orange-400 bg-orange-950/40 border-orange-800' },
  { value: 9, rir: '1 RIR', label: '1 rep left', style: 'text-amber-400 bg-amber-950/40 border-amber-800' },
  { value: 8.5, rir: '1-2 RIR', label: '1-2 reps left', style: 'text-lime-400 bg-lime-950/30 border-lime-800' },
  { value: 8, rir: '2 RIR', label: '2 reps left', style: 'text-emerald-400 bg-emerald-950/30 border-emerald-800' },
  { value: 7.5, rir: '2-3 RIR', label: '2-3 reps left', style: 'text-teal-400 bg-teal-950/30 border-teal-800' },
  { value: 7, rir: '3 RIR', label: 'Speed brisk', style: 'text-teal-400 bg-teal-950/30 border-teal-800' },
  { value: 6.5, rir: '3-4 RIR', label: 'Very light', style: 'text-cyan-400 bg-cyan-950/30 border-cyan-800' },
  { value: 6, rir: '4+ RIR', label: 'Warmup / Speed', style: 'text-zinc-300 bg-zinc-900 border-zinc-700' },
];

export function getRpeBadgeStyle(rpe: number): string {
  if (rpe >= 10) return 'text-rose-400 bg-rose-950/40 border-rose-800/80 focus:border-rose-500';
  if (rpe >= 9) return 'text-amber-400 bg-amber-950/40 border-amber-800/80 focus:border-amber-500';
  if (rpe >= 8) return 'text-emerald-400 bg-emerald-950/30 border-emerald-800/70 focus:border-emerald-500';
  if (rpe >= 7) return 'text-teal-400 bg-teal-950/30 border-teal-800/70 focus:border-teal-500';
  return 'text-zinc-300 bg-zinc-900 border-zinc-750 focus:border-zinc-500';
}

export function getRpeDescription(rpe: number): string {
  if (rpe >= 10) return 'Max Effort (0 RIR)';
  if (rpe >= 9.5) return '0-1 Reps in Reserve';
  if (rpe >= 9) return '1 Rep in Reserve';
  if (rpe >= 8.5) return '1-2 Reps in Reserve';
  if (rpe >= 8) return '2 Reps in Reserve';
  if (rpe >= 7.5) return '2-3 Reps in Reserve';
  if (rpe >= 7) return '3 Reps in Reserve';
  if (rpe >= 6.5) return '3-4 Reps in Reserve';
  return '4+ Reps in Reserve (Warm-up / Light)';
}

interface SupersetStyleToken {
  containerBorder: string;
  headerBg: string;
  badgeText: string;
  indexBadge: string;
}

const SUPERSET_PALETTE: SupersetStyleToken[] = [
  {
    containerBorder: 'border-[#10B981]/35 bg-[#10B981]/[0.07]',
    headerBg: 'border-[#10B981]/20',
    badgeText: 'text-[#6EE7B7]',
    indexBadge: 'bg-[#10B981]/15 text-[#6EE7B7] border-[#10B981]/35',
  },
  {
    containerBorder: 'border-[#2DD4BF]/35 bg-[#2DD4BF]/[0.07]',
    headerBg: 'border-[#2DD4BF]/20',
    badgeText: 'text-[#5EEAD4]',
    indexBadge: 'bg-[#2DD4BF]/15 text-[#5EEAD4] border-[#2DD4BF]/35',
  },
  {
    containerBorder: 'border-[#30D158]/35 bg-[#30D158]/[0.07]',
    headerBg: 'border-[#30D158]/20',
    badgeText: 'text-[#30D158]',
    indexBadge: 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/35',
  },
  {
    containerBorder: 'border-[#FF9F0A]/35 bg-[#FF9F0A]/[0.07]',
    headerBg: 'border-[#FF9F0A]/20',
    badgeText: 'text-[#FFD60A]',
    indexBadge: 'bg-[#FF9F0A]/15 text-[#FFD60A] border-[#FF9F0A]/35',
  },
];

function getSupersetLetter(groupIndex: number): string {
  return String.fromCharCode(65 + (groupIndex % 26));
}

function normalizeSupersetOrphans(exercises: WorkoutExercise[]): WorkoutExercise[] {
  const counts = new Map<string, number>();
  exercises.forEach((ex) => {
    if (ex.supersetId) {
      counts.set(ex.supersetId, (counts.get(ex.supersetId) || 0) + 1);
    }
  });
  return exercises.map((ex) => {
    if (ex.supersetId && (counts.get(ex.supersetId) || 0) < 2) {
      const { supersetId: _removed, ...rest } = ex;
      return rest;
    }
    return ex;
  });
}

type ExerciseDisplayGroup =
  | {
      type: 'single';
      item: { wex: WorkoutExercise; exIdx: number };
    }
  | {
      type: 'superset';
      supersetId: string;
      groupIndex: number;
      label: string;
      palette: SupersetStyleToken;
      items: { wex: WorkoutExercise; exIdx: number }[];
    };

function buildExerciseDisplayGroups(exercises: WorkoutExercise[]): ExerciseDisplayGroup[] {
  const counts = new Map<string, number>();
  exercises.forEach((ex) => {
    if (ex.supersetId) counts.set(ex.supersetId, (counts.get(ex.supersetId) || 0) + 1);
  });

  const groups: ExerciseDisplayGroup[] = [];
  const seenSupersets = new Set<string>();
  let supersetCounter = 0;

  exercises.forEach((wex, exIdx) => {
    const sid = wex.supersetId;
    if (sid && (counts.get(sid) || 0) >= 2) {
      if (seenSupersets.has(sid)) return;
      seenSupersets.add(sid);
      const members: { wex: WorkoutExercise; exIdx: number }[] = [];
      exercises.forEach((cand, cIdx) => {
        if (cand.supersetId === sid) {
          members.push({ wex: cand, exIdx: cIdx });
        }
      });
      const gIdx = supersetCounter++;
      groups.push({
        type: 'superset',
        supersetId: sid,
        groupIndex: gIdx,
        label: getSupersetLetter(gIdx),
        palette: SUPERSET_PALETTE[gIdx % SUPERSET_PALETTE.length],
        items: members,
      });
    } else {
      groups.push({
        type: 'single',
        item: { wex, exIdx },
      });
    }
  });

  return groups;
}

interface ActiveWorkoutViewProps {
  workout: Workout;
  allExercises: Exercise[];
  pastWorkouts?: Workout[];
  unit: 'lbs' | 'kg';
  preferences?: UserPreferences;
  onUpdateWorkout: (workout: Workout) => void;
  onFinishWorkout: (completedWorkout: Workout) => void;
  onCancelWorkout: () => void;
  onTriggerRestTimer: (seconds: number) => void;
}

export const ActiveWorkoutView: React.FC<ActiveWorkoutViewProps> = ({
  workout,
  allExercises,
  pastWorkouts = [],
  unit,
  preferences,
  onUpdateWorkout,
  onFinishWorkout,
  onCancelWorkout,
  onTriggerRestTimer,
}) => {
  const activePrefs = preferences || LocalStorageManager.getPreferences();
  const activePlates = unit === 'lbs' ? activePrefs.availableLbsPlates : activePrefs.availableKgPlates;
  const customBarWeight = activePrefs.customBarWeight;
  const commonTargetWeights =
    unit === 'lbs'
      ? activePrefs.commonTargetWeightsLbs
      : activePrefs.commonTargetWeightsKg;

  const handleSaveCommonTargetWeight = (w: number) => {
    const key = unit === 'lbs' ? 'commonTargetWeightsLbs' : 'commonTargetWeightsKg';
    const cur =
      activePrefs[key] ||
      (unit === 'lbs'
        ? [95, 135, 185, 225, 275, 315, 365, 405]
        : [40, 60, 80, 100, 120, 140, 160, 180]);
    if (!cur.includes(w)) {
      const updated = [...cur, w].sort((a, b) => a - b);
      LocalStorageManager.savePreferences({ [key]: updated });
    }
  };

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(workout.durationSeconds || 0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(true);
  const [showAddExerciseModal, setShowAddExerciseModal] = useState<boolean>(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState<boolean>(false);

  // Toggle optional RPE column
  const [showRPEColumn, setShowRPEColumn] = useState<boolean>(true);

  // Active RPE Picker popover state
  const [activeRpePicker, setActiveRpePicker] = useState<{
    exerciseIndex: number;
    setIndex: number;
  } | null>(null);

  // RPE Scale Info Modal
  const [showRpeScaleGuide, setShowRpeScaleGuide] = useState<boolean>(false);

  // Toggle Quick Plate Calculator in-view bar
  const [showQuickPlateBar, setShowQuickPlateBar] = useState<boolean>(false);

  // Set Type Selector popover state
  const [activeSetTypePicker, setActiveSetTypePicker] = useState<{
    exerciseIndex: number;
    setIndex: number;
  } | null>(null);

  // Active tooltip state for mobile touch
  // Active tooltip state for mobile touch
  const [activeTooltipId, setActiveTooltipId] = useState<string | null>(null);

  // Per-set technical cue / note active editing key
  const [activeNoteSetKey, setActiveNoteSetKey] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState<string>('');

  // Plate Calculator Modal state (for full screen view)
  const [plateCalcTargetWeight, setPlateCalcTargetWeight] = useState<number | null>(null);
  const [activeSetForPlateCalc, setActiveSetForPlateCalc] = useState<{
    exerciseId: string;
    setId: string;
  } | null>(null);

  // Exercise menu popup
  const [activeMenuExId, setActiveMenuExId] = useState<string | null>(null);

  // Superset Grouping & Dedicated Superset Rest Countdown state
  const [isSelectingSuperset, setIsSelectingSuperset] = useState<boolean>(false);
  const [selectedForSupersetIds, setSelectedForSupersetIds] = useState<string[]>([]);
  const [targetSupersetIdToExtend, setTargetSupersetIdToExtend] = useState<string | null>(null);
  const [addModalTargetSupersetId, setAddModalTargetSupersetId] = useState<string | null>(null);
  const [configuringSupersetRestId, setConfiguringSupersetRestId] = useState<string | null>(null);
  const [supersetCountdowns, setSupersetCountdowns] = useState<
    Record<
      string,
      {
        total: number;
        remaining: number;
        running: boolean;
        round: number;
        completedAlert?: boolean;
      }
    >
  >({});

  const getSupersetRestDuration = (supersetId: string): number => {
    return workout.supersetRestTimers?.[supersetId] ?? activePrefs.defaultRestSeconds ?? 90;
  };

  const getSupersetRestMode = (supersetId: string): 'round' | 'set' => {
    return workout.supersetRestModes?.[supersetId] ?? 'round';
  };

  const handleSetSupersetRestDuration = (supersetId: string, seconds: number) => {
    const clean = Math.max(15, Math.min(600, seconds));
    const updated: Workout = {
      ...workout,
      supersetRestTimers: {
        ...(workout.supersetRestTimers || {}),
        [supersetId]: clean,
      },
    };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);

    // Also update idle countdown if currently open or start? Keep running timer synced only on next start or adjust total if paused
    setSupersetCountdowns((prev) => {
      const existing = prev[supersetId];
      if (!existing || existing.running) return prev;
      return {
        ...prev,
        [supersetId]: { ...existing, total: clean, remaining: clean, completedAlert: false },
      };
    });
  };

  const handleToggleSupersetRestMode = (supersetId: string) => {
    const nextMode: 'round' | 'set' = getSupersetRestMode(supersetId) === 'round' ? 'set' : 'round';
    const updated: Workout = {
      ...workout,
      supersetRestModes: {
        ...(workout.supersetRestModes || {}),
        [supersetId]: nextMode,
      },
    };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
  };

  const startSupersetCountdown = (supersetId: string, durationSec?: number, roundNum: number = 1) => {
    const total = durationSec ?? getSupersetRestDuration(supersetId);
    setSupersetCountdowns((prev) => ({
      ...prev,
      [supersetId]: {
        total,
        remaining: total,
        running: true,
        round: roundNum,
        completedAlert: false,
      },
    }));
  };

  const adjustSupersetCountdown = (supersetId: string, delta: number) => {
    setSupersetCountdowns((prev) => {
      const cur = prev[supersetId];
      if (!cur) return prev;
      const nextRem = Math.max(0, cur.remaining + delta);
      const nextTotal = Math.max(cur.total, nextRem);
      return {
        ...prev,
        [supersetId]: {
          ...cur,
          total: nextTotal,
          remaining: nextRem,
          running: nextRem > 0 ? cur.running : false,
          completedAlert: nextRem === 0,
        },
      };
    });
  };

  const togglePauseSupersetCountdown = (supersetId: string) => {
    setSupersetCountdowns((prev) => {
      const cur = prev[supersetId];
      if (!cur) return prev;
      return {
        ...prev,
        [supersetId]: {
          ...cur,
          running: !cur.running,
          completedAlert: false,
        },
      };
    });
  };

  const dismissSupersetCountdown = (supersetId: string) => {
    setSupersetCountdowns((prev) => {
      const next = { ...prev };
      delete next[supersetId];
      return next;
    });
  };

  // Dedicated 1s interval ticker for all active Superset Countdowns
  const hasRunningSupersetCountdown = Object.values(supersetCountdowns).some(
    (c) => c.running && c.remaining > 0
  );

  useEffect(() => {
    if (!hasRunningSupersetCountdown) return;

    const timer = setInterval(() => {
      setSupersetCountdowns((prev) => {
        let changed = false;
        let justFinished = false;
        const next: typeof prev = {};

        for (const [sid, state] of Object.entries(prev)) {
          if (state.running && state.remaining > 0) {
            changed = true;
            const dec = state.remaining - 1;
            if (dec <= 0) {
              justFinished = true;
              next[sid] = {
                ...state,
                remaining: 0,
                running: false,
                completedAlert: true,
              };
            } else {
              next[sid] = {
                ...state,
                remaining: dec,
              };
            }
          } else {
            next[sid] = state;
          }
        }

        if (justFinished) {
          const prefsNow = LocalStorageManager.getPreferences();
          if (prefsNow.soundEnabled) {
            soundManager.playRestTimerComplete();
          }
          if (prefsNow.vibrateEnabled && typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate([180, 90, 180]);
          }
        }

        return changed ? next : prev;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [hasRunningSupersetCountdown]);

  // Live timer tick
  useEffect(() => {
    if (!isTimerRunning) return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next % 5 === 0) {
          onUpdateWorkout({ ...workout, durationSeconds: next });
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning, workout, onUpdateWorkout, unit]);

  // Find previous session for an exercise from history
  const getPreviousSessionSets = (exerciseId: string, exerciseName: string): WorkoutSet[] | null => {
    if (!pastWorkouts || pastWorkouts.length === 0) return null;
    for (const pw of pastWorkouts) {
      if (pw.id === workout.id) continue;
      const match = pw.exercises.find(
        (e) => e.exerciseId === exerciseId || e.exerciseName.toLowerCase() === exerciseName.toLowerCase()
      );
      if (match && match.sets.length > 0) {
        return match.sets;
      }
    }
    return null;
  };

  /**
   * Helper function that suggests the last weight and reps performed for an exercise
   * to facilitate progressive overload tracking.
   */
  const suggestLastPerformanceForExercise = (
    exerciseId: string,
    exerciseName: string,
    setIndex: number = 0
  ): {
    lastWeight: number;
    lastReps: number;
    lastRpe?: number;
    lastType: SetType;
    date: string;
    workoutName: string;
    overloadWeight: number;
    overloadReps: number;
    hasWeightOverload: boolean;
  } | null => {
    if (!pastWorkouts || pastWorkouts.length === 0) return null;

    for (const pw of pastWorkouts) {
      if (pw.id === workout.id) continue;
      const match = pw.exercises.find(
        (e) => e.exerciseId === exerciseId || e.exerciseName.toLowerCase() === exerciseName.toLowerCase()
      );
      if (match && match.sets.length > 0) {
        const completedSets = match.sets.filter((s) => s.completed && (s.weight > 0 || s.reps > 0));
        const targetSet =
          match.sets[setIndex] ||
          (completedSets.length > 0 ? completedSets[completedSets.length - 1] : match.sets[0]);

        if (targetSet && (targetSet.weight > 0 || targetSet.reps > 0)) {
          const weightIncrement = unit === 'lbs' ? 5 : 2.5;
          const hasWeightOverload = targetSet.weight > 0 && targetSet.reps >= 8;
          const overloadWeight = hasWeightOverload ? targetSet.weight + weightIncrement : targetSet.weight;
          const overloadReps = hasWeightOverload ? targetSet.reps : targetSet.reps + 1;

          return {
            lastWeight: targetSet.weight,
            lastReps: targetSet.reps,
            lastRpe: targetSet.rpe,
            lastType: targetSet.type || 'normal',
            date: pw.startTime,
            workoutName: pw.name,
            overloadWeight,
            overloadReps,
            hasWeightOverload,
          };
        }
      }
    }
    return null;
  };

  // Autofill whole exercise with either exact last performance or progressive overload targets
  const handleAutofillExercise = (exerciseIndex: number, mode: 'last' | 'overload') => {
    const updatedExercises = [...workout.exercises];
    const wex = updatedExercises[exerciseIndex];
    const prevSets = getPreviousSessionSets(wex.exerciseId, wex.exerciseName);
    const weightIncrement = unit === 'lbs' ? 5 : 2.5;

    if (!prevSets || prevSets.length === 0) return;

    wex.sets = wex.sets.map((set, sIdx) => {
      const prev = prevSets[sIdx] || prevSets[prevSets.length - 1];
      if (!prev) return set;

      if (mode === 'last') {
        return {
          ...set,
          weight: prev.weight,
          reps: prev.reps,
          rpe: prev.rpe,
          previousWeight: prev.weight,
          previousReps: prev.reps,
        };
      } else {
        const willOverloadWeight = prev.weight > 0 && prev.reps >= 8;
        return {
          ...set,
          weight: willOverloadWeight ? prev.weight + weightIncrement : prev.weight,
          reps: willOverloadWeight ? prev.reps : prev.reps + 1,
          rpe: prev.rpe,
          previousWeight: prev.weight,
          previousReps: prev.reps,
        };
      }
    });

    const updated = { ...workout, exercises: updatedExercises };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
  };

  // Change Set Type
  const handleSelectSetType = (exerciseIndex: number, setIndex: number, type: SetType) => {
    const updatedExercises = [...workout.exercises];
    updatedExercises[exerciseIndex].sets[setIndex] = {
      ...updatedExercises[exerciseIndex].sets[setIndex],
      type,
    };
    const updated = { ...workout, exercises: updatedExercises };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
    setActiveSetTypePicker(null);
  };

  // Toggle Warm-up specifically
  const handleToggleWarmup = (exerciseIndex: number, setIndex: number) => {
    const updatedExercises = [...workout.exercises];
    const currentSet = updatedExercises[exerciseIndex].sets[setIndex];
    const newType: SetType = currentSet.type === 'warmup' ? 'normal' : 'warmup';
    updatedExercises[exerciseIndex].sets[setIndex] = {
      ...currentSet,
      type: newType,
    };
    const updated = { ...workout, exercises: updatedExercises };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
  };

  const handleUpdateSetValue = (
    exerciseIndex: number,
    setIndex: number,
    field: 'weight' | 'reps' | 'rpe' | 'notes',
    value: number | string | undefined
  ) => {
    const updatedExercises = [...workout.exercises];
    const currentSet = updatedExercises[exerciseIndex].sets[setIndex];

    let cleanValue: any = value;
    if (field === 'weight' || field === 'reps') {
      cleanValue = typeof value === 'number' && !isNaN(value) ? Math.max(0, value) : 0;
    } else if (field === 'rpe') {
      if (typeof value === 'number' && !isNaN(value)) {
        cleanValue = Math.min(10, Math.max(0, value));
      } else {
        cleanValue = undefined;
      }
    } else if (field === 'notes') {
      cleanValue = typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
    }

    updatedExercises[exerciseIndex].sets[setIndex] = {
      ...currentSet,
      [field]: cleanValue,
    };

    const updated = { ...workout, exercises: updatedExercises };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
  };

  const handleToggleSetCompleted = (exerciseIndex: number, setIndex: number) => {
    const updatedExercises = [...workout.exercises];
    const currentSet = updatedExercises[exerciseIndex].sets[setIndex];
    const nextCompleted = !currentSet.completed;

    updatedExercises[exerciseIndex].sets[setIndex] = {
      ...currentSet,
      completed: nextCompleted,
    };

    const updated = { ...workout, exercises: updatedExercises };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);

    if (nextCompleted) {
      const prefs = LocalStorageManager.getPreferences();
      if (prefs.soundEnabled) {
        soundManager.playSetCheck();
      }
      if (prefs.timerAutostart) {
        const currentEx = updatedExercises[exerciseIndex];
        if (currentEx.supersetId) {
          const supersetMembers = updatedExercises
            .map((e, idx) => ({ e, idx }))
            .filter(({ e }) => e.supersetId === currentEx.supersetId);

          if (supersetMembers.length >= 2) {
            const mode = getSupersetRestMode(currentEx.supersetId);
            const lastMember = supersetMembers[supersetMembers.length - 1];
            const allOthersDoneForRound = supersetMembers.every(
              ({ e, idx }) => idx === exerciseIndex || !!e.sets[setIndex]?.completed
            );
            const shouldTriggerSupersetRest =
              mode === 'set' || exerciseIndex === lastMember.idx || allOthersDoneForRound;

            if (shouldTriggerSupersetRest) {
              const ssRestSecs = getSupersetRestDuration(currentEx.supersetId);
              startSupersetCountdown(currentEx.supersetId, ssRestSecs, setIndex + 1);
            }
          } else {
            const exMeta = allExercises.find((e) => e.id === currentEx.exerciseId);
            const restSecs = exMeta?.defaultRestSeconds || prefs.defaultRestSeconds;
            onTriggerRestTimer(restSecs);
          }
        } else {
          const exMeta = allExercises.find((e) => e.id === currentEx.exerciseId);
          const restSecs = exMeta?.defaultRestSeconds || prefs.defaultRestSeconds;
          onTriggerRestTimer(restSecs);
        }
      }
    }
  };

  const handleAddSet = (exerciseIndex: number) => {
    const updatedExercises = [...workout.exercises];
    const ex = updatedExercises[exerciseIndex];
    const lastSet = ex.sets[ex.sets.length - 1];
    const nextSetIdx = ex.sets.length;
    const suggestion = suggestLastPerformanceForExercise(ex.exerciseId, ex.exerciseName, nextSetIdx);

    const newSet: WorkoutSet = {
      id: 'set_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      type: lastSet ? lastSet.type : 'normal',
      weight: lastSet && lastSet.weight > 0 ? lastSet.weight : 0,
      reps: lastSet && lastSet.reps > 0 ? lastSet.reps : suggestion?.lastReps || 10,
      rpe: lastSet?.rpe || suggestion?.lastRpe,
      completed: false,
      previousWeight: suggestion?.lastWeight || (lastSet ? lastSet.weight : undefined),
      previousReps: suggestion?.lastReps || (lastSet ? lastSet.reps : undefined),
    };

    ex.sets.push(newSet);
    const updated = { ...workout, exercises: updatedExercises };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
  };

  const handleDeleteSet = (exerciseIndex: number, setIndex: number) => {
    const updatedExercises = [...workout.exercises];
    updatedExercises[exerciseIndex].sets.splice(setIndex, 1);
    const updated = { ...workout, exercises: updatedExercises };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
  };

  const handleDeleteExercise = (exerciseIndex: number) => {
    const updatedExercises = [...workout.exercises];
    updatedExercises.splice(exerciseIndex, 1);
    const normalized = normalizeSupersetOrphans(updatedExercises);
    const updated = { ...workout, exercises: normalized };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
    setActiveMenuExId(null);
  };

  const handleMoveExercise = (exerciseIndex: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? exerciseIndex - 1 : exerciseIndex + 1;
    if (targetIdx < 0 || targetIdx >= workout.exercises.length) return;
    const updatedExercises = [...workout.exercises];
    const [moved] = updatedExercises.splice(exerciseIndex, 1);
    updatedExercises.splice(targetIdx, 0, moved);
    const updated = { ...workout, exercises: updatedExercises };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
    setActiveMenuExId(null);
  };

  // Start Superset Linking Mode
  const handleStartSupersetSelection = (initialExId?: string, extendSupersetId?: string | null) => {
    setActiveMenuExId(null);
    setIsSelectingSuperset(true);
    setTargetSupersetIdToExtend(extendSupersetId || null);

    if (extendSupersetId) {
      const existingMemberIds = workout.exercises
        .filter((e) => e.supersetId === extendSupersetId)
        .map((e) => e.id);
      setSelectedForSupersetIds(existingMemberIds);
    } else if (initialExId) {
      setSelectedForSupersetIds([initialExId]);
    } else {
      setSelectedForSupersetIds([]);
    }
  };

  const handleToggleSelectForSuperset = (wexId: string) => {
    setSelectedForSupersetIds((prev) =>
      prev.includes(wexId) ? prev.filter((id) => id !== wexId) : [...prev, wexId]
    );
  };

  const handleConfirmSuperset = () => {
    if (selectedForSupersetIds.length < 2) return;
    const newSupersetId =
      targetSupersetIdToExtend ||
      `ss_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;

    const selectedSet = new Set(selectedForSupersetIds);
    const firstSelectedIdx = workout.exercises.findIndex((ex) => selectedSet.has(ex.id));
    if (firstSelectedIdx === -1) return;

    const selectedItems = workout.exercises
      .filter((ex) => selectedSet.has(ex.id))
      .map((ex) => ({ ...ex, supersetId: newSupersetId }));

    const beforeFirst = workout.exercises
      .slice(0, firstSelectedIdx)
      .filter((ex) => !selectedSet.has(ex.id));
    const afterFirst = workout.exercises
      .slice(firstSelectedIdx)
      .filter((ex) => !selectedSet.has(ex.id));

    const reordered = normalizeSupersetOrphans([
      ...beforeFirst,
      ...selectedItems,
      ...afterFirst,
    ]);

    const updated = { ...workout, exercises: reordered };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);

    setIsSelectingSuperset(false);
    setSelectedForSupersetIds([]);
    setTargetSupersetIdToExtend(null);
  };

  const handleCancelSupersetSelection = () => {
    setIsSelectingSuperset(false);
    setSelectedForSupersetIds([]);
    setTargetSupersetIdToExtend(null);
  };

  const handleRemoveFromSuperset = (exerciseIndex: number) => {
    const updatedExercises = workout.exercises.map((ex, idx) => {
      if (idx === exerciseIndex) {
        const { supersetId: _removed, ...rest } = ex;
        return rest;
      }
      return ex;
    });
    const normalized = normalizeSupersetOrphans(updatedExercises);
    const updated = { ...workout, exercises: normalized };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
    setActiveMenuExId(null);
  };

  const handleUngroupSuperset = (supersetId: string) => {
    const updatedExercises = workout.exercises.map((ex) => {
      if (ex.supersetId === supersetId) {
        const { supersetId: _removed, ...rest } = ex;
        return rest;
      }
      return ex;
    });
    const updated = { ...workout, exercises: updatedExercises };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
    setActiveMenuExId(null);
  };

  const handleAddSelectedExercises = (newExercises: Exercise[]) => {
    const targetSid = addModalTargetSupersetId;
    const mappedNew: WorkoutExercise[] = [];

    for (const ex of newExercises) {
      const prevSets = getPreviousSessionSets(ex.id, ex.name);
      const initialSets: WorkoutSet[] =
        prevSets && prevSets.length > 0
          ? prevSets.map((ps, sIdx) => ({
              id: 'set_' + Date.now() + '_' + sIdx + '_' + Math.random().toString(36).substring(2, 5),
              type: ps.type || 'normal',
              weight: 0,
              reps: ps.reps || 10,
              rpe: ps.rpe,
              previousWeight: ps.weight,
              previousReps: ps.reps,
              completed: false,
            }))
          : [
              {
                id: 'set_' + Date.now() + '_1',
                type: 'normal',
                weight: 0,
                reps: 10,
                completed: false,
              },
            ];

      mappedNew.push({
        id: 'wex_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        exerciseId: ex.id,
        exerciseName: ex.name,
        category: ex.category,
        ...(targetSid ? { supersetId: targetSid } : {}),
        sets: initialSets,
      });
    }

    let currentList = [...workout.exercises];
    if (targetSid) {
      // Insert right after the last member of this superset block
      let insertAt = currentList.length;
      for (let i = currentList.length - 1; i >= 0; i--) {
        if (currentList[i].supersetId === targetSid) {
          insertAt = i + 1;
          break;
        }
      }
      currentList = [
        ...currentList.slice(0, insertAt),
        ...mappedNew,
        ...currentList.slice(insertAt),
      ];
    } else {
      currentList = [...currentList, ...mappedNew];
    }

    setAddModalTargetSupersetId(null);
    const updated = { ...workout, exercises: normalizeSupersetOrphans(currentList) };
    onUpdateWorkout(updated);
    BackendSyncService.syncDraftState(updated, unit);
  };

  const handleFinish = async () => {
    const finalWorkout: Workout = {
      ...workout,
      durationSeconds: elapsedSeconds,
      endTime: new Date().toISOString(),
    };
    // Sync to backend completed endpoint
    await BackendSyncService.completeWorkout(finalWorkout, unit);
    onFinishWorkout(finalWorkout);
  };

  const handleDiscard = async () => {
    setShowDiscardConfirm(false);
    await BackendSyncService.discardDraftState();
    onCancelWorkout();
  };

  // Working volume excludes warmup sets!
  const workingVolume = calculateWorkingVolume(workout);
  const totalVolume = calculateWorkoutVolume(workout, false);
  const warmupVolume = totalVolume - workingVolume;
  const totalSets = calculateTotalCompletedSets(workout);

  return (
    <div className="pb-36 max-w-2xl mx-auto px-3 sm:px-4 pt-2">
      {/* Transparent backdrop to dismiss open popovers on outside tap */}
      {(activeRpePicker || activeSetTypePicker || activeMenuExId) && (
        <div
          className="fixed inset-0 z-20"
          onClick={() => {
            setActiveRpePicker(null);
            setActiveSetTypePicker(null);
            setActiveMenuExId(null);
          }}
        />
      )}

      {/* Sticky Mobile Top App Bar (iOS Liquid Glass) */}
      <div className="sticky top-0 z-30 ios-glass-bar rounded-b-2xl px-2 pb-3 pt-1.5 mb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowDiscardConfirm(true)}
              className="text-xs font-semibold text-[#FF453A] hover:text-rose-300 px-2.5 py-1.5 rounded-full hover:bg-[#FF453A]/15 transition active:scale-95"
            >
              Cancel
            </button>
            <div className="h-4 w-px bg-white/10" />
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#10b981] ios-glass-subtle px-3 py-1 rounded-full tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTimeDigital(elapsedSeconds)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Plate Bar Toggle */}
            <button
              type="button"
              onClick={() => setShowQuickPlateBar(!showQuickPlateBar)}
              className={`p-2 rounded-full border transition ${
                showQuickPlateBar
                  ? 'ios-btn-primary border-transparent'
                  : 'ios-glass-subtle text-zinc-400 hover:text-white'
              }`}
              title="Toggle Quick Plate Calculator"
            >
              <Dumbbell className="w-4 h-4" />
            </button>

            {/* RPE Column Toggle */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowRPEColumn(!showRPEColumn)}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-full border transition ${
                  showRPEColumn
                    ? 'bg-[#10b981]/20 text-[#6ee7b7] border-[#10b981]/40'
                    : 'ios-glass-subtle text-zinc-400 hover:text-white'
                }`}
                title="Toggle optional RPE (Rate of Perceived Exertion) column"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>RPE {showRPEColumn ? 'ON' : 'OFF'}</span>
              </button>
              {showRPEColumn && (
                <button
                  type="button"
                  onClick={() => setShowRpeScaleGuide(true)}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-[#10b981] hover:bg-white/10 transition"
                  title="What is RPE? Open RIR scale guide"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Finish Primary Action */}
            <button
              onClick={handleFinish}
              className="px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white ios-btn-primary rounded-full active:scale-95 transition"
            >
              Finish
            </button>
          </div>
        </div>

        {/* Workout Name Title & Metric Strip */}
        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <input
            type="text"
            value={workout.name}
            onChange={(e) => {
              const updated = { ...workout, name: e.target.value };
              onUpdateWorkout(updated);
              BackendSyncService.syncDraftState(updated, unit);
            }}
            className="text-lg sm:text-xl font-extrabold text-white bg-transparent border-b border-transparent hover:border-zinc-700 focus:border-emerald-500 focus:outline-none transition flex-1 truncate"
            placeholder="Workout Title"
          />
          <div className="flex flex-col items-end text-right shrink-0">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400 font-mono">
              <span title={`Working Volume (excludes ${warmupVolume} ${unit} warmup)`}>
                <strong className="text-zinc-100">{workingVolume.toLocaleString()}</strong> {unit}
              </span>
              <span>·</span>
              <span>
                <strong className="text-zinc-100">{totalSets}</strong> sets
              </span>
            </div>
            {warmupVolume > 0 && (
              <span className="text-[10px] text-amber-400 font-mono">
                (+{warmupVolume.toLocaleString()} {unit} warm-up)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* QUICK-ACCESS PLATE CALCULATOR BAR (Collapsible / Expandable in ActiveWorkoutView) */}
      {showQuickPlateBar && (
        <div className="mb-4 animate-in slide-in-from-top-3 duration-200">
          <QuickPlateCalculatorBar
            unit={unit}
            availablePlates={activePlates}
            customBarWeight={customBarWeight}
            commonTargetWeights={commonTargetWeights}
            initialWeight={
              workout.exercises[0]?.sets[0]?.weight || (unit === 'lbs' ? 225 : 100)
            }
            onClose={() => setShowQuickPlateBar(false)}
            onApplyWeight={(w) => {
              // Apply to first unfilled set
              for (let eIdx = 0; eIdx < workout.exercises.length; eIdx++) {
                const ex = workout.exercises[eIdx];
                const sIdx = ex.sets.findIndex((s) => !s.completed);
                if (sIdx >= 0) {
                  handleUpdateSetValue(eIdx, sIdx, 'weight', w);
                  break;
                }
              }
            }}
          />
        </div>
      )}

      {/* Superset Multi-Select Action Banner */}
      {isSelectingSuperset && (
        <div className="mb-4 rounded-2xl bg-zinc-900 border border-emerald-500/40 p-3.5 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in slide-in-from-top-2">
          <div className="flex items-start sm:items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">
                {targetSupersetIdToExtend ? 'Update Superset Group' : 'Link Exercises into a Superset'}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">
                Tap 2 or more exercise cards below to group them ({selectedForSupersetIds.length} selected)
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCancelSupersetSelection}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 transition min-h-[40px]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedForSupersetIds.length < 2}
              onClick={handleConfirmSuperset}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition min-h-[40px] ${
                selectedForSupersetIds.length >= 2
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 active:scale-95'
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Link ({selectedForSupersetIds.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Exercises Container */}
      <div className="space-y-4">
        {workout.exercises.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center bg-zinc-900/40 border border-zinc-800/80 rounded-3xl my-4">
            <div className="w-12 h-12 rounded-2xl bg-zinc-800 flex items-center justify-center text-emerald-400 mb-3 shadow-inner">
              <Dumbbell className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">No Exercises Added Yet</h3>
            <p className="text-xs text-zinc-400 max-w-xs mt-1">
              Tap below to add exercises and begin logging weight, reps, and RPE.
            </p>
            <button
              onClick={() => {
                setAddModalTargetSupersetId(null);
                setShowAddExerciseModal(true);
              }}
              className="mt-4 flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-md shadow-emerald-600/20 transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              Add Exercises
            </button>
          </div>
        ) : (
          (() => {
            const renderExerciseCard = (
              wex: WorkoutExercise,
              exIdx: number,
              supersetContext?: {
                label: string;
                memberOrder: number;
                palette: SupersetStyleToken;
                supersetId: string;
                totalMembers: number;
              }
            ) => {
              const previousHistorySets = getPreviousSessionSets(wex.exerciseId, wex.exerciseName);
              const isSelectedForSuperset = selectedForSupersetIds.includes(wex.id);

              return (
                <div
                  key={wex.id}
                  onClick={() => {
                    if (isSelectingSuperset) {
                      handleToggleSelectForSuperset(wex.id);
                    }
                  }}
                  className={`relative p-3.5 sm:p-4 transition ${
                    supersetContext
                      ? 'rounded-[22px] bg-[#101016]/90 border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
                      : 'rounded-[26px] ios-glass'
                  } ${
                    isSelectingSuperset
                      ? isSelectedForSuperset
                        ? 'cursor-pointer ring-2 ring-[#10b981] border-[#10b981]/80 bg-[#10b981]/10'
                        : 'cursor-pointer opacity-80 hover:opacity-100 hover:border-white/20'
                      : ''
                  }`}
                >
                  {/* Exercise Card Header */}
                  <div className="flex items-center justify-between pb-2.5 border-b border-zinc-800/80">
                    <div className="truncate pr-2 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        {supersetContext && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold border shrink-0 ${supersetContext.palette.indexBadge}`}
                          >
                            {supersetContext.label}
                            {supersetContext.memberOrder + 1}
                          </span>
                        )}
                        <h3 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
                          {wex.exerciseName}
                        </h3>
                      </div>
                      <div className="text-[11px] font-medium text-zinc-400 mt-0.5 flex items-center gap-2">
                        <span>{wex.category}</span>
                        {previousHistorySets && (
                          <>
                            <span className="text-zinc-600">·</span>
                            <span className="text-emerald-400 font-medium">History Available</span>
                          </>
                        )}
                      </div>
                    </div>

                    {isSelectingSuperset ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSelectForSuperset(wex.id);
                        }}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition shrink-0 ${
                          isSelectedForSuperset
                            ? 'bg-emerald-600 border-emerald-400 text-white shadow-sm'
                            : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                        }`}
                      >
                        {isSelectedForSuperset ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Linked</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Select</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="relative flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => {
                            const workingSet = wex.sets.find((s) => s.weight > 0) || wex.sets[0];
                            setPlateCalcTargetWeight(
                              workingSet?.weight || (unit === 'lbs' ? 135 : 60)
                            );
                            setActiveSetForPlateCalc({
                              exerciseId: wex.id,
                              setId: workingSet?.id || '',
                            });
                          }}
                          className="p-2 rounded-lg text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800 transition"
                          title="Plate Calculator"
                        >
                          <Dumbbell className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() =>
                            setActiveMenuExId(activeMenuExId === wex.id ? null : wex.id)
                          }
                          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                          title="Exercise options & superset linking"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {/* Exercise Action Dropdown */}
                        {activeMenuExId === wex.id && (
                          <div className="absolute right-0 top-10 z-30 w-52 rounded-2xl bg-zinc-950 border border-zinc-800 p-1.5 shadow-2xl animate-in fade-in zoom-in-95 space-y-0.5">
                            {wex.supersetId ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleStartSupersetSelection(wex.id, wex.supersetId)
                                  }
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-emerald-400 hover:bg-emerald-950/40 rounded-xl transition text-left"
                                >
                                  <Link2 className="w-3.5 h-3.5" />
                                  Edit Superset Members
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFromSuperset(exIdx)}
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 rounded-xl transition text-left"
                                >
                                  <Unlink className="w-3.5 h-3.5 text-amber-400" />
                                  Remove from Superset
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUngroupSuperset(wex.supersetId!)}
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 rounded-xl transition text-left"
                                >
                                  <Unlink className="w-3.5 h-3.5 text-zinc-400" />
                                  Ungroup Entire Superset
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={workout.exercises.length < 2}
                                onClick={() => handleStartSupersetSelection(wex.id, null)}
                                className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl transition text-left ${
                                  workout.exercises.length >= 2
                                    ? 'text-emerald-400 hover:bg-emerald-950/40'
                                    : 'text-zinc-600 cursor-not-allowed'
                                }`}
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                Create Superset
                              </button>
                            )}

                            <div className="my-1 border-t border-zinc-800/80" />

                            {exIdx > 0 && (
                              <button
                                type="button"
                                onClick={() => handleMoveExercise(exIdx, 'up')}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800 rounded-xl transition text-left"
                              >
                                <ArrowUp className="w-3.5 h-3.5 text-zinc-400" />
                                Move Exercise Up
                              </button>
                            )}

                            {exIdx < workout.exercises.length - 1 && (
                              <button
                                type="button"
                                onClick={() => handleMoveExercise(exIdx, 'down')}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800 rounded-xl transition text-left"
                              >
                                <ArrowDown className="w-3.5 h-3.5 text-zinc-400" />
                                Move Exercise Down
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteExercise(exIdx)}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-950/40 rounded-xl transition text-left"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove Exercise
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Body (dimmed and click-through when selecting exercises for a superset) */}
                  <div className={isSelectingSuperset ? 'pointer-events-none opacity-55 select-none' : ''}>
                  {/* Progressive Overload Suggestion Helper Strip */}
                {(() => {
                  const suggestion = suggestLastPerformanceForExercise(wex.exerciseId, wex.exerciseName, 0);
                  if (!suggestion) return null;
                  return (
                    <div className="mt-2.5 py-2 px-3 rounded-2xl bg-zinc-950/80 border border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-[11px] text-zinc-400">Last:</span>
                        <span className="font-mono font-semibold text-zinc-200">
                          {suggestion.lastWeight > 0 ? `${suggestion.lastWeight} ${unit} × ` : ''}{suggestion.lastReps} reps
                        </span>
                        <span className="text-zinc-600">·</span>
                        <span className="text-[11px] text-zinc-400">Target:</span>
                        <span className="font-mono font-bold text-emerald-400">
                          {suggestion.overloadWeight > 0 ? `${suggestion.overloadWeight} ${unit} × ` : ''}{suggestion.overloadReps} reps
                          {suggestion.hasWeightOverload ? ` (+${unit === 'lbs' ? '5' : '2.5'} ${unit})` : ' (+1 rep)'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAutofillExercise(exIdx, 'last')}
                          className="px-2 py-0.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-semibold text-zinc-300 hover:text-white transition active:scale-95"
                          title="Copy last session's exact weights & reps to all sets"
                        >
                          Copy Last
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAutofillExercise(exIdx, 'overload')}
                          className="px-2 py-0.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 text-[10px] font-bold text-emerald-300 transition active:scale-95"
                          title="Apply progressive overload target to all sets"
                        >
                          +Overload
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Set Table Header */}
                <div
                  className={`grid ${
                    showRPEColumn
                      ? 'grid-cols-[36px_1fr_64px_54px_48px_34px] sm:grid-cols-[40px_1fr_68px_56px_52px_36px]'
                      : 'grid-cols-[36px_1fr_76px_65px_36px]'
                  } gap-1.5 text-[10px] font-bold text-zinc-400 uppercase tracking-wider py-2 px-1 border-b border-zinc-800/40 select-none items-center text-center`}
                >
                  <div>Set</div>
                  <div className="text-left pl-1">Previous</div>
                  <div>{unit.toUpperCase()}</div>
                  <div>Reps</div>
                  {showRPEColumn && (
                    <div className="flex items-center justify-center gap-0.5">
                      <span>RPE</span>
                      <button
                        type="button"
                        onClick={() => setShowRpeScaleGuide(true)}
                        className="text-zinc-500 hover:text-emerald-400 p-0.5 transition"
                        title="What is RPE? Rate of Perceived Exertion guide"
                      >
                        <HelpCircle className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  )}
                  <div>Done</div>
                </div>

                {/* Set Rows */}
                <div className="divide-y divide-zinc-800/30">
                  {wex.sets.map((set, setIdx) => {
                    const setSuggestion = suggestLastPerformanceForExercise(wex.exerciseId, wex.exerciseName, setIdx);
                    const prevMatch =
                      previousHistorySets && previousHistorySets[setIdx]
                        ? previousHistorySets[setIdx]
                        : set.previousWeight !== undefined && set.previousReps !== undefined
                        ? { weight: set.previousWeight, reps: set.previousReps, rpe: set.rpe }
                        : setSuggestion
                        ? { weight: setSuggestion.lastWeight, reps: setSuggestion.lastReps, rpe: setSuggestion.lastRpe }
                        : null;

                    const prevWeight = prevMatch?.weight;
                    const prevReps = prevMatch?.reps;
                    const prevRpe = prevMatch?.rpe ?? setSuggestion?.lastRpe;

                    let deltaW = 0;
                    let deltaR = 0;
                    let hasComparison = false;

                    if (prevWeight !== undefined && prevReps !== undefined && set.weight > 0 && set.reps > 0) {
                      deltaW = set.weight - prevWeight;
                      deltaR = set.reps - prevReps;
                      hasComparison = true;
                    }

                    let badgeBg = 'bg-zinc-800 text-zinc-200 border-zinc-700';
                    let badgeLabel: string = String(setIdx + 1);

                    if (set.type === 'warmup') {
                      badgeBg = 'bg-amber-950 text-amber-400 border-amber-800 shadow-sm';
                      badgeLabel = 'W';
                    } else if (set.type === 'drop') {
                      badgeBg = 'bg-purple-950 text-purple-400 border-purple-800';
                      badgeLabel = 'D';
                    } else if (set.type === 'failure') {
                      badgeBg = 'bg-rose-950 text-rose-400 border-rose-800';
                      badgeLabel = 'F';
                    }

                    const tooltipKey = `${exIdx}_${setIdx}`;
                    const isTooltipActive = activeTooltipId === tooltipKey;

                    return (
                      <React.Fragment key={set.id}>
                        <div
                          className={`grid ${
                          showRPEColumn
                            ? 'grid-cols-[36px_1fr_64px_54px_48px_34px] sm:grid-cols-[40px_1fr_68px_56px_52px_36px]'
                            : 'grid-cols-[36px_1fr_76px_65px_36px]'
                        } gap-1.5 items-center py-1.5 px-1 rounded-xl transition ${
                          set.completed
                            ? 'bg-emerald-950/25'
                            : set.type === 'warmup'
                            ? 'bg-amber-950/10'
                            : 'hover:bg-zinc-800/30'
                        }`}
                      >
                        {/* 1. Set Tag & Type Selector */}
                        <div className="relative flex justify-center">
                          <button
                            onClick={() =>
                              setActiveSetTypePicker(
                                activeSetTypePicker?.exerciseIndex === exIdx &&
                                  activeSetTypePicker?.setIndex === setIdx
                                  ? null
                                  : { exerciseIndex: exIdx, setIndex: setIdx }
                              )
                            }
                            title="Click to change set type"
                            className={`w-7 h-7 rounded-lg text-xs font-bold border flex items-center justify-center transition active:scale-95 select-none ${badgeBg}`}
                          >
                            {badgeLabel}
                          </button>

                          {/* Set Type Menu Popover */}
                          {activeSetTypePicker?.exerciseIndex === exIdx &&
                            activeSetTypePicker?.setIndex === setIdx && (
                              <div className="absolute left-0 top-8 z-30 w-48 rounded-2xl bg-zinc-950 border border-zinc-700 p-1.5 shadow-2xl animate-in zoom-in-95">
                                <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider px-2 py-1">
                                  Set Type
                                </div>
                                <button
                                  onClick={() => handleSelectSetType(exIdx, setIdx, 'normal')}
                                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-xl text-xs font-semibold transition ${
                                    set.type === 'normal'
                                      ? 'bg-emerald-600 text-white'
                                      : 'text-zinc-200 hover:bg-zinc-800'
                                  }`}
                                >
                                  <span>Normal</span>
                                  <span className="text-[10px] text-zinc-400">In volume</span>
                                </button>
                                <button
                                  onClick={() => handleSelectSetType(exIdx, setIdx, 'warmup')}
                                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-xl text-xs font-semibold transition ${
                                    set.type === 'warmup'
                                      ? 'bg-amber-600 text-white'
                                      : 'text-amber-400 hover:bg-amber-950/40'
                                  }`}
                                >
                                  <span>Warm-up [W]</span>
                                  <span className="text-[10px] text-amber-200">No volume</span>
                                </button>
                                <button
                                  onClick={() => handleSelectSetType(exIdx, setIdx, 'drop')}
                                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-xl text-xs font-semibold transition ${
                                    set.type === 'drop'
                                      ? 'bg-purple-600 text-white'
                                      : 'text-purple-400 hover:bg-purple-950/40'
                                  }`}
                                >
                                  <span>Drop Set [D]</span>
                                  <span className="text-[10px] text-purple-200">In volume</span>
                                </button>
                                <button
                                  onClick={() => handleSelectSetType(exIdx, setIdx, 'failure')}
                                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-xl text-xs font-semibold transition ${
                                    set.type === 'failure'
                                      ? 'bg-rose-600 text-white'
                                      : 'text-rose-400 hover:bg-rose-950/40'
                                  }`}
                                >
                                  <span>Failure [F]</span>
                                  <span className="text-[10px] text-rose-200">Max effort</span>
                                </button>
                                <div className="pt-1 mt-1 border-t border-zinc-800">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveSetTypePicker(null);
                                      setActiveNoteSetKey(tooltipKey);
                                      setEditingNoteText(set.notes || '');
                                    }}
                                    className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white hover:bg-zinc-850 transition text-left"
                                  >
                                    <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                    <span>{set.notes ? 'Edit Set Note' : 'Add Note / Cue'}</span>
                                  </button>
                                </div>
                              </div>
                            )}
                        </div>

                        {/* 2. Previous Performance, Overload Badge & Note Trigger */}
                        <div className="relative text-left pl-0.5 truncate flex items-center justify-between gap-1">
                          <div className="text-xs font-mono text-zinc-400 truncate flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (prevWeight !== undefined && prevReps !== undefined) {
                                  handleUpdateSetValue(exIdx, setIdx, 'weight', prevWeight);
                                  handleUpdateSetValue(exIdx, setIdx, 'reps', prevReps);
                                  if (prevRpe !== undefined && prevRpe > 0) {
                                    handleUpdateSetValue(exIdx, setIdx, 'rpe', prevRpe);
                                  }
                                }
                              }}
                              className="text-xs font-mono text-zinc-400 hover:text-emerald-300 transition truncate flex items-center gap-1 group cursor-pointer text-left select-none"
                              title={
                                prevWeight !== undefined
                                  ? `Tap to copy ${prevWeight} ${unit} × ${prevReps} reps${prevRpe ? ` @RPE ${prevRpe}` : ''} into current set`
                                  : 'No previous performance'
                              }
                            >
                              <span className={prevWeight !== undefined ? 'group-hover:underline' : ''}>
                                {prevWeight !== undefined && prevReps !== undefined
                                  ? `${prevWeight}×${prevReps}${prevRpe ? ` @${prevRpe}` : ''}`
                                  : '—'}
                              </span>
                            </button>

                            {hasComparison && (
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveTooltipId(isTooltipActive ? null : tooltipKey)
                                }
                                onMouseEnter={() => setActiveTooltipId(tooltipKey)}
                                onMouseLeave={() => setActiveTooltipId(null)}
                                className={`inline-flex items-center text-[9px] font-mono font-bold leading-none px-1 py-0.5 rounded cursor-pointer transition select-none ${
                                  deltaW > 0
                                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                    : deltaW === 0 && deltaR > 0
                                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                    : deltaW === 0 && deltaR === 0
                                    ? 'bg-zinc-800 text-zinc-300'
                                    : 'bg-amber-950/60 text-amber-400 border border-amber-800/80'
                                }`}
                              >
                                {deltaW > 0 ? (
                                  <>▲+{deltaW}</>
                                ) : deltaW === 0 && deltaR > 0 ? (
                                  <>▲+{deltaR}r</>
                                ) : deltaW === 0 && deltaR === 0 ? (
                                  <>=</>
                                ) : (
                                  <>▼{deltaW !== 0 ? deltaW : `${deltaR}r`}</>
                                )}
                              </button>
                            )}

                            {set.weight > 0 && set.reps > 0 && (
                              <span
                                className="hidden sm:inline-flex items-center text-[9px] font-mono font-bold leading-none px-1 py-0.5 rounded bg-emerald-950/70 text-emerald-400 border border-emerald-800/60 select-none"
                                title={`Estimated 1RM (Brzycki): ${calculate1RMBrzycki(set.weight, set.reps)} ${unit}`}
                              >
                                1RM {calculate1RMBrzycki(set.weight, set.reps)}
                              </span>
                            )}
                          </div>

                          {/* Per-Set Note Trigger Button */}
                          <button
                            type="button"
                            onClick={() => {
                              if (activeNoteSetKey === tooltipKey) {
                                setActiveNoteSetKey(null);
                              } else {
                                setActiveNoteSetKey(tooltipKey);
                                setEditingNoteText(set.notes || '');
                              }
                            }}
                            className={`p-1 rounded-md transition shrink-0 select-none ${
                              set.notes
                                ? 'text-amber-400 bg-amber-950/60 border border-amber-800 shadow-sm'
                                : 'text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800/50'
                            }`}
                            title={
                              set.notes
                                ? `Set note: "${set.notes}" (click to edit)`
                                : 'Add technical cue or note for this set'
                            }
                          >
                            <FileText className="w-3 h-3" />
                          </button>

                          {/* Tooltip */}
                          {hasComparison && isTooltipActive && (
                            <div className="absolute left-0 bottom-full mb-1 z-30 w-48 rounded-xl bg-zinc-950 border border-zinc-700 p-2 shadow-xl text-[10px] text-zinc-300 pointer-events-none animate-in fade-in">
                              <div className="font-bold text-white">Previous Comparison</div>
                              <div>
                                Was: {prevWeight} {unit} × {prevReps}{prevRpe ? ` @RPE ${prevRpe}` : ''}
                              </div>
                              <div>
                                Weight: {deltaW >= 0 ? `+${deltaW}` : deltaW} {unit}
                              </div>
                              <div>
                                Reps: {deltaR >= 0 ? `+${deltaR}` : deltaR}
                              </div>
                              {set.rpe !== undefined && (
                                <div className="text-emerald-400 font-semibold pt-0.5">
                                  Current: RPE {set.rpe} ({getRpeDescription(set.rpe)})
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 3. Weight Input */}
                        <div>
                          <input
                            type="number"
                            step={unit === 'lbs' ? 5 : 2.5}
                            value={set.weight === 0 ? '' : set.weight}
                            placeholder={prevWeight !== undefined && prevWeight > 0 ? String(prevWeight) : '0'}
                            onChange={(e) =>
                              handleUpdateSetValue(
                                exIdx,
                                setIdx,
                                'weight',
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="w-full text-center py-1 text-sm font-mono font-bold text-white bg-zinc-950 border border-zinc-800 rounded-xl focus:outline-none focus:border-emerald-500 placeholder:text-zinc-600 transition"
                          />
                        </div>

                        {/* 4. Reps Input & Estimated 1RM (Brzycki) */}
                        <div className="flex flex-col items-center">
                          <input
                            type="number"
                            value={set.reps === 0 ? '' : set.reps}
                            placeholder={prevReps !== undefined && prevReps > 0 ? String(prevReps) : '10'}
                            onChange={(e) =>
                              handleUpdateSetValue(
                                exIdx,
                                setIdx,
                                'reps',
                                parseInt(e.target.value, 10) || 0
                              )
                            }
                            className="w-full text-center py-1 text-sm font-mono font-bold text-white bg-zinc-950 border border-zinc-800 rounded-xl focus:outline-none focus:border-emerald-500 placeholder:text-zinc-600 transition"
                          />
                          {set.weight > 0 && set.reps > 0 && (
                            <div
                              className="text-[9px] font-mono font-bold text-emerald-400 text-center truncate pt-0.5 leading-none"
                              title={`Estimated 1RM: ${calculate1RMBrzycki(set.weight, set.reps)} ${unit} (Brzycki Formula)`}
                            >
                              1RM {calculate1RMBrzycki(set.weight, set.reps)}
                            </div>
                          )}
                        </div>

                        {/* 5. RPE (Rate of Perceived Exertion) Input */}
                        {showRPEColumn && (
                          <div className="relative flex items-center justify-center">
                            <div className="relative w-full">
                              <input
                                type="number"
                                step="0.5"
                                min="1"
                                max="10"
                                value={set.rpe ?? ''}
                                placeholder="RPE"
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    handleUpdateSetValue(exIdx, setIdx, 'rpe', undefined);
                                    return;
                                  }
                                  const parsed = parseFloat(raw);
                                  if (!isNaN(parsed)) {
                                    handleUpdateSetValue(exIdx, setIdx, 'rpe', Math.min(10, parsed));
                                  }
                                }}
                                onBlur={() => {
                                  if (set.rpe !== undefined && set.rpe < 1) {
                                    handleUpdateSetValue(exIdx, setIdx, 'rpe', 1);
                                  }
                                }}
                                className={`w-full text-center py-1 pl-1 pr-3.5 text-xs font-mono font-bold rounded-xl border focus:outline-none transition [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                                  set.rpe !== undefined && set.rpe !== null
                                    ? getRpeBadgeStyle(set.rpe)
                                    : 'text-zinc-200 bg-zinc-950 border-zinc-800 focus:border-emerald-500 placeholder:text-zinc-600'
                                }`}
                                title={
                                  set.rpe !== undefined && set.rpe !== null
                                    ? `RPE ${set.rpe} (${getRpeDescription(set.rpe)})`
                                    : 'Rate of Perceived Exertion (1-10)'
                                }
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveRpePicker(
                                    activeRpePicker?.exerciseIndex === exIdx &&
                                      activeRpePicker?.setIndex === setIdx
                                      ? null
                                      : { exerciseIndex: exIdx, setIndex: setIdx }
                                  )
                                }
                                className="absolute right-0.5 top-1/2 -translate-y-1/2 p-0.5 text-zinc-500 hover:text-emerald-400 transition"
                                title="Open RPE scale quick selector"
                              >
                                <ChevronDown className="w-2.5 h-2.5" />
                              </button>
                            </div>

                            {/* Quick RPE Popover */}
                            {activeRpePicker?.exerciseIndex === exIdx &&
                              activeRpePicker?.setIndex === setIdx && (
                                <div className="absolute right-0 top-8 z-30 w-52 rounded-2xl bg-zinc-950 border border-zinc-700 p-2 shadow-2xl animate-in zoom-in-95">
                                  <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-zinc-800">
                                    <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider">
                                      RPE (Perceived Exertion)
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveRpePicker(null);
                                        setShowRpeScaleGuide(true);
                                      }}
                                      className="text-[10px] font-semibold text-emerald-400 hover:underline flex items-center gap-0.5"
                                    >
                                      <HelpCircle className="w-2.5 h-2.5" />
                                      <span>Guide</span>
                                    </button>
                                  </div>

                                  <div className="grid grid-cols-3 gap-1">
                                    {RPE_PRESETS.map((item) => (
                                      <button
                                        key={item.value}
                                        type="button"
                                        onClick={() => {
                                          handleUpdateSetValue(exIdx, setIdx, 'rpe', item.value);
                                          setActiveRpePicker(null);
                                        }}
                                        className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-xs font-mono font-bold border transition ${
                                          set.rpe === item.value
                                            ? 'bg-emerald-600 text-white border-emerald-400 shadow-sm'
                                            : `${item.style} hover:opacity-90`
                                        }`}
                                        title={`RPE ${item.value}: ${item.label}`}
                                      >
                                        <span>{item.value}</span>
                                        <span className="text-[8px] font-sans font-normal opacity-80">{item.rir}</span>
                                      </button>
                                    ))}
                                  </div>

                                  <div className="pt-1.5 mt-1.5 border-t border-zinc-800 flex items-center justify-between text-[10px]">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleUpdateSetValue(exIdx, setIdx, 'rpe', undefined);
                                        setActiveRpePicker(null);
                                      }}
                                      className="text-zinc-500 hover:text-rose-400 transition"
                                    >
                                      Clear RPE
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setActiveRpePicker(null)}
                                      className="font-semibold text-zinc-400 hover:text-white"
                                    >
                                      Done
                                    </button>
                                  </div>
                                </div>
                              )}
                          </div>
                        )}

                        {/* 6. Done Checkbox */}
                        <div className="flex justify-center">
                          <button
                            onClick={() => handleToggleSetCompleted(exIdx, setIdx)}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-all active:scale-90 ${
                              set.completed
                                ? 'bg-emerald-500 border-emerald-400 text-zinc-950 shadow-md shadow-emerald-500/30'
                                : 'bg-zinc-800 border-zinc-700 text-zinc-600 hover:border-zinc-500'
                            }`}
                          >
                            <Check
                              className={`w-3.5 h-3.5 stroke-[3] ${
                                set.completed ? 'opacity-100' : 'opacity-40'
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Inline Set Note Display Chip */}
                      {set.notes && activeNoteSetKey !== tooltipKey && (
                        <div
                          onClick={() => {
                            setActiveNoteSetKey(tooltipKey);
                            setEditingNoteText(set.notes || '');
                          }}
                          className="flex items-center justify-between px-2.5 py-1 -mt-0.5 mb-1.5 rounded-xl bg-zinc-950/80 border border-amber-500/25 text-[11px] text-zinc-300 cursor-pointer hover:border-amber-500/50 hover:bg-zinc-900/80 transition group select-none"
                          title="Tap to edit set note / technical cue"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <FileText className="w-3 h-3 text-amber-400 shrink-0" />
                            <span className="text-[10px] font-bold text-amber-400/90 font-mono uppercase tracking-wider">
                              Set {setIdx + 1} Cue:
                            </span>
                            <span className="italic text-zinc-200 truncate">"{set.notes}"</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 group-hover:text-amber-300 shrink-0 ml-2">
                            <span>Edit</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUpdateSetValue(exIdx, setIdx, 'notes', undefined);
                              }}
                              className="p-0.5 rounded hover:bg-zinc-800 hover:text-rose-400 transition"
                              title="Clear note"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Set Note Active Editor */}
                      {activeNoteSetKey === tooltipKey && (
                        <div className="p-2.5 -mt-0.5 mb-2 bg-zinc-950 border border-emerald-500/40 rounded-2xl space-y-2 animate-in fade-in zoom-in-98 duration-100 shadow-xl">
                          <div className="flex items-center justify-between text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                            <span className="flex items-center gap-1 text-emerald-400">
                              <FileText className="w-3 h-3 text-amber-400" />
                              <span>Set {setIdx + 1} Technical Cue / Set Note</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setActiveNoteSetKey(null)}
                              className="p-0.5 rounded text-zinc-500 hover:text-white transition"
                              title="Close editor"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editingNoteText}
                              onChange={(e) => setEditingNoteText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleUpdateSetValue(exIdx, setIdx, 'notes', editingNoteText);
                                  setActiveNoteSetKey(null);
                                }
                              }}
                              placeholder="e.g. 2s pause at chest, RPE 8.5, grip felt tight, slight elbow flare..."
                              className="flex-1 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => {
                                handleUpdateSetValue(exIdx, setIdx, 'notes', editingNoteText);
                                setActiveNoteSetKey(null);
                              }}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition active:scale-95 shrink-0"
                            >
                              Save
                            </button>
                          </div>

                          {/* Quick 1-tap technical cues */}
                          <div className="pt-0.5">
                            <div className="text-[10px] text-zinc-500 font-semibold mb-1">
                              Quick Cues:
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {[
                                'Paused at bottom',
                                'Slow eccentric',
                                'Explosive drive',
                                'Clean lockout',
                                'Grip slipped',
                                'Form breakdown',
                                'RPE 8',
                                'RPE 9',
                                'PR effort',
                                'Fast bar speed',
                              ].map((cue) => (
                                <button
                                  key={cue}
                                  type="button"
                                  onClick={() => {
                                    const combined = editingNoteText ? `${editingNoteText}, ${cue}` : cue;
                                    setEditingNoteText(combined);
                                    handleUpdateSetValue(exIdx, setIdx, 'notes', combined);
                                  }}
                                  className="px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-medium text-zinc-300 hover:text-emerald-300 transition"
                                >
                                  +{cue}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </React.Fragment>
                  );
                  })}
                </div>

                {/* Add Set Footer with Warm-up Quick Toggle */}
                <div className="mt-2.5 pt-2 border-t border-zinc-800/40 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleAddSet(exIdx)}
                      className="flex items-center gap-1.5 px-3 py-1 font-semibold text-zinc-300 hover:text-white bg-zinc-800/80 hover:bg-zinc-800 rounded-xl transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Set
                    </button>

                    {wex.sets.length > 0 && (
                      <button
                        onClick={() => handleToggleWarmup(exIdx, wex.sets.length - 1)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition ${
                          wex.sets[wex.sets.length - 1].type === 'warmup'
                            ? 'bg-amber-950/60 text-amber-400 border-amber-800'
                            : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                        }`}
                        title="Toggle warm-up status for last set (excluded from volume)"
                      >
                        <span>Warm-up</span>
                        {wex.sets[wex.sets.length - 1].type === 'warmup' ? (
                          <CheckSquare className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Square className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {wex.sets.length > 1 && (
                    <button
                      onClick={() => handleDeleteSet(exIdx, wex.sets.length - 1)}
                      className="text-[11px] font-medium text-zinc-500 hover:text-rose-400 px-2 py-0.5 transition"
                    >
                      Remove
                    </button>
                  )}
                  </div>
                  </div>
                </div>
              );
            };

            const displayGroups = buildExerciseDisplayGroups(workout.exercises);

            return displayGroups.map((group) => {
              if (group.type === 'single') {
                return renderExerciseCard(group.item.wex, group.item.exIdx);
              }

              // Calculate round progress across superset members
              const maxSetsInBlock = Math.max(
                ...group.items.map((m) => m.wex.sets.length),
                0
              );
              let completedRounds = 0;
              for (let r = 0; r < maxSetsInBlock; r++) {
                if (group.items.every((m) => !!m.wex.sets[r]?.completed)) {
                  completedRounds++;
                }
              }

              const setTitle =
                group.items.length >= 3
                  ? `Giant Set ${group.label}`
                  : `Superset ${group.label}`;

              const ssRestSeconds = getSupersetRestDuration(group.supersetId);
              const ssRestMode = getSupersetRestMode(group.supersetId);
              const activeCountdown = supersetCountdowns[group.supersetId];
              const isConfiguringRest = configuringSupersetRestId === group.supersetId;
              const countdownPct =
                activeCountdown && activeCountdown.total > 0
                  ? Math.max(0, Math.min(100, (activeCountdown.remaining / activeCountdown.total) * 100))
                  : 0;

              return (
                <div
                  key={group.supersetId}
                  className={`rounded-[28px] border backdrop-blur-xl p-2.5 sm:p-3 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_30px_-10px_rgba(0,0,0,0.75)] ${group.palette.containerBorder}`}
                >
                  {/* Superset Block Header */}
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 px-1.5 pb-2 border-b ${group.palette.headerBg}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Link2 className={`w-4 h-4 shrink-0 ${group.palette.badgeText}`} />
                      <span className={`text-xs font-bold tracking-tight ${group.palette.badgeText}`}>
                        {setTitle}
                      </span>
                      <span className="text-[11px] text-zinc-400 font-medium">
                        · {group.items.length} exercises ·{' '}
                        <span className="font-mono tabular-nums text-zinc-200">
                          {completedRounds}/{maxSetsInBlock} rounds
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {/* Dedicated Superset Rest Duration Config Trigger */}
                      <button
                        type="button"
                        onClick={() =>
                          setConfiguringSupersetRestId(isConfiguringRest ? null : group.supersetId)
                        }
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-mono font-bold transition whitespace-nowrap ${
                          isConfiguringRest
                            ? 'ios-btn-primary border-transparent'
                            : 'bg-black/45 border-white/[0.1] text-zinc-200 hover:border-[#10b981]/50'
                        }`}
                        title="Configure dedicated superset rest interval"
                      >
                        <Timer className="w-3 h-3 text-[#10b981]" />
                        <span>{formatTimeDigital(ssRestSeconds)}</span>
                      </button>

                      {/* Manual Start Superset Rest Button */}
                      <button
                        type="button"
                        onClick={() =>
                          startSupersetCountdown(
                            group.supersetId,
                            ssRestSeconds,
                            Math.min(maxSetsInBlock, completedRounds + 1)
                          )
                        }
                        className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#10b981]/15 hover:bg-[#10b981]/25 border border-[#10b981]/35 text-[11px] font-semibold text-[#6ee7b7] transition whitespace-nowrap active:scale-95"
                        title="Start dedicated countdown rest timer for this superset block"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        <span>Rest</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAddModalTargetSupersetId(group.supersetId);
                          setShowAddExerciseModal(true);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 border border-white/[0.1] hover:border-[#10b981]/50 text-[11px] font-semibold text-zinc-200 transition whitespace-nowrap"
                        title="Add another exercise to this superset"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleUngroupSuperset(group.supersetId)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 border border-white/[0.1] hover:border-[#FF453A]/50 text-[11px] font-semibold text-zinc-400 hover:text-[#FF453A] transition whitespace-nowrap"
                        title="Unlink all exercises in this superset"
                      >
                        <Unlink className="w-3 h-3" />
                        <span>Ungroup</span>
                      </button>
                    </div>
                  </div>

                  {/* Superset Rest Interval Configurator Drawer */}
                  {isConfiguringRest && (
                    <div className="p-3 rounded-2xl bg-black/55 border border-white/[0.1] space-y-2.5 animate-in fade-in slide-in-from-top-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                          <Timer className="w-3.5 h-3.5 text-[#10b981]" />
                          <span>{setTitle} Rest Interval</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleSupersetRestMode(group.supersetId)}
                          className="px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-[10px] font-semibold text-zinc-200 transition"
                        >
                          Trigger: {ssRestMode === 'round' ? 'End of Round' : 'Every Set'}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {[30, 45, 60, 75, 90, 120, 150, 180].map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => handleSetSupersetRestDuration(group.supersetId, sec)}
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold transition ${
                              ssRestSeconds === sec
                                ? 'ios-btn-primary'
                                : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                            }`}
                          >
                            {sec >= 60 && sec % 60 === 0 ? `${sec / 60}m` : `${sec}s`}
                          </button>
                        ))}
                        <div className="ml-auto flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSetSupersetRestDuration(group.supersetId, ssRestSeconds - 15)}
                            className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300"
                            title="-15s"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetSupersetRestDuration(group.supersetId, ssRestSeconds + 15)}
                            className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300"
                            title="+15s"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Active Dedicated Inline Superset Rest Countdown Card */}
                  {activeCountdown && (
                    <div
                      className={`p-3 rounded-2xl border backdrop-blur-md space-y-2.5 transition-all animate-in fade-in slide-in-from-top-2 ${
                        activeCountdown.completedAlert
                          ? 'bg-[#30D158]/15 border-[#30D158]/45'
                          : 'bg-black/60 border-[#10b981]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
                              activeCountdown.completedAlert
                                ? 'bg-[#30D158]/20 border-[#30D158]/40 text-[#30D158]'
                                : 'bg-[#10b981]/20 border-[#10b981]/40 text-[#6ee7b7]'
                            }`}
                          >
                            <Timer className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-1.5">
                              <span>
                                {activeCountdown.completedAlert
                                  ? `${setTitle} Rest Complete`
                                  : `${setTitle} Recovery Countdown`}
                              </span>
                              <span className="text-[10px] font-mono text-zinc-400">
                                · Round {activeCountdown.round}
                              </span>
                            </div>
                            <div className="text-[11px] text-zinc-400">
                              {activeCountdown.completedAlert
                                ? 'Ready to attack the next superset round'
                                : activeCountdown.running
                                ? `Configured ${formatTimeDigital(activeCountdown.total)} interval running`
                                : 'Timer paused'}
                            </div>
                          </div>
                        </div>

                        <div
                          className={`text-2xl font-extrabold font-mono tabular-nums tracking-tight ${
                            activeCountdown.completedAlert ? 'text-[#30D158]' : 'text-white'
                          }`}
                        >
                          {formatTimeDigital(activeCountdown.remaining)}
                        </div>
                      </div>

                      {/* Smooth Progress Track */}
                      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            activeCountdown.completedAlert
                              ? 'bg-[#30D158]'
                              : 'bg-gradient-to-r from-[#10b981] to-[#2dd4bf]'
                          }`}
                          style={{ width: `${activeCountdown.completedAlert ? 100 : countdownPct}%` }}
                        />
                      </div>

                      {/* Countdown Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustSupersetCountdown(group.supersetId, -15)}
                            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] text-xs font-mono font-semibold text-zinc-200 transition"
                          >
                            -15s
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustSupersetCountdown(group.supersetId, 30)}
                            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] text-xs font-mono font-semibold text-zinc-200 transition"
                          >
                            +30s
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              startSupersetCountdown(
                                group.supersetId,
                                ssRestSeconds,
                                activeCountdown.round
                              )
                            }
                            className="min-h-[34px] p-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] text-zinc-200 transition"
                            title="Restart superset rest timer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {!activeCountdown.completedAlert && (
                            <button
                              type="button"
                              onClick={() => togglePauseSupersetCountdown(group.supersetId)}
                              className="min-h-[34px] flex items-center gap-1 px-3 py-1 rounded-xl ios-btn-primary text-xs font-bold transition active:scale-95"
                            >
                              {activeCountdown.running ? (
                                <>
                                  <Pause className="w-3.5 h-3.5 fill-white" />
                                  <span>Pause</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5 fill-white" />
                                  <span>Resume</span>
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => dismissSupersetCountdown(group.supersetId)}
                            className="min-h-[34px] px-3 py-1 rounded-xl bg-[#FF453A]/15 hover:bg-[#FF453A]/25 text-xs font-semibold text-[#FF453A] transition"
                          >
                            {activeCountdown.completedAlert ? 'Dismiss' : 'Skip'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Linked Exercise Cards */}
                  <div className="space-y-2.5">
                    {group.items.map((member, mIdx) =>
                      renderExerciseCard(member.wex, member.exIdx, {
                        label: group.label,
                        memberOrder: mIdx,
                        palette: group.palette,
                        supersetId: group.supersetId,
                        totalMembers: group.items.length,
                      })
                    )}
                  </div>
                </div>
              );
            });
          })()
        )}

        {/* Add Exercises & Superset Action Row */}
        <div className="pt-1 flex flex-col sm:flex-row items-stretch gap-2.5">
          <button
            onClick={() => {
              setAddModalTargetSupersetId(null);
              setShowAddExerciseModal(true);
            }}
            className="flex-1 py-3 flex items-center justify-center gap-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-2xl shadow-lg shadow-emerald-600/20 active:scale-[0.98] transition"
          >
            <Plus className="w-4 h-4" />
            Add Exercises
          </button>

          {workout.exercises.length >= 2 && !isSelectingSuperset && (
            <button
              type="button"
              onClick={() => handleStartSupersetSelection()}
              className="sm:w-auto px-5 py-3 flex items-center justify-center gap-2 text-sm font-bold text-emerald-300 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-emerald-500/50 rounded-2xl active:scale-[0.98] transition whitespace-nowrap"
            >
              <Link2 className="w-4 h-4 text-emerald-400" />
              Create Superset
            </button>
          )}
        </div>

        {/* PERSISTENT TEXT AREA & MOOD/ENERGY DOCUMENTATION AT THE BOTTOM OF ACTIVEWORKOUTVIEW */}
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-4 shadow-lg space-y-3 mt-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800/80">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-400" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Session Feedback, Mood & Energy
              </h4>
            </div>
            <span className="text-[10px] text-zinc-500">Auto-saved to draft</span>
          </div>

          {/* Quick Mood & Energy Pills */}
          <div>
            <div className="text-[11px] font-semibold text-zinc-400 mb-1.5">
              Subjective Energy Level:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: '🔥 High Energy', val: 'High' },
                { label: '⚡ Strong / Fresh', val: 'Normal' },
                { label: '💤 Fatigued', val: 'Fatigued' },
                { label: '💪 Broke PRs', val: 'PR Day' },
                { label: '🤕 Sore / Stiff', val: 'Sore' },
              ].map((moodOpt) => (
                <button
                  key={moodOpt.val}
                  type="button"
                  onClick={() => {
                    const newEnergy =
                      workout.energyLevel === moodOpt.val ? undefined : (moodOpt.val as any);
                    const updated = { ...workout, energyLevel: newEnergy };
                    onUpdateWorkout(updated);
                    BackendSyncService.syncDraftState(updated, unit);
                  }}
                  className={`px-2.5 py-1 text-xs rounded-xl font-medium transition ${
                    workout.energyLevel === moodOpt.val
                      ? 'bg-emerald-600 text-white font-bold shadow-sm'
                      : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
                >
                  {moodOpt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Persistent Feedback Textarea */}
          <div>
            <textarea
              rows={3}
              value={workout.notes || ''}
              onChange={(e) => {
                const updated = { ...workout, notes: e.target.value };
                onUpdateWorkout(updated);
                BackendSyncService.syncDraftState(updated, unit);
              }}
              placeholder="Document your subjective feelings, mood, pump, pre-workout nutrition, recovery status, or notes on this session..."
              className="w-full p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-xs sm:text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition resize-none leading-relaxed"
            />
          </div>
        </div>

        {/* Bottom Discard Action */}
        <div className="text-center pt-3 pb-2">
          <button
            onClick={() => setShowDiscardConfirm(true)}
            className="text-xs font-medium text-rose-400 hover:text-rose-300 transition"
          >
            Discard Workout Session
          </button>
        </div>
      </div>

      {/* Plate Calculator Full Modal */}
      {plateCalcTargetWeight !== null && (
        <PlateCalculatorModal
          initialWeight={plateCalcTargetWeight}
          unit={unit}
          availablePlates={activePlates}
          customBarWeight={customBarWeight}
          commonTargetWeights={commonTargetWeights}
          onSaveTargetWeight={handleSaveCommonTargetWeight}
          onClose={() => setPlateCalcTargetWeight(null)}
          onApplyWeight={(appliedWeight) => {
            if (activeSetForPlateCalc) {
              const exIdx = workout.exercises.findIndex(
                (e) => e.id === activeSetForPlateCalc.exerciseId
              );
              if (exIdx >= 0) {
                const setIdx = workout.exercises[exIdx].sets.findIndex(
                  (s) => s.id === activeSetForPlateCalc.setId
                );
                if (setIdx >= 0) {
                  handleUpdateSetValue(exIdx, setIdx, 'weight', appliedWeight);
                }
              }
            }
            setPlateCalcTargetWeight(null);
          }}
        />
      )}

      {/* Add Exercise Modal */}
      {showAddExerciseModal && (
        <AddExerciseModal
          exercises={allExercises}
          onSelectExercises={handleAddSelectedExercises}
          onClose={() => {
            setShowAddExerciseModal(false);
            setAddModalTargetSupersetId(null);
          }}
        />
      )}

      {/* Discard Confirmation Modal */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl animate-in zoom-in-95">
            <div className="w-12 h-12 rounded-2xl bg-rose-950/60 border border-rose-800/80 flex items-center justify-center text-rose-400 mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Discard Workout?</h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Are you sure you want to discard this workout? Current sets will be discarded from this device.
            </p>
            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                onClick={() => setShowDiscardConfirm(false)}
                className="px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white rounded-xl transition"
              >
                Keep Logging
              </button>
              <button
                onClick={handleDiscard}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl transition"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RPE & RIR Scale Guide Modal */}
      {showRpeScaleGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md max-h-[85vh] flex flex-col rounded-3xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-900/90 backdrop-blur">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Rate of Perceived Exertion (RPE)</h3>
                  <p className="text-[11px] text-zinc-400">Autoregulation & Reps in Reserve (RIR)</p>
                </div>
              </div>
              <button
                onClick={() => setShowRpeScaleGuide(false)}
                className="w-8 h-8 rounded-xl bg-zinc-800/80 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3.5 text-xs text-zinc-300">
              <div className="p-3 bg-purple-950/20 border border-purple-800/30 rounded-2xl text-[11px] text-purple-300 leading-relaxed">
                <strong className="text-purple-200">What is RPE?</strong> RPE measures the subjective intensity of a set on a 1–10 scale based on how many more repetitions you could have completed with good form (Reps In Reserve / RIR).
              </div>

              <div className="space-y-2">
                {[
                  { rpe: 10, rir: '0 RIR', desc: 'Maximal effort. Absolute failure or could not complete another rep with proper technique.', badge: 'bg-rose-950/80 text-rose-300 border-rose-800/60' },
                  { rpe: 9.5, rir: '0–1 RIR', desc: 'Could not do another rep, but could maybe add slightly more weight.', badge: 'bg-rose-950/60 text-rose-300 border-rose-800/50' },
                  { rpe: 9, rir: '1 RIR', desc: 'Heavy effort. Could definitively perform exactly 1 more rep.', badge: 'bg-amber-950/70 text-amber-300 border-amber-800/50' },
                  { rpe: 8.5, rir: '1–2 RIR', desc: 'Could perform 1 more rep with certainty, possibly 2.', badge: 'bg-amber-950/50 text-amber-300 border-amber-800/40' },
                  { rpe: 8, rir: '2 RIR', desc: 'Solid working set. Could perform 2 more repetitions.', badge: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/50' },
                  { rpe: 7.5, rir: '2–3 RIR', desc: 'Could perform 2 to 3 more reps.', badge: 'bg-emerald-950/40 text-emerald-300 border-emerald-800/40' },
                  { rpe: 7, rir: '3 RIR', desc: 'Vigorous effort. Weight moved quickly with ~3 reps left in the tank.', badge: 'bg-teal-950/60 text-teal-300 border-teal-800/50' },
                  { rpe: 6.5, rir: '3–4 RIR', desc: 'Moderate effort / warmup or speed set.', badge: 'bg-zinc-800/80 text-zinc-300 border-zinc-700/50' },
                  { rpe: 6, rir: '4+ RIR', desc: 'Light effort. Minimal fatigue, high bar velocity.', badge: 'bg-zinc-800/60 text-zinc-400 border-zinc-700/40' },
                ].map((item) => (
                  <div key={item.rpe} className="flex items-start gap-3 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 hover:border-zinc-700 transition">
                    <div className="flex flex-col items-center min-w-[54px] pt-0.5">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-black border ${item.badge}`}>
                        @{item.rpe}
                      </span>
                      <span className="text-[10px] text-zinc-500 font-medium mt-1">{item.rir}</span>
                    </div>
                    <div className="flex-1 text-[11px] leading-relaxed text-zinc-300">
                      {item.desc}
                    </div>
                  </div>
                ))}
              </div>

              <div className="text-[11px] text-zinc-500 pt-1">
                Tip: Autoregulation helps you adapt your training volume and loads dynamically according to daily readiness, recovery, and sleep.
              </div>
            </div>

            <div className="px-5 py-3 border-t border-zinc-800 bg-zinc-900 flex justify-end">
              <button
                onClick={() => setShowRpeScaleGuide(false)}
                className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
